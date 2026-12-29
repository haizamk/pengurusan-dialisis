import { Pool, types, type PoolClient, type QueryResultRow } from "pg"
import type { AccountProfile, AccountRole, AccountStatus, BloodRecord, Centre, DialysisSession, Patient } from "@/lib/types"
import type { LabAudit, LabDocument, LabObservation, StoredAnalysis, ExtractionStatus } from "@/lib/lab-archive"
import type { ExtractionDiagnostic } from "@/lib/pdf-text"

// Keep PostgreSQL DATE (OID 1082) as exact YYYY-MM-DD strings without timezone drift.
types.setTypeParser(1082, (value: string) => value)

const globalForPg = globalThis as unknown as {
  __ppdPgPool?: Pool
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim())
}

export function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim()
  if (!connectionString) {
    throw new Error("DATABASE_URL belum ditetapkan pada pelayan.")
  }
  if (!globalForPg.__ppdPgPool) {
    globalForPg.__ppdPgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    })
  }
  return globalForPg.__ppdPgPool
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[],
) {
  return getPool().query<T>(text, params)
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect()
  try {
    await client.query("begin")
    const result = await fn(client)
    await client.query("commit")
    return result
  } catch (error) {
    await client.query("rollback").catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

export function isoDateOnly(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "string") return value.slice(0, 10)
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  return String(value).slice(0, 10)
}

export function isoTimestamp(value: unknown): string {
  if (value == null) return ""
  if (value instanceof Date) return value.toISOString()
  return String(value)
}

export function mapCentre(row: Record<string, unknown>): Centre {
  return {
    id: String(row.id),
    name: String(row.name),
    city: String(row.city),
    state: String(row.state),
    phone: String(row.phone ?? ""),
  }
}

export function mapPatient(row: Record<string, unknown>): Patient {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    mrn: String(row.mrn),
    sex: row.sex === "lelaki" ? "lelaki" : "perempuan",
    dateOfBirth: isoDateOnly(row.date_of_birth),
    phone: String(row.phone ?? ""),
    centreId: String(row.centre_id),
    dryWeightKg: Number(row.dry_weight_kg),
    accessType: row.access_type === "graft" || row.access_type === "kateter" ? row.access_type : "fistula",
    accessSite: String(row.access_site ?? ""),
    schedule: String(row.schedule ?? ""),
    diagnosis: String(row.diagnosis ?? ""),
    notes: String(row.notes ?? ""),
    active: Boolean(row.active),
  }
}

export function mapSession(row: Record<string, unknown>): DialysisSession {
  const postWeightKg = row.post_weight_kg == null ? null : Number(row.post_weight_kg)
  const rawStatus = row.status === "in_progress" || row.status === "completed" ? row.status : null
  const status = rawStatus ?? (postWeightKg == null ? "in_progress" : "completed")
  return {
    id: String(row.id),
    patientId: String(row.patient_id),
    centreId: String(row.centre_id),
    sessionDate: isoDateOnly(row.session_date),
    status,
    arrivalWeightKg: Number(row.arrival_weight_kg),
    postWeightKg,
    dryWeightKg: Number(row.dry_weight_kg),
    durationMin: Number(row.duration_min),
    systolicPre: row.systolic_pre == null ? null : Number(row.systolic_pre),
    diastolicPre: row.diastolic_pre == null ? null : Number(row.diastolic_pre),
    systolicPost: row.systolic_post == null ? null : Number(row.systolic_post),
    diastolicPost: row.diastolic_post == null ? null : Number(row.diastolic_post),
    pulsePre: row.pulse_pre == null ? null : Number(row.pulse_pre),
    pulsePost: row.pulse_post == null ? null : Number(row.pulse_post),
    accessCheckPre: String(row.access_check_pre ?? ""),
    accessCheckPost: String(row.access_check_post ?? ""),
    preSymptoms: String(row.pre_symptoms ?? ""),
    interventions: String(row.interventions ?? ""),
    notes: String(row.notes ?? ""),
    createdAt: isoTimestamp(row.created_at),
    sessionTime: row.session_time ? String(row.session_time) : null,
    endTime: row.end_time ? String(row.end_time) : null,
    prescribedDurationMin: row.prescribed_duration_min == null ? null : Number(row.prescribed_duration_min),
    machineUfMl: row.machine_uf_ml == null ? null : Number(row.machine_uf_ml),
    ufTargetL: row.uf_target_l == null ? null : Number(row.uf_target_l),
    symptoms: String(row.symptoms ?? ""),
    updatedAt: row.updated_at ? isoTimestamp(row.updated_at) : null,
  }
}

export function mapLab(row: Record<string, unknown>): BloodRecord {
  return {
    id: String(row.id),
    patientId: String(row.patient_id),
    takenOn: isoDateOnly(row.taken_on),
    hemoglobin: row.hemoglobin == null ? null : Number(row.hemoglobin),
    ureaPre: row.urea_pre == null ? null : Number(row.urea_pre),
    ureaPost: row.urea_post == null ? null : Number(row.urea_post),
    creatinine: row.creatinine == null ? null : Number(row.creatinine),
    potassium: row.potassium == null ? null : Number(row.potassium),
    phosphate: row.phosphate == null ? null : Number(row.phosphate),
    calcium: row.calcium == null ? null : Number(row.calcium),
    sodium: row.sodium == null ? null : Number(row.sodium),
    albumin: row.albumin == null ? null : Number(row.albumin),
    notes: String(row.notes ?? ""),
    createdAt: isoTimestamp(row.created_at),
  }
}

export function mapAccount(row: Record<string, unknown>, options?: { redactClinical?: boolean }): AccountProfile {
  const role: AccountRole = row.role === "super_admin" ? "super_admin" : "pesakit"
  const status: AccountStatus = row.status === "lulus" || row.status === "tolak" ? row.status : "menunggu"
  const complete = Boolean(
    row.sex && row.date_of_birth && row.centre_id && row.access_type && row.dry_weight_kg != null && Number(row.dry_weight_kg) > 0,
  )
  const redact = Boolean(options?.redactClinical)
  return {
    userId: String(row.user_id),
    email: String(row.email),
    fullName: String(row.full_name),
    role,
    status,
    patientId: row.patient_id ? String(row.patient_id) : null,
    phone: String(row.phone ?? ""),
    sex: row.sex === "lelaki" || row.sex === "perempuan" ? row.sex : null,
    dateOfBirth: row.date_of_birth ? isoDateOnly(row.date_of_birth) : null,
    centreId: row.centre_id ? String(row.centre_id) : null,
    dryWeightKg: redact ? null : row.dry_weight_kg == null ? null : Number(row.dry_weight_kg),
    accessType: redact
      ? null
      : row.access_type === "fistula" || row.access_type === "graft" || row.access_type === "kateter"
        ? row.access_type
        : null,
    accessSite: redact ? "" : String(row.access_site ?? ""),
    schedule: redact ? "" : String(row.schedule ?? ""),
    diagnosis: redact ? "" : String(row.diagnosis ?? ""),
    profileComplete: complete,
    createdAt: row.created_at ? isoTimestamp(row.created_at) : null,
    reviewedAt: row.reviewed_at ? isoTimestamp(row.reviewed_at) : null,
  }
}

export function mapDiagnostic(value: unknown): ExtractionDiagnostic | null {
  if (!value || typeof value !== "object") return null
  const row = value as Partial<ExtractionDiagnostic>
  const stages = new Set(["validasi", "teks", "ocr", "parse", "selesai", "gagal"])
  const methods = new Set(["openrouter", "gemini", "pdf-teks", "ocr", "pdf-teks+ocr", "tiada"])
  if (typeof row.attemptId !== "string" || !row.stage || !stages.has(row.stage) || !row.method || !methods.has(row.method)) {
    return null
  }
  return {
    documentId: typeof row.documentId === "string" ? row.documentId : null,
    attemptId: row.attemptId,
    stage: row.stage,
    method: row.method,
    pageCount: typeof row.pageCount === "number" ? row.pageCount : null,
    pagesRead: typeof row.pagesRead === "number" ? row.pagesRead : 0,
    pagesFailed: typeof row.pagesFailed === "number" ? row.pagesFailed : 0,
    selectableText: Boolean(row.selectableText),
    textLength: typeof row.textLength === "number" ? row.textLength : 0,
    candidates: typeof row.candidates === "number" ? row.candidates : 0,
    needsReview: typeof row.needsReview === "number" ? row.needsReview : 0,
    durationMs: typeof row.durationMs === "number" ? row.durationMs : 0,
    errorCode: typeof row.errorCode === "string" ? row.errorCode.slice(0, 80) : null,
    errorMessage: typeof row.errorMessage === "string" ? row.errorMessage.slice(0, 180) : null,
    provider: typeof row.provider === "string" ? row.provider.slice(0, 80) : null,
  }
}

export function mapLabDocument(row: Record<string, unknown>): LabDocument {
  return {
    id: String(row.id),
    patientId: String(row.patient_id),
    reportDate: row.report_date ? isoDateOnly(row.report_date) : null,
    uploadedAt: isoTimestamp(row.uploaded_at),
    fileName: String(row.file_name),
    mime: String(row.mime),
    byteSize: Number(row.byte_size),
    sha256: String(row.sha256),
    storagePath: row.storage_path ? String(row.storage_path) : null,
    processingStatus: row.processing_status === "membaca" || row.processing_status === "gagal" ? row.processing_status : "selesai",
    extractionStatus: (row.extraction_status as ExtractionStatus) ?? "gagal",
    reviewStatus: row.review_status === "disahkan" ? "disahkan" : "perlu_semakan",
    note: String(row.note ?? ""),
    diagnostic: mapDiagnostic(row.diagnostic),
  }
}

export function mapLabObservation(row: Record<string, unknown>): LabObservation {
  return {
    id: String(row.id),
    patientId: String(row.patient_id),
    documentId: row.document_id ? String(row.document_id) : null,
    takenOn: row.taken_on ? isoDateOnly(row.taken_on) : "",
    originalName: String(row.original_name),
    standardKey: row.standard_key ? String(row.standard_key) : null,
    value: row.value_numeric == null ? null : Number(row.value_numeric),
    unit: row.unit ? String(row.unit) : null,
    refText: row.ref_text ? String(row.ref_text) : null,
    abnormalFlag: row.abnormal_flag ? String(row.abnormal_flag) : null,
    specimen: row.specimen ? String(row.specimen) : null,
    uncertain: Boolean(row.uncertain),
    snippet: String(row.snippet ?? ""),
    status: row.status === "disahkan" ? "disahkan" : "perlu_semakan",
    source: row.source === "pesakit" ? "pesakit" : "ekstrak",
    createdAt: isoTimestamp(row.created_at),
    updatedAt: isoTimestamp(row.updated_at),
  }
}

export function mapLabAudit(row: Record<string, unknown>): LabAudit {
  return {
    id: String(row.id),
    observationId: String(row.observation_id),
    patientId: String(row.patient_id),
    previousValue: String(row.previous_value ?? ""),
    previousUnit: row.previous_unit ? String(row.previous_unit) : null,
    nextValue: String(row.next_value ?? ""),
    nextUnit: row.next_unit ? String(row.next_unit) : null,
    changedAt: isoTimestamp(row.changed_at),
  }
}

export function mapLabAnalysis(row: Record<string, unknown>): StoredAnalysis {
  return {
    id: String(row.id),
    patientId: String(row.patient_id),
    documentId: row.document_id ? String(row.document_id) : null,
    createdAt: isoTimestamp(row.created_at),
    version: String(row.version),
    summary: String(row.summary),
    safety: Array.isArray(row.safety) ? row.safety.map(String) : [],
    parameterKeys: Array.isArray(row.parameter_keys) ? row.parameter_keys.map(String) : [],
    body: row.body,
  }
}
