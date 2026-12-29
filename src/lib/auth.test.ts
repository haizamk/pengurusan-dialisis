import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import test from "node:test"
import { createUuid, sha256FallbackHex } from "./client-crypto"
import {
  hashPassword,
  isSecureRequest,
  isValidIsoDate,
  parseCookieHeader,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "./server/auth"

test("hashPassword dan verifyPassword menggunakan scrypt bersalt rawak", async () => {
  const first = await hashPassword("KataLaluan#123")
  const second = await hashPassword("KataLaluan#123")

  assert.notEqual(first, second)
  assert.match(first, /^scrypt\$/)
  assert.equal(await verifyPassword("KataLaluan#123", first), true)
  assert.equal(await verifyPassword("KataLaluan#123", second), true)
  assert.equal(await verifyPassword("salah", first), false)
  assert.equal(await verifyPassword("KataLaluan#123", "hash-tidak-sah"), false)
  assert.equal(await verifyPassword("KataLaluan#123", "scrypt$abc$def"), false)
})

test("parseCookieHeader mengekstrak cookie sesi yang betul", () => {
  const header = `theme=light; ${SESSION_COOKIE_NAME}=tok_abc%2F123; other=value`
  assert.equal(parseCookieHeader(header, SESSION_COOKIE_NAME), "tok_abc/123")
  assert.equal(parseCookieHeader(header, "tiada"), null)
  assert.equal(parseCookieHeader(null, SESSION_COOKIE_NAME), null)
})

test("isSecureRequest menghormati x-forwarded-proto, URL, dan override COOKIE_SECURE", () => {
  const oldOverride = process.env.COOKIE_SECURE
  try {
    delete process.env.COOKIE_SECURE
    assert.equal(
      isSecureRequest(new Request("http://localhost:3000/api/auth/session", { headers: { "x-forwarded-proto": "https" } })),
      true,
    )
    assert.equal(
      isSecureRequest(new Request("http://localhost:3000/api/auth/session", { headers: { "x-forwarded-proto": "http" } })),
      false,
    )
    assert.equal(isSecureRequest(new Request("https://dialisis.example.com/api/auth/session")), true)
    assert.equal(isSecureRequest(new Request("http://localhost:3000/api/auth/session")), false)

    process.env.COOKIE_SECURE = "true"
    assert.equal(isSecureRequest(new Request("http://localhost:3000/api/auth/session")), true)

    process.env.COOKIE_SECURE = "false"
    assert.equal(
      isSecureRequest(new Request("https://dialisis.example.com/api/auth/session", { headers: { "x-forwarded-proto": "https" } })),
      false,
    )
  } finally {
    if (oldOverride === undefined) delete process.env.COOKIE_SECURE
    else process.env.COOKIE_SECURE = oldOverride
  }
})

test("isValidIsoDate mengesahkan tarikh kalendar YYYY-MM-DD", () => {
  assert.equal(isValidIsoDate("2026-03-12"), true)
  assert.equal(isValidIsoDate("2026-02-30"), false)
  assert.equal(isValidIsoDate("12/03/2026"), false)
  assert.equal(isValidIsoDate(""), false)
})

test("createUuid menghasilkan UUID v4 sah dan unik", () => {
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
  const first = createUuid()
  const second = createUuid()
  assert.match(first, uuidPattern)
  assert.match(second, uuidPattern)
  assert.notEqual(first, second)
})

test("sha256FallbackHex sepadan tepat dengan node:crypto SHA-256", () => {
  const encoder = new TextEncoder()
  const multiBlock = new Uint8Array(200)
  for (let i = 0; i < multiBlock.length; i += 1) multiBlock[i] = (i * 31) % 256
  const vectors = [
    new Uint8Array(0),
    encoder.encode("abc"),
    encoder.encode("Laporan Dialisis 12/03/2026"),
    multiBlock,
  ]
  for (const input of vectors) {
    const expected = createHash("sha256").update(input).digest("hex")
    assert.equal(sha256FallbackHex(input), expected)
  }
})
