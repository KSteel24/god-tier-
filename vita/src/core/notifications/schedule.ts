import { dayKey, atTime, weekdayIndex } from '../date'

const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }
const fromMin = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

export function waterSlots(from: string, to: string, intervalMin: number): string[] {
  const a = toMin(from), b = toMin(to)
  if (!(intervalMin > 0) || b <= a) return []
  const out: string[] = []
  for (let t = a; t <= b; t += intervalMin) out.push(fromMin(t))
  return out
}

export function expectedGlasses(now: Date, from: string, to: string, intervalMin: number): number {
  const key = dayKey(now)
  return waterSlots(from, to, intervalMin).filter((s) => atTime(key, s).getTime() <= now.getTime()).length
}

/** Slots with last < slot <= now on the day of `now`. */
export function dueSlots(slots: string[], last: Date, now: Date): string[] {
  const key = dayKey(now)
  return slots.filter((s) => {
    const t = atTime(key, s).getTime()
    return t > last.getTime() && t <= now.getTime()
  })
}

export function shouldRemindWater(o: { now: Date; from: string; to: string; drunkMl: number; goalMl: number }): boolean {
  if (o.drunkMl >= o.goalMl) return false
  const m = o.now.getHours() * 60 + o.now.getMinutes()
  return m >= toMin(o.from) && m <= toMin(o.to)
}

export interface SupDef { id?: number; name: string; times: string[]; days: number[]; active: boolean; createdAt?: number }
export interface IntakeKey { supplementId: number; day: string; time: string }

export function dosesForDay(s: SupDef, day: string): { time: string }[] {
  if (!s.active || !s.days.includes(weekdayIndex(day))) return []
  if (s.createdAt != null && day < dayKey(new Date(s.createdAt))) return []
  return [...s.times].sort().map((time) => ({ time }))
}

export function overdueDoses(now: Date, sups: SupDef[], intakes: IntakeKey[], graceMin = 30) {
  const day = dayKey(now)
  const out: { supplementId: number; name: string; time: string }[] = []
  for (const s of sups) {
    if (s.id == null) continue
    for (const d of dosesForDay(s, day)) {
      const due = atTime(day, d.time).getTime() + graceMin * 60000
      const taken = intakes.some((i) => i.supplementId === s.id && i.day === day && i.time === d.time)
      if (!taken && due <= now.getTime()) out.push({ supplementId: s.id, name: s.name, time: d.time })
    }
  }
  return out
}
