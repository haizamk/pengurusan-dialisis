import assert from "node:assert/strict"
import test from "node:test"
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
