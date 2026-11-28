# Sicherheit und Datenschutz

## Schutzgüter

Namen und Anschriften in den Briefen, die Vorgänge (wer wann was verlangt hat) und die Sicherungsdatei.

## Maßnahmen

| Risiko | Maßnahme | Nachweis |
|---|---|---|
| Datenabfluss durch die Seite selbst | CSP `default-src 'none'`, `connect-src 'none'`; keine Fremdschriften, kein CDN, keine Analyse | `static.test.mjs`, Browser-Test "keine Verbindung zu Fremdadressen" |
| Einschleusen von Skript über Eingaben | Eingaben nur als Text (`textContent`, Textknoten, `<mark>` aus festem Muster), kein `innerHTML`, kein Inline-Skript | statische Prüfung, Angriffsmuster im Browser (Brief, Liste, Dialog) |
| Manipulierte Sicherungsdatei | Strenge Prüfung: bekannte Felder, Längen, Werte, Kalendertage, Kennungen ohne `__proto__`, `constructor`, `prototype`; höchstens 500 Vorgänge | `cases.test.mjs`, Browser-Test |
| Manipulierter Speicher | Beim Laden dieselbe Bereinigung, beschädigte Daten ergeben eine leere Liste | `storage.test.mjs` |
| Falscher Brief durch fehlende Angaben | Platzhalter bleiben sichtbar, gelb markiert; vor dem Abschicken fragt die App nach | Browser-Test |
| Falsche Fristen | Reine Datumsrechnung in UTC mit Tests für Monatsende, Schaltjahr, Wochenende und Feiertage | `dates.test.mjs` |
| Manipulierte Auslieferung | Service Worker liefert nur eigene Dateien; Veröffentlichung nur aus dem Standardbranch nach grünen Tests | `static.test.mjs`, Workflow |
| Fehlermeldungen mit Inhalten | Fehlerfänger zeigt nur einen ruhigen Hinweis | Browser-Test |

## Grenzen (ehrlich)

- **Keine Rechtsberatung.** Die Briefe stützen sich auf Art. 7, 12 bis 21 und 77 DSGVO. Sie sind sorgfältig gebaut, ersetzen aber keine Prüfung des Einzelfalls. Bei hohem Streitwert helfen Verbraucherzentrale oder Anwalt.
- **Fristen sind Orientierung:** Eingang wird als Versand plus 3 Tage geschätzt, Feiertage einzelner Bundesländer fehlen, Sonderregeln (zum Beispiel Fristhemmung) kennt die App nicht.
- **Speicher im Browser:** Wer das Gerät oder den Browser-Speicher löscht, verliert die Vorgänge. Deshalb gibt es die Sicherung als Datei. Die Sicherungsdatei ist **nicht verschlüsselt** und enthält Namen und Anschriften: sicher ablegen.
- **Gerät:** Gegen ein kompromittiertes Gerät, Bildschirmaufnahmen oder Schulterblicke schützt keine Webseite.
- **Hosting:** Beim Laden der App sieht GitHub (Hoster von GitHub Pages) technisch die Anfrage, zum Beispiel die IP-Adresse. Danach läuft die App offline.
- **Teilen und Kalender:** Was du über das Teilen-Menü oder die Kalenderdatei weitergibst, liegt dann bei der jeweiligen App.
- **Lieferkette:** Die Workflows nutzen offizielle GitHub-Actions, gepinnt auf Hauptversionen.
- **Ältere Geräte:** iOS vor 16.4 startet die App nicht.

## Datenschutz (DSGVO)

Die App erhebt, speichert und übermittelt keine personenbezogenen Daten an den Anbieter. Es gibt kein Konto, keine Cookies, keine Auswertung. Was du eingibst, bleibt im Browser deines Geräts. Eine rein private, nicht geschäftsmäßige Seite braucht in der Regel kein Impressum; bei geschäftsmäßigem Betrieb wäre eines nötig (keine Rechtsberatung).

## Meldung

Sicherheitsprobleme bitte als Issue im Repository melden, ohne echte Daten in die Beschreibung zu schreiben.
