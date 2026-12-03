# CalmPulse: drei Designkonzepte (Design-Gate, CLAUDE.md Richtlinie 9)

Format iPhone 390x844, drei Ansichten je Konzept (Abend, Check-in, Muster), gerendert mit Playwright bei Faktor 2.
Übersicht: `overview.png`. Einzelbilder: `shots/`. Lauffähige Vorschauen: `concept-a-ember.html`, `concept-b-lunar.html`, `concept-c-deep.html` (Reiterwechsel über die untere Leiste, Atem-Animation läuft als 19-s-Schleife). Neu rendern: `node design/render.mjs`.

**Gewählt: C am 2026-12-03, umgesetzt mit Zusatzideen (siehe unten). Endbilder der echten App: `final/overview.png` und `final/`.**

Nutzungsszene für alle drei: abends im abgedunkelten Zimmer, iPhone in der Hand, Augen müde. Modus der Fläche: Bedienen, mit einem einzigen Reichtums-Moment je Konzept.

## A. Circadian Ember
- Leitgedanke: ein Kaminfeuer, das herunterbrennt. Wärmstes Licht, die ruhigste Seite.
- Farben: `#000000` Grund, `#ECDFCA` Text, `#A8977F` Nebentext, `#F08A3A` Glut, Haarlinien aus Text bei 16 % Deckkraft.
- Schriften: Serif (New York auf iOS) für Überschriften, Zahlen und Fließtext der Ruhe-Momente, SF für Bedienelemente.
- Layout: linksbündige Redaktionsüberschrift, darunter der Atem-Ring. Listen mit Haarlinien statt Karten, Aktionen als unterstrichene Textlinks, nur "Atmung starten" ist ein gefüllter Knopf.
- Reichtum: der Atem-Ring wie eine Uhrenlünette mit 60 Strichen, einem Glutpunkt, der in 19 s einmal umläuft, und einem Schein, der mit dem Atem wächst.
- Mikro-Interaktion: Auswahlperlen glühen beim Antippen auf, Umschalter sind Glutpunkte.
- Muster: ein Satz mit drei Zahlen, darunter eine Haarlinienkurve. Keine Kennzahl-Kacheln.

## B. Lunar Tactile
- Leitgedanke: ein Nachtgerät, das man bedient. Präzise, physisch, keine Überraschung.
- Farben: `#000000` Rahmen, `#1B1D20` Schiefer, `#25282C` erhöhte Flächen, `#E7E2D7` Text, `#E8702A` einziger Akzent als Anzeigelicht.
- Schriften: eine Familie (SF) mit tabellarischen Ziffern, Monospace nur für Messwerte (Sekunden, Mittelwerte).
- Layout: Bedienmodule mit 8-px-Radius und Haarlinienrand. Wechselschalter für Faktoren, Regler mit 5 Rastungen für Schlaf und Stress.
- Reichtum: Atmen als Schieberegler. Der Knauf mit feiner Rändelung wandert beim Einatmen nach rechts, hält und gleitet beim Ausatmen zurück.
- Mikro-Interaktion: sichtbare Rastungen am Regler, Anzeigelicht an den Schaltern. Haptik gibt es im Web auf dem iPhone nicht (siehe Grenzen).
- Muster: Pegelanzeige mit 5 Segmenten je Nacht, sofort ablesbar.

## C. Bioluminescent Deep
- Leitgedanke: ein Lebewesen in der Tiefsee, das mit dir atmet. Der Orb ist der Atem.
- Farben: `#000000` Grund, `#3FDCA8` Licht, `#138D6A` Tiefe, `#E2EBDC` Text, `#93AA9B` Nebentext.
- Schriften: eine runde Familie (SF Rounded), leichte Gewichte für große Texte.
- Layout: der Orb in der Mitte, alles andere dunkel und leise. Das Brain-Dump-Blatt ist die einzige Glasfläche (Ausnahme von "Glas nur gezielt": der Schein des Orbs scheint durch, deshalb hat das Glas hier eine Aufgabe).
- Reichtum: Orb mit Glanzlicht, Innenschatten, atmendem Schein, einer auslaufenden Welle beim Einatmen und fünf Lichtpunkten.
- Mikro-Interaktion: Auswahlperlen an einem Faden, die gewählte wird größer und leuchtet.
- Muster: eine leuchtende Kurve für Schlaf, gestrichelt der Stress.

## Ehrliche Einordnung
| Kriterium | A Ember | B Lunar | C Deep |
|---|---|---|---|
| Blaulichtarm | am besten (nur Bernstein, kleinster Lichtanteil) | gut, aber helle Schieferflächen strahlen mehr als Schwarz | schwächer, Grün-Türkis mit großem hellen Orb |
| OLED und Akku | sehr gut | mittel (viel Fläche über Schwarz) | mittel (Orb und Schein) |
| Aufwand im bestehenden Code | gering, Farben, Schrift, Ring ersetzen | mittel, Regler und Schalter neu | hoch, Orb mit Schein und Welle, Feintuning auf dem Gerät |
| Risiko | Serif braucht Prüfung bei großer Schrift | eigene Regler brauchen volle Tastatur- und VoiceOver-Prüfung | Weichzeichner und Schein kosten Leistung auf älteren iPhones |
| Wirkung beim Einschlafen | ruhig, warm | sachlich, klar | atmosphärisch, am meisten Bildreiz |

Empfehlung: **A**. Sie ist am wärmsten und dunkelsten, braucht kaum neue Bedienlogik und passt zu "weniger Stress, besser schlafen". Aus B lohnt sich der Pegelanzeige-Gedanke für die Muster-Ansicht.

## Grenzen dieser Vorschau
- Gerendert in Linux-Chromium: dort fehlen SF, New York und SF Rounded, die Bilder zeigen Ersatzschriften (Inter, Charter). Auf dem iPhone sehen Schrift und Kreise etwas anders aus. Maße, Abstände und Kontraste gelten.
- Automatisch geprüft in allen 9 Ansichten: Tippflächen mindestens 44 px, Textkontrast mindestens 4,5:1 (nur gegen Vollflächen messbar, Verlaufsflächen sind von Hand geprüft), kein Überlauf in die Tab-Leiste, keine Konsolenfehler.
- Nicht geprüft: Aussehen auf echter Hardware, Dynamic Type bei größter Stufe, VoiceOver, Safari-Verhalten von `backdrop-filter`.
- Haptik: Safari bietet keine Vibration. Die "Rastung" in B wäre auf dem iPhone nur visuell.

## Umgesetzt in der App (Konzept C, kreativ erweitert)
- Orb mit Phasenverhalten: Einatmen zieht die Lichtpunkte ein und sendet eine Welle (Seufzer: zweite, kürzere Welle beim Nachatmen), Halten lässt die Oberfläche schimmern, Ausatmen verteilt das Licht wieder.
- Gute Nacht (Mond oben rechts): Anzeige verlischt in 2,4 s bis auf einen Lichtpunkt, Antippen oder Escape holt die App zurück.
- Brain-Dump: "Verbrennen" löst die Worte in Licht auf (nichts wird gespeichert), "Aufbewahren" lässt sie in die Tiefe sinken (lokal gespeichert).
- Muster: echte Leuchtspur aus den Check-ins, Schlaf als leuchtende Kurve, Stress gestrichelt, Beschriftung für Screenreader.
- Lichtstimmung: zwischen 22 und 5 Uhr sinkt die Lichtstärke auf 60 Prozent.
- Reduzierte Bewegung: Orb, Wellen, Worteffekte und Überblendung entfallen, Phase und Sekunden stehen als Text.
