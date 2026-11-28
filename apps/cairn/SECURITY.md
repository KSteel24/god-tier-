# Sicherheit und Datenschutz

## Schutzgüter

Wann du welche Gewohnheit gemacht hast (Zeitstempel je Stein) und die Namen deiner Gewohnheiten. Das kann privat sein.

## Maßnahmen

| Risiko | Maßnahme | Nachweis |
|---|---|---|
| Datenabfluss durch die Seite selbst | CSP `default-src 'none'`, `connect-src 'none'`; keine Fremdschriften, kein CDN, keine Analyse | `static.test.mjs`, Browser-Test "keine Verbindung zu Fremdadressen" |
| Einschleusen von Skript über Namen | Namen nur als Text (`textContent`, Textknoten), Bilder nur aus Zahlen auf der Leinwand, kein `innerHTML`, kein Inline-Skript | statische Prüfung, Angriffsname im Browser (Leiste unten, Menü) |
| Manipulierte Sicherungsdatei | Strenge Prüfung: bekannte Felder, Kennungen, Zeitstempel, Größen, Lagen, Wochenschlüssel, Namenslänge; höchstens 1500 Steine, vier Gewohnheiten | `store.test.mjs`, Browser-Test |
| Manipulierter Speicher | Beim Laden dieselbe Bereinigung, beschädigte Daten ergeben einen leeren Zustand | `store.test.mjs` |
| Absturz durch wilde Physik | Feste Zeitschritte, begrenzte Geschwindigkeiten, Prüfung auf NaN und Explosion, Steine unter der Wasserlinie werden entfernt und kehren zurück | `physics.test.mjs`, `stones.test.mjs` |
| Endlose Rechenlast | Ruhe im Verbund, Bildrate im Ruhezustand etwa 30 je Sekunde, Pause bei verstecktem Fenster, Auflösung sinkt bei Ruckeln | Browser-Test (Bildrate), `stones.test.mjs` (Regression) |
| Unbeabsichtigtes Löschen | Rückfrage vor "Alles löschen"; Steine kehren zurück, wenn sie ins Wasser fallen | Browser-Test, `game.test.mjs` |
| Manipulierte Auslieferung | Service Worker liefert nur eigene Dateien; Veröffentlichung nur aus dem Standardbranch nach grünen Tests | `static.test.mjs`, Workflow |

## Grenzen (ehrlich)

- **Speicher im Browser:** Wer das Gerät oder den Browser-Speicher löscht, verliert die Steine. Deshalb gibt es die Sicherung als Datei. Sie ist **nicht verschlüsselt** und enthält deine Gewohnheiten und Zeitstempel im Klartext: sicher ablegen.
- **Taptic-Rückmeldung:** Der unsichtbare `switch`-Schalter ist ein Behelf, den iOS Safari zulässt. Apple erlaubt Rückmeldung nur als Antwort auf eine Berührung: Beim Loslassen des Steins funktioniert sie am zuverlässigsten, beim späteren Aufsetzen nicht immer. Ob sie auf deinem Gerät ankommt, hängt von der iOS-Version und den Systemeinstellungen ab (System-Haptik muss an sein). Ich konnte das nicht auf einem echten iPhone prüfen. Auf anderen Geräten passiert nichts.
- **Selbstauskunft:** Die App prüft nicht, ob du die Gewohnheit wirklich getan hast. Sie ist ein Werkzeug für dich.
- **Monate:** Es gibt Wochentürme. Eigene Monatstürme gibt es nicht.
- **Gerät:** Gegen ein kompromittiertes Gerät oder Bildschirmaufnahmen schützt keine Webseite.
- **Hosting:** Beim Laden der App sieht GitHub (Hoster von GitHub Pages) technisch die Anfrage, zum Beispiel die IP-Adresse. Danach läuft die App offline.
- **Klang:** Auf dem iPhone kann der Stummschalter am Gerät den Klang unterdrücken. Das ist gewollt.
- **Ältere Geräte:** iOS vor 16.4 wird nicht unterstützt.

## Datenschutz (DSGVO)

Die App erhebt, speichert und übermittelt keine personenbezogenen Daten an den Anbieter. Es gibt kein Konto, keine Cookies, keine Auswertung. Was du eingibst, bleibt im Browser deines Geräts. Eine rein private, nicht geschäftsmäßige Seite braucht in der Regel kein Impressum; bei geschäftsmäßigem Betrieb wäre eines nötig (keine Rechtsberatung).

## Meldung

Sicherheitsprobleme bitte als Issue im Repository melden, ohne echte Daten in die Beschreibung zu schreiben.
