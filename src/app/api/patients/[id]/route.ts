import { NextResponse } from "next/server"
import { requireApprovedPatient } from "@/lib/server/auth"
import { mapPatient, query } from "@/lib/server/db"

export async function PATCH(request: Request, ctx: RouteContext<"/api/patients/[id]">) {
  const auth = await requireApprovedPatient(request)
  if (!auth.ok) return auth.response
  const { id } = await ctx.params
  if (id !== auth.patientId) {
    return NextResponse.json({ error: "Tidak dibenarkan mengubah rekod pesakit lain." }, { status: 403 })
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Data pesakit tidak sah." }, { status: 400 })
  }

  const dryWeightKg = Number(body.dryWeightKg)
  if (!Number.isFinite(dryWeightKg) || dryWeightKg < 20 || dryWeightKg > 200) {
    return NextResponse.json({ error: "Berat kering perlu antara 20 dan 200 kg." }, { status: 400 })
  }

  // Only allow safe self-update of dryWeightKg; prevent tampering with mrn/active/centre/identity.
  const updated = await query(
    `update public.patients
        set dry_weight_kg = $2
      where id = $1
      returning *`,
    [auth.patientId, dryWeightKg],
  )
  if (!updated.rows[0]) {
    return NextResponse.json({ error: "Rekod pesakit tidak dijumpai." }, { status: 404 })
  }
  return NextResponse.json({ patient: mapPatient(updated.rows[0]) })
}
