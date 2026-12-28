import { NextResponse } from "next/server"
import { requireSuperAdmin } from "@/lib/server/auth"
import { mapCentre, query } from "@/lib/server/db"

export async function PATCH(request: Request, ctx: RouteContext<"/api/centres/[id]">) {
  const auth = await requireSuperAdmin(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data centre tidak sah." }, { status: 400 })
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 140) : ""
  const city = typeof body.city === "string" ? body.city.trim().slice(0, 100) : ""
  const state = typeof body.state === "string" ? body.state.trim().slice(0, 100) : ""
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : ""

  if (!name || !city || !state) {
    return NextResponse.json({ error: "Nama centre, bandar, dan negeri diperlukan." }, { status: 400 })
  }

  const updated = await query(
    `update public.centres
        set name = $2, city = $3, state = $4, phone = $5
      where id = $1
      returning *`,
    [id, name, city, state, phone],
  )
  if (!updated.rows[0]) {
    return NextResponse.json({ error: "Centre tidak dijumpai." }, { status: 404 })
  }
  return NextResponse.json({ centre: mapCentre(updated.rows[0]) })
}
