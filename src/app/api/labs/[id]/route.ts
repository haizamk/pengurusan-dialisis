import { NextResponse } from "next/server"
import { parseLabPayload } from "@/lib/server/validators"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapLab, query } from "@/lib/server/db"

export async function PATCH(request: Request, ctx: RouteContext<"/api/labs/[id]">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data rekod darah tidak sah." }, { status: 400 })
  }

  const parsed = parseLabPayload(body)
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const lab = parsed.data

  const updated = await query(
    `update public.blood_records
        set taken_on = $3,
            hemoglobin = $4,
            urea_pre = $5,
            urea_post = $6,
            creatinine = $7,
            potassium = $8,
            phosphate = $9,
            calcium = $10,
            sodium = $11,
            albumin = $12,
            notes = $13
      where id = $1 and patient_id = $2
      returning *`,
    [
      id, auth.patientId, lab.takenOn, lab.hemoglobin, lab.ureaPre, lab.ureaPost, lab.creatinine,
      lab.potassium, lab.phosphate, lab.calcium, lab.sodium, lab.albumin, lab.notes,
    ],
  )
  if (!updated.rows[0]) {
    return NextResponse.json({ error: "Rekod darah tidak dijumpai." }, { status: 404 })
  }
  return NextResponse.json({ lab: mapLab(updated.rows[0]) })
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/labs/[id]">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params

  const deleted = await query(
    "delete from public.blood_records where id = $1 and patient_id = $2 returning id",
    [id, auth.patientId],
  )
  if (!deleted.rowCount) {
    return NextResponse.json({ error: "Rekod darah tidak dijumpai." }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
