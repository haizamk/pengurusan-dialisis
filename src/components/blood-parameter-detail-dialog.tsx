"use client"

import { AlertCircle, BookOpen, CalendarDays, MessageSquareText, Pencil, ShieldCheck, Stethoscope } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatDate } from "@/lib/format"
import { cleanParameterDisplayName, lookupLabParameterInfo } from "@/lib/lab-glossary"
import {
  evaluateReferenceStatus,
  formatDisplayUnit,
  qualitativeSnippetValue,
  type ReferenceStatus,
} from "@/lib/lab-parse"
import type { UnifiedBloodRow } from "@/components/blood-results-table"
import { cn } from "@/lib/utils"

type BloodParameterDetailDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  row: UnifiedBloodRow | null
  historyCells?: Array<{ date: string; row: UnifiedBloodRow | null }>
  onEdit?: (row: UnifiedBloodRow) => void
}

function cleanRef(refText: string | null | undefined): string {
  const trimmed = (refText ?? "").trim()
  if (!trimmed) return ""
  return trimmed.replace(/^\((.+)\)$/, "$1").trim()
}

function formatNumeric(value: number): string {
  return value.toLocaleString("ms-MY", { maximumFractionDigits: 3 })
}

export function BloodParameterDetailDialog({
  open,
  onOpenChange,
  row,
  historyCells,
  onEdit,
}: BloodParameterDetailDialogProps) {
  if (!row) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg" />
      </Dialog>
    )
  }

  const info = lookupLabParameterInfo(row.originalName, row.standardKey)
  const refStatus: ReferenceStatus = evaluateReferenceStatus(row.value, row.refText, row.abnormalFlag)
  const qualitative = row.value == null ? qualitativeSnippetValue(row.snippet) : null
  const unitDisplay = formatDisplayUnit(row.unit)
  const refClean = cleanRef(row.refText)
  const displayName = cleanParameterDisplayName(row.originalName)
  const titleText = info.id === "custom" ? displayName : info.title

  const isQualitativeNegative =
    qualitative != null && /\b(non[- ]?reactive|negative|not detected|normal)\b/i.test(qualitative)
  const isQualitativePositive =
    qualitative != null && !isQualitativeNegative && /\b(reactive|positive|detected)\b/i.test(qualitative)

  const valueColor =
    refStatus === "tinggi" || isQualitativePositive
      ? "text-rose-300"
      : refStatus === "rendah"
        ? "text-amber-300"
        : refStatus === "normal" || isQualitativeNegative
          ? "text-emerald-200"
          : "text-foreground"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-0.5 text-[0.68rem] font-semibold tracking-wide text-cyan-200 uppercase">
              {info.category}
            </span>
            {row.takenOn ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <CalendarDays className="size-3.5" />
                {formatDate(row.takenOn)}
              </span>
            ) : null}
          </div>
          <DialogTitle className="mt-1 font-heading text-xl leading-snug">{titleText}</DialogTitle>
          <DialogDescription>{info.subtitle}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          {/* Current Result Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/55 px-4 py-3.5">
            <div>
              <p className="text-[0.68rem] font-semibold tracking-wider text-muted-foreground uppercase">
                Keputusan semasa anda
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                {row.value != null ? (
                  <p className={cn("font-mono text-2xl font-bold tabular-nums", valueColor)}>
                    {formatNumeric(row.value)}
                    {unitDisplay ? (
                      <span className="ml-1.5 font-sans text-sm font-medium text-muted-foreground">
                        {unitDisplay}
                      </span>
                    ) : null}
                  </p>
                ) : qualitative ? (
                  <p className={cn("text-xl font-bold", valueColor)}>{qualitative}</p>
                ) : (
                  <p className="text-xl font-semibold text-muted-foreground">Tiada data</p>
                )}
              </div>
              {refClean ? (
                <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
                  Julat rujukan: {refClean}
                </p>
              ) : null}
            </div>
            <DetailStatusBadge
              refStatus={refStatus}
              isQualitativeNegative={isQualitativeNegative}
              isQualitativePositive={isQualitativePositive}
              hasValue={row.value != null || Boolean(qualitative)}
            />
          </div>

          {/* 3-Date Comparison Strip */}
          {historyCells && historyCells.length > 1 ? (
            <div className="space-y-1.5">
              <p className="text-[0.68rem] font-semibold tracking-wider text-muted-foreground uppercase">
                Perbandingan {historyCells.length} tarikh terkini
              </p>
              <div className="grid grid-cols-3 gap-2">
                {historyCells.map((entry) => {
                  const cellRow = entry.row
                  const cellQual =
                    cellRow && cellRow.value == null
                      ? qualitativeSnippetValue(cellRow.snippet)
                      : null
                  const cellStatus = cellRow
                    ? evaluateReferenceStatus(cellRow.value, cellRow.refText, cellRow.abnormalFlag)
                    : "tiada"
                  const cellColor =
                    cellStatus === "tinggi"
                      ? "text-rose-300"
                      : cellStatus === "rendah"
                        ? "text-amber-300"
                        : cellStatus === "normal"
                          ? "text-emerald-200"
                          : "text-foreground"
                  return (
                    <div
                      key={entry.date}
                      className="rounded-xl border border-border/75 bg-background/45 px-2.5 py-2 text-center"
                    >
                      <p className="text-[0.65rem] font-medium text-muted-foreground">
                        {formatDate(entry.date)}
                      </p>
                      <p className={cn("mt-1 min-h-5 font-mono text-xs font-semibold tabular-nums", cellColor)}>
                        {cellRow?.value != null
                          ? formatNumeric(cellRow.value)
                          : cellQual ?? <span className="sr-only">Tiada data</span>}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}

          {/* Meaning & Dialysis Relevance */}
          <div className="space-y-3">
            <InfoBlock icon={BookOpen} title="Maksud parameter">
              {info.summary}
            </InfoBlock>
            <InfoBlock icon={Stethoscope} title="Kenapa penting untuk pesakit dialisis">
              {info.dialysisRelevance}
            </InfoBlock>
          </div>

          {/* High / Low or Qualitative Guide */}
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {info.isQualitative ? "Tafsiran keputusan saringan" : "Tafsiran nilai"}
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {info.isQualitative ? (
                <>
                  <div
                    className={cn(
                      "rounded-2xl border p-3.5 text-xs leading-5",
                      isQualitativeNegative
                        ? "border-emerald-300/45 bg-emerald-500/10 ring-1 ring-emerald-300/25"
                        : "border-border/75 bg-background/40",
                    )}
                  >
                    <p className="font-semibold text-emerald-200">Non Reactive / Negatif</p>
                    <p className="mt-1 text-foreground/85">{info.lowMeaning}</p>
                  </div>
                  <div
                    className={cn(
                      "rounded-2xl border p-3.5 text-xs leading-5",
                      isQualitativePositive
                        ? "border-rose-300/45 bg-rose-500/10 ring-1 ring-rose-300/25"
                        : "border-border/75 bg-background/40",
                    )}
                  >
                    <p className="font-semibold text-rose-200">Reactive / Positif</p>
                    <p className="mt-1 text-foreground/85">{info.highMeaning}</p>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className={cn(
                      "rounded-2xl border p-3.5 text-xs leading-5",
                      refStatus === "tinggi"
                        ? "border-rose-300/45 bg-rose-500/10 ring-1 ring-rose-300/25"
                        : "border-border/75 bg-background/40",
                    )}
                  >
                    <p className="font-semibold text-rose-200">Jika tinggi</p>
                    <p className="mt-1 text-foreground/85">{info.highMeaning}</p>
                  </div>
                  <div
                    className={cn(
                      "rounded-2xl border p-3.5 text-xs leading-5",
                      refStatus === "rendah"
                        ? "border-amber-300/45 bg-amber-500/10 ring-1 ring-amber-300/25"
                        : "border-border/75 bg-background/40",
                    )}
                  >
                    <p className="font-semibold text-amber-200">Jika rendah</p>
                    <p className="mt-1 text-foreground/85">{info.lowMeaning}</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Discussion tip */}
          <div className="flex gap-2.5 rounded-2xl border border-primary/25 bg-primary/10 px-3.5 py-3 text-xs leading-5">
            <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-foreground">Tip perbincangan dengan pasukan dialisis</p>
              <p className="mt-0.5 text-foreground/85">{info.discussionTip}</p>
            </div>
          </div>

          {row.snippet ? (
            <div className="rounded-xl border border-border/70 bg-muted/40 px-3 py-2 text-[0.72rem] leading-5 text-muted-foreground">
              <span className="font-semibold text-foreground/80">Petikan laporan asal: </span>
              {row.snippet}
            </div>
          ) : null}

          <div className="flex items-start gap-2 text-[0.7rem] leading-4 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <p>
              Paparan ini adalah panduan pendidikan sahaja, bukan diagnosis atau arahan menukar ubat/rawatan dialisis.
            </p>
          </div>
        </div>

        <DialogFooter className="mt-1 flex-row items-center justify-end gap-2">
          {onEdit ? (
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl"
              onClick={() => onEdit(row)}
            >
              <Pencil className="mr-1.5 size-3.5" />
              Edit bacaan
            </Button>
          ) : null}
          <Button
            type="button"
            className="h-10 rounded-xl px-5"
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function InfoBlock({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof BookOpen
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-200">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0 text-xs leading-5">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 text-muted-foreground">{children}</p>
      </div>
    </div>
  )
}

function DetailStatusBadge({
  refStatus,
  isQualitativeNegative,
  isQualitativePositive,
  hasValue,
}: {
  refStatus: ReferenceStatus
  isQualitativeNegative: boolean
  isQualitativePositive: boolean
  hasValue: boolean
}) {
  if (refStatus === "tinggi" || isQualitativePositive) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/35 bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-200">
        <AlertCircle className="size-3.5" />
        {isQualitativePositive ? "Reactive" : "Tinggi"}
      </span>
    )
  }
  if (refStatus === "rendah") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
        <AlertCircle className="size-3.5" />
        Rendah
      </span>
    )
  }
  if (refStatus === "normal" || isQualitativeNegative) {
    return (
      <span className="inline-flex rounded-full border border-emerald-300/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
        {isQualitativeNegative ? "Non Reactive" : "Normal"}
      </span>
    )
  }
  if (hasValue) {
    return (
      <span className="inline-flex rounded-full border border-border/80 bg-background/60 px-3 py-1 text-xs font-medium text-muted-foreground">
        Direkod
      </span>
    )
  }
  return (
    <span className="inline-flex rounded-full border border-border/70 bg-background/40 px-3 py-1 text-xs font-medium text-muted-foreground/80">
      Perlu semak
    </span>
  )
}
