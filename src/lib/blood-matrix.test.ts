import assert from "node:assert/strict"
import test from "node:test"
import { buildBloodMatrix, type MatrixInputRow } from "./blood-matrix"

function makeRow(overrides: Partial<MatrixInputRow> & Pick<MatrixInputRow, "id" | "takenOn" | "originalName">): MatrixInputRow {
  return {
    kind: "observation",
    documentId: "doc-1",
    standardKey: null,
    value: null,
    unit: null,
    refText: null,
    abnormalFlag: null,
    uncertain: false,
    status: "disahkan",
    snippet: "",
    ...overrides,
  }
}

test("buildBloodMatrix limits strictly to 3 latest dates sorted chronologically", () => {
  const rows: MatrixInputRow[] = [
    makeRow({ id: "1", takenOn: "2025-10-01", originalName: "Hemoglobin", standardKey: "hemoglobin", value: 9.8, unit: "g/dl" }),
    makeRow({ id: "2", takenOn: "2026-01-10", originalName: "Hemoglobin", standardKey: "hemoglobin", value: 10.2, unit: "g/dl" }),
    makeRow({ id: "3", takenOn: "2026-04-09", originalName: "Haemoglobin", value: 11.8, unit: "g/dl" }),
    makeRow({ id: "4", takenOn: "2026-07-09", originalName: "Hemoglobin", standardKey: "hemoglobin", value: 11.1, unit: "g/dl" }),
    makeRow({ id: "5", takenOn: "2026-10-01", originalName: "Hemoglobin", standardKey: "hemoglobin", value: 11.4, unit: "g/dl" }),
  ]

  const matrix = buildBloodMatrix(rows, 3)
  assert.deepEqual(matrix.dates, ["2026-04-09", "2026-07-09", "2026-10-01"])
  assert.equal(matrix.totalDateCount, 5)
  assert.equal(matrix.rows.length, 1)
  assert.equal(matrix.rows[0].displayName, "Hemoglobin")
  assert.equal(matrix.rows[0].cells["2026-04-09"]?.row.value, 11.8)
  assert.equal(matrix.rows[0].cells["2026-07-09"]?.row.value, 11.1)
  assert.equal(matrix.rows[0].cells["2026-10-01"]?.row.value, 11.4)
})

test("buildBloodMatrix unifies synonyms/bilingual suffixes and keeps qualified parameters distinct", () => {
  const rows: MatrixInputRow[] = [
    makeRow({ id: "k1", takenOn: "2026-07-09", originalName: "Potassium", value: 5.4, unit: "mmol/l" }),
    makeRow({ id: "k2", takenOn: "2026-10-01", originalName: "Kalium", standardKey: "potassium", value: 6.1, unit: "mmol/l" }),
    makeRow({ id: "r1", takenOn: "2026-07-09", originalName: "Red Cell Count (RCC)", value: 4.2, unit: "10^6/ul" }),
    makeRow({ id: "r2", takenOn: "2026-10-01", originalName: "Red Cell Count (RCC) | 红血球", value: 4.0, unit: "10^6/ul" }),
    makeRow({ id: "c1", takenOn: "2026-10-01", originalName: "Kalsium", standardKey: "calcium", value: 2.22, unit: "mmol/l" }),
    makeRow({ id: "cc1", takenOn: "2026-10-01", originalName: "Corrected Calcium", standardKey: "calcium", value: 2.12, unit: "mmol/l" }),
    makeRow({ id: "u1", takenOn: "2026-10-01", originalName: "Urea", standardKey: "urea", value: 17.4, unit: "mmol/l" }),
    makeRow({ id: "pu1", takenOn: "2026-10-01", originalName: "Post Urea", standardKey: "ureaPost", value: 6.2, unit: "mmol/l" }),
    makeRow({ id: "nh1", takenOn: "2026-07-09", originalName: "non-HDL Cholesterol", value: 1.5, unit: "mmol/l" }),
    makeRow({ id: "hdl1", takenOn: "2026-07-09", originalName: "HDL Cholesterol", value: 0.9, unit: "mmol/l" }),
    makeRow({ id: "tc1", takenOn: "2026-07-09", originalName: "Total Cholesterol", value: 2.4, unit: "mmol/l" }),
  ]

  const matrix = buildBloodMatrix(rows, 3)
  const names = matrix.rows.map((r) => r.displayName)
  assert.ok(names.includes("Kalium"))
  assert.ok(names.includes("Red Cell Count (RCC)"))
  assert.ok(names.includes("Kalsium"))
  assert.ok(names.includes("Corrected Calcium"))
  assert.ok(names.includes("Urea"))
  assert.ok(names.includes("Post Urea"))
  assert.ok(names.includes("non-HDL Cholesterol"))
  assert.ok(names.includes("HDL Cholesterol"))
  assert.ok(names.includes("Total Cholesterol"))
  assert.equal(matrix.rows.length, 9)
})

test("buildBloodMatrix leaves missing date cells strictly null without guessing", () => {
  const rows: MatrixInputRow[] = [
    makeRow({ id: "h1", takenOn: "2026-07-09", originalName: "HbA1c", value: 6.6, unit: "%" }),
    makeRow({ id: "hb1", takenOn: "2026-10-01", originalName: "Hemoglobin", standardKey: "hemoglobin", value: 11.4, unit: "g/dl" }),
    makeRow({ id: "hb2", takenOn: "2026-07-09", originalName: "Hemoglobin", standardKey: "hemoglobin", value: null, unit: "g/dl", snippet: "Halaman 1: Haemoglobin | g/dL" }),
  ]

  const matrix = buildBloodMatrix(rows, 3)
  const hba1c = matrix.rows.find((r) => r.parameterId === "hba1c")
  assert.equal(hba1c?.cells["2026-07-09"]?.row.value, 6.6)
  assert.equal(hba1c?.cells["2026-10-01"], null)

  const hb = matrix.rows.find((r) => r.parameterId === "hemoglobin")
  assert.equal(hb?.cells["2026-07-09"], null)
  assert.equal(hb?.cells["2026-10-01"]?.row.value, 11.4)
})

test("buildBloodMatrix picks best quality row when duplicate observations exist on same date", () => {
  const rows: MatrixInputRow[] = [
    makeRow({ id: "dup1", takenOn: "2026-10-01", originalName: "Platelet", value: null, unit: "10^3/ul", status: "perlu_semakan" }),
    makeRow({ id: "dup2", takenOn: "2026-10-01", originalName: "Platelet | 血小板计算", value: 194, unit: "10^3/ul", status: "disahkan" }),
    makeRow({ id: "dup3", takenOn: "2026-10-01", originalName: "Platelet", value: 194, unit: "10^3/ul", status: "disahkan" }),
  ]

  const matrix = buildBloodMatrix(rows, 3)
  assert.equal(matrix.rows.length, 1)
  assert.equal(matrix.rows[0].cells["2026-10-01"]?.row.value, 194)
  assert.equal(matrix.rows[0].cells["2026-10-01"]?.row.status, "disahkan")
})
