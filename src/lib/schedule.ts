export const DIALYSIS_SCHEDULES = [
  {
    value: "Isnin, Rabu, Jumaat",
    shortLabel: "Isnin · Rabu · Jumaat",
    subtitle: "Kumpulan 1 (Isnin, Rabu, Jumaat)",
    days: [1, 3, 5] as const,
  },
  {
    value: "Selasa, Khamis, Sabtu",
    shortLabel: "Selasa · Khamis · Sabtu",
    subtitle: "Kumpulan 2 (Selasa, Khamis, Sabtu)",
    days: [2, 4, 6] as const,
  },
] as const

export type DialysisScheduleValue = (typeof DIALYSIS_SCHEDULES)[number]["value"]

export const DEFAULT_DIALYSIS_SCHEDULE: DialysisScheduleValue = "Isnin, Rabu, Jumaat"
export const DEFAULT_SESSION_START_TIME = "08:00"

export const PRE_ACCESS_OPTIONS = [
  "Normal (thrill baik)",
  "Bengkak",
  "Lebam",
  "Sakit / kemerahan",
] as const

export const PRE_SYMPTOM_OPTIONS = [
  "Selesa",
  "Kaki bengkak",
  "Sesak nafas",
  "Pening",
  "Demam",
] as const

export const POST_ACCESS_OPTIONS = [
  "Berhenti biasa",
  "Lambat berhenti (>15 min)",
  "Lebam / bengkak",
] as const

export const POST_SYMPTOM_OPTIONS = [
  "Tiada gejala",
  "Kekejangan (Cramp)",
  "Pening / pitam",
  "TD jatuh",
  "Loya",
  "Letih melampau",
  "Sakit kepala",
] as const

export const INTERVENTION_OPTIONS = [
  "UF dikurangkan",
  "Saline bolus",
  "Suntikan EPO",
  "Suntikan besi (Venofer)",
  "Sesi tamat awal",
] as const

const DAY_NAMES_MS = [
  "Ahad",
  "Isnin",
  "Selasa",
  "Rabu",
  "Khamis",
  "Jumaat",
  "Sabtu",
] as const

export function normalizeDialysisSchedule(raw?: string | null): DialysisScheduleValue {
  const value = (raw ?? "").trim()
  if (/selasa|khamis|sabtu|tue|thu|sat/i.test(value)) {
    return "Selasa, Khamis, Sabtu"
  }
  return DEFAULT_DIALYSIS_SCHEDULE
}

export function scheduleDays(schedule?: string | null): readonly number[] {
  const normalized = normalizeDialysisSchedule(schedule)
  return normalized === "Selasa, Khamis, Sabtu"
    ? DIALYSIS_SCHEDULES[1].days
    : DIALYSIS_SCHEDULES[0].days
}

export function scheduleMeta(schedule?: string | null) {
  const normalized = normalizeDialysisSchedule(schedule)
  return (
    DIALYSIS_SCHEDULES.find((item) => item.value === normalized) ??
    DIALYSIS_SCHEDULES[0]
  )
}

export function parseTimeHm(time?: string | null): { hours: number; minutes: number } | null {
  if (!time) return null
  const match = time.trim().match(/^(\d{1,2}):(\d{2})/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return { hours, minutes }
}

export function formatTimeHm(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

export function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function durationMinutesBetween(
  startTime?: string | null,
  endTime?: string | null,
): number | null {
  const start = parseTimeHm(startTime)
  const end = parseTimeHm(endTime)
  if (!start || !end) return null
  let diff = end.hours * 60 + end.minutes - (start.hours * 60 + start.minutes)
  if (diff < 0) diff += 24 * 60
  if (diff < 30 || diff > 720) return null
  return diff
}

export function activeSessionCountdown(
  session: {
    sessionDate: string
    sessionTime?: string | null
    prescribedDurationMin?: number | null
    durationMin: number
    createdAt?: string
  },
  now: Date,
) {
  const time = parseTimeHm(session.sessionTime)
  let startAt: Date | null = null
  const dateMatch = session.sessionDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (dateMatch && time) {
    startAt = new Date(
      Number(dateMatch[1]),
      Number(dateMatch[2]) - 1,
      Number(dateMatch[3]),
      time.hours,
      time.minutes,
      0,
      0,
    )
  } else if (session.createdAt) {
    const parsed = new Date(session.createdAt)
    if (!Number.isNaN(parsed.getTime())) startAt = parsed
  }
  if (!startAt) startAt = new Date(now)

  const targetDurationMin =
    session.prescribedDurationMin && session.prescribedDurationMin > 0
      ? session.prescribedDurationMin
      : session.durationMin > 0
        ? session.durationMin
        : 240
  const totalMs = targetDurationMin * 60_000
  const endAt = new Date(startAt.getTime() + totalMs)
  const rawElapsed = now.getTime() - startAt.getTime()
  const elapsedMs = Math.max(0, rawElapsed)
  const remainingMs = Math.max(0, endAt.getTime() - now.getTime())
  const progressPercent = Math.min(100, Math.max(0, Math.round((elapsedMs / totalMs) * 100)))
  return {
    startAt,
    endAt,
    targetDurationMin,
    elapsedMs,
    remainingMs,
    progressPercent,
    overdue: now.getTime() >= endAt.getTime(),
  }
}

export function nextScheduledDialysis(
  schedule: string | null | undefined,
  now: Date,
  preferredTime?: string | null,
  completedIsoDates?: Set<string>,
) {
  const days = scheduleDays(schedule)
  const parsedTime = parseTimeHm(preferredTime) ?? parseTimeHm(DEFAULT_SESSION_START_TIME)!
  const scheduledTimeLabel = `${String(parsedTime.hours).padStart(2, "0")}:${String(parsedTime.minutes).padStart(2, "0")}`

  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + offset,
      parsedTime.hours,
      parsedTime.minutes,
      0,
      0,
    )
    if (!days.includes(candidate.getDay())) continue
    const isoDate = toLocalIsoDate(candidate)
    if (completedIsoDates?.has(isoDate)) continue
    if (offset === 0 && candidate.getTime() <= now.getTime()) continue
    return {
      targetDate: candidate,
      isoDate,
      dayNameMs: DAY_NAMES_MS[candidate.getDay()],
      remainingMs: Math.max(0, candidate.getTime() - now.getTime()),
      isToday: offset === 0,
      scheduledTimeLabel,
    }
  }

  const fallback = new Date(now.getTime() + 24 * 60 * 60_000)
  return {
    targetDate: fallback,
    isoDate: toLocalIsoDate(fallback),
    dayNameMs: DAY_NAMES_MS[fallback.getDay()],
    remainingMs: Math.max(0, fallback.getTime() - now.getTime()),
    isToday: false,
    scheduledTimeLabel,
  }
}

export function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (value: number) => String(value).padStart(2, "0")
  const totalHours = Math.floor(totalSeconds / 3600)
  const hhmmss = `${pad(totalHours)}:${pad(minutes)}:${pad(seconds)}`
  const readableParts: string[] = []
  if (days > 0) readableParts.push(`${days} hari`)
  if (hours > 0 || days > 0) readableParts.push(`${hours} jam`)
  readableParts.push(`${minutes} minit`)
  return {
    days,
    hours,
    minutes,
    seconds,
    hhmmss,
    readableMs: readableParts.join(" "),
  }
}

export function splitCommaTags(raw?: string | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
}

export function hasCommaTag(current: string, tag: string): boolean {
  const needle = tag.trim().toLowerCase()
  return splitCommaTags(current).some((part) => part.toLowerCase() === needle)
}

export function toggleCommaTag(
  current: string,
  tag: string,
  exclusiveTags: readonly string[] = [],
): string {
  const cleanTag = tag.trim()
  const lowerTag = cleanTag.toLowerCase()
  const lowerExclusive = new Set(exclusiveTags.map((item) => item.trim().toLowerCase()))
  const existing = splitCommaTags(current)
  const exists = existing.some((part) => part.toLowerCase() === lowerTag)

  if (exists) {
    return existing.filter((part) => part.toLowerCase() !== lowerTag).join(", ")
  }
  if (lowerExclusive.has(lowerTag)) {
    return cleanTag
  }
  const filtered = existing.filter((part) => !lowerExclusive.has(part.toLowerCase()))
  return [...filtered, cleanTag].join(", ")
}
