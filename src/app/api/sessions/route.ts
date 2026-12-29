import { randomUUID } from "node:crypto"
import { NextResponse } from "next/server"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapSession, query } from "@/lib/server/db"
import { parseSessionPayload } from "@/lib/server/validators"

export async function POST(request: Request) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data sesi tidak sah." }, { status: 400 })
  }

  const parsed = parseSessionPayload(body)
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 })
  }
  const s = parsed.data
  const id = typeof body.id === "string" && body.id.trim() ? body.id.trim().slice(0, 80) : randomUUID()

  const centreCheck = await query("select 1 from public.centres where id = $1 limit 1", [s.centreId])
  if (!centreCheck.rowCount) {
    return NextResponse.json({ error: "Centre sesi tidak dijumpai." }, { status: 400 })
  }

  try {
    const inserted = await query(
      `insert into public.dialysis_sessions (
        id, patient_id, centre_id, session_date, status, arrival_weight_kg, post_weight_kg,
        dry_weight_kg, duration_min, systolic_pre, diastolic_pre, systolic_post, diastolic_post,
        pulse_pre, pulse_post, access_check_pre, access_check_post, pre_symptoms, interventions,
        notes, session_time, end_time, prescribed_duration_min, machine_uf_ml, uf_target_l, symptoms, updated_at
      ) values (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13,
        $14, $15, $16, $17, $18, $19,
        $20, $21, $22, $23, $24, $25, $26, now()
      ) returning *`,
      [
        id, auth.patientId, s.centreId, s.sessionDate, s.status, s.arrivalWeightKg, s.postWeightKg,
        s.dryWeightKg, s.durationMin, s.systolicPre, s.diastolicPre, s.systolicPost, s.diastolicPost,
        s.pulsePre, s.pulsePost, s.accessCheckPre, s.accessCheckPost, s.preSymptoms, s.interventions,
        s.notes, s.sessionTime, s.endTime, s.prescribedDurationMin, s.machineUfMl, s.ufTargetL, s.symptoms,
      ],
    )
    return NextResponse.json({ session: mapSession(inserted.rows[0]) }, { status: 201 })
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") {
      return NextResponse.json(
        { error: "Sesi pada tarikh tersebut sudah wujud. Kemas kini rekod sedia ada." },
        { status: 409 },
      )
    }
    return NextResponse.json({ error: "Gagal menyimpan sesi dialisis." }, { status: 500 })
  }
}
