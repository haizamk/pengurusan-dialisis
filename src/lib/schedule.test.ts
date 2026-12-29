import assert from "node:assert/strict"
import test from "node:test"
import {
  DEFAULT_DIALYSIS_SCHEDULE,
  activeSessionCountdown,
  durationMinutesBetween,
  formatCountdown,
  nextScheduledDialysis,
  normalizeDialysisSchedule,
  toggleCommaTag,
} from "./schedule"

test("normalizeDialysisSchedule normalizes presets and defaults safely", () => {
  assert.equal(normalizeDialysisSchedule(null), DEFAULT_DIALYSIS_SCHEDULE)
  assert.equal(normalizeDialysisSchedule(""), "Isnin, Rabu, Jumaat")
  assert.equal(normalizeDialysisSchedule("Isnin, Rabu, Jumaat"), "Isnin, Rabu, Jumaat")
  assert.equal(normalizeDialysisSchedule("Selasa, Khamis, Sabtu"), "Selasa, Khamis, Sabtu")
  assert.equal(normalizeDialysisSchedule("selasa / khamis / sabtu"), "Selasa, Khamis, Sabtu")
  assert.equal(normalizeDialysisSchedule("Tue, Thu, Sat"), "Selasa, Khamis, Sabtu")
  assert.equal(normalizeDialysisSchedule("custom random text"), DEFAULT_DIALYSIS_SCHEDULE)
})

test("nextScheduledDialysis picks MWF, TTS, handles Sunday rollover, and skips completed today", () => {
  // Tuesday 2026-12-29 07:00 local time
  const tueMorning = new Date(2026, 11, 29, 7, 0, 0)

  const mwf = nextScheduledDialysis("Isnin, Rabu, Jumaat", tueMorning, "08:00")
  assert.equal(mwf.isoDate, "2026-12-30")
  assert.equal(mwf.dayNameMs, "Rabu")
  assert.equal(mwf.isToday, false)

  const ttsToday = nextScheduledDialysis("Selasa, Khamis, Sabtu", tueMorning, "08:00")
  assert.equal(ttsToday.isoDate, "2026-12-29")
  assert.equal(ttsToday.dayNameMs, "Selasa")
  assert.equal(ttsToday.isToday, true)

  const ttsSkipped = nextScheduledDialysis(
    "Selasa, Khamis, Sabtu",
    tueMorning,
    "08:00",
    new Set(["2026-12-29"]),
  )
  assert.equal(ttsSkipped.isoDate, "2026-12-31")
  assert.equal(ttsSkipped.dayNameMs, "Khamis")
  assert.equal(ttsSkipped.isToday, false)

  // Sunday 2026-12-27 10:00 rolls over to Monday for MWF and Tuesday for TTS
  const sunday = new Date(2026, 11, 27, 10, 0, 0)
  const sundayMwf = nextScheduledDialysis("Isnin, Rabu, Jumaat", sunday, "08:30")
  assert.equal(sundayMwf.isoDate, "2026-12-28")
  assert.equal(sundayMwf.dayNameMs, "Isnin")
  assert.equal(sundayMwf.scheduledTimeLabel, "08:30")

  const sundayTts = nextScheduledDialysis("Selasa, Khamis, Sabtu", sunday, "08:00")
  assert.equal(sundayTts.isoDate, "2026-12-29")
  assert.equal(sundayTts.dayNameMs, "Selasa")
})

test("activeSessionCountdown calculates mid-session progress and clamps overdue sessions", () => {
  const session = {
    sessionDate: "2026-12-29",
    sessionTime: "08:00",
    prescribedDurationMin: 240,
    durationMin: 240,
  }

  const midNow = new Date(2026, 11, 29, 10, 0, 0)
  const mid = activeSessionCountdown(session, midNow)
  assert.equal(mid.overdue, false)
  assert.equal(mid.progressPercent, 50)
  assert.equal(mid.elapsedMs, 120 * 60_000)
  assert.equal(mid.remainingMs, 120 * 60_000)
  assert.equal(formatCountdown(mid.remainingMs).hhmmss, "02:00:00")

  const overdueNow = new Date(2026, 11, 29, 13, 15, 0)
  const overdue = activeSessionCountdown(session, overdueNow)
  assert.equal(overdue.overdue, true)
  assert.equal(overdue.progressPercent, 100)
  assert.equal(overdue.remainingMs, 0)
})

test("durationMinutesBetween computes valid intervals and rejects invalid inputs", () => {
  assert.equal(durationMinutesBetween("08:00", "12:00"), 240)
  assert.equal(durationMinutesBetween("08:00", "11:30"), 210)
  assert.equal(durationMinutesBetween("23:00", "03:00"), 240)
  assert.equal(durationMinutesBetween("08:00", "08:15"), null)
  assert.equal(durationMinutesBetween("08:00", "22:00"), null)
  assert.equal(durationMinutesBetween("invalid", "12:00"), null)
  assert.equal(durationMinutesBetween("08:00", null), null)
})

test("toggleCommaTag supports multi-select and exclusive options", () => {
  assert.equal(toggleCommaTag("", "Selesa", ["Selesa"]), "Selesa")
  assert.equal(toggleCommaTag("Selesa", "Pening", ["Selesa"]), "Pening")
  assert.equal(toggleCommaTag("Pening", "Demam", ["Selesa"]), "Pening, Demam")
  assert.equal(toggleCommaTag("Pening, Demam", "Selesa", ["Selesa"]), "Selesa")
  assert.equal(toggleCommaTag("Pening, Demam", "Pening", ["Selesa"]), "Demam")
  assert.equal(
    toggleCommaTag("Tiada gejala", "Kekejangan (Cramp)", ["Tiada gejala"]),
    "Kekejangan (Cramp)",
  )
  assert.equal(
    toggleCommaTag("Kekejangan (Cramp), Loya", "Tiada gejala", ["Tiada gejala"]),
    "Tiada gejala",
  )
})
