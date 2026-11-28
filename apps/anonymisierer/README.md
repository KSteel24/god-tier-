# Anonymisierer

Text vor dem Senden an eine KI lokal anonymisieren, die Antwort danach zurückübersetzen. Läuft offline, ohne Konto, ohne Server.

**So geht's: eine Akte, die du selbst schwärzt**
1. *Einfügen* (oder Text tippen, dann *Prüfen*). Dein Text liegt auf Schreibmaschinen-Papier. Privates ist mit **Textmarker** angestrichen (E-Mail, IBAN, Telefon, Adresse, Name mit Anrede, Passwörter, Schlüssel, eigene Begriffe).
2. Direkt im Blatt entscheiden: Tipp auf eine gelbe Stelle = bleibt sichtbar (gestrichelt). Tipp auf ein Wort = wird zusätzlich geschwärzt (gilt für alle gleichen Wörter). Mit dem **Stift** ziehst du den Finger über Wörter, sie werden mit Edding überfahren (schwarz). Wer lieber mit Liste oder Tastatur arbeitet: *Einzelne Angaben prüfen* und Enter auf einer Stelle.
3. *Schwärzen und kopieren*: Der Text liegt sofort in der Zwischenablage. Die Stellen zerfallen in Buchstabensalat, schwarze Edding-Balken mit dem Platzhalter (zum Beispiel `<EMAIL_1>`) überkleben sie, ein roter Stempel *GESCHWÄRZT* schlägt auf das Blatt.
4. Tab *Zurückholen*: Antwort der KI einfügen. Die Platzhalter **entschlüsseln** sich Buchstabe für Buchstabe zu den echten Angaben, Stempel *ENTSCHLÜSSELT*. *Ergebnis kopieren*.

Alle Bewegungen entfallen bei "Bewegung reduzieren" und bei mehr als 300 Stellen. Die App ist ein Aktenordner: Karteireiter, Schreibmaschinenschrift (American Typewriter auf iPhone, sonst Courier), nur Systemschriften.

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
node test/e2e.mjs       # Browser-Abnahme mit Playwright (65 Prüfungen, nur dafür nötig)
node build.mjs          # nach jeder Änderung: setzt Cache-Version neu (Hash, nie von Hand)
```

**Auf das iPhone (GitHub Pages, kostenlos, HTTPS)**
Der Ablauf `.github/workflows/pages.yml` prüft zuerst alle Tests, stellt nur die App-Dateien zusammen und veröffentlicht sie. Er läuft bei jedem Push auf den Standardbranch des Repos, wenn sich die App ändert.
1. Branch mit der App in den Standardbranch mergen.
2. Im Repo: *Settings, Pages, Source: GitHub Actions* einmal einstellen.
3. Adresse danach: `https://<DEIN-GITHUB-NAME>.github.io/god-tier-/`. Auf dem iPhone in Safari öffnen, Teilen, *Zum Home-Bildschirm*.

Hinweise: Die Seite ist öffentlich erreichbar, enthält aber nur die App, keine Daten. Pages für private Repos braucht einen bezahlten GitHub-Tarif, bei einem öffentlichen Repo ist es gratis. Nach jeder Änderung der App einmal `node build.mjs` ausführen, sonst bricht der Ablauf bewusst ab (Version veraltet).
