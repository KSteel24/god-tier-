# Design "Register" (von Sir freigegeben, 2026-12-14)

Referenzimplementierung: `apps/register/` (`style.css`, `cover-svg.js`, `core/cover.js`). Für spätere Apps wiederverwenden. Werte unten sind die echten Tokens aus `style.css`.

## Idee
Karteikasten im Schweizer Plakatstil: kaltes Grau, harte schwarze Konturen, ein Signalorange, riesige Zahlen, Monospace für Beschriftungen. Karten stapeln sich überlappend wie Karteireiter. Ruhig, laut in der Typo, keine Verläufe.

## Tokens
| Name | Wert | Einsatz |
|---|---|---|
| `--bg` | `#E4E6E1` | Grund |
| `--ink` | `#111` | Text, Konturen, dunkle Karte |
| `--paper` | `#F7F7F4` | Karten, Eingabefelder |
| `--sig` | `#FF4A1C` | Aktion, Eingang, Plus-Knopf, Badge |
| `--mute` | `#4A524F` | Nebentext (Kontrast auf `--bg` über 4,5:1) |
| Überschrift | `"Arial Black","Helvetica Neue",Arial` Gewicht 900, GROSS, Laufweite −1px | Titel 40px, Fachname und Zähler 29px |
| Beschriftung | `ui-monospace,"SF Mono",Menlo` Gewicht 700, 12px | Zähler, Chips, Tab-Namen |
| Fließtext | `system-ui,-apple-system` 16px | Inhalte |
Keine Fremd-Schriften, keine CDNs.

## Formen und Konturen
- Kontur immer 2px `--ink` (Karten, Felder, Knöpfe), Fachkarten 2px mit Radius 16px oben, Link-Karten Radius 14px, Knöpfe 10 bis 12px, Sheets 24px oben.
- Harter Schatten statt Weichzeichner: `3px 3px 0 --ink` (Plus-Knopf, Fokus-Suchfeld 4px). Gedrückt: Schatten schrumpft, Element rutscht 2px.
- Mindest-Tippfläche 44px, Tab-Leiste 50px, Plus-Knopf 56px und 18px aus der Leiste herausgehoben.

## Bausteine
1. **Fach-Stapel:** Karten 96px hoch, überlappend (`margin-top:-14px`), Reihe 1 mono ("FACH 01" links, "+n HEUTE" rechts), Reihe 2 Name groß links, Anzahl groß rechts. Farben im Wechsel: Orange, Papier, Ink (Text umgekehrt).
2. **Eingang-Streifen:** volle Breite, Orange, mono, Pfeil rechts.
3. **Segment-Schalter:** A–Z, NEU, ALT, OFT; aktiv = Ink mit Papier-Text.
4. **Link-Karte:** 2-spaltiges Raster, oben erzeugtes Bild (104px), darunter Titel (2 Zeilen, fett 14px) und Domain mono grau.
5. **Erzeugtes Bild (Weg A):** FNV-1a-Hash der Domain wählt Farbpaar (10) und Muster (Wellen, Gitter, Punkte, Streifen, Blöcke, Ringe); großer Anfangsbuchstabe unten links, Farbe nach Kontrast (mindestens 3:1). Gleiche Domain gleiches Bild.
6. **Tab-Leiste:** fest unten, halbtransparent mit Weichzeichner, Kontur oben 2px; Register, Eingang (Zähler-Badge), Plus, Suche, Mehr. Liegt außerhalb jedes transformierten Elements.
7. **Sheet:** von unten, Griff 40x5px, Hintergrund abgedunkelt und unscharf, Zeilenknöpfe 52px.
8. **Toast:** oben, Ink mit Papier-Text, Aktion in `#FFB8AA`.
9. **Leerer Zustand:** gestrichelte 3px-Kontur, Titel groß, ein Satz mit nächstem Schritt.

## Bewegung
- Karten steigen auf (`rise` .45s, gestaffelt, nur die ersten 12), Sheets fahren hoch (.34s), Seitenwechsel schiebt 16px mit Einblenden (.2s), Tippen skaliert auf .94 bis .97.
- Dauer-Animationen nur in großen Einzelansichten (Cover im Sheet), nie in Listen.
- `prefers-reduced-motion` schaltet alles ab.

## App-Gefühl (Pflicht für PWAs)
Keine Textauswahl und kein Tap-Highlight außer in Eingaben, `overscroll-behavior:none`, Wisch-zurück über Browser-Verlauf, Tab-Leiste statt Textlinks, Dialoge als Bottom-Sheets, Sicherheitsabstände `env(safe-area-inset-*)`, Fokusrahmen nur für Tastatur.

## Verboten
Verläufe, Weichzeichner-Schatten, Emojis als Symbole, Fremd-Schriften, Dauer-Animation in Listen, `position:fixed` innerhalb transformierter Elemente.
