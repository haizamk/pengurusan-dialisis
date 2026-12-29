import assert from "node:assert/strict"
import test from "node:test"
import { lookupLabParameterInfo } from "./lab-glossary"

test("lookupLabParameterInfo maps core dialysis parameters accurately", () => {
  assert.equal(lookupLabParameterInfo("Hemoglobin", "hemoglobin").id, "hemoglobin")
  assert.equal(lookupLabParameterInfo("Kalium", "potassium").id, "potassium")
  assert.equal(lookupLabParameterInfo("Fosfat", "phosphate").id, "phosphate")
  assert.equal(lookupLabParameterInfo("Kreatinin", "creatinine").id, "creatinine")
  assert.equal(lookupLabParameterInfo("Albumin", "albumin").id, "albumin")
  assert.equal(lookupLabParameterInfo("Feritin", "ferritin").id, "ferritin")
  assert.equal(lookupLabParameterInfo("TSAT", "tsat").id, "tsat")
  assert.equal(lookupLabParameterInfo("Natrium", "sodium").id, "sodium")
})

test("lookupLabParameterInfo handles qualifiers before generic standardKey", () => {
  assert.equal(lookupLabParameterInfo("Corrected Calcium", "calcium").id, "corrected_calcium")
  assert.equal(lookupLabParameterInfo("Kalsium", "calcium").id, "calcium")
  assert.equal(lookupLabParameterInfo("Post Urea", "ureaPost").id, "ureaPost")
  assert.equal(lookupLabParameterInfo("Post Urea", "urea").id, "ureaPost")
  assert.equal(lookupLabParameterInfo("Urea", "urea").id, "urea")
  assert.equal(lookupLabParameterInfo("Urea Reduction Rate", null).id, "urr")
  assert.equal(lookupLabParameterInfo("Urea Reduction Rate", "urea").id, "urr")
})

test("lookupLabParameterInfo strips Chinese bilingual suffixes for FBC, LFT, and Iron tests", () => {
  assert.equal(lookupLabParameterInfo("Red Cell Count (RCC) | 红血球").id, "rcc")
  assert.equal(lookupLabParameterInfo("Haematocrit (PCV) | 血球容积").id, "pcv")
  assert.equal(lookupLabParameterInfo("Alkaline Phosphatase (ALP) | 碱性磷酸酶").id, "alp")
  assert.equal(lookupLabParameterInfo("SGPT / ALT | 丙氨酸转氨酶").id, "alt")
  assert.equal(lookupLabParameterInfo("Total Iron Binding Capacity | 总铁综合力").id, "tibc")
  assert.equal(lookupLabParameterInfo("Serum Iron | 血清铁").id, "serum_iron")
  assert.equal(lookupLabParameterInfo("Transferrin | 铁传递蛋白").id, "transferrin")
  assert.equal(lookupLabParameterInfo("Platelet | 血小板计算").id, "platelet")
  assert.equal(lookupLabParameterInfo("Eosinophils | 嗜伊红球").id, "eosinophils")
})

test("lookupLabParameterInfo marks serology tests as qualitative", () => {
  const hiv = lookupLabParameterInfo("HIV Ag/Ab | 爱滋病毒检验")
  assert.equal(hiv.id, "hiv")
  assert.equal(hiv.isQualitative, true)

  const hbs = lookupLabParameterInfo("HBs Antigen | 乙型肝炎抗原")
  assert.equal(hbs.id, "hbsag")
  assert.equal(hbs.isQualitative, true)

  const hcv = lookupLabParameterInfo("Hepatitis C Ab IgG | 丙型肝炎抗体")
  assert.equal(hcv.id, "hcv")
  assert.equal(hcv.isQualitative, true)
})

test("lookupLabParameterInfo returns graceful fallback for unknown tests", () => {
  const unknown = lookupLabParameterInfo("Vitamin Z Special Test | 维他命Z")
  assert.equal(unknown.id, "custom")
  assert.equal(unknown.title, "Vitamin Z Special Test")
  assert.equal(unknown.category, "Ujian Makmal")
  assert.match(unknown.summary, /Vitamin Z Special Test/)
})

test("dietTipsForParameter returns tailored Malaysian dialysis dietary tips", async () => {
  const { dietTipsForParameter } = await import("./lab-glossary")

  const kHigh = dietTipsForParameter("Kalium", "potassium", "tinggi")
  assert.ok(kHigh.length >= 2)
  assert.match(kHigh.join(" "), /rebus|double-boiling/i)

  const po4High = dietTipsForParameter("Fosfat", "phosphate", "tinggi")
  assert.ok(po4High.length >= 2)
  assert.match(po4High.join(" "), /pengikat fosfat|berproses/i)

  const hbLow = dietTipsForParameter("Hemoglobin", "hemoglobin", "rendah")
  assert.ok(hbLow.length >= 2)
  assert.match(hbLow.join(" "), /teh atau kopi|zat besi/i)

  const albLow = dietTipsForParameter("Albumin", "albumin", "rendah")
  assert.ok(albLow.length >= 2)
  assert.match(albLow.join(" "), /protein|putih telur/i)

  const naLow = dietTipsForParameter("Natrium", "sodium", "rendah")
  assert.ok(naLow.length >= 2)
  assert.match(naLow.join(" "), /garam|kicap|IDWG/i)

  const glucoseHigh = dietTipsForParameter("Glucose", null, "tinggi")
  assert.ok(glucoseHigh.length >= 2)
  assert.match(glucoseHigh.join(" "), /gula|insulin|karbohidrat/i)

  const hiv = dietTipsForParameter("HIV Ag/Ab | 爱滋病毒检验", null, "tidak_dapat_dipastikan")
  assert.ok(hiv.length >= 2)
  assert.match(hiv.join(" "), /bersih|masak sepenuhnya/i)

  const fallback = dietTipsForParameter("Custom Marker XYZ", null, "tiada")
  assert.ok(fallback.length >= 2)
})
