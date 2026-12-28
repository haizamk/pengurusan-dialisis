import { NextResponse } from "next/server"
import { requireApprovedPatient } from "@/lib/server/auth"
import { query } from "@/lib/server/db"
import { readLabFile } from "@/lib/server/storage"

export async function GET(request: Request, ctx: RouteContext<"/api/lab-archive/documents/[id]/file">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params

  const docRes = await query(
    "select file_name, mime, storage_path from public.health_documents where id = $1 and patient_id = $2 limit 1",
    [id, auth.patientId],
  )
  const doc = docRes.rows[0]
  if (!doc || !doc.storage_path) {
    return NextResponse.json({ error: "Fail laporan tidak dijumpai." }, { status: 404 })
  }

  const bytes = await readLabFile(String(doc.storage_path))
  if (!bytes) {
    return NextResponse.json({ error: "Fail asal tiada dalam storan pelayan." }, { status: 404 })
  }

  const safeFileName = String(doc.file_name || "laporan").replace(/["\r\n]/g, "_")
  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": String(doc.mime || "application/octet-stream"),
      "Content-Disposition": `inline; filename="${safeFileName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  })
}
