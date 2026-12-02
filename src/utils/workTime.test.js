import { describe, it, expect } from 'vitest'
import {
  formatAxisTick,
  formatWorkDuration,
  getPeriodBuckets,
  getWeekOfYear,
  getWorkTimeAxis,
  isCurrentPeriod,
  pickDefaultWorkTimeUnit,
  sumWorkTime,
  toWorkSlots
} from './workTime.js'

const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime()
const HOUR = 3600000
// Wednesday 2026-11-25, 15:00
const NOW = at(2026, 11, 25, 15)

describe('toWorkSlots', () => {
  it('keeps start/end in ms, end null while running, and drops bad slots', () => {
    expect(toWorkSlots([
      { start: '2026-11-25T01:00:00Z', end: '2026-11-25T02:00:00Z' },
      { start: '2026-11-25T03:00:00Z', end: null },
      { start: 'nope' },
      { start: '2026-11-25T03:00:00Z', end: 'nope' }
    ])).toEqual([
      { start: Date.parse('2026-11-25T01:00:00Z'), end: Date.parse('2026-11-25T02:00:00Z') },
      { start: Date.parse('2026-11-25T03:00:00Z'), end: null }
    ])
  })
})

describe('getPeriodBuckets', () => {
  it('splits each period into its chart buckets', () => {
    expect(getPeriodBuckets('day', NOW)).toHaveLength(24)
    expect(getPeriodBuckets('month', NOW)).toHaveLength(30)
    expect(getPeriodBuckets('year', NOW)).toHaveLength(12)
    const week = getPeriodBuckets('week', NOW)
    expect(week).toHaveLength(7)
    // Monday first.
    expect(week[0].start).toBe(at(2026, 11, 23))
    expect(week[6].end).toBe(at(2026, 11, 30))
  })
})

describe('sumWorkTime', () => {
  it('clips slots to buckets and counts a running slot up to now', () => {
    const slots = [
      { start: at(2026, 11, 24, 23), end: at(2026, 11, 25, 1) }, // across midnight
      { start: at(2026, 11, 25, 14, 30), end: null } // running
    ]
    const day = sumWorkTime(slots, 'day', NOW)
    expect(day.totalMs).toBe(1.5 * HOUR)
    expect(day.buckets[0].ms).toBe(HOUR)
    expect(day.buckets[14].ms).toBe(0.5 * HOUR)

    const week = sumWorkTime(slots, 'week', NOW)
    expect(week.totalMs).toBe(2.5 * HOUR)
    expect(week.buckets[1].ms).toBe(HOUR) // Tuesday
  })
})

describe('pickDefaultWorkTimeUnit', () => {
  it('picks the smallest period with data, or null when this year has none', () => {
    expect(pickDefaultWorkTimeUnit([{ start: at(2026, 11, 25, 9), end: at(2026, 11, 25, 10) }], NOW)).toBe('day')
    expect(pickDefaultWorkTimeUnit([{ start: at(2026, 11, 23, 9), end: at(2026, 11, 23, 10) }], NOW)).toBe('week')
    expect(pickDefaultWorkTimeUnit([{ start: at(2026, 11, 2, 9), end: at(2026, 11, 2, 10) }], NOW)).toBe('month')
    expect(pickDefaultWorkTimeUnit([{ start: at(2026, 2, 2, 9), end: at(2026, 2, 2, 10) }], NOW)).toBe('year')
    expect(pickDefaultWorkTimeUnit([{ start: at(2025, 2, 2, 9), end: at(2025, 2, 2, 10) }], NOW)).toBe(null)
    expect(pickDefaultWorkTimeUnit([], NOW)).toBe(null)
  })
})

describe('formatWorkDuration', () => {
  it('uses hours, then minutes, then seconds', () => {
    expect(formatWorkDuration(2.54 * HOUR)).toEqual({ value: 2.5, unit: 'hour' })
    expect(formatWorkDuration(HOUR)).toEqual({ value: 1, unit: 'hour' })
    expect(formatWorkDuration(59.9 * 60000)).toEqual({ value: 59, unit: 'minute' })
    expect(formatWorkDuration(42000)).toEqual({ value: 42, unit: 'second' })
  })
})

describe('past periods', () => {
  it('sums the period around an anchor, not only the current one', () => {
    const slots = [{ start: at(2026, 1, 2, 9), end: at(2026, 1, 2, 11) }]
    const jan = sumWorkTime(slots, 'month', NOW, at(2026, 1, 15))
    expect(jan.totalMs).toBe(2 * HOUR)
    expect(jan.buckets).toHaveLength(31)
    expect(jan.buckets[1].ms).toBe(2 * HOUR)
    expect(sumWorkTime(slots, 'month', NOW).totalMs).toBe(0)
  })

  it('tells the current period from past ones', () => {
    expect(isCurrentPeriod('day', at(2026, 11, 25, 1), NOW)).toBe(true)
    expect(isCurrentPeriod('day', at(2026, 11, 24, 23), NOW)).toBe(false)
    expect(isCurrentPeriod('month', at(2026, 11, 1), NOW)).toBe(true)
    expect(isCurrentPeriod('week', at(2026, 11, 22), NOW)).toBe(false) // Sunday before
  })
})

describe('getWeekOfYear', () => {
  it('counts Monday-first weeks, week 1 holding January 1', () => {
    // 2026-01-01 is a Thursday.
    expect(getWeekOfYear(at(2026, 1, 1))).toBe(1)
    expect(getWeekOfYear(at(2026, 1, 4))).toBe(1) // Sunday
    expect(getWeekOfYear(at(2026, 1, 5))).toBe(2) // Monday
    expect(getWeekOfYear(NOW)).toBe(48)
  })
})

describe('getWorkTimeAxis', () => {
  it('picks a round step so the tallest bar fits in at most 4 steps', () => {
    expect(getWorkTimeAxis(0)).toEqual({ maxMs: 0, ticks: [] })
    expect(getWorkTimeAxis(45 * 60000)).toEqual({ maxMs: 45 * 60000, ticks: [0, 15 * 60000, 30 * 60000, 45 * 60000] })
    expect(getWorkTimeAxis(2.5 * HOUR).ticks).toEqual([0, HOUR, 2 * HOUR, 3 * HOUR])
    expect(getWorkTimeAxis(20 * HOUR).ticks).toEqual([0, 6 * HOUR, 12 * HOUR, 18 * HOUR, 24 * HOUR])
    expect(getWorkTimeAxis(40000).ticks).toEqual([0, 10000, 20000, 30000, 40000])
  })
})

describe('formatAxisTick', () => {
  it('labels ticks in whole hours, minutes or seconds', () => {
    expect(formatAxisTick(2 * HOUR)).toEqual({ value: 2, unit: 'hour' })
    expect(formatAxisTick(30 * 60000)).toEqual({ value: 30, unit: 'minute' })
    expect(formatAxisTick(10000)).toEqual({ value: 10, unit: 'second' })
    expect(formatAxisTick(0)).toEqual({ value: 0, unit: 'second' })
  })
})
