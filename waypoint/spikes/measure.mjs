// Messung R4: Anteil benannter Orte mit opening_hours im Demo-Ausschnitt Kyoto (OSM, Overpass).
// Aufruf: node waypoint/spikes/measure.mjs   (eine Abfrage je Gruppe, nacheinander, Fair-Use der Overpass-Betreiber)
import {coverage} from './opening-hours.mjs';

const BBOX = '34.95,135.70,35.05,135.82'; // Süd, West, Nord, Ost
const ENDPOINT = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
const GROUPS = [
  ['Restaurant', '["amenity"="restaurant"]'],
  ['Café', '["amenity"="cafe"]'],
  ['Bar', '["amenity"="bar"]'],
  ['Museum', '["tourism"="museum"]'],
  ['Sehenswürdigkeit', '["tourism"="attraction"]'],
];
const THRESHOLD = 0.6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const rows = [];
for (const [name, filter] of GROUPS) {
  const query = `[out:json][timeout:60];nwr${filter}["name"](${BBOX});out tags;`;
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', 'user-agent': 'waypoint-spike/0.0' },
      body: 'data=' + encodeURIComponent(query),
    });
  } catch (e) {
    console.error(`Abfrage "${name}" fehlgeschlagen: ${e.message}`);
    process.exit(2);
  }
  if (!res.ok) { console.error(`Abfrage "${name}" lieferte HTTP ${res.status}`); process.exit(2); }
  const { elements } = await res.json();
  rows.push([name, coverage(elements)]);
  await sleep(2000);
}

const pct = (r) => (r * 100).toFixed(0) + ' %';
console.log(`Abfragezeitpunkt: ${new Date().toISOString()}, Bereich ${BBOX}\n`);
console.log('| Gruppe | Orte | mit Tag | Anteil |\n|---|---|---|---|');
for (const [n, c] of rows) console.log(`| ${n} | ${c.total} | ${c.withHours} | ${pct(c.ratio)} |`);
const food = rows.filter(([n]) => n === 'Restaurant' || n === 'Café').map(([, c]) => c);
const total = food.reduce((s, c) => s + c.total, 0), tagged = food.reduce((s, c) => s + c.withHours, 0);
const ratio = total ? tagged / total : 0;
console.log(`\nRestaurants und Cafés zusammen: ${tagged} von ${total} (${pct(ratio)}), Schwelle ${THRESHOLD * 100} %`);
console.log(ratio >= THRESHOLD ? 'ENTSCHEIDUNG: Öffnungszeiten kommen in den Kernbau.' : 'ENTSCHEIDUNG: Öffnungszeiten nur per manueller Eingabe.');
