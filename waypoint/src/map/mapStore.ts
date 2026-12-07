import Dexie, {type Table} from 'dexie';
import {FileSource, type Source} from 'pmtiles';

interface MapRow { id: string; blob: Blob }

class MapDb extends Dexie {
  maps!: Table<MapRow, string>;
  constructor() {
    super('waypoint-maps');
    this.version(1).stores({ maps: 'id' });
  }
}
const db = new MapDb();

export class MapMissingError extends Error {
  constructor(public readonly id: string) {
    super(`Karte "${id}" ist nicht auf dem Gerät gespeichert`);
    this.name = 'MapMissingError';
  }
}

export async function saveMap(id: string, blob: Blob): Promise<void> {
  await db.maps.put({ id, blob });
}

export async function loadMap(id: string): Promise<Blob> {
  const row = await db.maps.get(id);
  if (!row) throw new MapMissingError(id);
  return row.blob;
}

/** Liest Kacheln direkt aus dem gespeicherten Blob, ohne Netzzugriff. */
export async function openMapSource(id: string): Promise<Source> {
  return new FileSource(new File([await loadMap(id)], id));
}
