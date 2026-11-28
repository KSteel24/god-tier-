# Sicherheit und Datenschutz

## Schutzgüter

Der eingegebene Text, die Zuordnung Platzhalter zu echter Angabe und die Ergebnisse.

## Maßnahmen

| Risiko | Maßnahme | Nachweis |
|---|---|---|
| Datenabfluss durch die Seite selbst | CSP `default-src 'none'`, `connect-src 'none'`: der Browser blockiert jede Verbindung; keine Fremdschriften, kein CDN, keine Analyse | `static.test.mjs`, Browser-Test "keine Verbindung zu Fremdadressen" |
| Einschleusen von Skript über Text | Nutzertext nur als Text (`textContent`), kein `innerHTML`, kein Inline-Skript, kein Inline-Stil | statische Prüfung, 8 Angriffsmuster im Browser |
| Daten bleiben auf dem Gerät liegen | Tresor nur in `sessionStorage`; Selbstvernichtung nach Pause; *Akte vernichten* leert auch die Zwischenablage | `storage.test.mjs`, Browser-Tests |
| Verfälschte Wiederherstellung | Platzhalter im Originaltext werden nie vergeben | Kern-Tests, Browser-Test |
| Manipulierte Auslieferung | Service Worker liefert nur eigene Dateien; Veröffentlichung nur aus dem Standardbranch nach grünen Tests | `static.test.mjs`, Workflow |
| Fehlermeldungen mit Inhalten | Fehlerfänger zeigt nur einen ruhigen Hinweis | Browser-Test |

## Grenzen (ehrlich)

- **Heuristik:** Feste Formate werden sicher erkannt. Namen und Firmen nur mit Anrede oder aus der eigenen Liste. Das Ergebnis immer kurz selbst lesen.
- **Zwischenablage:** Andere Apps können sie lesen. iOS zeigt dazu einen Hinweis. Die App leert sie beim Vernichten, kann das aber ohne Nutzergeste (Selbstvernichtung im Hintergrund) nicht erzwingen.
- **Gerät:** Gegen ein kompromittiertes Gerät, Bildschirmaufnahmen oder Schulterblicke schützt keine Webseite.
- **Hosting:** Beim Laden der App sieht GitHub (Hoster von GitHub Pages) technisch die Anfrage, zum Beispiel die IP-Adresse. Danach läuft die App offline. Die App selbst übermittelt nichts.
- **Lieferkette:** Die GitHub-Workflows nutzen offizielle Actions, gepinnt auf Hauptversionen (nicht auf Prüfsummen).
- **Ältere Geräte:** iOS vor 16.4 startet die App nicht (kein Fehlverhalten, nur kein Start).

## Datenschutz (DSGVO)

Die App erhebt, speichert und übermittelt keine personenbezogenen Daten. Es gibt kein Konto, keine Cookies, keine Auswertung. Eigene Begriffe und Einstellungen liegen nur im Browser des Geräts. Hinweis zur Anbieterkennzeichnung: Eine rein private, nicht geschäftsmäßige Seite braucht in der Regel kein Impressum; bei geschäftsmäßigem Betrieb wäre eines nötig (keine Rechtsberatung).

## Meldung

Sicherheitsprobleme bitte als Issue im Repository melden, ohne echte Daten in die Beschreibung zu schreiben.
