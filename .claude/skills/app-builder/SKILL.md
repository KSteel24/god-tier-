---
name: app-builder
description: Mobile- und Web-Apps Feature für Feature bauen: Architektur zuerst, kleine verifizierte Schritte, Plattform-Richtlinien, Datenschutz ab Entwurf. Nutzen bei "baue eine App", neuen Apps, größeren Features und wenn ein Mega-Prompt droht.
---

# App Builder

Eine App entsteht in verifizierten Scheiben, nie in einem Wurf. Ein Prompt für alles erzeugt unprüfbaren Code.

## 1. Entwurf (vor der ersten Codezeile)
1. Zweck, Zielgruppe, Kernnutzen in drei Sätzen. Alles andere ist v2.
2. Datenmodell zuerst: Entitäten, Beziehungen, Besitzer jedes Zustands (z. B. users, items, sessions). Danach Schnittstellen.
3. Plattform und Stack nennen, kostenlos und lokal zuerst: SwiftUI mit SwiftData, Kotlin mit Room, Flutter, oder PWA mit SQLite. Bei Unsicherheit eine Rückfrage.
4. Datenschutz im Entwurf: Welche Daten fallen an, wo liegen sie, was verlässt das Gerät. Standard ist lokal, ohne Tracking, ohne SDK mit Telemetrie. Einwilligung und Löschung einplanen (DSGVO).
5. Entwurf in 10 Zeilen festhalten. Große Vorhaben vorher an `chief-architect`.

## 2. Zerlegung
Features nach Nutzerwert ordnen: Skelett (Navigation, leere Zustände), Kernfeature, Persistenz, Sync, Feinschliff. Jedes Feature ist ein Auftrag mit Erfolgskriterium (`writing-plans`).

## 3. Schleife pro Feature
1. Kriterium und scheiternder Test (`test-driven-development`).
2. Kleinste Umsetzung. Ein Feature pro Änderung, ein Commit pro Feature.
3. Bauen und ausführen. Ausgabe lesen. Auf Gerät oder Simulator ansehen, wenn möglich.
3a. Browser-Abnahme für Web und PWA, lokal mit Playwright (Chromium, headless): Lauf eines Testskripts mit Server-Lebenszyklus (Server starten, auf den Port warten, Skript laufen lassen, Server auch im Fehlerfall beenden). Bei dynamischen Seiten zuerst auf `networkidle` warten, dann erst DOM prüfen, Screenshot machen, Selektoren aus dem gerenderten Zustand ableiten, dann handeln. Statische HTML-Datei: direkt lesen. Fremde Hilfsskripte erst mit `--help` aufrufen und als Blackbox nutzen, nicht in den Kontext lesen. Ergebnis sind Aussagen am Rendering: Konsolenfehler, Zustände, 375 px und 1440 px.
4. Zustände erzwingen: leer, Laden, Fehler, offline, riesige Liste, lange Texte, Dark Mode, große Schrift.
5. Erst dann nächstes Feature (`verification-before-completion`).

## 4. Oberfläche
Plattform-Richtlinien haben Vorrang vor eigenem Geschmack: Apple Human Interface Guidelines, Material Design. Dazu `ui-ux-core`. Klickziele mindestens 44 pt, Dynamic Type, Kontrast 4,5:1, VoiceOver- und TalkBack-Labels.

## 5. Sicherheit
- Secrets nie im Code oder Repo. Schlüssel im Keychain beziehungsweise Keystore.
- Eingaben validieren, Netzverkehr nur per TLS, lokale Daten bei Bedarf verschlüsseln.
- Berechtigungen minimal und erst bei Bedarf anfragen, mit erklärendem Text.
- Vor Abgabe `red-team-guardian`.

## 6. Veröffentlichung (kostenlose Wege zuerst)
| Weg | Kosten | Wann |
|---|---|---|
| PWA auf eigenem HTTPS-Host (Installation über Safari "Zum Home-Bildschirm" oder Chrome) | 0, Hosting frei wählbar | Standard. Keine Prüfung durch Store-Betreiber, Updates sofort. |
| Android-APK direkt oder über F-Droid | 0 | Wenn eine echte Android-App nötig ist, ohne Play-Konto. |
| Google Play | einmalig 25 USD | Nur bei Bedarf an Reichweite oder Play-Diensten. |
| Apple App Store | 99 USD pro Jahr | Nur wenn PWA nicht reicht (Push, Hintergrundbetrieb, Store-Auffindbarkeit). |
Vor jeder Veröffentlichung, Reihenfolge:
1. Zustände und Geräte: Handy-Breite, Dark Mode, offline, große Schrift. Barrierefreiheit messen (Namen, Tippflächen mindestens 44 px, Kontrast, Fokus), nicht schätzen.
2. Sicherheit: Header und CSP, keine Secrets im Bundle, Abhängigkeiten prüfen (`npm audit`), Rate-Grenzen für jede Schnittstelle mit Schlüssel.
3. Datenschutz: Datenfluss in einem Satz dokumentieren, Datenschutzhinweis in der App. Tracking und Absturzberichte nur mit Einwilligung, im Zweifel selbst gehostet und ohne Drittanbieter.
4. Releases: Cache- und Service-Worker-Version automatisch aus dem Build ableiten, nie von Hand.
5. Konten, Zahlungen und Domains: nie ohne ausdrückliches Ja des Nutzers einrichten. Fremde "Ein-Befehl-Veröffentlichen"-Plugins vorher mit `skill-vetting` prüfen.

## 7. Abgabe
Was läuft, Beleg (Build- und Testausgabe), offene Punkte, Datenschutzstand, ein nächstes Feature. Store-Veröffentlichung kostet Gebühren (Apple, Google): vorher ausdrücklich ansprechen.

## Verboten
Ein Mega-Prompt für die ganze App, Features ohne Test, Analytics-SDKs ohne Auftrag, Platzhalter und `TODO` in Abgabe.
