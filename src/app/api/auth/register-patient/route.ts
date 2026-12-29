import { NextResponse } from "next/server"
import { normalizeDialysisSchedule } from "@/lib/schedule"
import { createSession, hashPassword, isValidIsoDate, setSessionCookie } from "@/lib/server/auth"
import { isDatabaseConfigured, mapAccount, withTransaction } from "@/lib/server/db"
import { checkRateLimit, clientIpFromRequest } from "@/lib/server/rate-limit"

export async function POST(request: Request) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Pelayan PostgreSQL belum dikonfigurasi." }, { status: 503 })
  }
  const ip = clientIpFromRequest(request)
  const limit = checkRateLimit(`register-patient:${ip}`, 10, 15 * 60 * 1000)
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percubaan pendaftaran. Cuba sebentar lagi." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data pendaftaran tidak sah." }, { status: 400 })
  }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim().slice(0, 140) : ""
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
  const password = typeof body.password === "string" ? body.password : ""
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 40) : ""
  const sex = body.sex === "lelaki" || body.sex === "perempuan" ? body.sex : null
  const dateOfBirth = typeof body.dateOfBirth === "string" ? body.dateOfBirth.trim() : ""
  const centreId = typeof body.centreId === "string" ? body.centreId.trim() : ""
  const dryWeightKg = Number(body.dryWeightKg)
  const accessType =
    body.accessType === "fistula" || body.accessType === "graft" || body.accessType === "kateter"
      ? body.accessType
      : null
  const accessSite = typeof body.accessSite === "string" ? body.accessSite.trim().slice(0, 120) : ""
  const schedule = normalizeDialysisSchedule(typeof body.schedule === "string" ? body.schedule : "")
  const diagnosis = typeof body.diagnosis === "string" ? body.diagnosis.trim().slice(0, 240) : ""

  if (!fullName) return NextResponse.json({ error: "Nama penuh diperlukan." }, { status: 400 })
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Alamat emel tidak sah." }, { status: 400 })
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Kata laluan sekurang-kurangnya 8 aksara." }, { status: 400 })
  }
  if (!sex) return NextResponse.json({ error: "Pilih jantina." }, { status: 400 })
  if (!isValidIsoDate(dateOfBirth)) {
    return NextResponse.json({ error: "Tarikh lahir tidak sah." }, { status: 400 })
  }
  if (!centreId) return NextResponse.json({ error: "Pilih centre dialisis." }, { status: 400 })
  if (!Number.isFinite(dryWeightKg) || dryWeightKg < 20 || dryWeightKg > 200) {
    return NextResponse.json({ error: "Berat kering perlu antara 20 dan 200 kg." }, { status: 400 })
  }
  if (!accessType) return NextResponse.json({ error: "Pilih jenis tapak dialisis." }, { status: 400 })

  const passwordHash = await hashPassword(password)
  try {
    const created = await withTransaction(async (client) => {
      const centreCheck = await client.query("select 1 from public.centres where id = $1 limit 1", [centreId])
      if (!centreCheck.rowCount) return { error: "Centre dialisis yang dipilih tidak dijumpai.", status: 400 as const }

      const existingEmail = await client.query("select 1 from public.users where lower(email) = $1 limit 1", [email])
      if (existingEmail.rowCount) {
        return { error: "Emel ini sudah didaftarkan. Log masuk, atau guna emel lain.", status: 409 as const }
      }

      const userRes = await client.query(
        "insert into public.users (email, password_hash) values ($1, $2) returning id, email",
        [email, passwordHash],
      )
      const userId = String(userRes.rows[0].id)
      // Always force role='pesakit', status='menunggu', patient_id=null to eliminate IDOR.
      const accRes = await client.query(
        `insert into public.accounts (
          user_id, role, status, full_name, email, phone, sex, date_of_birth,
          centre_id, dry_weight_kg, access_type, access_site, schedule, diagnosis, patient_id
        ) values ($1, 'pesakit', 'menunggu', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, null)
        returning *`,
        [userId, fullName, email, phone, sex, dateOfBirth, centreId, dryWeightKg, accessType, accessSite, schedule, diagnosis],
      )
      return { userId, email, profile: mapAccount(accRes.rows[0]) }
    })

    if ("error" in created) {
      return NextResponse.json({ error: created.error }, { status: created.status })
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
      return NextResponse.json({ error: "Emel ini sudah didaftarkan." }, { status: 409 })
    }
    return NextResponse.json({ error: "Gagal menghantar permohonan pesakit." }, { status: 500 })
  }
}
