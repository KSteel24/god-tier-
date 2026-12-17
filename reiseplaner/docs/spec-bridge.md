# Erkennungs-Brücke Spezifikation

Ergänzt `spec-local.md`. Eine optionale, sehr schmale Verbindung unter Sir's eigenem Cloudflare-Konto liest Links (TikTok, Instagram, YouTube) und erkennt Orte per KI aus Workers AI. Standard bleibt lokal; die App läuft ohne Brücke vollständig.

## Anforderungen
- R20 Optional: ohne eingetragene Brücke verhält sich die App wie bisher; mit Brücke wird sie nur gefragt, wenn die lokale Regel-Erkennung nichts fand. Adresse und Token liegen nur auf dem Gerät (eigener Schlüssel, nie in der Sicherung, nie im Repo).
- R21 Zugang: Bearer-Token (konstante Vergleichszeit), fehlt das Token in der Brücken-Konfiguration, antwortet sie 503 (fail-closed); CORS erlaubt genau einen Ursprung (`ALLOWED_ORIGIN`), Preflight beantwortet; keine Cookies; Antworten `Cache-Control: no-store`.
- R22 Eingabe: POST JSON höchstens 20 KB, `url` höchstens 2048 Zeichen und https, `text` höchstens 8000 Zeichen; erlaubte Hosts nur tiktok.com, vm.tiktok.com, vt.tiktok.com, www.tiktok.com, instagram.com, www.instagram.com, youtu.be, youtube.com, www.youtube.com, m.youtube.com; sonst 422.
- R23 Abruf: höchstens 3 Weiterleitungen, jede wird gegen die Hostliste geprüft; höchstens 1 MB gelesen, Zeitgrenze 8 s, nur text/html; kein Abruf anderer Hosts.
- R24 Erkennung: Seitentitel und Beschreibung (`pageMeta`) plus Nutzertext gehen als Daten, nicht als Anweisung, an das KI-Modell; die Antwort wird streng geprüft (höchstens 10 Orte, Name höchstens 120 Zeichen, Kategorie aus der festen Liste); Ergebnis `{ok, candidates}`; Brücke speichert und protokolliert keine Links.
- R25 Bereitstellung: `bridge/deploy.mjs` lädt die Brücke per Cloudflare-API hoch (Module ohne Bündler, Typen entfernt), setzt `ALLOWED_ORIGIN` und das Token als Secret, nutzt die vorhandene Anmeldung des Proxys und legt keinen Schlüssel in Dateien.
- R26 Anbindung: `askBridge` ruft die Brücke mit Zeitgrenze und prüft die Antwort erneut; `runImport` nutzt sie als zusätzliche Abhängigkeit nach der Regel-Erkennung; Fehler führen zur bisherigen Namensabfrage, nie zum Absturz.
- R27 Einstellungen: Abschnitt in "Reisen" mit Adresse, Token, "Testen"; Dokumentation mit Bedrohungsmodell im README.

## Nicht in diesem Plan
Auslieferung durch Sir: das Token erzeugt und nennt Claude einmalig, Sir kann es jederzeit in Cloudflare erneuern.
