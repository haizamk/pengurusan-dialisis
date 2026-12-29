"use client"

import { useId, useMemo, useState } from "react"
import { CheckCheck, Eye, Pencil, Plus, RefreshCw, Search } from "lucide-react"
import { BloodParameterDetailDialog } from "@/components/blood-parameter-detail-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { buildBloodMatrix, type BloodMatrixRow } from "@/lib/blood-matrix"
import { formatDate } from "@/lib/format"
import type { LabDocument } from "@/lib/lab-archive"
import { qualitativeSnippetValue, type ReferenceStatus } from "@/lib/lab-parse"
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

export type AddForParamPreset = {
  originalName: string
  standardKey: string
  unit: string
  refText: string
  takenOn: string
}

type ViewFilter = "all" | "core" | "abnormal"

type BloodResultsTableProps = {
  rows: UnifiedBloodRow[]
  documents: LabDocument[]
  reading?: boolean
  onEdit: (row: UnifiedBloodRow) => void
  onAdd: () => void
  onAddForParamDate?: (preset: AddForParamPreset) => void
  onConfirmAll?: (documentId?: string) => void
  onRereadDocument?: (document: LabDocument) => void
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
  onAddForParamDate,
  onConfirmAll,
  onRereadDocument,
}: BloodResultsTableProps) {
  const captionId = useId()
  const [view, setView] = useState<ViewFilter>("all")
  const [query, setQuery] = useState("")
  const [detailTarget, setDetailTarget] = useState<BloodMatrixRow<UnifiedBloodRow> | null>(null)

  const docMap = useMemo(() => {
    const map = new Map<string, LabDocument>()
    for (const doc of documents) map.set(doc.id, doc)
    return map
  }, [documents])

  const matrix = useMemo(() => buildBloodMatrix(rows, 3), [rows])
  const latestDateSet = useMemo(() => new Set(matrix.dates), [matrix.dates])

  const scopedRawRows = useMemo(
    () => rows.filter((row) => latestDateSet.has(row.takenOn.trim())),
    [rows, latestDateSet],
  )

  const abnormalCount = useMemo(
    () =>
      matrix.rows.filter(
        (mRow) => mRow.latestCell?.refStatus === "tinggi" || mRow.latestCell?.refStatus === "rendah",
      ).length,
    [matrix.rows],
  )

  const coreCount = useMemo(
    () => matrix.rows.filter((mRow) => mRow.isCore).length,
    [matrix.rows],
  )

  const pendingConfirmableCount = useMemo(
    () =>
      scopedRawRows.filter(
        (row) =>
          row.kind === "observation" &&
          row.status === "perlu_semakan" &&
          row.value != null &&
          Boolean(row.unit?.trim()),
      ).length,
    [scopedRawRows],
  )

  const legacyRereadDoc = useMemo(() => {
    for (const row of scopedRawRows) {
      if (
        row.kind === "observation" &&
        row.documentId &&
        row.value == null &&
        /\d/.test(row.snippet.replace(/^Halaman\s+\d+:\s*/i, "")) &&
        qualitativeSnippetValue(row.snippet) == null
      ) {
        const doc = docMap.get(row.documentId)
        if (doc) return doc
      }
    }
    return null
  }, [scopedRawRows, docMap])

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return matrix.rows.filter((mRow) => {
      if (view === "core" && !mRow.isCore) return false
      if (
        view === "abnormal" &&
        mRow.latestCell?.refStatus !== "tinggi" &&
        mRow.latestCell?.refStatus !== "rendah"
      ) {
        return false
      }
      if (!q) return true
      return (
        mRow.displayName.toLowerCase().includes(q) ||
        mRow.category.toLowerCase().includes(q) ||
        mRow.parameterId.toLowerCase().includes(q) ||
        mRow.unitDisplay.toLowerCase().includes(q)
      )
    })
  }, [matrix.rows, view, query])

  function handlePencilClick(mRow: BloodMatrixRow<UnifiedBloodRow>) {
    if (mRow.latestCell?.row) {
      onEdit(mRow.latestCell.row)
      return
    }
    if (onAddForParamDate) {
      onAddForParamDate({
        originalName: mRow.displayName,
        standardKey: mRow.fallbackRow.standardKey ?? "",
        unit: mRow.unitDisplay || mRow.fallbackRow.unit || "",
        refText: mRow.refTextClean || mRow.fallbackRow.refText || "",
        takenOn: matrix.dates.at(-1) ?? mRow.fallbackRow.takenOn ?? "",
      })
      return
    }
    onEdit(mRow.fallbackRow)
  }

  return (
    <div className="space-y-4 rounded-3xl border border-border/80 bg-card/90 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.12)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id={captionId} className="font-heading text-2xl tracking-tight">
              Jadual Keputusan Darah
            </h2>
            <span className="rounded-full border border-border/80 bg-background/60 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
              {matrix.rows.length} parameter
            </span>
            {matrix.dates.length > 0 ? (
              <span className="rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-0.5 text-xs font-semibold text-cyan-200 tabular-nums">
                {matrix.totalDateCount > 3
                  ? `3 terkini drp ${matrix.totalDateCount} tarikh`
                  : `${matrix.dates.length} tarikh`}
              </span>
            ) : null}
            {abnormalCount > 0 ? (
              <span className="rounded-full border border-rose-300/35 bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-200 tabular-nums">
                {abnormalCount} di luar julat
              </span>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Nama parameter di sebelah kiri, bacaan mengikut sehingga 3 tarikh pengambilan darah terakhir di sebelah kanan. Sel dibiarkan kosong jika tiada data.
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
              { key: "all", label: `Semua (${matrix.rows.length})` },
              { key: "core", label: `Utama Dialisis (${coreCount})` },
              { key: "abnormal", label: `Di Luar Julat (${abnormalCount})` },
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

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari parameter..."
              aria-label="Cari parameter darah"
              className="h-9 rounded-xl pl-9 text-sm"
            />
          </div>
        </div>
      ) : null}

      {legacyRereadDoc || pendingConfirmableCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-sm">
          <p className="leading-5 text-amber-100/95">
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
                onClick={() => onConfirmAll(undefined)}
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
            Muat naik laporan PDF/gambar di atas atau tekan{" "}
            <strong className="font-semibold text-foreground">+ Tambah bacaan</strong> untuk mula memantau.
          </p>
        </div>
      ) : visibleRows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border/80 bg-background/35 p-6 text-center text-sm text-muted-foreground">
          Tiada parameter sepadan dengan tapisan semasa.
        </p>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="max-h-[72vh] overflow-auto rounded-2xl border border-border/75 bg-background/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <table className="w-full min-w-[560px] border-separate border-spacing-0 text-left text-sm">
            <caption className="sr-only">
              Jadual perbandingan keputusan ujian darah mengikut 3 tarikh terkini
            </caption>
            <thead className="sticky top-0 z-20">
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-30 border-r border-b border-border/80 bg-card px-4 py-3 text-[0.7rem] font-semibold tracking-wider text-muted-foreground uppercase"
                >
                  Parameter
                </th>
                {matrix.dates.map((date, idx) => {
                  const isNewest = idx === matrix.dates.length - 1
                  return (
                    <th
                      key={date}
                      scope="col"
                      className={cn(
                        "min-w-[104px] border-b border-border/80 bg-card/95 px-3 py-3 text-right align-bottom whitespace-nowrap backdrop-blur-sm",
                        isNewest ? "text-teal-200" : "text-muted-foreground",
                      )}
                    >
                      {isNewest ? (
                        <span className="mb-0.5 block text-[0.62rem] font-bold tracking-wider text-teal-300 uppercase">
                          Terkini
                        </span>
                      ) : null}
                      <span className="text-[0.72rem] font-semibold tracking-wide">
                        {formatDate(date)}
                      </span>
                    </th>
                  )
                })}
                <th
                  scope="col"
                  className="w-20 border-b border-border/80 bg-card/95 py-3 pr-3 pl-2 text-right backdrop-blur-sm sm:w-24"
                >
                  <span className="sr-only">Tindakan</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((mRow) => {
                const metaParts: string[] = []
                if (mRow.unitDisplay) metaParts.push(mRow.unitDisplay)
                if (mRow.refTextClean) metaParts.push(`Julat: ${mRow.refTextClean}`)

                return (
                  <tr key={mRow.key} className="group transition-colors hover:bg-white/[0.025]">
                    <th
                      scope="row"
                      className="sticky left-0 z-10 max-w-[11.5rem] border-r border-b border-border/55 bg-card px-4 py-3 align-middle font-medium text-foreground transition-colors group-hover:bg-[color-mix(in_oklab,var(--card)_94%,white_6%)] sm:max-w-[15rem]"
                    >
                      <span className="block leading-5">{mRow.displayName}</span>
                      {metaParts.length > 0 ? (
                        <span className="mt-0.5 block font-mono text-[0.68rem] font-normal text-muted-foreground tabular-nums">
                          {metaParts.join(" · ")}
                        </span>
                      ) : null}
                    </th>

                    {matrix.dates.map((date) => {
                      const cell = mRow.cells[date]
                      if (!cell) {
                        return (
                          <td
                            key={date}
                            className="border-b border-border/50 px-3 py-3 text-right align-middle"
                          >
                            <span className="sr-only">Tiada data</span>
                          </td>
                        )
                      }

                      const valueColor =
                        cell.refStatus === "tinggi"
                          ? "text-rose-300"
                          : cell.refStatus === "rendah"
                            ? "text-amber-300"
                            : cell.refStatus === "normal"
                              ? "text-emerald-200"
                              : "text-foreground"

                      return (
                        <td
                          key={date}
                          className="border-b border-border/50 px-1.5 py-1.5 text-right align-middle"
                        >
                          <button
                            type="button"
                            onClick={() => onEdit(cell.row)}
                            title={`Klik untuk edit bacaan ${mRow.displayName} (${formatDate(date)})`}
                            className="inline-flex w-full flex-col items-end rounded-xl px-2 py-1.5 transition hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          >
                            {cell.row.value != null ? (
                              <span
                                className={cn(
                                  "font-mono text-sm font-semibold tabular-nums",
                                  valueColor,
                                )}
                              >
                                {formatNumericValue(cell.row.value)}
                              </span>
                            ) : cell.qualitative ? (
                              <span className="text-xs font-semibold text-foreground/90 whitespace-nowrap">
                                {cell.qualitative}
                              </span>
                            ) : null}
                            <CompactStatusLabel refStatus={cell.refStatus} />
                          </button>
                        </td>
                      )
                    })}

                    <td className="w-20 border-b border-border/50 py-2 pr-2 pl-1 text-right align-middle sm:w-24">
                      <div className="inline-flex items-center justify-end gap-0.5 sm:gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailTarget(mRow)}
                          aria-label={`Lihat maksud ${mRow.displayName}`}
                          title="Maksud parameter"
                          className="inline-flex size-9 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-cyan-400/15 hover:text-cyan-200 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                        >
                          <Eye className="size-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePencilClick(mRow)}
                          aria-label={`Edit ${mRow.displayName}`}
                          title="Edit bacaan terkini"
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
        open={detailTarget != null}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null)
        }}
        row={detailTarget?.latestCell?.row ?? detailTarget?.fallbackRow ?? null}
        historyCells={
          detailTarget
            ? matrix.dates.map((date) => ({
                date,
                row: detailTarget.cells[date]?.row ?? null,
              }))
            : undefined
        }
        onEdit={(row) => {
          const target = detailTarget
          setDetailTarget(null)
          if (target && !target.latestCell && onAddForParamDate) {
            onAddForParamDate({
              originalName: target.displayName,
              standardKey: target.fallbackRow.standardKey ?? "",
              unit: target.unitDisplay || target.fallbackRow.unit || "",
              refText: target.refTextClean || target.fallbackRow.refText || "",
              takenOn: matrix.dates.at(-1) ?? target.fallbackRow.takenOn ?? "",
            })
            return
          }
          onEdit(row)
        }}
      />
    </div>
  )
}

function CompactStatusLabel({ refStatus }: { refStatus: ReferenceStatus }) {
  if (refStatus === "tinggi") {
    return (
      <span className="mt-0.5 inline-flex rounded-full border border-rose-300/35 bg-rose-500/15 px-1.5 py-px text-[0.62rem] font-semibold text-rose-200">
        Tinggi
      </span>
    )
  }
  if (refStatus === "rendah") {
    return (
      <span className="mt-0.5 inline-flex rounded-full border border-amber-300/35 bg-amber-500/15 px-1.5 py-px text-[0.62rem] font-semibold text-amber-200">
        Rendah
      </span>
    )
  }
  if (refStatus === "normal") {
    return (
      <span className="mt-0.5 inline-flex rounded-full border border-emerald-300/30 bg-emerald-500/15 px-1.5 py-px text-[0.62rem] font-semibold text-emerald-200">
        Normal
      </span>
    )
  }
  return null
}
