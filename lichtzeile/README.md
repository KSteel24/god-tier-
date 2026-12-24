# Lichtzeile
Notiz-PWA im Schreibmaschinen-Stil: Eine Lampe fährt auf einer Schiene mit der Schreibstelle und wirft Licht aufs Papier, Buchstaben erscheinen wie Tinte.

- Schrift: Courier Prime (OFL 1.1, `fonts/OFL.txt`), mitgeliefert.
- Lokal: IndexedDB, kein Server, kein Konto, keine Fremdressourcen (CSP `default-src 'self'`).
- Offline nach dem ersten Laden. Export als .txt, Sicherung als JSON.
- Start lokal: `python3 -m http.server 8000`, dann `http://localhost:8000`.
- iPhone: über HTTPS ausliefern (statischer Ordner), in Safari öffnen, Teilen → Zum Home-Bildschirm.
- Tests: `npm test`
