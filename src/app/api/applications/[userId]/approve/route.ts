import { randomUUID } from "node:crypto"
import { NextResponse } from "next/server"
import { normalizeDialysisSchedule } from "@/lib/schedule"
import { requireSuperAdmin } from "@/lib/server/auth"
import { withTransaction } from "@/lib/server/db"

export async function POST(request: Request, ctx: RouteContext<"/api/applications/[userId]/approve">) {
  const auth = await requireSuperAdmin(request)
  if (!auth.ok) return auth.response
  const { userId } = await ctx.params

  try {
    const result = await withTransaction(async (client) => {
      const accRes = await client.query(
        "select * from public.accounts where user_id = $1 and role = 'pesakit' for update",
        [userId],
      )
      const acc = accRes.rows[0]
      if (!acc) return { error: "Permohonan tidak dijumpai.", status: 404 as const }
      if (acc.status === "lulus" && acc.patient_id) {
        return { patientId: String(acc.patient_id) }
      }
      if (!acc.sex || !acc.date_of_birth || !acc.centre_id || !acc.access_type || acc.dry_weight_kg == null || Number(acc.dry_weight_kg) <= 0) {
        return {
          error: "Permohonan tidak lengkap. Pesakit perlu mendaftar semula dengan centre, berat kering, dan tapak.",
          status: 400 as const,
        }
      }

      // SECURITY: Always generate a brand-new UUID rather than trusting any pre-populated patient_id.
      const newPatientId = randomUUID()
      const mrn = `PPD-${newPatientId.slice(0, 8).toUpperCase()}`
      const schedule = normalizeDialysisSchedule(String(acc.schedule ?? ""))
      await client.query(
        `insert into public.patients (
          id, full_name, mrn, sex, date_of_birth, phone, centre_id, dry_weight_kg,
          access_type, access_site, schedule, diagnosis, notes, active
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true)`,
        [
          newPatientId,
          String(acc.full_name),
          mrn,
          String(acc.sex),
          acc.date_of_birth,
          String(acc.phone ?? ""),
          String(acc.centre_id),
          Number(acc.dry_weight_kg),
          String(acc.access_type),
          String(acc.access_site ?? ""),
          schedule,
          String(acc.diagnosis ?? ""),
          "Didaftarkan sendiri dan diluluskan super admin.",
        ],
      )
      await client.query(
        "update public.accounts set status = 'lulus', patient_id = $2, schedule = $3 where user_id = $1",
        [userId, newPatientId, schedule],
      )
      await client.query(
        "insert into public.admin_audits (actor_id, action, target_user) values ($1, 'lulus', $2)",
        [auth.ctx.userId, userId],
      )
      return { patientId: newPatientId }
    })

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }
    return NextResponse.json({ ok: true, patientId: result.patientId })
  } catch {
    return NextResponse.json({ error: "Gagal meluluskan permohonan." }, { status: 500 })
  }
}
