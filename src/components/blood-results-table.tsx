"use client"

import { useId, useMemo, useState } from "react"
import { CheckCheck, Eye, Pencil, Plus, RefreshCw, Search } from "lucide-react"
import { BloodParameterDetailDialog } from "@/components/blood-parameter-detail-dialog"
import { ChoiceSelect } from "@/components/choice-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatDate } from "@/lib/format"
import type { LabDocument } from "@/lib/lab-archive"
import {
  evaluateReferenceStatus,
  formatDisplayUnit,
  qualitativeSnippetValue,
  type ReferenceStatus,
} from "@/lib/lab-parse"
import { cn } from "@/lib/utils"

export type UnifiedBloodRow = {
  id: string
  kind: "observation" | "manual_record"
  observationId?: string
  bloodRecordId?: string
  bloodField?:
    | "hemoglobin"
    | "potassium"
    | "phosphate"
    | "calcium"
    | "sodium"
    | "albumin"
    | "ureaPre"
    | "ureaPost"
    | "creatinine"
  documentId: string | null
  takenOn: string
  originalName: string
  standardKey: string | null
  value: number | null
  unit: string | null
  refText: string | null
  abnormalFlag: string | null
  uncertain: boolean
  status: "perlu_semakan" | "disahkan"
  snippet: string
}

type ViewFilter = "all" | "core" | "abnormal"

type BloodResultsTableProps = {
  rows: UnifiedBloodRow[]
  documents: LabDocument[]
  reading?: boolean
  onEdit: (row: UnifiedBloodRow) => void
  onAdd: () => void
  onConfirmAll?: (documentId?: string) => void
  onRereadDocument?: (document: LabDocument) => void
}

function cleanRefText(refText: string | null | undefined): string {
  const trimmed = (refText ?? "").trim()
  if (!trimmed) return ""
  return trimmed.replace(/^\((.+)\)$/, "$1").trim()
}

function formatNumericValue(value: number): string {
  return value.toLocaleString("ms-MY", {
    maximumFractionDigits: 3,
  })
}

export function BloodResultsTable({
  rows,
  documents,
  reading = false,
  onEdit,
  onAdd,
  onConfirmAll,
  onRereadDocument,
}: BloodResultsTableProps) {
  const captionId = useId()
  const [dateFilter, setDateFilter] = useState("all")
  const [view, setView] = useState<ViewFilter>("all")
  const [query, setQuery] = useState("")
  const [detailRow, setDetailRow] = useState<UnifiedBloodRow | null>(null)

  const docMap = useMemo(() => {
    const map = new Map<string, LabDocument>()
    for (const doc of documents) map.set(doc.id, doc)
    return map
  }, [documents])

  const dateOptions = useMemo(() => {
    const groups = new Map<string, { value: string; label: string; sortKey: string }>()
    for (const row of rows) {
      if (row.documentId) {
        const doc = docMap.get(row.documentId)
        const key = `doc:${row.documentId}`
        if (!groups.has(key)) {
          const dateLabel = row.takenOn ? formatDate(row.takenOn) : doc?.uploadedAt ? formatDate(doc.uploadedAt.slice(0, 10)) : "Tanpa tarikh"
          const label = doc ? `${dateLabel} · ${doc.fileName}` : dateLabel
          groups.set(key, {
            value: key,
            label,
            sortKey: row.takenOn || doc?.uploadedAt.slice(0, 10) || "",
          })
        }
      } else if (row.takenOn) {
        const key = `date:${row.takenOn}`
        if (!groups.has(key)) {
          groups.set(key, {
            value: key,
            label: `${formatDate(row.takenOn)} · Rekod manual`,
            sortKey: row.takenOn,
          })
        }
      }
    }
    return [...groups.values()].sort((a, b) => b.sortKey.localeCompare(a.sortKey))
  }, [rows, docMap])

  const activeFilterValue = dateOptions.some((opt) => opt.value === dateFilter) ? dateFilter : "all"

  const enriched = useMemo(() => {
    return rows.map((row) => {
      const refStatus: ReferenceStatus = evaluateReferenceStatus(row.value, row.refText, row.abnormalFlag)
      const qualitative = row.value == null ? qualitativeSnippetValue(row.snippet) : null
      return { row, refStatus, qualitative }
    })
  }, [rows])

  const scopedRows = useMemo(() => {
    return enriched.filter(({ row }) => {
      if (activeFilterValue.startsWith("doc:")) {
        return row.documentId === activeFilterValue.slice(4)
      }
      if (activeFilterValue.startsWith("date:")) {
        return !row.documentId && row.takenOn === activeFilterValue.slice(5)
      }
      return true
    })
  }, [enriched, activeFilterValue])

  const abnormalCount = useMemo(
    () => scopedRows.filter((item) => item.refStatus === "tinggi" || item.refStatus === "rendah").length,
    [scopedRows],
  )

  const pendingConfirmableCount = useMemo(
    () =>
      scopedRows.filter(
        (item) =>
          item.row.kind === "observation" &&
          item.row.status === "perlu_semakan" &&
          item.row.value != null &&
          Boolean(item.row.unit?.trim()),
      ).length,
    [scopedRows],
  )

  const legacyRereadDoc = useMemo(() => {
    for (const item of scopedRows) {
      if (
        item.row.kind === "observation" &&
        item.row.documentId &&
        item.row.value == null &&
        /\d/.test(item.row.snippet.replace(/^Halaman\s+\d+:\s*/i, "")) &&
        qualitativeSnippetValue(item.row.snippet) == null
      ) {
        const doc = docMap.get(item.row.documentId)
        if (doc) return doc
      }
    }
    return null
  }, [scopedRows, docMap])

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scopedRows
      .filter(({ row, refStatus }) => {
        if (view === "core" && !row.standardKey) return false
        if (view === "abnormal" && refStatus !== "tinggi" && refStatus !== "rendah") return false
        if (!q) return true
        return (
          row.originalName.toLowerCase().includes(q) ||
          (row.standardKey ?? "").toLowerCase().includes(q) ||
          (row.unit ?? "").toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        const dateCmp = b.row.takenOn.localeCompare(a.row.takenOn)
        if (dateCmp !== 0) return dateCmp
        return 0
      })
  }, [scopedRows, view, query])

  const showDateColumn = useMemo(() => {
    const dates = new Set(visibleRows.map((item) => item.row.takenOn).filter(Boolean))
    return dates.size > 1
  }, [visibleRows])

  return (
    <div className="space-y-4 rounded-3xl border border-border/80 bg-card/90 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.12)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={captionId} className="font-heading text-2xl tracking-tight">
              Jadual Keputusan Darah
            </h2>
            <span className="rounded-full border border-border/80 bg-background/60 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
              {scopedRows.length} ujian
            </span>
            {abnormalCount > 0 ? (
              <span className="rounded-full border border-rose-300/35 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-200 tabular-nums">
                {abnormalCount} di luar julat
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Semua bacaan yang diekstrak dipaparkan secara automatik. Klik ikon mata untuk maksud parameter atau pensil untuk edit.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          className="h-10 rounded-xl px-4 font-semibold"
          onClick={onAdd}
        >
          <Plus className="mr-1.5 size-4" />
          Tambah bacaan
        </Button>
      </div>

      {rows.length > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { key: "all", label: "Semua" },
              { key: "core", label: "Utama Dialisis" },
              { key: "abnormal", label: "Di Luar Julat" },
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
                      : "border-border/80 bg-background/50 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {dateOptions.length > 1 ? (
              <div className="w-full sm:w-64">
                <ChoiceSelect
                  value={activeFilterValue}
                  onChange={setDateFilter}
                  placeholder="Semua tarikh"
                  options={[{ value: "all", label: "Semua tarikh & laporan" }, ...dateOptions]}
                />
              </div>
            ) : null}
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari ujian..."
                aria-label="Cari ujian darah"
                className="h-9 rounded-xl pl-9 text-sm"
              />
            </div>
          </div>
        </div>
      ) : null}

      {legacyRereadDoc || pendingConfirmableCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm">
          <p className="text-amber-100/95 leading-5">
            {legacyRereadDoc
              ? `Sebahagian bacaan daripada ${legacyRereadDoc.fileName} belum berisi nombor daripada ekstrak lama.`
              : `${pendingConfirmableCount} bacaan bersedia untuk disahkan ke dalam rekod trend.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {legacyRereadDoc && onRereadDocument ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-amber-200/40 bg-background/40 text-amber-100 hover:bg-amber-400/20"
                disabled={reading}
                onClick={() => onRereadDocument(legacyRereadDoc)}
              >
                <RefreshCw className={cn("mr-1.5 size-3.5", reading && "animate-spin")} />
                Baca semula fail
              </Button>
            ) : null}
            {pendingConfirmableCount > 0 && onConfirmAll ? (
              <Button
                type="button"
                size="sm"
                className="h-9 rounded-xl"
                disabled={reading}
                onClick={() =>
                  onConfirmAll(activeFilterValue.startsWith("doc:") ? activeFilterValue.slice(4) : undefined)
                }
              >
                <CheckCheck className="mr-1.5 size-3.5" />
                Sahkan semua ({pendingConfirmableCount})
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/80 bg-background/35 p-8 text-center">
          <p className="font-medium text-foreground">Belum ada keputusan darah</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Muat naik laporan PDF/gambar di atas atau tekan <strong className="font-semibold text-foreground">+ Tambah bacaan</strong> untuk mula memantau.
          </p>
        </div>
      ) : visibleRows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border/80 bg-background/35 p-6 text-center text-sm text-muted-foreground">
          Tiada ujian sepadan dengan tapisan semasa.
        </p>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="max-h-[70vh] overflow-auto rounded-2xl border border-border/75 bg-background/35 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Jadual keputusan ujian darah</caption>
            <thead className="sticky top-0 z-10 border-b border-border/80 bg-card/95 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase backdrop-blur-sm">
              <tr>
                <th scope="col" className="py-3 pr-3 pl-4">
                  Ujian
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Keputusan
                </th>
                <th scope="col" className="hidden px-3 py-3 sm:table-cell">
                  Julat Rujukan
                </th>
                <th scope="col" className="hidden px-3 py-3 sm:table-cell">
                  Status
                </th>
                {showDateColumn ? (
                  <th scope="col" className="hidden px-3 py-3 md:table-cell">
                    Tarikh
                  </th>
                ) : null}
                <th scope="col" className="w-20 py-3 pr-3 pl-2 text-right sm:w-24">
                  <span className="sr-only">Tindakan</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {visibleRows.map(({ row, refStatus, qualitative }) => {
                const refClean = cleanRefText(row.refText)
                const unitDisplay = formatDisplayUnit(row.unit)
                const isPendingNumeric =
                  row.kind === "observation" && row.status === "perlu_semakan" && row.value != null
                const valueColor =
                  refStatus === "tinggi"
                    ? "text-rose-300"
                    : refStatus === "rendah"
                      ? "text-amber-300"
                      : "text-foreground"

                return (
                  <tr
                    key={row.id}
                    className="transition-colors hover:bg-white/[0.03]"
                  >
                    <th
                      scope="row"
                      className="py-3 pr-3 pl-4 align-middle font-medium text-foreground"
                    >
                      <span className="block leading-5">{row.originalName || "Ujian tanpa nama"}</span>
                      <span className="mt-0.5 block text-[0.7rem] font-normal text-muted-foreground sm:hidden">
                        {refClean ? `Julat: ${refClean}` : row.takenOn ? formatDate(row.takenOn) : "—"}
                        {refClean && showDateColumn && row.takenOn ? ` · ${formatDate(row.takenOn)}` : ""}
                      </span>
                    </th>

                    <td className="px-3 py-3 text-right align-middle whitespace-nowrap">
                      {row.value != null ? (
                        <span className={cn("font-mono text-sm font-semibold tabular-nums", valueColor)}>
                          {formatNumericValue(row.value)}
                          {unitDisplay ? (
                            <span className="ml-1 font-sans text-xs font-normal text-muted-foreground">
                              {unitDisplay}
                            </span>
                          ) : null}
                        </span>
                      ) : qualitative ? (
                        <span className="text-sm font-medium text-foreground/90">{qualitative}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                      <div className="mt-1 flex justify-end sm:hidden">
                        <StatusPill refStatus={refStatus} pendingNumeric={isPendingNumeric} hasValue={row.value != null || Boolean(qualitative)} />
                      </div>
                    </td>

                    <td className="hidden px-3 py-3 align-middle font-mono text-xs text-muted-foreground tabular-nums sm:table-cell">
                      {refClean || "—"}
                    </td>

                    <td className="hidden px-3 py-3 align-middle sm:table-cell">
                      <StatusPill refStatus={refStatus} pendingNumeric={isPendingNumeric} hasValue={row.value != null || Boolean(qualitative)} />
                    </td>

                    {showDateColumn ? (
                      <td className="hidden px-3 py-3 align-middle text-xs whitespace-nowrap text-muted-foreground md:table-cell">
                        {row.takenOn ? formatDate(row.takenOn) : "—"}
                      </td>
                    ) : null}

                    <td className="w-20 py-2 pr-2 pl-1 text-right align-middle sm:w-24">
                      <div className="inline-flex items-center justify-end gap-0.5 sm:gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailRow(row)}
                          aria-label={`Lihat maksud ${row.originalName || "parameter"}`}
                          title="Maksud parameter"
                          className="inline-flex size-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-cyan-400/15 hover:text-cyan-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          aria-label={`Edit ${row.originalName || "bacaan"}`}
                          title="Edit bacaan"
                          className="inline-flex size-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-primary/15 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <BloodParameterDetailDialog
        open={detailRow != null}
        onOpenChange={(open) => {
          if (!open) setDetailRow(null)
        }}
        row={detailRow}
        onEdit={(row) => {
          setDetailRow(null)
          onEdit(row)
        }}
      />
    </div>
  )
}

function StatusPill({
  refStatus,
  pendingNumeric,
  hasValue,
}: {
  refStatus: ReferenceStatus
  pendingNumeric: boolean
  hasValue: boolean
}) {
  if (refStatus === "tinggi") {
    return (
      <span className="inline-flex rounded-full border border-rose-300/35 bg-rose-500/15 px-2.5 py-0.5 text-[0.7rem] font-semibold text-rose-200">
        Tinggi
      </span>
    )
  }
  if (refStatus === "rendah") {
    return (
      <span className="inline-flex rounded-full border border-amber-300/35 bg-amber-500/15 px-2.5 py-0.5 text-[0.7rem] font-semibold text-amber-200">
        Rendah
      </span>
    )
  }
  if (refStatus === "normal") {
    return (
      <span className="inline-flex rounded-full border border-emerald-300/30 bg-emerald-500/15 px-2.5 py-0.5 text-[0.7rem] font-semibold text-emerald-200">
        Normal
      </span>
    )
  }
  if (pendingNumeric) {
    return (
      <span className="inline-flex rounded-full border border-cyan-300/30 bg-cyan-500/15 px-2.5 py-0.5 text-[0.7rem] font-semibold text-cyan-200">
        Perlu semak
      </span>
    )
  }
  if (hasValue) {
    return (
      <span className="inline-flex rounded-full border border-border/80 bg-background/60 px-2.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
        Direkod
      </span>
    )
  }
  return (
    <span className="inline-flex rounded-full border border-border/70 bg-background/40 px-2.5 py-0.5 text-[0.7rem] font-medium text-muted-foreground/80">
      Perlu semak
    </span>
  )
}
