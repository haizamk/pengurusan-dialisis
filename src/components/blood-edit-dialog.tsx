"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import { ChoiceSelect } from "@/components/choice-select"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LAB_PARAMETERS, parseLabNumber } from "@/lib/lab-parse"
import { cn } from "@/lib/utils"

const STANDARD_UNIT_SUGGESTIONS: Record<string, string> = {
  hemoglobin: "g/dL",
  potassium: "mmol/L",
  phosphate: "mmol/L",
  calcium: "mmol/L",
  sodium: "mmol/L",
  albumin: "g/L",
  urea: "mmol/L",
  ureaPre: "mmol/L",
  ureaPost: "mmol/L",
  creatinine: "µmol/L",
  ferritin: "µg/L",
  tsat: "%",
  pth: "pmol/L",
  bicarbonate: "mmol/L",
}

export type BloodRowEditInitial = {
  id?: string
  originalName: string
  standardKey: string
  value: string
  unit: string
  refText: string
  takenOn: string
  abnormalFlag: string
  snippet?: string
  isManualBloodField?: boolean
}

export type BloodRowEditDraft = {
  originalName: string
  standardKey: string
  value: number
  unit: string
  refText: string
  takenOn: string
  abnormalFlag: string
}

type BloodEditDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "edit" | "add"
  initial: BloodRowEditInitial | null
  onSave: (draft: BloodRowEditDraft) => Promise<void>
  onDelete?: () => Promise<void>
}

export function BloodEditDialog({
  open,
  onOpenChange,
  mode,
  initial,
  onSave,
  onDelete,
}: BloodEditDialogProps) {
  const formKey = `${mode}:${initial?.id ?? "new"}:${open ? "open" : "closed"}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {mode === "add" ? "Tambah bacaan darah" : "Edit bacaan darah"}
          </DialogTitle>
          <DialogDescription>
            {mode === "add"
              ? "Masukkan keputusan ujian darah baharu untuk dipantau dalam jadual."
              : "Kemas kini nilai, unit, julat rujukan atau tarikh ujian."}
          </DialogDescription>
        </DialogHeader>
        {open && initial ? (
          <BloodEditForm
            key={formKey}
            mode={mode}
            initial={initial}
            onCancel={() => onOpenChange(false)}
            onSave={onSave}
            onDelete={onDelete}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function BloodEditForm({
  mode,
  initial,
  onCancel,
  onSave,
  onDelete,
}: {
  mode: "edit" | "add"
  initial: BloodRowEditInitial
  onCancel: () => void
  onSave: (draft: BloodRowEditDraft) => Promise<void>
  onDelete?: () => Promise<void>
}) {
  const [originalName, setOriginalName] = useState(initial.originalName)
  const [standardKey, setStandardKey] = useState(initial.standardKey)
  const [value, setValue] = useState(initial.value)
  const [unit, setUnit] = useState(initial.unit)
  const [refText, setRefText] = useState(initial.refText)
  const [takenOn, setTakenOn] = useState(initial.takenOn)
  const [abnormalFlag, setAbnormalFlag] = useState(initial.abnormalFlag)
  const [saving, setSaving] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  function handleParameterChange(nextKey: string) {
    setStandardKey(nextKey)
    const suggestedUnit = STANDARD_UNIT_SUGGESTIONS[nextKey]
    if (suggestedUnit && !unit.trim()) {
      setUnit(suggestedUnit)
    }
    if (!originalName.trim() && nextKey) {
      const label = LAB_PARAMETERS.find((item) => item.key === nextKey)?.label
      if (label) setOriginalName(label)
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!originalName.trim()) {
      toast.error("Nama ujian perlu diisi.")
      return
    }
    if (!value.trim()) {
      toast.error("Nilai keputusan perlu diisi.")
      return
    }
    const numericValue = parseLabNumber(value)
    if (numericValue == null || !Number.isFinite(numericValue)) {
      toast.error("Nilai keputusan bukan nombor yang sah.")
      return
    }
    if (!unit.trim()) {
      toast.error("Unit ujian perlu diisi.")
      return
    }
    if (!takenOn) {
      toast.error("Tarikh ujian perlu diisi.")
      return
    }

    setSaving(true)
    try {
      await onSave({
        originalName: originalName.trim(),
        standardKey,
        value: numericValue,
        unit: unit.trim(),
        refText: refText.trim(),
        takenOn,
        abnormalFlag,
      })
      onCancel()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan bacaan darah.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!onDelete) return
    setSaving(true)
    try {
      await onDelete()
      onCancel()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memadam bacaan darah.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
      {initial.snippet ? (
        <div className="rounded-xl border border-border/70 bg-muted/45 px-3 py-2 text-xs leading-5 text-muted-foreground">
          <span className="font-semibold text-foreground/85">Petikan laporan asal: </span>
          {initial.snippet}
        </div>
      ) : null}

      <div className="grid gap-2">
        <Label htmlFor="blood-edit-name">Nama ujian</Label>
        <Input
          id="blood-edit-name"
          className="h-11"
          value={originalName}
          placeholder="Contoh: Hemoglobin, Platelet, Glucose"
          disabled={initial.isManualBloodField || saving}
          onChange={(event) => setOriginalName(event.target.value)}
        />
      </div>

      {!initial.isManualBloodField ? (
        <div className="grid gap-2">
          <Label htmlFor="blood-edit-param">Parameter standard (pilihan)</Label>
          <ChoiceSelect
            id="blood-edit-param"
            value={standardKey}
            onChange={handleParameterChange}
            placeholder="Ujian umum / Lain-lain"
            options={[
              { value: "", label: "Ujian umum / Lain-lain" },
              ...LAB_PARAMETERS.map((item) => ({ value: item.key, label: item.label })),
            ]}
          />
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="blood-edit-value">Nilai</Label>
          <Input
            id="blood-edit-value"
            className="h-11 font-mono tabular-nums"
            inputMode="decimal"
            value={value}
            placeholder="Contoh: 11.4"
            disabled={saving}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="blood-edit-unit">Unit</Label>
          <Input
            id="blood-edit-unit"
            className="h-11"
            value={unit}
            placeholder="Contoh: g/dL, mmol/L"
            disabled={initial.isManualBloodField || saving}
            onChange={(event) => setUnit(event.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="blood-edit-ref">Julat rujukan</Label>
          <Input
            id="blood-edit-ref"
            className="h-11 font-mono text-xs tabular-nums"
            value={refText}
            placeholder="Contoh: 12.0 - 18.0"
            disabled={initial.isManualBloodField || saving}
            onChange={(event) => setRefText(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="blood-edit-date">Tarikh ujian</Label>
          <Input
            id="blood-edit-date"
            className="h-11"
            type="date"
            value={takenOn}
            disabled={initial.isManualBloodField || saving}
            onChange={(event) => setTakenOn(event.target.value)}
          />
        </div>
      </div>

      {!initial.isManualBloodField ? (
        <div className="grid gap-2">
          <span className="text-sm font-medium">Penanda</span>
          <div className="flex flex-wrap gap-2">
            {[
              { value: "", label: "Auto / Normal" },
              { value: "H", label: "Tinggi (H)" },
              { value: "L", label: "Rendah (L)" },
            ].map((option) => {
              const active = abnormalFlag.trim().toUpperCase() === option.value
              return (
                <button
                  key={option.label}
                  type="button"
                  disabled={saving}
                  onClick={() => setAbnormalFlag(option.value)}
                  className={cn(
                    "min-h-10 rounded-xl border px-3.5 text-xs font-semibold transition",
                    active
                      ? option.value === "H"
                        ? "border-rose-300/60 bg-rose-500/20 text-rose-200"
                        : option.value === "L"
                          ? "border-amber-300/60 bg-amber-500/20 text-amber-200"
                          : "border-primary/60 bg-primary/15 text-primary"
                      : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      <DialogFooter className="mt-1 items-center sm:justify-between">
        <div>
          {mode === "edit" && onDelete ? (
            confirmingDelete ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-10 rounded-xl"
                  disabled={saving}
                  onClick={() => void handleDelete()}
                >
                  Sahkan padam?
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-10 rounded-xl"
                  disabled={saving}
                  onClick={() => setConfirmingDelete(false)}
                >
                  Batal
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-10 rounded-xl text-destructive hover:text-destructive"
                disabled={saving}
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 className="mr-1.5 size-4" />
                Padam
              </Button>
            )
          ) : null}
        </div>
        <div className="flex w-full gap-2 sm:w-auto sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-10 flex-1 rounded-xl sm:flex-none"
            disabled={saving}
            onClick={onCancel}
          >
            Batal
          </Button>
          <Button
            type="submit"
            className="h-10 flex-1 rounded-xl sm:flex-none"
            disabled={saving}
          >
            {saving ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}
