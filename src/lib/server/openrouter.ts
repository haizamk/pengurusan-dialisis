import { labFileKind, validateLabFile } from "@/lib/lab-parse"
import {
  GEMINI_EXTRACT_PROMPT,
  GEMINI_RESPONSE_SCHEMA,
  observationsFromGemini,
  validateGeminiPayload,
  type GeminiExtract,
  type GeminiPayload,
} from "@/lib/lab-gemini"

function sanitiseError(error: unknown) {
  const message = error instanceof Error ? error.message : "Ralat tidak diketahui"
  return message
    .replace(/(?:file:|https?:)\/\/\S+/gi, "[laluan]")
    .replace(/\/[A-Za-z0-9._/-]{8,}/g, "[laluan]")
    .slice(0, 180)
}

function stripJsonFence(raw: string) {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
  const candidate = fenced ? fenced[1].trim() : trimmed
  if (candidate.startsWith("{") && candidate.endsWith("}")) return candidate
  const start = candidate.indexOf("{")
  const end = candidate.lastIndexOf("}")
  if (start !== -1 && end > start) return candidate.slice(start, end + 1)
  return candidate
}

export function openRouterApiKey() {
  return process.env.OPENROUTER_API_KEY?.trim() || ""
}

export function openRouterBaseUrl() {
  return (process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1").replace(/\/$/, "")
}

export function openRouterExtractModel() {
  return (
    process.env.OPENROUTER_EXTRACT_MODEL?.trim() ||
    process.env.OPENROUTER_MODEL?.trim() ||
    "deepseek/deepseek-v4.1-flash"
  )
}

export function openRouterAnalysisModel() {
  return (
    process.env.OPENROUTER_ANALYSIS_MODEL?.trim() ||
    process.env.OPENROUTER_MODEL?.trim() ||
    "deepseek/deepseek-v4.1-flash"
  )
}

export function openRouterPdfEngine() {
  const raw = process.env.OPENROUTER_PDF_ENGINE?.trim().toLowerCase()
  if (raw === "cloudflare-ai" || raw === "native" || raw === "mistral-ocr") return raw
  return "mistral-ocr"
}

export type OpenRouterExtractResult =
  | { ok: true; extract: GeminiExtract; payload: GeminiPayload }
  | { ok: false; errorCode: string; errorMessage: string }

const EXTRACT_SCHEMA_INSTRUCTIONS = `${GEMINI_EXTRACT_PROMPT}

Pulangkan SATU objek JSON sah sahaja tanpa teks tambahan atau markdown dengan struktur tepat:
{
  "sampleDate": "YYYY-MM-DD" | null,
  "dateUncertain": boolean,
  "results": [
    {
      "name": string,
      "valueText": string | null,
      "unit": string | null,
      "referenceRange": string | null,
      "abnormalFlag": string | null,
      "visibleText": string,
      "uncertain": boolean,
      "page": integer | null
    }
  ]
}`

const ANALYSIS_RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "parameters", "safety"],
  properties: {
    summary: { type: "string" },
    safety: { type: "array", items: { type: "string" } },
    parameters: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["key", "label", "value", "unit", "date", "status", "interpretation", "foodTips", "followUp"],
        properties: {
          key: { type: "string" },
          label: { type: "string" },
          value: { type: "number" },
          unit: { type: "string" },
          date: { type: "string" },
          status: { type: "string", enum: ["tinggi", "rendah", "dalam_julat", "tidak_dapat_dipastikan"] },
          interpretation: { type: "string" },
          foodTips: { type: "array", items: { type: "string" } },
          followUp: { type: "string" },
        },
      },
    },
  },
} as const

function openRouterHeaders(apiKey: string) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    "X-Title": "Pengurusan Pesakit Dialisis",
  }
  const siteUrl = process.env.APP_URL?.trim()
  if (siteUrl) headers["HTTP-Referer"] = siteUrl
  return headers
}

async function postChatCompletion(
  apiKey: string,
  payload: Record<string, unknown>,
  timeoutMs: number,
) {
  return fetch(`${openRouterBaseUrl()}/chat/completions`, {
    method: "POST",
    headers: openRouterHeaders(apiKey),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  })
}

async function postStructuredCompletion(
  apiKey: string,
  baseBody: Record<string, unknown>,
  schemaName: string,
  schema: Record<string, unknown>,
  preferNoReasoning: boolean,
  timeoutMs = 90000,
) {
  let useNoReasoning = preferNoReasoning
  const withReasoning = (body: Record<string, unknown>) =>
    useNoReasoning ? { ...body, reasoning: { effort: "none" } } : body

  let response = await postChatCompletion(
    apiKey,
    withReasoning({
      ...baseBody,
      response_format: {
        type: "json_schema",
        json_schema: { name: schemaName, strict: true, schema },
      },
    }),
    timeoutMs,
  )

  if (response.status === 400 || response.status === 422) {
    const errText = await response.text().catch(() => "")
    if (useNoReasoning && /reason/i.test(errText)) {
      useNoReasoning = false
    }
    response = await postChatCompletion(
      apiKey,
      withReasoning({
        ...baseBody,
        response_format: { type: "json_object" },
      }),
      timeoutMs,
    )
  }

  if (response.status === 400 || response.status === 422) {
    response = await postChatCompletion(apiKey, { ...baseBody }, timeoutMs)
  }

  return response
}

function readMessageText(result: {
  choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>
}) {
  const content = result.choices?.[0]?.message?.content
  if (typeof content === "string") return content.trim()
  if (Array.isArray(content)) {
    return content.map((part) => part.text || "").join("\n").trim()
  }
  return ""
}

export async function extractLabWithOpenRouter(
  bytes: Uint8Array,
  file: { name: string; type: string },
): Promise<OpenRouterExtractResult> {
  const problem = validateLabFile({ name: file.name, type: file.type, size: bytes.length }, bytes)
  if (problem) return { ok: false, errorCode: "fail-tidak-sah", errorMessage: problem }
  const kind = labFileKind(file, bytes)
  if (!kind) {
    return {
      ok: false,
      errorCode: "fail-tidak-sah",
      errorMessage: "Kandungan fail tidak sepadan dengan PDF, JPG atau PNG.",
    }
  }

  const apiKey = openRouterApiKey()
  if (!apiKey) {
    return {
      ok: false,
      errorCode: "openrouter-tidak-tersedia",
      errorMessage: "Kunci OPENROUTER_API_KEY belum ditetapkan pada pelayan.",
    }
  }

  const model = openRouterExtractModel()
  const base64 = Buffer.from(bytes).toString("base64")
  const mime = kind === "pdf" ? "application/pdf" : kind === "png" ? "image/png" : "image/jpeg"
  const filePart = kind === "pdf"
    ? {
        type: "file",
        file: {
          filename: file.name || "laporan.pdf",
          file_data: `data:application/pdf;base64,${base64}`,
        },
      }
    : {
        type: "image_url",
        image_url: {
          url: `data:${mime};base64,${base64}`,
        },
      }

  const baseBody: Record<string, unknown> = {
    model,
    temperature: 0,
    messages: [
      {
        role: "user",
        content: [{ type: "text", text: EXTRACT_SCHEMA_INSTRUCTIONS }, filePart],
      },
    ],
  }
  if (kind === "pdf") {
    baseBody.plugins = [{ id: "file-parser", pdf: { engine: openRouterPdfEngine() } }]
  }

  try {
    const response = await postStructuredCompletion(
      apiKey,
      baseBody,
      "lab_extract",
      GEMINI_RESPONSE_SCHEMA,
      true,
      90000,
    )

    if (!response.ok) {
      return {
        ok: false,
        errorCode: "ekstrak-gagal",
        errorMessage: `OpenRouter HTTP ${response.status}. Semak model/kunci OpenRouter atau masukkan keputusan secara manual.`,
      }
    }

    const result = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>
    }
    const text = stripJsonFence(readMessageText(result))
    if (!text) {
      return {
        ok: false,
        errorCode: "ekstrak-kosong",
        errorMessage: "OpenRouter tidak memulangkan keputusan makmal.",
      }
    }

    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(text)
    } catch {
      return {
        ok: false,
        errorCode: "ekstrak-skema",
        errorMessage: "Format JSON daripada OpenRouter tidak sah.",
      }
    }

    const validated = validateGeminiPayload(parsedJson)
    if (!validated.payload) {
      return {
        ok: false,
        errorCode: "ekstrak-skema",
        errorMessage: validated.error ?? "Skema keputusan daripada OpenRouter ditolak.",
      }
    }

    const mapped = observationsFromGemini(validated.payload)
    if (mapped.report.observations.length === 0) {
      return {
        ok: false,
        errorCode: "ekstrak-kosong",
        errorMessage: "OpenRouter tidak menemui keputusan makmal yang boleh disemak.",
      }
    }

    return {
      ok: true,
      payload: validated.payload,
      extract: {
        ...mapped.report,
        model: kind === "pdf" ? `${model} + ${openRouterPdfEngine()}` : model,
        rejected: mapped.rejected,
      },
    }
  } catch (error) {
    return {
      ok: false,
      errorCode: "ekstrak-gagal",
      errorMessage: `${sanitiseError(error)}. Semak keputusan secara manual; tiada nilai dibetulkan secara automatik.`,
    }
  }
}

export type LabAnalysisInputRow = {
  key: string
  label: string
  value: number
  unit: string
  date: string
  referenceRange: string | null
  abnormalFlag: string | null
}

export type OpenRouterAnalysisResult =
  | {
      ok: true
      version: string
      summary: string
      safety: string[]
      parameters: Array<Record<string, unknown>>
    }
  | { ok: false; status: number; error: string }

export async function analyseLabWithOpenRouter(
  results: LabAnalysisInputRow[],
): Promise<OpenRouterAnalysisResult> {
  const apiKey = openRouterApiKey()
  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: "OPENROUTER_API_KEY belum ditetapkan pada pelayan.",
    }
  }

  const model = openRouterAnalysisModel()
  const prompt = `Anda pembantu pendidikan kesihatan untuk pesakit hemodialisis. Tafsir hanya keputusan yang diberi di bawah. Pulangkan satu item parameter bagi SETIAP keputusan input, tanpa menggugurkan atau menambah parameter. Kekalkan nilai, unit dan tarikh tepat. Gunakan julat rujukan atau tanda H/L tercetak jika ada; jika tiada, status mestilah tidak_dapat_dipastikan dan jangan mendakwa nilai tinggi/rendah berdasarkan andaian. Terangkan maksud dengan bahasa Melayu mudah. Beri tip pemakanan hanya jika relevan kepada parameter dan keputusan; untuk kalium/fosfat tinggi, beri tip umum yang selamat untuk dibincang dengan pakar diet renal, jangan melarang semua buah/sayur/protein atau menetapkan had individu. Jangan diagnosis, ubah ubat, pengikat fosfat, suplemen, cecair atau preskripsi dialisis. Jika nilai berbahaya berdasarkan konteks input, sarankan hubungi pasukan dialisis segera tanpa membuat diagnosis. Jika julat rujukan tiada, nyatakan perlunya rujuk julat makmal dan pasukan rawatan. Jangan cipta fakta atau nilai.

Pulangkan SATU objek JSON sah dengan struktur tepat:
{
  "summary": string,
  "safety": string[],
  "parameters": [
    {
      "key": string,
      "label": string,
      "value": number,
      "unit": string,
      "date": "YYYY-MM-DD",
      "status": "tinggi" | "rendah" | "dalam_julat" | "tidak_dapat_dipastikan",
      "interpretation": string,
      "foodTips": string[],
      "followUp": string
    }
  ]
}

Keputusan disahkan: ${JSON.stringify(results)}`

  try {
    const baseBody = {
      model,
      temperature: 0.1,
      messages: [{ role: "user", content: prompt }],
    }
    const response = await postStructuredCompletion(
      apiKey,
      baseBody,
      "lab_analysis",
      ANALYSIS_RESPONSE_SCHEMA,
      false,
      90000,
    )

    if (!response.ok) {
      return {
        ok: false,
        status: 502,
        error: `OpenRouter HTTP ${response.status}. Analisis AI gagal dijana; rekod asal tidak berubah.`,
      }
    }

    const result = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>
    }
    const text = stripJsonFence(readMessageText(result))
    if (!text) {
      return { ok: false, status: 502, error: "AI tidak memulangkan analisis. Cuba semula." }
    }

    const parsed = JSON.parse(text) as { summary?: unknown; parameters?: unknown; safety?: unknown }
    if (typeof parsed.summary !== "string" || !Array.isArray(parsed.parameters) || !Array.isArray(parsed.safety)) {
      return { ok: false, status: 502, error: "Format analisis AI tidak lengkap." }
    }

    const expected = new Set(results.map((row) => `${row.key}|${row.date}|${row.value}|${row.unit}`))
    const parameters = parsed.parameters.filter((item): item is Record<string, unknown> => {
      if (!item || typeof item !== "object") return false
      const row = item as Record<string, unknown>
      return (
        typeof row.key === "string" &&
        typeof row.date === "string" &&
        typeof row.value === "number" &&
        typeof row.unit === "string" &&
        expected.has(`${row.key}|${row.date}|${row.value}|${row.unit}`)
      )
    })

    if (parameters.length !== results.length) {
      return {
        ok: false,
        status: 502,
        error: "Analisis AI tidak meliputi semua keputusan. Tiada analisis separa disimpan; cuba semula.",
      }
    }

    return {
      ok: true,
      version: "openrouter-lab-analysis-v1",
      summary: parsed.summary.slice(0, 4000),
      safety: parsed.safety.filter((item): item is string => typeof item === "string").slice(0, 20),
      parameters,
    }
  } catch {
    return {
      ok: false,
      status: 502,
      error: "Analisis AI gagal dijana. Rekod asal tidak berubah; cuba semula.",
    }
  }
}
