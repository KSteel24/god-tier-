// Heutiger Kalendertag nach Ortszeit des Geräts (JJJJ-MM-TT), für Dateinamen.
const pad = (n) => String(n).padStart(2, '0');
export const todayISO = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
