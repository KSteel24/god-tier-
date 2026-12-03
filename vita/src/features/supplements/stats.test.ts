import { describe, expect, it } from 'vitest'
import { complianceRate, dayCompliance, supplementStreak } from './stats'

const all = [0, 1, 2, 3, 4, 5, 6]
const sup = { id: 1, name: 'D3', times: ['08:00'], days: all, active: true, createdAt: new Date(2026, 4, 1).getTime() }
const took = (day: string) => ({ supplementId: 1, day, time: '08:00' })

describe('dayCompliance', () => {
  it('counts due and taken doses', () => {
    expect(dayCompliance([sup], [took('2026-06-01')], '2026-06-01')).toEqual({ due: 1, taken: 1 })
    expect(dayCompliance([sup], [], '2026-06-01')).toEqual({ due: 1, taken: 0 })
  })
  it('ignores intakes of deleted supplements', () => {
    expect(dayCompliance([sup], [{ supplementId: 9, day: '2026-06-01', time: '08:00' }], '2026-06-01').taken).toBe(0)
  })
})

describe('supplementStreak', () => {
  it('counts consecutive complete days before today', () => {
    const intakes = ['2026-05-30', '2026-05-31', '2026-06-01'].map(took)
    expect(supplementStreak([sup], intakes, '2026-06-02')).toBe(3)
  })
  it('adds today only when today is complete', () => {
    const intakes = ['2026-05-31', '2026-06-01', '2026-06-02'].map(took)
    expect(supplementStreak([sup], intakes, '2026-06-02')).toBe(3)
  })
  it('stops at the first missed day', () => {
    const intakes = ['2026-05-29', '2026-06-01'].map(took)
    expect(supplementStreak([sup], intakes, '2026-06-02')).toBe(1)
  })
  it('is 0 without supplements', () => {
    expect(supplementStreak([], [], '2026-06-02')).toBe(0)
  })
  it('skips days without scheduled doses', () => {
    const wk = { ...sup, days: [0] } // Mondays only; 2026-06-01 is Monday
    expect(supplementStreak([wk], [took('2026-06-01'), took('2026-05-25')], '2026-06-03')).toBe(2)
  })
})

describe('complianceRate', () => {
  it('is taken/due over the n days before today, null when nothing was due', () => {
    expect(complianceRate([sup], [took('2026-06-01')], '2026-06-02', 2)).toBeCloseTo(0.5, 5)
    expect(complianceRate([], [], '2026-06-02', 7)).toBeNull()
  })
})
