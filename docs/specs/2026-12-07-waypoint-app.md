# WAYPOINT App Spezifikation

Zweck: Die Spikes (Importer, QR, Reisegebiet, zweistufige Karte) werden zu einer installierbaren, offlinefähigen App. Grundlage sind `docs/specs/2026-12-07-waypoint-spikes.md` und die Entscheidungen von Sir.

## Entscheidungen von Sir (bindend)
- Boarding-Pass-Design (`waypoint-concepts/waypoint-ticket.html`) ist die Richtung, die Texte sind deutsch und ohne KI-Floskeln.
- Kein Konto, kein Server, keine Telemetrie, kein KI-Dienst. Alle Daten bleiben auf dem Gerät.
- Zuerst Reiseziele ansehen, dann erst die Karte. Sir lädt nichts herunter. Die Karte lädt nur nach Bestätigung (Spike R3).
- Der QR-Code muss echt und scannbar sein.
- Sir passt die App danach an, also bleibt Gestaltung in einer Datei `src/app/style.css` und Texte in `src/app/texts.ts`.

## Anforderungen
- **R1 Routenlogik:** Reine Funktionen in `src/lib/route.ts`.
  - `haversineKm(a, b)` liefert die Luftlinie in Kilometern (Erdradius 6371 km).
  - `orderStops(stops)` ordnet Stopps nach dem Nächster-Nachbar-Verfahren. Der erste Stopp bleibt der Start. Bei gleichem Abstand gewinnt der frühere Index. Ergebnis ist deterministisch.
  - `legInfo(a, b)` liefert Kilometer und Art. Bis 1,5 km gilt "zu Fuß" mit Minuten (5 km/h, gerundet, mindestens 1), darüber "ÖPNV" ohne Minuten.
  - `routeUrl(stops)` baut `https://www.google.com/maps/dir/lat,lng/lat,lng/...` mit 5 Nachkommastellen. Mehr als 9 Stopps werden auf die ersten 9 gekürzt.
  - `routeQr(url)` versucht Fehlerkorrektur M, dann L, und liefert `null`, wenn der Text für Version 10 zu lang ist. Es wirft nie.
- **R2 Reiseziele:** `src/data/cities.ts` enthält mindestens 24 Städte mit `id`, `name`, `country`, `lat`, `lng`, `zoom`.
  - `findCities(query)` sucht ohne Beachtung von Groß- und Kleinschreibung und Umlauten, auf Name und Land. Leere Eingabe liefert alle, nach Name sortiert.
  - Die Koordinaten sind Stadtmitten, gerundet auf 2 Nachkommastellen, und stammen aus dem Gedächtnis (nicht gegen eine Karte geprüft).
- **R3 Reisespeicher:** `src/app/trips.ts` hält unveränderliche Reisen und speichert sie im `localStorage` unter dem Schlüssel `waypoint.trips.v1`.
  - `createTrip(cityId)`, `addStop(trip, parsed)`, `removeStop`, `toggleDone`, `setCoords(trip, stopId, lat, lng)`, `optimize(trip)`, `saveTrips`, `loadTrips`, `parseCoords(text)`.
  - `addStop` übernimmt Name, Kategorie, URL und Koordinaten aus `ParsedShare`. Leere Eingabe fügt nichts hinzu. Ohne Namen heißt der Stopp "Neuer Stopp".
  - `optimize` ordnet nur Stopps mit Koordinaten. Stopps ohne Koordinaten bleiben sichtbar und stehen danach.
  - `parseCoords("35.03, 135.71")` liefert Breite und Länge. Werte außerhalb ±90 und ±180 oder Text liefern `null`.
  - `loadTrips` liefert bei fehlendem oder beschädigtem Speicher eine leere Liste und wirft nie.
- **R4 Oberfläche:** Eine Seite, drei Ansichten ohne Framework, in `src/app/`.
  - Ziele: Suchfeld mit dem Platzhalter "Reiseziel suchen" und die Liste der Städte.
  - Antippen einer Stadt legt eine Reise an und öffnet sie.
  - Das Betrachten der Ziele verursacht keine Netzanfrage nach außen.
  - Reise: Eingabefeld "Link oder Notiz", Enter fügt den Stopp hinzu.
  - Jeder Stopp hat ein Häkchen und einen Entfernen-Knopf.
  - Stopps ohne Ort zeigen ein Feld für Koordinaten ("Breite, Länge").
  - Der Knopf "Route ordnen" ruft `optimize`, der Knopf "Bordkarte" öffnet die Bordkarte.
  - Bordkarte: Stopps in Reihenfolge mit Segmenten (km, zu Fuß oder ÖPNV).
  - Sie zeigt eine schematische Karte der Stopps ohne Netzanfrage.
  - Der QR-Code der Route ist echt. Passt der Text nicht hinein, steht ein Hinweis statt des Codes.
  - Karte: Der Knopf "Karte laden" fragt mit dem Hinweis aus R3 des Spikes.
  - Erst "Ja" lädt Stufe 2. Bis dahin und nach "Nein" geht keine Anfrage an Fremdhosts.
  - Der Hinweis nutzt im Kernbau `window.confirm`, ein eigenes Sheet folgt nach den ersten Tests von Sir.
  - Beim Neustart öffnet die App die zuletzt genutzte Reise.
  - Sobald eine Karte läuft, bleibt "© OpenStreetMap-Mitwirkende" sichtbar.
  - Die Oberfläche ist auf ein iPhone im Hochformat ausgelegt, Tippflächen mindestens 44 Pixel hoch.
  - Der Notch-Bereich wird per `safe-area-inset` respektiert.
  - Alle Texte stehen in `src/app/texts.ts`, alle Farben und Maße als CSS-Variablen in `src/app/style.css`.
- **R5 PWA:** Manifest, Symbole und Service Worker.
  - Nach dem ersten Laden startet die App ohne Netz. Die Weltkarte gehört zum Cache.
  - Der Service Worker cached nur Anfragen an den eigenen Ursprung.
  - Fremdhosts gehen nie durch den Cache.
  - Range-Anfragen für `.pmtiles` beantwortet er aus dem gecachten Gesamtinhalt mit Status 206.
  - Der Nachweis läuft mit Playwright im Offlinemodus.
  - Dabei legt der Test eine Reise an, fügt einen Stopp hinzu und öffnet die Bordkarte.
  - Das Manifest nennt die App WAYPOINT, Anzeigemodus `standalone`, mit mindestens einem Symbol.
