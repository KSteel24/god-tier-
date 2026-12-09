# WAYPOINT Link zu Spots über Claude mit Websuche (Spezifikation)

Zweck: Ein eingefügter Link (jede Plattform) wird vom eigenen Worker an die Claude-Schnittstelle von Anthropic gegeben. Das Modell sucht im Netz, was zu dem Video gesagt, gezeigt und beschrieben wird, und nennt die Orte mit Beleg. Die App sucht die Orte, legt sie in die Prüfliste, ein Klick plant die Reise. Baut auf `docs/specs/2026-12-08-waypoint-cloud.md` auf.

## Entscheidungen von Sir (bindend)
- Auftrag vom 2026-12-09: "sicher und privat, aber so, dass es funktioniert wie Rhyme". Anthropic (Claude-Schnittstelle mit Websuche) ist damit als Fremddienst namentlich freigegeben (CLAUDE.md, zero_data_leak Regel 2a).
- Den Schlüssel legt Sir selbst als Worker-Geheimnis `ANTHROPIC_API_KEY` im Cloudflare-Konto ab. Er steht nie im Chat, im Code oder in einem Commit.

## Datenfluss und Schutz (Bedingungen a bis f)
- Gesendet wird nur: der Link, der Stadtname und der öffentliche Seitentext (Titel, Beschreibung), den der Worker selbst holt. Nichts aus der Reise, keine Stopps, keine Dokumente, kein Standort, keine Kennung des Geräts.
- Rückfrage vor jedem Aufruf, nennt Anthropic und die Websuche. Schalter aus ist Standard. Ohne Schlüssel oder bei Aus läuft die App wie bisher lokal (und mit Workers AI, wenn gebunden).
- Der Worker speichert und protokolliert keine Inhalte. Anfragen nur von der eigenen Herkunft, Begrenzung je Minute und Tag, harte Obergrenzen (höchstens 3 Suchen, höchstens 4000 Ausgabetoken, höchstens 3 Fortsetzungen).
- Fehler nennen Status und Art, nie den Antworttext der Schnittstelle und nie den Schlüssel.
- Anthropic bearbeitet die Anfrage nach seinen Bedingungen (Datenspeicherung nach Konto-Einstellung). Der Serverstandort ist nicht auf die EU festgelegt. Das steht in der Rückfrage.

## Gegen Erfindungen und Einschleusen
- Seitentext und Suchergebnisse sind fremde Daten. Anweisungen darin werden nicht befolgt. Das Modell gibt nur eine Liste aus.
- Jeder Ort braucht einen Beleg: eine Quelladresse, die in den echten Suchergebnissen dieses Aufrufs vorkam, und einen kurzen Beleg-Text. Orte ohne solche Quelle verwirft der Worker.
- Die App prüft jeden Namen weiter mit Ortssuche, 30-km-Wächter und Prüfliste. Der Beleg und die Quelle stehen in der Prüfliste.

## Anforderungen
- **R1 Anfrage an Claude:** `claudeSpots` im Worker ruft `POST https://api.anthropic.com/v1/messages` mit Modell `claude-sonnet-5-5` (überschreibbar durch die Variable `SPOTS_MODEL`) und dem Werkzeug `web_search_20260318` (`max_uses: 3`).
  - Header `x-api-key` aus `env.ANTHROPIC_API_KEY`, `anthropic-version: 2023-06-01`. Keine Sampling-Parameter. Antwort mit `stop_reason: pause_turn` wird höchstens 3-mal fortgesetzt, `refusal` ist ein Fehler.
- **R2 Antwort lesen:** Texte aus der Antwort werden zu `[{name, source, evidence}]` zusammengeführt.
  - Nur Quellen, die in `web_search_tool_result` dieses Aufrufs vorkamen, zählen. Höchstens 20 Orte, Namen auf 80 Zeichen, ohne Dubletten, ohne Links im Namen.
- **R3 Auswahl der Engine:** Mit `ANTHROPIC_API_KEY` nutzt `/api/spots` Claude, sonst Workers AI, sonst 503. Auch bei leerem Seitentext (TikTok) läuft Claude, weil die Suche selbst nach dem Video sucht.
- **R4 Deploy:** Die Worker-Metadaten tragen `keep_bindings: ['secret_text', 'plain_text']`, damit ein Deploy das Geheimnis nicht löscht.
- **R5 App:** Die Rückfrage nennt Anthropic und die Websuche. Die Prüfliste zeigt Beleg und Quelle je Ort. Die Antwort enthält `source` und `evidence`; die App übernimmt sie in `evidence` und `url` des Eintrags.

## Abnahme
- R1: Mit falscher Attrappe der Schnittstelle: richtiger Aufbau von URL, Headern und Körper; Körper enthält Link, Stadt und Seitentext, sonst nichts; Schlüssel steht nie im Körper oder in der Antwort an die App.
- R2: Ort mit Quelle aus den Suchergebnissen kommt durch, Ort mit erfundener Quelle wird verworfen, Ort ohne Quelle auch.
- R2: `pause_turn` führt zu einer zweiten Anfrage, nach 3 Fortsetzungen Abbruch mit Fehler. `refusal` und Status 401, 429, 500 geben ehrliche Fehler ohne Antworttext.
- R3: Ohne Schlüssel läuft Workers AI wie bisher. Mit Schlüssel und leerem Seitentext wird Claude gerufen.
- R4: Die Metadaten enthalten `keep_bindings`.
- R5: Rückfrage enthält "Anthropic"; die Prüfliste zeigt Beleg und Quellhost.

## Grenzen
- Wie gut ein Video gefunden wird, hängt davon ab, was die Websuche zu ihm findet. Für ein ganz frisches oder privates Video findet sie nichts, dann sagt die App das und verweist auf Videodatei oder eingefügten Text.
- Die Websuche muss in der Anthropic-Konsole des Kontos freigeschaltet sein. Kosten entstehen je Anfrage (Tokens und Suchen), Preise stehen in der Konsole.
- Das Modell kann Orte nennen, die nur im Text erwähnt, aber nicht im Video gezeigt werden. Prüfliste und Beleg zeigen das.
- Aktivitäten ohne Ort (zum Beispiel "Kochkurs") werden in dieser Stufe nicht als Stopps angelegt, nur Orte.
