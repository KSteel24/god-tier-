import { describe, expect, it } from 'vitest'
import { addDays, dayKey, dayRange, lastDays, parseDayKey, resolveSleepRange, sleepMinutes } from './date'

describe('day keys', () => {
  it('formats local date', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(dayKey(new Date(2026, 0, 6, 0, 0))).toBe('2026-01-06')
  })
  it('round-trips parse', () => {
    const d = parseDayKey('2026-03-29')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 29, 0])
  })
  it('addDays crosses DST and month borders', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29')
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
  })
  it('lastDays lists n keys ending today', () => {
    expect(lastDays('2026-03-30', 3)).toEqual(['2026-03-28', '2026-03-29', '2026-03-30'])
  })
  it('dayRange has 23h on spring-forward and 25h on fall-back', () => {
    const h = (k: string) => { const [a, b] = dayRange(k); return (b - a) / 3600000 }
    expect(h('2026-03-29')).toBe(23)
    expect(h('2026-10-25')).toBe(25)
    expect(h('2026-06-01')).toBe(24)
  })
})

describe('sleep across midnight', () => {
  it('23:00 -> 07:00 is 8h on a normal night', () => {
    const { bed, wake } = resolveSleepRange('2026-06-02', '23:00', '07:00')
    expect(dayKey(bed)).toBe('2026-06-01')
    expect(sleepMinutes(bed, wake)).toBe(480)
  })
  it('bed after midnight stays on the wake day', () => {
    const { bed, wake } = resolveSleepRange('2026-06-02', '00:30', '07:30')
    expect(dayKey(bed)).toBe('2026-06-02')
    expect(sleepMinutes(bed, wake)).toBe(420)
  })
  it('is 7h real time on the spring-forward night', () => {
    const { bed, wake } = resolveSleepRange('2026-03-29', '23:00', '07:00')
    expect(sleepMinutes(bed, wake)).toBe(420)
  })
  it('is 9h real time on the fall-back night', () => {
    const { bed, wake } = resolveSleepRange('2026-10-25', '23:00', '07:00')
    expect(sleepMinutes(bed, wake)).toBe(540)
  })
  it('never returns a negative duration', () => {
    expect(sleepMinutes(new Date(2026, 5, 2, 8), new Date(2026, 5, 2, 7))).toBe(0)
  })
})

import { dayFraction } from './date'
describe('dayFraction', () => {
  it('is 0.5 at noon on a normal day and uses real length on DST days', () => {
    expect(dayFraction(new Date(2026, 5, 2, 12, 0))).toBeCloseTo(0.5, 5)
    expect(dayFraction(new Date(2026, 5, 2, 0, 0))).toBe(0)
    expect(dayFraction(new Date(2026, 2, 29, 12, 0))).toBeCloseTo(11 / 23, 5)
  })
})
