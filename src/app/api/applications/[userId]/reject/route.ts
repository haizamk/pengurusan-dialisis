import { NextResponse } from "next/server"
import { requireSuperAdmin } from "@/lib/server/auth"
import { withTransaction } from "@/lib/server/db"

export async function POST(request: Request, ctx: RouteContext<"/api/applications/[userId]/reject">) {
  const auth = await requireSuperAdmin(request)
  if (!auth.ok) return auth.response
  const { userId } = await ctx.params

  const updated = await withTransaction(async (client) => {
    const res = await client.query(
      "update public.accounts set status = 'tolak' where user_id = $1 and role = 'pesakit' returning user_id",
      [userId],
    )
    if (!res.rowCount) return false
    await client.query(
      "insert into public.admin_audits (actor_id, action, target_user) values ($1, 'tolak', $2)",
      [auth.ctx.userId, userId],
    )
    return true
  })

  if (!updated) {
    return NextResponse.json({ error: "Permohonan tidak dijumpai." }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
