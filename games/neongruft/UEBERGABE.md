# Übergabe Loopbane (Stand 26.12.2026)

Branch `claude/peaceful-wozniak-ksbse8` im Repo `god-tier-`, App in `games/neongruft/`. Antworten auf Deutsch, kurz, fürs iPhone (17 Pro), Anrede "Sir".

## Stand
- 60 Level in 6 Welten, Endlos, Tagesgruft, 6 Bosse, Musik, Einstellungen.
- Arbeitsbranch seit 26.12.: `claude/peaceful-wozniak-ksbse8` (enthält `claude/wonderful-shannon-dtfr0n`).
- Glutdrache geprüft (Auftritt, vier Angriffe, Sieg im Browser; Bot mit Menschengrenzen 9/10 Siege).
- Boss-Größe: Auftritt passt je Boss in die Breite, Körper im Kampf kleiner (1,2× statt 1,4×). Geprüft bei 402×660, 750, 874. Cache v33.
- Münzpreise bleiben (Sir, 26.12.: Grinden ist gewollt). Level-Münzen zählen bei jedem Durchgang (bis 8 je Level), dazu Tagesaufgaben und Endlos.
- Start-Intro ohne Boss (intro.js, intro-view.js): voll einmal pro Tag, Tipp überspringt, `?intro=0` für Browserskripte. Cache v35.

## Offen
1. Nie auf echtem iPhone geprüft. Schwierigkeit der Welten 4 bis 6 kennt nur der Bot.

## Testseite (privates Artefakt "Loopbane")
Slug `f7e28ec3-ccdb-4ebb-868d-298d201c0148`, mit `publish_files` aktualisieren. Die öffentliche Seite (Cloudflare `neongruft`) nur nach ausdrücklichem Ja anfassen.

Kopie von `index.html`, `style.css` und allen dort geladenen js-Dateien ins Scratchpad legen, nur dort ändern:

    sed -i -e '/fresh = !save\.scores/s/fresh = [^,;]*;/fresh = false;/' -e '/function worldMap(/,/^  }/{/function worldMap(/!s/save\.unlocked/N_LEVELS - 1/g;s/open = save\.scores\[first + N - 1\] > 0/open = true/}' -e 's/^    save\.unlocked = /    if (level <= save.unlocked) &/' game.js

In `core.js` der Kopie bei `plague`, `cthulhu`, `tengu`, `anubis` `cost` auf 0 setzen.

## Prüfen
`node --test *.test.js` im App-Ordner. Gates und Secret-Scan laut `CLAUDE.md`. Cache-Version in `sw.js` bei Änderungen hochzählen.

## Vorlieben
Design und Animation mit dem stärksten Modell; neue Looks zuerst zeigen. Ton gefällt sehr gut. Abspann, Statistik, Erfolge und Store-Unterlagen sind nicht gewünscht.
