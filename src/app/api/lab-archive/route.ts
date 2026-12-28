import { NextResponse } from "next/server"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapLabAnalysis, mapLabAudit, mapLabDocument, mapLabObservation, query } from "@/lib/server/db"

export async function GET(request: Request) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response

  const [documents, observations, audits, analyses] = await Promise.all([
    query("select * from public.health_documents where patient_id = $1 order by uploaded_at desc", [auth.patientId]),
    query("select * from public.lab_observations where patient_id = $1 order by created_at asc", [auth.patientId]),
    query("select * from public.lab_observation_audits where patient_id = $1 order by changed_at desc", [auth.patientId]),
    query("select * from public.lab_analyses where patient_id = $1 order by created_at desc", [auth.patientId]),
  ])

  return NextResponse.json({
    data: {
      documents: documents.rows.map(mapLabDocument),
      observations: observations.rows.map(mapLabObservation),
      audits: audits.rows.map(mapLabAudit),
      analyses: analyses.rows.map(mapLabAnalysis),
    },
  })
}
