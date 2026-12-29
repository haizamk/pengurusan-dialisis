import { NextResponse } from "next/server"
import { normalizeDialysisSchedule } from "@/lib/schedule"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapPatient, withTransaction } from "@/lib/server/db"

export async function PATCH(request: Request, ctx: RouteContext<"/api/patients/[id]">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params
  if (id !== auth.patientId) {
    return NextResponse.json({ error: "Tidak dibenarkan mengubah rekod pesakit lain." }, { status: 403 })
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data pesakit tidak sah." }, { status: 400 })
  }

  const hasDry = body.dryWeightKg !== undefined && body.dryWeightKg !== null && body.dryWeightKg !== ""
  const hasSchedule = typeof body.schedule === "string"
  if (!hasDry && !hasSchedule) {
    return NextResponse.json({ error: "Tiada medan yang sah untuk dikemas kini." }, { status: 400 })
  }

  let dryWeightKg: number | null = null
  if (hasDry) {
    const parsed = Number(body.dryWeightKg)
    if (!Number.isFinite(parsed) || parsed < 20 || parsed > 200) {
      return NextResponse.json({ error: "Berat kering perlu antara 20 dan 200 kg." }, { status: 400 })
    }
    dryWeightKg = parsed
  }

  const normalizedSchedule = hasSchedule ? normalizeDialysisSchedule(body.schedule as string) : null

  // Only allow safe self-update of dryWeightKg and persistent schedule; prevent tampering with mrn/active/centre/identity.
  const patient = await withTransaction(async (client) => {
    const updated = await client.query(
      `update public.patients
          set dry_weight_kg = coalesce($2, dry_weight_kg),
              schedule = coalesce($3, schedule)
        where id = $1
        returning *`,
      [auth.patientId, dryWeightKg, normalizedSchedule],
    )
    if (!updated.rows[0]) return null
    await client.query(
      `update public.accounts
          set dry_weight_kg = coalesce($2, dry_weight_kg),
              schedule = coalesce($3, schedule)
        where user_id = $1`,
      [auth.ctx.userId, dryWeightKg, normalizedSchedule],
    )
    return mapPatient(updated.rows[0])
  })

  if (!patient) {
    return NextResponse.json({ error: "Rekod pesakit tidak dijumpai." }, { status: 404 })
  }
  return NextResponse.json({ patient })
}
