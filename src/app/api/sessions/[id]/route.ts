import { NextResponse } from "next/server"
import { parseSessionPayload } from "@/lib/server/validators"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapSession, query } from "@/lib/server/db"

export async function PATCH(request: Request, ctx: RouteContext<"/api/sessions/[id]">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params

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

  const centreCheck = await query("select 1 from public.centres where id = $1 limit 1", [s.centreId])
  if (!centreCheck.rowCount) {
    return NextResponse.json({ error: "Centre sesi tidak dijumpai." }, { status: 400 })
  }

  try {
    const updated = await query(
      `update public.dialysis_sessions
          set centre_id = $3,
              session_date = $4,
              status = $5,
              arrival_weight_kg = $6,
              post_weight_kg = $7,
              dry_weight_kg = $8,
              duration_min = $9,
              systolic_pre = $10,
              diastolic_pre = $11,
              systolic_post = $12,
              diastolic_post = $13,
              pulse_pre = $14,
              pulse_post = $15,
              access_check_pre = $16,
              access_check_post = $17,
              pre_symptoms = $18,
              interventions = $19,
              notes = $20,
              session_time = $21,
              end_time = $22,
              prescribed_duration_min = $23,
              machine_uf_ml = $24,
              uf_target_l = $25,
              symptoms = $26,
              updated_at = now()
        where id = $1 and patient_id = $2
        returning *`,
      [
        id, auth.patientId, s.centreId, s.sessionDate, s.status, s.arrivalWeightKg, s.postWeightKg,
        s.dryWeightKg, s.durationMin, s.systolicPre, s.diastolicPre, s.systolicPost, s.diastolicPost,
        s.pulsePre, s.pulsePost, s.accessCheckPre, s.accessCheckPost, s.preSymptoms, s.interventions,
        s.notes, s.sessionTime, s.endTime, s.prescribedDurationMin, s.machineUfMl, s.ufTargetL, s.symptoms,
      ],
    )
    if (!updated.rows[0]) {
      return NextResponse.json({ error: "Sesi dialisis tidak dijumpai." }, { status: 404 })
    }
    return NextResponse.json({ session: mapSession(updated.rows[0]) })
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") {
      return NextResponse.json(
        { error: "Sesi pada tarikh tersebut sudah wujud. Kemas kini rekod sedia ada." },
        { status: 409 },
      )
    }
    return NextResponse.json({ error: "Gagal mengemas kini sesi dialisis." }, { status: 500 })
  }
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/sessions/[id]">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params

  const deleted = await query(
    "delete from public.dialysis_sessions where id = $1 and patient_id = $2 returning id",
    [id, auth.patientId],
  )
  if (!deleted.rowCount) {
    return NextResponse.json({ error: "Sesi dialisis tidak dijumpai." }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
