// Statuszeile oben: Wochentag, Tageszeit, Stimmung.
export function daypart(hour) {
  if (hour >= 5 && hour < 11) return 'Morgen';
  if (hour >= 11 && hour < 14) return 'Mittag';
  if (hour >= 14 && hour < 18) return 'Nachmittag';
  if (hour >= 18 && hour < 22) return 'Abend';
  return 'Nacht';
}

export function statusLine(date) {
  const day = date.toLocaleDateString('de-DE', { weekday: 'long' });
  const part = daypart(date.getHours());
  return `${day} ${part} · ${part === 'Nacht' ? 'Zeit für Ruhe' : 'Bereit zur Ruhe'}`;
}
