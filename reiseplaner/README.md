# Reiseplaner

Private, mobile-first Reiseplaner-PWA für das iPhone. Vollbild-Karte (Leaflet + OpenStreetMap), schwebende Kategorie-Filter, hochziehbares Bottom-Sheet mit Tagesliste, Bottom-Navigation. Daten liegen lokal in SQLite, keine Telemetrie, kein Konto.

**Stand:** Layout, PWA, Webhook `/api/import-shortcut`, Extraktion, Geocoding, Apple-/Google-Maps-Buttons, Tagesroute optimieren.
**Offen:** manueller Upload-Button.

## Tagesroute

Im Sheet Tage wählen (1 bis 14) und "Tagesroute optimieren" tippen. Die Spots werden nach Nähe gruppiert (k-Means, Nähe vor Ausgewogenheit, höchstens das 1,5-Fache des Durchschnitts je Tag), die Reihenfolge je Tag per Nächster-Nachbar plus 2-opt verkürzt (Luftlinie, kein Straßen-Routing). Tage werden von West nach Ost nummeriert. Bestehende Tageszuordnung wird nach Rückfrage überschrieben. Auf der Karte zeigt eine Linie je Tag die Reihenfolge, die Tagesüberschrift die Luftlinien-Strecke.

## Start

```bash
cp .env.example .env.local          # dann Werte setzen (siehe unten)
npm install
npm run build && npm start -- -H 0.0.0.0 -p 3000
```

Node ≥ 22. Entwicklung: `npm run dev` (localhost, ohne Service Worker und CSP).

| Variable | Zweck |
|---|---|
| `APP_PASSWORD` | Schutz für UI und Lese-API (Basic Auth, Benutzername egal). In Produktion ohne Wert antwortet die App mit 503. |
| `IMPORT_TOKEN` | Bearer-Token für den Webhook. Ohne Wert antwortet er mit 503. Erzeugen: `openssl rand -hex 32`. |
| `LLM_BASE_URL`, `LLM_MODEL` | Optional, nur lokal (z. B. Ollama `http://localhost:11434/v1`). Nötig für Screenshots. |
| `DB_PATH` | Optional, Standard `./data/reiseplaner.db`. |

## Auf dem iPhone

Der Service Worker und "Zum Home-Bildschirm" brauchen HTTPS. Privat und ohne öffentliche Adresse: Server im eigenen VPN (z. B. Tailscale, `tailscale serve --bg 3000`) betreiben. Safari öffnen, Teilen, "Zum Home-Bildschirm". Nie ohne Passwort ins offene Internet stellen (kein Schutz gegen Passwort-Raten).

## Kurzbefehl

Aktion "Inhalte von URL abrufen":
- URL `https://<dein-host>/api/import-shortcut`, Methode `POST`
- Header `Authorization: Bearer <IMPORT_TOKEN>`
- Anfragetext JSON: `url` (Link aus dem Teilen-Menü), `text` (geteilter Text), `imageBase64` (Bild, "Base64-Codierung" ohne Zeilenumbrüche, PNG oder JPEG, höchstens 8 MB), `tripId` (optional, sonst neueste Reise)
- Antwort enthält `message`: mit "Mitteilung anzeigen" ausgeben.

| Status | Bedeutung |
|---|---|
| 200 | gespeichert (`spots`, bereits vorhandene mit `duplicate: true`, nicht gefundene in `skipped`) |
| 400 / 413 | ungültige Eingabe / Anfrage zu groß |
| 401 / 503 | falsches Token / Server ohne `IMPORT_TOKEN` |
| 404 | `tripId` unbekannt |
| 422 | kein Ort erkannt oder gefunden, Screenshot ohne lokales LLM |
| 502 | lokales LLM nicht erreichbar |

## Extraktion

Ohne KI: Kartenlinks (Google Maps, Apple Karten, inklusive Koordinaten), Pin-Zeilen (`📍 Name, Stadt`), Hashtags und Stichwörter für die Kategorie, kurzer Text ohne Link als Ortsname. Wenn das nichts ergibt, wird bei einem Link dessen Titel und Beschreibung abgerufen. Mit lokalem LLM zusätzlich Fließtext und Screenshots. Die Koordinaten kommen von Nominatim, das Reiseziel der Reise dient als Suchkontext.

## Externe Verbindungen (vollständige Liste)

| Wer | Wohin | Was geht raus |
|---|---|---|
| Browser | `tile.openstreetmap.org` | Kartenausschnitt, IP, Referer (Ursprung) |
| Server | `nominatim.openstreetmap.org` | Ortsname plus Hinweis/Reiseziel, höchstens 1 Anfrage pro Sekunde |
| Server | geteilter Link (nur wenn der Text nichts ergibt) | IP des Servers |
| Server | `LLM_BASE_URL` | Text/Bild, nur wenn gesetzt, gedacht für lokale Dienste |

Keine Analytics, keine Fremd-Fonts, kein CDN, Next.js-Telemetrie aus (`NEXT_TELEMETRY_DISABLED=1`). Nominatim und die OSM-Kacheln sind für leichte private Nutzung gedacht ([Nutzungsrichtlinien](https://operations.osmfoundation.org/policies/)).

## Sicherheit

- Webhook: Bearer-Token (zeitkonstanter Vergleich), Größenlimit schon beim Lesen, Bildformat per Magic-Bytes.
- Linkabruf: nur http(s), Zieladresse wird beim Verbinden geprüft (kein privates Netz, Loopback, Link-Local, CGNAT/Tailnet), höchstens 3 Weiterleitungen, 8 s, 512 KB.
- Geteilter Inhalt ist Datenquelle, nie Anweisung; LLM-Ausgabe wird gegen ein festes Schema geprüft.
- CSP in Produktion, `X-Frame-Options: DENY`, Schreib-API nur same-origin.

## Entwicklung

```bash
npm test          # node:test, ohne Zusatzabhängigkeiten
npm run typecheck
```

Reine Logik liegt in `src/lib` (testbar ohne Framework), Routen und Komponenten sind dünn darüber. Icons: `public/icons/icon.svg`, PNGs mit `scripts/make-icons.mjs` (Playwright, nicht Teil der App).
