import { NextResponse } from "next/server"
import { requireAuth } from "@/lib/server/auth"
import { mapAccount, mapCentre, mapLab, mapPatient, mapSession, query } from "@/lib/server/db"

export async function GET(request: Request) {
  const auth = await requireAuth(request)
  if (!auth.ok) return auth.response

  const profile = auth.ctx.profile
  const centresRes = await query("select * from public.centres order by name asc")
  const centres = centresRes.rows.map(mapCentre)

  if (!profile) {
    return NextResponse.json({
      profile: null,
      applications: [],
      data: { centres, patients: [], sessions: [], labs: [] },
    })
  }

  if (profile.role === "super_admin" && profile.status === "lulus") {
    const appsRes = await query(
      "select * from public.accounts where role = 'pesakit' order by created_at asc",
    )
    // Redact clinical fields (diagnosis, dryWeightKg, accessType, etc.) from Master Admin view.
    const applications = appsRes.rows.map((row) => mapAccount(row, { redactClinical: true }))
    return NextResponse.json({
      profile,
      applications,
      data: { centres, patients: [], sessions: [], labs: [] },
    })
  }

  if (profile.role === "pesakit" && profile.status === "lulus" && profile.patientId) {
    const [patientsRes, sessionsRes, labsRes] = await Promise.all([
      query("select * from public.patients where id = $1 limit 1", [profile.patientId]),
      query("select * from public.dialysis_sessions where patient_id = $1 order by session_date asc, created_at asc", [profile.patientId]),
      query("select * from public.blood_records where patient_id = $1 order by taken_on asc, created_at asc", [profile.patientId]),
    ])
    return NextResponse.json({
      profile,
      applications: [],
      data: {
        centres,
        patients: patientsRes.rows.map(mapPatient),
        sessions: sessionsRes.rows.map(mapSession),
        labs: labsRes.rows.map(mapLab),
      },
    })
  }

  return NextResponse.json({
    profile,
    applications: [],
    data: { centres, patients: [], sessions: [], labs: [] },
  })
}
