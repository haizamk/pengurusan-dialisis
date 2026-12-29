"use client"

import { useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"
import { CalendarDays, ClipboardList } from "lucide-react"
import { ChoiceSelect } from "@/components/choice-select"
import { LabArchivePanel } from "@/components/lab-archive-panel"
import { LabEditor } from "@/components/lab-editor"
import { LabTrends } from "@/components/lab-trends"
import { LoadingBlock, PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useStore } from "@/lib/store"

export function BloodScreen() {
  const params = useSearchParams()
  const presetPatientId = params.get("pesakit") ?? undefined
  const presetLabId = params.get("makmal") ?? undefined
  const { ready, patients, labs, centreFilter, profile } = useStore()
  const [manualOpen, setManualOpen] = useState(Boolean(presetLabId))
  const [trendPatientId, setTrendPatientId] = useState<string>(presetPatientId ?? "")

  const filteredPatients = useMemo(
    () => patients.filter((patient) => centreFilter === "all" || patient.centreId === centreFilter),
    [patients, centreFilter],
  )

  const rows = useMemo(() => {
    const allowed = new Set(filteredPatients.map((patient) => patient.id))
    return labs
      .filter((lab) => allowed.has(lab.patientId))
      .sort((a, b) => b.takenOn.localeCompare(a.takenOn) || b.createdAt.localeCompare(a.createdAt))
  }, [labs, filteredPatients])

  const activeTrendPatientId =
    profile?.role === "pesakit"
      ? profile.patientId ?? ""
      : filteredPatients.some((p) => p.id === trendPatientId)
        ? trendPatientId
        : filteredPatients[0]?.id ?? ""

  const trendLabs = useMemo(
    () => (activeTrendPatientId ? rows.filter((lab) => lab.patientId === activeTrendPatientId) : []),
    [rows, activeTrendPatientId],
  )

  if (!ready) return <LoadingBlock />
  if (profile?.role === "super_admin") {
    return (
      <PageHeader
        eyebrow="Kawalan akses"
        title="Rekod klinikal"
        description="Keputusan darah dan dokumen pesakit tidak dipaparkan dalam portal Master Admin."
      />
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Pemantauan makmal"
          title="Rekod darah"
          description="Muat naik laporan untuk mengisi jadual keputusan secara automatik. Klik ikon pensil pada mana-mana baris untuk mengemas kini."
        />
        <Button
          type="button"
          variant="outline"
          className="h-10 shrink-0 rounded-xl"
          onClick={() => setManualOpen(true)}
        >
          <ClipboardList className="mr-2 size-4" />
          Panel manual (9 ujian serentak)
        </Button>
      </div>

      <LabArchivePanel sections={["upload", "history"]} />

      <section className="space-y-4 rounded-3xl border border-border/80 bg-card/90 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.12)] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-primary uppercase">Trend</p>
            <h2 className="mt-1 font-heading text-2xl">Sejarah bacaan darah</h2>
          </div>
          {profile?.role !== "pesakit" && filteredPatients.length > 1 ? (
            <div className="w-full sm:max-w-xs">
              <ChoiceSelect
                value={activeTrendPatientId}
                onChange={setTrendPatientId}
                placeholder="Pilih pesakit"
                options={filteredPatients.map((item) => ({ value: item.id, label: item.fullName }))}
              />
            </div>
          ) : (
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CalendarDays className="size-5" />
            </span>
          )}
        </div>
        <LabTrends labs={trendLabs} />
      </section>

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">
              Panel manual (9 ujian serentak)
            </DialogTitle>
            <DialogDescription>
              Isi atau kemas kini beberapa bacaan utama dialisis sekaligus untuk satu tarikh sampel.
            </DialogDescription>
          </DialogHeader>
          <LabEditor
            key={`${presetPatientId ?? ""}-${presetLabId ?? "baru"}-${manualOpen ? "open" : "closed"}`}
            presetPatientId={presetPatientId}
            presetLabId={presetLabId}
            onDone={() => setManualOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
