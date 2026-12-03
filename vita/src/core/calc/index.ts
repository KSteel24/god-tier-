export type Sex = 'male' | 'female' | 'diverse'
export type Goal = 'lose' | 'maintain' | 'gain'

export const ACTIVITY_FACTORS = [1.2, 1.375, 1.55, 1.725, 1.9] as const

const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

export interface BodyInput { sex: Sex; kg: number; cm: number; age: number }

/** Mifflin-St Jeor basal metabolic rate in kcal/day. */
export function bmr({ sex, kg, cm, age }: BodyInput): number {
  const base = 10 * kg + 6.25 * cm - 5 * age
  if (sex === 'male') return base + 5
  if (sex === 'female') return base - 161
  return base + (5 - 161) / 2
}

export function tdee(bmrKcal: number, level: number): number {
  const i = Math.min(ACTIVITY_FACTORS.length - 1, Math.max(0, Math.round(level)))
  return bmrKcal * ACTIVITY_FACTORS[i]
}

export const GOAL_PCT: Record<Goal, number> = { lose: -15, maintain: 0, gain: 10 }

export function goalKcal(tdeeKcal: number, goal: Goal, pctOverride?: number): number {
  const pct = pctOverride ?? GOAL_PCT[goal]
  return Math.round(tdeeKcal * (1 + pct / 100))
}

export function stepLengthCm(sex: Sex, heightCm: number): number {
  const f = sex === 'male' ? 0.415 : sex === 'female' ? 0.413 : 0.414
  return heightCm * f
}

export function distanceKm(steps: number, stepLenCm: number): number {
  return (safe(steps) * safe(stepLenCm)) / 100000
}

/** Walking energy approximation: 0.5 kcal per kg per km. */
export function stepActiveKcal(steps: number, stepLenCm: number, kg: number): number {
  return 0.5 * safe(kg) * distanceKm(steps, stepLenCm)
}

export function workoutKcal(met: number, kg: number, minutes: number): number {
  return safe(met) * safe(kg) * (safe(minutes) / 60)
}

export function waterGoalMl(kg: number): number {
  return Math.round((35 * safe(kg)) / 50) * 50
}

export function glassCount(goalMl: number, glassMl: number): number {
  if (safe(glassMl) === 0) return 1
  return Math.max(1, Math.ceil(goalMl / glassMl))
}

export interface BudgetInput { goal: number; eaten: number; active: number; addActive?: boolean }
export interface Budget { remaining: number; over: boolean; ratioLeft: number; allowance: number }

/** remaining = goal - eaten + active. ratioLeft is the share of the allowance still free (0..1). */
export function calorieBudget({ goal, eaten, active, addActive = true }: BudgetInput): Budget {
  const allowance = goal + (addActive ? safe(active) : 0)
  const remaining = Math.round(allowance - safe(eaten))
  return {
    remaining,
    over: remaining < 0,
    allowance,
    ratioLeft: allowance > 0 ? Math.min(1, Math.max(0, remaining / allowance)) : 0,
  }
}

export function sleepDebtMin(durationsMin: number[], goalMin: number): number {
  return durationsMin.reduce((acc, d) => acc + Math.max(0, goalMin - d), 0)
}

export const kgToLb = (kg: number) => kg * 2.2046226218
export const lbToKg = (lb: number) => lb / 2.2046226218
export const cmToIn = (cm: number) => cm / 2.54
export const inToCm = (i: number) => i * 2.54
export const kmToMi = (km: number) => km * 0.6213711922
