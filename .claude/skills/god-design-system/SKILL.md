---
name: god-design-system
description: Agentur-reifes UI/UX mit Layout-Hierarchie, Typografie- und Farbsystem (OKLCH/HSL), Konzept vor Code und deterministischem Design-Gate. Nutzen bei neuem UI, Redesign, Designsystem, Tokens, "Premium-Look", Landingpage, Dashboard.
---

# God-Design-System

Ziel: Oberflächen auf Agentur-Niveau, mit Absicht statt Vorlage. Harte Prüfkriterien: `ui-ux-core`. Bewegung: `god-motion`. Sichtprüfung: `god-visual-qa`.

## Gestaltung
- Layout-Hierarchie: je Ansicht genau ein Blickziel und eine Hauptaktion. Ordnung durch Größe, Gewicht, Weißraum und Raster, erst zuletzt durch Farbe.
- Typografie: feste Skala mit festem Verhältnis, höchstens zwei Schriften, Zeilenlänge 45 bis 75 Zeichen. Schriften lokal (`@font-face` oder `next/font/local`) oder Systemschrift.
- Farbsystem: Tokens in OKLCH, wahlweise HSL: Grund, Fläche, Text, Linie, ein Akzent, Zustandsfarben. Hell und dunkel, Kontrast messen.
- Abstände auf 4/8-px-Raster, Radien und Schatten als wenige Tokens.

## Verbote
- Generische lila KI-Farbverläufe.
- Unmotivierte Glasmorphismus-Karten (Unschärfe nur, wenn Inhalt dahinter Bezug hat).
- Gleichförmige 3-Spalten-Layouts als Standardantwort.
- Externe CDN-Schriften, -Skripte und -Assets.

## Pflicht-Zustände
Jede interaktive Komponente definiert: `default`, `hover`, `focus-visible`, `active`, `loading` (Skeleton in Zielform), `empty` und `error` (mit nächstem Schritt).

## Ablauf mit Modell-Routing
1. Phase 1 (Opus): `DESIGN_SPEC.md` schreiben, noch ohne Projektcode. Pflichtabschnitte, genau so benannt: `## Design-Tokens`, `## Typo-Skala`, `## Referenz-Komponente` (eine Komponente mit allen Zuständen). Kompakt: Tokens, Easing-Kurven, Schnittstellen, kein Boilerplate. Danach `design_gate.py concept`.
2. Phase 2 (Sonnet, Subagent `model: sonnet`): Komponenten-Rollout nach `god-tdd`, mit frischem Kontext: nur `DESIGN_SPEC.md` und die betroffenen Dateien.
3. Phase 3 (Haiku, Subagent `model: haiku`): `design_gate.py check` und `god-visual-qa`. Befunde gehen an Phase 2 zurück; Haiku-Berichte am Diff und an der Ausgabe nachprüfen.

## Gate `scripts/design_gate.py`
Aufruf: `python3 scripts/design_gate.py [--root DIR] concept|check|scan|status|reset` (Pfad zum Skript-Ordner dieses Skills, `--root` ist der Projektordner).
- `concept`: verlangt das ausgefüllte Konzept und lehnt Frontend-Code ab, der weder im Git-Index noch im letzten bestandenen `check` steht. Listet den Bestand.
- `check`: aufgezeichnetes, unverändertes Konzept und null Befunde. Nur ein bestandener `check` belegt den Code für ein späteres `concept`.
- `scan`: nur die Regeln, ohne Konzept (Bestandsprojekte). Keine Freigabe.
- Regeln: R5.1 Animation auf `width`, `height`, `top`, `left`, `right`, `bottom`, `margin`, `inset` oder `all`; R5.2 Animation ohne `prefers-reduced-motion`; R5.3 externe Adresse in `src`, `href` (frei: `<a href>`), `srcset`, `@import`, `url()`; R5.0 Datei nicht prüfbar.
- Exit 0 bestanden, 1 Befund, 2 Aufruffehler, defekter Zustand oder nichts zu prüfen. Zustand `.design-state.json` nicht committen; defekt: `reset`.

## Grenzen
- Committeter oder vorgemerkter Code gilt als Bestand (er wird nur gelistet). Ohne Git-Index (auch Format 4, Split-Index, SHA-256-Repo) gilt nichts als Bestand.
- Der Zustand ist von Hand fälschbar, `reset` verwirft die Belege. Ein engeres `--root` prüft weniger.
- Nicht geprüft: `.js`- und `.ts`-Dateien, Tailwind-Klassen, Variablen als Animationswert (auch SCSS-Variablen und `variants`), `animate()` ohne Punkt, Svelte-Übergänge, `transition-duration` ohne Eigenschaft, JS-Importe und -Zuweisungen aus dem Netz, `poster`, `image-set()`, Ordner wie `dist`, `build`, `vendor`.
- Die Prüfung ist ein Muster-Scan ohne echten Parser: ein leerer Ersatz-Block unter `prefers-reduced-motion` mit irgendeiner Regel gilt als Schutz. Ob das Design gut ist, sieht nur ein Mensch oder `god-visual-qa`.
