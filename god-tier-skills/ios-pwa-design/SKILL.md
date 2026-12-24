---
name: ios-pwa-design
description: Layout, Design und Animation für iOS-PWAs: App-Hülle mit Kopf, Inhalt und Tab-Bar, Bottom-Sheets, Typografie, Farbe, Milchglas, Spring-nahe Bewegung und Antipp-Rückmeldung. Nutzen bei "App-Gefühl", "Tab-Bar", "Bottom-Sheet", "Animation", "Milchglas", "iPhone-Design". Ergänzt ui-ux-core, Technik in ios-pwa-standard.
---

# iOS-PWA-Design

Ziel: Gestaltung, die sich wie iOS anfühlt. Allgemeine Regeln: `ui-ux-core`. Technik und Abnahme: `ios-pwa-standard`. `[prüfen]` heißt: nur auf dem Gerät belegbar.

## Layout
- Hülle: Kopf, scrollender Inhalt, Tab-Bar unten (3 bis 5 Ziele, Symbol plus Text). Inhalt unten um Tab-Bar-Höhe plus Safe-Area auffüllen. Auf dem iPad `max-width` und mittig.
- Aktionen in Bottom-Sheets statt Mittel-Popups: `<dialog>` oder `aria-modal`, Hintergrund `inert`, Fokus hinein und zurück, Wischen oder Tippen daneben schließt, Griff oben, Safe-Area unten.
- Tab-Bar beim Fokus in Eingaben ausblenden (`visualViewport`) [prüfen]. Ziele mindestens 44×44 px, Abstand mindestens 8 px, Raster 4 und 8 px. Listen mit Trennlinien statt Karten in Karten.

## Design
- Schrift `-apple-system, BlinkMacSystemFont, system-ui, sans-serif`, vier Stufen (Titel, Überschrift, Text, Beschriftung). Optional Dynamic Type: `font: -apple-system-body` auf `html`, Größen in `em` [prüfen].
- `color-scheme: light dark`, Farben als Variablen, `theme-color` je Modus, eine Akzentfarbe, Kontrast mindestens 4,5:1. Je Ansicht Zustände für leer, lädt und Fehler.
- Milchglas für Kopf und Tab-Bar: `backdrop-filter: blur(20px) saturate(1.8)` plus `-webkit-backdrop-filter`, halbtransparent, Fallback per `@supports not` deckend. Wenige, kleine Flächen. Safari kennt `prefers-reduced-transparency` nicht.

## Animation
- Nie linear: `cubic-bezier(0.22, 1, 0.36, 1)`, nur `transform` und `opacity`, als Transition (unterbrechbar). Federung optional per `linear()` mit der Kurve als Fallback [prüfen]. Physik und Timings: `god-motion`.
- Antippen `:active { transform: scale(0.97) }`, Hover nur unter `@media (hover: hover)`. Antippen 100–160 ms; Ansichten schieben und Sheets von unten 280–400 ms mit Abdunkeln; Exit 30 % schneller. Einblenden höchstens einmal, kein Parallax.
- `prefers-reduced-motion`: Bewegung raus, Überblendung bleibt.
