# Nota Ablage Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Jede Notiz liegt in genau einem Fach, und Listen sind nach Zeit gegliedert.

**Architektur:** Neue reine Logik in `core/ablage.js` (Fach-Auflösung, Gruppierung, Zeitabschnitte), das Notizmodell bekommt das Feld `fach`, die Oberfläche zeigt Fach-Auswahl im Editor und gegliederte Listen.

**Technik:** Vanilla ES-Module, `node:test`, Playwright (vorhanden). Keine neuen Abhängigkeiten.

**Spezifikation:** `docs/specs/2026-12-14-nota-ablage.md`

## Globale Vorgaben

- Fachname klein, höchstens 24 Zeichen, nur Buchstaben, Ziffern, `_`, `-` (R13).
- Rangfolge manuell, erster `#tag`, Stichwörter, OHNE FACH (R13).
- Abschnitte FIX, HEUTE, DIESE WOCHE, DIESEN MONAT, ÄLTER (R15).
- Register-Look, Tippflächen mindestens 44 px, keine fremden Anfragen (R14, R16).

## Prüffokus

- Nur der erste `#tag` zählt, Stichwort `app` trifft `apple` nicht (Aufgabe 1).
- Zeitstempel 0 oder `NaN` landet in ÄLTER (Aufgabe 1).
- Fach `__proto__` im Import wird bereinigt (Aufgabe 2), Wahl bleibt nach Neuladen (Aufgabe 3).

---

### Aufgabe 1: Ablage-Kern

**Deckt:** R13, R15, R17.

**Dateien:**
- Neu: `apps/nota/core/ablage.js`
- Test: `apps/nota/tests/ablage.test.js`

**Schnittstellen:**
- Nutzt: `noteTags(note: Note) -> string[]` (bestehend)
- Liefert: `normFach(input: string) -> string`
- Liefert: `autoFach(note: Note) -> string`
- Liefert: `fachOf(note: Note) -> string`
- Liefert: `groupByFach(notes: Note[], now: number) -> {fach: string, count: number, today: number}[]`
- Liefert: `inFach(notes: Note[], fach: string) -> Note[]`
- Liefert: `fachNames(notes: Note[]) -> string[]`
- Liefert: `dateSections(notes: Note[], now: number) -> {key: string, label: string, notes: Note[]}[]`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
test("fachOf: manuell vor Tag vor Stichwort vor leer", () => {
  assert.equal(fachOf({ title: "", body: "#reise Brot", fach: "kochen" }), "kochen");
  assert.equal(fachOf({ title: "", body: "#reise #kochen", fach: "" }), "reise");
  assert.equal(fachOf({ title: "Rezept Linsen", body: "", fach: "" }), "kochen");
  assert.equal(fachOf({ title: "xyz", body: "", fach: "" }), "");
});
test("dateSections: Reihenfolge, FIX allein, leere entfallen, ungültig ältere", () => {
  const now = new Date(2026, 11, 14, 12).getTime();
  const mk = (id, updated, pinned = false) => ({ id, updated, pinned });
  const s = dateSections([mk("p", now, true), mk("h", now), mk("w", now - 3 * 864e5), mk("z", 0)], now);
  assert.deepEqual(s.map((x) => x.key), ["fix", "heute", "woche", "aelter"]);
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd apps/nota && node --test tests/ablage.test.js`
Erwartet: FAIL, weil `core/ablage.js` leere Gerüstfunktionen hat

- [ ] **Schritt 3: `core/ablage.js` mit den oben gelisteten Funktionen implementieren**

Stichwortliste je Fach (kochen, reisen, code, kaufen, sport, geld, arbeit, ideen, lernen); Treffer, wenn ein Wort dem Stichwort gleicht oder bei Stichwörtern ab 5 Zeichen mit ihm beginnt; Titeltreffer zählen doppelt; Gleichstand entscheidet die Reihenfolge der Liste. Wochengrenze 6 Kalendertage vor heute, Monatsgrenze 29.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd apps/nota && node --test tests/ablage.test.js`
Erwartet: PASS, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota/core/ablage.js apps/nota/tests/ablage.test.js
git commit -m "feat(nota): Ablage-Kern mit einem Fach je Notiz und Zeitabschnitten"
```

---

### Aufgabe 2: Notizmodell mit Feld fach

**Deckt:** R13, R14, R17.

**Dateien:**
- Ändern: `apps/nota/core/notes.js:10-60`
- Ändern: `apps/nota/core/library.js:20-35`
- Test: `apps/nota/tests/notes.test.js`
- Test: `apps/nota/tests/library.test.js`

**Schnittstellen:**
- Nutzt: `normFach(input: string) -> string` (bestehend)
- Liefert: `newNote(id: string, now: number) -> Note` mit zusätzlichem Feld `fach: ""`
- Liefert: `parseBackup(text: string) -> {ok: true, notes: Note[]} | {ok: false, error: string}` mit bereinigtem Feld `fach`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
test("newNote enthält fach leer", () => {
  assert.deepEqual(newNote("a", 5), { id: "a", title: "", body: "", pinned: false, fach: "", created: 5, updated: 5, deleted: null });
});
test("parseBackup bereinigt fach", () => {
  const r = parseBackup(JSON.stringify({ app: "nota", v: 1, notes: [{ id: "a", title: "", body: "", fach: "  Köche N! ", created: 1, updated: 1 }] }));
  assert.equal(r.notes[0].fach, "köche-n");
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd apps/nota && node --test tests/notes.test.js tests/library.test.js`
Erwartet: FAIL, `fach` fehlt im Modell

- [ ] **Schritt 3: Notizmodell implementieren**

`fach` in `newNote` und `clean` ergänzen, veraltete Tag-Gruppierung samt Tests entfällt.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd apps/nota && node --test`
Erwartet: PASS, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota/core apps/nota/tests
git commit -m "feat(nota): Notizmodell mit Feld fach, Sicherung bereinigt es"
```

---

### Aufgabe 3: Oberfläche mit Fach-Auswahl und Abschnitten

**Deckt:** R14, R15, R16.

**Dateien:**
- Ändern: `apps/nota/app.js`, `apps/nota/style.css`, `apps/nota/sw.js`, `apps/nota/tests/worker.test.js`
- Test: `apps/nota/tests/e2e.mjs`

**Schnittstellen:**
- Nutzt: `fachOf(note: Note) -> string` (bestehend)
- Nutzt: `groupByFach(notes: Note[], now: number) -> {fach: string, count: number, today: number}[]` (bestehend)
- Nutzt: `inFach(notes: Note[], fach: string) -> Note[]` (bestehend)
- Nutzt: `fachNames(notes: Note[]) -> string[]` (bestehend)
- Nutzt: `dateSections(notes: Note[], now: number) -> {key: string, label: string, notes: Note[]}[]` (bestehend)
- Nutzt: `normFach(input: string) -> string` (bestehend)
- Liefert: Editor-Zeile "FACH: NAME" mit Auswahl, gegliederte Listen, Fach-Chip auf Karten

- [ ] **Schritt 1: Scheiternden Browser-Test schreiben**

`tests/e2e.mjs` prüft: Notiz mit `#kochen #wochenende` erzeugt genau ein Fach KOCHEN, Summe der Fachzahlen gleich Notizzahl, Editor zeigt "FACH: KOCHEN", Wechsel auf neues Fach "Reise" verschiebt die Notiz ins Register unter REISE und bleibt nach Neuladen, AUTO setzt zurück, ALLE zeigt Kopfzeile HEUTE mit Anzahl, Fach-Chip auf der Karte, Cache-Name in `sw.js` ist `nota-v2`.

- [ ] **Schritt 2: E2E ausführen, es muss scheitern**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: FAIL bei der Fach-Prüfung, weil die Oberfläche noch Tags zählt

- [ ] **Schritt 3: Oberfläche implementieren**

Register und Streifen aus `groupByFach`, Fach-Ansicht und ALLE (NEU) über `dateSections` mit Kopfzeile in Mono, Fach-Zeile und Auswahl im Editor als aufklappbares Feld mit 44-px-Knöpfen, Chip in `meta`, `CACHE` auf `nota-v2` und `core/ablage.js` in die Dateiliste.

- [ ] **Schritt 4: E2E ausführen, es muss bestehen**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: PASS, alle Prüfungen ok

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota
git commit -m "feat(nota): Fach im Editor wählbar, Listen nach Zeit gegliedert"
```
