import { NextResponse } from "next/server"
import { clearSessionCookie, deleteSession, parseCookieHeader, SESSION_COOKIE_NAME } from "@/lib/server/auth"

export async function POST(request: Request) {
  const token = parseCookieHeader(request.headers.get("cookie"), SESSION_COOKIE_NAME)
  await deleteSession(token).catch(() => {})
  const response = NextResponse.json({ ok: true })
  clearSessionCookie(response, request)
  return response
}
