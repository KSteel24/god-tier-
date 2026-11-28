// Kalenderdatei (.ics, RFC 5545) für eine Frist: ganztägig, mit Erinnerungen. Rein lokal erzeugt.
import { addDays } from './dates.js';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const compact = (iso) => iso.replace(/-/g, '');
const enc = new TextEncoder();

/** Zeilen länger als 75 Byte werden gefaltet (Fortsetzungszeile beginnt mit Leerzeichen), nie mitten in einem UTF-8-Zeichen. */
export function fold(line) {
  if (enc.encode(line).length <= 75) return line;
  const out = []; let cur = '', bytes = 0, limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) { out.push(cur); cur = ' '; bytes = 1; limit = 75; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

/**
 * @param {{uid:string, summary:string, description?:string, date:string, alarmDays?:number[], stamp?:string}} e
 * date = Fristtag (ISO), stamp = Erzeugungszeit (UTC, Format JJJJMMTThhmmssZ)
 */
export function buildICS({ uid, summary, description = '', date, alarmDays = [3, 1], stamp }) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fristenpost//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${esc(uid)}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`,
    `SUMMARY:${esc(summary)}`,
  ];
  if (description) lines.push(`DESCRIPTION:${esc(description)}`);
  lines.push('TRANSP:TRANSPARENT');
  for (const d of alarmDays) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(summary)}`, `TRIGGER:-P${d}D`, 'END:VALARM');
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** UTC-Zeitstempel für DTSTAMP. */
export const icsStamp = (now = new Date()) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
