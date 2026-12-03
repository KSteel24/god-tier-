import { useLiveQuery } from 'dexie-react-hooks'
import { calorieBudget, distanceKm, stepActiveKcal } from './calc'
import { dayFraction, lastDays } from './date'
import { db } from './db/db'
import { useDerived } from './derived'
import { useApp } from './store'
import { useToday } from './today'

/** Everything the dashboards need for one day. `ready` is false until IndexedDB answered. */
export function useDaySummary(day?: string) {
  const today = useToday((s) => s.day)
  const d = day ?? today
  const { profile, settings } = useApp()
  const der = useDerived()
  const data = useLiveQuery(async () => ({
    steps: (await db.steps.get(d))?.steps ?? 0,
    meals: await db.meals.where('day').equals(d).sortBy('ts'),
    water: await db.water.where('day').equals(d).sortBy('ts'),
    workouts: await db.workouts.where('day').equals(d).sortBy('ts'),
  }), [d])
  const steps = data?.steps ?? 0
  const km = distanceKm(steps, der.stepLen)
  const stepKcal = stepActiveKcal(steps, der.stepLen, profile.weightKg)
  const workoutKcal = (data?.workouts ?? []).reduce((a, w) => a + w.kcal, 0)
  const active = stepKcal + workoutKcal
  const bmrSoFar = d === today ? der.bmr * dayFraction() : der.bmr
  const eaten = (data?.meals ?? []).reduce((a, m) => a + m.kcal, 0)
  const waterMl = (data?.water ?? []).reduce((a, w) => a + w.ml, 0)
  const budget = calorieBudget({ goal: der.goalKcal, eaten, active, addActive: settings.addActiveToBudget })
  return { ready: !!data, day: d, steps, km, stepKcal, workoutKcal, active, burned: bmrSoFar + active, bmrSoFar,
    eaten, waterMl, budget, meals: data?.meals ?? [], water: data?.water ?? [], workouts: data?.workouts ?? [] }
}

export function useRange(n: number) {
  const today = useToday((s) => s.day)
  const settings = useApp((s) => s.settings)
  const profile = useApp((s) => s.profile)
  const der = useDerived()
  const days = lastDays(today, n)
  const data = useLiveQuery(async () => {
    const [steps, meals, water, workouts, sleep] = await Promise.all([
      db.steps.where('day').between(days[0], days[n - 1], true, true).toArray(),
      db.meals.where('day').between(days[0], days[n - 1], true, true).toArray(),
      db.water.where('day').between(days[0], days[n - 1], true, true).toArray(),
      db.workouts.where('day').between(days[0], days[n - 1], true, true).toArray(),
      db.sleep.where('day').between(days[0], days[n - 1], true, true).toArray(),
    ])
    return days.map((day) => {
      const st = steps.find((s) => s.day === day)?.steps ?? 0
      const wk = workouts.filter((w) => w.day === day).reduce((a, w) => a + w.kcal, 0)
      return {
        day, steps: st,
        eaten: meals.filter((m) => m.day === day).reduce((a, m) => a + m.kcal, 0),
        water: water.filter((w) => w.day === day).reduce((a, w) => a + w.ml, 0),
        active: stepActiveKcal(st, der.stepLen, profile.weightKg) + wk,
        sleep: sleep.filter((s) => s.day === day).reduce((a, s) => a + s.minutes, 0),
      }
    })
  }, [today, n, der.stepLen, profile.weightKg, settings.stepLengthCm])
  return { days, rows: data, ready: !!data }
}
