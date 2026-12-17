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

## iPhone-Modus ohne Server (alles auf dem Gerät)
Für das iPhone 17 Pro (402×874 pt, Dynamic Island, Home-Indikator) gibt es einen statischen Build ohne PC und ohne Server:

```bash
npm run build:local   # erzeugt dist-local/ (nur statische Dateien)
```

`dist-local/` wird auf einen beliebigen statischen Host mit HTTPS gelegt (Veröffentlichung nur nach Freigabe). Dann in Safari öffnen und „Zum Home-Bildschirm“ wählen.

- Unterpfad-Hosting (z. B. GitHub Pages): `BASE_PATH=/god-tier- npm run build:local`. Auf GitHub Pages gelten die Header aus `_headers` nicht, die CSP fehlt dort.
- Daten liegen nur auf dem iPhone (IndexedDB), nach jeder Änderung gespeichert. Sicherung: Reisen → „Sicherung speichern“ (JSON-Datei) und „Wiederherstellen“.
- Orte hinzufügen: **+** in der Liste, Text oder Link einfügen („Aus Zwischenablage einfügen“). Erkannt werden Kartenlinks mit Koordinaten, Zeilen mit 📍 und Hashtags wie #bar.
- Kein Seitenabruf (Browser-Sperre) und keine Bild-KI. Kurzbefehl-Rezept: „Text aus Bild extrahieren“ (Screenshot) oder „Inhalte von URL abrufen“ (Seitentext), Ergebnis „In Zwischenablage kopieren“, dann in der App einfügen.
- Externe Verbindungen: Kacheln von tile.openstreetmap.org und Ortssuche bei nominatim.openstreetmap.org (Ortsnamen gehen dorthin). Sonst nichts.
- Offline: App-Shell und Daten starten ohne Netz; Kartenkacheln und neue Ortssuche brauchen Netz.
- Grenze: Ein Import per „URL öffnen“ in Safari landet eventuell nicht im installierten Home-Bildschirm-Eintrag (iOS trennt den Speicher). Nicht auf einem echten Gerät geprüft.

## Kurzbefehl „Orte aus Video" (iPhone-Modus, alles auf dem Gerät)
Screenshot vom Video, der Kurzbefehl liest den Text und lässt Apples Modell auf dem Gerät die Orte als Zeilen ausgeben. Nichts geht an Dritte.

1. Kurzbefehle-App, neuer Kurzbefehl „Orte aus Video".
2. **Aktuellen Screenshot aufnehmen** (oder „Fotos suchen", Letzte 1).
3. **Text aus Bild extrahieren.**
4. **Modell verwenden**, Modell „Auf dem Gerät", Eingabe: Text aus Bild plus die Eingabe des Kurzbefehls (Teilen-Menü: Beschreibung oder Link), Anweisung:
   „Nenne alle genannten Orte (Restaurants, Cafés, Bars, Sehenswürdigkeiten). Pro Ort eine Zeile im Format `📍Name, Stadt #kategorie`. kategorie ist genau eines von: restaurant, cafe, bar, sightseeing. Keine Erklärung, nur die Zeilen. Wenn kein Ort vorkommt, antworte mit einem leeren Text."
5. **In Zwischenablage kopieren.**
6. In der App: Plus, „Aus Zwischenablage einfügen", „Orte suchen".

Die App versteht diese Zeilen ohne weitere Hilfe, auch mehrere Orte pro Video.

## Kurzbefehl „Teilen" mit Zwischenablage-Import (TRAVEL_IMPORT)
Teilen-Menü in TikTok oder Instagram, der Kurzbefehl legt einen Block in die Zwischenablage, die App liest ihn beim Öffnen, beim Zurückkehren und über den gelben Knopf „Geteilten Link aus Zwischenablage importieren". Die App füllt nur Felder vor und speichert nie von selbst.

Format der Zwischenablage (genau so, erste Zeile ohne Leerzeichen davor):

```
TRAVEL_IMPORT::
URL: https://vm.tiktok.com/…
TITLE: Titel oder Beschreibung
RAW: restlicher Text, auch mehrzeilig
```

Kurzbefehl, im Teilen-Menü sichtbar (Eingabe: URLs):
1. **Inhalte von URL abrufen** (Eingabe: Kurzbefehl-Eingabe). Das lädt die Seite direkt vom iPhone.
2. **Text abgleichen** mit `og:title" content="(.*?)"`, Ergebnis „Titel".
3. **Text abgleichen** mit `og:description" content="(.*?)"`, Ergebnis „Beschreibung".
4. **Text**: `TRAVEL_IMPORT::` Zeilenumbruch `URL: ` Kurzbefehl-Eingabe, Zeilenumbruch `TITLE: ` Titel, Zeilenumbruch `RAW: ` Beschreibung.
5. **In Zwischenablage kopieren**, dann die App öffnen.

Erkennung: 📍-Zeile, @-Erwähnung und Städte aus Hashtags; Plattform-Standardtext („1.234 likes, 56 comments …", „TikTok video from …", „original sound …") wird entfernt. Ohne Ort wird der bereinigte Titel vorbelegt. Beim automatischen Lesen zeigt iOS evtl. die Rückfrage „Einfügen erlauben"; der gelbe Knopf funktioniert immer.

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

## Telegram-Bot (optional, eigener Cloudflare-Worker)
Ein Bot nimmt geteilte TikTok-Links entgegen und antwortet mit den erkannten Orten zum Einfügen in die App. Er speichert nichts, protokolliert nichts und antwortet nur der eigenen Chat-ID. Instagram und YouTube werden nicht abgerufen (die Plattformen sperren das); dort die Beschreibung kopieren und als Text senden.

1. Bot mit `@BotFather` anlegen, Token behalten.
2. `node bridge/deploy.mjs` (mit `NODE_USE_ENV_PROXY=1`, falls ein Proxy genutzt wird) lädt den Worker `reise-bot` hoch und erzeugt das Webhook-Geheimnis.
3. Im Cloudflare-Dashboard unter Worker, Einstellungen, Variablen das Secret `BOT_TOKEN` eintragen.
4. Webhook setzen: `<Worker-Adresse>/setup` einmal in Safari öffnen. Der Worker registriert sich selbst bei Telegram, das Geheimnis bleibt in Cloudflare.
5. Dem Bot `/id` schreiben, die Chat-ID mit `node bridge/deploy.mjs --chat-id=<ID>` eintragen. Ab dann antwortet der Bot nur diesem Chat.

Bedrohungsmodell: Ohne Geheimnis im Header 401, fremde Chats bekommen keine Antwort, abgerufen werden nur TikTok-Hosts (je Weiterleitung geprüft, 2 MB, 8 s), Links und Texte werden nicht gespeichert. Telegram selbst sieht die Nachrichten (Bots sind nicht Ende-zu-Ende verschlüsselt).
