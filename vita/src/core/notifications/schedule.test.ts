import { describe, expect, it } from 'vitest'
import { dueSlots, expectedGlasses, overdueDoses, shouldRemindWater, waterSlots, dosesForDay } from './schedule'

const at = (h: number, m = 0, d = 2) => new Date(2026, 5, d, h, m)

describe('waterSlots', () => {
  it('lists slots inside the window including both ends when aligned', () => {
    expect(waterSlots('08:00', '12:00', 120)).toEqual(['08:00', '10:00', '12:00'])
  })
  it('excludes slots after the window end', () => {
    expect(waterSlots('08:00', '11:00', 120)).toEqual(['08:00', '10:00'])
  })
  it('returns [] for invalid window or interval', () => {
    expect(waterSlots('22:00', '08:00', 60)).toEqual([])
    expect(waterSlots('08:00', '22:00', 0)).toEqual([])
  })
})

describe('expectedGlasses', () => {
  it('counts slots already passed', () => {
    expect(expectedGlasses(at(7), '08:00', '22:00', 120)).toBe(0)
    expect(expectedGlasses(at(10, 30), '08:00', '22:00', 120)).toBe(2)
    expect(expectedGlasses(at(23), '08:00', '22:00', 120)).toBe(8)
  })
})

describe('dueSlots', () => {
  it('returns slots in (last, now]', () => {
    expect(dueSlots(['08:00', '10:00', '12:00'], at(8, 30), at(10, 0))).toEqual(['10:00'])
    expect(dueSlots(['08:00', '10:00'], at(8, 0), at(8, 1))).toEqual([])
  })
})

describe('shouldRemindWater', () => {
  const base = { from: '08:00', to: '22:00', goalMl: 2500 }
  it('is false outside the window', () => {
    expect(shouldRemindWater({ ...base, now: at(6), drunkMl: 0 })).toBe(false)
    expect(shouldRemindWater({ ...base, now: at(22, 30), drunkMl: 0 })).toBe(false)
  })
  it('pauses once the goal is reached', () => {
    expect(shouldRemindWater({ ...base, now: at(12), drunkMl: 2500 })).toBe(false)
    expect(shouldRemindWater({ ...base, now: at(12), drunkMl: 800 })).toBe(true)
  })
})

describe('supplement doses', () => {
  const sup = { id: 1, name: 'Vitamin D', times: ['08:00', '20:00'], days: [0, 2, 4], active: true }
  it('respects weekdays (Mo=0), 2026-06-01 is a Monday', () => {
    expect(dosesForDay(sup, '2026-06-01').map((d) => d.time)).toEqual(['08:00', '20:00'])
    expect(dosesForDay(sup, '2026-06-02')).toEqual([])
  })
  it('flags untaken doses past the grace period as overdue', () => {
    const now = at(9, 0, 1)
    expect(overdueDoses(now, [sup], [], 30).map((d) => d.time)).toEqual(['08:00'])
    expect(overdueDoses(now, [sup], [{ supplementId: 1, day: '2026-06-01', time: '08:00' }], 30)).toEqual([])
    expect(overdueDoses(at(8, 10, 1), [sup], [], 30)).toEqual([])
  })
  it('ignores inactive supplements', () => {
    expect(overdueDoses(at(23, 0, 1), [{ ...sup, active: false }], [], 30)).toEqual([])
  })
})
