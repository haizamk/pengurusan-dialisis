import { connection, NextResponse } from "next/server"
import { getSessionContext, superAdminExists } from "@/lib/server/auth"
import { isDatabaseConfigured } from "@/lib/server/db"

export async function GET(request: Request) {
  await connection()
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      configured: false,
      mode: "local",
      hasSuperAdmin: false,
      user: null,
      profile: null,
    })
  }
  try {
    const [ctx, exists] = await Promise.all([getSessionContext(request), superAdminExists()])
    return NextResponse.json({
      configured: true,
      mode: "server",
      hasSuperAdmin: exists,
      user: ctx ? { id: ctx.userId, email: ctx.email } : null,
      profile: ctx?.profile ?? null,
    })
  } catch (error) {
    console.error("[auth/session] error:", error instanceof Error ? error.message : error)
    return NextResponse.json(
      {
        configured: true,
        mode: "server",
        hasSuperAdmin: null,
        user: null,
        profile: null,
        error: "Tidak dapat menghubungi pangkalan data PostgreSQL.",
      },
      { status: 503 },
    )
  }
}
