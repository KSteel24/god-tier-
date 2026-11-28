// Gemeinsamer Zustand. Nur die Ansichten ändern ihn über commit(); alles Rechnen steckt in reinen Modulen.
import { storage } from './storage.js';
import { toast } from './dom.js';
import { bus } from './bus.js';
import { T } from './strings.js';
import { todayISO } from './dates.js';

export const S = { habits: storage.loadHabits(), settings: storage.settings() };
export const today = () => todayISO();
export const find = (id) => S.habits.find((h) => h.id === id);
export const active = () => S.habits.filter((h) => !h.archived);
export const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/** Setzt die neue Liste, speichert und sagt allen Ansichten Bescheid. info.justLit = { id, index } lässt einen Stern aufleuchten. */
export function commit(habits, info = {}) {
  S.habits = habits;
  if (!storage.saveHabits(habits)) toast(T.saveFailed, 7000);
  bus.emit('habits-changed', info);
}
export const replace = (h, info) => commit(S.habits.map((x) => (x.id === h.id ? h : x)), info);

/** Ändert Einstellungen, speichert sie und wendet die Farbwelt sofort an. */
export function setSetting(patch) {
  S.settings = { ...S.settings, ...patch };
  storage.setSettings(S.settings);
  applyTheme();
  bus.emit('settings-changed');
}
export function applyTheme() { document.documentElement.dataset.accent = S.settings.accent; }
