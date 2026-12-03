import { db, SCHEMA_VERSION, TABLES, type TableName } from './db'

export interface Backup {
  app: 'vita'
  schema: number
  exportedAt: string
  settings: unknown
  tables: Record<TableName, unknown[]>
}

export async function buildBackup(settings: unknown): Promise<Backup> {
  const tables = {} as Record<TableName, unknown[]>
  for (const t of TABLES) tables[t] = await db.table(t).toArray()
  return { app: 'vita', schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), settings, tables }
}

export function parseBackup(text: string): Backup {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new Error('Datei ist kein gültiges JSON.') }
  const b = raw as Partial<Backup>
  if (!b || b.app !== 'vita' || typeof b.schema !== 'number' || !b.tables) throw new Error('Das ist keine Vita-Sicherung.')
  if (b.schema > SCHEMA_VERSION) throw new Error('Sicherung stammt aus einer neueren Version. Bitte Vita aktualisieren.')
  for (const t of TABLES) {
    const rows = (b.tables as Record<string, unknown>)[t]
    if (rows !== undefined && !Array.isArray(rows)) throw new Error(`Tabelle "${t}" ist beschädigt.`)
  }
  return b as Backup
}

/** Replaces all local data atomically. Missing tables (older schema) are treated as empty. */
export async function restoreBackup(b: Backup): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      const rows = (b.tables as Record<string, unknown[]>)[t] ?? []
      if (rows.length) await db.table(t).bulkAdd(rows)
    }
  })
}

export async function wipeAll(): Promise<void> {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear()
  })
}
