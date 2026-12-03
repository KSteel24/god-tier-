import { describe, expect, it } from 'vitest'
import { achievements, entryStreak, type AchData } from './achievements'

const base: AchData = { steps: [], stepGoal: 10000, water: {}, waterGoal: 2500, sleep: [], sleepGoal: 480, supStreak: 0, meals: 0, today: '2026-06-08' }
const get = (d: AchData, id: string) => achievements(d).find((a) => a.id === id)!

describe('entryStreak', () => {
  it('counts consecutive days with any entry, ending today or yesterday', () => {
    expect(entryStreak(new Set(['2026-06-08', '2026-06-07', '2026-06-06']), '2026-06-08')).toBe(3)
    expect(entryStreak(new Set(['2026-06-07', '2026-06-06']), '2026-06-08')).toBe(2)
    expect(entryStreak(new Set(['2026-06-05']), '2026-06-08')).toBe(0)
  })
})
describe('achievements', () => {
  it('everything locked on empty data', () => {
    expect(achievements(base).every((a) => !a.unlocked)).toBe(true)
  })
  it('7-day streak unlocks from steps or water entries', () => {
    const steps = Array.from({ length: 7 }, (_, i) => ({ day: `2026-06-0${i + 2}`, steps: 100 }))
    expect(get({ ...base, steps }, 'streak7').unlocked).toBe(true)
  })
  it('10k steps needs a day with 10000 steps', () => {
    expect(get({ ...base, steps: [{ day: '2026-06-01', steps: 9999 }] }, 'steps10k').unlocked).toBe(false)
    expect(get({ ...base, steps: [{ day: '2026-06-01', steps: 10000 }] }, 'steps10k').unlocked).toBe(true)
  })
  it('water goal and progress', () => {
    const a = get({ ...base, water: { '2026-06-01': 1250 } }, 'water')
    expect(a.unlocked).toBe(false)
    expect(a.progress).toBeCloseTo(0.5, 5)
    expect(get({ ...base, water: { '2026-06-01': 2500 } }, 'water').unlocked).toBe(true)
  })
  it('sleep needs 3 nights at goal', () => {
    const n = (k: number) => Array.from({ length: k }, (_, i) => ({ day: `2026-06-0${i + 1}`, minutes: 480 }))
    expect(get({ ...base, sleep: n(2) }, 'sleep3').unlocked).toBe(false)
    expect(get({ ...base, sleep: n(3) }, 'sleep3').unlocked).toBe(true)
  })
  it('supplement streak of 7', () => {
    expect(get({ ...base, supStreak: 7 }, 'sup7').unlocked).toBe(true)
    expect(get({ ...base, supStreak: 6 }, 'sup7').unlocked).toBe(false)
  })
})
