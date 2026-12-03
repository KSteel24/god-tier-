# Vita

Installierbare, offline-fähige Fitness-PWA. Schritte (auch in km), Kalorien, Wasser, Supplements und Schlaf.
UI auf Deutsch, Code auf Englisch. **Alle Daten bleiben lokal auf dem Gerät.** Kein Backend, kein Konto, keine Analyse, keine CDNs oder Fremd-Fonts.

## Funktionen

| Bereich | Umfang |
|---|---|
| Schritte | manuell (+/−, Direkteingabe, Schnellwerte), experimenteller Sensor-Zähler (Generic Sensor API oder DeviceMotion), Anzeige in Schritten, km oder beidem, Schrittlänge einstellbar (Auto-Vorschlag: Männer ×0,415, Frauen ×0,413, divers ×0,414), Woche/Monat als Chart |
| Kalorien | Mifflin-St Jeor, Aktivitätsfaktoren 1,2 bis 1,9, Ziel −15 % / halten / +10 % (anpassbar), Schnellerfassung mit Favoriten und Zuletzt-Liste, optionale Makros, Rechnung **Ziel − Gegessen + Aktivität = übrig**, Ring wird bei Überschreitung rot |
| Verbrannt | Grundumsatz (anteilig zur Uhrzeit) + Schritte (0,5 kcal/kg/km) + Training (MET × kg × h) |
| Wasser | Tagesziel (35 ml × kg, überschreibbar), Glasgröße, animiertes Glas, Erinnerungen im Zeitfenster, Pause bei erreichtem Ziel |
| Supplements | CRUD mit Dosis, Einheit, mehreren Uhrzeiten, Wochentagen, Farbe/Icon, Toggle „genommen" mit Zeitstempel, verpasst-Markierung, Serie, 7/30-Tage-Quote, 14-Tage-Verlauf |
| Schlaf | „Gute Nacht"/„Guten Morgen", nachträgliche Einträge, Mitternacht- und Zeitumstellungs-korrekt, Schlafschuld, 7-Tage-Chart, Qualität 1 bis 5, Notiz, Bedtime-Reminder |
| Profil | Körperdaten, Einheiten (metrisch/imperial), Theme (Dunkel/Hell/Auto), Erfolge, JSON-Export und -Import, Demo-Modus, „Alles löschen" |

## Start

```bash
cd vita
npm install
npm run dev        # Entwicklung
npm test           # 61 Unit-Tests (Berechnungen, Datum/DST, Reminder, Backup, Statistik)
npm run lint
npm run build      # tsc + Vite + Service Worker
npm run preview    # Produktionsbuild lokal auf http://localhost:4173
```

Icons neu erzeugen (nur falls `public/icon.svg` geändert wird; braucht Playwright mit Chromium):
`NODE_PATH=$(npm root -g) npm run icons`

## Architektur

```
src/
  core/
    calc/           reine, getestete Formeln (BMR, TDEE, Distanz, Schrittlänge, Wasser, Budget, Schlafschuld)
    date.ts         lokale Tage, DST-sichere Tagesarithmetik, Schlaf über Mitternacht
    db/             Dexie (IndexedDB), Schema v2 mit Migration, Backup/Restore (atomar)
    notifications/  Berechtigung, Anzeige, Badge, Triggers, Plan-Logik (rein) und Reminder-Engine
    store.ts        Zustand + persist (Profil, Einstellungen)
  components/ui/    Glas-Karten, Ringe, Charts (eigenes SVG), Szenen-Hintergrund, Sheet, Controls
  features/         steps, calories, water, supplements, sleep, profile, onboarding
  sw.ts             Service Worker (Precache, Navigation-Fallback, Notification-Klick)
```

- **Datenmodell:** `steps`, `meals`, `water`, `supplements`, `intakes` (eindeutig je Supplement/Tag/Uhrzeit), `sleep`, `workouts`, `favorites`. Jede Tabelle trägt optional `demo: 1`.
- **Schema-Versionierung:** `db.version(1)`, `db.version(2)` (neue Tabelle `favorites`). Backups tragen `schema`; ältere werden akzeptiert, neuere abgelehnt.
- **Router:** `HashRouter`, damit jeder statische Host ohne Rewrite-Regeln funktioniert (auch GitHub Pages).
- **Sicherheit:** Strikte CSP im Produktionsbuild (`default-src 'self'`, keine Fremdquellen), alle Daten lokal.

## Deploy

Der Build ist rein statisch (`dist/`).

- **Netlify / Vercel:** Build-Befehl `npm run build`, Ausgabeordner `dist`. Fertig.
- **GitHub Pages (Unterpfad):** `VITA_BASE=/<repo>/ npm run build`, `dist/` veröffentlichen (z. B. `gh-pages`-Branch oder Pages-Action).
- **Eigener Server:** `dist/` ausliefern, **zwingend per HTTPS** (Service Worker, Benachrichtigungen und Sensoren brauchen einen sicheren Kontext; `localhost` zählt als sicher).

## Installation

- **Android (Chrome):** Menü, „App installieren" (oder der Banner in Vita). Danach Benachrichtigungen erlauben.
- **iPhone/iPad (Safari, ab iOS 16.4):** Teilen, **Zum Home-Bildschirm**, dann Vita von dort öffnen. Nur so sind Mitteilungen möglich.
- **Desktop (Chrome/Edge):** Installieren-Symbol in der Adressleiste.

Shortcuts (Android, langer Druck auf das Icon): **Wasser +1**, **Mahlzeit**, **Gute Nacht**.

## Bekannte Plattform-Grenzen (ehrlich)

1. **Erinnerungen ohne Server sind nicht garantiert.** Eine reine PWA ohne Push-Server kann im Hintergrund keine exakt geplanten Mitteilungen auslösen. Vita erinnert, solange die App offen oder aktiv ist, zeigt beim Öffnen einen **Banner** mit allem Offenen, setzt das **Badge** (Badge API) und nutzt **Notification Triggers**, falls der Browser sie anbietet (derzeit praktisch nirgends). Für zuverlässige Hintergrund-Pushes bräuchte es einen Push-Dienst, das widerspricht dem Local-first-Ziel und ist bewusst nicht enthalten.
2. **iOS:** Mitteilungen nur für zum Home-Bildschirm hinzugefügte PWAs (ab 16.4). Die Vibration API (Haptik) ignoriert Safari.
3. **Schrittzähler:** experimentell, zählt nur bei geöffneter App und im Vordergrund, ersetzt weder Apple Health noch Google Fit. Kein Sensor-Zugriff? Dann sauberer Fallback auf manuelle Eingabe mit Hinweis. iOS fragt die Bewegungs-Freigabe ausdrücklich ab.
4. **Kalorienbudget und Aktivitätsfaktor:** Der Tagesbedarf enthält den Aktivitätsfaktor bereits. Wer zusätzlich Schritte und Training addiert (Standard), zählt einen Teil doppelt. Dafür gibt es den Schalter „Aktivität zum Budget addieren". Bei Faktor 1,2 ist die Addition am ehrlichsten.
5. **Datenverlust:** Löscht der Browser den Speicher (Website-Daten löschen, iOS-Inaktivität), sind die Daten weg. Regelmäßig als JSON exportieren.
6. **Keine medizinische Beratung.** Alle Werte sind Richtwerte, Vita gibt keine Dosierungsempfehlungen.

## Qualität (gemessen)

- Lighthouse (mobil, Produktionsbuild): Performance 98, Barrierefreiheit 100, Best Practices 100, SEO 100. (Lighthouse 13 hat keine eigene PWA-Kategorie mehr; Manifest, Service Worker und Offline-Reload sind per Browser-Test geprüft.)
- 61 Unit-Tests, TypeScript strict, ESLint ohne Befunde.
- Design-Referenz: `design/reference.png`.
