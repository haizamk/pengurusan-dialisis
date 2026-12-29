"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  Eye,
  History,
  RefreshCw,
  Search,
  Sparkles,
  Utensils,
} from "lucide-react"
import {
  AiAnalysisDetailDialog,
  AnalysisStatusBadge,
  type AnalysisDisplayItem,
  type AnalysisDisplayStatus,
} from "@/components/ai-analysis-detail-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatDate } from "@/lib/format"
import { parameterSeries, type ConfirmedResult } from "@/lib/lab-analysis"
import type { StoredAnalysis } from "@/lib/lab-archive"
import {
  cleanParameterDisplayName,
  dietTipsForParameter,
  lookupLabParameterInfo,
} from "@/lib/lab-glossary"
import {
  evaluateReferenceStatus,
  formatDisplayUnit,
  normaliseLabUnit,
} from "@/lib/lab-parse"
import { cn } from "@/lib/utils"

type ViewMode = "all" | "attention" | "core"

const CORE_KEYS = new Set([
  "hemoglobin",
  "potassium",
  "phosphate",
  "calcium",
  "sodium",
  "albumin",
  "urea",
  "ureaPre",
  "ureaPost",
  "urr",
  "creatinine",
  "ferritin",
  "tsat",
  "pth",
  "bicarbonate",
])

type SavedAiParameter = {
  key?: string
  label?: string
  value?: number
  unit?: string
  date?: string
  status?: string
  interpretation?: string
  foodTips?: string[]
  followUp?: string
}

type AiAnalysisSectionProps = {
  confirmed: ConfirmedResult[]
  analyses: StoredAnalysis[]
  urgent: string[]
  analysing: boolean
  analysisStage: "session" | "sending" | "analysing" | "saving" | null
  onGenerateAi: () => void
}

function mapRefStatus(refStatus: ReturnType<typeof evaluateReferenceStatus>): AnalysisDisplayStatus {
  if (refStatus === "tinggi") return "tinggi"
  if (refStatus === "rendah") return "rendah"
  if (refStatus === "normal") return "dalam_julat"
  return "tidak_dapat_dipastikan"
}

function normalizeAiStatus(raw: string | undefined): AnalysisDisplayStatus {
  if (raw === "tinggi" || raw === "rendah" || raw === "dalam_julat") return raw
  return "tidak_dapat_dipastikan"
}

function formatNumeric(value: number): string {
  return value.toLocaleString("ms-MY", { maximumFractionDigits: 3 })
}

export function AiAnalysisSection({
  confirmed,
  analyses,
  urgent,
  analysing,
  analysisStage,
  onGenerateAi,
}: AiAnalysisSectionProps) {
  const [view, setView] = useState<ViewMode>("all")
  const [query, setQuery] = useState("")
  const [selectedItem, setSelectedItem] = useState<AnalysisDisplayItem | null>(null)

  const aiAnalyses = useMemo(
    () =>
      analyses.filter(
        (item) => item.version.startsWith("openrouter-") || item.version.startsWith("gemini-"),
      ),
    [analyses],
  )
  const latestAi = aiAnalyses[0] ?? null

  const items = useMemo<AnalysisDisplayItem[]>(() => {
    const series = parameterSeries(confirmed)
    const seriesByKeyUnit = new Map<string, (typeof series)[number]>()
    const seriesByCleanName = new Map<string, (typeof series)[number]>()
    for (const entry of series) {
      seriesByKeyUnit.set(`${entry.key.toLowerCase()}|${normaliseLabUnit(entry.unit)}`, entry)
      seriesByCleanName.set(cleanParameterDisplayName(entry.label).toLowerCase(), entry)
    }

    const result: AnalysisDisplayItem[] = []
    const covered = new Set<string>()

    if (latestAi) {
      const body = latestAi.body as { parameters?: SavedAiParameter[] }
      const rawParams = Array.isArray(body?.parameters) ? body.parameters : []

      rawParams.forEach((param, idx) => {
        if (typeof param.value !== "number" || !Number.isFinite(param.value)) return
        const key = (param.key ?? "").trim()
        const label = cleanParameterDisplayName(param.label || key || "Ujian Makmal")
        const unit = (param.unit ?? "").trim()
        const unitNorm = normaliseLabUnit(unit)
        const date = (param.date ?? "").trim()
        const status = normalizeAiStatus(param.status)

        const matchedSeries =
          seriesByKeyUnit.get(`${key.toLowerCase()}|${unitNorm}`) ??
          seriesByCleanName.get(label.toLowerCase()) ??
          null
        const info = lookupLabParameterInfo(label, key || null)
        const aiTips = Array.isArray(param.foodTips)
          ? param.foodTips.map((tip) => String(tip).trim()).filter(Boolean)
          : []
        const foodTips = aiTips.length > 0 ? aiTips : dietTipsForParameter(label, key || null, status)
        const previousSummary = matchedSeries?.previous
          ? `Bacaan sebelumnya: ${formatNumeric(matchedSeries.previous.value)} ${formatDisplayUnit(matchedSeries.unit)} pada ${formatDate(matchedSeries.previous.takenOn)}.`
          : null

        covered.add(`${key.toLowerCase()}|${unitNorm}`)
        covered.add(label.toLowerCase())

        result.push({
          id: `ai:${latestAi.id}:${idx}:${key}`,
          key,
          label,
          category: info.category,
          value: param.value,
          unit,
          date,
          refText: matchedSeries?.latest.refText ?? null,
          status,
          interpretation:
            param.interpretation?.trim() || `${info.summary} ${info.dialysisRelevance}`,
          foodTips,
          followUp: param.followUp?.trim() || info.discussionTip,
          previousSummary,
          isAi: true,
        })
      })
    }

    // Append confirmed parameters not covered yet (or all parameters if AI hasn't been generated yet)
    for (const entry of series) {
      const cleanLabel = cleanParameterDisplayName(entry.label)
      const keyUnitKey = `${entry.key.toLowerCase()}|${normaliseLabUnit(entry.unit)}`
      if (covered.has(keyUnitKey) || covered.has(cleanLabel.toLowerCase())) continue

      const info = lookupLabParameterInfo(cleanLabel, entry.key)
      const refStatus = evaluateReferenceStatus(entry.latest.value, entry.latest.refText, null)
      const status = mapRefStatus(refStatus)
      const previousSummary = entry.previous
        ? `Bacaan sebelumnya: ${formatNumeric(entry.previous.value)} ${formatDisplayUnit(entry.unit)} pada ${formatDate(entry.previous.takenOn)}.`
        : "Hanya satu bacaan setakat ini — trend memerlukan bacaan tambahan."

      result.push({
        id: `rec:${entry.key}:${entry.unit}:${entry.latest.takenOn}`,
        key: entry.key,
        label: info.id === "custom" ? cleanLabel : info.title,
        category: info.category,
        value: entry.latest.value,
        unit: entry.unit,
        date: entry.latest.takenOn,
        refText: entry.latest.refText,
        status,
        interpretation: `${info.summary} ${info.dialysisRelevance}`,
        foodTips: dietTipsForParameter(cleanLabel, entry.key, status),
        followUp: info.discussionTip,
        previousSummary,
        isAi: false,
      })
    }

    const statusRank = (status: AnalysisDisplayStatus) =>
      status === "tinggi" || status === "rendah" ? 0 : status === "tidak_dapat_dipastikan" ? 2 : 1

    return result.sort((a, b) => {
      const rankDiff = statusRank(a.status) - statusRank(b.status)
      if (rankDiff !== 0) return rankDiff
      const aCore = CORE_KEYS.has(a.key) ? 0 : 1
      const bCore = CORE_KEYS.has(b.key) ? 0 : 1
      if (aCore !== bCore) return aCore - bCore
      return a.label.localeCompare(b.label)
    })
  }, [confirmed, latestAi])

  const abnormalCount = useMemo(
    () => items.filter((item) => item.status === "tinggi" || item.status === "rendah").length,
    [items],
  )
  const normalCount = useMemo(
    () => items.filter((item) => item.status === "dalam_julat").length,
    [items],
  )
  const coreCount = useMemo(() => items.filter((item) => CORE_KEYS.has(item.key)).length, [items])

  const combinedSafety = useMemo(() => {
    const merged = [...urgent, ...(latestAi?.safety ?? [])]
    return [...new Set(merged.map((line) => line.trim()).filter(Boolean))]
  }, [urgent, latestAi])

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((item) => {
      if (view === "attention" && item.status !== "tinggi" && item.status !== "rendah") return false
      if (view === "core" && !CORE_KEYS.has(item.key)) return false
      if (!q) return true
      return (
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.interpretation.toLowerCase().includes(q) ||
        item.foodTips.some((tip) => tip.toLowerCase().includes(q))
      )
    })
  }, [items, view, query])

  return (
    <div className="space-y-5">
      {/* Top Executive AI Analysis Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-cyan-400/25 bg-[linear-gradient(120deg,#06243a_0%,#083a4d_55%,#0a5b66_100%)] p-5 shadow-[0_20px_50px_rgba(0,10,25,0.22)] sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-52 rounded-full bg-teal-300/10 blur-3xl"
        />
        <div className="relative space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200/30 bg-teal-300/15 px-3 py-1 text-[0.7rem] font-extrabold tracking-[0.16em] text-teal-100 uppercase">
                  <Sparkles className="size-3.5" />
                  Analisis AI Kesihatan
                </span>
                {latestAi ? (
                  <span className="text-xs font-medium text-sky-100/80">
                    Disimpan {formatDate(latestAi.createdAt.slice(0, 10))} ·{" "}
                    {latestAi.createdAt.slice(11, 16)}
                  </span>
                ) : null}
              </div>
              <h2 className="font-heading text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {latestAi
                  ? "Ringkasan Pintar Keputusan Darah"
                  : "Analisis AI & Tip Pemakanan"}
              </h2>
            </div>

            <Button
              type="button"
              disabled={confirmed.length === 0 || analysing}
              onClick={onGenerateAi}
              className="h-11 shrink-0 rounded-xl border border-teal-200/35 bg-teal-300 px-5 font-semibold text-slate-950 shadow-lg shadow-teal-950/20 hover:bg-teal-200 disabled:opacity-60"
            >
              {analysing ? (
                <>
                  <RefreshCw className="mr-2 size-4 animate-spin" />
                  Menjana analisis...
                </>
              ) : latestAi ? (
                <>
                  <RefreshCw className="mr-2 size-4" />
                  Jana semula AI
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 size-4" />
                  Jana Analisis AI
                </>
              )}
            </Button>
          </div>

          {analysing && analysisStage ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-teal-200/30 bg-slate-950/35 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-white">Analisis AI sedang dijana...</p>
                <span className="animate-pulse text-xs font-semibold text-teal-200">Diproses</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-teal-300 transition-all duration-500"
                  style={{
                    width:
                      analysisStage === "session"
                        ? "20%"
                        : analysisStage === "sending"
                          ? "40%"
                          : analysisStage === "analysing"
                            ? "74%"
                            : "92%",
                  }}
                />
              </div>
              <ol className="mt-3 grid gap-1.5 text-xs sm:grid-cols-2">
                {[
                  ["session", "Sahkan sesi pesakit"],
                  ["sending", "Hantar bacaan yang disahkan"],
                  ["analysing", "AI menganalisis setiap parameter & diet"],
                  ["saving", "Simpan laporan analisis AI"],
                ].map(([stage, label], index) => {
                  const stages = ["session", "sending", "analysing", "saving"]
                  const current = stages.indexOf(analysisStage)
                  return (
                    <li key={stage} className="flex items-center gap-2">
                      <span
                        className={
                          index < current
                            ? "text-teal-300"
                            : stage === analysisStage
                              ? "animate-pulse text-teal-200"
                              : "text-sky-100/50"
                        }
                      >
                        {index < current ? "✓" : stage === analysisStage ? "●" : "○"}
                      </span>
                      <span
                        className={
                          stage === analysisStage
                            ? "font-semibold text-white"
                            : "text-sky-100/75"
                        }
                      >
                        {label}
                      </span>
                    </li>
                  )
                })}
              </ol>
            </div>
          ) : null}

          <p className="max-w-3xl text-sm leading-6 text-sky-50/90 sm:text-[0.95rem]">
            {latestAi
              ? latestAi.summary
              : confirmed.length > 0
                ? `Terdapat ${items.length} parameter darah sedia dianalisis (${abnormalCount} di luar julat rujukan). Tekan "Jana Analisis AI" untuk ringkasan pintar tersuai, atau semak panduan serta tip pemakanan segera di bawah.`
                : "Belum ada keputusan darah disahkan. Muat naik laporan makmal di halaman Rekod darah untuk memulakan analisis AI dan tip pemakanan."}
          </p>

          {items.length > 0 ? (
            <div className="grid grid-cols-3 gap-2.5 sm:max-w-xl sm:gap-3">
              <KpiTile label="Dianalisis" value={String(items.length)} tone="neutral" />
              <KpiTile
                label="Perlu perhatian"
                value={String(abnormalCount)}
                tone={abnormalCount > 0 ? "alert" : "neutral"}
              />
              <KpiTile label="Dalam julat" value={String(normalCount)} tone="good" />
            </div>
          ) : confirmed.length === 0 ? (
            <Link
              href="/darah"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-10 rounded-xl border-cyan-100/25 bg-white/10 text-white hover:bg-white/20 hover:text-white",
              )}
            >
              Pergi ke Rekod darah
            </Link>
          ) : null}
        </div>
      </section>

      {/* Deduplicated Urgent Safety Alerts */}
      {combinedSafety.length > 0 ? (
        <section className="rounded-2xl border border-rose-300/35 bg-rose-500/12 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-rose-200">
            <AlertTriangle className="size-4 shrink-0" />
            Amaran Keselamatan & Perkara Untuk Disemak
          </div>
          <ul className="mt-2.5 space-y-1.5 text-sm leading-6 text-rose-50/95">
            {combinedSafety.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Parameter Analysis & Food Tips Grid */}
      {items.length > 0 ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div>
              <h3 className="font-heading text-xl tracking-tight sm:text-2xl">
                Analisa Setiap Parameter & Tip Pemakanan
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                Bacaan di luar julat dipaparkan dahulu. Tekan ikon mata (👁) untuk analisa dan tip pemakanan penuh.
              </p>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari parameter..."
                aria-label="Cari parameter analisis"
                className="h-9 rounded-xl pl-9 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {([
              { key: "all", label: `Semua (${items.length})` },
              { key: "attention", label: `Perlu Perhatian (${abnormalCount})` },
              { key: "core", label: `Utama Dialisis (${coreCount})` },
            ] as const).map((tab) => {
              const active = view === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setView(tab.key)}
                  className={cn(
                    "min-h-9 rounded-xl border px-3 text-xs font-semibold transition-colors",
                    active
                      ? "border-primary/60 bg-primary/15 text-primary"
                      : "border-border/80 bg-card/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {visibleItems.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border/80 bg-card/50 p-6 text-center text-sm text-muted-foreground">
              Tiada parameter sepadan dengan tapisan semasa.
            </p>
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {visibleItems.map((item) => {
                const unitDisplay = formatDisplayUnit(item.unit)
                const primaryTip = item.foodTips[0] ?? ""
                const hasMoreDetails =
                  item.foodTips.length > 1 ||
                  primaryTip.length > 90 ||
                  item.interpretation.length > 110
                const valueColor =
                  item.status === "tinggi"
                    ? "text-rose-300"
                    : item.status === "rendah"
                      ? "text-amber-300"
                      : item.status === "dalam_julat"
                        ? "text-emerald-200"
                        : "text-foreground"

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-border/80 bg-card/90 p-4 shadow-sm transition hover:border-primary/35 sm:p-5"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[0.66rem] font-semibold tracking-wider text-muted-foreground uppercase">
                            {item.category}
                          </p>
                          <h4 className="mt-0.5 truncate text-base font-semibold text-foreground">
                            {item.label}
                          </h4>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <span
                              className={cn(
                                "font-mono text-base font-bold tabular-nums",
                                valueColor,
                              )}
                            >
                              {formatNumeric(item.value)}
                              {unitDisplay ? (
                                <span className="ml-1 font-sans text-xs font-medium text-muted-foreground">
                                  {unitDisplay}
                                </span>
                              ) : null}
                            </span>
                            <AnalysisStatusBadge status={item.status} />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          aria-label={`Lihat analisa & tip pemakanan penuh untuk ${item.label}`}
                          title="Paparan lanjut"
                          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-background/55 text-muted-foreground transition hover:border-cyan-300/45 hover:bg-cyan-400/15 hover:text-cyan-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <Eye className="size-4" />
                        </button>
                      </div>

                      <p className="line-clamp-2 text-xs leading-5 text-muted-foreground sm:text-[0.82rem]">
                        {item.interpretation}
                      </p>
                    </div>

                    {/* Built-in Dietary Tip Preview */}
                    <div className="rounded-xl border border-emerald-300/25 bg-emerald-500/[0.07] px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[0.68rem] font-bold tracking-wide text-emerald-200 uppercase">
                          <Utensils className="size-3" />
                          Tip Pemakanan
                        </span>
                        {hasMoreDetails ? (
                          <button
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className="inline-flex items-center gap-1 text-[0.7rem] font-semibold text-cyan-200 transition hover:text-cyan-100"
                          >
                            <Eye className="size-3" />
                            Lihat lanjut ({item.foodTips.length} tip)
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-foreground/90">
                        {primaryTip}
                      </p>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* Earlier AI Analysis History */}
      {aiAnalyses.length > 1 ? (
        <details className="rounded-2xl border border-border/75 bg-card/70 p-4">
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
            <History className="size-4 text-primary" />
            Sejarah Analisis AI Terdahulu ({aiAnalyses.length - 1})
          </summary>
          <div className="mt-3 space-y-3 border-t border-border/60 pt-3">
            {aiAnalyses.slice(1).map((history) => (
              <div
                key={history.id}
                className="rounded-xl border border-border/60 bg-background/45 p-3 text-xs leading-5"
              >
                <p className="font-semibold text-foreground">
                  {formatDate(history.createdAt.slice(0, 10))} · {history.createdAt.slice(11, 16)}
                </p>
                <p className="mt-1 text-muted-foreground">{history.summary}</p>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <p className="text-xs leading-5 text-muted-foreground">
        Analisis AI dan tip pemakanan ini ialah sokongan pendidikan berdasarkan rekod yang disahkan. Ia bukan diagnosis, bukan preskripsi, dan bukan pengganti nasihat pakar diet buah pinggang atau nefrologi.
      </p>

      <AiAnalysisDetailDialog
        open={selectedItem != null}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null)
        }}
        item={selectedItem}
      />
    </div>
  )
}

function KpiTile({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: "neutral" | "alert" | "good"
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border px-3 py-2.5",
        tone === "alert"
          ? "border-rose-300/35 bg-rose-500/15"
          : tone === "good"
            ? "border-emerald-300/30 bg-emerald-500/15"
            : "border-white/15 bg-slate-950/30",
      )}
    >
      <p className="text-[0.65rem] font-medium text-sky-100/75 uppercase tracking-wide">
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 font-mono text-xl font-bold tabular-nums",
          tone === "alert"
            ? "text-rose-200"
            : tone === "good"
              ? "text-emerald-200"
              : "text-white",
        )}
      >
        {value}
      </p>
    </div>
  )
}
