# TAKT

Aufgaben und Kalender für das iPhone. Ein Nutzer, alles lokal (IndexedDB), offline, keine Abhängigkeiten.

    npm test                                        # Logiktests (Node ab 20)
    python3 -m http.server 8765 --bind localhost    # in diesem Ordner, dann http://localhost:8765

**Auf das iPhone:** Ordner auf einem HTTPS-Host ablegen, in Safari öffnen, Teilen, „Zum Home-Bildschirm“.
Ohne HTTPS startet der Offline-Modus nicht.

**Live:** https://takt-8ef.pages.dev (öffentlich, für Suchmaschinen gesperrt).
Neu hochladen: `python3 -B scripts/deploy-takt.py` im Repo-Stamm.

**Daten:** liegen nur im Browser des Geräts. In der „Übersicht“ regelmäßig ein Backup speichern;
löschen Sie Website-Daten oder die App, sind sie sonst weg.

**Nicht in v1:** Team, Push-Erinnerungen, Widgets, Sync, Serientermine, Termine über Mitternacht.
Erinnerungen: Termine als `.ics` in den Apple-Kalender übernehmen (Alarm 15 Minuten vorher).
Lokal bei Änderungen `CACHE` in `sw.js` hochzählen (beim Hochladen setzt das Skript ihn selbst).

**Gesten:** Aufgabe nach rechts wischen erledigt (oder öffnet wieder), nach links löscht (mit Rückgängig). Heute und Zeitplan wechseln per
Wischen den Tag, die Detailansicht schließt per Wisch vom linken Rand, das Eingabeblatt per Zug am Griff nach unten.
