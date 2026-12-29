import assert from "node:assert/strict"
import test from "node:test"
import { buildLabAnalysis, filterByRange, parameterSeries, sharedPrintedRange, type ConfirmedResult } from "./lab-analysis"
import { MAX_LAB_FILE_BYTES, parseLabText, validateLabFile } from "./lab-parse"

const report = `
Tarikh: 12/03/2026
Hemoglobin 10.4 g/dL 10.0 - 12.0
Potassium 6.8 mmol/L H
Phosphate 1.92 mmol/L
Albumin
Creatinine 640
Calcium 2.31 mmol/L (2.10-2.54)
`

test("ekstrak hanya baris yang nama, nilai dan unitnya jelas", () => {
  const parsed = parseLabText(report)
  assert.equal(parsed.reportDate, "2026-03-12")
  const hb = parsed.observations.find((item) => item.standardKey === "hemoglobin")
  assert.equal(hb?.value, 10.4)
  assert.equal(hb?.unit, "g/dl")
  assert.match(hb?.refText ?? "", /10.0/)
  const potassium = parsed.observations.find((item) => item.originalName === "Kalium")
  assert.equal(potassium?.value, 6.8)
  assert.equal(potassium?.uncertain, false)
  assert.equal(potassium?.abnormalFlag, "H")
  assert.equal(parsed.observations.find((item) => item.standardKey === "hemoglobin")?.abnormalFlag, null)
})

test("nilai atau unit yang tidak lengkap ditanda tidak pasti dan tidak diteka", () => {
  const parsed = parseLabText(report)
  const albumin = parsed.observations.find((item) => item.originalName === "Albumin")
  const creatinine = parsed.observations.find((item) => item.originalName === "Kreatinin")
  assert.equal(albumin?.uncertain, true)
  assert.equal(albumin?.value, null)
  assert.equal(creatinine?.value, null)
  assert.equal(creatinine?.uncertain, true)
})

test("ketidaksamaan, tanda negatif, dan notasi sains tidak diubah menjadi tekaan", () => {
  const parsed = parseLabText("Tarikh: 2026-03-12\nPotassium <5.5 mmol/L\nPotassium -2.5 mmol/L\nFerritin 1.25e2 ng/ml\nHemoglobin 10.4 9.8 g/dL\nGlukosa 5.6 mmol/L\nHemoglobin 10,4 g/dL")
  const bounded = parsed.observations.find((item) => item.snippet.includes("<5.5"))
  assert.equal(bounded?.value, null)
  assert.equal(bounded?.uncertain, true)
  assert.match(bounded?.snippet ?? "", /</)
  const negative = parsed.observations.find((item) => item.snippet.includes("-2.5"))
  assert.equal(negative?.value, -2.5)
  assert.equal(negative?.unit, "mmol/l")
  const ferritin = parsed.observations.find((item) => item.standardKey === "ferritin")
  assert.equal(ferritin?.value, 125)
  assert.equal(ferritin?.unit, "ng/ml")
  const doubled = parsed.observations.find((item) => item.snippet.includes("10.4 9.8"))
  assert.equal(doubled?.value, null)
  const glucose = parsed.observations.find((item) => item.snippet.toLowerCase().includes("glukosa"))
  assert.equal(glucose?.standardKey, null)
  assert.equal(glucose?.value, 5.6)
  assert.equal(glucose?.uncertain, true)
  const comma = parsed.observations.find((item) => item.snippet.includes("10,4"))
  assert.equal(comma?.value, 10.4)
  assert.equal(comma?.unit, "g/dl")
})

test("nombor pada baris lain tidak digabung dengan nama ujian", () => {
  const parsed = parseLabText("Hemoglobin\n10.4 g/dL")
  assert.equal(parsed.observations.find((item) => item.originalName === "Hemoglobin")?.value, null)
  const loose = parsed.observations.find((item) => item.snippet.includes("10.4"))
  assert.equal(loose?.standardKey, null)
  assert.equal(loose?.uncertain, true)
})

test("fail ditolak jika sambungan tidak sepadan dengan kandungan", () => {
  const error = validateLabFile(
    { name: "laporan.pdf", type: "application/pdf", size: 4 },
    new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
  )
  assert.match(error ?? "", /PDF, JPG atau PNG/)
  assert.equal(validateLabFile({ name: "a.pdf", type: "application/pdf", size: 4 }, new Uint8Array([0x25, 0x50, 0x44, 0x46])), null)
  assert.equal(validateLabFile({ name: "imbasan.pdf", type: "application/octet-stream", size: 4 }, new Uint8Array([0x25, 0x50, 0x44, 0x46])), null)
  assert.match(validateLabFile({ name: "salah.pdf", type: "application/pdf", size: 8 }, new Uint8Array([0x25, 0x50, 0x44, 0x46])) ?? "", /8 MB|1 bait/)
})

test("siri carta tidak mengisi nilai kosong sebagai sifar dan tidak mencampur unit", () => {
  const results: ConfirmedResult[] = [
    { standardKey: "hemoglobin", label: "Hemoglobin", takenOn: "2026-01-01", value: 9.5, unit: "g/dl", refText: null, source: "disahkan" },
    { standardKey: "hemoglobin", label: "Hemoglobin", takenOn: "2026-04-01", value: 10.2, unit: "g/dl", refText: null, source: "disahkan" },
    { standardKey: "hemoglobin", label: "Hemoglobin", takenOn: "2026-04-02", value: 102, unit: "g/l", refText: null, source: "disahkan" },
  ]
  const series = parameterSeries(results)
  assert.equal(series.length, 2)
  const gdl = series.find((item) => item.unit === "g/dl")
  assert.deepEqual(gdl?.points.map((point) => point.value), [9.5, 10.2])
  assert.equal(gdl?.points.some((point) => point.value === 0), false)
})

test("analisis hanya memetik rekod yang diberi dan tidak menetapkan ubat", () => {
  const report = buildLabAnalysis([
    { standardKey: "potassium", label: "Kalium", takenOn: "2026-03-12", value: 6.8, unit: "mmol/l", refText: "3.5 - 5.5", source: "disahkan" },
    { standardKey: "phosphate", label: "Fosfat", takenOn: "2026-03-12", value: 1.92, unit: "mmol/l", refText: null, source: "disahkan" },
    { standardKey: "albumin", label: "Albumin", takenOn: "2026-03-12", value: 32, unit: "g/l", refText: null, source: "manual" },
  ], "2026-03-13T00:00:00.000Z")
  const text = JSON.stringify(report)
  assert.match(text, /6\.8/)
  assert.match(text, /2026-03-12/)
  assert.match(text, /Hubungi pasukan dialisis/)
  assert.doesNotMatch(text, /ambil \d+ mg|hentikan pengikat|ubah dialisis/i)
  assert.match(report.diet.map((item) => item.limit).join(" "), /Jangan mulakan|suplemen|pengikat fosfat/)
  assert.equal(report.parameters.find((item) => item.key === "potassium")?.previous, null)
})

test("teks yang melekat masih dibaca tanpa meneka unit yang tiada", () => {
  const parsed = parseLabText("Hemoglobin10.4g/dL\nCreatinine640")
  assert.equal(parsed.observations.find((item) => item.standardKey === "hemoglobin")?.value, 10.4)
  assert.equal(parsed.observations.find((item) => item.originalName === "Kreatinin")?.value, null)
})

test("julat bercampur tidak dijadikan satu jalur", () => {
  assert.equal(sharedPrintedRange([{ refText: "10.0 - 12.0" }, { refText: "11 - 13" }]), null)
  assert.deepEqual(sharedPrintedRange([{ refText: "10.0 - 12.0" }, { refText: "10.0-12.0" }]), { low: 10, high: 12 })
})

test("penapis tarikh tidak mencipta titik palsu", () => {
  const points = [{ takenOn: "2025-01-01" }, { takenOn: "2026-03-01" }]
  const filtered = filterByRange(points, "3m", "2026-04-01")
  assert.deepEqual(filtered, [{ takenOn: "2026-03-01" }])
})


test("menerima PDF sehingga 20 MB dan menolak fail melebihi had", () => {
  assert.equal(MAX_LAB_FILE_BYTES, 20 * 1024 * 1024)
  const bytes = new Uint8Array(MAX_LAB_FILE_BYTES)
  bytes.set([0x25, 0x50, 0x44, 0x46])
  assert.equal(validateLabFile({ name: "laporan.pdf", type: "application/pdf", size: bytes.length }, bytes), null)
  assert.match(validateLabFile({ name: "laporan.pdf", type: "application/pdf", size: bytes.length + 1 }, bytes) ?? "", /20 MB/)
})

test("koma ribu Malaysia, koma perpuluhan, tarikh tidak sah, dan nama bulan diproses dengan tepat", () => {
  const parsed = parseLabText("Tarikh: 12 Mar 2026\nCreatinine 1,050 µmol/L\nFerritin 1,200 ng/ml\nHemoglobin 10,4 g/dL")
  assert.equal(parsed.reportDate, "2026-03-12")
  assert.equal(parsed.observations.find((item) => item.standardKey === "creatinine")?.value, 1050)
  assert.equal(parsed.observations.find((item) => item.standardKey === "ferritin")?.value, 1200)
  assert.equal(parsed.observations.find((item) => item.standardKey === "hemoglobin")?.value, 10.4)

  const invalidDate = parseLabText("Tarikh: 15/25/2026\nHemoglobin 10.4 g/dL")
  assert.equal(invalidDate.reportDate, null)
})

test("formatDisplayUnit, evaluateReferenceStatus, qualitativeSnippetValue, dan % Saturation berfungsi dengan tepat", async () => {
  const { catalogueForName, evaluateReferenceStatus, formatDisplayUnit, qualitativeSnippetValue } = await import("./lab-parse")
  assert.equal(formatDisplayUnit("g/dl"), "g/dL")
  assert.equal(formatDisplayUnit("mmol/l"), "mmol/L")
  assert.equal(formatDisplayUnit("µmol/l"), "µmol/L")
  assert.equal(formatDisplayUnit("10^3/ul"), "10^3/µL")
  assert.equal(formatDisplayUnit("fl"), "fL")
  assert.equal(formatDisplayUnit("u/l"), "U/L")

  assert.equal(evaluateReferenceStatus(11.4, "(12.0 - 18.0)", "L"), "rendah")
  assert.equal(evaluateReferenceStatus(6.1, "(3.5 - 5.1)", null), "tinggi")
  assert.equal(evaluateReferenceStatus(45, "(35 - 52)", null), "normal")
  assert.equal(evaluateReferenceStatus(10.4, "(5.8 -34.5)", null), "normal")
  assert.equal(evaluateReferenceStatus(9, "(<50)", null), "normal")
  assert.equal(evaluateReferenceStatus(50, "(<50)", null), "tinggi")
  assert.equal(evaluateReferenceStatus(65, "(>60)", null), "normal")
  assert.equal(evaluateReferenceStatus(60, "(>60)", null), "rendah")
  assert.equal(evaluateReferenceStatus(10, null, "H"), "tinggi")
  assert.equal(evaluateReferenceStatus(10, null, null), "tiada")

  assert.equal(qualitativeSnippetValue("Halaman 3: HIV Ag/Ab | 爱滋病毒检验 Non Reactive | | (ECLIA)"), "Non Reactive")
  assert.equal(qualitativeSnippetValue("Halaman 1: Potassium <5.5 mmol/L"), "<5.5")
  assert.equal(qualitativeSnippetValue("Halaman 1: SGPT / ALT | 9 | U/L (<50)"), null)

  assert.equal(catalogueForName("% Saturation")?.key, "tsat")
  assert.equal(catalogueForName("Iron Saturation")?.key, "tsat")
})

test("pendua 3x Oktober dan 2x April serta nama dwibahasa | 中文 diruntuhkan ke satu siri dan satu titik setiap tarikh", async () => {
  const { mergeConfirmed, observationsToConfirmed } = await import("./lab-analysis")
  const makeObs = (originalName: string, takenOn: string, value: number, unit: string, documentId: string) => ({
    originalName,
    standardKey: null,
    value,
    unit,
    refText: "(2.00 - 3.60)",
    abnormalFlag: null,
    uncertain: false,
    snippet: `${originalName} ${value} ${unit}`,
    takenOn,
    source: "disahkan" as const,
    status: "disahkan" as const,
    documentId,
  })
  const extracted = observationsToConfirmed([
    makeObs("Transferrin", "2026-04-09", 1.99, "g/l", "doc-apr"),
    makeObs("Transferrin", "2026-04-09", 1.99, "g/l", "doc-apr"),
    makeObs("Transferrin", "2026-07-09", 1.85, "g/l", "doc-jul"),
    makeObs("Transferrin | 铁传递蛋白", "2026-10-01", 1.7, "g/l", "doc-oct"),
    makeObs("Transferrin | 铁传递蛋白", "2026-10-01", 1.7, "g/l", "doc-oct"),
    makeObs("Transferrin | 铁传递蛋白", "2026-10-01", 1.7, "g/l", "doc-oct"),
  ])
  const merged = mergeConfirmed(extracted, [])
  const series = parameterSeries(merged)
  assert.equal(series.length, 1)
  assert.equal(series[0]?.key, "transferrin")
  assert.equal(series[0]?.label, "Transferrin")
  assert.equal(series[0]?.unit, "g/l")
  assert.deepEqual(
    series[0]?.points.map((point) => ({ takenOn: point.takenOn, value: point.value })),
    [
      { takenOn: "2026-04-09", value: 1.99 },
      { takenOn: "2026-07-09", value: 1.85 },
      { takenOn: "2026-10-01", value: 1.7 },
    ],
  )
  assert.equal(series[0]?.latest.value, 1.7)
  assert.equal(series[0]?.latest.takenOn, "2026-10-01")
  assert.equal(series[0]?.previous?.value, 1.85)
  assert.equal(series[0]?.previous?.takenOn, "2026-07-09")
  assert.equal(series[0]?.change, -0.15)
})

test("ujian tersuai dengan simbol | dalam nama mengekalkan unit sebenar dan tidak digandakan", async () => {
  const { observationsToConfirmed } = await import("./lab-analysis")
  const makeCustom = () => ({
    originalName: "Custom Test XYZ | 测试",
    standardKey: null,
    value: 42,
    unit: "u/l",
    refText: "(10 - 50)",
    abnormalFlag: null,
    uncertain: false,
    snippet: "Custom Test XYZ 42 U/L",
    takenOn: "2026-10-01",
    source: "disahkan" as const,
    status: "disahkan" as const,
    documentId: "doc-oct",
  })
  const series = parameterSeries(observationsToConfirmed([makeCustom(), makeCustom(), makeCustom()]))
  assert.equal(series.length, 1)
  assert.equal(series[0]?.label, "Custom Test XYZ")
  assert.equal(series[0]?.unit, "u/l")
  assert.equal(series[0]?.points.length, 1)
  assert.equal(series[0]?.points[0]?.value, 42)
})

test("Corrected Calcium diasingkan daripada Kalsium dan ureaPre manual tidak menggandakan Urea", async () => {
  const { fromBloodRecords, mergeConfirmed, observationsToConfirmed } = await import("./lab-analysis")
  const extracted = observationsToConfirmed([
    {
      originalName: "Corrected Calcium",
      standardKey: "calcium",
      value: 1.93,
      unit: "mmol/l",
      refText: null,
      abnormalFlag: null,
      uncertain: false,
      snippet: "Corrected Calcium 1.93 mmol/L",
      takenOn: "2026-04-09",
      source: "disahkan",
      status: "disahkan",
      documentId: "doc-apr",
    },
    {
      originalName: "Corrected Calcium",
      standardKey: "calcium",
      value: 2.12,
      unit: "mmol/l",
      refText: null,
      abnormalFlag: null,
      uncertain: false,
      snippet: "Corrected Calcium 2.12 mmol/L",
      takenOn: "2026-10-01",
      source: "disahkan",
      status: "disahkan",
      documentId: "doc-oct",
    },
    {
      originalName: "Kalsium",
      standardKey: "calcium",
      value: 2.22,
      unit: "mmol/l",
      refText: "(2.15 - 2.50)",
      abnormalFlag: null,
      uncertain: false,
      snippet: "Calcium 2.22 mmol/L",
      takenOn: "2026-10-01",
      source: "disahkan",
      status: "disahkan",
      documentId: "doc-oct",
    },
    {
      originalName: "Urea",
      standardKey: "urea",
      value: 17.4,
      unit: "mmol/l",
      refText: "(2.8 - 8.1)",
      abnormalFlag: "H",
      uncertain: false,
      snippet: "Urea 17.4 mmol/L",
      takenOn: "2026-10-01",
      source: "disahkan",
      status: "disahkan",
      documentId: "doc-oct",
    },
  ])
  const manual = fromBloodRecords([
    {
      takenOn: "2026-04-09",
      hemoglobin: null,
      potassium: null,
      phosphate: null,
      calcium: 1.93,
      sodium: null,
      albumin: null,
      ureaPre: null,
      ureaPost: null,
      creatinine: null,
    },
    {
      takenOn: "2026-10-01",
      hemoglobin: null,
      potassium: null,
      phosphate: null,
      calcium: 2.22,
      sodium: null,
      albumin: null,
      ureaPre: 17.4,
      ureaPost: null,
      creatinine: null,
    },
  ])
  const series = parameterSeries(mergeConfirmed(extracted, manual))
  const corrected = series.find((item) => item.key === "corrected_calcium")
  const calcium = series.find((item) => item.key === "calcium")
  const ureaSeries = series.filter((item) => item.key === "urea" || item.key === "ureaPre")
  assert.deepEqual(corrected?.points.map((p) => p.value), [1.93, 2.12])
  assert.deepEqual(calcium?.points.map((p) => ({ takenOn: p.takenOn, value: p.value })), [
    { takenOn: "2026-10-01", value: 2.22 },
  ])
  assert.equal(ureaSeries.length, 1)
  assert.equal(ureaSeries[0]?.key, "urea")
  assert.deepEqual(ureaSeries[0]?.points.map((p) => p.value), [17.4])
})
