import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { NextResponse } from "next/server"
import { isDatabaseConfigured, mapAccount, query } from "@/lib/server/db"
import type { AccountProfile } from "@/lib/types"

const scryptAsync = promisify(scrypt)
export const SESSION_COOKIE_NAME = "ppd_session"
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const derived = (await scryptAsync(password, salt, 64)) as Buffer
  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$")
  if (parts.length !== 3 || parts[0] !== "scrypt") return false
  const salt = Buffer.from(parts[1], "base64url")
  const expected = Buffer.from(parts[2], "base64url")
  if (salt.length === 0 || expected.length !== 64) return false
  const derived = (await scryptAsync(password, salt, 64)) as Buffer
  return timingSafeEqual(derived, expected)
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url")
}

export function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET?.trim()
  if (secret) {
    return createHmac("sha256", secret).update(token).digest("hex")
  }
  return createHash("sha256").update(token).digest("hex")
}

export function isSecureRequest(request: Request): boolean {
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase()
  if (override === "true" || override === "1") return true
  if (override === "false" || override === "0") return false
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase()
  if (forwardedProto) return forwardedProto === "https"
  return request.url.startsWith("https://")
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim()
    const eq = trimmed.indexOf("=")
    if (eq === -1) continue
    if (trimmed.slice(0, eq) === name) {
      return decodeURIComponent(trimmed.slice(eq + 1))
    }
  }
  return null
}

export async function createSession(userId: string): Promise<string> {
  const token = generateSessionToken()
  const tokenHash = hashSessionToken(token)
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000)
  await query(
    "insert into public.user_sessions (token_hash, user_id, expires_at) values ($1, $2, $3)",
    [tokenHash, userId, expiresAt.toISOString()],
  )
  // Best-effort cleanup of expired sessions.
  void query("delete from public.user_sessions where expires_at < now()").catch(() => {})
  return token
}

export async function deleteSession(token: string | null) {
  if (!token || !isDatabaseConfigured()) return
  const tokenHash = hashSessionToken(token)
  await query("delete from public.user_sessions where token_hash = $1", [tokenHash])
}

export function setSessionCookie(response: NextResponse, token: string, request: Request) {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure: isSecureRequest(request),
  })
}

export function clearSessionCookie(response: NextResponse, request: Request) {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: isSecureRequest(request),
  })
}

export type SessionContext = {
  userId: string
  email: string
  profile: AccountProfile | null
  token: string
}

export async function getSessionContext(request: Request): Promise<SessionContext | null> {
  if (!isDatabaseConfigured()) return null
  const token = parseCookieHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME)
  if (!token) return null
  const tokenHash = hashSessionToken(token)
  const result = await query(
    `select u.id as auth_user_id, u.email as auth_email,
            a.user_id, a.role, a.status, a.full_name, a.email, a.phone,
            a.sex, a.date_of_birth, a.centre_id, a.dry_weight_kg,
            a.access_type, a.access_site, a.schedule, a.diagnosis, a.patient_id
       from public.user_sessions s
       join public.users u on u.id = s.user_id
       left join public.accounts a on a.user_id = u.id
      where s.token_hash = $1 and s.expires_at > now()
      limit 1`,
    [tokenHash],
  )
  const row = result.rows[0]
  if (!row) return null
  const profile = row.user_id ? mapAccount(row) : null
  return {
    userId: String(row.auth_user_id),
    email: String(row.auth_email),
    profile: profile ? { ...profile, email: profile.email || String(row.auth_email) } : null,
    token,
  }
}

export async function superAdminExists(): Promise<boolean> {
  const result = await query("select exists (select 1 from public.accounts where role = 'super_admin') as exists")
  return Boolean(result.rows[0]?.exists)
}

export async function requireAuth(request: Request): Promise<
  | { ok: true; ctx: SessionContext }
  | { ok: false; response: NextResponse }
> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json({ error: "DATABASE_URL belum dikonfigurasi pada pelayan." }, { status: 503 }),
    }
  }
  const ctx = await getSessionContext(request)
  if (!ctx) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sesi log masuk diperlukan." }, { status: 401 }),
    }
  }
  return { ok: true, ctx }
}

export async function requireSuperAdmin(request: Request): Promise<
  | { ok: true; ctx: SessionContext }
  | { ok: false; response: NextResponse }
> {
  const auth = await requireAuth(request)
  if (!auth.ok) return auth
  if (auth.ctx.profile?.role !== "super_admin" || auth.ctx.profile.status !== "lulus") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Hanya super admin yang dibenarkan." }, { status: 403 }),
    }
  }
  return auth
}

export async function requireApprovedPatient(request: Request): Promise<
  | { ok: true; ctx: SessionContext; patientId: string }
  | { ok: false; response: NextResponse }
> {
  const auth = await requireAuth(request)
  if (!auth.ok) return auth
  const profile = auth.ctx.profile
  if (!profile || profile.role !== "pesakit" || profile.status !== "lulus" || !profile.patientId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Sesi pesakit yang diluluskan diperlukan." }, { status: 403 }),
    }
  }
  return { ok: true, ctx: auth.ctx, patientId: profile.patientId }
}

export function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
