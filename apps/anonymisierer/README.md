# Anonymisierer

Text vor dem Senden an eine KI lokal anonymisieren, die Antwort danach zurückübersetzen. Läuft offline, ohne Konto, ohne Server.

**So geht's: eine Akte, die du selbst schwärzt**
1. *Einfügen* (oder Text tippen, dann *Prüfen*). Dein Text liegt auf Schreibmaschinen-Papier. Privates ist mit **Textmarker** angestrichen (E-Mail, IBAN, Telefon, Adresse, Name mit Anrede, Passwörter, Schlüssel, eigene Begriffe).
2. Direkt im Blatt entscheiden: Tipp auf eine gelbe Stelle = bleibt sichtbar (gestrichelt). Tipp auf ein Wort = wird zusätzlich geschwärzt (gilt für alle gleichen Wörter). Mit dem **Stift** ziehst du den Finger über Wörter, sie werden mit Edding überfahren (schwarz). Wer lieber mit Liste oder Tastatur arbeitet: *Einzelne Angaben prüfen* und Enter auf einer Stelle.
3. *Schwärzen und kopieren*: Der Text liegt sofort in der Zwischenablage. Die Stellen zerfallen in Buchstabensalat, schwarze Edding-Balken mit dem Platzhalter (zum Beispiel `<EMAIL_1>`) überkleben sie, ein roter Stempel *GESCHWÄRZT* schlägt auf das Blatt.
4. Tab *Zurückholen*: Antwort der KI einfügen. Die Platzhalter **entschlüsseln** sich Buchstabe für Buchstabe zu den echten Angaben, Stempel *ENTSCHLÜSSELT*. *Ergebnis kopieren*.

5. **Aktenkopf:** Jedes Blatt trägt ein Aktenzeichen (`AKTE AZ 26-1128-01`, Datum und laufende Nummer, nichts Persönliches) und eine **Sicherheitsstufe** (OFFEN, VERTRAULICH, STRENG GEHEIM). Schlüssel, IBAN und Karten ergeben STRENG GEHEIM, jede andere erkannte Angabe VERTRAULICH. Nach dem Schwärzen steht dort, was die Akte wert ist, wenn sie das Gerät verlässt, zum Beispiel `STRENG GEHEIM → OFFEN`. Die Stufe steht auch als Wasserzeichen auf dem Blatt.
6. **Selbstvernichtung:** Nach einer einstellbaren Pause (Standard 1 Stunde, wählbar unter *Mehr*) vernichtet sich die Akte von selbst: Texte, Platzhalter, Merkliste. Oben zählt ein Zähler mit. Das schützt, weil ein Tab auf dem iPhone stundenlang im Hintergrund leben kann. *Akte vernichten* (unter *Mehr* und beim Zurückholen) macht es sofort, das Blatt läuft dabei durch den Aktenvernichter.

7. **Leerer Zustand:** Eine kleine Endlosszene (Marker, Balken, Stempel) erklärt die App ohne Worte.

**Bewegung und Gestaltung:** Der Aktenvernichter zerlegt das Blatt in 16 Streifen, jeder fällt mit eigener Verzögerung, Drehung und Versatz. Der Stempel schlägt schräg ein, ein Ring breitet sich aus, das Blatt zuckt, die Kanten sind unsauber wie echte Stempelfarbe. Marker ziehen beim Öffnen nacheinander ein, Balken fahren mit leichtem Überschwingen auf. Blätter gleiten ein, Knöpfe geben beim Drücken nach.

**Gehärtet:** Beim Vernichten wird auch die Zwischenablage geleert, wenn dort zuletzt echte Daten lagen (nach *Ergebnis kopieren*). Steht ein Platzhalter-Muster wie `<NAME_1>` schon im Originaltext, vergibt die App andere Nummern. Sieben Angriffsmuster (HTML, Skript, Iframe, Javascript-Link, Stil, Vorlagen-Einschleusung, Prototyp-Schlüssel) bleiben Text. Voraussetzung: iOS 16.4 oder neuer (Regex-Lookbehind).

Alle Bewegungen entfallen bei "Bewegung reduzieren" und bei mehr als 300 Stellen. Die App ist ein Aktenordner: Karteireiter, Schreibmaschinenschrift (American Typewriter auf iPhone, sonst Courier), nur Systemschriften.

**Datenschutz**
- Kein Netz: Die Seite hat eine Content-Security-Policy mit `connect-src 'none'`. Der Browser blockiert jede Verbindung.
- Keine Fremdschriften, kein CDN, keine Analyse, keine Abhängigkeiten.
- Die Zuordnung Platzhalter zu echter Angabe liegt nur in `sessionStorage` (weg beim Schließen des Tabs oder durch die Selbstvernichtung). Dauerhaft gespeichert wird nur die Liste eigener Begriffe, und nur wenn du sie einträgst.

**Grenzen (ehrlich)**
- Feste Formate erkennt die App sicher. Namen und Firmen nur mit Anrede (Herr, Frau, Dr.) oder aus der eigenen Liste. Straßen nur mit Endung (-straße, -weg, -platz …) und Hausnummer.
- Immer das Ergebnis kurz selbst lesen, bevor es verschickt wird.
- Gleiche Angabe in verschiedener Schreibweise (zum Beispiel `Anna@example.com` und `anna@example.com`) bekommt einen Platzhalter, beim Zurückholen steht die erste Schreibweise.

**Lokal starten und prüfen** (Node 20 oder neuer, keine Pakete nötig)
```
cd apps/anonymisierer
node serve.mjs          # http://localhost:8080
npm test                # 25 Prüfungen: Erkennung, Zurückholen, Leistung, Bau, Sicherheit
node test/e2e.mjs       # Browser-Abnahme mit Playwright (93 Prüfungen, nur dafür nötig)
node build.mjs          # nach jeder Änderung: setzt Cache-Version neu (Hash, nie von Hand)
```

**Auf das iPhone (GitHub Pages, kostenlos, HTTPS)**
Der Ablauf `.github/workflows/pages.yml` prüft zuerst alle Tests, stellt nur die App-Dateien zusammen und veröffentlicht sie. Er läuft bei jedem Push auf den Standardbranch des Repos, wenn sich die App ändert.
1. Branch mit der App in den Standardbranch mergen.
2. Im Repo: *Settings, Pages, Source: GitHub Actions* einmal einstellen.
3. Adresse danach: `https://<DEIN-GITHUB-NAME>.github.io/god-tier-/`. Auf dem iPhone in Safari öffnen, Teilen, *Zum Home-Bildschirm*.

Hinweise: Die Seite ist öffentlich erreichbar, enthält aber nur die App, keine Daten. Pages für private Repos braucht einen bezahlten GitHub-Tarif, bei einem öffentlichen Repo ist es gratis. Nach jeder Änderung der App einmal `node build.mjs` ausführen, sonst bricht der Ablauf bewusst ab (Version veraltet).
