# Nota Erinnerung Spezifikation

Ergänzung zu `docs/specs/2026-12-14-nota.md`: Notizen bekommen eine Erinnerung, die sich per Kurzbefehl an Apple Erinnerungen senden lässt. Alles bleibt lokal, es gibt keine Anfrage an fremde Server.

## Anforderungen

- R23 Erinnerung setzen:
  - Der Editor zeigt "ERINNERUNG: AUS" oder Datum und Uhrzeit.
  - Antippen öffnet eine Auswahl mit nativer Datum-Uhrzeit-Eingabe und Schnellwahl IN 1 STD, HEUTE 18:00, MORGEN 09:00 und AUS.
  - Die Wahl wird autogespeichert.
- R24 Anzeige und Fälligkeit:
  - Karten mit Erinnerung zeigen einen Chip mit Zeit (HEUTE 18:00, MORGEN 09:00, sonst TT.MM. HH:MM).
  - Ist sie fällig, steht FÄLLIG im Chip, signalfarben.
  - Das Register zeigt "FÄLLIG n" oberhalb von OHNE FACH, wenn etwas fällig ist.
  - Das Antippen listet die fälligen Notizen, älteste zuerst.
- R25 An Apple Erinnerungen senden:
  - Bei gesetzter Erinnerung zeigt der Editor "AN ERINNERUNGEN SENDEN".
  - Das öffnet `shortcuts://run-shortcut` mit Namen des Kurzbefehls und einem JSON-Text (titel, notiz, faellig, iso).
  - Der Titel ist der Notiztitel oder die erste Zeile, die Notiz höchstens 1500 Zeichen.
  - Danach steht "GESENDET" mit Zeit im Editor.
- R26 Einrichtung:
  - Mehr enthält "ERINNERUNGEN EINRICHTEN" mit Schritt-für-Schritt-Anleitung für den Kurzbefehl, einem Feld für dessen Namen (Standard "Nota Erinnerung") und "TEST SENDEN".
  - Der Name wird lokal gespeichert.
- R27 Sicherung und Altdaten:
  - Die Felder remind und sent liegen in der Sicherung und werden beim Import als Zahl oder leer geprüft.
  - Notizen ohne die Felder funktionieren unverändert.
- R28 Grenzen:
  - Keine Benachrichtigung durch Nota selbst.
  - Reduzierte Bewegung und alle Regeln des Registers gelten weiter.
  - Kein Netz, keine Drittanbieter.
