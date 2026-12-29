import { randomUUID } from "node:crypto"
import { connection, NextResponse } from "next/server"
import { requireSuperAdmin } from "@/lib/server/auth"
import { isDatabaseConfigured, mapCentre, query } from "@/lib/server/db"

export async function GET() {
  await connection()
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ centres: [] })
  }
  const result = await query("select * from public.centres order by name asc")
  return NextResponse.json({ centres: result.rows.map(mapCentre) })
}

export async function POST(request: Request) {
  const auth = await requireSuperAdmin(request)
  if (!auth.ok) return auth.response

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data centre tidak sah." }, { status: 400 })
  }

  const id = typeof body.id === "string" && body.id.trim() ? body.id.trim().slice(0, 80) : randomUUID()
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 140) : ""
  const city = typeof body.city === "string" ? body.city.trim().slice(0, 100) : ""
  const state = typeof body.state === "string" ? body.state.trim().slice(0, 100) : ""
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : ""

  if (!name || !city || !state) {
    return NextResponse.json({ error: "Nama centre, bandar, dan negeri diperlukan." }, { status: 400 })
  }

  const inserted = await query(
    `insert into public.centres (id, name, city, state, phone)
     values ($1, $2, $3, $4, $5)
     returning *`,
    [id, name, city, state, phone],
  )
  return NextResponse.json({ centre: mapCentre(inserted.rows[0]) }, { status: 201 })
}
