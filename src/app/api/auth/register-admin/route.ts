import { NextResponse } from "next/server"
import { createSession, hashPassword, setSessionCookie } from "@/lib/server/auth"
import { isDatabaseConfigured, mapAccount, withTransaction } from "@/lib/server/db"
import { checkRateLimit, clientIpFromRequest } from "@/lib/server/rate-limit"

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Pelayan PostgreSQL belum dikonfigurasi." }, { status: 503 })
  }
  const ip = clientIpFromRequest(request)
  const limit = checkRateLimit(`register-admin:${ip}`, 5, 15 * 60 * 1000)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percubaan pendaftaran. Cuba sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    )
  }

  let body: { fullName?: unknown; email?: unknown; password?: unknown }
  try {
    body = (await request.json()) as { fullName?: unknown; email?: unknown; password?: unknown }
  } catch {
    return NextResponse.json({ error: "Data pendaftaran tidak sah." }, { status: 400 })
  }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim().slice(0, 120) : ""
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
  const password = typeof body.password === "string" ? body.password : ""

  if (!fullName) {
    return NextResponse.json({ error: "Nama penuh diperlukan." }, { status: 400 })
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Alamat emel tidak sah." }, { status: 400 })
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Kata laluan sekurang-kurangnya 8 aksara." }, { status: 400 })
  }

  const passwordHash = await hashPassword(password)
  try {
    const created = await withTransaction(async (client) => {
      const existingAdmin = await client.query(
        "select 1 from public.accounts where role = 'super_admin' limit 1",
      )
      if (existingAdmin.rowCount && existingAdmin.rowCount > 0) {
        return { conflict: "admin" as const }
      }
      const existingEmail = await client.query(
        "select 1 from public.users where lower(email) = $1 limit 1",
        [email],
      )
      if (existingEmail.rowCount && existingEmail.rowCount > 0) {
        return { conflict: "email" as const }
      }

      const userRes = await client.query(
        "insert into public.users (email, password_hash) values ($1, $2) returning id, email",
        [email, passwordHash],
      )
      const userId = String(userRes.rows[0].id)
      const accRes = await client.query(
        `insert into public.accounts (user_id, role, status, full_name, email)
         values ($1, 'super_admin', 'lulus', $2, $3)
         returning *`,
        [userId, fullName, email],
      )
      return { userId, email, profile: mapAccount(accRes.rows[0]) }
    })

    if ("conflict" in created) {
      if (created.conflict === "admin") {
        return NextResponse.json({ error: "Akaun super admin sudah wujud." }, { status: 409 })
      }
      return NextResponse.json({ error: "Emel ini sudah didaftarkan." }, { status: 409 })
    }

    const token = await createSession(created.userId)
    const response = NextResponse.json({
      user: { id: created.userId, email: created.email },
      profile: created.profile,
    })
    setSessionCookie(response, token, request)
    return response
  } catch (error) {
    const pgCode = (error as { code?: string })?.code
    if (pgCode === "23505") {
      return NextResponse.json({ error: "Super admin atau emel ini sudah wujud." }, { status: 409 })
    }
    return NextResponse.json({ error: "Gagal mencipta akaun super admin." }, { status: 500 })
  }
}
