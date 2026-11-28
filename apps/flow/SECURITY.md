# Sicherheit und Datenschutz

Schutzgüter: Namen der Gewohnheiten und die Tage, an denen du sie aktiviert hast.

| Risiko | Maßnahme | Nachweis |
|---|---|---|
| Datenabfluss | CSP `connect-src 'none'`, kein CDN, keine Analyse | `static.test.mjs`, Browser-Test |
| Skript über Namen | Namen nur als Text, kein `innerHTML` | statische Prüfung, Browser-Test mit Angriffsname |
| Manipulierte Sicherung | Genau drei Gewohnheiten, Namen bis 24 Zeichen, nur ganze plausible Zeitstempel, höchstens 1500, Klang nur echtes `false` schaltet ab | `store.test.mjs`, Browser-Test |
| Manipulierter Speicher | Dieselbe Bereinigung beim Laden | `store.test.mjs` |
| Falsche Tage | Ortszeit des Geräts, ein Antippen je Kalendertag | `flow.test.mjs` |
| Unbeabsichtigtes Löschen | Rückfrage in zwei Schritten; danach bleibt nichts im Speicher | Browser-Test |

Grenzen: Die Sicherungsdatei ist nicht verschlüsselt. Gegen ein kompromittiertes Gerät schützt keine Webseite. Beim Laden sieht GitHub (Hoster) die Anfrage, danach läuft die App offline. Der Klang kann am iPhone vom Stummschalter unterdrückt werden. iOS vor 16.4 wird nicht unterstützt.
