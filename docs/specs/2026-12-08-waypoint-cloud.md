# WAYPOINT Cloud-Analyse von Links (Spezifikation)

Zweck: Link einfügen, der eigene Worker liest Titel und Beschreibung, eine KI auf Cloudflare (Workers AI) zieht daraus Spot-Namen, die App sucht die Orte und legt sie in die Prüfliste. Stufe 1; Video-Upload (Stufe 2) folgt separat. Grundlagen: `docs/specs/2026-12-07-waypoint-speech.md`.

## Entscheidungen von Sir (bindend)
- Regel geändert am 2026-12-08 (`CLAUDE.md`, zero_data_leak Regel 2): Server und KI-Dienste sind erlaubt unter den Bedingungen a bis f. Diese Funktion erfüllt sie so:
  - a: nur eigene Infrastruktur, der Worker `waypoint` und Cloudflare Workers AI. Kein Fremddienst.
  - b: gesendet wird nur der Link und der Stadtname der Reise. Keine Stopps, Dokumente, Standorte oder Schlüssel.
  - c: Rückfrage vor jeder Nutzung, abschaltbar, App ohne die Funktion voll nutzbar. Standard: aus.
  - d: nur HTTPS, der Worker protokolliert und speichert nichts, kein Schlüssel im Code (Bindung statt Schlüssel).
  - e: Datenfluss unten; Auftragsverarbeitung nach den Bedingungen von Cloudflare. EU-Region ist bei Workers AI nicht wählbar, das steht offen in der Rückfrage.
  - f: Fällt der Dienst aus oder blockiert TikTok, sagt die App das und läuft lokal weiter.

## Datenfluss
Gerät, dann `POST /api/spots` am eigenen Worker (Link, Stadtname), dann Abruf der Seite (Titel, Beschreibung), dann Workers AI (Text der Beschreibung, höchstens 3000 Zeichen), dann Namen zurück zum Gerät, dann Ortssuche wie bisher.

## Anforderungen
- **R1 Namen aus KI-Antwort:** `parseSpots(raw)` im Worker macht aus der Antwort der KI eine bereinigte Liste.
  - Findet das erste JSON-Feld, nimmt Texte oder Objekte mit `name`, schneidet auf 80 Zeichen, verwirft Links und leere Werte, ohne Dubletten, höchstens 20.
  - Unlesbare Antwort liefert eine leere Liste.
- **R2 Schnittstelle `POST /api/spots`:** Eingabe `{url, city}`.
  - Nur gleiche Herkunft (Header Origin muss zum Host passen), sonst 403. Körper höchstens 2 KB, Link muss sicher sein (`isSafeUrl`), Stadt höchstens 60 Zeichen.
  - Ohne KI-Bindung 503 mit klarer Meldung. Ohne Beschreibung `{spots: [], note}`. Ausfall der KI gibt 502.
  - Begrenzung je Worker-Instanz: 20 pro Minute und 300 pro Tag, danach 429.
  - Die Beschreibung ist fremder Text: Die Antwort der KI wird nur als Namensliste gelesen, nie ausgeführt.
- **R3 Deploy:** `workerForm` bindet die KI als `AI`.
- **R4 Client:** `Deps.spots(url)` liefert Namen. Die Inbox führt sie wie Kandidaten durch Ortssuche, Wächter und Prüfliste.
  - Aus: kein Aufruf, keine Rückfrage. An: Rückfrage vor jedem Aufruf. Abgelehnt: lokaler Weg wie bisher.
  - Fehler: Hinweis am Eintrag, lokaler Weg läuft weiter.
- **R5 Oberfläche:** Schalter "Cloud-KI für Links" im Eingabebereich, Standard aus, gespeichert auf dem Gerät. Rückfrage nennt Link, Server, Cloudflare Workers AI und dass das Video nicht gesendet wird.

## Abnahme
- R1: `[{"name":"Ippudo"},"Fushimi Inari","http://x.de",""]` liefert zwei Namen. Text ohne JSON liefert leer.
- R2: Fremde Herkunft 403. Ohne Bindung 503. Ohne Beschreibung leere Liste mit Hinweis. KI wirft, dann 502. 21. Aufruf in einer Minute 429.
- R3: Die Worker-Metadaten enthalten die Bindung `{type: 'ai', name: 'AI'}`.
- R4: Mit Attrappe: Namen landen in der Prüfliste. Aus: Attrappe wird nie gerufen. Fehler: Eintrag trägt Hinweis, lokale Kandidaten bleiben.
- R5: Mit Schalter an und Zusage erscheinen Namen in der Prüfliste; die Rückfrage enthält "Cloudflare".

## Grenzen
- TikTok sperrt Cloudflare-Adressen. Ohne Beschreibung bleibt die KI blind; die App sagt das und verweist auf Einfügen oder Datei.
- Die Begrenzung gilt je Instanz und ist keine harte Kostengrenze. Das Gratis-Kontingent von Workers AI ist die äußere Grenze.
- Ob die KI auf Ihrem Konto freigeschaltet ist, zeigt erst ein echter Aufruf nach dem Deploy.
- KI erfindet gelegentlich Namen. Ortssuche und Prüfliste fangen das ab, aber nicht alles.
