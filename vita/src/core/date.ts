/** Local-time day helpers. All "days" are local calendar days (YYYY-MM-DD), DST-safe. */

const p2 = (n: number) => String(n).padStart(2, '0')

export const dayKey = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Calendar arithmetic (not 24h blocks), so DST never shifts the date. */
export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n))
}

export function lastDays(endKey: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(endKey, i - (n - 1)))
}

/** [start, end) in epoch ms of a local day. 23h or 25h on DST days. */
export function dayRange(key: string): [number, number] {
  return [parseDayKey(key).getTime(), parseDayKey(addDays(key, 1)).getTime()]
}

export const msUntilNextDay = (now: Date = new Date()): number =>
  parseDayKey(addDays(dayKey(now), 1)).getTime() - now.getTime()

export function atTime(key: string, hm: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  const [h, min] = hm.split(':').map(Number)
  return new Date(y, m - 1, d, h, min)
}

/** The wake time lives on `wakeDay`; bed is the previous day unless it is earlier than wake. */
export function resolveSleepRange(wakeDay: string, bedHM: string, wakeHM: string): { bed: Date; wake: Date } {
  const wake = atTime(wakeDay, wakeHM)
  const sameDayBed = atTime(wakeDay, bedHM)
  const bed = sameDayBed.getTime() < wake.getTime() ? sameDayBed : atTime(addDays(wakeDay, -1), bedHM)
  return { bed, wake }
}

export const sleepMinutes = (bed: Date, wake: Date): number =>
  Math.max(0, Math.round((wake.getTime() - bed.getTime()) / 60000))

export const hm = (d: Date) => `${p2(d.getHours())}:${p2(d.getMinutes())}`

export const weekdayIndex = (key: string) => (parseDayKey(key).getDay() + 6) % 7 // Mo=0
export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const

/** Share of the local day that has elapsed (0..1), DST-aware. */
export function dayFraction(now: Date = new Date()): number {
  const [a, b] = dayRange(dayKey(now))
  return Math.min(1, Math.max(0, (now.getTime() - a) / (b - a)))
}
