---
name: god-visual-qa
description: Automatische Sichtprüfung nach UI- oder Animations-Änderungen bei Desktop und Mobil mit lokalem Playwright, Überlauf, Konsolenfehler, Layout-Brüche. Nutzen nach Frontend-Arbeit, vor "fertig", bei "sieht das richtig aus", "Screenshot", "mobil kaputt".
---

# God-Visual-QA

Frontend-Arbeit wird angesehen, nicht vermutet. Nach jeder UI- oder Animations-Änderung, vor der Fertigmeldung.

## Ablauf
1. Ziel bereitstellen: HTML-Datei oder lokaler Server (`localhost`, `127.0.0.1`).
2. `node scripts/visual_check.js <datei-oder-url> [--out ORDNER]` (Pfad zum Skript-Ordner dieses Skills). Lauf an Tier 3 delegieren (Haiku, Subagent `model: haiku`).
3. Geprüft wird bei 1440×900 und 375×812: horizontaler Überlauf (`scrollWidth > clientWidth`), Konsolen- und Seitenfehler, Status ab 400, gescheiterte und fremde Anfragen.
4. Screenshots selbst ansehen: Überlappungen, abgeschnittener Text, Umbrüche, leere Flächen, fehlende Schriften, Kontrast. Kein Skript erkennt das.
5. Befund beheben (`god-debug` bei unklarer Ursache), erneut laufen lassen.

## Exit-Codes
| Exit | Bedeutung |
|---|---|
| Exit 0 | kein Befund, Bildschirmfotos noch ansehen |
| 1 Befund | Meldungen mit `desktop:` oder `mobile:` |
| 2 Aufruffehler | falsches Argument, fremde Adresse, Datei fehlt |
| 3 | kein Playwright oder Browser: `NICHT GEPRÜFT` |

## Fallback
Bei Exit 3 oder ohne Node: genau das melden, nie als bestanden werten und nichts ohne Freigabe installieren. Ersatz: Sir prüft selbst bei beiden Breiten; die statischen Regeln per `design_gate.py scan`.

## Netz
Nur `file:`-Pfade und `localhost`/`127.0.0.1`. Anderer Verkehr wird im Browser blockiert, auch nach einer Umleitung, und als Befund gemeldet. Ohne `--out` landen die Bilder in einem neuen Temp-Ordner; nicht committen.

## Grenzen
- `overflow-x: hidden` auf `html` oder `body` verdeckt Überlauf; dann im Bild auf Abgeschnittenes achten.
- Nur der Zustand kurz nach dem Laden: Klickpfade, Hover, Scroll-Effekte und Animationsverlauf separat prüfen.
- Zwei Breiten in Chromium, kein echtes iPhone und kein Safari.
- Eine `file:`-Seite darf andere lokale Dateien laden. Nur eigene, vertraute Seiten prüfen.
- Seiten mit Dauerverbindungen melden, dass das Netz nicht zur Ruhe kommt.
