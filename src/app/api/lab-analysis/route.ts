import { requireApprovedPatient } from "@/lib/server/auth"
import { analyseLabWithOpenRouter, openRouterApiKey } from "@/lib/server/openrouter"
import { checkRateLimit } from "@/lib/server/rate-limit"

export const maxDuration = 90

export async function POST(request: Request) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) {
    return Response.json({ error: "Sesi pesakit yang diluluskan diperlukan." }, { status: auth.response.status })
  }
  const limit = checkRateLimit(`lab-analysis:${auth.ctx.userId}`, 20, 60 * 60 * 1000)
  if (!limit.allowed) {
    return Response.json(
      { error: "Terlalu banyak permintaan analisis AI. Cuba sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    )
  }
  if (!openRouterApiKey()) {
    return Response.json({ error: "OPENROUTER_API_KEY belum ditetapkan pada pelayan." }, { status: 503 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Data keputusan tidak sah." }, { status: 400 })
  }
  const raw = body && typeof body === "object" ? (body as { results?: unknown }).results : null
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 200) {
    return Response.json({ error: "Hantar antara 1 hingga 200 keputusan yang telah disahkan." }, { status: 400 })
  }
  const results = raw.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const row = item as Record<string, unknown>
    if (
      typeof row.key !== "string" ||
      typeof row.label !== "string" ||
      typeof row.value !== "number" ||
      !Number.isFinite(row.value) ||
      typeof row.unit !== "string" ||
      typeof row.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.date)
    ) {
      return []
    }
    return [
      {
        key: row.key.slice(0, 80),
        label: row.label.slice(0, 80),
        value: row.value,
        unit: row.unit.slice(0, 30),
        date: row.date,
        referenceRange: typeof row.referenceRange === "string" ? row.referenceRange.slice(0, 80) : null,
        abnormalFlag: typeof row.abnormalFlag === "string" ? row.abnormalFlag.slice(0, 20) : null,
      },
    ]
  })
  if (results.length !== raw.length) {
    return Response.json(
      { error: "Sebahagian keputusan tidak lengkap atau tidak sah. Semak rekod sebelum menjana analisis." },
      { status: 400 },
    )
  }

  const outcome = await analyseLabWithOpenRouter(results)
  if (!outcome.ok) {
    return Response.json({ error: outcome.error }, { status: outcome.status })
  }
  return Response.json({
    version: outcome.version,
    summary: outcome.summary,
    safety: outcome.safety,
    parameters: outcome.parameters,
  })
}
