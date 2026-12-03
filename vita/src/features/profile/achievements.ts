import { addDays } from '../../core/date'

export interface AchData {
  steps: { day: string; steps: number }[]
  stepGoal: number
  water: Record<string, number>
  waterGoal: number
  sleep: { day: string; minutes: number }[]
  sleepGoal: number
  supStreak: number
  meals: number
  today: string
}
export interface Achievement { id: string; title: string; desc: string; unlocked: boolean; progress: number }

export function entryStreak(days: Set<string>, today: string): number {
  let start = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(start)) { n++; start = addDays(start, -1) }
  return n
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))

export function achievements(d: AchData): Achievement[] {
  const active = new Set<string>()
  d.steps.forEach((s) => s.steps > 0 && active.add(s.day))
  Object.entries(d.water).forEach(([k, ml]) => ml > 0 && active.add(k))
  const streak = entryStreak(active, d.today)
  const bestSteps = Math.max(0, ...d.steps.map((s) => s.steps))
  const bestWater = Math.max(0, ...Object.values(d.water))
  const goodNights = d.sleep.filter((s) => s.minutes >= d.sleepGoal).length
  const make = (id: string, title: string, desc: string, value: number, target: number): Achievement =>
    ({ id, title, desc, unlocked: value >= target, progress: clamp(value / target) })
  return [
    make('streak7', '7-Tage-Serie', 'Sieben Tage in Folge etwas eingetragen', streak, 7),
    make('steps10k', '10.000 Schritte', 'An einem Tag 10.000 Schritte geschafft', bestSteps, 10000),
    make('water', 'Wasserziel erreicht', 'Das Tagesziel beim Trinken geschafft', bestWater, d.waterGoal),
    make('sleep3', 'Gut erholt', 'Drei Nächte mit erreichtem Schlafziel', goodNights, 3),
    make('sup7', 'Zuverlässig', 'Sieben Tage alle Supplements genommen', d.supStreak, 7),
    make('meal', 'Erste Mahlzeit', 'Eine Mahlzeit eingetragen', d.meals, 1),
  ]
}
