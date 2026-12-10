---
name: ui-ux-core
description: Harte Prüfkriterien für Weboberflächen (Kontrast, Tap-Größen, Labels, Layout). Nutzen beim Bauen oder Überarbeiten von Seiten, Apps und Dashboards.
---
Vor "fertig" prüfen, jede Zeile ist ein Kriterium:
- Kontrast Text zu Grund ≥ 4,5:1 (große Schrift ≥ 3:1), hell und dunkel (`prefers-color-scheme`); Fließtext ≥ 16 px.
- Tap-Ziele (Button, Eingabe, Auswahl, Checkbox-Label) ≥ 44×44 px; sichtbarer `:focus-visible`-Rahmen.
- Jede Eingabe hat ein Label, jeder Button/Link einen Namen; `lang`, Viewport-Meta, genau ein `h1`, ein `main`.
- Kein horizontaler Überlauf bei 375 px; Animationen aus bei `prefers-reduced-motion`.
- Keine externen Schriften, Skripte oder Bilder (lokal, ohne Netzwerkzugriff).
