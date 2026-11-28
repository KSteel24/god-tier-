// Einstellungen: Farbwelt, Klang, Hintergrund. Kleine, streng geprüfte Liste.
export const ACCENTS = [
  { id: 'gold', name: 'Gold' }, { id: 'ice', name: 'Eisblau' }, { id: 'rose', name: 'Rosé' }, { id: 'mint', name: 'Mint' },
];
export const DEFAULTS = { accent: 'gold', sound: false, bg: true };

/** Baut gültige Einstellungen aus beliebigem Eingang. Unbekanntes und Falsches fällt auf die Vorgabe zurück. */
export function cleanSettings(raw) {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return { accent: ACCENTS.some((a) => a.id === o.accent) ? o.accent : DEFAULTS.accent, sound: o.sound === true, bg: o.bg !== false };
}
