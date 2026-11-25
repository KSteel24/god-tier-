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
4. Zustände erzwingen: leer, Laden, Fehler, offline, riesige Liste, lange Texte, Dark Mode, große Schrift.
5. Erst dann nächstes Feature (`verification-before-completion`).

## 4. Oberfläche
Plattform-Richtlinien haben Vorrang vor eigenem Geschmack: Apple Human Interface Guidelines, Material Design. Dazu `ui-ux-core`. Klickziele mindestens 44 pt, Dynamic Type, Kontrast 4,5:1, VoiceOver- und TalkBack-Labels.

## 5. Sicherheit
- Secrets nie im Code oder Repo. Schlüssel im Keychain beziehungsweise Keystore.
- Eingaben validieren, Netzverkehr nur per TLS, lokale Daten bei Bedarf verschlüsseln.
- Berechtigungen minimal und erst bei Bedarf anfragen, mit erklärendem Text.
- Vor Abgabe `red-team-guardian`.

## 6. Abgabe
Was läuft, Beleg (Build- und Testausgabe), offene Punkte, Datenschutzstand, ein nächstes Feature. Store-Veröffentlichung kostet Gebühren (Apple, Google): vorher ausdrücklich ansprechen.

## Verboten
Ein Mega-Prompt für die ganze App, Features ohne Test, Analytics-SDKs ohne Auftrag, Platzhalter und `TODO` in Abgabe.
