import { connection, NextResponse } from "next/server"
import { isDatabaseConfigured, query } from "@/lib/server/db"

export async function GET() {
  await connection()
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: true, mode: "local", db: "unconfigured" })
  }
  try {
    await query("select 1")
    return NextResponse.json({ ok: true, mode: "server", db: "ok" })
  } catch {
    return NextResponse.json({ ok: false, mode: "server", db: "error" }, { status: 503 })
  }
}
