import { createHash, randomUUID } from "node:crypto"
import { NextResponse } from "next/server"
import { labFileKind, validateLabFile } from "@/lib/lab-parse"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapLabDocument, query } from "@/lib/server/db"
import { saveLabFile } from "@/lib/server/storage"

export async function POST(request: Request) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return NextResponse.json({ error: "Muat naik fail tidak dapat dibaca." }, { status: 400 })
  }

  const file = form.get("file")
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Fail laporan tidak dihantar." }, { status: 400 })
  }

  const allowDuplicate = form.get("allowDuplicate") === "true"
  const note = typeof form.get("note") === "string" ? String(form.get("note")).slice(0, 1000) : "Sedang membaca laporan."
  const bytes = new Uint8Array(await file.arrayBuffer())
  const fileName = (file.name || "laporan.pdf").slice(0, 180)
  const mime = file.type || "application/octet-stream"

  const problem = validateLabFile({ name: fileName, type: mime, size: bytes.length }, bytes)
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  const kind = labFileKind({ name: fileName, type: mime }, bytes)
  if (!kind) {
    return NextResponse.json({ error: "Kandungan fail tidak sepadan dengan PDF, JPG atau PNG." }, { status: 400 })
  }
  const canonicalMime = kind === "pdf" ? "application/pdf" : kind === "png" ? "image/png" : "image/jpeg"
  const sha256 = createHash("sha256").update(bytes).digest("hex")

  if (!allowDuplicate) {
    const dupRes = await query(
      "select * from public.health_documents where patient_id = $1 and sha256 = $2 order by uploaded_at desc limit 1",
      [auth.patientId, sha256],
    )
    if (dupRes.rows[0]) {
      return NextResponse.json({ duplicate: mapLabDocument(dupRes.rows[0]) })
    }
  }

  const id = randomUUID()
  const storagePath = await saveLabFile(auth.patientId, id, fileName, bytes)
  const inserted = await query(
    `insert into public.health_documents (
      id, patient_id, report_date, uploaded_at, file_name, mime, byte_size, sha256,
      storage_path, processing_status, extraction_status, review_status, note, diagnostic
    ) values (
      $1, $2, null, now(), $3, $4, $5, $6,
      $7, 'membaca', 'gagal', 'perlu_semakan', $8, null
    ) returning *`,
    [id, auth.patientId, fileName, canonicalMime, bytes.length, sha256, storagePath, note],
  )
  return NextResponse.json({ document: mapLabDocument(inserted.rows[0]) }, { status: 201 })
}
