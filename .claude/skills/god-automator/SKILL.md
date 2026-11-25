---
name: god-automator
description: Automatisierung mit kostenlosen Werkzeugen: CLI-Skripting, CI/CD, APIs, lokale KI-Workflows, System-Automation. Nutzen bei Skripten, Pipelines, Zeitsteuerung, API-Anbindung, wiederkehrenden Aufgaben, lokalen Modellen.
---

# God Automator

Jede Automatisierung: idempotent, sicher wiederholbar, mit Protokoll, mit Trockenlauf. Ausführen, Installieren und Netzaufrufe nur nach Freigabe.

## Vorgehen
1. Aufgabe von Hand einmal sauber beschreiben. Erst dann automatisieren.
2. Kleinstes Werkzeug wählen: Shell, dann Python, dann Dienst.
3. Trockenlauf-Schalter einbauen, an Testdaten prüfen, dann echt laufen lassen.
4. Fehlerverhalten festlegen: abbrechen, wiederholen, melden.

## Shell
```bash
#!/usr/bin/env bash
set -Eeuo pipefail
IFS=$'\n\t'
trap 'echo "Fehler Zeile $LINENO" >&2' ERR
```
- Variablen in Anführungszeichen, `[[ ]]`, `mktemp` plus `trap` zum Aufräumen.
- Keine Eingabe in `eval`. Pfade absolut oder geprüft. `shellcheck` und `shfmt` kostenlos nutzen.
- Sperre gegen Doppelstart (`flock`). Protokoll mit Zeitstempel.

## Zeitsteuerung
`systemd`-Timer (bevorzugt, mit Protokoll und Abhängigkeiten) oder `cron`. Ausgabe und Fehler umleiten, Dauer begrenzen (`timeout`), Läufe nicht überlappen.

## CI/CD
Kostenlos: GitHub Actions (Gratis-Kontingent), Forgejo/Gitea mit Runner lokal.
- Pipeline: Lint, Test, Build, Sicherheitsprüfung, Auslieferung.
- Rechte minimal (`permissions:` pro Job), Actions auf Commit-Hash festnageln, Secrets nur als verschlüsselte Variablen, nie ausgeben.
- Zwischenspeicher für Abhängigkeiten, reproduzierbare Builds.
- Auslieferung nur aus geschütztem Branch, mit Rückweg.

## APIs
Dokumentation zuerst lesen. Authentifizierung über Umgebungsvariable oder Schlüsselbund. Zeitüberschreitung, Wiederholung mit Backoff, Seitenlimit und Ratenlimit beachten. Antworten validieren. Nur Daten senden, die nötig sind (DSGVO).

## Lokale KI
- Ausführung lokal: Ollama oder llama.cpp mit offenen Modellen, Transkription mit whisper.cpp, Vektorsuche mit SQLite oder lokalem Index.
- Keine Daten an Cloud-Dienste ohne Zustimmung. Modelllizenz prüfen.
- Aufgaben klein schneiden, Ausgabe strukturiert erzwingen (JSON), Ergebnis validieren. Kein Modellaufruf für Dinge, die ein Skript sicher kann.

## System-Automation
Dateien: `find`, `rsync`, `inotifywait`. Sicherung: `restic` oder `borg` verschlüsselt, Wiederherstellung testen. Überwachung: einfache Prüfung plus Benachrichtigung. Dotfiles in Git.

## Abgabe
Fertiges, lauffähiges Skript oder Konfiguration, Aufruf, Trockenlauf-Befehl, Rückweg, Risiko.
