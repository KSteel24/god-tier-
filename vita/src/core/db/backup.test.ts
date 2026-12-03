import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { buildBackup, parseBackup, restoreBackup, wipeAll } from './backup'

beforeEach(async () => { await wipeAll() })

describe('backup', () => {
  it('round-trips data through export, wipe and import', async () => {
    await db.water.add({ day: '2026-06-02', ts: 1, ml: 250 })
    await db.steps.put({ day: '2026-06-02', steps: 4200, source: 'manual' })
    const json = JSON.stringify(await buildBackup({ a: 1 }))
    await wipeAll()
    expect(await db.water.count()).toBe(0)
    await restoreBackup(parseBackup(json))
    expect(await db.water.count()).toBe(1)
    expect((await db.steps.get('2026-06-02'))?.steps).toBe(4200)
  })
  it('rejects non-vita and broken files', () => {
    expect(() => parseBackup('nope')).toThrow(/JSON/)
    expect(() => parseBackup('{"app":"x"}')).toThrow(/Vita/)
    expect(() => parseBackup('{"app":"vita","schema":999,"tables":{}}')).toThrow(/neueren/)
    expect(() => parseBackup('{"app":"vita","schema":1,"tables":{"water":5}}')).toThrow(/beschädigt/)
  })
  it('accepts an older schema without favorites', async () => {
    await restoreBackup(parseBackup('{"app":"vita","schema":1,"tables":{"water":[{"day":"2026-06-02","ts":1,"ml":200}]}}'))
    expect(await db.water.count()).toBe(1)
    expect(await db.favorites.count()).toBe(0)
  })
  it('keeps old data when an import fails mid-way', async () => {
    await db.water.add({ day: '2026-06-02', ts: 1, ml: 250 })
    const bad = parseBackup('{"app":"vita","schema":2,"tables":{"intakes":[{"supplementId":1,"day":"d","time":"t","takenAt":1},{"supplementId":1,"day":"d","time":"t","takenAt":2}]}}')
    await expect(restoreBackup(bad)).rejects.toBeTruthy()
    expect(await db.water.count()).toBe(1)
  })
})
