import { createSeed } from "@/lib/seed"
import type {
  AccountProfile,
  BloodRecord,
  Centre,
  Database,
  DialysisSession,
  Patient,
} from "@/lib/types"

const STORAGE_KEY = "ppd.v1"

async function apiError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === "string" && body.error.trim()) return body.error
  } catch {
    // Ignore non-JSON body.
  }
  return fallback
}

export function readLocal(): Database | null {
  if (typeof window === "undefined") return null
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Database
    if (!parsed.centres || !parsed.patients || !parsed.sessions || !parsed.labs) return null
    return parsed
  } catch {
    return null
  }
}

export function writeLocal(data: Database) {
  if (typeof window === "undefined") return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function clearLocal() {
  if (typeof window === "undefined") return
  window.localStorage.removeItem(STORAGE_KEY)
}

export function loadLocalDatabase(): Database {
  return readLocal() ?? createSeed()
}

export async function fetchBootstrap(): Promise<{
  profile: AccountProfile | null
  applications: AccountProfile[]
  data: Database
}> {
  const response = await fetch("/api/bootstrap", {
    method: "GET",
    cache: "no-store",
    credentials: "same-origin",
  })
  if (!response.ok) {
    throw new Error(await apiError(response, "Gagal memuatkan data daripada pelayan."))
  }
  return (await response.json()) as {
    profile: AccountProfile | null
    applications: AccountProfile[]
    data: Database
  }
}

export async function listCentres(): Promise<Centre[]> {
  const response = await fetch("/api/centres", {
    method: "GET",
    cache: "no-store",
    credentials: "same-origin",
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal memuatkan senarai centre."))
  const body = (await response.json()) as { centres: Centre[] }
  return body.centres ?? []
}

export async function persistCentre(centre: Centre, mode: "insert" | "update"): Promise<Centre> {
  const url = mode === "insert" ? "/api/centres" : `/api/centres/${encodeURIComponent(centre.id)}`
  const response = await fetch(url, {
    method: mode === "insert" ? "POST" : "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(centre),
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal menyimpan centre."))
  const body = (await response.json()) as { centre: Centre }
  return body.centre
}

export async function persistPatient(patient: Patient, mode: "insert" | "update"): Promise<Patient> {
  if (mode === "insert") {
    throw new Error("Rekod pesakit baharu hanya dicipta melalui kelulusan permohonan.")
  }
  const response = await fetch(`/api/patients/${encodeURIComponent(patient.id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ dryWeightKg: patient.dryWeightKg, schedule: patient.schedule }),
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal mengemas kini profil pesakit."))
  const body = (await response.json()) as { patient: Patient }
  return body.patient
}

export async function persistSession(session: DialysisSession, mode: "insert" | "update"): Promise<DialysisSession> {
  const url = mode === "insert" ? "/api/sessions" : `/api/sessions/${encodeURIComponent(session.id)}`
  const response = await fetch(url, {
    method: mode === "insert" ? "POST" : "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(session),
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal menyimpan sesi dialisis."))
  const body = (await response.json()) as { session: DialysisSession }
  return body.session
}

export async function persistLab(lab: BloodRecord, mode: "insert" | "update"): Promise<BloodRecord> {
  const url = mode === "insert" ? "/api/labs" : `/api/labs/${encodeURIComponent(lab.id)}`
  const response = await fetch(url, {
    method: mode === "insert" ? "POST" : "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify(lab),
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal menyimpan rekod darah."))
  const body = (await response.json()) as { lab: BloodRecord }
  return body.lab
}

export async function deleteRemote(table: "dialysis_sessions" | "blood_records", id: string) {
  const path = table === "dialysis_sessions" ? "sessions" : "labs"
  const response = await fetch(`/api/${path}/${encodeURIComponent(id)}`, {
    method: "DELETE",
    credentials: "same-origin",
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal memadam rekod."))
}

export async function approveApplication(userId: string) {
  const response = await fetch(`/api/applications/${encodeURIComponent(userId)}/approve`, {
    method: "POST",
    credentials: "same-origin",
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal meluluskan permohonan."))
}

export async function rejectApplication(userId: string) {
  const response = await fetch(`/api/applications/${encodeURIComponent(userId)}/reject`, {
    method: "POST",
    credentials: "same-origin",
  })
  if (!response.ok) throw new Error(await apiError(response, "Gagal menolak permohonan."))
}
