import { NextResponse } from "next/server"
import type { ArchiveData } from "@/lib/lab-archive"
import { requireApprovedPatient } from "@/lib/server/auth"
import { withTransaction } from "@/lib/server/db"

export async function PUT(request: Request) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response

  let body: Partial<ArchiveData>
  try {
    body = (await request.json()) as Partial<ArchiveData>
  } catch {
    return NextResponse.json({ error: "Data arkib makmal tidak sah." }, { status: 400 })
  }

  const documents = Array.isArray(body.documents) ? body.documents : []
  const observations = Array.isArray(body.observations) ? body.observations : []
  const audits = Array.isArray(body.audits) ? body.audits : []
  const analyses = Array.isArray(body.analyses) ? body.analyses : []

  await withTransaction(async (client) => {
    for (const doc of documents) {
      if (!doc || typeof doc.id !== "string") continue
      await client.query(
        `update public.health_documents
            set report_date = $3,
                processing_status = $4,
                extraction_status = $5,
                review_status = $6,
                note = $7,
                diagnostic = $8::jsonb
          where id = $1 and patient_id = $2`,
        [
          doc.id,
          auth.patientId,
          doc.reportDate || null,
          doc.processingStatus === "membaca" || doc.processingStatus === "gagal" ? doc.processingStatus : "selesai",
          doc.extractionStatus ?? "gagal",
          doc.reviewStatus === "disahkan" ? "disahkan" : "perlu_semakan",
          String(doc.note ?? "").slice(0, 2000),
          doc.diagnostic ? JSON.stringify(doc.diagnostic) : null,
        ],
      )
    }

    const keepIds: string[] = []
    for (const row of observations) {
      if (!row || typeof row.id !== "string") continue
      keepIds.push(row.id)
      const docId = row.documentId ? String(row.documentId) : null
      let validDocId: string | null = null
      if (docId) {
        const ownDoc = await client.query(
          "select 1 from public.health_documents where id = $1 and patient_id = $2 limit 1",
          [docId, auth.patientId],
        )
        if (ownDoc.rowCount) validDocId = docId
      }
      await client.query(
        `insert into public.lab_observations (
          id, patient_id, document_id, taken_on, original_name, standard_key,
          value_numeric, unit, ref_text, abnormal_flag, specimen, uncertain,
          snippet, status, source, created_at, updated_at
        ) values (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14, $15, $16, $17
        ) on conflict (id) do update set
          document_id = excluded.document_id,
          taken_on = excluded.taken_on,
          original_name = excluded.original_name,
          standard_key = excluded.standard_key,
          value_numeric = excluded.value_numeric,
          unit = excluded.unit,
          ref_text = excluded.ref_text,
          abnormal_flag = excluded.abnormal_flag,
          specimen = excluded.specimen,
          uncertain = excluded.uncertain,
          snippet = excluded.snippet,
          status = excluded.status,
          source = excluded.source,
          updated_at = excluded.updated_at
        where public.lab_observations.patient_id = $2`,
        [
          row.id,
          auth.patientId,
          validDocId,
          row.takenOn || null,
          String(row.originalName ?? "").slice(0, 120),
          row.standardKey ? String(row.standardKey).slice(0, 80) : null,
          row.value == null || !Number.isFinite(Number(row.value)) ? null : Number(row.value),
          row.unit ? String(row.unit).slice(0, 32) : null,
          row.refText ? String(row.refText).slice(0, 120) : null,
          row.abnormalFlag ? String(row.abnormalFlag).slice(0, 24) : null,
          row.specimen ? String(row.specimen).slice(0, 64) : null,
          Boolean(row.uncertain),
          String(row.snippet ?? "").slice(0, 1000),
          row.status === "disahkan" ? "disahkan" : "perlu_semakan",
          row.source === "pesakit" ? "pesakit" : "ekstrak",
          row.createdAt || new Date().toISOString(),
          row.updatedAt || new Date().toISOString(),
        ],
      )
    }

    if (keepIds.length > 0) {
      await client.query(
        "delete from public.lab_observations where patient_id = $1 and not (id = any($2::text[]))",
        [auth.patientId, keepIds],
      )
    } else if (body.observations && observations.length === 0) {
      await client.query(
        "delete from public.lab_observations where patient_id = $1",
        [auth.patientId],
      )
    }

    for (const analysis of analyses) {
      if (!analysis || typeof analysis.id !== "string") continue
      await client.query(
        `insert into public.lab_analyses (
          id, patient_id, document_id, created_at, version, summary, safety, parameter_keys, body
        ) values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb)
        on conflict (id) do nothing`,
        [
          analysis.id,
          auth.patientId,
          analysis.documentId ?? null,
          analysis.createdAt || new Date().toISOString(),
          String(analysis.version ?? "openrouter-lab-analysis-v1").slice(0, 80),
          String(analysis.summary ?? "").slice(0, 4000),
          JSON.stringify(Array.isArray(analysis.safety) ? analysis.safety : []),
          JSON.stringify(Array.isArray(analysis.parameterKeys) ? analysis.parameterKeys : []),
          JSON.stringify(analysis.body ?? {}),
        ],
      )
    }

    for (const audit of audits) {
      if (!audit || typeof audit.id !== "string") continue
      await client.query(
        `insert into public.lab_observation_audits (
          id, observation_id, patient_id, previous_value, previous_unit, next_value, next_unit, changed_at
        ) values ($1, $2, $3, $4, $5, $6, $7, $8)
        on conflict (id) do nothing`,
        [
          audit.id,
          String(audit.observationId),
          auth.patientId,
          audit.previousValue ?? "",
          audit.previousUnit ?? null,
          audit.nextValue ?? "",
          audit.nextUnit ?? null,
          audit.changedAt || new Date().toISOString(),
        ],
      )
    }
  })

  return NextResponse.json({ ok: true })
}
