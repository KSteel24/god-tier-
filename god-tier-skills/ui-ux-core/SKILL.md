---
name: ui-ux-core
description: Kompakte Design-Regeln für Oberflächen, die nicht nach Vorlage aussehen: Hierarchie, Typografie, Farbe, Abstand, Zustände, Barrierefreiheit, Responsive. Nutzen beim Bauen oder Überarbeiten von Webseiten, Apps, Dashboards und Landingpages.
---

# UI/UX Core

Vor dem Bauen in einem Satz festlegen: Zweck, Zielgruppe, Ton (z. B. ruhig-technisch, verspielt, luxuriös). Danach konsequent durchhalten.

## Hierarchie
- Eine primäre Aktion pro Ansicht, visuell klar dominant.
- Drei Textebenen reichen: Titel, Text, Nebeninfo.
- Wichtiges größer, kontrastreicher oder früher, nie nur lauter.

## Typografie
- Maximal zwei Schriftfamilien. Eine Überschriften-, eine Textschrift.
- Textgröße mindestens 16 px, Zeilenhöhe 1,5 bis 1,6, Zeilenlänge 55 bis 75 Zeichen.
- Maßstab für Größen: 12, 14, 16, 20, 24, 32, 48.

## Farbe
- Eine Akzentfarbe, Neutraltöne in Abstufungen, Semantik getrennt (Erfolg, Warnung, Fehler).
- Kontrast Text zu Hintergrund mindestens 4,5:1, große Schrift 3:1.
- Farbe nie als einziger Informationsträger. Icon oder Text dazu.
- Farben als Variablen definieren, Dark Mode mitdenken.

## Abstand und Raster
- Basis 4 oder 8 px. Abstände nur aus dieser Skala.
- Verwandtes näher zusammen als Fremdes. Mehr Weißraum als erste Intuition.
- Klickziele mindestens 44 x 44 px.

## Zustände
Jedes Element: normal, hover, fokus, aktiv, deaktiviert. Jede Liste: Laden, leer, Fehler, voll. Jede Aktion: sichtbare Rückmeldung.

## Barrierefreiheit
- Alles per Tastatur erreichbar, Fokus sichtbar.
- Bilder mit Alternativtext, Formularfelder mit Label, Fehler am Feld und in Worten.
- `prefers-reduced-motion` beachten. Animationen 150 bis 300 ms, nur mit Funktion.

## Responsive
Mobil zuerst, kein horizontales Scrollen, Seitenrand mindestens 16 px, Navigation auf kleinen Schirmen vereinfachen.

## Vermeiden
Standard-Verlauf in Lila, Karten in Karten, Emoji als Icons, zentrierte Langtexte, Schatten überall, ungenutzte Animation, Platzhaltertext in Endfassung.

## Abnahme
Auf 375 px und 1440 px ansehen, mit Tastatur durchklicken, Kontrast prüfen, leere und fehlerhafte Zustände erzwingen.
