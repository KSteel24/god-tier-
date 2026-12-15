# Nota Erinnerung Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Notizen tragen eine Erinnerung, die per Kurzbefehl an Apple Erinnerungen geht.

**Architektur:** Reine Logik in `core/remind.js` (Zeit, Fälligkeit, Kurzbefehl-Link), zwei neue Felder im Notizmodell, Oberfläche in `app.js`.

**Technik:** Vanilla ES-Module, `node:test`, Playwright (vorhanden). Keine neuen Abhängigkeiten.

**Spezifikation:** `docs/specs/2026-12-14-nota-erinnerung.md`

## Globale Vorgaben

- Alles lokal, keine fremden Anfragen, Nutzertext nur per `textContent` (R28).
- Der Link nutzt `encodeURIComponent` für jeden Wert (R25).
- Register-Look, Tippflächen mindestens 44 px (R23, R24).

## Prüffokus

- Ungültige Eingabe oder Sonderzeichen im Titel zerstören den Link nicht (Aufgabe 1).
- Import mit Text statt Zahl in remind wird bereinigt (Aufgabe 2).
- Über Mitternacht werden HEUTE und MORGEN nach dem Datum neu berechnet, nichts bleibt falsch beschriftet (Aufgabe 1).

---

### Aufgabe 1: Erinnerungs-Kern

**Deckt:** R23, R24, R25.

**Dateien:**
- Neu: `apps/nota/core/remind.js`
- Test: `apps/nota/tests/remind.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `toInput(ts: number) -> string`
- Liefert: `fromInput(text: string) -> number | null`
- Liefert: `presets(now: number) -> {label: string, ts: number}[]`
- Liefert: `isDue(note: Note, now: number) -> boolean`
- Liefert: `dueNotes(notes: Note[], now: number) -> Note[]`
- Liefert: `fmtRemind(ts: number, now: number) -> string`
- Liefert: `shortcutUrl(name: string, note: Note) -> string`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
test("fromInput und toInput laufen im Kreis", () => {
  const ts = new Date(2026, 11, 24, 9, 30).getTime();
  assert.equal(toInput(ts), "2026-12-24T09:30");
  assert.equal(fromInput("2026-12-24T09:30"), ts);
  assert.equal(fromInput("quatsch"), null);
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd apps/nota && node --test tests/remind.test.js`
Erwartet: FAIL, weil das Gerüst falsche Werte liefert

- [ ] **Schritt 3: `core/remind.js` implementieren**

Lokale Zeit ohne Zeitzonenfehler, Schnellwahl nur in der Zukunft, Link mit JSON aus titel, notiz, faellig, iso.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd apps/nota && node --test tests/remind.test.js`
Erwartet: PASS, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota/core/remind.js apps/nota/tests/remind.test.js
git commit -m "feat(nota): Erinnerungs-Kern mit Kurzbefehl-Link"
```

---

### Aufgabe 2: Notizmodell mit remind und sent

**Deckt:** R27.

**Dateien:**
- Ändern: `apps/nota/core/notes.js`, `apps/nota/core/library.js`
- Test: `apps/nota/tests/notes.test.js`, `apps/nota/tests/library.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `newNote(id: string, now: number) -> Note` mit `remind: null` und `sent: null`
- Liefert: `parseBackup(text: string) -> {ok: true, notes: Note[]} | {ok: false, error: string}` mit bereinigten Feldern

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
test("parseBackup: remind und sent nur als Zahl", () => {
  const r = parseBackup(JSON.stringify({ app: "nota", v: 1, notes: [{ id: "a", remind: "morgen", sent: 5, created: 1, updated: 1 }] }));
  assert.deepEqual([r.notes[0].remind, r.notes[0].sent], [null, 5]);
});
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `cd apps/nota && node --test tests/notes.test.js tests/library.test.js`
Erwartet: FAIL, weil die Felder fehlen

- [ ] **Schritt 3: Notizmodell implementieren**

`newNote` und `clean` um die beiden Felder erweitern, Zahlen über 0 bleiben, alles andere wird leer.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `cd apps/nota && node --test`
Erwartet: PASS, 0 Fehlschläge

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota/core apps/nota/tests
git commit -m "feat(nota): Notizmodell mit Erinnerung, Sicherung prüft sie"
```

---

### Aufgabe 3: Oberfläche für Erinnerung

**Deckt:** R23, R24, R25, R26, R28.

**Dateien:**
- Ändern: `apps/nota/app.js`, `apps/nota/style.css`, `apps/nota/sw.js`, `apps/nota/tests/worker.test.js`
- Test: `apps/nota/tests/e2e.mjs`

**Schnittstellen:**
- Nutzt: `shortcutUrl(name: string, note: Note) -> string` (bestehend)
- Nutzt: `dueNotes(notes: Note[], now: number) -> Note[]` (bestehend)
- Nutzt: `fmtRemind(ts: number, now: number) -> string` (bestehend)
- Liefert: Erinnerungs-Zeile im Editor, Chip auf Karten, FÄLLIG im Register, Einrichtung unter Mehr

- [ ] **Schritt 1: Scheiternden Browser-Test schreiben**

`tests/e2e.mjs` prüft: Schnellwahl setzt Erinnerung und zeigt Chip, vergangene Zeit zeigt FÄLLIG und Register-Zeile, Senden öffnet einen Link mit Namen und JSON (Navigation abgefangen), Einrichtung speichert den Namen, Sicherung enthält remind.

- [ ] **Schritt 2: E2E ausführen, es muss scheitern**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: FAIL bei der Erinnerungs-Prüfung, weil die Oberfläche fehlt

- [ ] **Schritt 3: Oberfläche implementieren**

Editor-Zeile mit Auswahl, Chip in `meta`, FÄLLIG-Zeile im Register samt Liste, Einrichtungs-Sheet unter Mehr, `sw.js` auf `nota-v6` und `core/remind.js` aufnehmen.

- [ ] **Schritt 4: E2E ausführen, es muss bestehen**

Ausführen: `cd apps/nota && node tests/e2e.mjs`
Erwartet: PASS, alle Prüfungen ok

- [ ] **Schritt 5: Commit**

```bash
git add apps/nota
git commit -m "feat(nota): Erinnerung im Editor, FÄLLIG im Register, Kurzbefehl-Einrichtung"
```
