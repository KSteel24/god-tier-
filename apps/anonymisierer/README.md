# Anonymisierer

Text vor dem Senden an eine KI lokal anonymisieren, die Antwort danach zurückübersetzen. Läuft offline, ohne Konto, ohne Server.

**So geht's**
1. Tab *Schützen*: Text einfügen. Gefundene Angaben (E-Mail, IBAN, Telefon, Adresse, Name mit Anrede, Passwörter, Schlüssel …) werden gelb markiert und durch Platzhalter wie `<EMAIL_1>` ersetzt. Haken entfernen = bleibt sichtbar. Eigene Stelle markieren = wird zusätzlich ersetzt.
2. *Bereinigten Text kopieren*, in den KI-Chat einfügen.
3. Tab *Zurückholen*: Antwort der KI einfügen, *Originaldaten einsetzen*.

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
node test/e2e.mjs       # Browser-Abnahme mit Playwright (nur dafür nötig)
node build.mjs          # nach jeder Änderung: setzt Cache-Version neu (Hash, nie von Hand)
```

**Auf das iPhone:** Safari installiert Web-Apps nur über HTTPS (Teilen → Zum Home-Bildschirm). Dafür muss der Ordner `apps/anonymisierer` auf einem HTTPS-Host liegen, zum Beispiel GitHub Pages. Das ist noch nicht eingerichtet, weil es ein Konto-Schritt ist und nur mit ausdrücklichem Ja passiert.
