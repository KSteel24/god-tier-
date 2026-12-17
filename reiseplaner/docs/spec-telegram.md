# Telegram-Brücke Spezifikation

Ersetzt den Weg über die App-Anbindung aus `spec-bridge.md`. Ein Telegram-Bot unter Sir's eigenem Cloudflare-Konto nimmt geteilte Links entgegen, liest bei TikTok-Videos die öffentliche Beschreibung, zerlegt sie in Orte und antwortet mit einem kopierfertigen Importtext für die App. Die App bleibt unverändert und läuft ohne den Bot vollständig. Instagram und YouTube werden nicht abgerufen (Sperre der Plattformen wird nicht umgangen); dafür fügt Sir die Beschreibung als Text ein.

## Anforderungen
- R30 Zugang: Der Webhook verlangt den Header `X-Telegram-Bot-Api-Secret-Token` (konstante Vergleichszeit); fehlt Geheimnis oder Bot-Token in der Konfiguration, antwortet er 503. Antworten gehen nur an `ALLOWED_CHAT_ID`; ist sie nicht gesetzt, beantwortet der Bot nur `/id` mit der Chat-ID; Fremde bekommen keine Antwort (HTTP 200 ohne Inhalt).
- R31 Eingabe: Update-JSON höchstens 100 KB, Nachrichtentext höchstens 8000 Zeichen, nur Textnachrichten; als Link zählt die erste https-URL im Text.
- R32 Abruf: nur Hosts tiktok.com, www.tiktok.com, vm.tiktok.com, vt.tiktok.com; höchstens 3 Weiterleitungen, jeder Hop wird gegen die Hostliste geprüft; höchstens 2 MB gelesen, Zeitgrenze 8 s, nur text/html; kein Abruf anderer Hosts, keine Zugangsdaten in der URL.
- R33 Erkennung: Beschreibung und Ortstag aus dem Seiten-JSON (`webapp.video-detail`), Liste aus Aufzählungspunkten mit Emoji oder Nummer und Trennstrich; Namen bereinigt (Klammern, "at X" nimmt X), Sätze, Fragen und Namen über 8 Wörter verworfen; Stadt aus Ortstag, sonst Hashtags; dieselbe Zerlegung gilt für eingefügten Text (Instagram-Beschreibung); ohne Treffer ehrliche Meldung statt Raten.
- R34 Antwort: HTML-escapte `<pre>`-Blöcke mit Zeilen `📍Name, Stadt` und Quell-Link, je Block höchstens 10 Orte (App-Grenze), jede Nachricht höchstens 4096 Zeichen; Kopieren per Tipp, Einfügen im Importfeld der App.
- R35 Datenschutz: Bot speichert nichts und protokolliert keine Links, Texte oder Chat-IDs; Fehlerantworten nennen keine URLs.
- R36 Bereitstellung: `bridge/deploy.mjs` lädt Module per Cloudflare-API hoch (Typen entfernt, ohne Bündler), setzt Webhook-Geheimnis und Chat-ID als Bindings, behält vorhandene Secrets (`keep_bindings`), aktiviert die Subdomain; den Bot-Token trägt Sir selbst im Dashboard ein.
