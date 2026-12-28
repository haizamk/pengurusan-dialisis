import type { AccountProfile, PatientSignup } from "@/lib/types"

export type SessionPayload = {
  configured: boolean
  mode: "local" | "server"
  hasSuperAdmin: boolean | null
  user: { id: string; email: string } | null
  profile: AccountProfile | null
  error?: string
}

export function generatePassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")
}

async function readJsonError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === "string" && body.error.trim()) return body.error
  } catch {
    // Ignore malformed JSON body.
  }
  return fallback
}

export async function fetchSession(): Promise<SessionPayload> {
  const response = await fetch("/api/auth/session", {
    method: "GET",
    cache: "no-store",
    credentials: "same-origin",
  })
  const body = (await response.json()) as SessionPayload
  if (!response.ok && !body.mode) {
    throw new Error(body.error ?? "Gagal menyemak sesi pelayan.")
  }
  return body
}

export async function signInWithPassword(email: string, password: string) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ email: email.trim(), password }),
  })
  if (!response.ok) throw new Error(await readJsonError(response, "Log masuk gagal."))
  return (await response.json()) as { user: { id: string; email: string }; profile: AccountProfile | null }
}

export async function signUpPatientRequest(input: PatientSignup) {
  const response = await fetch("/api/auth/register-patient", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(input),
  })
  if (!response.ok) throw new Error(await readJsonError(response, "Pendaftaran pesakit gagal."))
  return (await response.json()) as { user: { id: string; email: string }; profile: AccountProfile | null }
}

export async function signUpSuperAdminRequest(fullName: string, email: string, password: string) {
  const response = await fetch("/api/auth/register-admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ fullName, email, password }),
  })
  if (!response.ok) throw new Error(await readJsonError(response, "Pendaftaran super admin gagal."))
  return (await response.json()) as { user: { id: string; email: string }; profile: AccountProfile | null }
}

export async function signOutRequest() {
  const response = await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "same-origin",
  })
  if (!response.ok) throw new Error(await readJsonError(response, "Gagal log keluar."))
}

export async function clearClientHealthCaches() {
  if (typeof window === "undefined") return
  try {
    const keysToRemove: string[] = []
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)
      if (!key) continue
      if (
        key === "ppd.v1" ||
        key === "ppd.session-extra.v1" ||
        key === "ppd.lab-archive.v1" ||
        key.startsWith("ppd.catatan.")
      ) {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) window.localStorage.removeItem(key)
  } catch {
    // Ignore storage cleanup failures.
  }
  try {
    if ("indexedDB" in window) {
      await new Promise<void>((resolve) => {
        const req = window.indexedDB.deleteDatabase("ppd-lab-files")
        req.onsuccess = () => resolve()
        req.onerror = () => resolve()
        req.onblocked = () => resolve()
      })
    }
  } catch {
    // Ignore IndexedDB cleanup failures.
  }
}
