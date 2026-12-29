"use client"

import { useState } from "react"
import { CalendarDays, Check, FileText, HeartPulse, Mail, Phone, ShieldCheck, UserRound } from "lucide-react"
import { toast } from "sonner"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { ACCESS_LABEL, formatKg } from "@/lib/format"
import {
  DIALYSIS_SCHEDULES,
  normalizeDialysisSchedule,
  type DialysisScheduleValue,
} from "@/lib/schedule"
import { useStore } from "@/lib/store"

export default function Page() {
  const { profile, centres, patients, savePatient, busy } = useStore()
  const centre = profile?.centreId ? centres.find((item) => item.id === profile.centreId) : null
  const patient = profile?.patientId ? patients.find((item) => item.id === profile.patientId) ?? null : null
  const savedSchedule = normalizeDialysisSchedule(patient?.schedule ?? profile?.schedule)
  const [selectedSchedule, setSelectedSchedule] = useState<DialysisScheduleValue | null>(null)
  const currentChoice = selectedSchedule ?? savedSchedule
  const hasChange = Boolean(patient) && currentChoice !== savedSchedule

  async function saveSchedule() {
    if (!patient) return
    try {
      await savePatient({ ...patient, schedule: currentChoice }, "update")
      setSelectedSchedule(null)
      toast.success("Jadual dialisis tetap disimpan.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan jadual.")
    }
  }

  if (profile?.role === "super_admin") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Akaun pentadbir"
          title="Profil Master Admin"
          description="Maklumat akaun kawalan akses. Halaman ini tidak mengandungi rekod klinikal pesakit."
        />
        <section className="rounded-3xl border border-primary/20 bg-gradient-to-br from-[#123b4a] via-[#124957] to-[#126b70] p-5 shadow-sm sm:p-7">
          <div className="flex items-center gap-4">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-white/10 text-teal-100"><ShieldCheck className="size-7" /></span>
            <div className="min-w-0">
              <h2 className="break-words text-xl font-semibold text-white">{profile.fullName}</h2>
              <p className="mt-1 break-all text-sm text-teal-50/80">{profile.email}</p>
              <p className="mt-2 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-teal-100">Master Admin</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Akaun peribadi"
        title="Profil saya"
        description="Semak butiran akaun dan tetapkan jadual dialisis mingguan anda supaya kiraan masa di papan pemuka sentiasa tepat."
      />

      {profile?.role === "pesakit" ? (
        <>
          <section className="rounded-3xl border border-primary/20 bg-gradient-to-br from-[#123b4a] via-[#124957] to-[#126b70] p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-4">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-teal-100"><UserRound className="size-7" /></span>
              <div className="min-w-0">
                <h2 className="break-words text-xl font-semibold text-white sm:text-2xl">{profile.fullName}</h2>
                <p className="mt-1 break-all text-sm text-teal-50/80">{profile.email}</p>
                {centre ? <p className="mt-2 text-sm text-teal-100">{centre.name} · {centre.city}</p> : null}
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-primary uppercase">
                  <CalendarDays className="size-4" /> Jadual dialisis tetap
                </p>
                <h2 className="mt-2 font-heading text-2xl">Pilih hari rawatan mingguan</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  Jadual ini kekal pada profil anda dan digunakan oleh kiraan masa (countdown) di papan pemuka.
                </p>
              </div>
              {patient && hasChange ? (
                <Button className="h-11 rounded-xl" disabled={busy} onClick={() => void saveSchedule()}>
                  <Check className="mr-2 size-4" /> {busy ? "Menyimpan..." : "Simpan jadual"}
                </Button>
              ) : null}
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {DIALYSIS_SCHEDULES.map((option) => {
                const active = currentChoice === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={!patient || busy}
                    onClick={() => setSelectedSchedule(option.value)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-primary bg-primary/15 text-foreground shadow-sm"
                        : "border-border bg-background/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    } disabled:cursor-not-allowed disabled:opacity-70`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{option.shortLabel}</span>
                      {active ? (
                        <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-3.5" />
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{option.subtitle}</p>
                  </button>
                )
              })}
            </div>

            {patient && !hasChange ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Jadual semasa disimpan kekal: <strong className="text-foreground">{savedSchedule}</strong>.
              </p>
            ) : null}
            {!patient ? (
              <p className="mt-3 text-xs text-amber-200">
                Jadual boleh diubah selepas permohonan anda diluluskan.
              </p>
            ) : null}
          </section>

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Info icon={UserRound} label="Nama penuh" value={profile.fullName} />
            <Info icon={Mail} label="Alamat emel" value={profile.email} />
            <Info icon={Phone} label="Telefon" value={profile.phone || "Belum diisi"} />
            <Info icon={HeartPulse} label="Berat kering" value={formatKg(patient?.dryWeightKg ?? profile.dryWeightKg)} />
            <Info
              icon={CalendarDays}
              label="Akses dialisis"
              value={
                patient?.accessType
                  ? `${ACCESS_LABEL[patient.accessType]}${patient.accessSite ? ` · ${patient.accessSite}` : ""}`
                  : profile.accessType
                    ? `${ACCESS_LABEL[profile.accessType]}${profile.accessSite ? ` · ${profile.accessSite}` : ""}`
                    : "Belum diisi"
              }
            />
            <Info icon={FileText} label="Diagnosis yang direkodkan" value={profile.diagnosis || "Belum diisi"} />
            <Info icon={ShieldCheck} label="Status akaun" value={profile.status === "lulus" ? "Diluluskan" : profile.status === "tolak" ? "Ditolak" : "Menunggu"} />
          </section>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-5 text-sm leading-6 text-muted-foreground">
          Mod tempatan tidak mempunyai profil akaun. Data contoh hanya digunakan untuk pembangunan dan bukan rekod pesakit sebenar.
        </div>
      )}

      <aside className="rounded-2xl border border-border/70 bg-secondary/30 p-4 text-sm leading-6 text-muted-foreground">
        Privasi akaun: jangan kongsi kata laluan anda. Maklumat ini dipaparkan daripada profil akaun, bukan arahan rawatan baharu.
      </aside>
    </div>
  )
}

function Info({ icon: Icon, label, value }: { icon: typeof UserRound; label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-2 text-muted-foreground"><Icon className="size-4 text-primary" /><p className="text-sm font-medium">{label}</p></div>
      <p className="mt-3 break-words text-base font-semibold leading-6">{value}</p>
    </article>
  )
}