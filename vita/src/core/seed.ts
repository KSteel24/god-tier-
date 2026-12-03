import { dayKey, lastDays, resolveSleepRange, sleepMinutes } from './date'
import { db } from './db/db'

/** Deterministic pseudo-random so the demo looks the same every time. */
const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x) }

export async function seedDemo(): Promise<void> {
  const today = dayKey()
  const days = lastDays(today, 14)
  await db.transaction('rw', db.tables, async () => {
    await removeDemoInner()
    for (const [i, day] of days.entries()) {
      const isToday = day === today
      await db.steps.put({ day, steps: Math.round((isToday ? 4200 : 6500 + rnd(i, 1) * 6500)), source: 'manual', demo: 1 })
      const [h, m] = [7 + Math.floor(rnd(i, 2) * 2), Math.floor(rnd(i, 3) * 60)]
      const { bed, wake } = resolveSleepRange(day, '23:' + String(Math.floor(rnd(i, 4) * 50)).padStart(2, '0'), `0${h}:${String(m).padStart(2, '0')}`)
      await db.sleep.add({ day, bed: bed.getTime(), wake: wake.getTime(), minutes: sleepMinutes(bed, wake), quality: 2 + Math.floor(rnd(i, 5) * 4), demo: 1 })
      const glasses = isToday ? 4 : 6 + Math.floor(rnd(i, 6) * 6)
      for (let g = 0; g < glasses; g++) await db.water.add({ day, ts: new Date(day + 'T08:00:00').getTime() + g * 5400000, ml: 250, demo: 1 })
      if (!isToday) {
        const meals = [['Haferflocken mit Beeren', 420, 'breakfast'], ['Linsensuppe mit Brot', 640, 'lunch'], ['Ofengemüse mit Feta', 700, 'dinner'], ['Apfel und Nüsse', 220, 'snack']] as const
        for (const [name, kcal, type] of meals) await db.meals.add({ day, ts: new Date(day + 'T12:00:00').getTime(), name, kcal: Math.round(kcal * (0.9 + rnd(i, 7) * 0.25)), type, demo: 1 })
      }
      if (i % 3 === 0) await db.workouts.add({ day, ts: new Date(day + 'T18:00:00').getTime(), name: 'Laufen', minutes: 35, met: 9, kcal: 9 * 70 * (35 / 60), demo: 1 })
    }
    for (const [name, kcal, type] of [['Haferflocken mit Beeren', 420, 'breakfast'], ['Kaffee mit Milch', 60, 'snack']] as const)
      await db.meals.add({ day: today, ts: Date.now() - 3600000, name, kcal, type, demo: 1 })
    const vitD = (await db.supplements.add({ name: 'Vitamin D3', dose: 2000, unit: 'IE', times: ['08:00'], days: [0, 1, 2, 3, 4, 5, 6], note: 'Zum Frühstück', color: '#ffd24a', icon: 'sun', active: true, createdAt: Date.now() - 15 * 86400000, demo: 1 })) as number
    const mag = (await db.supplements.add({ name: 'Magnesium', dose: 300, unit: 'mg', times: ['21:00'], days: [0, 1, 2, 3, 4, 5, 6], note: '', color: '#9a7bff', icon: 'pill', active: true, createdAt: Date.now() - 15 * 86400000, demo: 1 })) as number
    for (const [i, day] of days.slice(0, -1).entries()) {
      if (rnd(i, 8) > 0.15) await db.intakes.add({ supplementId: vitD, day, time: '08:00', takenAt: new Date(day + 'T08:10:00').getTime(), demo: 1 })
      if (rnd(i, 9) > 0.3) await db.intakes.add({ supplementId: mag, day, time: '21:00', takenAt: new Date(day + 'T21:05:00').getTime(), demo: 1 })
    }
    await db.intakes.add({ supplementId: vitD, day: today, time: '08:00', takenAt: new Date(today + 'T08:05:00').getTime(), demo: 1 })
  })
}

async function removeDemoInner() {
  for (const t of db.tables) {
    const keys = await t.filter((r: { demo?: number }) => r.demo === 1).primaryKeys()
    if (keys.length) await t.bulkDelete(keys)
  }
}

export async function removeDemo(): Promise<void> {
  await db.transaction('rw', db.tables, removeDemoInner)
}
