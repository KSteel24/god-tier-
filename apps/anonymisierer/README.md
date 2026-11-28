# Anonymisierer

Text vor dem Senden an eine KI lokal anonymisieren, die Antwort danach zurückübersetzen. Läuft offline, ohne Konto, ohne Server.

**So geht's: Schwärzen wie in einer Akte**
1. *Einfügen* (oder Text tippen, dann *Prüfen*). Dein Text erscheint als Dokument. Privates ist **gelb** markiert (E-Mail, IBAN, Telefon, Adresse, Name mit Anrede, Passwörter, Schlüssel, eigene Begriffe).
2. Direkt im Dokument entscheiden: Tipp auf eine gelbe Stelle = bleibt sichtbar (gestrichelt). Tipp auf ein beliebiges Wort = wird zusätzlich geschwärzt (gilt für alle gleichen Wörter). Wer lieber mit Liste oder Tastatur arbeitet: *Einzelne Angaben prüfen* (Kontrollkästchen) und Enter auf einer Stelle.
3. *Schwärzen und kopieren*: Schwarze Balken fahren über die Stellen, der Platzhalter (zum Beispiel `<EMAIL_1>`) steht im Balken, der Text liegt in der Zwischenablage. In den KI-Chat einfügen.
4. Tab *Zurückholen*: Antwort der KI einfügen. Die echten Angaben erscheinen wieder, markiert. *Ergebnis kopieren*.

**Datenschutz**
- Kein Netz: Die Seite hat eine Content-Security-Policy mit `connect-src 'none'`. Der Browser blockiert jede Verbindung.
- Keine Fremdschriften, kein CDN, keine Analyse, keine Abhängigkeiten.
- Die Zuordnung Platzhalter zu echter Angabe liegt nur in `sessionStorage` (weg beim Schließen des Tabs). Dauerhaft gespeichert wird nur die Liste eigener Begriffe, und nur wenn du sie einträgst.

**Grenzen (ehrlich)**
- Feste Formate erkennt die App sicher. Namen und Firmen nur mit Anrede (Herr, Frau, Dr.) oder aus der eigenen Liste. Straßen nur mit Endung (-straße, -weg, -platz …) und Hausnummer.
- Immer das Ergebnis kurz selbst lesen, bevor es verschickt wird.
- Gleiche Angabe in verschiedener Schreibweise (zum Beispiel `Anna@example.com` und `anna@example.com`) bekommt einen Platzhalter, beim Zurückholen steht die erste Schreibweise.

**Lokal starten und prüfen** (Node 20 oder neuer, keine Pakete nötig)
```
cd apps/anonymisierer
node serve.mjs          # http://localhost:8080
npm test                # 22 Prüfungen: Erkennung, Zurückholen, Leistung, Bau, Sicherheit
node test/e2e.mjs       # Browser-Abnahme mit Playwright (49 Prüfungen, nur dafür nötig)
node build.mjs          # nach jeder Änderung: setzt Cache-Version neu (Hash, nie von Hand)
```

**Auf das iPhone (GitHub Pages, kostenlos, HTTPS)**
Der Ablauf `.github/workflows/pages.yml` prüft zuerst alle Tests, stellt nur die App-Dateien zusammen und veröffentlicht sie. Er läuft bei jedem Push auf den Standardbranch des Repos, wenn sich die App ändert.
1. Branch mit der App in den Standardbranch mergen.
2. Im Repo: *Settings, Pages, Source: GitHub Actions* einmal einstellen.
3. Adresse danach: `https://<DEIN-GITHUB-NAME>.github.io/god-tier-/`. Auf dem iPhone in Safari öffnen, Teilen, *Zum Home-Bildschirm*.

Hinweise: Die Seite ist öffentlich erreichbar, enthält aber nur die App, keine Daten. Pages für private Repos braucht einen bezahlten GitHub-Tarif, bei einem öffentlichen Repo ist es gratis. Nach jeder Änderung der App einmal `node build.mjs` ausführen, sonst bricht der Ablauf bewusst ab (Version veraltet).
