# Sicherheit und Datenschutz

## Schutzgüter

Namen und Gründe deiner Gewohnheiten (können privat sein, etwa Gesundheit) und die Tage, an denen du sie getan hast.

## Maßnahmen

| Risiko | Maßnahme | Nachweis |
|---|---|---|
| Datenabfluss durch die Seite selbst | CSP `default-src 'none'`, `connect-src 'none'`; keine Fremdschriften, kein CDN, keine Analyse | `static.test.mjs`, Browser-Test "keine Verbindung zu Fremdadressen" |
| Einschleusen von Skript über Namen | Eingaben nur als Text (`textContent`, SVG nur aus Zahlen), kein `innerHTML`, kein Inline-Skript | statische Prüfung, Angriffsnamen im Browser (Karte, Detail, Import) |
| Manipulierte Sicherungsdatei | Strenge Prüfung: bekannte Felder, Längen, Wochentage, Kalendertage, Zeitformat, Kennungen ohne `__proto__`, `constructor`, `prototype`; höchstens 60 Gewohnheiten und 4000 Tage je Gewohnheit; Zukunft wird verworfen | `habits.test.mjs`, Browser-Test |
| Manipulierter Speicher | Beim Laden dieselbe Bereinigung, beschädigte Daten ergeben eine leere Liste | `storage.test.mjs` |
| Falsche Serien durch Zeitzonen | Tage sind reine Kalendertage als Text, gerechnet in UTC, "heute" nach Ortszeit des Geräts | `dates.test.mjs` (Zeitumstellung, Mitternacht), Browser-Test mit gestellter Uhr |
| Unbeabsichtigtes Löschen | Rückfrage vor Löschen und vor "Alles löschen" | Browser-Test |
| Manipulierte Auslieferung | Service Worker liefert nur eigene Dateien; Veröffentlichung nur aus dem Standardbranch nach grünen Tests | `static.test.mjs`, Workflow |
| Datenabfluss über das Teilen-Bild | Das Bild enthält Sternbild, Anzahl der Tage und Datum, nie den Namen oder den Grund; das Bild wird nur auf dein Zutun geteilt | Browser-Test (Dateiinhalt) |
| Fehlermeldungen mit Inhalten | Fehlerfänger zeigt nur einen ruhigen Hinweis | Browser-Test |

## Grenzen (ehrlich)

- **Speicher im Browser:** Wer das Gerät oder den Browser-Speicher löscht, verliert die Daten. Deshalb gibt es die Sicherung als Datei. Sie ist **nicht verschlüsselt** und enthält deine Gewohnheiten im Klartext: sicher ablegen.
- **Keine Erinnerung aus dem Hintergrund:** Das kann eine Web-App offline nicht zuverlässig. Dafür gibt es die Kalender-Datei. Was du an die Kalender-App übergibst, liegt dann dort.
- **Selbstauskunft:** Die App prüft nicht, ob du die Gewohnheit wirklich getan hast. Sie ist ein Werkzeug für dich, kein Nachweis für andere.
- **Gerät:** Gegen ein kompromittiertes Gerät, Bildschirmaufnahmen oder Schulterblicke schützt keine Webseite.
- **Hosting:** Beim Laden der App sieht GitHub (Hoster von GitHub Pages) technisch die Anfrage, zum Beispiel die IP-Adresse. Danach läuft die App offline.
- **Gesundheit:** Wer Medikamente oder Therapien verfolgt, sollte sich nicht auf eine App verlassen. Sternbild gibt keine ärztlichen Hinweise.
- **Teilen-Bild:** Es zeigt Datum und Anzahl der Tage. Wer es teilt, verrät, dass er an einer Gewohnheit dranbleibt, aber nicht, an welcher.
- **Klang und Vibration:** Nur auf dein Zutun und nur lokal. Vibration gibt es auf dem iPhone nicht.
- **Lieferkette:** Die Workflows nutzen offizielle GitHub-Actions, gepinnt auf Hauptversionen.
- **Ältere Geräte:** iOS vor 16.4 wird nicht unterstützt.

## Datenschutz (DSGVO)

Die App erhebt, speichert und übermittelt keine personenbezogenen Daten an den Anbieter. Es gibt kein Konto, keine Cookies, keine Auswertung. Was du eingibst, bleibt im Browser deines Geräts. Eine rein private, nicht geschäftsmäßige Seite braucht in der Regel kein Impressum; bei geschäftsmäßigem Betrieb wäre eines nötig (keine Rechtsberatung).

## Meldung

Sicherheitsprobleme bitte als Issue im Repository melden, ohne echte Daten in die Beschreibung zu schreiben.
