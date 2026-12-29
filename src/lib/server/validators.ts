import { isValidIsoDate } from "@/lib/server/auth"

function optFinite(value: unknown, min: number, max: number): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < min || num > max) return "invalid"
  return num
}

export function parseSessionPayload(body: Record<string, unknown>) {
  const sessionDate = typeof body.sessionDate === "string" ? body.sessionDate.trim() : ""
  const centreId = typeof body.centreId === "string" ? body.centreId.trim() : ""
  const arrivalWeightKg = Number(body.arrivalWeightKg)
  const dryWeightKg = Number(body.dryWeightKg)
  const durationMin = Number(body.durationMin)
  if (!isValidIsoDate(sessionDate)) return { error: "Tarikh sesi tidak sah." }
  if (!centreId) return { error: "Centre sesi diperlukan." }
  if (!Number.isFinite(arrivalWeightKg) || arrivalWeightKg < 20 || arrivalWeightKg > 200) {
    return { error: "Berat semasa tiba perlu antara 20 dan 200 kg." }
  }
  if (!Number.isFinite(dryWeightKg) || dryWeightKg < 20 || dryWeightKg > 200) {
    return { error: "Berat kering perlu antara 20 dan 200 kg." }
  }
  if (!Number.isFinite(durationMin) || durationMin < 60 || durationMin > 480) {
    return { error: "Tempoh sesi perlu antara 60 dan 480 minit." }
  }

  const postWeightKg = optFinite(body.postWeightKg, 20, 200)
  if (postWeightKg === "invalid") return { error: "Berat selepas perlu antara 20 dan 200 kg." }

  const systolicPre = optFinite(body.systolicPre, 40, 300)
  const diastolicPre = optFinite(body.diastolicPre, 20, 200)
  const systolicPost = optFinite(body.systolicPost, 40, 300)
  const diastolicPost = optFinite(body.diastolicPost, 20, 200)
  if ([systolicPre, diastolicPre, systolicPost, diastolicPost].includes("invalid")) {
    return { error: "Nilai tekanan darah berada di luar julat yang sah." }
  }

  const pulsePre = optFinite(body.pulsePre, 30, 220)
  const pulsePost = optFinite(body.pulsePost, 30, 220)
  if (pulsePre === "invalid" || pulsePost === "invalid") {
    return { error: "Nilai nadi perlu antara 30 dan 220 bpm." }
  }

  const prescribedDurationMin = optFinite(body.prescribedDurationMin, 60, 480)
  if (prescribedDurationMin === "invalid") {
    return { error: "Tempoh ditetapkan perlu antara 60 dan 480 minit." }
  }

  const machineUfMl = optFinite(body.machineUfMl, 0, 15000)
  if (machineUfMl === "invalid") return { error: "UF mesin tidak sah (0–15000 mL)." }

  const ufTargetL = optFinite(body.ufTargetL, 0, 15)
  if (ufTargetL === "invalid") return { error: "Sasaran UF tidak sah (0–15 L)." }

  const sessionTime = typeof body.sessionTime === "string" && body.sessionTime.trim()
    ? body.sessionTime.trim().slice(0, 16)
    : null
  const endTime = typeof body.endTime === "string" && body.endTime.trim()
    ? body.endTime.trim().slice(0, 16)
    : null
  const rawStatus = body.status === "in_progress" || body.status === "completed" ? body.status : null
  const status: "in_progress" | "completed" = rawStatus ?? (postWeightKg != null ? "completed" : "in_progress")
  const accessCheckPre = typeof body.accessCheckPre === "string" ? body.accessCheckPre.trim().slice(0, 200) : ""
  const accessCheckPost = typeof body.accessCheckPost === "string" ? body.accessCheckPost.trim().slice(0, 200) : ""
  const preSymptoms = typeof body.preSymptoms === "string" ? body.preSymptoms.trim().slice(0, 1000) : ""
  const interventions = typeof body.interventions === "string" ? body.interventions.trim().slice(0, 1000) : ""
  const symptoms = typeof body.symptoms === "string" ? body.symptoms.trim().slice(0, 1000) : ""
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) : ""

  return {
    data: {
      centreId,
      sessionDate,
      status,
      arrivalWeightKg,
      postWeightKg: postWeightKg as number | null,
      dryWeightKg,
      durationMin: Math.round(durationMin),
      systolicPre: systolicPre == null ? null : Math.round(systolicPre as number),
      diastolicPre: diastolicPre == null ? null : Math.round(diastolicPre as number),
      systolicPost: systolicPost == null ? null : Math.round(systolicPost as number),
      diastolicPost: diastolicPost == null ? null : Math.round(diastolicPost as number),
      pulsePre: pulsePre == null ? null : Math.round(pulsePre as number),
      pulsePost: pulsePost == null ? null : Math.round(pulsePost as number),
      accessCheckPre,
      accessCheckPost,
      preSymptoms,
      interventions,
      notes,
      sessionTime,
      endTime,
      prescribedDurationMin: prescribedDurationMin == null ? null : Math.round(prescribedDurationMin as number),
      machineUfMl: machineUfMl as number | null,
      ufTargetL: ufTargetL as number | null,
      symptoms,
    },
  }
}

function optLabNum(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") return null
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) return "invalid"
  return num
}

export function parseLabPayload(body: Record<string, unknown>) {
  const takenOn = typeof body.takenOn === "string" ? body.takenOn.trim() : ""
  if (!isValidIsoDate(takenOn)) return { error: "Tarikh sampel tidak sah." }

  const fields = {
    hemoglobin: optLabNum(body.hemoglobin),
    ureaPre: optLabNum(body.ureaPre),
    ureaPost: optLabNum(body.ureaPost),
    creatinine: optLabNum(body.creatinine),
    potassium: optLabNum(body.potassium),
    phosphate: optLabNum(body.phosphate),
    calcium: optLabNum(body.calcium),
    sodium: optLabNum(body.sodium),
    albumin: optLabNum(body.albumin),
  }

  if (Object.values(fields).includes("invalid")) {
    return { error: "Nilai keputusan darah tidak sah." }
  }
  if (!Object.values(fields).some((value) => value != null)) {
    return { error: "Isi sekurang-kurangnya satu keputusan darah." }
  }

  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) : ""
  return {
    data: {
      takenOn,
      hemoglobin: fields.hemoglobin as number | null,
      ureaPre: fields.ureaPre as number | null,
      ureaPost: fields.ureaPost as number | null,
      creatinine: fields.creatinine as number | null,
      potassium: fields.potassium as number | null,
      phosphate: fields.phosphate as number | null,
      calcium: fields.calcium as number | null,
      sodium: fields.sodium as number | null,
      albumin: fields.albumin as number | null,
      notes,
    },
  }
}
