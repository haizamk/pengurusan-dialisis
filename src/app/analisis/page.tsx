"use client"

import { ChevronDown, MessageCircleQuestion, NotebookTabs } from "lucide-react"
import { LabArchivePanel } from "@/components/lab-archive-panel"
import { PageHeader } from "@/components/page-header"
import { analyseRecords } from "@/lib/insight"
import { useStore } from "@/lib/store"

export default function Page() {
  const { profile, patients, sessions, labs } = useStore()
  const patient = profile
    ? profile.role === "pesakit"
      ? patients.find((item) => item.id === profile.patientId) ?? null
      : null
    : patients[0] ?? null
  const ownSessions = patient ? sessions.filter((item) => item.patientId === patient.id) : []
  const ownLabs = patient ? labs.filter((item) => item.patientId === patient.id) : []
  const insight = analyseRecords(patient, ownSessions, ownLabs)

  if (profile?.role === "super_admin") {
    return (
      <PageHeader
        eyebrow="Kawalan akses"
        title="Analisis klinikal"
        description="Analisis dan keputusan kesihatan pesakit tidak dipaparkan dalam portal Master Admin."
      />
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="Analisis peribadi"
        title="Analisis AI & Ringkasan Kesihatan"
        description="Ringkasan pintar keputusan darah, tip pemakanan mesra dialisis, dan pemerhatian rekod tersimpan."
      />

      {/* Primary AI Analysis Section at the Very Top */}
      <LabArchivePanel sections={["analysis"]} />

      {/* Questions for Dialysis Team */}
      {insight.questions.length > 0 ? (
        <section className="rounded-2xl border border-border/80 bg-card/90 p-4 shadow-sm sm:p-5">
          <div className="flex items-center gap-2">
            <MessageCircleQuestion className="size-5 text-primary" />
            <h2 className="font-heading text-xl">Soalan untuk pasukan dialisis</h2>
          </div>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
            {insight.questions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Streamlined Collapsible Record Summary */}
      <details className="group rounded-2xl border border-border/80 bg-card/80 p-4 shadow-sm sm:p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <NotebookTabs className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Ringkasan rekod sesi & makmal
              </h2>
              <p className="text-xs text-muted-foreground">
                {insight.period ? `Tempoh rekod: ${insight.period}` : insight.message}
                {insight.observations.length > 0 ? ` · ${insight.observations.length} pemerhatian` : ""}
              </p>
            </div>
          </div>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>

        <div className="mt-4 space-y-3 border-t border-border/60 pt-4">
          {insight.urgent.length > 0 ? (
            <ul className="space-y-1.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs leading-5 text-rose-100">
              {insight.urgent.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          ) : null}

          {insight.observations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Belum ada pemerhatian kerana data yang diperlukan belum direkodkan.
            </p>
          ) : (
            <ul className="grid gap-2.5 lg:grid-cols-2">
              {insight.observations.map((item) => (
                <li
                  key={item}
                  className="rounded-xl border border-border/70 bg-background/45 p-3.5 text-xs leading-5 text-foreground/90"
                >
                  {item}
                </li>
              ))}
            </ul>
          )}

          <p className="text-xs leading-5 text-muted-foreground">{insight.disclaimer}</p>
        </div>
      </details>
    </div>
  )
}