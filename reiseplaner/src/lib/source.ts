import type { DataSource } from "./data-source.ts";
import { geocode } from "./geocode.ts";
import { idbKv } from "./idb-kv.ts";
import { localSource } from "./local-source.ts";
import { remoteSource } from "./remote-source.ts";

/** NEXT_PUBLIC_MODE=local: alles auf dem Gerät (statischer Build). Sonst Server-Modus. */
export const isLocalMode = process.env.NEXT_PUBLIC_MODE === "local";

export const openSource = (): Promise<DataSource> =>
  isLocalMode ? localSource(idbKv, { geocode: (n, o) => geocode(n, o) }) : Promise.resolve(remoteSource());
