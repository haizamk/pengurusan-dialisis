"use client"

import {
  AlertCircle,
  CalendarDays,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Utensils,
} from "lucide-react"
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
import { formatDisplayUnit } from "@/lib/lab-parse"
import { cn } from "@/lib/utils"

export type AnalysisDisplayStatus =
  | "tinggi"
  | "rendah"
  | "dalam_julat"
  | "tidak_dapat_dipastikan"

export type AnalysisDisplayItem = {
  id: string
  key: string
  label: string
  category: string
  value: number
  unit: string
  date: string
  refText: string | null
  status: AnalysisDisplayStatus
  interpretation: string
  foodTips: string[]
  followUp: string
  previousSummary?: string | null
  isAi: boolean
}

type AiAnalysisDetailDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: AnalysisDisplayItem | null
}

function formatNumeric(value: number): string {
  return value.toLocaleString("ms-MY", { maximumFractionDigits: 3 })
}

export function AiAnalysisDetailDialog({
  open,
  onOpenChange,
  item,
}: AiAnalysisDetailDialogProps) {
  if (!item) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg" />
      </Dialog>
    )
  }

  const unitDisplay = formatDisplayUnit(item.unit)
  const valueColor =
    item.status === "tinggi"
      ? "text-rose-300"
      : item.status === "rendah"
        ? "text-amber-300"
        : item.status === "dalam_julat"
          ? "text-emerald-200"
          : "text-foreground"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-0.5 text-[0.68rem] font-semibold tracking-wide text-cyan-200 uppercase">
              {item.category}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.68rem] font-semibold",
                item.isAi
                  ? "border-teal-300/35 bg-teal-400/15 text-teal-100"
                  : "border-border/80 bg-background/60 text-muted-foreground",
              )}
            >
              {item.isAi ? <Sparkles className="size-3" /> : null}
              {item.isAi ? "Analisis AI" : "Rekod Makmal"}
            </span>
            {item.date ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <CalendarDays className="size-3.5" />
                {formatDate(item.date)}
              </span>
            ) : null}
          </div>
          <DialogTitle className="mt-1 font-heading text-xl leading-snug">
            {item.label}
          </DialogTitle>
          <DialogDescription>
            Analisa terperinci dan tip pemakanan mesra dialisis berdasarkan bacaan anda.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background/55 px-4 py-3.5">
            <div>
              <p className="text-[0.68rem] font-semibold tracking-wider text-muted-foreground uppercase">
                Keputusan semasa
              </p>
              <p className={cn("mt-1 font-mono text-2xl font-bold tabular-nums", valueColor)}>
                {formatNumeric(item.value)}
                {unitDisplay ? (
                  <span className="ml-1.5 font-sans text-sm font-medium text-muted-foreground">
                    {unitDisplay}
                  </span>
                ) : null}
              </p>
              {item.refText ? (
                <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
                  Julat rujukan: {item.refText.replace(/^\((.+)\)$/, "$1").trim()}
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  Julat rujukan makmal tidak tercetak
                </p>
              )}
            </div>
            <AnalysisStatusBadge status={item.status} />
          </div>

          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Analisa Terperinci
            </h3>
            <p className="text-sm leading-6 text-foreground/95">{item.interpretation}</p>
            {item.previousSummary ? (
              <p className="text-xs leading-5 text-cyan-200/90">{item.previousSummary}</p>
            ) : null}
          </section>

          <section className="space-y-2 rounded-2xl border border-emerald-300/30 bg-emerald-500/[0.08] p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-200">
                <Utensils className="size-3.5" />
              </span>
              <h3 className="text-xs font-bold tracking-wider text-emerald-200 uppercase">
                Tip Pemakanan Mesra Dialisis
              </h3>
            </div>
            <ul className="space-y-2 pl-4 text-xs leading-5 text-foreground/90 list-disc">
              {item.foodTips.map((tip, index) => (
                <li key={index}>{tip}</li>
              ))}
            </ul>
          </section>

          {item.followUp ? (
            <section className="flex gap-2.5 rounded-2xl border border-primary/25 bg-primary/10 px-3.5 py-3 text-xs leading-5">
              <MessageSquareText className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <p className="font-semibold text-foreground">
                  Perbincangan dengan pasukan dialisis
                </p>
                <p className="mt-0.5 text-foreground/85">{item.followUp}</p>
              </div>
            </section>
          ) : null}

          <div className="flex items-start gap-2 text-[0.7rem] leading-4 text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
            <p>
              Panduan pendidikan sahaja — bukan diagnosis atau arahan mengubah ubat, pengikat fosfat, atau preskripsi dialisis. Sahkan dengan pakar diet buah pinggang atau doktor anda.
            </p>
          </div>
        </div>

        <DialogFooter className="mt-1 flex-row items-center justify-end">
          <Button type="button" className="h-10 rounded-xl px-5" onClick={() => onOpenChange(false)}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function AnalysisStatusBadge({ status }: { status: AnalysisDisplayStatus }) {
  if (status === "tinggi") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/35 bg-rose-500/15 px-2.5 py-0.5 text-[0.7rem] font-semibold text-rose-200">
        <AlertCircle className="size-3" />
        Tinggi
      </span>
    )
  }
  if (status === "rendah") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-500/15 px-2.5 py-0.5 text-[0.7rem] font-semibold text-amber-200">
        <AlertCircle className="size-3" />
        Rendah
      </span>
    )
  }
  if (status === "dalam_julat") {
    return (
      <span className="inline-flex rounded-full border border-emerald-300/30 bg-emerald-500/15 px-2.5 py-0.5 text-[0.7rem] font-semibold text-emerald-200">
        Dalam julat
      </span>
    )
  }
  return (
    <span className="inline-flex rounded-full border border-border/80 bg-background/60 px-2.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
      Pantau
    </span>
  )
}
