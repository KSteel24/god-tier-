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
- Keine externen Schriften, Skripte oder Bilder (lokal, ohne Netzwerkzugriff).
- Bewegung nur mit Zweck (Feedback, Aufmerksamkeit, Raumbezug); nur `transform`/`opacity` animieren; Mikro 150–250 ms, Übergänge 300–500 ms, Stagger 30–60 ms, Ease-out `cubic-bezier(0.22,1,0.36,1)`.
- Zustände vorhanden: hover, active, disabled, loading (Skeleton), empty, error.
