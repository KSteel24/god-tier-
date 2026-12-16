# Reiseplaner (privat, iPhone-PWA) Spezifikation

Private, mobile-first Reiseplaner-PWA für Sir. Lokal gehostet, Daten in SQLite, keine Telemetrie.

## Anforderungen
- R1 Layout: Vollbild-Leaflet-Karte, schwebende Kategorie-Filter (Essen, Café, Sightseeing, Bar), Bottom-Sheet mit Tagesliste und drei Rastpunkten (peek, half, full), Bottom-Navigation (Karte, Reisen), Safe-Areas, dvh-Höhen.
- R2 PWA: Manifest (standalone), Icons 192/512/maskable/180, Service Worker (App-Shell, nie /api/*), Apple-Meta-Tags.
- R3 Persistenz: SQLite via better-sqlite3 in `data/reiseplaner.db`, Tabellen trips und spots, Duplikate je Reise über OSM-Kennung verhindert.
- R4 Webhook: `POST /api/import-shortcut` mit JSON `{url,text,imageBase64,tripId}`, Authorization `Bearer IMPORT_TOKEN`, fehlendes Token auf dem Server liefert 503 (fail closed), Größenlimit, JSON-Antwort mit gespeicherten Spots.
- R5 Extraktion: lokal per Regeln aus Text, Link und Kartenlinks (Hashtags, Pin-Emoji, Koordinaten); optional lokales LLM (OpenAI-kompatibel, z. B. Ollama) für Text und Bilder; Bild ohne LLM wird mit 422 abgelehnt.
- R6 Geocoding: Nominatim, höchstens 1 Anfrage pro Sekunde, generischer User-Agent, Reiseziel als Suchkontext.
- R7 Linkabruf: nur http(s), Ziel-IP wird beim Verbinden geprüft (kein privates Netz), Zeitlimit, Größenlimit, höchstens 3 Weiterleitungen.
- R8 Spot-Buttons: "In Apple Karten öffnen" (`maps://?q=`) und "In Google Maps öffnen".
- R9 Zugriffsschutz: Basic Auth über `APP_PASSWORD` für UI und Lese-API; in Produktion ohne Passwort 503; Webhook nutzt nur das Token.
- R10 Datenschutz: keine Fremd-CDNs, keine Fonts von Dritten, Security-Header (CSP in Produktion), README listet alle externen Verbindungen.

## Akzeptanzdetails
- R1 Rastpunkte: Wischen über 60 px oder schneller als 0,5 px/ms wechselt die Stufe, schnelles Wischen überspringt eine. Die Liste scrollt nur in Stufe full. Filter sind mehrfach wählbar, keine Auswahl zeigt alles. Höhen mit `100dvh`, Abstände mit `env(safe-area-inset-*)`, Eingabefelder mindestens 16 px.
- R2 Der Service Worker cacht nur `/_next/static`, Icons und Manifest, Navigation läuft network-first mit Offline-Seite, Kartenkacheln und `/api/*` nie.
- R3 Spalten von spots: trip_id, name, category, lat, lon, address, osm_type, osm_id, source_url, note, day, position. Teil-Unique-Index auf trip_id, osm_type, osm_id. WAL und Fremdschlüssel an.
- R4 Statuscodes: 401 falsches Token, 503 kein Server-Token, 413 Body über 12 MB, 400 ungültiges JSON oder Typen, 404 unbekannte tripId, 422 nichts erkannt oder Bild ohne LLM, 200 gespeichert. Ohne tripId gilt die neueste Reise, sonst wird eine angelegt. `imageBase64` höchstens 8 MB, nur PNG oder JPEG nach Magic-Bytes. `source_url` nur bei http(s), höchstens 2048 Zeichen. Das Bild wird nie gespeichert.
- R5 Regeln: Pin-Zeile, Kartenlinks (Google `/place/` und `@lat,lng`, Apple `q=` und `ll=`), Hashtag- und Stichwortkategorie (deutsch und englisch), Standard `other`. LLM-Ausgabe wird strikt validiert: Name höchstens 120 Zeichen, Kategorie aus der Liste sonst `other`, höchstens 10 Treffer. Koordinaten aus Links überspringen das Geocoding.
- R6 User-Agent `reiseplaner-private/1.0`, Mindestabstand 1100 ms, Treffer ohne Ergebnis führen zu einem Eintrag in `skipped`.
- R7 Blockiert: Loopback, private, Link-Local, Unique-Local und Multicast-Adressen (IPv4 und IPv6, auch IPv4-mapped). Zeitlimit 8 s, höchstens 512 KB Antwort.
- R9 Ausgenommen vom Passwort: Webhook (eigenes Token), Manifest, Icons, `sw.js`, `_next/static`. Benutzername wird ignoriert, Vergleich zeitkonstant.
- R10 Content-Security-Policy in Produktion: `default-src 'self'`, Bilder von `self`, `data:` und dem OSM-Kachelserver `tile.openstreetmap.org`, `frame-ancestors 'none'`.

## Nicht in diesem Plan
Tagesroute-Optimierung und manueller Upload-Button folgen im nächsten Plan. Das Schema (`day`, `position`) bereitet sie vor.
