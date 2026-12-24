# Lichtzeile
Notiz-PWA im Schreibmaschinen-Stil: Lichtkegel an der Schreibzeile, Tinten-Animation, gefederte Schreibmarke.

- Lokal: IndexedDB, kein Server, kein Konto, keine Fremdressourcen (CSP `default-src 'self'`).
- Offline nach dem ersten Laden. Export als .txt, Sicherung als JSON.
- Start lokal: `python3 -m http.server 8000`, dann `http://localhost:8000`.
- iPhone: über HTTPS ausliefern (statischer Ordner), in Safari öffnen, Teilen → Zum Home-Bildschirm.
- Tests: `npm test`
