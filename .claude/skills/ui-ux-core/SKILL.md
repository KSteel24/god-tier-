---
name: ui-ux-core
description: Kompakte Design-Regeln für Oberflächen, die nicht nach Vorlage aussehen: Hierarchie, Typografie, Farbe, Abstand, Zustände, Barrierefreiheit, Responsive. Mit god-motion zusammen aktivieren (Bewegung gehört dorthin). Nutzen beim Bauen oder Überarbeiten von Webseiten, Apps, Dashboards und Landingpages.
---

# UI/UX Core

Vor dem Bauen in einem Satz festlegen: Zweck, Zielgruppe, Ton (z. B. ruhig-technisch, verspielt, luxuriös). Danach konsequent durchhalten.

## Modus der Fläche
Den Modus aus der Fläche wählen, nicht aus dem Produkt: Eine Landingpage bleibt Überzeugen, auch bei einem Werkzeug.
- Überzeugen (Landingpage, Preise, Kampagne): Wirkung und Handlung, mutige eigene Handschrift.
- Bedienen (App, Dashboard, Einstellungen): Lesbarkeit, Konsistenz, plattformübliches Verhalten. Zurückhaltung, Marke steckt in Details.
- Lesen (Doku, Artikel, Hilfe): Struktur für Verständnis, dann Leseerlebnis.
- Erleben (Portfolio, Galerie): der Inhalt führt, die Oberfläche tritt zurück.
Vorgabe schlägt Geschmack: festgelegte Marke, Schrift und Farben nicht umdeuten. Verfeinern erhält Identität, Text und Verhalten. Neugestaltung ersetzt sie. Fakten und Texte nie ungefragt ändern oder erfinden.

## Entwurf in zwei Durchgängen
1. Plan: Gegenstand, Zielgruppe und Hauptaufgabe in je einem Satz (fehlt der Gegenstand im Auftrag, selbst vorschlagen und bestätigen lassen). Danach kompaktes Token-System: 4 bis 6 benannte Hex-Farben, Schriften mit Rolle, Layoutidee in Prosa plus ASCII-Skizze, Ausrichtung festlegen, Leitgedanke.
2. Gegenprobe vor dem Bauen: Käme bei einer ähnlichen Anfrage derselbe Plan heraus? Dann ist der Teil Gewohnheit. Neu entscheiden, Änderung und Grund nennen. Erst danach bauen.
Mut an einer Stelle: ein Element prägt sich ein, alles um es herum bleibt ruhig, Dekor ohne Funktion fliegt raus. Struktur trägt Information: Rahmen, Nummern, Trenner und Labels nur, wenn sie etwas über den Inhalt sagen (Nummern nur bei echter Reihenfolge). Der Einstieg zeigt das Charakteristischste des Gegenstands, nicht die Standardschablone.

## Art Direction (Neugestaltung, vor god-plan und Code)
Zwei radikal verschiedene Konzepte entwerfen, Sir wählt. Je Konzept:
1. Richtung aus der Domain, kein Standardstil (z. B. Swiss-Raster, Editorial, Neo-Brutalismus, Organic Luxury, Tactile, Retro-Futurismus, HUD). Innerhalb eines Projekts bleibt der Stil konsistent, ein neuer Stil gilt erst für ein neues Projekt oder eine Neugestaltung.
2. Tokens als Variablen in `globals.css`: `--bg`, `--surface`, `--text`, `--accent`, `--border`, mehrschichtige Tiefe, Kontrast mindestens 4,5:1.
3. Schriftpaar mit Kontrast (Display plus Text; Monospace nur für Zahlen, Labels, Metadaten). Schriften lokal als WOFF2 bündeln, nie CDN oder Google Fonts (Zero-Data-Leak).
4. Layout und eine Signature-Idee (asymmetrische Komposition, gezielter Weißraum, ein prägendes Element).
Tiefe statt flacher Blöcke: 1px-Ränder mit Transparenz, mehrstufige Schatten, dezente Textur (lokales SVG-Noise), nur wenn der Stil sie trägt. Verboten: Standard-KI-Optik (`bg-blue-600`, weiße Karten auf Grau, 3-Spalten-Icon-Raster) und Platzhalter. Bewegung liegt vollständig bei god-motion.

## Hierarchie
- Eine primäre Aktion pro Ansicht, visuell klar dominant.
- Drei Textebenen reichen: Titel, Text, Nebeninfo.
- Wichtiges größer, kontrastreicher oder früher, nie nur lauter.

## Typografie
- Maximal zwei Schriftfamilien. Eine Überschriften-, eine Textschrift.
- Textgröße mindestens 16 px, Zeilenhöhe 1,5 bis 1,6, Zeilenlänge 55 bis 75 Zeichen.
- Maßstab für Größen: 12, 14, 16, 20, 24, 32, 48.

## Farbe
- Eine Akzentfarbe, Neutraltöne in Abstufungen, Semantik getrennt (Erfolg, Warnung, Fehler).
- Kontrast Text zu Hintergrund mindestens 4,5:1, große Schrift 3:1.
- Farbe nie als einziger Informationsträger. Icon oder Text dazu.
- Farben als Variablen definieren, Dark Mode mitdenken.

## Abstand und Raster
- Basis 4 oder 8 px. Abstände nur aus dieser Skala.
- Verwandtes näher zusammen als Fremdes. Mehr Weißraum als erste Intuition.
- Klickziele mindestens 44 x 44 px.

## Zustände
Jedes Element: normal, hover, fokus, aktiv, deaktiviert. Jede Liste: Laden, leer, Fehler, voll. Jede Aktion: sichtbare Rückmeldung.

## Barrierefreiheit
- Alles per Tastatur erreichbar, Fokus sichtbar.
- Bilder mit Alternativtext, Formularfelder mit Label, Fehler am Feld und in Worten.
- `prefers-reduced-motion` beachten. Animationen 150 bis 300 ms, nur mit Funktion.

## Responsive
Mobil zuerst, kein horizontales Scrollen, Seitenrand mindestens 16 px, Navigation auf kleinen Schirmen vereinfachen.

## Vermeiden
Standard-Verlauf in Lila, Karten in Karten, Emoji als Icons, zentrierte Langtexte, Schatten überall, ungenutzte Animation, Platzhaltertext in Endfassung.
Gewohnheitsmuster, bei denen man nicht entschieden, sondern abgekürzt hat. Erkennen heißt das Element neu denken, nicht abschwächen:
- Gleich große Karten aus Icon, Überschrift und Text als Seitengerüst.
- Kennzahl-Schablone: große Zahl, kleines Label, Nebenwerte.
- Kleiner Vorspann (Eyebrow) über der Überschrift. Die Überschrift trägt sich selbst.
- Abschnittsnummern (01, 02, 03) ohne Informationsgehalt.
- Modal für eine Aufgabe, die weder Unterbrechung noch gebundenen Fokus braucht.
- Verlaufstext. Betonung kommt aus Gewicht oder Größe.
- Glas und Unschärfe als Dekor statt als gezielter Effekt.
- Farbiger Balken an einer Kante einer abgerundeten Box. Besser: voller Rahmen, Tönung oder führendes Icon.
- Harter Versatzschatten ohne Unschärfe außerhalb eines echten Brutalismus-Stils.
- Monospace als Kostüm für "technisch" statt für Code und Messwerte.
- Emoji oder Unicode-Zeichen als Icon-System. Icons gezeichnet, aus einer Bibliothek, in einheitlicher Strichstärke.
- Hell oder Dunkel nach Kategorie. Aus der Nutzungsszene wählen: wer, wo, bei welchem Licht.
- Ein einzelnes Wort der Überschrift kursiv, fett oder farbig hervorgehoben. Versalien-Labels mit Sperrung als Standard. Pfeil "→" an jedem Link und Button. Metazeilen mit Mittelpunkten ("A · B · C"). Beschriftungen nach dem Muster "WORT, Spiegelstrich, Fragment".
- Paletten, die sich überall wiederholen: warmes Creme mit Serifenüberschrift und Terrakotta-Akzent, fast Schwarz mit einem grellen Säuregrün oder Zinnober, Zeitungslayout mit Haarlinien ohne Rundung. Gültig nur, wenn der Auftrag es verlangt.
- Immer gleicher Eckenradius und gleicher grauer Schatten unter jeder Karte, Verlaufsflächen als Dekoration, getöntes Fast-Schwarz (#0B0B0B, #111) statt echter Wahl.
- Hover-Effekt auf jeder Karte und Einblenden mit Hochgleiten bei jedem Abschnitt. Bewegung, die nicht auf eine Handlung antwortet, nur als ein gezielter Moment.
Texte im Bedienelement: Knopf nennt die Aktion ("Änderungen speichern", nicht "Absenden"), dieselbe Aktion heißt im ganzen Ablauf gleich, Fehler entschuldigen sich nicht und nennen Problem und Ausweg, leere Flächen laden zur Handlung ein, Satzschreibung, kein Fachjargon des Systems.

## Politur in Schichten
Bestehende Oberfläche überarbeiten wie ein Redline-Durchgang: eine Schicht über den ganzen Schirm, dann die nächste, in dieser Reihenfolge: Abstand, Farbe, Icons, Text, Schrift, Layout, Details, Bilder, Bewegung. Inhalt und Reihenfolge der Abschnitte bleiben, nur Größen, Farben, Wörter und Bilder werden bewusst gewählt.
- Schablonentest zum Schluss: Passt der Bildschirm unverändert zu einem anderen Produkt, Richtung in Text, Bild und einem Detail schärfen.
- Reichtum an einer Stelle: Ein Inhaltsmoment trägt Farbe und Handwerk (gerendertes Objekt, gutes Diagramm, Bild aus der Welt des Produkts), das Gerüst bleibt ruhig. Ein Hero braucht echten Inhalt, nie Platzhalter oder leeres Band.
- Verschachtelte Radien addieren sich (innen = außen minus Abstand). Tabellenzeilen: Kopf, aktiver Wert, Auswahl und Tastaturfokus unterscheidbar. Zahlen in einem Format, tabellarisch.
- Bewegung: eine Kurve für alles, keine Endlosschleifen oder Wippen, keine animierten Layout-Eigenschaften (nur `transform` und `opacity`).
- Rechts-nach-links-Sprachen: `dir` und `lang` setzen, logische CSS-Eigenschaften, Layout spiegeln, Richtungs-Icons drehen, Fremdtext isolieren, eine Ziffernart, Arabisch ohne Buchstabenabstand.
- Regel mit Ausnahme: Verbote aus "Vermeiden" sind Standard, nicht Dogma. Wer eine bricht, nennt Grund und Beleg in einer Zeile im Ergebnis. Zugänglichkeit und Ehrlichkeit der Inhalte sind nie verhandelbar.

## Abnahme
Visual-Loop ist Pflicht vor jeder Erfolgsmeldung (Build allein reicht nicht): Dev-Server, Headless-Playwright, Screenshots auf 1440×900 und 390×844 sowie nach Hover, Modal und Scroll. Screenshots selbst lesen (Überlappung, Abschnitte, horizontales Overflow, Kontrast, Hierarchie, Schablonenwirkung), beheben, wiederholen. Screenshots vor dem Commit löschen. Mit Tastatur durchklicken, leere und fehlerhafte Zustände erzwingen.
- Am gerenderten Ergebnis prüfen, nicht an der Absicht. Alles in einem Durchgang: Kontrast, Abstände (berechnete Werte lesen), Zustände, echte Texte in jeder Breite.
- Flächen mitgestalten, die man nicht gezeichnet hat: Textauswahl, Cursor, Scrollleisten, Fokusring, tabellarische Ziffern in Daten.
- Texte in der Sprache des Produkts: Bedienelemente nennen die Aktion, Fehler nennen Problem und Ausweg.
- Bewegung als ein gestalteter Moment, nicht überall derselbe Einstieg. Auslaufende Kurve ab sichtbarem Zustand.
