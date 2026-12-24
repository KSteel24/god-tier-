---
name: ui-ux-core
description: Harte Prüfkriterien für Weboberflächen (Kontrast, Tap-Größen, Labels, Layout). Nutzen beim Bauen oder Überarbeiten von Seiten, Apps und Dashboards, bei Design, Redesign, Styling, Animation oder "schöner machen".
model: opus
effort: high
---
Vor dem ersten Code: 2–3 Stimmungs-Adjektive, Typo-Skala, Farb-Tokens und 4/8-px-Raster festlegen; kein Template-Look (beliebige Lila-Verläufe, Karten-Wüsten).

Vor "fertig" prüfen, jede Zeile ist ein Kriterium:
- Kontrast Text zu Grund ≥ 4,5:1 (große Schrift ≥ 3:1), hell und dunkel (`prefers-color-scheme`); Fließtext ≥ 16 px.
- Tap-Ziele (Button, Eingabe, Auswahl, Checkbox-Label) ≥ 44×44 px; sichtbarer `:focus-visible`-Rahmen.
- Jede Eingabe hat ein Label, jeder Button/Link einen Namen; `lang`, Viewport-Meta, genau ein `h1`, ein `main`.
- Kein horizontaler Überlauf bei 375 px; Animationen aus bei `prefers-reduced-motion`.
- Keine externen Schriften, Skripte oder Bilder (lokal, ohne Netzwerkzugriff). Schriften lokal per `@font-face` (mit `font-display: swap`) oder in Next.js per `next/font/local`.
- Bewegung nur mit Zweck (Feedback, Aufmerksamkeit, Raumbezug); nur `transform`/`opacity`/`clip-path` animieren; kein `linear`, nur Spring oder `cubic-bezier(0.22, 1, 0.36, 1)`; Hover und Tap 100–160 ms, Modals und Ansichten 280–400 ms, Exit 30 % schneller, Stagger höchstens 40–60 ms, gesamt höchstens 500 ms.
- Zustände vorhanden: hover, active, disabled, loading (Skeleton), empty, error.

Vertiefung: `god-design-system` (Konzept, Tokens, Design-Gate), `god-motion` (Physik und Choreografie), `god-visual-qa` (Sichtprüfung bei Desktop und Mobil).
