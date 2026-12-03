import { addDays } from '../../core/date'
import { dosesForDay, type IntakeKey, type SupDef } from '../../core/notifications/schedule'

export function dayCompliance(sups: SupDef[], intakes: IntakeKey[], day: string) {
  let due = 0, taken = 0
  for (const s of sups) {
    if (s.id == null) continue
    for (const d of dosesForDay(s, day)) {
      due++
      if (intakes.some((i) => i.supplementId === s.id && i.day === day && i.time === d.time)) taken++
    }
  }
  return { due, taken }
}

/** Consecutive fully completed days. Today counts only when complete; days without doses are skipped. */
export function supplementStreak(sups: SupDef[], intakes: IntakeKey[], today: string): number {
  let n = 0
  for (let i = 0; i < 400; i++) {
    const day = addDays(today, -i)
    const { due, taken } = dayCompliance(sups, intakes, day)
    if (due === 0) continue
    if (taken === due) n++
    else if (i === 0) continue
    else break
  }
  return n
}

export function complianceRate(sups: SupDef[], intakes: IntakeKey[], today: string, days: number): number | null {
  let due = 0, taken = 0
  for (let i = 1; i <= days; i++) {
    const c = dayCompliance(sups, intakes, addDays(today, -i))
    due += c.due; taken += c.taken
  }
  return due === 0 ? null : taken / due
}
