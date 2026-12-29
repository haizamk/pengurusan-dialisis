import assert from "node:assert/strict"
import test from "node:test"
import { PDFDocument, StandardFonts } from "pdf-lib"
import { draftFromText } from "./lab-archive"
import { observationsFromGemini, selectedGeminiModel, validateGeminiPayload } from "./lab-gemini"
import { extractWithGemini } from "./lab-gemini-server"
import { PATIENT_STATUS } from "./pdf-text"

test("model Gemini hanya dipilih dari senarai rasmi", () => {
  assert.equal(selectedGeminiModel("gemini-3.8-flash"), "gemini-3.8-flash")
  assert.equal(selectedGeminiModel("gemini-nama-cipta"), "gemini-3.8-flash")
  assert.equal(selectedGeminiModel(""), "gemini-3.8-flash")
})

test("nilai Gemini yang tidak ada dalam teks laporan ditolak", () => {
  const validated = validateGeminiPayload({
    sampleDate: "2026-03-12",
    dateUncertain: false,
    results: [
      {
        name: "Hemoglobin",
        valueText: "11.2",
        unit: "g/dL",
        referenceRange: null,
        abnormalFlag: null,
        visibleText: "Hemoglobin 11.2 g/dL",
        uncertain: false,
        page: 1,
      },
      {
        name: "Kalium",
        valueText: "4.5",
        unit: "mmol/L",
        referenceRange: null,
        abnormalFlag: null,
        visibleText: "Tiada kalium pada baris ini",
        uncertain: false,
        page: 1,
      },
    ],
  })
  const mapped = observationsFromGemini(validated.payload!)
  assert.equal(mapped.rejected, 1)
  assert.equal(mapped.report.observations.length, 1)
  assert.equal(mapped.report.observations[0]?.value, 11.2)
  assert.equal(mapped.report.observations[0]?.unit, "g/dl")
  assert.equal(mapped.report.observations[0]?.standardKey, "hemoglobin")
})

test("ketidaksamaan Gemini tidak disimpan sebagai nombor", () => {
  const mapped = observationsFromGemini({
    sampleDate: "2026-03-12",
    dateUncertain: false,
    results: [{
      name: "Potassium",
      valueText: "<5.5",
      unit: "mmol/L",
      referenceRange: null,
      abnormalFlag: null,
      visibleText: "Potassium <5.5 mmol/L",
      uncertain: false,
      page: 1,
    }],
  })
  assert.equal(mapped.report.observations[0]?.value, null)
  assert.equal(mapped.report.observations[0]?.uncertain, true)
  assert.match(mapped.report.observations[0]?.snippet ?? "", /<5\.5/)
})

test("draf Gemini kekal perlu semakan dan tidak disahkan", () => {
  const mapped = observationsFromGemini({
    sampleDate: "2026-03-12",
    dateUncertain: false,
    results: [{
      name: "Hemoglobin",
      valueText: "11.2",
      unit: "g/dL",
      referenceRange: "10.0 - 12.0",
      abnormalFlag: null,
      visibleText: "Hemoglobin 11.2 g/dL 10.0 - 12.0",
      uncertain: false,
      page: 1,
    }],
  })
  const draft = draftFromText({
    id: "dokumen-gemini",
    patientId: "pesakit-a",
    fileName: "imbasan.pdf",
    mime: "application/pdf",
    byteSize: 20,
    sha256: "abc",
    text: "Hemoglobin 11.2 g/dL",
    uploadedAt: "2026-03-12T00:00:00.000Z",
    note: PATIENT_STATUS.found,
    extractionStatus: "separa",
    observations: mapped.report.observations,
    reportDate: mapped.report.reportDate,
    dateUncertain: mapped.report.dateUncertain,
  })
  assert.equal(draft.observations[0]?.status, "perlu_semakan")
  assert.equal(draft.observations[0]?.value, 11.2)
  assert.equal(draft.document.processingStatus, "selesai")
})

test("pelayan Gemini menolak fail rosak dan kunci yang tiada", async () => {
  const oldKey = process.env.OPENROUTER_API_KEY
  delete process.env.OPENROUTER_API_KEY
  try {
    const missing = await extractWithGemini(new Uint8Array([0x25, 0x50, 0x44, 0x46, 1]), { name: "a.pdf", type: "application/pdf" })
    assert.equal(missing.ok, false)
    if (!missing.ok) assert.equal(missing.errorCode, "openrouter-tidak-tersedia")
    const broken = await extractWithGemini(new Uint8Array([1, 2, 3]), { name: "salah.pdf", type: "application/pdf" })
    assert.equal(broken.ok, false)
    if (!broken.ok) assert.equal(broken.errorCode, "fail-tidak-sah")
  } finally {
    if (oldKey === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = oldKey
  }
})

test("ekstraksi memerlukan OPENROUTER_API_KEY apabila tiada kunci ditetapkan", async () => {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  page.drawText("Hemoglobin 11.2 g/dL", { x: 50, y: 690, size: 12, font })
  const bytes = new Uint8Array(await pdf.save())
  const oldKey = process.env.OPENROUTER_API_KEY
  delete process.env.OPENROUTER_API_KEY
  try {
    const result = await extractWithGemini(bytes, { name: "imbasan.pdf", type: "application/pdf" })
    assert.equal(result.ok, false)
    if (!result.ok) {
      assert.equal(result.errorCode, "openrouter-tidak-tersedia")
      assert.match(result.errorMessage, /OPENROUTER_API_KEY/)
    }
  } finally {
    if (oldKey === undefined) delete process.env.OPENROUTER_API_KEY
    else process.env.OPENROUTER_API_KEY = oldKey
  }
})

test("ujian bukan teras mengekalkan nilai nombor dan parameter berkelayakan dipisahkan", () => {
  const mapped = observationsFromGemini({
    sampleDate: "2026-10-01",
    dateUncertain: false,
    results: [
      {
        name: "Platelet",
        valueText: "194",
        unit: "10^3/uL",
        referenceRange: "(150 - 450)",
        abnormalFlag: null,
        visibleText: "Platelet | 194 | 10^3/uL (150 - 450)",
        uncertain: false,
        page: 1,
      },
      {
        name: "Glucose",
        valueText: "5.6",
        unit: "mmol/L",
        referenceRange: "(3.9 - 6.0)",
        abnormalFlag: null,
        visibleText: "Glucose | 5.6 | mmol/L | (3.9 - 6.0)",
        uncertain: false,
        page: 2,
      },
      {
        name: "Haematocrit (PCV)",
        valueText: "34",
        unit: "%",
        referenceRange: "(40 - 54)",
        abnormalFlag: "L",
        visibleText: "Haematocrit (PCV) | L 34 | % (40 - 54)",
        uncertain: false,
        page: 1,
      },
      {
        name: "Post Urea",
        valueText: "6.2",
        unit: "mmol/L",
        referenceRange: "(2.8 - 8.1)",
        abnormalFlag: null,
        visibleText: "Post Urea | 6.2 | mmol/L | (2.8 - 8.1)",
        uncertain: false,
        page: 2,
      },
      {
        name: "Corrected Calcium",
        valueText: "2.12",
        unit: "mmol/L",
        referenceRange: null,
        abnormalFlag: null,
        visibleText: "Corrected Calcium | 2.12 | mmol/L",
        uncertain: false,
        page: 2,
      },
    ],
  })

  const platelet = mapped.report.observations.find((item) => item.originalName === "Platelet")
  assert.equal(platelet?.value, 194)
  assert.equal(platelet?.uncertain, false)
  assert.equal(platelet?.standardKey, null)

  const glucose = mapped.report.observations.find((item) => item.originalName === "Glucose")
  assert.equal(glucose?.value, 5.6)
  assert.equal(glucose?.uncertain, false)

  const pcv = mapped.report.observations.find((item) => item.originalName === "Haematocrit (PCV)")
  assert.equal(pcv?.value, 34)
  assert.equal(pcv?.abnormalFlag, "L")
  assert.equal(pcv?.uncertain, false)

  const postUrea = mapped.report.observations.find((item) => item.originalName === "Post Urea")
  assert.equal(postUrea?.standardKey, "ureaPost")
  assert.equal(postUrea?.value, 6.2)

  const corrCa = mapped.report.observations.find((item) => item.originalName === "Corrected Calcium")
  assert.equal(corrCa?.standardKey, "calcium")
  assert.equal(corrCa?.value, 2.12)
})

test("Urea Reduction Rate dipetakan ke urr dan tidak bertembung dengan urea", () => {
  const mapped = observationsFromGemini({
    sampleDate: "2026-10-01",
    dateUncertain: false,
    results: [
      {
        name: "Urea Reduction Rate",
        valueText: "64.4",
        unit: "%",
        referenceRange: null,
        abnormalFlag: null,
        visibleText: "Urea Reduction Rate | 64.4 | % |",
        uncertain: false,
        page: 2,
      },
    ],
  })

  const urr = mapped.report.observations[0]
  assert.equal(urr?.standardKey, "urr")
  assert.equal(urr?.value, 64.4)
  assert.equal(urr?.unit, "%")
  assert.equal(urr?.uncertain, false)
})

test("Glycated Haemoglobin (HbA1c) dipetakan ke hba1c (%) dan tidak bertembung dengan hemoglobin", () => {
  const mapped = observationsFromGemini({
    sampleDate: "2026-07-09",
    dateUncertain: false,
    results: [
      {
        name: "Glycated Haemoglobin (HbA1c)",
        valueText: "6.6",
        unit: "%",
        referenceRange: null,
        abnormalFlag: null,
        visibleText: "Glycated Haemoglobin (HbA1c) | 6.6 | %",
        uncertain: false,
        page: 3,
      },
    ],
  })

  const hba1c = mapped.report.observations[0]
  assert.equal(hba1c?.standardKey, "hba1c")
  assert.equal(hba1c?.value, 6.6)
  assert.equal(hba1c?.unit, "%")
  assert.equal(hba1c?.uncertain, false)
})
