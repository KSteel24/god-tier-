// Einstieg: Deep-Link-Modus und Ansicht nach Tageszeit.
export function parseMode(search) {
  if (typeof search !== 'string') return null;
  const mode = new URLSearchParams(search).get('mode');
  return mode === 'panic' || mode === 'checkin' ? mode : null;
}

export function pickView(date, mode) {
  if (mode === 'checkin') return 'checkin';
  if (mode === 'panic') return 'abend';
  const h = date.getHours();
  return h >= 6 && h < 11 ? 'checkin' : 'abend';
}
