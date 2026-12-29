"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Activity, Droplets, HeartPulse, Scale } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { buttonVariants } from "@/components/ui/button"
import { formatDate, formatNumber, round2 } from "@/lib/format"
import { analyseSession, sortSessions } from "@/lib/queries"
import type { DialysisSession } from "@/lib/types"
import { cn } from "@/lib/utils"

type ChartMode = "berat" | "uf" | "td"
type RangeKey = "14" | "31" | "183" | "semua"

const MODES: { key: ChartMode; label: string; icon: typeof Scale }[] = [
  { key: "berat", label: "Berat (kg)", icon: Scale },
  { key: "uf", label: "UF & Cecair (L)", icon: Droplets },
  { key: "td", label: "Tekanan Darah", icon: HeartPulse },
]

const RANGES: { key: RangeKey; label: string; days: number | null }[] = [
  { key: "14", label: "14 hari", days: 14 },
  { key: "31", label: "Bulanan", days: 31 },
  { key: "183", label: "6 bulan", days: 183 },
  { key: "semua", label: "Semua", days: null },
]

const TOOLTIP_STYLE = {
  backgroundColor: "#0c2433",
  borderColor: "rgba(94, 234, 212, 0.25)",
  borderRadius: "12px",
  color: "#f8fafc",
}

const TOOLTIP_LABEL_STYLE = {
  color: "#99f6e4",
  fontWeight: 600,
}

function within(date: string, days: number | null) {
  if (days == null) return true
  const then = new Date(`${date}T00:00:00`)
  const limit = new Date()
  limit.setDate(limit.getDate() - days)
  return then >= limit
}

export function DialysisSessionCharts({ sessions }: { sessions: DialysisSession[] }) {
  const [mode, setMode] = useState<ChartMode>("berat")
  const [range, setRange] = useState<RangeKey>("semua")

  const ordered = useMemo(() => sortSessions(sessions), [sessions])
  const chosenRange = RANGES.find((item) => item.key === range) ?? RANGES[3]

  const rows = useMemo(() => {
    return ordered
      .filter((session) => within(session.sessionDate, chosenRange.days))
      .map((session) => {
        const analysis = analyseSession(session, ordered)
        const idwgL = analysis.idwgKg == null ? null : round2(Math.max(0, analysis.idwgKg))
        const ufTargetL =
          session.ufTargetL != null
            ? round2(session.ufTargetL)
            : round2(Math.max(0, analysis.ufSasaranKg))
        const ufActualL =
          session.machineUfMl != null
            ? round2(session.machineUfMl / 1000)
            : analysis.ufSebenarKg != null
              ? round2(Math.max(0, analysis.ufSebenarKg))
              : null
        const ufSource =
          session.machineUfMl != null
            ? "mesin"
            : analysis.ufSebenarKg != null
              ? "susut berat"
              : null
        return {
          id: session.id,
          label: formatDate(session.sessionDate),
          tiba: session.arrivalWeightKg,
          selepas: session.postWeightKg,
          kering: session.dryWeightKg,
          idwgL,
          rawIdwgKg: analysis.idwgKg,
          ufTargetL,
          ufActualL,
          ufSource,
          postFlag: analysis.postFlag,
          completed: session.status !== "in_progress" && session.postWeightKg != null,
          systolicPre: session.systolicPre,
          diastolicPre: session.diastolicPre,
          systolicPost: session.systolicPost,
          diastolicPost: session.diastolicPost,
        }
      })
  }, [ordered, chosenRange.days])

  const ufStats = useMemo(() => {
    const idwgValues = rows
      .map((row) => row.rawIdwgKg)
      .filter((value): value is number => value != null)
    const ufValues = rows
      .map((row) => row.ufActualL)
      .filter((value): value is number => value != null)
    const completedRows = rows.filter((row) => row.completed)
    const hitDryCount = completedRows.filter((row) => row.postFlag === "capai").length
    return {
      avgIdwg:
        idwgValues.length > 0
          ? idwgValues.reduce((sum, val) => sum + val, 0) / idwgValues.length
          : null,
      avgUf:
        ufValues.length > 0
          ? ufValues.reduce((sum, val) => sum + val, 0) / ufValues.length
          : null,
      hitDryCount,
      completedCount: completedRows.length,
    }
  }, [rows])

  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-dashed border-border/90 bg-background/40 p-6 sm:flex-row sm:items-center">
        <div>
          <p className="font-medium text-foreground">Tiada data graf sesi lagi</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Rekod sesi pertama (Sebelum & Selepas Dialisis) untuk melihat trend berat, UF, dan tekanan darah anda.
          </p>
        </div>
        <Link
          href="/dialisis#borang-sesi"
          className={cn(
            buttonVariants(),
            "h-11 shrink-0 rounded-xl border border-teal-200/30 bg-teal-300 px-4 font-semibold text-slate-950 hover:bg-teal-200",
          )}
        >
          <Activity className="mr-2 size-4" />
          Rekod Sesi Pertama
        </Link>
      </div>
    )
  }

  const weightNumbers = rows
    .flatMap((row) => [row.tiba, row.selepas, row.kering])
    .filter((value): value is number => value != null)
  const weightMin = weightNumbers.length > 0 ? Math.floor(Math.min(...weightNumbers) - 1) : 0
  const weightMax = weightNumbers.length > 0 ? Math.ceil(Math.max(...weightNumbers) + 1) : 100

  const bpNumbers = rows
    .flatMap((row) => [row.systolicPre, row.systolicPost, row.diastolicPre, row.diastolicPost])
    .filter((value): value is number => value != null)
  const bpMin = bpNumbers.length > 0 ? Math.max(30, Math.floor((Math.min(...bpNumbers) - 10) / 10) * 10) : 50
  const bpMax = bpNumbers.length > 0 ? Math.ceil((Math.max(...bpNumbers) + 10) / 10) * 10 : 180

  const hasBpData = bpNumbers.length > 0

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Jenis graf sesi dialisis">
          {MODES.map((item) => {
            const Icon = item.icon
            const active = item.key === mode
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(item.key)}
                className={cn(
                  "inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors",
                  active
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border bg-background/60 text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {RANGES.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setRange(item.key)}
              className={cn(
                "min-h-9 rounded-lg border px-3 text-xs font-semibold transition-colors",
                item.key === range
                  ? "border-cyan-300/45 bg-cyan-400/15 text-cyan-200"
                  : "border-border/80 bg-background/50 text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border/80 p-6 text-sm leading-6 text-muted-foreground">
          Tiada sesi dalam julat tarikh ini. Cuba pilih julat yang lebih panjang.
        </p>
      ) : mode === "berat" ? (
        <div className="h-72 w-full min-w-0 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 10, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="oklch(0.46 0.03 230)" strokeOpacity={0.5} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "oklch(0.82 0.02 200)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[weightMin, weightMax]}
                tick={{ fill: "oklch(0.82 0.02 200)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                unit=" kg"
                width={62}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                formatter={(value, name) => [
                  value == null || value === "" ? "Tiada data" : `${value} kg`,
                  name === "tiba"
                    ? "Berat sebelum"
                    : name === "selepas"
                      ? "Berat selepas"
                      : "Berat kering",
                ]}
              />
              <Legend />
              <Line
                type="monotone"
                name="Berat sebelum"
                dataKey="tiba"
                stroke="#2dd4bf"
                strokeWidth={2.4}
                dot={{ r: 3 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                name="Berat selepas"
                dataKey="selepas"
                stroke="#fbbf24"
                strokeWidth={2.4}
                dot={{ r: 3 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                name="Berat kering"
                dataKey="kering"
                stroke="#94a3b8"
                strokeDasharray="5 4"
                strokeWidth={1.8}
                dot={{ r: 2 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : mode === "uf" ? (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <SummaryStat
              label="Purata penambahan cecair (IDWG)"
              value={ufStats.avgIdwg == null ? "—" : `${formatNumber(ufStats.avgIdwg, 2)} kg`}
            />
            <SummaryStat
              label="Purata UF sebenar"
              value={ufStats.avgUf == null ? "—" : `${formatNumber(ufStats.avgUf, 2)} L`}
            />
            <SummaryStat
              label="Capai berat kering"
              value={
                ufStats.completedCount === 0
                  ? "—"
                  : `${ufStats.hitDryCount} / ${ufStats.completedCount} sesi`
              }
            />
          </div>
          <div className="h-72 w-full min-w-0 sm:h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 10, left: 0, bottom: 8 }}>
                <CartesianGrid stroke="oklch(0.46 0.03 230)" strokeOpacity={0.5} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "oklch(0.82 0.02 200)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fill: "oklch(0.82 0.02 200)", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  unit=" L"
                  width={54}
                />
                <ReferenceLine y={0} stroke="oklch(0.6 0.02 220)" />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                  formatter={(value, name, props) => {
                    if (value == null || value === "") return ["Tiada data", String(name)]
                    if (name === "ufActualL") {
                      const source = (props?.payload as { ufSource?: string | null } | undefined)?.ufSource
                      return [
                        `${value} L${source ? ` (${source})` : ""}`,
                        "UF sebenar",
                      ]
                    }
                    return [
                      `${value} L`,
                      name === "idwgL" ? "Penambahan cecair (IDWG)" : "UF sasaran",
                    ]
                  }}
                />
                <Legend />
                <Bar
                  dataKey="idwgL"
                  name="Penambahan cecair (IDWG)"
                  fill="#38bdf8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="ufTargetL"
                  name="UF sasaran"
                  fill="#fb923c"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="ufActualL"
                  name="UF sebenar"
                  fill="#2dd4bf"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : !hasBpData ? (
        <p className="rounded-2xl border border-dashed border-border/80 p-6 text-sm leading-6 text-muted-foreground">
          Tiada bacaan tekanan darah direkodkan dalam julat tarikh ini.
        </p>
      ) : (
        <div className="h-72 w-full min-w-0 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 10, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="oklch(0.46 0.03 230)" strokeOpacity={0.5} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "oklch(0.82 0.02 200)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[bpMin, bpMax]}
                tick={{ fill: "oklch(0.82 0.02 200)", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                labelStyle={TOOLTIP_LABEL_STYLE}
                formatter={(value, name) => [
                  value == null || value === "" ? "Tiada data" : `${value} mmHg`,
                  name === "systolicPre"
                    ? "Sistolik sebelum"
                    : name === "systolicPost"
                      ? "Sistolik selepas"
                      : name === "diastolicPre"
                        ? "Diastolik sebelum"
                        : "Diastolik selepas",
                ]}
              />
              <Legend />
              <Line
                type="monotone"
                name="Sistolik sebelum"
                dataKey="systolicPre"
                stroke="#f87171"
                strokeWidth={2.2}
                dot={{ r: 3 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                name="Sistolik selepas"
                dataKey="systolicPost"
                stroke="#fbbf24"
                strokeWidth={2.2}
                dot={{ r: 3 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                name="Diastolik sebelum"
                dataKey="diastolicPre"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={{ r: 2.5 }}
                connectNulls={false}
              />
              <Line
                type="monotone"
                name="Diastolik selepas"
                dataKey="diastolicPost"
                stroke="#2dd4bf"
                strokeWidth={2}
                dot={{ r: 2.5 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      <p className="text-xs leading-5 text-muted-foreground">
        {mode === "berat"
          ? "Setiap titik mewakili satu sesi yang disimpan. Garis putus-putus ialah berat kering mengikut sesi tersebut."
          : mode === "uf"
            ? "UF sebenar menggunakan bacaan mesin (L) jika diisi, atau susut berat (sebelum − selepas) jika tiada bacaan mesin."
            : "Perbandingan tekanan darah sistolik dan diastolik (mmHg) sebelum serta selepas dialisis."}
      </p>
    </div>
  )
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/75 bg-background/55 px-3.5 py-2.5">
      <p className="text-[0.68rem] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-semibold text-foreground tabular-nums">{value}</p>
    </div>
  )
}
