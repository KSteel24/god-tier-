# Lokale iPhone-Version Spezifikation

Ergänzt `spec.md` und `spec-route.md`. Die App läuft ohne Server komplett auf dem iPhone, optimiert für das iPhone 17 Pro (402×874 pt, 3x).

## Anforderungen
- R14 Store: eine gemeinsame asynchrone Schnittstelle `Store` (Reisen, Spots, Duplikatschutz, Tagesplan) mit SQLite- und Speicher-Implementierung; beide bestehen dieselben Vertragstests; `runImport` arbeitet nur gegen `Store`.
- R15 Lokaler Modus: mit `NEXT_PUBLIC_MODE=local` hält die App alle Daten als ein JSON-Dokument in IndexedDB (nach jeder Änderung gespeichert, dauerhafter Speicher angefragt), Import, Tagesroute und Geocoding laufen im Browser; keine Server-Aufrufe außer Nominatim und Kacheln.
- R16 Import-Dialog: Text oder Link einfügen, Button "Aus Zwischenablage einfügen", Ergebnisliste mit gespeichert, schon vorhanden und nicht gefunden; Kurzbefehl-Anleitung im README.
- R17 Backup: Export als JSON-Datei, Import mit strenger Prüfung (Version, Typen, Größen, höchstens 5000 Spots), Ersetzen nur nach Rückfrage.
- R18 Statischer Betrieb: Export als statische Seite, statisches Manifest, Service Worker cacht im lokalen Modus die App-Shell für Offline-Start, `public/_headers` mit CSP.
- R19 iPhone 17 Pro: Layout bei 402×874 mit Faktor 3 geprüft, Startbild 1206×2622 per `apple-touch-startup-image`, Safe-Areas für Dynamic Island und Home-Indikator.

## Akzeptanzdetails
- R14 Vertrag: Duplikat über OSM-Kennung oder gleichen Namen in Nähe, Reisen neueste zuerst, Standard 3 Tage, `applyPlan` nur für Spots der Reise und atomar.
- R15 Fehlende Server-Funktionen: kein Linkabruf (Browser-Sperre), keine Bild-KI; Bild und Seitentext liefert der Kurzbefehl als Text.
- R17 Format: `{ "app": "reiseplaner", "version": 1, "trips": [...], "spots": [...] }`.
- R18 CSP ohne `frame-ancestors` in der Datei, da per Meta nicht möglich; `_headers` setzt sie.

## Nicht in diesem Plan
Hosting der statischen Seite (Veröffentlichung nur nach Freigabe von Sir).
