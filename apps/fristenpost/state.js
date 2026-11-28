// Gemeinsamer Zustand. Nur die Ansichten ändern ihn, alles Rechnen steckt in reinen Modulen.
import { storage } from './storage.js';
import { toast } from './dom.js';
import { T } from './strings.js';

export const S = {
  cases: storage.loadCases(),
  profile: storage.profile(),
  open: null,   // geöffneter Vorgang in der Liste
};

/** Speichert die Vorgänge; meldet, wenn das nicht geht. */
export function save() {
  if (!storage.saveCases(S.cases)) toast(T.saveFailed, 7000);
}
export const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
