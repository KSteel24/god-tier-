import { describe, expect, it } from 'vitest'
import {
  ACTIVITY_FACTORS, bmr, calorieBudget, distanceKm, glassCount, goalKcal, kgToLb, cmToIn,
  kmToMi, sleepDebtMin, stepActiveKcal, stepLengthCm, tdee, waterGoalMl, workoutKcal,
} from './index'

describe('bmr (Mifflin-St Jeor)', () => {
  it('male: 10kg + 6.25cm - 5age + 5', () => {
    expect(bmr({ sex: 'male', kg: 80, cm: 180, age: 30 })).toBeCloseTo(1780, 5)
  })
  it('female: 10kg + 6.25cm - 5age - 161', () => {
    expect(bmr({ sex: 'female', kg: 60, cm: 165, age: 30 })).toBeCloseTo(1320.25, 5)
  })
  it('diverse is the mean of male and female', () => {
    const p = { kg: 70, cm: 175, age: 40 }
    const m = bmr({ sex: 'male', ...p })
    const f = bmr({ sex: 'female', ...p })
    expect(bmr({ sex: 'diverse', ...p })).toBeCloseTo((m + f) / 2, 5)
  })
})

describe('tdee and goal', () => {
  it('uses the five activity factors', () => {
    expect(ACTIVITY_FACTORS).toEqual([1.2, 1.375, 1.55, 1.725, 1.9])
    expect(tdee(1780, 0)).toBeCloseTo(2136, 5)
    expect(tdee(1780, 4)).toBeCloseTo(3382, 5)
  })
  it('clamps an out-of-range activity level', () => {
    expect(tdee(1000, 9)).toBeCloseTo(1900, 5)
    expect(tdee(1000, -3)).toBeCloseTo(1200, 5)
  })
  it('lose -15%, maintain 0, gain +10% by default', () => {
    expect(goalKcal(2000, 'lose')).toBe(1700)
    expect(goalKcal(2000, 'maintain')).toBe(2000)
    expect(goalKcal(2000, 'gain')).toBe(2200)
  })
  it('accepts a custom percentage override', () => {
    expect(goalKcal(2000, 'lose', -20)).toBe(1600)
  })
})

describe('steps and distance', () => {
  it('suggests step length from height per sex', () => {
    expect(stepLengthCm('male', 180)).toBeCloseTo(74.7, 5)
    expect(stepLengthCm('female', 170)).toBeCloseTo(70.21, 5)
    expect(stepLengthCm('diverse', 175)).toBeCloseTo(175 * 0.414, 5)
  })
  it('distance = steps x step length', () => {
    expect(distanceKm(10000, 75)).toBeCloseTo(7.5, 5)
    expect(distanceKm(0, 75)).toBe(0)
  })
  it('ignores negative or NaN input', () => {
    expect(distanceKm(-5, 75)).toBe(0)
    expect(distanceKm(Number.NaN, 75)).toBe(0)
  })
  it('walking kcal = 0.5 kcal/kg/km', () => {
    expect(stepActiveKcal(10000, 75, 80)).toBeCloseTo(300, 5)
  })
  it('workout kcal = MET x kg x hours', () => {
    expect(workoutKcal(8, 70, 30)).toBeCloseTo(280, 5)
  })
})

describe('water', () => {
  it('goal = 35 ml x kg rounded to 50', () => {
    expect(waterGoalMl(80)).toBe(2800)
    expect(waterGoalMl(72)).toBe(2500)
  })
  it('glass count rounds up and is at least 1', () => {
    expect(glassCount(2800, 250)).toBe(12)
    expect(glassCount(100, 250)).toBe(1)
    expect(glassCount(2500, 0)).toBe(1)
  })
})

describe('calorie budget', () => {
  it('remaining = goal - eaten + active', () => {
    const b = calorieBudget({ goal: 2000, eaten: 1200, active: 300 })
    expect(b.remaining).toBe(1100)
    expect(b.over).toBe(false)
    expect(b.ratioLeft).toBeCloseTo(1100 / 2300, 5)
  })
  it('marks overshoot and keeps the ratio at 0', () => {
    const b = calorieBudget({ goal: 2000, eaten: 2600, active: 100 })
    expect(b.remaining).toBe(-500)
    expect(b.over).toBe(true)
    expect(b.ratioLeft).toBe(0)
  })
  it('does not add activity when disabled', () => {
    expect(calorieBudget({ goal: 2000, eaten: 500, active: 400, addActive: false }).remaining).toBe(1500)
  })
})

describe('sleep debt and units', () => {
  it('debt sums only the shortfall', () => {
    expect(sleepDebtMin([420, 540, 480], 480)).toBe(60)
    expect(sleepDebtMin([], 480)).toBe(0)
  })
  it('converts units', () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 2)
    expect(cmToIn(100)).toBeCloseTo(39.3701, 3)
    expect(kmToMi(10)).toBeCloseTo(6.21371, 4)
  })
})
