"use client"

import { useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, HeartPulse, Play, ShieldAlert } from "lucide-react"
import { toast } from "sonner"
import { ChoiceSelect } from "@/components/choice-select"
import { UfPanel } from "@/components/uf-panel"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { createUuid } from "@/lib/client-crypto"
import { formatDate, formatKg } from "@/lib/format"
import { estimatedNetRemovalL, ufRateFromMachine } from "@/lib/monitoring"
import { previousCompletedSession } from "@/lib/queries"
import {
  durationMinutesBetween,
  formatTimeHm,
  hasCommaTag,
  INTERVENTION_OPTIONS,
  normalizeDialysisSchedule,
  POST_ACCESS_OPTIONS,
  POST_SYMPTOM_OPTIONS,
  PRE_ACCESS_OPTIONS,
  PRE_SYMPTOM_OPTIONS,
  toggleCommaTag,
} from "@/lib/schedule"
import { useStore } from "@/lib/store"
import type { DialysisSession, SessionStatus } from "@/lib/types"
import { analyseUf } from "@/lib/uf"

type Phase = "sebelum" | "selepas"

type Draft = {
  id: string | null
  createdAt: string | null
  status: SessionStatus
  patientId: string
  centreId: string
  sessionDate: string
  sessionTime: string
  endTime: string
  arrival: string
  post: string
  dry: string
  duration: string
  prescribed: string
  machineUfL: string
  ufTarget: string
  systolicPre: string
  diastolicPre: string
  pulsePre: string
  systolicPost: string
  diastolicPost: string
  pulsePost: string
  accessCheckPre: string
  accessCheckPost: string
  preSymptoms: string
  symptoms: string
  interventions: string
  notes: string
  updateDryWeight: boolean
}

const DURATION_PRESETS = [180, 210, 240, 270, 300] as const

function todayIso() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

function nowTimeHm() {
  if (typeof window === "undefined") return "08:00"
  return formatTimeHm(new Date())
}

function blank(): Draft {
  return {
    id: null,
    createdAt: null,
    status: "in_progress",
    patientId: "",
    centreId: "",
    sessionDate: todayIso(),
    sessionTime: nowTimeHm(),
    endTime: "",
    arrival: "",
    post: "",
    dry: "",
    duration: "240",
    prescribed: "240",
    machineUfL: "",
    ufTarget: "",
    systolicPre: "",
    diastolicPre: "",
    pulsePre: "",
    systolicPost: "",
    diastolicPost: "",
    pulsePost: "",
    accessCheckPre: "",
    accessCheckPost: "",
    preSymptoms: "",
    symptoms: "",
    interventions: "",
    notes: "",
    updateDryWeight: true,
  }
}

function optionalNumber(value: string) {
  if (value.trim() === "") return null
  const number = Number(value)
  return Number.isFinite(number) ? number : Number.NaN
}

function litFromMl(ml: number | null | undefined) {
  if (ml == null || !Number.isFinite(ml)) return ""
  return String(Math.round((ml / 1000) * 100) / 100)
}

function mlPreview(litersStr: string) {
  const val = optionalNumber(litersStr)
  if (val == null || !Number.isFinite(val) || val < 0) return null
  return `${Math.round(val * 1000).toLocaleString("ms-MY")} mL`
}

export function SessionEditor({
  presetPatientId,
  presetSessionId,
  initialPhase,
  onDone,
}: {
  presetPatientId?: string
  presetSessionId?: string
  initialPhase?: Phase
  onDone?: () => void
}) {
  const { patients, centres, sessions, saveSession, savePatient, profile } = useStore()
  const isPatientAccount = profile?.role === "pesakit"

  const existingSession = presetSessionId
    ? sessions.find((item) => item.id === presetSessionId) ?? null
    : null

  const [phase, setPhase] = useState<Phase>(() => {
    if (initialPhase) return initialPhase
    if (existingSession && (existingSession.status === "in_progress" || existingSession.postWeightKg == null)) {
      return "selepas"
    }
    return "sebelum"
  })

  const [draft, setDraft] = useState<Draft>(() => {
    if (existingSession) {
      const isInProgress = existingSession.status === "in_progress" || existingSession.postWeightKg == null
      const defaultEnd = existingSession.endTime || (isInProgress ? nowTimeHm() : "")
      const autoDuration = isInProgress
        ? durationMinutesBetween(existingSession.sessionTime, defaultEnd)
        : null
      return {
        id: existingSession.id,
        createdAt: existingSession.createdAt,
        status: isInProgress ? "in_progress" : "completed",
        patientId: existingSession.patientId,
        centreId: existingSession.centreId,
        sessionDate: existingSession.sessionDate,
        sessionTime: existingSession.sessionTime ?? "",
        endTime: defaultEnd,
        arrival: String(existingSession.arrivalWeightKg),
        post: existingSession.postWeightKg == null ? "" : String(existingSession.postWeightKg),
        dry: String(existingSession.dryWeightKg),
        duration: String(autoDuration ?? existingSession.durationMin),
        prescribed:
          existingSession.prescribedDurationMin == null
            ? String(existingSession.durationMin)
            : String(existingSession.prescribedDurationMin),
        machineUfL: litFromMl(existingSession.machineUfMl),
        ufTarget: existingSession.ufTargetL == null ? "" : String(existingSession.ufTargetL),
        systolicPre: existingSession.systolicPre == null ? "" : String(existingSession.systolicPre),
        diastolicPre: existingSession.diastolicPre == null ? "" : String(existingSession.diastolicPre),
        pulsePre: existingSession.pulsePre == null ? "" : String(existingSession.pulsePre),
        systolicPost: existingSession.systolicPost == null ? "" : String(existingSession.systolicPost),
        diastolicPost: existingSession.diastolicPost == null ? "" : String(existingSession.diastolicPost),
        pulsePost: existingSession.pulsePost == null ? "" : String(existingSession.pulsePost),
        accessCheckPre: existingSession.accessCheckPre ?? "",
        accessCheckPost: existingSession.accessCheckPost ?? "",
        preSymptoms: existingSession.preSymptoms ?? "",
        symptoms: existingSession.symptoms ?? "",
        interventions: existingSession.interventions ?? "",
        notes: existingSession.notes,
        updateDryWeight: false,
      }
    }
    const defaultPatientId =
      presetPatientId ??
      (profile?.role === "pesakit" && profile.patientId
        ? profile.patientId
        : patients.length === 1
          ? patients[0].id
          : "")
    const patient = patients.find((item) => item.id === defaultPatientId)
    return {
      ...blank(),
      patientId: patient?.id ?? "",
      centreId: patient?.centreId ?? "",
      dry: patient ? String(patient.dryWeightKg) : "",
    }
  })

  const [saving, setSaving] = useState(false)

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function updateEndTime(nextEnd: string) {
    setDraft((current) => {
      const diff = durationMinutesBetween(current.sessionTime, nextEnd)
      return {
        ...current,
        endTime: nextEnd,
        duration: diff != null ? String(diff) : current.duration,
      }
    })
  }

  function updateStartTime(nextStart: string) {
    setDraft((current) => {
      const diff = current.endTime ? durationMinutesBetween(nextStart, current.endTime) : null
      return {
        ...current,
        sessionTime: nextStart,
        duration: diff != null ? String(diff) : current.duration,
      }
    })
  }

  function switchPhase(next: Phase) {
    if (next === "selepas" && !draft.endTime && draft.status === "in_progress") {
      updateEndTime(nowTimeHm())
    }
    setPhase(next)
  }

  function choosePatient(patientId: string) {
    const patient = patients.find((item) => item.id === patientId)
    setDraft((current) => ({
      ...current,
      patientId,
      centreId: current.id ? current.centreId : patient?.centreId ?? current.centreId,
      dry: current.id ? current.dry : patient ? String(patient.dryWeightKg) : current.dry,
    }))
  }

  const activePatient = patients.find((item) => item.id === draft.patientId) ?? null
  const activeCentre = centres.find((item) => item.id === draft.centreId) ?? null

  const analysis = useMemo(() => {
    const arrival = Number(draft.arrival)
    const dry = Number(draft.dry)
    if (!Number.isFinite(arrival) || !Number.isFinite(dry) || arrival <= 0 || dry <= 0) return null
    const post = optionalNumber(draft.post)
    const probe: DialysisSession = {
      id: draft.id ?? "__draft__",
      patientId: draft.patientId,
      centreId: draft.centreId,
      sessionDate: draft.sessionDate || "9999-12-31",
      arrivalWeightKg: arrival,
      postWeightKg: post != null && Number.isFinite(post) ? post : null,
      dryWeightKg: dry,
      durationMin: Number(draft.duration) || Number(draft.prescribed) || 240,
      systolicPre: null,
      diastolicPre: null,
      systolicPost: null,
      diastolicPost: null,
      notes: "",
      createdAt: draft.createdAt ?? "9999-12-31T00:00:00.000Z",
    }
    const previous = draft.patientId
      ? previousCompletedSession(draft.patientId, sessions, probe)
      : undefined
    return analyseUf({
      dryWeightKg: dry,
      arrivalWeightKg: arrival,
      postWeightKg: probe.postWeightKg,
      lastPostWeightKg: previous?.postWeightKg ?? null,
      durationMin: probe.durationMin,
    })
  }, [draft, sessions])

  function validatePreFields() {
    const patient = patients.find((item) => item.id === draft.patientId)
    if (!patient) {
      toast.error("Pilih pesakit.")
      return null
    }
    const arrival = Number(draft.arrival)
    const dry = Number(draft.dry)
    if (!draft.sessionDate || !draft.centreId) {
      toast.error("Tarikh dan centre sesi diperlukan.")
      return null
    }
    if (!Number.isFinite(arrival) || arrival < 20 || arrival > 200) {
      toast.error("Berat sebelum dialisis perlu antara 20 dan 200 kg.")
      return null
    }
    if (!Number.isFinite(dry) || dry < 20 || dry > 200) {
      toast.error("Berat kering perlu antara 20 dan 200 kg.")
      return null
    }
    const duplicate = sessions.some(
      (session) =>
        session.patientId === patient.id &&
        session.sessionDate === draft.sessionDate &&
        session.id !== draft.id,
    )
    if (duplicate) {
      toast.error("Pesakit ini sudah ada sesi pada tarikh tersebut. Sila ubah rekod sedia ada.")
      return null
    }
    return { patient, arrival, dry }
  }

  async function saveWithStatus(targetStatus: SessionStatus) {
    if (saving) return
    const preCheck = validatePreFields()
    if (!preCheck) {
      setPhase("sebelum")
      return
    }
    const { patient, arrival, dry } = preCheck
    const post = optionalNumber(draft.post)
    const prescribed = optionalNumber(draft.prescribed)
    const durationRaw = optionalNumber(draft.duration)
    const duration =
      targetStatus === "in_progress"
        ? prescribed && Number.isFinite(prescribed)
          ? prescribed
          : durationRaw && Number.isFinite(durationRaw)
            ? durationRaw
            : 240
        : durationRaw ?? prescribed ?? 240

    if (targetStatus === "completed") {
      if (post == null || !Number.isFinite(post) || post < 20 || post > 200) {
        toast.error("Isi berat selepas dialisis (20–200 kg) untuk menamatkan sesi.")
        setPhase("selepas")
        return
      }
    } else if (post != null && (!Number.isFinite(post) || post < 20 || post > 200)) {
      toast.error("Berat selepas tidak sah.")
      return
    }

    if (!Number.isFinite(duration) || duration < 60 || duration > 480) {
      toast.error("Tempoh sesi perlu antara 60 dan 480 minit.")
      return
    }

    const inRange = (value: number | null, min: number, max: number) =>
      value == null || (Number.isFinite(value) && value >= min && value <= max)

    const systolicPre = optionalNumber(draft.systolicPre)
    const diastolicPre = optionalNumber(draft.diastolicPre)
    const systolicPost = optionalNumber(draft.systolicPost)
    const diastolicPost = optionalNumber(draft.diastolicPost)
    const pulsePre = optionalNumber(draft.pulsePre)
    const pulsePost = optionalNumber(draft.pulsePost)
    const ufTarget = optionalNumber(draft.ufTarget)
    const machineUfL = optionalNumber(draft.machineUfL)

    if (
      !inRange(systolicPre, 40, 300) ||
      !inRange(diastolicPre, 20, 200) ||
      !inRange(systolicPost, 40, 300) ||
      !inRange(diastolicPost, 20, 200)
    ) {
      toast.error("Tekanan darah berada di luar julat yang sah.")
      return
    }
    if (!inRange(pulsePre, 30, 220) || !inRange(pulsePost, 30, 220)) {
      toast.error("Kadar nadi perlu antara 30 dan 220 bpm.")
      return
    }
    if (!inRange(prescribed, 60, 480)) {
      toast.error("Tempoh ditetapkan perlu antara 60 dan 480 minit.")
      return
    }
    if (!inRange(ufTarget, 0, 15) || !inRange(machineUfL, 0, 15)) {
      toast.error("Nilai UF perlu antara 0 dan 15 L.")
      return
    }

    const next: DialysisSession = {
      id: draft.id ?? createUuid(),
      patientId: patient.id,
      centreId: draft.centreId,
      sessionDate: draft.sessionDate,
      status: targetStatus,
      arrivalWeightKg: arrival,
      postWeightKg: targetStatus === "completed" ? post : null,
      dryWeightKg: dry,
      durationMin: Math.round(duration),
      systolicPre,
      diastolicPre,
      systolicPost: targetStatus === "completed" ? systolicPost : null,
      diastolicPost: targetStatus === "completed" ? diastolicPost : null,
      pulsePre,
      pulsePost: targetStatus === "completed" ? pulsePost : null,
      accessCheckPre: draft.accessCheckPre,
      accessCheckPost: targetStatus === "completed" ? draft.accessCheckPost : "",
      preSymptoms: draft.preSymptoms.trim(),
      interventions: targetStatus === "completed" ? draft.interventions.trim() : "",
      notes: draft.notes.trim(),
      createdAt: draft.createdAt ?? new Date().toISOString(),
      sessionTime: draft.sessionTime || null,
      endTime: targetStatus === "completed" ? draft.endTime || null : null,
      prescribedDurationMin: prescribed,
      machineUfMl:
        targetStatus === "completed" && machineUfL != null ? Math.round(machineUfL * 1000) : null,
      ufTargetL: ufTarget,
      symptoms: targetStatus === "completed" ? draft.symptoms.trim() : "",
      updatedAt: new Date().toISOString(),
    }

    setSaving(true)
    try {
      await saveSession(next, draft.id ? "update" : "insert")
      if (draft.updateDryWeight && dry !== patient.dryWeightKg) {
        await savePatient({ ...patient, dryWeightKg: dry }, "update")
      }
      if (targetStatus === "in_progress") {
        toast.success("Fasa Sebelum Dialisis disimpan. Kiraan masa sesi telah bermula di papan pemuka.")
      } else {
        toast.success(draft.id ? "Sesi dialisis selesai dikemas kini." : "Sesi dialisis lengkap disimpan.")
      }
      if (draft.id) {
        onDone?.()
      } else {
        setDraft({
          ...blank(),
          patientId: patient.id,
          centreId: patient.centreId,
          dry: String(draft.updateDryWeight ? dry : patient.dryWeightKg),
        })
        setPhase("sebelum")
        onDone?.()
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan sesi.")
    } finally {
      setSaving(false)
    }
  }

  const machineUfMlPreview = optionalNumber(draft.machineUfL)
  const machineUfMl =
    machineUfMlPreview != null && Number.isFinite(machineUfMlPreview)
      ? Math.round(machineUfMlPreview * 1000)
      : null

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
      <form
        className="grid gap-5 rounded-3xl border border-border/80 bg-card p-4 shadow-sm sm:p-6"
        onSubmit={(event) => {
          event.preventDefault()
          void saveWithStatus(phase === "selepas" ? "completed" : "in_progress")
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.16em] text-primary uppercase">
              {draft.id ? "Kemas kini rekod" : "Sesi dialisis baharu"}
            </p>
            <h2 className="mt-1 font-heading text-2xl sm:text-3xl">
              {phase === "sebelum" ? "1. Sebelum Dialisis" : "2. Selepas Dialisis"}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              {phase === "sebelum"
                ? "Rekod semasa tiba di pusat dialisis untuk memulakan sesi dan kiraan masa."
                : "Lengkapkan bacaan selepas rawatan tamat untuk perbandingan penuh UF dan tekanan darah."}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              draft.status === "in_progress"
                ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
                : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
            }`}
          >
            {draft.status === "in_progress" ? (
              <>
                <Clock3 className="size-3.5" /> Sedang berjalan
              </>
            ) : (
              <>
                <CheckCircle2 className="size-3.5" /> Selesai
              </>
            )}
          </span>
        </div>

        {/* 2-Phase Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border/80 bg-secondary/40 p-1.5" role="tablist" aria-label="Fasa sesi dialisis">
          <button
            type="button"
            role="tab"
            aria-selected={phase === "sebelum"}
            onClick={() => switchPhase("sebelum")}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition ${
              phase === "sebelum"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
            }`}
          >
            <Play className="size-3.5" /> Sebelum Dialisis
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={phase === "selepas"}
            onClick={() => switchPhase("selepas")}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold transition ${
              phase === "selepas"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
            }`}
          >
            <CheckCircle2 className="size-4" /> Selepas Dialisis
          </button>
        </div>

        {isPatientAccount && activePatient ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-secondary/30 px-4 py-3 text-sm">
            <div>
              <p className="font-semibold text-foreground">{activePatient.fullName}</p>
              <p className="text-xs text-muted-foreground">
                Jadual tetap: {normalizeDialysisSchedule(activePatient.schedule)}
              </p>
            </div>
            <span className="rounded-lg bg-background/70 px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {activeCentre?.name ?? "Centre belum dipilih"}
            </span>
          </div>
        ) : (
          <Field label="Pesakit">
            <ChoiceSelect
              value={draft.patientId}
              onChange={choosePatient}
              placeholder="Pilih pesakit"
              options={patients
                .filter((patient) => patient.active)
                .map((patient) => ({ value: patient.id, label: `${patient.fullName} · ${patient.mrn}` }))}
            />
          </Field>
        )}

        {phase === "sebelum" ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Tarikh sesi">
                <Input className="h-11" type="date" value={draft.sessionDate} onChange={(event) => set("sessionDate", event.target.value)} />
              </Field>
              <Field label="Masa mula">
                <Input className="h-11" type="time" value={draft.sessionTime} onChange={(event) => updateStartTime(event.target.value)} />
              </Field>
              <Field label="Centre dialisis">
                <ChoiceSelect
                  value={draft.centreId}
                  onChange={(value) => set("centreId", value)}
                  placeholder="Pilih centre"
                  options={centres.map((centre) => ({ value: centre.id, label: centre.name }))}
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Berat sebelum dialisis (kg) *">
                <Input className="h-12 text-base font-semibold" type="number" inputMode="decimal" step="0.1" placeholder="Contoh: 72.5" value={draft.arrival} onChange={(event) => set("arrival", event.target.value)} />
              </Field>
              <Field label="Berat kering sesi ini (kg) *">
                <Input className="h-12 text-base" type="number" inputMode="decimal" step="0.1" value={draft.dry} onChange={(event) => set("dry", event.target.value)} />
              </Field>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl bg-secondary/35 px-3 py-2.5 text-sm leading-5">
              <input
                className="mt-1"
                type="checkbox"
                checked={draft.updateDryWeight}
                onChange={(event) => set("updateDryWeight", event.target.checked)}
              />
              <span>Kemas kini berat kering tetap pada profil jika angka ini berubah.</span>
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="TD Sebelum — Sistolik">
                <Input className="h-11" type="number" inputMode="numeric" placeholder="mmHg" value={draft.systolicPre} onChange={(event) => set("systolicPre", event.target.value)} />
              </Field>
              <Field label="TD Sebelum — Diastolik">
                <Input className="h-11" type="number" inputMode="numeric" placeholder="mmHg" value={draft.diastolicPre} onChange={(event) => set("diastolicPre", event.target.value)} />
              </Field>
              <Field label="Nadi Sebelum (bpm)">
                <Input className="h-11" type="number" inputMode="numeric" placeholder="Contoh: 78" value={draft.pulsePre} onChange={(event) => set("pulsePre", event.target.value)} />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Sasaran UF / Tarik Air (L)">
                <Input className="h-11" type="number" inputMode="decimal" min={0} max={15} step="0.1" placeholder="Contoh: 2.5" value={draft.ufTarget} onChange={(event) => set("ufTarget", event.target.value)} />
                {mlPreview(draft.ufTarget) ? (
                  <span className="text-xs text-primary">Bersamaan {mlPreview(draft.ufTarget)}</span>
                ) : null}
              </Field>
              <Field label="Tempoh ditetapkan (minit)">
                <Input className="h-11" type="number" min={60} max={480} step="15" value={draft.prescribed} onChange={(event) => set("prescribed", event.target.value)} />
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {DURATION_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => set("prescribed", String(mins))}
                      className={`rounded-lg border px-2 py-1 text-xs font-medium transition ${
                        draft.prescribed === String(mins)
                          ? "border-primary bg-primary/15 text-primary"
                          : "border-border bg-background/40 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {mins / 60}j
                    </button>
                  ))}
                </div>
              </Field>
            </div>

            <ChipGroup
              label="Semakan akses pra-dialisis (Fistula / Graft / Kateter)"
              options={PRE_ACCESS_OPTIONS}
              isSelected={(tag) => draft.accessCheckPre === tag}
              onToggle={(tag) => set("accessCheckPre", draft.accessCheckPre === tag ? "" : tag)}
            />

            <ChipGroup
              label="Keadaan sebelum mula"
              options={PRE_SYMPTOM_OPTIONS}
              isSelected={(tag) => hasCommaTag(draft.preSymptoms, tag)}
              onToggle={(tag) => set("preSymptoms", toggleCommaTag(draft.preSymptoms, tag, ["Selesa"]))}
            />

            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button type="submit" className="h-12 flex-1 rounded-xl" disabled={saving}>
                <Play className="mr-2 size-4" />
                {saving ? "Menyimpan..." : draft.id ? "Simpan Fasa Sebelum" : "Simpan & Mula Sesi"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-12 rounded-xl"
                onClick={() => {
                  if (!validatePreFields()) return
                  switchPhase("selepas")
                }}
              >
                Terus ke Selepas <ArrowRight className="ml-2 size-4" />
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compact Phase 1 Summary */}
            <div className="rounded-2xl border border-primary/25 bg-primary/10 p-3.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-foreground">Ringkasan Sebelum Dialisis</p>
                <button
                  type="button"
                  onClick={() => switchPhase("sebelum")}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Ubah Sebelum
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-3">
                <span>Tarikh: <strong className="text-foreground">{formatDate(draft.sessionDate)}</strong></span>
                <span>Mula: <strong className="text-foreground">{draft.sessionTime || "—"}</strong></span>
                <span>Berat tiba: <strong className="text-foreground">{draft.arrival ? `${draft.arrival} kg` : "—"}</strong></span>
                <span>Berat kering: <strong className="text-foreground">{draft.dry ? `${draft.dry} kg` : "—"}</strong></span>
                <span>TD pra: <strong className="text-foreground">{draft.systolicPre && draft.diastolicPre ? `${draft.systolicPre}/${draft.diastolicPre}` : "—"}</strong></span>
                <span>Sasaran UF: <strong className="text-foreground">{draft.ufTarget ? `${draft.ufTarget} L` : "—"}</strong></span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Berat selepas dialisis (kg) *">
                <Input className="h-12 text-base font-semibold" type="number" inputMode="decimal" step="0.1" placeholder="Contoh: 70.0" value={draft.post} onChange={(event) => set("post", event.target.value)} />
              </Field>
              <Field label="UF Sebenar Mesin (L)">
                <Input className="h-12 text-base" type="number" inputMode="decimal" min={0} max={15} step="0.1" placeholder="Contoh: 2.4" value={draft.machineUfL} onChange={(event) => set("machineUfL", event.target.value)} />
                {mlPreview(draft.machineUfL) ? (
                  <span className="text-xs text-primary">Bersamaan {mlPreview(draft.machineUfL)}</span>
                ) : null}
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Masa tamat">
                <Input className="h-11" type="time" value={draft.endTime} onChange={(event) => updateEndTime(event.target.value)} />
              </Field>
              <Field label="Tempoh sebenar (minit)">
                <Input className="h-11" type="number" min={60} max={480} step="5" value={draft.duration} onChange={(event) => set("duration", event.target.value)} />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="TD Selepas — Sistolik">
                <Input className="h-11" type="number" inputMode="numeric" placeholder="mmHg" value={draft.systolicPost} onChange={(event) => set("systolicPost", event.target.value)} />
              </Field>
              <Field label="TD Selepas — Diastolik">
                <Input className="h-11" type="number" inputMode="numeric" placeholder="mmHg" value={draft.diastolicPost} onChange={(event) => set("diastolicPost", event.target.value)} />
              </Field>
              <Field label="Nadi Selepas (bpm)">
                <Input className="h-11" type="number" inputMode="numeric" placeholder="Contoh: 82" value={draft.pulsePost} onChange={(event) => set("pulsePost", event.target.value)} />
              </Field>
            </div>

            <ChipGroup
              label="Semakan akses selepas cabut jarum"
              options={POST_ACCESS_OPTIONS}
              isSelected={(tag) => draft.accessCheckPost === tag}
              onToggle={(tag) => set("accessCheckPost", draft.accessCheckPost === tag ? "" : tag)}
            />

            <ChipGroup
              label="Gejala semasa / selepas dialisis"
              options={POST_SYMPTOM_OPTIONS}
              isSelected={(tag) => hasCommaTag(draft.symptoms, tag)}
              onToggle={(tag) => set("symptoms", toggleCommaTag(draft.symptoms, tag, ["Tiada gejala"]))}
            />
            <Field label="Perincian gejala lain (pilihan)">
              <Input className="h-11" value={draft.symptoms} onChange={(event) => set("symptoms", event.target.value)} placeholder="Contoh: kekejangan betis kiri pada jam ke-3" />
            </Field>

            <ChipGroup
              label="Tindakan / Rawatan tambahan"
              options={INTERVENTION_OPTIONS}
              isSelected={(tag) => hasCommaTag(draft.interventions, tag)}
              onToggle={(tag) => set("interventions", toggleCommaTag(draft.interventions, tag))}
            />

            <Field label="Catatan jururawat / nota sesi">
              <Textarea value={draft.notes} onChange={(event) => set("notes", event.target.value)} placeholder="Nota lain tentang sesi atau pesanan jururawat" />
            </Field>

            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button type="button" variant="outline" className="h-12 rounded-xl" onClick={() => switchPhase("sebelum")}>
                <ArrowLeft className="mr-2 size-4" /> Sebelum
              </Button>
              <Button type="submit" className="h-12 flex-1 rounded-xl" disabled={saving}>
                <CheckCircle2 className="mr-2 size-4" />
                {saving ? "Menyimpan..." : "Tamatkan & Simpan Sesi"}
              </Button>
            </div>
          </div>
        )}

        {draft.id && onDone ? (
          <Button type="button" variant="ghost" className="h-10 justify-self-start" onClick={onDone}>
            Batal ubah
          </Button>
        ) : null}
      </form>

      <div className="grid gap-4">
        <UfPanel analysis={analysis} />
        <MonitoringReadout
          pre={optionalNumber(draft.arrival)}
          post={optionalNumber(draft.post)}
          machineUfMl={machineUfMl}
          durationMin={Number(draft.duration) || Number(draft.prescribed) || 240}
          dry={optionalNumber(draft.dry)}
          targetL={optionalNumber(draft.ufTarget)}
          sysPre={optionalNumber(draft.systolicPre)}
          diaPre={optionalNumber(draft.diastolicPre)}
          sysPost={optionalNumber(draft.systolicPost)}
          diaPost={optionalNumber(draft.diastolicPost)}
          pulsePre={optionalNumber(draft.pulsePre)}
          pulsePost={optionalNumber(draft.pulsePost)}
        />
      </div>
    </div>
  )
}

function ChipGroup({
  label,
  options,
  isSelected,
  onToggle,
}: {
  label: string
  options: readonly string[]
  isSelected: (option: string) => boolean
  onToggle: (option: string) => void
}) {
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium text-foreground">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = isSelected(option)
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option)}
              className={`min-h-10 rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                active
                  ? "border-primary bg-primary/20 text-foreground"
                  : "border-border bg-background/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {option}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function MonitoringReadout({
  pre,
  post,
  machineUfMl,
  durationMin,
  dry,
  targetL,
  sysPre,
  diaPre,
  sysPost,
  diaPost,
  pulsePre,
  pulsePost,
}: {
  pre: number | null
  post: number | null
  machineUfMl: number | null
  durationMin: number
  dry: number | null
  targetL: number | null
  sysPre: number | null
  diaPre: number | null
  sysPost: number | null
  diaPost: number | null
  pulsePre: number | null
  pulsePost: number | null
}) {
  const removal = estimatedNetRemovalL(pre, post)
  const rate = ufRateFromMachine({
    machineUfMl,
    actualDurationMin: durationMin,
    weightKg: dry,
    weightLabel: "berat kering",
  })
  const sysDelta =
    sysPre != null && Number.isFinite(sysPre) && sysPost != null && Number.isFinite(sysPost)
      ? Math.round(sysPost - sysPre)
      : null
  const bpDropRisk =
    (sysDelta != null && sysDelta <= -20) || (sysPost != null && Number.isFinite(sysPost) && sysPost < 90)

  return (
    <section className="space-y-4 rounded-3xl border border-border/80 bg-card p-4 shadow-sm sm:p-6">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-primary uppercase">Perbandingan langsung</p>
          <h2 className="mt-1 font-heading text-2xl">Sebelum vs Selepas</h2>
        </div>
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <HeartPulse className="size-5" />
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <ReadoutBox label="Sasaran UF" value={targetL == null || !Number.isFinite(targetL) ? "—" : `${targetL} L`} />
        <ReadoutBox
          label="UF Mesin"
          value={machineUfMl == null ? "—" : `${(machineUfMl / 1000).toFixed(2)} L`}
          sub={machineUfMl == null ? undefined : `${machineUfMl.toLocaleString("ms-MY")} mL`}
        />
        <ReadoutBox label="Susut Berat" value={removal.value == null ? "—" : `${removal.value} L`} />
      </div>

      <div className="space-y-2 rounded-2xl border border-border/70 bg-secondary/30 p-3.5 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground">Kadar UF mesin</span>
          <span className="font-semibold tabular-nums">
            {rate.mlPerKgHour.value == null
              ? rate.mlPerHour.value == null
                ? "Belum lengkap"
                : `${rate.mlPerHour.value} mL/jam`
              : `${rate.mlPerKgHour.value} mL/kg/jam`}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground">Tekanan darah</span>
          <span className="font-semibold tabular-nums">
            {sysPre && diaPre ? `${sysPre}/${diaPre}` : "—"} → {sysPost && diaPost ? `${sysPost}/${diaPost}` : "—"}
            {sysDelta != null ? ` (${sysDelta > 0 ? "+" : ""}${sysDelta})` : ""}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground">Nadi (bpm)</span>
          <span className="font-semibold tabular-nums">
            {pulsePre ?? "—"} → {pulsePost ?? "—"}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted-foreground">Berat</span>
          <span className="font-semibold tabular-nums">
            {formatKg(pre)} → {formatKg(post)}
          </span>
        </div>
      </div>

      {bpDropRisk ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-400/10 p-3 text-xs leading-5 text-amber-100">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-300" />
          <p>
            Tekanan darah sistolik menurun ketara selepas dialisis. Pantau gejala pening atau pitam dan maklumkan pasukan dialisis jika berterusan.
          </p>
        </div>
      ) : null}

      <p className="text-xs leading-5 text-muted-foreground">
        Angka ini untuk pemantauan kendiri. Pasukan dialisis menentukan sasaran rawatan mengikut keadaan klinikal anda.
      </p>
    </section>
  )
}

function ReadoutBox({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/50 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      {sub ? <p className="text-[11px] text-muted-foreground">{sub}</p> : null}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Label className="grid gap-1.5">
      <span>{label}</span>
      {children}
    </Label>
  )
}
