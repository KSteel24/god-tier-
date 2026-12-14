---
name: design-register
description: Freigegebener Lieblings-Look von Sir ("Register": Schweizer Karteikasten, Grau, Schwarz, Signalorange, Arial Black plus Mono, harte Schatten, Tab-Leiste, Bottom-Sheets). Nutzen bei "wie Register", "mein Design", "Register-Look", "nimm das Design von vorhin" und beim Bauen neuer Apps, PWAs oder Oberflächen für Sir.
---

# Design Register

Sir hat diesen Look am 2026-12-14 freigegeben und will ihn wieder abrufen können. Quelle der Wahrheit ist der Code, die Beschreibung ist die Landkarte.

## Ablauf
1. `references/register.md` lesen (Tokens, Bausteine, Bewegung, Verbotsliste).
2. Echte Werte und Muster aus dem Repo übernehmen, nicht aus dem Gedächtnis:
   - `apps/register/style.css` (Tokens, Stapel, Tab-Leiste, Sheets, Bewegung)
   - `apps/register/cover-svg.js` und `core/cover.js` (erzeugte Vorschaubilder je Domain)
   - `apps/register/app.js` (Tab-Leiste außerhalb von `#app`, Verlauf für Wisch-zurück, Häppchen-Listen)
3. Inhalte und Fachbegriffe des neuen Projekts einsetzen. Aufbau (Stapel, Streifen, Segmente, Karten) behalten, nur dort abweichen, wo die Aufgabe es verlangt.
4. Vor "fertig" prüfen:
   - ui-ux-core: Kontrast, Tippflächen 44 px, Labels, kein Überlauf bei 375 px.
   - Kein Fremd-Font, kein CDN, kein Skript von außen (local-first, Zero-Data-Leak).
   - Tab-Leiste und andere `position:fixed`-Teile nie in ein Element mit `transform` oder Animation legen.
   - Keine Dauer-Animation in Listen, Karten in Häppchen laden.
   - Echter Browser-Durchlauf mit Screenshot bei 390 x 844 (Playwright), erst danach "fertig" sagen (god-verify).

## Nicht tun
Verläufe, Weichzeichner-Schatten, Emojis als Symbole, Dark-Mode erfinden ohne Auftrag (Register ist hell, Dunkel wäre eine eigene Entscheidung von Sir).

## Zugriff
Sir ruft es mit "nutze Design Register" oder "baue das im Register-Look". Zuerst fragen, was gebaut wird, wenn das nicht klar ist (max. 2 Fragen).
