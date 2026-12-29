"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { CalendarClock, CheckCircle2, ClipboardList, Clock3, Pencil, Play, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { LoadingBlock, PageHeader } from "@/components/page-header"
import { SessionEditor } from "@/components/session-editor"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { bp, formatDate, formatKg, hoursLabel } from "@/lib/format"
import { analyseSession, sortSessions } from "@/lib/queries"
import { BAND_LABEL } from "@/lib/uf"
import { useStore } from "@/lib/store"

export function DialysisScreen() {
  const params = useSearchParams()
  const presetPatientId = params.get("pesakit") ?? undefined
  const presetSessionId = params.get("sesi") ?? undefined
  const rawPhase = params.get("fasa")
  const initialPhaseFromUrl =
    rawPhase === "sebelum" || rawPhase === "selepas" ? rawPhase : undefined

  const { ready, patients, centres, sessions, centreFilter, removeSession, profile } = useStore()
  const [editingId, setEditingId] = useState<string | undefined>(presetSessionId)
  const [editingPhase, setEditingPhase] = useState<"sebelum" | "selepas" | undefined>(initialPhaseFromUrl)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const rows = useMemo(() => {
    const allowed = new Set(
      patients
        .filter((patient) => centreFilter === "all" || patient.centreId === centreFilter)
        .map((patient) => patient.id),
    )
    return sortSessions(sessions.filter((session) => allowed.has(session.patientId))).reverse()
  }, [patients, sessions, centreFilter])

  const activeSession = useMemo(
    () => rows.find((session) => session.status === "in_progress" || session.postWeightKg == null) ?? null,
    [rows],
  )

  if (!ready) return <LoadingBlock />
  if (profile?.role === "super_admin") {
    return (
      <PageHeader
        eyebrow="Kawalan akses"
        title="Rekod klinikal"
        description="Sesi dialisis tidak dipaparkan dalam portal Master Admin."
      />
    )
  }

  function openSession(id: string, phase?: "sebelum" | "selepas") {
    setEditingId(id)
    setEditingPhase(phase)
    document.getElementById("borang-sesi")?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const deletingSession = deletingId ? sessions.find((item) => item.id === deletingId) ?? null : null
  const confirmDelete = () => {
    if (!deletingId) return
    const target = deletingId
    setDeletingId(null)
    void removeSession(target)
      .then(() => {
        if (editingId === target) {
          setEditingId(undefined)
          setEditingPhase(undefined)
        }
        toast.success("Sesi dialisis dipadam.")
      })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Gagal memadam sesi."))
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Pemantauan dialisis"
        title="Sesi Sebelum & Selepas"
        description="Rekod rawatan dalam dua fasa yang jelas: mulakan sesi dengan data Sebelum Dialisis, kemudian lengkapkan Selepas Dialisis apabila tamat."
        action={
          <a
            href="#borang-sesi"
            onClick={() => {
              setEditingId(undefined)
              setEditingPhase("sebelum")
            }}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
          >
            <Plus className="mr-2 size-4" /> Sesi baharu
          </a>
        }
      />

      {activeSession && editingId !== activeSession.id ? (
        <section className="flex flex-col gap-3 rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-[0.14em] text-amber-200 uppercase">
              <Clock3 className="size-3.5" /> Sesi sedang berjalan
            </p>
            <p className="mt-1 font-semibold text-foreground">
              {formatDate(activeSession.sessionDate)}
              {activeSession.sessionTime ? ` · Mula ${activeSession.sessionTime}` : ""} · Berat tiba {formatKg(activeSession.arrivalWeightKg)}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Tekan butang di sebelah apabila rawatan tamat untuk mengisi fasa Selepas Dialisis.
            </p>
          </div>
          <Button className="h-11 shrink-0 rounded-xl" onClick={() => openSession(activeSession.id, "selepas")}>
            <CheckCircle2 className="mr-2 size-4" /> Lengkapkan Selepas
          </Button>
        </section>
      ) : null}

      <section id="borang-sesi" className="scroll-mt-28">
        <SessionEditor
          key={`${presetPatientId ?? ""}-${editingId ?? "baru"}-${editingPhase ?? "auto"}`}
          presetPatientId={presetPatientId}
          presetSessionId={editingId}
          initialPhase={editingPhase}
          onDone={() => {
            setEditingId(undefined)
            setEditingPhase(undefined)
          }}
        />
      </section>

      <section className="space-y-4 rounded-3xl border border-border/80 bg-card p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">Sejarah rawatan</p>
            <h2 className="mt-1 font-heading text-2xl">Rekod 2 Bahagian</h2>
            <p className="mt-1 text-sm text-muted-foreground">{rows.length} sesi dalam paparan ini</p>
          </div>
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ClipboardList className="size-5" />
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center">
            <CalendarClock className="mx-auto size-7 text-primary" />
            <p className="mt-2 font-semibold">Belum ada sesi direkodkan</p>
            <p className="mt-1 text-sm text-muted-foreground">Sesi yang disimpan akan muncul dalam kad Sebelum & Selepas di sini.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {rows.map((session) => {
              const patient = patients.find((item) => item.id === session.patientId)
              const centre = centres.find((item) => item.id === session.centreId)
              const analysis = analyseSession(session, sessions)
              const isInProgress = session.status === "in_progress" || session.postWeightKg == null
              const machineUfL =
                session.machineUfMl != null && Number.isFinite(session.machineUfMl)
                  ? `${(session.machineUfMl / 1000).toFixed(2)} L`
                  : null
              const netDropL =
                session.postWeightKg != null
                  ? `${Math.max(0, Math.round((session.arrivalWeightKg - session.postWeightKg) * 100) / 100)} L`
                  : null

              return (
                <article
                  key={session.id}
                  className="overflow-hidden rounded-2xl border border-border/80 bg-background/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-secondary/25 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">{formatDate(session.sessionDate)}</p>
                        {session.sessionTime || session.endTime ? (
                          <span className="text-xs text-muted-foreground">
                            {session.sessionTime ?? "—"} → {session.endTime ?? (isInProgress ? "Sedang berjalan" : "—")}
                          </span>
                        ) : null}
                        <span className="text-xs text-muted-foreground">· {hoursLabel(session.durationMin)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {profile?.role === "pesakit" ? null : (
                          <>
                            <Link href={`/pesakit/${session.patientId}`} className="font-medium text-foreground hover:text-primary">
                              {patient?.fullName ?? "Rekod pesakit"}
                            </Link>
                            {" · "}
                          </>
                        )}
                        {centre ? `${centre.name}, ${centre.city}` : "—"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={isInProgress ? "warn" : "good"}>
                        {isInProgress ? "Sedang berjalan" : "Selesai"}
                      </StatusBadge>
                      <StatusBadge tone={analysis.band === "baik" ? "good" : analysis.band === "sederhana" ? "warn" : "danger"}>
                        {BAND_LABEL[analysis.band]}
                      </StatusBadge>
                    </div>
                  </div>

                  <div className="grid gap-3 p-4 sm:p-5 md:grid-cols-2">
                    {/* Block 1: Pre-Dialysis */}
                    <div className="rounded-xl border border-border/70 bg-card/70 p-3.5">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-cyan-300 uppercase">
                        <Play className="size-3" /> Sebelum Dialisis
                      </p>
                      <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                        <Item label="Berat tiba" value={formatKg(session.arrivalWeightKg)} />
                        <Item label="Berat kering" value={formatKg(session.dryWeightKg)} />
                        <Item label="TD / Nadi" value={`${bp(session.systolicPre, session.diastolicPre)}${session.pulsePre ? ` · ${session.pulsePre} bpm` : ""}`} />
                        <Item label="Sasaran UF" value={session.ufTargetL != null ? `${session.ufTargetL} L` : "—"} />
                        {session.accessCheckPre ? <Item label="Akses pra" value={session.accessCheckPre} wide /> : null}
                        {session.preSymptoms ? <Item label="Keadaan pra" value={session.preSymptoms} wide /> : null}
                      </dl>
                    </div>

                    {/* Block 2: Post-Dialysis */}
                    <div className="rounded-xl border border-border/70 bg-card/70 p-3.5">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] text-emerald-300 uppercase">
                        <CheckCircle2 className="size-3" /> Selepas Dialisis
                      </p>
                      {isInProgress ? (
                        <div className="mt-3 flex flex-col gap-2 text-xs text-muted-foreground">
                          <p>Menunggu bacaan selepas dialisis.</p>
                          <Button
                            size="sm"
                            className="h-9 w-fit rounded-xl"
                            onClick={() => openSession(session.id, "selepas")}
                          >
                            Lengkapkan sekarang
                          </Button>
                        </div>
                      ) : (
                        <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                          <Item label="Berat selepas" value={formatKg(session.postWeightKg)} />
                          <Item label="UF Mesin / Susut" value={`${machineUfL ?? "—"} / ${netDropL ?? "—"}`} />
                          <Item label="TD / Nadi" value={`${bp(session.systolicPost, session.diastolicPost)}${session.pulsePost ? ` · ${session.pulsePost} bpm` : ""}`} />
                          {session.accessCheckPost ? <Item label="Akses pasca" value={session.accessCheckPost} /> : null}
                          {session.symptoms ? <Item label="Gejala" value={session.symptoms} wide /> : null}
                          {session.interventions ? <Item label="Tindakan" value={session.interventions} wide /> : null}
                          {session.notes ? <Item label="Catatan" value={session.notes} wide /> : null}
                        </dl>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 px-4 py-2.5 sm:px-5">
                    {isInProgress ? (
                      <Button size="sm" className="h-9 rounded-xl" onClick={() => openSession(session.id, "selepas")}>
                        <CheckCircle2 className="mr-1.5 size-3.5" /> Lengkapkan Selepas
                      </Button>
                    ) : null}
                    <Button variant="outline" size="sm" className="h-9 rounded-xl" onClick={() => openSession(session.id, isInProgress ? "selepas" : "sebelum")}>
                      <Pencil className="mr-1.5 size-3.5" /> Ubah
                    </Button>
                    <Button variant="ghost" size="sm" className="h-9 rounded-xl text-destructive hover:text-destructive" onClick={() => setDeletingId(session.id)}>
                      <Trash2 className="mr-1.5 size-3.5" /> Padam
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <Dialog open={deletingId != null} onOpenChange={(open) => { if (!open) setDeletingId(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Padam sesi dialisis?</DialogTitle>
            <DialogDescription>
              {deletingSession ? `Sesi pada ${formatDate(deletingSession.sessionDate)} akan dipadam kekal.` : "Rekod sesi ini akan dipadam kekal."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingId(null)}>Batal</Button>
            <Button variant="destructive" onClick={confirmDelete}>Padam sesi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Item({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words font-semibold text-foreground tabular-nums">{value}</dd>
    </div>
  )
}
