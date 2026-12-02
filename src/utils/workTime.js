// 編織時數: work time from record time slots, summed per 日 / 週 / 月 / 年 (local time).
//
// A slot whose `end` is missing is still running and counts up to `now`, like the record
// result page. Slots are clipped to each bucket, so a session across midnight is split.

import { toMs } from './toMs.js'

export const WORK_TIME_UNITS = Object.freeze(['day', 'week', 'month', 'year'])

/** Record `time_slots` → `{ start, end }` in ms (end null while running); bad slots dropped. */
export function toWorkSlots(timeSlots) {
  const out = []
  for (const slot of Array.isArray(timeSlots) ? timeSlots : []) {
    const start = toMs(slot?.start)
    if (start == null) continue
    const end = slot?.end ? toMs(slot.end) : null
    if (slot?.end && end == null) continue
    out.push({ start, end })
  }
  return out
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/**
 * The period of `unit` containing `anchorMs`, split into chart buckets:
 * 日 → 24 hours, 週 → 7 days (Monday first), 月 → each day, 年 → 12 months.
 * Each bucket: `{ start, end, index }` (ms, end exclusive).
 */
export function getPeriodBuckets(unit, anchorMs = Date.now()) {
  const now = new Date(anchorMs)
  const buckets = []
  const push = (start, end) => buckets.push({ start: start.getTime(), end: end.getTime(), index: buckets.length })

  if (unit === 'day') {
    const day = startOfDay(now)
    for (let h = 0; h < 24; h += 1) {
      push(new Date(day.getFullYear(), day.getMonth(), day.getDate(), h),
        new Date(day.getFullYear(), day.getMonth(), day.getDate(), h + 1))
    }
  } else if (unit === 'week') {
    const today = startOfDay(now)
    const mondayOffset = (today.getDay() + 6) % 7
    for (let d = 0; d < 7; d += 1) {
      const date = today.getDate() - mondayOffset + d
      push(new Date(today.getFullYear(), today.getMonth(), date),
        new Date(today.getFullYear(), today.getMonth(), date + 1))
    }
  } else if (unit === 'month') {
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
    for (let d = 1; d <= days; d += 1) {
      push(new Date(now.getFullYear(), now.getMonth(), d), new Date(now.getFullYear(), now.getMonth(), d + 1))
    }
  } else if (unit === 'year') {
    for (let m = 0; m < 12; m += 1) {
      push(new Date(now.getFullYear(), m, 1), new Date(now.getFullYear(), m + 1, 1))
    }
  }
  return buckets
}

/**
 * Work time in the period of `unit` containing `anchorMs` (default: now):
 * `{ totalMs, buckets: [{ index, start, end, ms }] }`. Running slots count up to `nowMs`.
 */
export function sumWorkTime(slots, unit, nowMs = Date.now(), anchorMs = nowMs) {
  const buckets = getPeriodBuckets(unit, anchorMs).map((b) => ({ ...b, ms: 0 }))
  for (const slot of Array.isArray(slots) ? slots : []) {
    const start = slot?.start
    const end = slot?.end == null ? nowMs : slot.end
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue
    for (const b of buckets) {
      const overlap = Math.min(end, b.end) - Math.max(start, b.start)
      if (overlap > 0) b.ms += overlap
    }
  }
  return { totalMs: buckets.reduce((sum, b) => sum + b.ms, 0), buckets }
}

/** Smallest unit (日 → 年) with any work time, or null when this year has none. */
export function pickDefaultWorkTimeUnit(slots, nowMs = Date.now()) {
  return WORK_TIME_UNITS.find((unit) => sumWorkTime(slots, unit, nowMs).totalMs > 0) || null
}

/**
 * Duration for display: hours (1 decimal) from 1 hour, minutes from 1 minute, else seconds.
 * @returns {{ value:number, unit:'hour'|'minute'|'second' }}
 */
export function formatWorkDuration(ms) {
  const safe = Math.max(0, Number(ms) || 0)
  if (safe >= 3600000) return { value: Math.round(safe / 360000) / 10, unit: 'hour' }
  if (safe >= 60000) return { value: Math.floor(safe / 60000), unit: 'minute' }
  return { value: Math.floor(safe / 1000), unit: 'second' }
}

/** Start (ms) of the period of `unit` that contains `ms`. */
export function getPeriodStart(unit, ms) {
  return getPeriodBuckets(unit, ms)[0]?.start ?? null
}

/** Whether `ms` falls in the same 日 / 週 / 月 / 年 as `nowMs`. */
export function isCurrentPeriod(unit, ms, nowMs = Date.now()) {
  return getPeriodStart(unit, ms) === getPeriodStart(unit, nowMs)
}

/**
 * Week number within its year (第n週): weeks start on Monday, and week 1 is the week that
 * holds January 1.
 */
export function getWeekOfYear(ms) {
  const date = new Date(ms)
  const weekStart = getPeriodStart('week', ms)
  const firstWeekStart = getPeriodStart('week', new Date(date.getFullYear(), 0, 1).getTime())
  return Math.round((weekStart - firstWeekStart) / (7 * 86400000)) + 1
}

/** Tapping a bar opens the period one level down: a month of the year, a day of a week / month. */
export const WORK_TIME_CHILD_UNIT = Object.freeze({ year: 'month', month: 'day', week: 'day' })

