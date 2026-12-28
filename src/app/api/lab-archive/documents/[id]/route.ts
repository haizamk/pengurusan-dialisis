import { NextResponse } from "next/server"
import { requireApprovedPatient } from "@/lib/server/auth"
import { withTransaction } from "@/lib/server/db"
import { deleteLabFile } from "@/lib/server/storage"

export async function DELETE(request: Request, ctx: RouteContext<"/api/lab-archive/documents/[id]">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params

  const deleted = await withTransaction(async (client) => {
    const docRes = await client.query(
      "select storage_path from public.health_documents where id = $1 and patient_id = $2 limit 1",
      [id, auth.patientId],
    )
    if (!docRes.rows[0]) return { found: false as const, storagePath: null }
    const storagePath = docRes.rows[0].storage_path ? String(docRes.rows[0].storage_path) : null
    // Remove unconfirmed observations extracted from this document; confirmed observations remain via ON DELETE SET NULL.
    await client.query(
      "delete from public.lab_observations where patient_id = $1 and document_id = $2 and status <> 'disahkan'",
      [auth.patientId, id],
    )
    await client.query(
      "delete from public.health_documents where id = $1 and patient_id = $2",
      [id, auth.patientId],
    )
    return { found: true as const, storagePath }
  })

  if (!deleted.found) {
    return NextResponse.json({ error: "Dokumen tidak dijumpai." }, { status: 404 })
  }
  await deleteLabFile(deleted.storagePath)
  return NextResponse.json({ ok: true })
}
