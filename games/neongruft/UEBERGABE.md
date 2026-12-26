# Übergabe Loopcrypt (Stand 26.12.2026)

Branch `claude/wonderful-shannon-dtfr0n` im Repo `god-tier-`, App in `games/neongruft/`. Antworten auf Deutsch, kurz, fürs iPhone (17 Pro), Anrede "Sir".

## Stand
- 60 Level in 6 Welten, Endlos, Tagesgruft, 6 Bosse, Musik, Einstellungen.
- Bis `9bca151` geprüft und auf der Testseite: eigene Bosse Eiswurm (Welt 4) und Pilzkönigin (Welt 5).
- Letzter Commit "Zwischenstand": Glutdrache (Welt 6) und vielleicht Teile der Größen-Korrektur. 194 Tests grün, aber weder im Browser noch mit den Gates geprüft. Nicht auf der Testseite.

## Offen
1. "Der Boss ist viel zu groß, passt nicht ins Bild": alle 6 Bosse in Auftritt, Kampf und Sieg prüfen, auch bei 402x660 bis 750 (Betrachter der Testseite).
2. Glutdrache fertig prüfen, dann Testseite aktualisieren.
3. Münzwirtschaft: Figuren kosten zusammen 10.500, Level und Bosse geben einmalig nur etwa 571. Preise senken (Vorschlag, noch nicht entschieden).
4. Nie auf echtem iPhone geprüft. Schwierigkeit der Welten 4 bis 6 kennt nur der Bot.

## Testseite (privates Artefakt "Loopcrypt")
Slug `f7e28ec3-ccdb-4ebb-868d-298d201c0148`, mit `publish_files` aktualisieren. Die öffentliche Seite (Cloudflare `neongruft`) nur nach ausdrücklichem Ja anfassen.

Kopie von `index.html`, `style.css` und allen dort geladenen js-Dateien ins Scratchpad legen, nur dort ändern:

    sed -i -e '/fresh = !save\.scores/s/fresh = [^,;]*;/fresh = false;/' -e '/function worldMap(/,/^  }/{/function worldMap(/!s/save\.unlocked/N_LEVELS - 1/g;s/open = save\.scores\[first + N - 1\] > 0/open = true/}' -e 's/^    save\.unlocked = /    if (level <= save.unlocked) &/' game.js

In `core.js` der Kopie bei `plague`, `cthulhu`, `tengu`, `anubis` `cost` auf 0 setzen.

## Prüfen
`node --test *.test.js` im App-Ordner. Gates und Secret-Scan laut `CLAUDE.md`. Cache-Version in `sw.js` bei Änderungen hochzählen.

## Vorlieben
Design und Animation mit dem stärksten Modell; neue Looks zuerst zeigen. Ton gefällt sehr gut. Abspann, Statistik, Erfolge und Store-Unterlagen sind nicht gewünscht.
