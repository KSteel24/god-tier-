# Register

Lokale Link-PWA. Karteikarten-Stapel, Eingang, Suche, erzeugte Vorschaubilder, Auto-Tags, Papierkorb (30 Tage), Sicherung als Datei.

**Datenschutz:** alle Daten liegen in IndexedDB auf dem Gerät. Keine Konten, kein Tracking, keine Fremd-Schriften, keine CDNs. CSP erlaubt nur `'self'`.

## Installieren (iPhone)
1. Ordner `apps/register/` über HTTPS bereitstellen (statisches Hosting, z. B. GitHub Pages oder Cloudflare Pages; es werden nur Dateien ausgeliefert, nie Daten).
2. In Safari öffnen, Teilen, „Zum Home-Bildschirm“.

## Links aus Safari übernehmen
- Tabs: in Safari Tab-Gruppe öffnen, Links markieren und kopieren oder Tab-Gruppe teilen, in Register „Link ablegen“ → „Aus Zwischenablage“ oder einfügen. Mehrere Links in einem Text werden erkannt.
- Einzelne Seite: Teilen-Menü; iOS unterstützt Web-Share-Target in Safari-PWAs nicht, deshalb Weg über Einfügen. (Android/Chrome: Teilen-Ziel `share_target` ist im Manifest hinterlegt.)

## Tests
`node --test apps/register/tests/*.test.js` (Logik) und `node apps/register/tests/e2e.mjs` (Browser, benötigt Playwright).

## Aufbau
`core/` reine Logik (links, cover, tags, library), `store.js` IndexedDB, `cover-svg.js` Bilder, `app.js` Oberfläche, `sw.js` Offline.
Konzept-Referenz: mymind (bildorientierte Karten, automatische Tags, Suche statt Ordnerzwang). Kein Code oder Design übernommen.

## Hosting (kostenlos, aktiv)
Cloudflare Worker `register` (Free-Plan, 100.000 Anfragen pro Tag), Adresse `https://register.<konto-subdomain>.workers.dev`. Der Worker liefert nur die statischen App-Dateien mit Sicherheits-Headern (CSP, nosniff, no-referrer, noindex) aus und speichert nichts. Neu bauen und hochladen: `deploy/build-worker.py`, Befehl im Kopf der Datei. Danach in der Datei `sw.js` die Cache-Nummer erhöhen, damit Geräte die neue Version holen.
