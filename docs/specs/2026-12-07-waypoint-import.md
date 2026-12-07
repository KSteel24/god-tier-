# WAYPOINT Import-Pipeline Spezifikation

Zweck: Ein eingefügter Link wird zu Orten, die Sir bestätigt. Grundlage sind `docs/specs/2026-12-07-waypoint-app.md` und der Build-Brief (Abschnitt 5, Link zu Spots), soweit er ohne KI, Konto und eigenen Server auskommt.

## Entscheidungen von Sir (bindend)
- Link und Textabruf laufen über Sirs eigenen Cloudflare-Worker `waypoint`, sonst über keinen Dritten.
- Ortsnamen gehen erst nach Bestätigung an Nominatim (OpenStreetMap). Die Frage nennt den Host und fragt "VPN an?".
- Kein KI-Dienst, kein Konto, keine Telemetrie. Die Pipeline ist deterministisch.
- Nichts wird stillschweigend gespeichert, außer ein Maps-Link mit Koordinaten.
- Texte sind deutsch und stehen in `src/app/texts.ts`.

## Anforderungen
- **R1 Geo-Guard:** `src/lib/guards.ts`, reine Funktionen.
  - `guardPlace(city, p)` lehnt einen Ort über 30 km von der Reisestadt ab, mit Grund `city_mismatch` und der Entfernung.
  - Genau 30 km sind erlaubt. Der Guard ist nicht abschaltbar.
  - `isDuplicate(existing, p)` meldet einen Ort unter 40 m Abstand zu einem vorhandenen als Dublette.
  - `checkAdd(city, existing, p)` fasst beides zusammen und liefert `ok`, `city_mismatch` oder `duplicate`.
  - Bei beidem gewinnt `city_mismatch` vor `duplicate`.
- **R2 Inbox:** `src/app/inbox.ts`, die Verarbeitung eines Eintrags ohne Netz im Code selbst.
  - `splitInput(text)` teilt eingefügten Text in Einträge: jede URL einzeln, jede übrige nicht leere Zeile als Notiz, ohne Dubletten.
  - Status eines Eintrags: `queued`, `fetching`, `needs_review`, `saved`, `failed`.
  - `processItem(item, city, deps)` bekommt Netzzugriffe als `deps` hineingereicht (`resolveShort`, `fetchMeta`, `geocode`) und wirft nie.
  - Ein Maps-Link mit Koordinaten ergibt einen Fund mit Sicherheit 1 und Status `saved`.
  - Ein Maps-Kurzlink wird zuerst über `resolveShort` aufgelöst.
  - TikTok und Webseiten laufen über `fetchMeta`, die Kandidaten über die Ortssuche.
  - Ein Fund mit Entscheidung `review` setzt den Status `needs_review`.
  - Nur ein Maps-Link mit Koordinaten wird ohne Prüfung gespeichert. Funde aus TikTok, Webseiten und Ortssuche gehen immer in die Prüfung.
  - Ein Fund hat Name, Breite, Länge, Sicherheit (0 bis 1), Entscheidung, Beleg und Quell-URL.
  - Findet eine Quelle nichts, wird der Eintrag als Stopp ohne Ort gespeichert und trägt die Markierung `manual`.
  - Ein Fehler beim Abruf oder ein verworfener Ort setzt `failed` mit deutschem Grund.
  - `acceptFound(trip, item, picks)` fügt die gewählten Funde als Stopps mit Quelle hinzu. Dubletten unter 40 m entfallen.
- **R3 Adapter:** `src/lib/adapters.ts`, reine Funktionen.
  - `extractCandidates(text)` liefert höchstens 20 Kandidaten mit Name und Beleg (Zitat).
  - Quellen sind Zeilen mit 📍, "Ort:", "Location:" oder "Adresse:".
  - Der Marker 📍 darf überall in der Zeile stehen, der Name reicht bis zum nächsten 📍, Hashtag oder Zeilenende.
  - "Ort:", "Location:" und "Adresse:" gelten nur am Zeilenanfang, der Name ist dann der Rest der Zeile.
  - Hashtags, Erwähnungen und URLs werden entfernt. Namen sind 2 bis 80 Zeichen lang, Dubletten entfallen ohne Beachtung der Schreibweise.
  - `parseJsonLd(blocks)` liest JSON-LD-Blöcke und liefert Name, Breite, Länge und Adresse für Orts-Typen (`Restaurant`, `TouristAttraction`, `LocalBusiness`, `Museum`, `Place`).
  - Es versteht `@graph` und Listen und ignoriert kaputtes JSON. Es wirft nie.
- **R4 Ortssuche:** `src/lib/resolver.ts`, reine Funktionen.
  - `nominatimUrl(name, city)` baut die Suchadresse mit `format=jsonv2`, `limit=3`, `accept-language=de` und einer Stadt-Box von 30 km, die das Ergebnis begrenzt (`bounded=1`).
  - `decide(name, city, results)` wertet Treffer: 50 % Namensähnlichkeit, 30 % Nähe, 20 % Wichtigkeit.
  - Ab 0,6 gilt `accept`, ab 0,35 `review`, darunter `reject`. Kein Treffer ergibt `reject` mit Grund `no_result`.
  - Die Namensähnlichkeit ist der Anteil der Wörter des Kandidaten, die im Treffer vorkommen. Fehlt die Wichtigkeit, zählt sie als 0.
  - Ein Treffer über 30 km von der Stadt ergibt `reject` mit Grund `city_mismatch`.
- **R5 Worker-API:** `waypoint/worker/worker.js`, eine Datei, die auch die App ausliefert.
  - `/api/resolve?url=` folgt Weiterleitungen von `maps.app.goo.gl` und `goo.gl` (höchstens 5) und liefert nur die Ziel-URL. Das Ziel muss ein Google-Maps-Link sein.
  - `/api/meta?url=` liefert für TikTok Titel und Autor über oEmbed. Für andere Seiten liefert es Titel, Beschreibung und JSON-LD-Blöcke als Text, höchstens 5 Blöcke je 64 KB.
  - `isSafeUrl(u)` erlaubt nur `https`, Port 443, keine IP-Adressen, kein `localhost`, keine Endungen `.local` oder `.internal`.
  - TikTok-Adressen sind `tiktok.com` und `vm.tiktok.com`, alle anderen laufen über den allgemeinen Seitenabruf.
  - Abruf mit 5 Sekunden Zeitlimit und höchstens 512 KB Antwort. Es werden keine Cookies gesendet oder gespeichert.
  - Fehler liefern Status 400 und `{"error": "..."}`. Der Worker protokolliert keine URLs.
  - Der Worker liefert weiterhin die App aus, mit `Range`-Unterstützung und Cache-Kopfzeilen.
  - Ein Aufruf ohne Pfad `/api/` bleibt unverändert.
  - Die Antworten der API setzen keine Cookies und enthalten keine CORS-Freigabe.
- **R6 Oberfläche:** Erweiterung der Reiseansicht.
  - Ein sichtbarer Knopf "Hinzufügen" schickt ab, weil die Zeilenumbruch-Taste auf dem iPhone kein Absenden ist.
  - Das Einfügen eines Textes mit URL schickt sofort ab, ohne weitere Taste.
  - Das Eingabefeld wird ein Textfeld. Enter schickt ab, Umschalt+Enter macht eine neue Zeile, mehrzeiliges Einfügen ergibt mehrere Einträge.
  - Jeder Eintrag zeigt seinen Status. Funde zur Prüfung stehen als Liste mit Häkchen, sichere Treffer vorgewählt, unsichere nicht.
  - Die Buttons "Übernehmen" und "Verwerfen" schließen die Prüfung ab.
  - "Verwerfen" entfernt die Prüfliste, ohne etwas zu speichern.
  - Ein Eintrag zeigt seinen Status oder den deutschen Fehlergrund.
  - Vor der ersten Ortssuche fragt die App einmal je Sitzung: Host, Hinweis auf Ortsnamen, "VPN an?". Bei Nein entfällt die Ortssuche, Maps-Links gehen weiter.
  - Jeder Stopp mit Quelle zeigt einen Link dorthin. Löschen geht mit einem Tap.
  - Der Service Worker fasst `/api/` nicht an.
  - Notizen und Links ohne Fund bleiben wie bisher Stopps ohne Ort.
  - Die Frage vor der Ortssuche nennt den Host `nominatim.openstreetmap.org`.
  - Der Nachweis läuft mit Playwright gegen Attrappen für `/api/` und Nominatim.
