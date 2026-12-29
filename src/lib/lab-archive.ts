import { createUuid, sha256HexBytes } from "@/lib/client-crypto"
import { normaliseLabUnit, parseLabText, validateLabFile, type ExtractionStatus, type ParsedObservation } from "@/lib/lab-parse"
import { PATIENT_STATUS, type ExtractionDiagnostic } from "@/lib/pdf-text"
import type { DataSource } from "@/lib/types"

export type { ExtractionStatus }

export type ReviewStatus = "perlu_semakan" | "disahkan"
export type ProcessingStatus = "membaca" | "selesai" | "gagal"
export type ObservationSource = "ekstrak" | "pesakit"
export type ObservationStatus = "perlu_semakan" | "disahkan"

export type LabDocument = {
  id: string
  patientId: string
  reportDate: string | null
  uploadedAt: string
  fileName: string
  mime: string
  byteSize: number
  sha256: string
  storagePath: string | null
  processingStatus: ProcessingStatus
  extractionStatus: ExtractionStatus
  reviewStatus: ReviewStatus
  note: string
  diagnostic: ExtractionDiagnostic | null
}

export type LabObservation = {
  id: string
  patientId: string
  documentId: string | null
  takenOn: string
  originalName: string
  standardKey: string | null
  value: number | null
  unit: string | null
  refText: string | null
  abnormalFlag: string | null
  specimen: string | null
  uncertain: boolean
  snippet: string
  status: ObservationStatus
  source: ObservationSource
  createdAt: string
  updatedAt: string
}

export type LabAudit = {
  id: string
  observationId: string
  patientId: string
  previousValue: string
  previousUnit: string | null
  nextValue: string
  nextUnit: string | null
  changedAt: string
}

export type StoredAnalysis = {
  id: string
  patientId: string
  documentId: string | null
  createdAt: string
  version: string
  summary: string
  safety: string[]
  parameterKeys: string[]
  body: unknown
}

export type ArchiveData = {
  documents: LabDocument[]
  observations: LabObservation[]
  audits: LabAudit[]
  analyses: StoredAnalysis[]
}

export type LabFile = { bytes: Uint8Array; mime: string }

export type ArchiveStore = {
  read: () => ArchiveData
  write: (data: ArchiveData) => void
  putFile: (id: string, file: LabFile) => Promise<void>
  getFile: (id: string) => Promise<LabFile | null>
}

const LOCAL_KEY = "ppd.lab-archive.v1"

export function emptyArchive(): ArchiveData {
  return { documents: [], observations: [], audits: [], analyses: [] }
}

export function memoryArchiveStore(): ArchiveStore {
  let data = emptyArchive()
  const files = new Map<string, LabFile>()
  return {
    read: () => structuredClone(data),
    write: (next) => {
      data = structuredClone(next)
    },
    putFile: async (id, file) => {
      files.set(id, { bytes: new Uint8Array(file.bytes), mime: file.mime })
    },
    getFile: async (id) => {
      const file = files.get(id)
      return file ? { bytes: new Uint8Array(file.bytes), mime: file.mime } : null
    },
  }
}

export function recordsForPatient<T extends { patientId: string }>(rows: T[], patientId: string) {
  return rows.filter((row) => row.patientId === patientId)
}

export async function sha256Hex(bytes: Uint8Array) {
  return sha256HexBytes(bytes)
}

export function draftFromText(input: {
  id: string
  patientId: string
  fileName: string
  mime: string
  byteSize: number
  sha256: string
  text: string
  uploadedAt: string
  note: string
  extractionStatus: ExtractionStatus
  processingStatus?: ProcessingStatus
  diagnostic?: ExtractionDiagnostic | null
  observations?: ParsedObservation[]
  reportDate?: string | null
  dateUncertain?: boolean
}) {
  const parsed = input.observations
    ? { reportDate: input.reportDate ?? null, dateUncertain: input.dateUncertain ?? !input.reportDate, observations: input.observations }
    : input.text.trim() ? parseLabText(input.text) : null
  const parsedRows = parsed?.observations ?? []
  let extractionStatus = input.extractionStatus
  let note = input.note
  if (input.processingStatus === "membaca") {
    extractionStatus = input.extractionStatus
  } else if (parsedRows.length > 0) {
    extractionStatus = parsedRows.some((item) => item.uncertain) || parsed?.dateUncertain ? "separa" : "terbaca"
    note = PATIENT_STATUS.found
    if (parsed?.dateUncertain) note = `${note} Tarikh laporan tidak pasti, jadi ia perlu diisi semasa semakan.`
  } else if (input.text.trim()) {
    extractionStatus = "gagal"
    note = `${PATIENT_STATUS.failed} Teks dijumpai tetapi tiada keputusan makmal yang jelas.`
  } else if (extractionStatus === "tiada_teks") {
    extractionStatus = "gagal"
    note = input.note || PATIENT_STATUS.failed
  }
  const diagnostic = input.diagnostic ? { ...input.diagnostic, documentId: input.id } : null
  if (diagnostic && input.processingStatus !== "membaca") {
    diagnostic.candidates = parsedRows.length
    diagnostic.needsReview = parsedRows.filter((item) => item.uncertain || !parsed?.reportDate).length
    diagnostic.stage = parsedRows.length > 0 ? "selesai" : "gagal"
  }
  const document: LabDocument = {
    id: input.id,
    patientId: input.patientId,
    reportDate: input.processingStatus === "membaca" ? null : parsed?.reportDate ?? null,
    uploadedAt: input.uploadedAt,
    fileName: input.fileName,
    mime: input.mime,
    byteSize: input.byteSize,
    sha256: input.sha256,
    storagePath: null,
    extractionStatus,
    reviewStatus: "perlu_semakan",
    note,
    diagnostic,
    processingStatus: input.processingStatus === "membaca" ? "membaca" : parsedRows.length > 0 ? "selesai" : "gagal",
  }
  const observations: LabObservation[] = input.processingStatus === "membaca" ? [] : (parsed?.observations ?? []).map((item) => ({
    id: createUuid(),
    patientId: input.patientId,
    documentId: input.id,
    takenOn: parsed?.reportDate ?? "",
    originalName: item.originalName,
    standardKey: item.standardKey,
    value: item.value,
    unit: item.unit,
    refText: item.refText,
    abnormalFlag: item.abnormalFlag,
    specimen: null,
    uncertain: item.uncertain || !parsed?.reportDate,
    snippet: item.snippet,
    status: "perlu_semakan",
    source: "ekstrak",
    createdAt: input.uploadedAt,
    updatedAt: input.uploadedAt,
  }))
  return { document, observations }
}

export function applyConfirmation(
  row: LabObservation,
  input: {
    value: number
    unit: string
    takenOn: string
    standardKey: string | null
    originalName: string
    acceptUnclear: boolean
    updatedAt: string
    refText?: string | null
    abnormalFlag?: string | null
  },
): { row: LabObservation } | { error: string } {
  if (!input.takenOn) return { error: "Tarikh ujian perlu diisi sebelum pengesahan." }
  if (!Number.isFinite(input.value)) return { error: "Nilai tidak sah." }
  if (!input.unit.trim()) return { error: "Unit perlu diisi." }
  if (!input.originalName.trim()) return { error: "Nama ujian perlu diisi." }
  if (row.uncertain && !input.acceptUnclear) return { error: "Teks ini tidak pasti. Tandakan bahawa anda telah menyemaknya." }
  return {
    row: {
      ...row,
      value: input.value,
      unit: normaliseLabUnit(input.unit),
      takenOn: input.takenOn,
      standardKey: input.standardKey,
      originalName: input.originalName.trim(),
      refText: input.refText === undefined ? row.refText : input.refText?.trim() || null,
      abnormalFlag: input.abnormalFlag === undefined ? row.abnormalFlag : input.abnormalFlag?.trim() || null,
      uncertain: false,
      status: "disahkan",
      source: row.source === "ekstrak" ? "ekstrak" : "pesakit",
      updatedAt: input.updatedAt,
    },
  }
}

export function auditChange(previous: LabObservation, next: LabObservation, changedAt: string): LabAudit | null {
  if (previous.value === next.value && previous.unit === next.unit && previous.takenOn === next.takenOn) return null
  return {
    id: createUuid(),
    observationId: next.id,
    patientId: next.patientId,
    previousValue: previous.value == null ? "" : String(previous.value),
    previousUnit: previous.unit,
    nextValue: next.value == null ? "" : String(next.value),
    nextUnit: next.unit,
    changedAt,
  }
}

function cleanObsName(raw: string) {
  return (raw.split("|")[0] ?? raw).trim().toLowerCase().replace(/\s+/g, " ")
}

function matchesConfirmedObservation(confirmed: LabObservation, incoming: LabObservation) {
  if (confirmed.status !== "disahkan") return false
  if (confirmed.patientId !== incoming.patientId) return false
  if (confirmed.takenOn !== incoming.takenOn) return false
  const aUnit = confirmed.unit ? normaliseLabUnit(confirmed.unit) : null
  const bUnit = incoming.unit ? normaliseLabUnit(incoming.unit) : null
  if (aUnit !== bUnit || confirmed.value !== incoming.value) return false
  if (confirmed.standardKey != null || incoming.standardKey != null) {
    return confirmed.standardKey != null && confirmed.standardKey === incoming.standardKey
  }
  return cleanObsName(confirmed.originalName) === cleanObsName(incoming.originalName)
}

export function withoutDuplicateConfirmed(existing: LabObservation[], incoming: LabObservation[]) {
  const saved: LabObservation[] = []
  const skipped: LabObservation[] = []
  const pool = [...existing]
  for (const item of incoming) {
    const duplicate =
      item.status === "disahkan" &&
      pool.some((row) => matchesConfirmedObservation(row, item))
    if (duplicate) skipped.push(item)
    else {
      saved.push(item)
      pool.push(item)
    }
  }
  return { saved, skipped }
}

export function applyReextraction(
  data: ArchiveData,
  documentId: string,
  next: { document: LabDocument; observations: LabObservation[] },
) {
  const kept = data.observations.filter((row) => row.documentId !== documentId || row.status === "disahkan")
  const additions = next.observations.filter((item) => !kept.some((row) => matchesConfirmedObservation(row, item)))
  const observations = [...kept, ...additions]
  return {
    ...data,
    documents: data.documents.map((document) => document.id === documentId ? { ...next.document, storagePath: document.storagePath ?? next.document.storagePath } : document),
    observations,
  }
}

export function replacePatientRecords(
  data: ArchiveData,
  patientId: string,
  slice: Pick<ArchiveData, "documents" | "observations" | "analyses"> & { audits?: LabAudit[] },
) {
  return {
    documents: [...data.documents.filter((item) => item.patientId !== patientId), ...slice.documents],
    observations: [...data.observations.filter((item) => item.patientId !== patientId), ...slice.observations],
    analyses: [...data.analyses.filter((item) => item.patientId !== patientId), ...slice.analyses],
    audits: [
      ...data.audits.filter((item) => item.patientId !== patientId),
      ...(slice.audits ?? data.audits.filter((item) => item.patientId === patientId)),
    ],
  }
}

export async function importLabDocument(
  store: ArchiveStore,
  input: {
    patientId: string
    fileName: string
    mime: string
    bytes: Uint8Array
    text: string
    note: string
    extractionStatus: ExtractionStatus
    processingStatus?: ProcessingStatus
    diagnostic?: ExtractionDiagnostic | null
    allowDuplicate: boolean
    uploadedAt: string
    id?: string
  },
) {
  const problem = validateLabFile({ name: input.fileName, type: input.mime, size: input.bytes.length }, input.bytes)
  if (problem) return { error: problem as string, duplicate: null, document: null, observations: [] as LabObservation[] }
  const sha256 = await sha256Hex(input.bytes)
  const current = store.read()
  const duplicate = current.documents.find((item) => item.patientId === input.patientId && item.sha256 === sha256) ?? null
  if (duplicate && !input.allowDuplicate) {
    return { error: null, duplicate, document: null, observations: [] as LabObservation[] }
  }
  const draft = draftFromText({
    id: input.id ?? createUuid(),
    patientId: input.patientId,
    fileName: input.fileName,
    mime: input.mime,
    byteSize: input.bytes.length,
    sha256,
    text: input.text,
    uploadedAt: input.uploadedAt,
    note: input.note,
    extractionStatus: input.extractionStatus,
    processingStatus: input.processingStatus,
    diagnostic: input.diagnostic ?? null,
  })
  store.write({
    ...current,
    documents: [...current.documents, draft.document],
    observations: [...current.observations, ...draft.observations],
  })
  await store.putFile(draft.document.id, { bytes: input.bytes, mime: input.mime })
  return { error: null, duplicate: null, document: draft.document, observations: draft.observations }
}

function browserArchiveStore(): ArchiveStore {
  return {
    read: () => {
      if (typeof window === "undefined") return emptyArchive()
      try {
        const raw = window.localStorage.getItem(LOCAL_KEY)
        if (!raw) return emptyArchive()
        const parsed = JSON.parse(raw) as Partial<ArchiveData>
        return {
          documents: parsed.documents ?? [],
          observations: parsed.observations ?? [],
          audits: parsed.audits ?? [],
          analyses: parsed.analyses ?? [],
        }
      } catch {
        return emptyArchive()
      }
    },
    write: (data) => {
      window.localStorage.setItem(LOCAL_KEY, JSON.stringify(data))
    },
    putFile: (id, file) => putIndexedFile(id, file),
    getFile: (id) => getIndexedFile(id),
  }
}

function openFileDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("ppd-lab-files", 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("files")) request.result.createObjectStore("files")
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function putIndexedFile(id: string, file: LabFile) {
  const db = await openFileDb()
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("files", "readwrite")
    transaction.objectStore("files").put({ bytes: file.bytes, mime: file.mime }, id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
  db.close()
}

async function getIndexedFile(id: string) {
  const db = await openFileDb()
  const record = await new Promise<{ bytes: Uint8Array; mime: string } | undefined>((resolve, reject) => {
    const transaction = db.transaction("files", "readonly")
    const request = transaction.objectStore("files").get(id)
    request.onsuccess = () => resolve(request.result as { bytes: Uint8Array; mime: string } | undefined)
    request.onerror = () => reject(request.error)
  })
  db.close()
  return record ? { bytes: new Uint8Array(record.bytes), mime: record.mime } : null
}

async function readJsonError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (typeof body.error === "string" && body.error.trim()) return body.error
  } catch {
    // Ignore non-JSON body.
  }
  return fallback
}

function filterArchive(data: ArchiveData, patientId: string): ArchiveData {
  return {
    documents: recordsForPatient(data.documents, patientId),
    observations: recordsForPatient(data.observations, patientId),
    audits: recordsForPatient(data.audits, patientId),
    analyses: recordsForPatient(data.analyses, patientId),
  }
}

export async function loadLabArchive(patientId: string, source: DataSource = "local") {
  if (source === "server") {
    const response = await fetch("/api/lab-archive", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
    })
    if (!response.ok) {
      return {
        data: emptyArchive(),
        cloudNote: await readJsonError(response, "Arkib laporan di pelayan tidak dapat dibaca."),
      }
    }
    const body = (await response.json()) as { data: ArchiveData }
    return { data: body.data ?? emptyArchive(), cloudNote: null }
  }
  const store = browserArchiveStore()
  const local = store.read()
  return {
    data: filterArchive(local, patientId),
    cloudNote: "Mod tempatan: laporan disimpan pada pelayar ini sahaja.",
  }
}

export async function saveLabImport(
  input: {
    patientId: string
    fileName: string
    mime: string
    bytes: Uint8Array
    text: string
    note: string
    extractionStatus: ExtractionStatus
    processingStatus?: ProcessingStatus
    diagnostic?: ExtractionDiagnostic | null
    allowDuplicate: boolean
  },
  source: DataSource = "local",
) {
  if (source === "server") {
    const problem = validateLabFile({ name: input.fileName, type: input.mime, size: input.bytes.length }, input.bytes)
    if (problem) {
      return { error: problem as string, duplicate: null, document: null, observations: [] as LabObservation[], cloudNote: null as string | null }
    }
    const form = new FormData()
    form.append("file", new Blob([new Uint8Array(input.bytes)], { type: input.mime }), input.fileName)
    form.append("allowDuplicate", String(input.allowDuplicate))
    form.append("note", input.note)
    const response = await fetch("/api/lab-archive/documents", {
      method: "POST",
      credentials: "same-origin",
      body: form,
    })
    if (!response.ok) {
      return {
        error: await readJsonError(response, "Gagal menyimpan fail laporan ke pelayan."),
        duplicate: null,
        document: null,
        observations: [] as LabObservation[],
        cloudNote: null as string | null,
      }
    }
    const body = (await response.json()) as { duplicate?: LabDocument; document?: LabDocument }
    if (body.duplicate) {
      return { error: null, duplicate: body.duplicate, document: null, observations: [] as LabObservation[], cloudNote: null as string | null }
    }
    return {
      error: null,
      duplicate: null,
      document: body.document ?? null,
      observations: [] as LabObservation[],
      cloudNote: null as string | null,
    }
  }

  const uploadedAt = new Date().toISOString()
  const result = await importLabDocument(browserArchiveStore(), { ...input, uploadedAt })
  return { ...result, cloudNote: null as string | null }
}

export async function savePatientArchive(patientId: string, slice: ArchiveData, source: DataSource = "local") {
  if (source === "server") {
    const response = await fetch("/api/lab-archive/sync", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(slice),
    })
    if (!response.ok) {
      return readJsonError(response, "Perubahan arkib gagal disimpan ke pelayan.")
    }
    return null
  }
  const store = browserArchiveStore()
  store.write(replacePatientRecords(store.read(), patientId, slice))
  return "Perubahan disimpan pada pelayar ini (mod tempatan)."
}

export async function deleteLabDocument(patientId: string, documentId: string, source: DataSource = "local") {
  if (source === "server") {
    const response = await fetch(`/api/lab-archive/documents/${encodeURIComponent(documentId)}`, {
      method: "DELETE",
      credentials: "same-origin",
    })
    if (!response.ok) {
      throw new Error(await readJsonError(response, "Gagal memadam dokumen laporan."))
    }
    return
  }
  const store = browserArchiveStore()
  const current = store.read()
  store.write({
    ...current,
    documents: current.documents.filter((item) => !(item.id === documentId && item.patientId === patientId)),
    observations: current.observations
      .filter((item) => !(item.documentId === documentId && item.patientId === patientId && item.status !== "disahkan"))
      .map((item) => (item.documentId === documentId && item.patientId === patientId ? { ...item, documentId: null } : item)),
  })
}

export function serverLabDocumentUrl(documentId: string) {
  return `/api/lab-archive/documents/${encodeURIComponent(documentId)}/file`
}

export async function openLabDocument(document: LabDocument, source: DataSource = "local") {
  if (source === "server") {
    const response = await fetch(serverLabDocumentUrl(document.id), {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    })
    if (!response.ok) return null
    return response.blob()
  }
  const local = await browserArchiveStore().getFile(document.id)
  if (local) return new Blob([new Uint8Array(local.bytes)], { type: local.mime })
  return null
}

export function autoConfirmExtracted(
  draft: { document: LabDocument; observations: LabObservation[] },
  fallbackDate: string,
) {
  const effectiveDate = draft.document.reportDate || fallbackDate
  const nowIso = new Date().toISOString()
  let confirmedCount = 0

  const observations: LabObservation[] = draft.observations.map((row) => {
    const takenOn = row.takenOn || effectiveDate
    const canAutoConfirm =
      row.value != null &&
      Number.isFinite(row.value) &&
      Boolean(row.unit?.trim()) &&
      (!row.uncertain || !draft.document.reportDate)
    if (canAutoConfirm) {
      confirmedCount += 1
      return {
        ...row,
        takenOn,
        status: "disahkan",
        uncertain: false,
        updatedAt: nowIso,
      }
    }
    return {
      ...row,
      takenOn,
    }
  })

  const allNumericConfirmed =
    confirmedCount > 0 &&
    observations.every((row) => row.status === "disahkan" || row.value == null)

  const document: LabDocument = {
    ...draft.document,
    reviewStatus: allNumericConfirmed ? "disahkan" : draft.document.reviewStatus,
    note:
      confirmedCount > 0
        ? draft.document.reportDate
          ? `${confirmedCount} bacaan darah berjaya diekstrak dan dimasukkan ke dalam jadual.`
          : `${confirmedCount} bacaan dimasukkan ke jadual (tarikh laporan diset kepada ${fallbackDate} — klik pensil jika perlu ubah).`
        : draft.document.note,
  }

  return { document, observations, confirmedCount }
}

export const BLOOD_RECORD_FIELDS = [
  { key: "hemoglobin", field: "hemoglobin", unit: "g/dl" },
  { key: "potassium", field: "potassium", unit: "mmol/l" },
  { key: "phosphate", field: "phosphate", unit: "mmol/l" },
  { key: "calcium", field: "calcium", unit: "mmol/l" },
  { key: "sodium", field: "sodium", unit: "mmol/l" },
  { key: "albumin", field: "albumin", unit: "g/l" },
  { key: "creatinine", field: "creatinine", unit: "µmol/l" },
  { key: "ureaPre", field: "ureaPre", unit: "mmol/l" },
  { key: "ureaPost", field: "ureaPost", unit: "mmol/l" },
  { key: "urea", field: "ureaPre", unit: "mmol/l" },
] as const
