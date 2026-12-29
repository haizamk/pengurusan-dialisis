"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  PlayCircle,
  Timer,
} from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { bp, formatDate, formatKg, formatNumber } from "@/lib/format"
import {
  activeSessionCountdown,
  formatCountdown,
  formatTimeHm,
  nextScheduledDialysis,
  scheduleMeta,
} from "@/lib/schedule"
import type { DialysisSession } from "@/lib/types"
import { cn } from "@/lib/utils"

type DialysisCountdownProps = {
  activeSession: DialysisSession | null
  schedule: string
  latestSessionTime?: string | null
  completedDates: Set<string>
}

export function DialysisCountdown({
  activeSession,
  schedule,
  latestSessionTime,
  completedDates,
}: DialysisCountdownProps) {
  const [now, setNow] = useState<Date | null>(null)

  useEffect(() => {
    const initTimer = window.setTimeout(() => setNow(new Date()), 0)
    const interval = window.setInterval(() => setNow(new Date()), 1000)
    return () => {
      window.clearTimeout(initTimer)
      window.clearInterval(interval)
    }
  }, [])

  const meta = scheduleMeta(schedule)

  if (activeSession) {
    const live = now ? activeSessionCountdown(activeSession, now) : null
    const remaining = live ? formatCountdown(live.remainingMs) : null
    const elapsedMin = live ? Math.floor(live.elapsedMs / 60_000) : null
    const targetMin =
      live?.targetDurationMin ??
      (activeSession.prescribedDurationMin && activeSession.prescribedDurationMin > 0
        ? activeSession.prescribedDurationMin
        : activeSession.durationMin > 0
          ? activeSession.durationMin
          : 240)
    const targetHoursLabel = `${(targetMin / 60).toLocaleString("ms-MY", { maximumFractionDigits: 1 })} jam`
    const elapsedLabel =
      elapsedMin == null
        ? "—"
        : `${Math.floor(elapsedMin / 60)}j ${String(elapsedMin % 60).padStart(2, "0")}m`
    const ufTargetDisplay =
      activeSession.ufTargetL != null
        ? `${formatNumber(activeSession.ufTargetL, 2)} L`
        : `${formatNumber(Math.max(0, activeSession.arrivalWeightKg - activeSession.dryWeightKg), 2)} L`

    return (
      <section className="relative overflow-hidden rounded-[1.5rem] border border-teal-300/35 bg-[linear-gradient(120deg,rgba(8,51,68,0.92)_0%,rgba(6,78,89,0.88)_55%,rgba(12,44,62,0.94)_100%)] p-5 shadow-[0_18px_45px_rgba(0,0,0,0.2)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-48 rounded-full bg-teal-300/15 blur-3xl"
        />
        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-teal-200/30 bg-teal-300/15 px-3 py-1 text-xs font-bold tracking-wide text-teal-100">
                <span className="relative flex size-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-300 opacity-75" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-teal-300" />
                </span>
                Sesi sedang berjalan
              </span>
              {live?.overdue ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-100">
                  <CheckCircle2 className="size-3.5" />
                  Masa rawatan tamat
                </span>
              ) : null}
              <span className="text-xs font-medium text-sky-100/80">
                Tarikh sesi: {formatDate(activeSession.sessionDate)}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
              <div>
                <p className="text-[0.68rem] font-extrabold tracking-[0.18em] text-teal-200 uppercase">
                  {live?.overdue ? "Baki masa rawatan" : "Countdown tamat sesi"}
                </p>
                <p className="mt-1 font-mono text-4xl font-bold tracking-tight text-white tabular-nums sm:text-5xl">
                  {live?.overdue ? "00:00:00" : remaining?.hhmmss ?? "--:--:--"}
                </p>
              </div>
              <div className="text-sm text-sky-100/85">
                <p>
                  Mula:{" "}
                  <strong className="font-semibold text-white">
                    {live ? formatTimeHm(live.startAt) : activeSession.sessionTime || "—"}
                  </strong>
                  {" · "}
                  Jangka tamat:{" "}
                  <strong className="font-semibold text-white">
                    {live ? formatTimeHm(live.endAt) : "—"}
                  </strong>
                </p>
                <p className="mt-0.5">
                  Berjalan:{" "}
                  <strong className="font-semibold text-white">{elapsedLabel}</strong>{" "}
                  daripada {targetHoursLabel} ({targetMin} min)
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-sky-100/85">
                <span>Kemajuan rawatan</span>
                <span className="tabular-nums text-teal-200">
                  {live ? `${live.progressPercent}%` : "0%"}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-950/55 ring-1 ring-white/10">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    live?.overdue
                      ? "bg-[linear-gradient(90deg,#f59e0b_0%,#fbbf24_100%)]"
                      : "bg-[linear-gradient(90deg,#2dd4bf_0%,#22d3ee_55%,#38bdf8_100%)]",
                  )}
                  style={{ width: `${live?.progressPercent ?? 0}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:max-w-lg">
              <MiniMetric label="Berat sebelum" value={formatKg(activeSession.arrivalWeightKg)} />
              <MiniMetric label="UF sasaran" value={ufTargetDisplay} />
              <MiniMetric
                label="TD sebelum"
                value={bp(activeSession.systolicPre, activeSession.diastolicPre)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5 lg:items-end">
            <Link
              href={`/dialisis?sesi=${activeSession.id}&fasa=selepas`}
              className={cn(
                buttonVariants(),
                "h-12 w-full rounded-xl border border-teal-200/35 bg-teal-300 px-5 font-semibold text-slate-950 shadow-lg shadow-teal-950/25 hover:bg-teal-200 sm:w-auto",
              )}
            >
              Lengkapkan Selepas Dialisis
              <ArrowRight className="ml-2 size-4" />
            </Link>
            <p className="text-xs text-sky-100/75 lg:text-right">
              Rekod bacaan selepas sesi apabila rawatan tamat.
            </p>
          </div>
        </div>
      </section>
    )
  }

  const next = now
    ? nextScheduledDialysis(schedule, now, latestSessionTime, completedDates)
    : null
  const parts = next ? formatCountdown(next.remainingMs) : null
  const pad = (value: number) => String(value).padStart(2, "0")

  return (
    <section className="relative overflow-hidden rounded-[1.5rem] border border-cyan-400/20 bg-card/90 p-5 shadow-[0_14px_36px_rgba(0,0,0,0.16)] sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 size-52 rounded-full bg-cyan-400/[0.06] blur-3xl"
      />
      <div className="relative grid gap-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <CalendarClock className="size-3.5" />
              Jadual tetap: {meta.shortLabel}
            </span>
            <Link
              href="/profil"
              className="text-xs font-semibold text-cyan-300 underline-offset-4 transition hover:text-cyan-200 hover:underline"
            >
              Ubah
            </Link>
            {next?.isToday ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200">
                <Timer className="size-3.5" />
                Hari ini hari dialisis anda
              </span>
            ) : null}
          </div>

          <div className="space-y-1">
            <p className="text-[0.68rem] font-extrabold tracking-[0.18em] text-primary uppercase">
              Countdown sesi dialisis seterusnya
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Clock3 className="size-4 text-primary" />
                {next
                  ? `${next.dayNameMs}, ${formatDate(next.isoDate)} · ${next.scheduledTimeLabel}`
                  : "Mengira jadual seterusnya..."}
              </span>
            </div>
          </div>

          <div className="grid max-w-md grid-cols-4 gap-2 sm:gap-3">
            <CountdownBox value={parts ? pad(parts.days) : "--"} label="Hari" />
            <CountdownBox value={parts ? pad(parts.hours) : "--"} label="Jam" />
            <CountdownBox value={parts ? pad(parts.minutes) : "--"} label="Minit" />
            <CountdownBox value={parts ? pad(parts.seconds) : "--"} label="Saat" highlight />
          </div>
        </div>

        <div className="flex flex-col gap-2.5 xl:items-end">
          <Link
            href="/dialisis#borang-sesi"
            className={cn(
              buttonVariants(),
              "h-12 w-full rounded-xl border border-teal-200/30 bg-teal-300 px-5 font-semibold text-slate-950 shadow-lg shadow-teal-950/20 hover:bg-teal-200 sm:w-auto",
            )}
          >
            <PlayCircle className="mr-2 size-4" />
            Mula Sesi (Sebelum Dialisis)
          </Link>
          <p className="text-xs text-muted-foreground xl:text-right">
            Rekod fasa sebelum dialisis untuk memulakan pemasa sesi aktif.
          </p>
        </div>
      </div>
    </section>
  )
}

function CountdownBox({
  value,
  label,
  highlight = false,
}: {
  value: string
  label: string
  highlight?: boolean
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border px-2 py-3 text-center sm:px-3",
        highlight
          ? "border-teal-300/35 bg-teal-400/10"
          : "border-border/80 bg-background/65",
      )}
    >
      <p
        className={cn(
          "font-mono text-2xl font-bold tracking-tight tabular-nums sm:text-3xl",
          highlight ? "text-teal-200" : "text-foreground",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-[0.68rem] font-semibold tracking-wider text-muted-foreground uppercase">
        {label}
      </p>
    </div>
  )
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-950/35 px-3 py-2">
      <p className="text-[0.68rem] font-medium text-sky-100/70">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-white tabular-nums">{value}</p>
    </div>
  )
}
