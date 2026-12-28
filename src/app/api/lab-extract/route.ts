import { labFileKind, validateLabFile } from "@/lib/lab-parse"
import { requireApprovedPatient } from "@/lib/server/auth"
import { extractLabWithOpenRouter, openRouterApiKey } from "@/lib/server/openrouter"
import { checkRateLimit } from "@/lib/server/rate-limit"

export const maxDuration = 90

export async function POST(request: Request) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) {
    return Response.json(
      { errorCode: "tidak-dibenarkan", errorMessage: "Sesi pesakit yang diluluskan diperlukan untuk bacaan AI." },
      { status: auth.response.status },
    )
  }
  const limit = checkRateLimit(`lab-extract:${auth.ctx.userId}`, 15, 60 * 60 * 1000)
  if (!limit.allowed) {
    return Response.json(
      { errorCode: "had-kadar", errorMessage: "Terlalu banyak permintaan bacaan AI. Cuba sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    )
  }
  if (!openRouterApiKey()) {
    return Response.json(
      { errorCode: "openrouter-tidak-tersedia", errorMessage: "Kunci OPENROUTER_API_KEY belum ditetapkan pada pelayan." },
      { status: 503 },
    )
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return Response.json({ errorCode: "fail-tidak-sah", errorMessage: "Muat naik tidak dapat dibaca." }, { status: 400 })
  }
  const file = form.get("file")
  if (!(file instanceof File)) {
    return Response.json({ errorCode: "fail-tidak-sah", errorMessage: "Fail laporan tidak dihantar." }, { status: 400 })
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const name = file.name || "laporan.pdf"
  const type = file.type || "application/octet-stream"
  const problem = validateLabFile({ name, type, size: bytes.length }, bytes)
  if (problem) {
    return Response.json({ errorCode: "fail-tidak-sah", errorMessage: problem }, { status: 400 })
  }
  if (!labFileKind({ name, type }, bytes)) {
    return Response.json(
      { errorCode: "fail-tidak-sah", errorMessage: "Kandungan fail tidak sepadan dengan PDF, JPG atau PNG." },
      { status: 400 },
    )
  }

  const result = await extractLabWithOpenRouter(bytes, { name, type })
  if (!result.ok) {
    const status =
      result.errorCode === "openrouter-tidak-tersedia"
        ? 503
        : result.errorCode === "fail-tidak-sah"
          ? 400
          : 422
    return Response.json({ errorCode: result.errorCode, errorMessage: result.errorMessage }, { status })
  }

  return Response.json({
    model: result.extract.model,
    payload: result.payload,
  })
}
