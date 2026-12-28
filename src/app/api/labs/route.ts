import { randomUUID } from "node:crypto"
import { NextResponse } from "next/server"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapLab, query } from "@/lib/server/db"
import { parseLabPayload } from "@/lib/server/validators"

export async function POST(request: Request) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data rekod darah tidak sah." }, { status: 400 })
  }

  const parsed = parseLabPayload(body)
  if ("error" in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const lab = parsed.data
  const id = typeof body.id === "string" && body.id.trim() ? body.id.trim().slice(0, 80) : randomUUID()

  const inserted = await query(
    `insert into public.blood_records (
      id, patient_id, taken_on, hemoglobin, urea_pre, urea_post, creatinine,
      potassium, phosphate, calcium, sodium, albumin, notes
    ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
    returning *`,
    [
      id, auth.patientId, lab.takenOn, lab.hemoglobin, lab.ureaPre, lab.ureaPost, lab.creatinine,
      lab.potassium, lab.phosphate, lab.calcium, lab.sodium, lab.albumin, lab.notes,
    ],
  )
  return NextResponse.json({ lab: mapLab(inserted.rows[0]) }, { status: 201 })
}
