export type ParsedObservation = {
  originalName: string
  standardKey: string | null
  value: number | null
  unit: string | null
  refText: string | null
  abnormalFlag: string | null
  uncertain: boolean
  snippet: string
}

export type ExtractionStatus = "tiada_teks" | "separa" | "terbaca" | "gagal"

export type ParsedReport = {
  reportDate: string | null
  dateUncertain: boolean
  observations: ParsedObservation[]
}

type CatalogueItem = {
  key: string
  label: string
  pattern: RegExp
  units: string[]
}

export const LAB_PARAMETERS: { key: string; label: string }[] = [
  { key: "hemoglobin", label: "Hemoglobin" },
  { key: "potassium", label: "Kalium" },
  { key: "phosphate", label: "Fosfat" },
  { key: "calcium", label: "Kalsium" },
  { key: "sodium", label: "Natrium" },
  { key: "albumin", label: "Albumin" },
  { key: "urea", label: "Urea" },
  { key: "ureaPre", label: "Urea (Pra)" },
  { key: "ureaPost", label: "Urea (Pasca)" },
  { key: "urr", label: "URR (Urea Reduction Rate)" },
  { key: "creatinine", label: "Kreatinin" },
  { key: "ferritin", label: "Feritin" },
  { key: "tsat", label: "TSAT" },
  { key: "pth", label: "PTH" },
  { key: "bicarbonate", label: "Bikarbonat" },
  { key: "hba1c", label: "HbA1c" },
]

const CATALOGUE: CatalogueItem[] = [
  { key: "hemoglobin", label: "Hemoglobin", pattern: /^(hb|hgb|hemoglobin|haemoglobin)$/i, units: ["g/dl", "g/l"] },
  { key: "potassium", label: "Kalium", pattern: /^(k|k\+|potassium|kalium)$/i, units: ["mmol/l", "meq/l"] },
  { key: "phosphate", label: "Fosfat", pattern: /^(po4|phosphate|fosfat|phosphorus|fosforus)$/i, units: ["mmol/l", "mg/dl"] },
  { key: "calcium", label: "Kalsium", pattern: /^(ca|calcium|kalsium)$/i, units: ["mmol/l", "mg/dl"] },
  { key: "sodium", label: "Natrium", pattern: /^(na|na\+|sodium|natrium)$/i, units: ["mmol/l"] },
  { key: "albumin", label: "Albumin", pattern: /^(albumin|alb)$/i, units: ["g/l", "g/dl"] },
  { key: "urea", label: "Urea", pattern: /^(urea|bun)$/i, units: ["mmol/l", "mg/dl"] },
  { key: "urr", label: "URR", pattern: /^(urr)$/i, units: ["%"] },
  { key: "creatinine", label: "Kreatinin", pattern: /^(creatinine|kreatinin|creat)$/i, units: ["umol/l", "µmol/l", "μmol/l", "mg/dl"] },
  { key: "ferritin", label: "Feritin", pattern: /^(ferritin|feritin)$/i, units: ["ug/l", "µg/l", "μg/l", "ng/ml"] },
  { key: "tsat", label: "TSAT", pattern: /^(tsat)$/i, units: ["%"] },
  { key: "pth", label: "PTH", pattern: /^(pth|ipth)$/i, units: ["pmol/l", "pg/ml"] },
  { key: "bicarbonate", label: "Bikarbonat", pattern: /^(hco3|bicarbonate|bikarbonat)$/i, units: ["mmol/l"] },
  { key: "hba1c", label: "HbA1c", pattern: /^(hba1c)$/i, units: ["%"] },
]

const UNIT_PATTERN =
  /(?<![A-Za-z0-9µμ])(g\s*\/\s*dl|g\s*\/\s*l|mmol\s*\/\s*l|mg\s*\/\s*dl|µmol\s*\/\s*l|μmol\s*\/\s*l|umol\s*\/\s*l|µg\s*\/\s*l|μg\s*\/\s*l|ug\s*\/\s*l|ng\s*\/\s*ml|pmol\s*\/\s*l|pg\s*\/\s*ml|meq\s*\/\s*l|%)(?![A-Za-z0-9µμ])/i

const NUMBER_PATTERN = /[-+]?\d+(?:[.,]\d+)?(?:[eE][-+]?\d+)?/g
const RANGE_PATTERN = /(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)/

function normaliseUnit(unit: string) {
  return unit.replace(/\s+/g, "").replace("μ", "µ").toLowerCase()
}

function parseNumber(token: string) {
  const trimmed = token.trim()
  if (/^[-+]?\d{1,3}(?:,\d{3})+$/.test(trimmed)) {
    const value = Number(trimmed.replace(/,/g, ""))
    return Number.isFinite(value) ? value : null
  }
  const normalised = trimmed.includes(",") && !trimmed.includes(".") ? trimmed.replace(",", ".") : trimmed.replace(/,/g, "")
  const value = Number(normalised)
  return Number.isFinite(value) ? value : null
}

const MONTH_INDEX: Record<string, string> = {
  jan: "01", january: "01", januari: "01",
  feb: "02", february: "02", februari: "02",
  mar: "03", march: "03", mac: "03",
  apr: "04", april: "04",
  may: "05", mei: "05",
  jun: "06", june: "06",
  jul: "07", july: "07", julai: "07",
  aug: "08", august: "08", ogos: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10", okt: "10", oktober: "10",
  nov: "11", november: "11",
  dec: "12", december: "12", dis: "12", disember: "12",
}

function validIsoDate(year: string, month: string, day: string): string | null {
  const m = month.padStart(2, "0")
  const d = day.padStart(2, "0")
  const iso = `${year}-${m}-${d}`
  const parsed = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== iso) return null
  return iso
}

function canonicalUnit(unit: string) {
  const value = normaliseUnit(unit)
  if (value === "umol/l") return "µmol/l"
  if (value === "ug/l") return "µg/l"
  return value
}

function findCatalogue(line: string) {
  if (/urea reduction rat(e|io)|\burr\b/i.test(line)) {
    return CATALOGUE.find((item) => item.key === "urr") ?? null
  }
  if (/hba1c|glycated\s+ha?emoglobin/i.test(line)) {
    return CATALOGUE.find((item) => item.key === "hba1c") ?? null
  }
  const tokens = line
    .replace(/[()[\],:]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
  const hits = CATALOGUE.filter((item) => tokens.some((token) => item.pattern.test(token.replace(/\+/g, "+"))))
  const phraseHits = CATALOGUE.filter((item) => {
    if (item.key !== "tsat") return false
    return /transferrin saturation|ketepuan transferin|%\s*saturation|iron saturation/i.test(line)
  })
  const combined = [...hits, ...phraseHits.filter((item) => !hits.includes(item))]
  return combined.length === 1 ? combined[0] : combined.length > 1 ? "ambiguous" : null
}

const DISPLAY_UNIT_MAP: Record<string, string> = {
  "g/dl": "g/dL",
  "g/l": "g/L",
  "mmol/l": "mmol/L",
  "mg/dl": "mg/dL",
  "µmol/l": "µmol/L",
  "umol/l": "µmol/L",
  "µg/l": "µg/L",
  "ug/l": "µg/L",
  "ng/ml": "ng/mL",
  "pmol/l": "pmol/L",
  "pg/ml": "pg/mL",
  "meq/l": "mEq/L",
  "u/l": "U/L",
  fl: "fL",
  "10^3/ul": "10^3/µL",
  "10^3/µl": "10^3/µL",
  "10^6/ul": "10^6/µL",
  "10^6/µl": "10^6/µL",
  "%": "%",
}

export function formatDisplayUnit(unit: string | null | undefined): string {
  const trimmed = (unit ?? "").trim()
  if (!trimmed) return ""
  const key = normaliseUnit(trimmed)
  return DISPLAY_UNIT_MAP[key] ?? trimmed
}

export type ReferenceStatus = "tinggi" | "rendah" | "normal" | "tiada"

export function evaluateReferenceStatus(
  value: number | null,
  refText: string | null | undefined,
  abnormalFlag: string | null | undefined,
): ReferenceStatus {
  const flag = (abnormalFlag ?? "").trim()
  if (/^(h|high|tinggi|\+)$/i.test(flag)) return "tinggi"
  if (/^(l|low|rendah|-)$/i.test(flag)) return "rendah"

  if (value == null || !Number.isFinite(value)) return "tiada"
  const ref = (refText ?? "").trim()
  if (!ref) return "tiada"

  const rangeMatch = ref.match(/(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)/)
  if (rangeMatch) {
    const low = parseNumber(rangeMatch[1])
    const high = parseNumber(rangeMatch[2])
    if (low != null && high != null && low <= high) {
      if (value < low) return "rendah"
      if (value > high) return "tinggi"
      return "normal"
    }
  }

  const upperMatch = ref.match(/(<=|≤|<)\s*(\d+(?:[.,]\d+)?)/)
  if (upperMatch) {
    const bound = parseNumber(upperMatch[2])
    if (bound != null) {
      const op = upperMatch[1]
      if (op === "<" ? value >= bound : value > bound) return "tinggi"
      return "normal"
    }
  }

  const lowerMatch = ref.match(/(>=|≥|>)\s*(\d+(?:[.,]\d+)?)/)
  if (lowerMatch) {
    const bound = parseNumber(lowerMatch[2])
    if (bound != null) {
      const op = lowerMatch[1]
      if (op === ">" ? value <= bound : value < bound) return "rendah"
      return "normal"
    }
  }

  return "tiada"
}

export function qualitativeSnippetValue(snippet: string | null | undefined): string | null {
  const raw = (snippet ?? "").trim()
  if (!raw) return null
  const withoutParens = raw.replace(/\([^)]*\)/g, " ")
  const qualitative = withoutParens.match(
    /\b(non[- ]?reactive|reactive|not detected|detected|negative|positive|normal)\b/i,
  )
  if (qualitative) {
    return qualitative[1]
      .replace(/\s+/g, " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
  }
  const inequality = withoutParens.match(/(<=|>=|<|>|≤|≥)\s*[-+]?\d+(?:[.,]\d+)?/)
  if (inequality) {
    return inequality[0].replace(/\s+/g, "")
  }
  return null
}

export function normaliseLabUnit(unit: string) {
  return canonicalUnit(unit.trim())
}

export function catalogueForName(name: string) {
  const match = findCatalogue(name)
  return match && match !== "ambiguous" ? match : null
}

export function parseLabNumber(token: string) {
  return parseNumber(token)
}

export function unitAppearsInText(text: string, unit: string) {
  const compact = (value: string) => normaliseUnit(value).replaceAll("µ", "u").replaceAll("μ", "u")
  return compact(text).includes(compact(unit))
}

export function parseLabText(text: string): ParsedReport {
  const prepared = text
    .replace(/([A-Za-zµμ%])(?=\d)/g, (_match: string, letter: string, offset: number, source: string) => {
      const previous = source[offset - 1] ?? ""
      if ((letter === "e" || letter === "E") && /\d/.test(previous)) return letter
      return `${letter} `
    })
    .replace(/(\d)(?=[A-Za-zµμ%])/g, (_match: string, digit: string, offset: number, source: string) => {
      const next = source[offset + digit.length] ?? ""
      const exponent = source.slice(offset + digit.length + 1, offset + digit.length + 3)
      if ((next === "e" || next === "E") && /^[+-]?\d/.test(exponent)) return digit
      return `${digit} `
    })
  const lines = prepared
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const dates = lines.flatMap((line) => {
    const found: string[] = []
    for (const iso of line.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) {
      const valid = validIsoDate(iso[1], iso[2], iso[3])
      if (valid) found.push(valid)
    }
    for (const dmy of line.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/g)) {
      const valid = validIsoDate(dmy[3], dmy[2], dmy[1])
      if (valid) found.push(valid)
    }
    for (const named of line.matchAll(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(20\d{2})\b/g)) {
      const month = MONTH_INDEX[named[2].toLowerCase()]
      if (!month) continue
      const valid = validIsoDate(named[3], month, named[1])
      if (valid) found.push(valid)
    }
    return found
  })
  const uniqueDates = [...new Set(dates)]
  const observations: ParsedObservation[] = []
  const seen = new Set<string>()

  for (const line of lines) {
    const match = findCatalogue(line)
    if (!match || match === "ambiguous") {
      if (match === "ambiguous") {
        seen.add(line)
        observations.push({
          originalName: line.slice(0, 80),
          standardKey: null,
          value: null,
          unit: null,
          refText: null,
          abnormalFlag: null,
          uncertain: true,
          snippet: line,
        })
      }
      continue
    }
    seen.add(line)
    const range = line.match(RANGE_PATTERN)
    const withoutRange = range ? line.replace(range[0], " ") : line
    const numbers = [...withoutRange.matchAll(NUMBER_PATTERN)].map((item) => parseNumber(item[0])).filter((item): item is number => item != null)
    const unitMatch = line.match(UNIT_PATTERN)
    const unit = unitMatch ? canonicalUnit(unitMatch[1]) : null
    const withoutUnit = unitMatch ? line.replace(unitMatch[0], " ") : line
    const flagMatch = withoutUnit.match(/(?:^|\s)(H|L|High|Low|Tinggi|Rendah)(?:\s|$)/)
    const flag = flagMatch ? flagMatch[1] : null
    const bounded = /(?:<=|>=|<|>|≤|≥)\s*[-+]?\d/.test(withoutRange)
    const unitAllowed = unit != null && match.units.some((item) => normaliseUnit(item).replaceAll("µ", "u").replaceAll("μ", "u") === normaliseUnit(unit).replaceAll("µ", "u").replaceAll("μ", "u"))
    const certain = numbers.length === 1 && unitAllowed && !bounded
    observations.push({
      originalName: match.label,
      standardKey: certain ? match.key : null,
      value: certain ? numbers[0] : null,
      unit: certain ? unit : unit,
      refText: range ? range[0].replace(/\s+/g, " ") : null,
      abnormalFlag: certain ? flag : null,
      uncertain: !certain,
      snippet: line,
    })
  }

  for (const line of lines) {
    if (seen.has(line) || !UNIT_PATTERN.test(line)) continue
    const range = line.match(RANGE_PATTERN)
    const withoutRange = range ? line.replace(range[0], " ") : line
    const numbers = [...withoutRange.matchAll(NUMBER_PATTERN)].map((item) => parseNumber(item[0])).filter((item): item is number => item != null)
    const bounded = /(?:<=|>=|<|>|≤|≥)\s*[-+]?\d/.test(withoutRange)
    const unitMatch = line.match(UNIT_PATTERN)
    observations.push({
      originalName: line.slice(0, 80),
      standardKey: null,
      value: numbers.length === 1 && !bounded ? numbers[0] : null,
      unit: unitMatch ? canonicalUnit(unitMatch[1]) : null,
      refText: range ? range[0].replace(/\s+/g, " ") : null,
      abnormalFlag: null,
      uncertain: true,
      snippet: line,
    })
  }

  return {
    reportDate: uniqueDates.length === 1 ? uniqueDates[0] : null,
    dateUncertain: uniqueDates.length !== 1,
    observations,
  }
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47]
const JPEG_MAGIC = [0xff, 0xd8, 0xff]

export const MAX_LAB_FILE_BYTES = 20 * 1024 * 1024

export function labFileKind(file: { name: string; type: string }, bytes: Uint8Array) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  const head = bytes.subarray(0, 4)
  const starts = (magic: number[]) => magic.every((value, index) => head[index] === value)
  if (starts(PDF_MAGIC) && (extension === "pdf" || file.type === "application/pdf")) return "pdf" as const
  if (starts(PNG_MAGIC) && (extension === "png" || file.type === "image/png")) return "png" as const
  if (starts(JPEG_MAGIC) && (extension === "jpg" || extension === "jpeg" || file.type === "image/jpeg" || file.type === "image/jpg")) return "jpeg" as const
  return null
}

export function validateLabFile(file: { name: string; type: string; size: number }, bytes: Uint8Array) {
  if (file.size <= 0 || file.size > MAX_LAB_FILE_BYTES || file.size !== bytes.length) return "Saiz fail mesti antara 1 bait dan 20 MB."
  if (!labFileKind(file, bytes)) return "Hanya PDF, JPG atau PNG yang sepadan dengan kandungannya diterima."
  return null
}
