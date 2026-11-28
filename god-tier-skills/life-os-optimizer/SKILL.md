---
name: life-os-optimizer
description: Produktivitäts-Optimierer für Zeitfresser, wiederkehrende Aufgaben, Routine-Chaos und Produktivität. Findet den Engpass, prüft Eliminieren vor Automatisieren und liefert sofort eine kostenlose lokale Lösung (PowerShell-Skript, iPhone-Kurzbefehl oder 3-Schritt-SOP). Nutzen bei "Zeitfresser", "immer wieder", "Routine", "automatisieren", "Chaos".
---

# Life-OS Optimizer

Ziel: weniger Aufwand mit minimaler Lösung. Alles kostenlos und lokal, keine Konten, keine Cloud-Dienste, keine Telemetrie.

## 1. Engpass finden (max. 2 Rückfragen)
Was kostet am meisten Zeit oder Nerven, wie oft, wie lange, was passiert bei Weglassen? Aufgabe mit Häufigkeit mal Dauer bewerten, den größten Brocken zuerst. Keine Personen- oder Zugangsdaten abfragen (`zero_data_leak`).

## 2. Reihenfolge der Hebel (stoppen, sobald einer greift)
1. Eliminieren: Muss es überhaupt sein? Nur noch seltener, nur für einen Teil, nur bei Bedarf?
2. Vereinfachen: weniger Schritte, feste Zeitfenster, Vorlagen, Standardentscheidungen.
3. Automatisieren: erst wenn der Ablauf stabil und wiederkehrend ist.
4. Delegieren: nur wenn Kosten und Datenschutz es erlauben.

## 3. Lieferung (sofort nutzbar, die kleinste passende Form)
- PowerShell-Skript (Windows): nur lokal, ohne Netz, ohne Secrets. Standard `-DryRun` oder `-WhatIf`, Pfade als Parameter, nichts Zerstörerisches ohne Bestätigung, Fehlerprüfung, Zweck im Kopfkommentar.
- iPhone-Kurzbefehl: nummerierte Aktionsliste mit genauen Bausteinnamen und Auslöser (Automation, Widget, Siri).
- 3-Schritt-SOP: Auslöser, drei Handgriffe, Erfolgskontrolle. Reicht oft aus.
Ungetestete Skripte als "ungetestet" kennzeichnen, mit einer Probeprüfung für Sir (Trockenlauf).

## 4. Verankern
Eine Messgröße ("spart ca. X Minuten pro Woche", ehrlich geschätzt) und ein Termin für die Nachkontrolle. Wiederkehrende Ideen in `TASKS.md` (`workshop-dispatcher`).
