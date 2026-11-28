// Kalenderdatei (.ics, RFC 5545) mit täglicher oder wöchentlicher Erinnerung. Rein lokal erzeugt.
import { nextOnOrAfter } from './dates.js';

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const enc = new TextEncoder();
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Zeilen länger als 75 Byte werden gefaltet, nie mitten in einem UTF-8-Zeichen. */
export function fold(line) {
  if (enc.encode(line).length <= 75) return line;
  const out = []; let cur = '', bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > 75) { out.push(cur); cur = ' '; bytes = 1; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n');
}

/**
 * @param {{uid:string, summary:string, description?:string, time:string, days:number[], from:string, stamp:string}} e
 * time = "HH:MM" (Ortszeit des Kalenders), days = Wochentage 0 (So) bis 6 (Sa), from = frühester Starttag (ISO)
 */
export function buildReminderICS({ uid, summary, description = '', time, days, from, stamp }) {
  const start = nextOnOrAfter(from, days).replace(/-/g, '');
  const rule = days.length === 7 ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${[...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => BYDAY[d]).join(',')}`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sternbild//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${esc(uid)}`, `DTSTAMP:${stamp}`,
    `DTSTART:${start}T${time.replace(':', '')}00`, 'DURATION:PT15M', `RRULE:${rule}`,
    `SUMMARY:${esc(summary)}`,
  ];
  if (description) lines.push(`DESCRIPTION:${esc(description)}`);
  lines.push('TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(summary)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** UTC-Zeitstempel für DTSTAMP. */
export const icsStamp = (now = new Date()) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
