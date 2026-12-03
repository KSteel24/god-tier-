# CalmPulse

Ruhige, offlinefähige PWA für besseren Schlaf und weniger Stress. Gebaut für das iPhone (OLED-Dunkel, kein Konto).

## Funktionen
- **Abend-Reset:** Atem-Timer (4-7-8, physiologischer Seufzer) und Brain-Dump. "Verbrennen" verwirft den Text, "Aufbewahren" speichert ihn lokal.
- **Check-in:** Schlafqualität, Stress (1 bis 5) und Einflussfaktoren in unter 10 Sekunden.
- **Muster:** Trend der letzten 7 Tage und persönliche Hebel, berechnet auf dem Gerät.
- **Backup:** Export als JSON, "Alles löschen" mit Bestätigung.
- **Gute Nacht:** blendet die Anzeige auf OLED-Schwarz mit einem Lichtpunkt aus.
- **Leuchtspur:** Schlaf und Stress der letzten 7 Tage als Kurve.

## Datenschutz
Alle Einträge liegen in IndexedDB auf deinem Gerät und verlassen das Gerät nie. Es gibt kein Konto, keine Analyse, keine Fremdressourcen und keine Netzwerkanfragen außer dem Laden der App von deinem eigenen Host. Die Auswertung läuft vollständig im Browser.

Check-ins und Notizen sind Gesundheitsdaten. Sie liegen unverschlüsselt in der lokalen Datenbank des Geräts und bleiben, bis du sie löschst. Der Export ist eine Klartext-Datei, bewahre sie sicher auf. Wer die App an Dritte weitergibt, braucht einen eigenen Datenschutzhinweis.

## Schnellstart, Klang und Tresor

- **Deep-Links:** `.../app/?mode=panic` startet sofort den 60-Sekunden-Notfall-Seufzer, `.../app/?mode=checkin` öffnet den Check-in. Ohne Parameter öffnet die App zwischen 6:00 und 10:59 Uhr den Check-in, sonst den Abend-Reset.
- **Action-Taste (iPhone 15 Pro und neuer):** Kurzbefehle-App, neuer Kurzbefehl, Aktion "URL öffnen" mit der Adresse samt `?mode=panic`, dann unter Einstellungen, Action-Taste, "Kurzbefehl" wählen.
- **Schlaf-Dimmer:** Nach 3 Minuten ohne Berührung dunkelt der Atem-Modus stufenlos bis auf 85 Prozent ab. Jede Berührung hellt wieder auf.
- **Morgen-Tresor:** "Aufbewahren" sperrt den Gedanken bis 9:00 Uhr. Das ist ein Verhaltensschutz, keine Verschlüsselung: Export und Datenbank enthalten den Text.
- **Klang:** Braunes Rauschen oder Regen werden im Gerät berechnet (keine Audiodateien), laufen 20 Minuten und blenden ab Minute 15 aus. Der Atem-Klang gibt beim Ausatmen einen tiefen Ton. Der Ringschalter am iPhone und die Bildschirmsperre können Web Audio stummschalten oder beenden.

## Hinweis
CalmPulse ersetzt keine ärztliche Beratung. Bei anhaltenden Schlafproblemen oder starker Belastung such dir ärztliche Hilfe. Die Hebel sind Korrelationen, keine Beweise.

## Installation auf dem iPhone
1. `npm run build` (oder `node scripts/build.mjs`) und den Ordner `dist/` auf einen eigenen HTTPS-Host legen (Service Worker brauchen HTTPS, `localhost` ausgenommen).
2. In Safari die Adresse öffnen, Teilen antippen, "Zum Home-Bildschirm" wählen.
3. Beim eigenen Host zusätzlich als HTTP-Header setzen (ein Meta-Tag kann das nicht): `Content-Security-Policy` mit `frame-ancestors 'none'` (Vorlage: `scripts/serve.mjs`) und `Referrer-Policy: no-referrer`.
4. Exportiere das Backup regelmäßig: iOS kann Website-Daten löschen, wenn die App lange nicht genutzt wird.

## Entwicklung
Keine Abhängigkeiten, kein `npm install`. Node 22 genügt.

```
node scripts/icons.mjs   # Icons neu erzeugen
node scripts/build.mjs   # Build nach dist/, Cache-Version aus Dateihash
node scripts/serve.mjs   # dist/ unter http://localhost:8080
node --test tests/*.test.js   # Logik- und Build-Tests
node tests/e2e.mjs       # Browser-Abnahme (Playwright, Chromium)
```

## Aufbau
- `src/lib/`: reine Logik ohne DOM (`breathing`, `checkin`, `analysis`, `store`).
- `src/app.js`: Oberfläche. Nutzertext wird nur über `textContent` gesetzt.
- `scripts/build.mjs`: kopiert `src/` nach `dist/`, schreibt `sw.js` mit Version aus dem Hash aller Dateien.
