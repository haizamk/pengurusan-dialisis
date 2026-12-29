"use client"

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { ExternalLink, FileText, RefreshCw, Trash2, Upload } from "lucide-react"
import { toast } from "sonner"
import {
  BloodEditDialog,
  type BloodRowEditDraft,
  type BloodRowEditInitial,
} from "@/components/blood-edit-dialog"
import {
  BloodResultsTable,
  type UnifiedBloodRow,
} from "@/components/blood-results-table"
import { ChoiceSelect } from "@/components/choice-select"
import { DietEducation } from "@/components/diet-education"
import { ParameterCharts } from "@/components/parameter-charts"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { MARKERS } from "@/lib/blood"
import { createUuid } from "@/lib/client-crypto"
import { formatDate } from "@/lib/format"
import {
  buildLabAnalysis,
  fromBloodRecords,
  mergeConfirmed,
  observationsToConfirmed,
  parameterSeries,
  safetyMessages,
  type ConfirmedResult,
} from "@/lib/lab-analysis"
import {
  BLOOD_RECORD_FIELDS,
  applyConfirmation,
  applyReextraction,
  auditChange,
  autoConfirmExtracted,
  deleteLabDocument,
  draftFromText,
  loadLabArchive,
  openLabDocument,
  saveLabImport,
  savePatientArchive,
  serverLabDocumentUrl,
  type ArchiveData,
  type LabDocument,
  type LabObservation,
} from "@/lib/lab-archive"
import { normaliseLabUnit, validateLabFile, type ParsedObservation } from "@/lib/lab-parse"
import { extractReport, PATIENT_STATUS, type ExtractionDiagnostic } from "@/lib/pdf-text"
import { useStore } from "@/lib/store"
import type { BloodRecord } from "@/lib/types"
import { cn } from "@/lib/utils"

type Section = "upload" | "charts" | "diet" | "analysis" | "history"

const EMPTY = "Belum ada rekod darah. Muat naik laporan makmal untuk menyimpan keputusan, melihat graf dan mendapatkan penerangan berdasarkan data sebenar."

function todayIsoLocal() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, "0")
  const d = String(now.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function useOwnPatient() {
  const store = useStore()
  const [chosen, setChosen] = useState("")
  const blocked = store.profile?.role === "super_admin"
  const patientId = blocked ? null : store.profile?.role === "pesakit" ? store.profile.patientId : chosen || store.patients[0]?.id || null
  return { ...store, patientId, blocked, chosen, setChosen }
}

export function LabArchivePanel({ sections = ["upload", "charts", "diet", "analysis", "history"] }: { sections?: Section[] }) {
  const { patientId, blocked, patients, labs, saveLab, removeLab, profile, chosen, setChosen, source } = useOwnPatient()
  const [data, setData] = useState<ArchiveData | null>(null)
  const [cloudNote, setCloudNote] = useState<string | null>(null)
  const [deletingDoc, setDeletingDoc] = useState<LabDocument | null>(null)
  const [duplicateFile, setDuplicateFile] = useState<File | null>(null)
  const [reading, setReading] = useState(false)
  const [uploadStage, setUploadStage] = useState<"validating" | "archiving" | "extracting" | "saving" | "done" | "error" | null>(null)
  const [analysisStage, setAnalysisStage] = useState<"session" | "sending" | "analysing" | "saving" | null>(null)
  const [analysing, setAnalysing] = useState(false)
  const [editingRow, setEditingRow] = useState<UnifiedBloodRow | null>(null)
  const [addingRow, setAddingRow] = useState(false)
  const readingRef = useRef(false)
  const dataRef = useRef<ArchiveData | null>(null)
  const showDiagnostics = useSyncExternalStore(subscribeDiagnostics, readDiagnostics, () => false)

  useEffect(() => {
    dataRef.current = data
  }, [data])

  useEffect(() => {
    if (!patientId) return
    let cancel = false
    void loadLabArchive(patientId, source).then((result) => {
      if (cancel) return
      dataRef.current = result.data
      setData(result.data)
      setCloudNote(result.cloudNote)
    })
    return () => {
      cancel = true
    }
  }, [patientId, source])

  const ownLabs = useMemo(() => labs.filter((item) => item.patientId === patientId), [labs, patientId])

  const confirmed = useMemo(() => {
    if (!data) return [] as ConfirmedResult[]
    const extracted = observationsToConfirmed(
      data.observations.map((row) => ({
        ...row,
        label: row.originalName,
        source: row.source === "pesakit" ? ("manual" as const) : ("disahkan" as const),
      })),
    )
    return mergeConfirmed(extracted, fromBloodRecords(ownLabs))
  }, [data, ownLabs])

  const tableRows = useMemo<UnifiedBloodRow[]>(() => {
    const observations = data?.observations ?? []
    const obsRows: UnifiedBloodRow[] = observations.map((row) => ({
      id: `obs:${row.id}`,
      kind: "observation",
      observationId: row.id,
      documentId: row.documentId,
      takenOn: row.takenOn,
      originalName: row.originalName,
      standardKey: row.standardKey,
      value: row.value,
      unit: row.unit,
      refText: row.refText,
      abnormalFlag: row.abnormalFlag,
      uncertain: row.uncertain,
      status: row.status,
      snippet: row.snippet,
    }))

    const coveredKeys = new Set<string>()
    for (const row of observations) {
      if (!row.takenOn || !row.standardKey || row.value == null) continue
      const mappedField = BLOOD_RECORD_FIELDS.find(
        (item) => item.key === row.standardKey && item.unit === (row.unit ? normaliseLabUnit(row.unit) : ""),
      )
      if (mappedField) {
        coveredKeys.add(`${row.takenOn}|${mappedField.field}`)
      }
    }

    const manualRows: UnifiedBloodRow[] = []
    for (const lab of ownLabs) {
      for (const marker of MARKERS) {
        const val = lab[marker.key]
        if (val == null || !Number.isFinite(val)) continue
        if (coveredKeys.has(`${lab.takenOn}|${marker.key}`)) continue
        manualRows.push({
          id: `lab:${lab.id}:${marker.key}`,
          kind: "manual_record",
          bloodRecordId: lab.id,
          bloodField: marker.key,
          documentId: null,
          takenOn: lab.takenOn,
          originalName: marker.label,
          standardKey: marker.key,
          value: val,
          unit: normaliseLabUnit(marker.unit),
          refText: null,
          abnormalFlag: null,
          uncertain: false,
          status: "disahkan",
          snippet: lab.notes || "Rekod manual.",
        })
      }
    }

    return [...obsRows, ...manualRows]
  }, [data, ownLabs])

  const live = useMemo(() => buildLabAnalysis(confirmed, ""), [confirmed])
  const urgent = safetyMessages(confirmed)

  if (blocked) {
    return <p className="text-sm leading-6">Super admin tidak boleh membuka laporan, graf, atau analisis kesihatan pesakit.</p>
  }
  if (!patientId) return <p className="text-sm leading-6">Akaun pesakit belum dipautkan kepada rekod.</p>

  async function commit(next: ArchiveData) {
    if (!patientId) return
    dataRef.current = next
    setData(next)
    const note = await savePatientArchive(patientId, next, source)
    if (note) setCloudNote(note)
  }

  async function mirrorBloodRecordsBatch(
    rows: LabObservation[],
    fileName: string,
    overwriteExisting = false,
  ) {
    if (!patientId) return
    const grouped = new Map<string, BloodRecord>()
    const actionMap = new Map<string, "insert" | "update">()

    for (const row of rows) {
      if (row.value == null || !Number.isFinite(row.value) || row.status !== "disahkan" || !row.takenOn) continue
      const unitNorm = row.unit ? normaliseLabUnit(row.unit) : ""
      const mapped = BLOOD_RECORD_FIELDS.find((item) => item.key === row.standardKey && item.unit === unitNorm)
      if (!mapped) continue

      let record = grouped.get(row.takenOn)
      if (!record) {
        const existing = ownLabs.find((item) => item.takenOn === row.takenOn)
        if (existing) {
          record = { ...existing }
          actionMap.set(row.takenOn, "update")
        } else {
          record = {
            id: createUuid(),
            patientId,
            takenOn: row.takenOn,
            hemoglobin: null,
            ureaPre: null,
            ureaPost: null,
            creatinine: null,
            potassium: null,
            phosphate: null,
            calcium: null,
            sodium: null,
            albumin: null,
            notes: `Diekstrak daripada laporan ${fileName}.`,
            createdAt: new Date().toISOString(),
          }
          actionMap.set(row.takenOn, "insert")
        }
        grouped.set(row.takenOn, record)
      }

      if (overwriteExisting || record[mapped.field] == null) {
        grouped.set(row.takenOn, { ...record, [mapped.field]: row.value })
      }
    }

    for (const [takenOn, record] of grouped.entries()) {
      const action = actionMap.get(takenOn) ?? "insert"
      const original = action === "update" ? ownLabs.find((item) => item.takenOn === takenOn) : null
      const changed =
        !original ||
        BLOOD_RECORD_FIELDS.some(({ field }) => original[field] !== record[field])
      if (changed) {
        await saveLab(record, action)
      }
    }
  }

  async function upload(file: File, allowDuplicate: boolean) {
    if (!patientId || readingRef.current) return
    const typed = file.type ? file : new File([file], file.name, { type: mimeFromName(file.name) })
    setUploadStage("validating")
    const bytes = new Uint8Array(await typed.arrayBuffer())
    const problem = validateLabFile(typed, bytes)
    if (problem) {
      setUploadStage("error")
      toast.error(problem)
      return
    }
    readingRef.current = true
    setReading(true)
    setUploadStage("archiving")
    try {
      const stored = await saveLabImport({
        patientId,
        fileName: typed.name,
        mime: typed.type,
        bytes,
        text: "",
        note: PATIENT_STATUS.reading,
        extractionStatus: "gagal",
        processingStatus: "membaca",
        allowDuplicate,
      }, source)
      if (stored.error) {
        setUploadStage("error")
        toast.error(stored.error)
        return
      }
      if (stored.duplicate) {
        setUploadStage("done")
        setDuplicateFile(typed)
        toast.message("Fail yang sama pernah dimuat naik. Gunakan Baca semula pada laporan itu, atau simpan sebagai pembetulan jika anda mahu salinan baharu.")
        return
      }
      setDuplicateFile(null)
      if (stored.cloudNote) setCloudNote(stored.cloudNote)
      const loaded = await loadLabArchive(patientId, source)
      dataRef.current = loaded.data
      setData(loaded.data)
      if (loaded.cloudNote) setCloudNote(loaded.cloudNote)
      const document = stored.document
      if (!document) return
      setUploadStage("extracting")
      let text = ""
      let note: string = PATIENT_STATUS.failed
      let diagnostic: ExtractionDiagnostic | null = null
      let observations: ParsedObservation[] | undefined
      let reportDate: string | null | undefined
      let dateUncertain: boolean | undefined
      try {
        const outcome = await extractReport(bytes, typed)
        text = outcome.text
        note = outcome.patientStatus
        diagnostic = outcome.diagnostic
        observations = outcome.observations.length > 0 ? outcome.observations : undefined
        reportDate = outcome.reportDate
        dateUncertain = outcome.dateUncertain
      } catch {
        note = PATIENT_STATUS.failed
      }
      const draft = draftFromText({
        id: document.id,
        patientId,
        fileName: typed.name,
        mime: typed.type,
        byteSize: bytes.length,
        sha256: document.sha256,
        text,
        uploadedAt: document.uploadedAt,
        note,
        extractionStatus: text || (observations?.length ?? 0) > 0 ? "separa" : "gagal",
        diagnostic,
        observations,
        reportDate,
        dateUncertain,
      })
      const auto = autoConfirmExtracted(draft, todayIsoLocal())
      const current = dataRef.current ?? loaded.data
      setUploadStage("saving")
      await commit(applyReextraction(current, document.id, { document: auto.document, observations: auto.observations }))
      await mirrorBloodRecordsBatch(auto.observations, typed.name)
      if (auto.confirmedCount > 0) {
        setUploadStage("done")
        toast.success(`${auto.confirmedCount} bacaan darah berjaya dimasukkan ke dalam jadual.`)
      } else if (draft.observations.length > 0) {
        setUploadStage("done")
        toast.message("Laporan dibaca. Semak bacaan yang ditemui dalam jadual.")
      } else {
        setUploadStage("error")
        toast.message(PATIENT_STATUS.failed)
      }
    } catch {
      setUploadStage("error")
      toast.error("Proses muat naik terhenti. Semak status fail dan cuba baca semula; laporan asal tidak dipadam.")
    } finally {
      readingRef.current = false
      setReading(false)
    }
  }

  async function reread(document: LabDocument) {
    if (!dataRef.current || !patientId || readingRef.current) return
    readingRef.current = true
    setReading(true)
    setUploadStage("extracting")
    try {
      const blob = await openLabDocument(document, source)
      if (!blob) {
        setUploadStage("error")
        toast.error("Fail asal tidak dijumpai. Laporan yang dimuat naik tidak dipadam.")
        return
      }
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const outcome = await extractReport(bytes, { name: document.fileName, type: document.mime || "application/pdf" })
      const draft = draftFromText({
        id: document.id,
        patientId,
        fileName: document.fileName,
        mime: document.mime,
        byteSize: bytes.length,
        sha256: document.sha256,
        text: outcome.text,
        uploadedAt: document.uploadedAt,
        note: outcome.patientStatus,
        extractionStatus: outcome.text || outcome.observations.length > 0 ? "separa" : "gagal",
        diagnostic: outcome.diagnostic,
        observations: outcome.observations.length > 0 ? outcome.observations : undefined,
        reportDate: outcome.reportDate,
        dateUncertain: outcome.dateUncertain,
      })
      const auto = autoConfirmExtracted(draft, todayIsoLocal())
      const latest = dataRef.current
      if (!latest) return
      setUploadStage("saving")
      await commit(applyReextraction(latest, document.id, { document: auto.document, observations: auto.observations }))
      await mirrorBloodRecordsBatch(auto.observations, document.fileName)
      if (auto.confirmedCount > 0) {
        setUploadStage("done")
        toast.success(`${auto.confirmedCount} bacaan darah berjaya dimasukkan ke dalam jadual.`)
      } else if (draft.observations.length > 0) {
        setUploadStage("done")
        toast.message("Laporan dibaca semula. Semak bacaan yang ditemui dalam jadual.")
      } else {
        setUploadStage("error")
        toast.message(PATIENT_STATUS.failed)
      }
    } catch {
      setUploadStage("error")
      toast.error("Gagal membaca semula laporan. Rekod sedia ada kekal selamat.")
    } finally {
      readingRef.current = false
      setReading(false)
    }
  }

  async function confirmAllPending(documentId?: string) {
    const latest = dataRef.current
    if (!latest || !patientId) return
    const fallback = todayIsoLocal()
    const nowIso = new Date().toISOString()
    const confirmedRows: LabObservation[] = []
    let count = 0

    const observations = latest.observations.map((row) => {
      if (documentId && row.documentId !== documentId) return row
      if (row.status === "disahkan") return row
      if (row.value == null || !Number.isFinite(row.value) || !row.unit?.trim()) return row
      const doc = row.documentId ? latest.documents.find((item) => item.id === row.documentId) : null
      const takenOn = row.takenOn || doc?.reportDate || fallback
      const next: LabObservation = {
        ...row,
        takenOn,
        status: "disahkan",
        uncertain: false,
        updatedAt: nowIso,
      }
      count += 1
      confirmedRows.push(next)
      return next
    })

    if (count === 0) {
      toast.message("Tiada bacaan bernombor yang perlu disahkan.")
      return
    }

    const documents = latest.documents.map((item) => ({
      ...item,
      reviewStatus: documentStatus(observations, item.id),
    }))
    await commit({ ...latest, documents, observations })
    await mirrorBloodRecordsBatch(confirmedRows, "laporan makmal")
    toast.success(`${count} bacaan darah disahkan dan dimasukkan ke rekod trend.`)
  }

  async function saveEditedRow(draft: BloodRowEditDraft) {
    if (!patientId) return
    const latest = dataRef.current
    const updatedAt = new Date().toISOString()

    if (addingRow || !editingRow) {
      if (!latest) return
      const newObs: LabObservation = {
        id: createUuid(),
        patientId,
        documentId: null,
        takenOn: draft.takenOn,
        originalName: draft.originalName,
        standardKey: draft.standardKey || null,
        value: draft.value,
        unit: normaliseLabUnit(draft.unit),
        refText: draft.refText || null,
        abnormalFlag: draft.abnormalFlag || null,
        specimen: null,
        uncertain: false,
        snippet: "Dimasukkan secara manual.",
        status: "disahkan",
        source: "pesakit",
        createdAt: updatedAt,
        updatedAt,
      }
      await commit({ ...latest, observations: [...latest.observations, newObs] })
      await mirrorBloodRecordsBatch([newObs], "rekod manual", true)
      toast.success("Bacaan darah baharu disimpan.")
      return
    }

    if (editingRow.kind === "manual_record" && editingRow.bloodRecordId && editingRow.bloodField) {
      const existing = ownLabs.find((item) => item.id === editingRow.bloodRecordId)
      if (!existing) throw new Error("Rekod darah asal tidak dijumpai.")
      await saveLab({ ...existing, [editingRow.bloodField]: draft.value }, "update")
      toast.success("Bacaan darah dikemas kini.")
      return
    }

    if (editingRow.kind === "observation" && editingRow.observationId && latest) {
      const row = latest.observations.find((item) => item.id === editingRow.observationId)
      if (!row) throw new Error("Baris bacaan tidak dijumpai.")
      const result = applyConfirmation(row, {
        value: draft.value,
        unit: draft.unit,
        takenOn: draft.takenOn,
        standardKey: draft.standardKey || null,
        originalName: draft.originalName,
        refText: draft.refText || null,
        abnormalFlag: draft.abnormalFlag || null,
        acceptUnclear: true,
        updatedAt,
      })
      if ("error" in result) {
        throw new Error(result.error)
      }
      const audit = auditChange(row, result.row, updatedAt)
      const observations = latest.observations.map((item) => (item.id === row.id ? result.row : item))
      const documents = latest.documents.map((item) =>
        item.id === row.documentId
          ? { ...item, reviewStatus: documentStatus(observations, item.id) }
          : item,
      )
      await commit({
        ...latest,
        documents,
        observations,
        audits: audit ? [...latest.audits, audit] : latest.audits,
      })
      const sourceDocName =
        documents.find((item) => item.id === row.documentId)?.fileName ?? "laporan"
      await mirrorBloodRecordsBatch([result.row], sourceDocName, true)
      toast.success("Bacaan darah dikemas kini.")
    }
  }

  async function deleteEditedRow() {
    if (!editingRow || !patientId) return

    if (editingRow.kind === "manual_record" && editingRow.bloodRecordId && editingRow.bloodField) {
      const existing = ownLabs.find((item) => item.id === editingRow.bloodRecordId)
      if (!existing) return
      const updated: BloodRecord = { ...existing, [editingRow.bloodField]: null }
      const stillHasMarker = MARKERS.some((marker) => updated[marker.key] != null)
      if (stillHasMarker) await saveLab(updated, "update")
      else await removeLab(existing.id)
      toast.success("Bacaan darah dipadam.")
      return
    }

    const latest = dataRef.current
    if (!latest || !editingRow.observationId) return
    const target = latest.observations.find((item) => item.id === editingRow.observationId)
    if (!target) return
    const observations = latest.observations.filter((item) => item.id !== target.id)
    const documents = latest.documents.map((item) =>
      item.id === target.documentId
        ? { ...item, reviewStatus: documentStatus(observations, item.id) }
        : item,
    )
    await commit({ ...latest, documents, observations })
    toast.success("Bacaan darah dipadam.")
  }

  async function saveAnalysis() {
    const latest = dataRef.current
    if (!latest || !patientId || confirmed.length === 0 || analysing) return
    setAnalysing(true)
    setAnalysisStage("session")
    try {
      if (source !== "server") {
        toast.error("Analisis AI memerlukan sambungan pelayan PostgreSQL dan OPENROUTER_API_KEY.")
        return
      }
      setAnalysisStage("sending")
      const response = await fetch("/api/lab-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          results: confirmed.map((item) => ({
            key: item.standardKey,
            label: item.label,
            date: item.takenOn,
            value: item.value,
            unit: item.unit,
            referenceRange: item.refText,
          })),
        }),
      })
      setAnalysisStage("analysing")
      const result = (await response.json()) as {
        error?: string
        version?: string
        summary?: string
        safety?: string[]
        parameters?: Array<{ key: string; label: string; value: number; unit: string; date: string; status: string; interpretation: string; foodTips: string[]; followUp: string }>
      }
      if (!response.ok || !result.version || !result.summary || !Array.isArray(result.parameters)) {
        toast.error(result.error ?? "Analisis AI tidak lengkap. Rekod asal tidak diubah.")
        return
      }
      setAnalysisStage("saving")
      const createdAt = new Date().toISOString()
      const stored = {
        id: createUuid(),
        patientId,
        documentId: null,
        createdAt,
        version: result.version,
        summary: result.summary,
        safety: Array.isArray(result.safety) ? result.safety : [],
        parameterKeys: result.parameters.map((item) => item.key),
        body: result,
      }
      const current = dataRef.current ?? latest
      await commit({ ...current, analyses: [stored, ...current.analyses] })
      toast.success("Analisis AI bagi semua keputusan berjaya disimpan.")
    } catch {
      toast.error("Tidak dapat menjana analisis AI. Rekod asal kekal selamat.")
    } finally {
      setAnalysing(false)
      setAnalysisStage(null)
    }
  }

  async function openDocument(document: LabDocument) {
    if (source === "server") {
      window.open(serverLabDocumentUrl(document.id), "_blank", "noopener,noreferrer")
      return
    }
    const blob = await openLabDocument(document, source)
    if (!blob) {
      toast.error("Fail laporan tidak dijumpai dalam simpanan akaun ini.")
      return
    }
    const url = URL.createObjectURL(blob)
    window.open(url, "_blank", "noopener,noreferrer")
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  async function confirmDeleteDocument() {
    if (!deletingDoc || !patientId || !dataRef.current) return
    const target = deletingDoc
    setDeletingDoc(null)
    try {
      await deleteLabDocument(patientId, target.id, source)
      const latest = dataRef.current
      if (!latest) return
      const next: ArchiveData = {
        ...latest,
        documents: latest.documents.filter((item) => item.id !== target.id),
        observations: latest.observations
          .filter((item) => !(item.documentId === target.id && item.status !== "disahkan"))
          .map((item) => (item.documentId === target.id ? { ...item, documentId: null } : item)),
      }
      dataRef.current = next
      setData(next)
      toast.success("Dokumen laporan dipadam.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memadam dokumen.")
    }
  }

  const showBloodTable = sections.includes("upload") || sections.includes("history")

  const editInitial: BloodRowEditInitial | null = addingRow
    ? {
        originalName: "",
        standardKey: "",
        value: "",
        unit: "",
        refText: "",
        takenOn: todayIsoLocal(),
        abnormalFlag: "",
      }
    : editingRow
      ? {
          id: editingRow.id,
          originalName: editingRow.originalName,
          standardKey: editingRow.standardKey ?? "",
          value: editingRow.value == null ? "" : String(editingRow.value),
          unit: editingRow.unit ?? "",
          refText: editingRow.refText ?? "",
          takenOn: editingRow.takenOn || todayIsoLocal(),
          abnormalFlag: editingRow.abnormalFlag ?? "",
          snippet: editingRow.snippet,
          isManualBloodField: editingRow.kind === "manual_record",
        }
      : null

  return (
    <div className="grid gap-6">
      {profile?.role !== "pesakit" ? (
        <div className="max-w-md">
          <Label htmlFor="pesakit-laporan">Pesakit</Label>
          <ChoiceSelect
            id="pesakit-laporan"
            value={chosen || patientId}
            onChange={setChosen}
            placeholder="Pilih pesakit"
            options={patients.map((item) => ({ value: item.id, label: item.fullName }))}
          />
        </div>
      ) : null}

      {cloudNote ? <p className="rounded-2xl bg-muted px-4 py-3 text-sm leading-6">{cloudNote}</p> : null}

      {urgent.length > 0 ? (
        <ul className="space-y-2 rounded-2xl border border-destructive/35 bg-destructive/15 p-4 text-sm leading-6">
          {urgent.map((item) => <li key={item}>{item}</li>)}
        </ul>
      ) : null}

      {sections.includes("upload") ? (
        <section className="grid gap-4 rounded-3xl border border-border/80 bg-card/90 p-4 shadow-[0_12px_32px_rgba(0,0,0,0.12)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl">Muat naik laporan makmal</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                PDF, JPG atau PNG (maksimum 20 MB). Keputusan akan diekstrak dan terus masuk ke jadual.
              </p>
            </div>
            <label
              className={cn(
                "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90",
                reading && "pointer-events-none opacity-60",
              )}
            >
              <Upload className="mr-2 size-4" />
              {reading ? "Sedang membaca..." : "Pilih laporan makmal"}
              <input
                className="sr-only"
                type="file"
                disabled={reading}
                accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ""
                  if (file) void upload(file, false)
                }}
              />
            </label>
          </div>

          {reading ? (
            <div role="status" aria-live="polite" className="rounded-2xl border border-primary/40 bg-primary/10 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold">
                  {uploadStage === "validating"
                    ? "Langkah 1/4 · Semak fail"
                    : uploadStage === "archiving"
                      ? "Langkah 2/4 · Simpan salinan asal"
                      : uploadStage === "extracting"
                        ? "Langkah 3/4 · Baca laporan"
                        : "Langkah 4/4 · Masukkan ke jadual"}
                </p>
                <span className="text-xs text-muted-foreground">Jangan tutup halaman</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{
                    width:
                      uploadStage === "validating"
                        ? "12%"
                        : uploadStage === "archiving"
                          ? "32%"
                          : uploadStage === "extracting"
                            ? "68%"
                            : "88%",
                  }}
                />
              </div>
            </div>
          ) : uploadStage === "done" ? (
            <div role="status" className="rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2.5 text-sm">
              ✓ Bacaan darah berjaya diekstrak dan dipaparkan dalam jadual di bawah.
            </div>
          ) : uploadStage === "error" ? (
            <div role="status" className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm">
              Proses belum selesai. Semak fail dan cuba tekan Baca semula.
            </div>
          ) : null}

          {duplicateFile ? (
            <Button type="button" variant="outline" className="h-10 w-fit rounded-xl" onClick={() => void upload(duplicateFile, true)}>
              Simpan sebagai pembetulan
            </Button>
          ) : null}

          {(data?.documents ?? []).length > 0 ? (
            <div className="grid gap-2.5 border-t border-border/70 pt-4">
              {(data?.documents ?? []).map((document) => {
                const count = (data?.observations ?? []).filter((obs) => obs.documentId === document.id).length
                return (
                  <article
                    key={document.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/75 bg-background/45 px-4 py-3"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <FileText className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold">{document.fileName}</h3>
                        <p className="text-xs text-muted-foreground">
                          {document.reportDate
                            ? formatDate(document.reportDate)
                            : formatDate(document.uploadedAt.slice(0, 10))}
                          {" · "}
                          {count} ujian
                          {" · "}
                          {statusLabel(document.reviewStatus)}
                        </p>
                        {showDiagnostics ? <DiagnosticDetails diagnostic={document.diagnostic} /> : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl"
                        onClick={() => void openDocument(document)}
                      >
                        <ExternalLink className="mr-1.5 size-3.5" />
                        Buka fail
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9 rounded-xl"
                        disabled={reading}
                        onClick={() => void reread(document)}
                      >
                        <RefreshCw className="mr-1.5 size-3.5" />
                        Baca semula
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-9 rounded-xl text-destructive hover:text-destructive"
                        disabled={reading}
                        onClick={() => setDeletingDoc(document)}
                      >
                        <Trash2 className="mr-1.5 size-3.5" />
                        Padam
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : data && ownLabs.length === 0 ? (
            <p className="text-sm leading-6 text-muted-foreground">{EMPTY}</p>
          ) : null}
        </section>
      ) : null}

      {showBloodTable ? (
        <BloodResultsTable
          rows={tableRows}
          documents={data?.documents ?? []}
          reading={reading}
          onEdit={(row) => {
            setAddingRow(false)
            setEditingRow(row)
          }}
          onAdd={() => {
            setEditingRow(null)
            setAddingRow(true)
          }}
          onConfirmAll={(docId) => void confirmAllPending(docId)}
          onRereadDocument={(doc) => void reread(doc)}
        />
      ) : null}

      {sections.includes("charts") ? (
        <section>
          <h2 className="font-heading text-2xl">Graf setiap parameter</h2>
          <div className="mt-3">
            <ParameterCharts series={parameterSeries(confirmed)} onOpen={(documentId) => {
              const document = data?.documents.find((item) => item.id === documentId)
              if (document) void openDocument(document)
            }} />
          </div>
        </section>
      ) : null}

      {sections.includes("analysis") ? (
        <section className="grid gap-3">
          <h2 className="font-heading text-2xl">Analisis AI</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            Analisis AI dijana daripada keputusan yang telah disahkan. Ia ialah penerangan pendidikan, bukan diagnosis atau arahan mengubah ubat/dialisis. Tip pemakanan perlu disemak bersama pasukan dialisis.
          </p>
          {live.summary.map((item) => <p key={item} className="rounded-2xl bg-card p-4 text-sm leading-6 ring-1 ring-foreground/10">{item}</p>)}
          {live.parameters.map((item) => (
            <article key={`${item.key}-${item.unit}`} className="rounded-2xl bg-card p-4 text-sm leading-6 ring-1 ring-foreground/10">
              <h3 className="font-heading text-xl">{item.label}</h3>
              <p className="mt-2">{item.explanation}</p>
              <p className="mt-2">{item.latest.label} {item.latest.value} {item.unit} pada {item.latest.takenOn}. {item.latest.refText ? `Julat tercetak: ${item.latest.refText}.` : "Julat makmal tidak tersimpan untuk bacaan ini."}</p>
              <p className="mt-2">{item.previous ? `Bacaan setanding sebelumnya ${item.previous.value} ${item.unit} pada ${item.previous.takenOn}.` : "Data belum cukup untuk mengatakan nilai ini naik atau turun."}</p>
              <p className="mt-2">{item.question}</p>
            </article>
          ))}
          <Button type="button" className="!h-12 w-fit" disabled={confirmed.length === 0 || analysing} onClick={() => void saveAnalysis()}>
            {analysing ? "Sedang menjana analisis AI…" : "Jana dan simpan analisis AI"}
          </Button>
          {analysing && analysisStage ? (
            <div role="status" aria-live="polite" className="rounded-2xl border border-primary/40 bg-primary/10 p-4">
              <div className="flex items-center justify-between gap-3"><p className="font-semibold">Analisis AI sedang berjalan</p><span className="animate-pulse text-xs text-primary">Diproses</span></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: analysisStage === "session" ? "20%" : analysisStage === "sending" ? "40%" : analysisStage === "analysing" ? "72%" : "90%" }} /></div>
              <ol className="mt-3 grid gap-2 text-sm">
                {[
                  ["session", "Sahkan sesi pesakit"],
                  ["sending", "Hantar keputusan yang disahkan"],
                  ["analysing", "AI (OpenRouter) menganalisis setiap parameter"],
                  ["saving", "Simpan analisis dan tip pemakanan"],
                ].map(([stage, label], index) => {
                  const stages = ["session", "sending", "analysing", "saving"]
                  const current = stages.indexOf(analysisStage)
                  return <li key={stage} className="flex items-center gap-2"><span className={index < current ? "text-primary" : stage === analysisStage ? "animate-pulse text-primary" : "text-muted-foreground"}>{index < current ? "✓" : stage === analysisStage ? "●" : "○"}</span><span className={stage === analysisStage ? "font-semibold" : "text-muted-foreground"}>{label}</span></li>
                })}
              </ol>
            </div>
          ) : null}
          {(data?.analyses ?? []).map((item) => {
            const body = item.body as { parameters?: Array<{ key?: string; label?: string; value?: number; unit?: string; date?: string; status?: string; interpretation?: string; foodTips?: string[]; followUp?: string }> }
            const aiParameters = item.version.startsWith("openrouter-") || item.version.startsWith("gemini-") ? body.parameters ?? [] : []
            return (
              <article key={item.id} className="rounded-2xl bg-muted p-4 text-sm leading-6">
                <p className="font-medium">Disimpan {formatDate(item.createdAt.slice(0, 10))} {item.createdAt.slice(11, 16)} · {item.version}</p>
                <p className="mt-2 whitespace-pre-wrap">{item.summary}</p>
                {aiParameters.map((parameter, index) => (
                  <div key={`${parameter.key ?? "parameter"}-${parameter.date ?? index}-${index}`} className="mt-3 rounded-xl border border-border bg-card p-3">
                    <p className="font-semibold">{parameter.label}: {parameter.value} {parameter.unit} · {parameter.date}</p>
                    <p className="mt-1">Status: {parameter.status?.replaceAll("_", " ")}</p>
                    <p className="mt-1">{parameter.interpretation}</p>
                    {parameter.foodTips?.map((tip, tipIndex) => <p key={tipIndex} className="mt-1">• {tip}</p>)}
                    {parameter.followUp ? <p className="mt-1 text-muted-foreground">Perbincangan: {parameter.followUp}</p> : null}
                  </div>
                ))}
                {item.safety.map((warning) => <p key={warning} className="mt-2 font-medium">{warning}</p>)}
              </article>
            )
          })}
          <p className="text-sm leading-6 text-muted-foreground">{live.disclaimer}</p>
        </section>
      ) : null}

      {sections.includes("diet") ? <DietEducation notes={live.diet} disclaimer={live.disclaimer} /> : null}

      <BloodEditDialog
        open={addingRow || editingRow != null}
        onOpenChange={(open) => {
          if (!open) {
            setAddingRow(false)
            setEditingRow(null)
          }
        }}
        mode={addingRow ? "add" : "edit"}
        initial={editInitial}
        onSave={saveEditedRow}
        onDelete={editingRow ? deleteEditedRow : undefined}
      />

      <Dialog open={deletingDoc != null} onOpenChange={(open) => { if (!open) setDeletingDoc(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Padam laporan makmal?</DialogTitle>
            <DialogDescription>
              Fail {deletingDoc?.fileName ?? ""} dan draf yang belum disahkan akan dipadam. Keputusan yang telah disahkan kekal dalam jadual rekod darah anda.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingDoc(null)}>Batal</Button>
            <Button variant="destructive" onClick={() => void confirmDeleteDocument()}>Padam laporan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function documentStatus(observations: LabObservation[], documentId: string) {
  const rows = observations.filter((item) => item.documentId === documentId)
  if (rows.length === 0 || rows.some((item) => item.status !== "disahkan" && item.value != null)) {
    return "perlu_semakan" as const
  }
  return "disahkan" as const
}

function statusLabel(status: LabDocument["reviewStatus"]) {
  return status === "disahkan" ? "Disahkan" : "Perlu semakan"
}

function subscribeDiagnostics() {
  return () => {}
}

function readDiagnostics() {
  const params = new URLSearchParams(window.location.search)
  return params.get("diagnostik") === "1" || window.localStorage.getItem("ppd.lab-diagnostics") === "1"
}

function DiagnosticDetails({ diagnostic }: { diagnostic: ExtractionDiagnostic | null }) {
  if (!diagnostic) return null
  return (
    <details className="mt-2">
      <summary className="min-h-10 cursor-pointer text-xs">Butiran teknikal</summary>
      <dl className="grid gap-1 text-xs leading-5 text-muted-foreground">
        <div>Kaedah: {diagnostic.method}. Model: {diagnostic.provider ?? "tiada"}. Peringkat: {diagnostic.stage}.</div>
        <div>Halaman: {diagnostic.pageCount ?? "tiada"}. Dibaca: {diagnostic.pagesRead}. Gagal: {diagnostic.pagesFailed}. Teks pilihan: {diagnostic.selectableText ? "ya" : "tidak"}.</div>
        <div>Panjang teks: {diagnostic.textLength}. Calon: {diagnostic.candidates}. Perlu semakan: {diagnostic.needsReview}. Masa: {diagnostic.durationMs} ms.</div>
        <div>Ralat: {diagnostic.errorCode ?? "tiada"}{diagnostic.errorMessage ? ` — ${diagnostic.errorMessage}` : ""}.</div>
        <div>Dokumen: {diagnostic.documentId ?? "belum dipaut"}. Percubaan: {diagnostic.attemptId}</div>
      </dl>
    </details>
  )
}

function mimeFromName(name: string) {
  const extension = name.split(".").pop()?.toLowerCase()
  if (extension === "pdf") return "application/pdf"
  if (extension === "png") return "image/png"
  return "image/jpeg"
}
