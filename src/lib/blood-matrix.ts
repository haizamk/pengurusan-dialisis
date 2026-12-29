import { cleanParameterDisplayName, lookupLabParameterInfo } from "@/lib/lab-glossary"
import {
  evaluateReferenceStatus,
  formatDisplayUnit,
  normaliseLabUnit,
  qualitativeSnippetValue,
  type ReferenceStatus,
} from "@/lib/lab-parse"

export type MatrixInputRow = {
  id: string
  kind: "observation" | "manual_record"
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

export type MatrixCell<T extends MatrixInputRow> = {
  row: T
  refStatus: ReferenceStatus
  qualitative: string | null
}

export type BloodMatrixRow<T extends MatrixInputRow> = {
  key: string
  parameterId: string
  displayName: string
  category: string
  unitDisplay: string
  refTextClean: string
  isCore: boolean
  cells: Record<string, MatrixCell<T> | null>
  latestCell: MatrixCell<T> | null
  latestDate: string | null
  fallbackRow: T
}

export type BloodMatrixResult<T extends MatrixInputRow> = {
  dates: string[]
  totalDateCount: number
  rows: BloodMatrixRow<T>[]
}

const CORE_IDS = new Set([
  "hemoglobin",
  "potassium",
  "phosphate",
  "calcium",
  "corrected_calcium",
  "sodium",
  "albumin",
  "urea",
  "ureaPost",
  "urr",
  "creatinine",
  "ferritin",
  "tsat",
  "pth",
  "bicarbonate",
])

const FLOWSHEET_ORDER = [
  "hemoglobin",
  "potassium",
  "phosphate",
  "calcium",
  "corrected_calcium",
  "sodium",
  "albumin",
  "urea",
  "ureaPost",
  "urr",
  "creatinine",
  "ferritin",
  "tsat",
  "pth",
  "bicarbonate",
  "rcc",
  "pcv",
  "mcv",
  "mch",
  "mchc",
  "rdw",
  "platelet",
  "wcc",
  "neutrophils",
  "lymphocytes",
  "monocytes",
  "eosinophils",
  "basophils",
  "serum_iron",
  "tibc",
  "transferrin",
  "alp",
  "alt",
  "ast",
  "ggt",
  "bilirubin",
  "total_protein",
  "globulin",
  "glucose",
  "hba1c",
  "chloride",
  "uric_acid",
  "egfr",
  "ktv",
  "cholesterol",
  "hdl",
  "ldl",
  "non_hdl",
  "chol_hdl_ratio",
  "triglycerides",
  "crp",
  "hiv",
  "hbsag",
  "hcv",
]

const ORDER_INDEX = new Map<string, number>(
  FLOWSHEET_ORDER.map((id, idx) => [id, idx]),
)

const DISPLAY_LABEL_MAP: Record<string, string> = {
  hemoglobin: "Hemoglobin",
  potassium: "Kalium",
  phosphate: "Fosfat",
  calcium: "Kalsium",
  corrected_calcium: "Corrected Calcium",
  sodium: "Natrium",
  albumin: "Albumin",
  urea: "Urea",
  ureaPost: "Post Urea",
  urr: "URR",
  creatinine: "Kreatinin",
  ferritin: "Feritin",
  tsat: "TSAT",
  pth: "PTH",
  bicarbonate: "Bikarbonat",
  rcc: "Red Cell Count (RCC)",
  pcv: "Haematocrit (PCV)",
  mcv: "MCV",
  mch: "MCH",
  mchc: "MCHC",
  rdw: "RDW",
  platelet: "Platelet",
  wcc: "White Cell Count (WCC)",
  neutrophils: "Neutrophils",
  lymphocytes: "Lymphocytes",
  monocytes: "Monocytes",
  eosinophils: "Eosinophils",
  basophils: "Basophils",
  serum_iron: "Serum Iron",
  tibc: "Total Iron Binding Capacity",
  transferrin: "Transferrin",
  alp: "Alkaline Phosphatase (ALP)",
  alt: "SGPT / ALT",
  ast: "SGOT / AST",
  ggt: "GGT",
  bilirubin: "Bilirubin",
  total_protein: "Total Protein",
  globulin: "Globulin",
  glucose: "Glucose",
  hba1c: "HbA1c",
  chloride: "Chloride",
  uric_acid: "Uric Acid",
  egfr: "eGFR",
  ktv: "Kt/V",
  cholesterol: "Total Cholesterol",
  hdl: "HDL Cholesterol",
  ldl: "LDL Cholesterol",
  non_hdl: "non-HDL Cholesterol",
  chol_hdl_ratio: "Total / HDL Chol Ratio",
  triglycerides: "Triglycerides",
  crp: "CRP",
  hiv: "HIV Ag/Ab",
  hbsag: "HBs Antigen",
  hcv: "Hepatitis C Ab IgG",
}

function cleanRef(refText: string | null | undefined): string {
  const trimmed = (refText ?? "").trim()
  if (!trimmed) return ""
  return trimmed.replace(/^\((.+)\)$/, "$1").trim()
}

function rowQualityScore(row: MatrixInputRow): number {
  let score = 0
  if (row.value != null && Number.isFinite(row.value)) score += 100
  if (row.value == null && qualitativeSnippetValue(row.snippet) != null) score += 40
  if (row.status === "disahkan") score += 20
  if (row.kind === "observation") score += 10
  if (row.refText?.trim()) score += 4
  if (row.abnormalFlag?.trim()) score += 2
  return score
}

export function buildBloodMatrix<T extends MatrixInputRow>(
  rows: T[],
  maxDates = 3,
): BloodMatrixResult<T> {
  const allDatesSet = new Set<string>()
  for (const row of rows) {
    const d = row.takenOn.trim()
    if (d) allDatesSet.add(d)
  }
  const allDatesDesc = [...allDatesSet].sort((a, b) => b.localeCompare(a))
  const totalDateCount = allDatesDesc.length
  const dates = allDatesDesc.slice(0, Math.max(1, maxDates)).reverse()
  const dateSet = new Set(dates)

  if (dates.length === 0) {
    return { dates: [], totalDateCount: 0, rows: [] }
  }

  // First pass: check which base keys have genuinely distinct non-empty numeric units
  const numericUnitsByBase = new Map<string, Set<string>>()
  const annotated: Array<{
    row: T
    baseKey: string
    paramId: string
    category: string
    unitNorm: string
  }> = []

  for (const row of rows) {
    if (!dateSet.has(row.takenOn.trim())) continue
    const info = lookupLabParameterInfo(row.originalName, row.standardKey)
    const cleanName = cleanParameterDisplayName(row.originalName)
    const baseKey =
      info.id !== "custom"
        ? info.id
        : `custom:${cleanName.toLowerCase().replace(/\s+/g, " ")}`
    const unitNorm = row.unit?.trim() ? normaliseLabUnit(row.unit) : ""
    if (row.value != null && Number.isFinite(row.value) && unitNorm) {
      let set = numericUnitsByBase.get(baseKey)
      if (!set) {
        set = new Set<string>()
        numericUnitsByBase.set(baseKey, set)
      }
      set.add(unitNorm)
    }
    annotated.push({
      row,
      baseKey,
      paramId: info.id,
      category: info.category,
      unitNorm,
    })
  }

  type Group = {
    key: string
    paramId: string
    category: string
    unitNorm: string
    byDate: Map<string, T>
    fallbackRow: T
  }

  const groups = new Map<string, Group>()
  for (const item of annotated) {
    const unitVariants = numericUnitsByBase.get(item.baseKey)
    const hasMultipleUnits = (unitVariants?.size ?? 0) > 1
    let resolvedUnit = item.unitNorm
    if (hasMultipleUnits && !resolvedUnit && unitVariants) {
      resolvedUnit = [...unitVariants][0] ?? ""
    }
    const groupKey = hasMultipleUnits && resolvedUnit
      ? `${item.baseKey}|${resolvedUnit}`
      : item.baseKey

    let group = groups.get(groupKey)
    if (!group) {
      group = {
        key: groupKey,
        paramId: item.paramId,
        category: item.category,
        unitNorm: resolvedUnit,
        byDate: new Map<string, T>(),
        fallbackRow: item.row,
      }
      groups.set(groupKey, group)
    } else if (rowQualityScore(item.row) > rowQualityScore(group.fallbackRow)) {
      group.fallbackRow = item.row
    }

    const d = item.row.takenOn.trim()
    const existing = group.byDate.get(d)
    if (!existing || rowQualityScore(item.row) > rowQualityScore(existing)) {
      group.byDate.set(d, item.row)
    }
  }

  const resultRows: BloodMatrixRow<T>[] = []
  for (const group of groups.values()) {
    const cells: Record<string, MatrixCell<T> | null> = {}
    let latestCell: MatrixCell<T> | null = null
    let latestDate: string | null = null
    let latestUnit = ""
    let latestRef = ""

    for (const date of dates) {
      const candidate = group.byDate.get(date)
      if (!candidate) {
        cells[date] = null
        continue
      }
      const qualitative = candidate.value == null ? qualitativeSnippetValue(candidate.snippet) : null
      if (candidate.value == null && qualitative == null) {
        cells[date] = null
        continue
      }
      const refStatus = evaluateReferenceStatus(
        candidate.value,
        candidate.refText,
        candidate.abnormalFlag,
      )
      const cell: MatrixCell<T> = { row: candidate, refStatus, qualitative }
      cells[date] = cell
      latestCell = cell
      latestDate = date
      if (candidate.unit?.trim()) latestUnit = formatDisplayUnit(candidate.unit)
      const cleanedRef = cleanRef(candidate.refText)
      if (cleanedRef) latestRef = cleanedRef
    }

    if (!latestUnit && group.fallbackRow.unit?.trim()) {
      latestUnit = formatDisplayUnit(group.fallbackRow.unit)
    }
    if (!latestRef) {
      latestRef = cleanRef(group.fallbackRow.refText)
    }

    const baseName =
      group.paramId !== "custom" && DISPLAY_LABEL_MAP[group.paramId]
        ? DISPLAY_LABEL_MAP[group.paramId]
        : cleanParameterDisplayName(group.fallbackRow.originalName)
    const unitVariants = numericUnitsByBase.get(group.paramId)
    const displayName =
      (unitVariants?.size ?? 0) > 1 && latestUnit
        ? `${baseName} (${latestUnit})`
        : baseName

    resultRows.push({
      key: group.key,
      parameterId: group.paramId,
      displayName,
      category: group.category,
      unitDisplay: latestUnit,
      refTextClean: latestRef,
      isCore: CORE_IDS.has(group.paramId),
      cells,
      latestCell,
      latestDate,
      fallbackRow: group.fallbackRow,
    })
  }

  resultRows.sort((a, b) => {
    const aIdx = ORDER_INDEX.get(a.parameterId) ?? 999
    const bIdx = ORDER_INDEX.get(b.parameterId) ?? 999
    if (aIdx !== bIdx) return aIdx - bIdx
    return a.displayName.localeCompare(b.displayName)
  })

  return {
    dates,
    totalDateCount,
    rows: resultRows,
  }
}
