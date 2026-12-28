import { NextResponse } from "next/server"
import { createSession, setSessionCookie, verifyPassword } from "@/lib/server/auth"
import { isDatabaseConfigured, mapAccount, query } from "@/lib/server/db"
import { checkRateLimit, clientIpFromRequest } from "@/lib/server/rate-limit"

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Pelayan PostgreSQL belum dikonfigurasi." }, { status: 503 })
  }
  const ip = clientIpFromRequest(request)
  const limit = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percubaan log masuk. Cuba sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    )
  }

  let body: { email?: unknown; password?: unknown }
  try {
    body = (await request.json()) as { email?: unknown; password?: unknown }
  } catch {
    return NextResponse.json({ error: "Data log masuk tidak sah." }, { status: 400 })
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
  const password = typeof body.password === "string" ? body.password : ""
  if (!email || !password) {
    return NextResponse.json({ error: "Emel dan kata laluan diperlukan." }, { status: 400 })
  }

  const result = await query(
    `select u.id as auth_user_id, u.email as auth_email, u.password_hash,
            a.user_id, a.role, a.status, a.full_name, a.email, a.phone,
            a.sex, a.date_of_birth, a.centre_id, a.dry_weight_kg,
            a.access_type, a.access_site, a.schedule, a.diagnosis, a.patient_id
       from public.users u
       left join public.accounts a on a.user_id = u.id
      where lower(u.email) = $1
      limit 1`,
    [email],
  )
  const row = result.rows[0]
  if (!row || !(await verifyPassword(password, String(row.password_hash)))) {
    return NextResponse.json({ error: "Emel atau kata laluan tidak sepadan." }, { status: 401 })
  }

  const userId = String(row.auth_user_id)
  const token = await createSession(userId)
  const profile = row.user_id ? mapAccount(row) : null
  const response = NextResponse.json({
    user: { id: userId, email: String(row.auth_email) },
    profile: profile ? { ...profile, email: profile.email || String(row.auth_email) } : null,
  })
  setSessionCookie(response, token, request)
  return response
}
