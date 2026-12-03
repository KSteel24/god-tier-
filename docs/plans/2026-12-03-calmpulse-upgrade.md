# CalmPulse Upgrade Umsetzungsplan

> **Für ausführende Agenten:** Diesen Plan Aufgabe für Aufgabe umsetzen, jede vor der nächsten verifizieren. Schritte nutzen Checkboxen (`- [ ]`) zur Nachverfolgung.

**Ziel:** Deep-Links, Tageszeit-Einstieg, Schlaf-Dimmer, Tresor, Funken, berechneter Klang und Rauchglas-Leiste in CalmPulse.

**Architektur:** Reine Module unter `apps/calmpulse/src/lib/` tragen jede Regel und werden zuerst getestet. `app.js` verdrahtet sie mit Canvas, Web Audio und Oberfläche. `styles.css` und `index.html` liefern Glas und Bedienelemente.

**Technik:** Vanilla-JS, Web Audio, Canvas 2D, `node:test`, Playwright nur für die Browser-Abnahme.

**Spezifikation:** `docs/specs/2026-12-03-calmpulse-upgrade.md`

## Globale Vorgaben

- Kein Netz, keine Fremdressourcen, CSP ohne Inline-Code (R16).
- Tippflächen mindestens 44 px, Kontrast mindestens 4,5:1 (R16).
- Dimmer erst nach 180000 ms, höchstens 0,85 (R11).
- Klang fällt von 15 auf 20 Minuten auf 0 (R14).

## Prüffokus

- `?mode=unbekannt` öffnet den normalen Ablauf (Aufgabe 1)
- Gesperrte Notiz zeigt in Liste und Export-Ansicht keinen Text (Aufgabe 3)
- Zweiter Start des Klangs setzt den 20-Minuten-Zähler neu (Aufgabe 3)

---

### Aufgabe 1: Einstieg, Dimmer, Tresor, Funken

**Deckt ab:** R10, R11, R12, R13

**Dateien:**
- Neu: `apps/calmpulse/src/lib/modes.js`, `dimmer.js`, `vault.js`, `sparks.js`
- Test: `apps/calmpulse/tests/upgrade.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `parseMode(search) -> 'panic'|'checkin'|null`, `pickView(date, mode) -> 'abend'|'checkin'`, `dimLevel(idleMs) -> number`, `vaultUnlock(now) -> Date`, `isLocked(note, now) -> boolean`, `spawnSparks(rects, rng) -> Spark[]`, `stepSparks(list, dtMs) -> Spark[]`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
assert.equal(parseMode('?mode=panic'), 'panic');
assert.equal(dimLevel(480000), 0.85);
assert.ok(isLocked({ unlockAt: vaultUnlock(new Date('2026-12-03T22:00:00')).toISOString() }, new Date('2026-12-04T08:59:00')));
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test tests/upgrade.test.js`
Erwartet: FAIL an den Zusicherungen

- [ ] **Schritt 3: Die sieben Funktionen in den vier Modulen implementieren**

Jede Funktion ist rein und ohne DOM.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `npm test`
Erwartet: alle grün

- [ ] **Schritt 5: Änderungen committen**

```bash
git add apps/calmpulse/src/lib apps/calmpulse/tests
git commit -m "CalmPulse: Einstieg, Dimmer, Tresor und Funken-Logik"
```

### Aufgabe 2: Klang

**Deckt ab:** R14

**Dateien:**
- Neu: `apps/calmpulse/src/lib/noise.js`
- Test: `apps/calmpulse/tests/noise.test.js`

**Schnittstellen:**
- Nutzt: keine
- Liefert: `brownNoise(n, rng) -> Float32Array`, `rainNoise(n, rng, rate) -> Float32Array`, `soundGain(elapsedMs) -> number`

- [ ] **Schritt 1: Scheiternde Tests schreiben**

```js
assert.equal(soundGain(900000), 1);
assert.equal(soundGain(1200000), 0);
assert.ok(brownNoise(4000, rng).every((v) => v >= -1 && v <= 1));
```

- [ ] **Schritt 2: Tests ausführen, sie müssen scheitern**

Ausführen: `node --test tests/noise.test.js`
Erwartet: FAIL an den Zusicherungen

- [ ] **Schritt 3: Die drei Funktionen in `noise.js` implementieren**

Braunes Rauschen als leckender Integrator, Regen als hochgefiltertes Rauschen mit Tropfen.

- [ ] **Schritt 4: Tests ausführen, sie müssen bestehen**

Ausführen: `npm test`
Erwartet: alle grün

- [ ] **Schritt 5: Änderungen committen**

```bash
git add apps/calmpulse/src/lib apps/calmpulse/tests
git commit -m "CalmPulse: rechnerischer Klang"
```

### Aufgabe 3: Oberfläche

**Deckt ab:** R10, R11, R12, R13, R14, R15, R16

**Dateien:**
- Ändern: `apps/calmpulse/src/app.js`, `apps/calmpulse/src/index.html`, `apps/calmpulse/src/styles.css`, `apps/calmpulse/src/lib/store.js:68-74`, `apps/calmpulse/src/sw.template.js`
- Test: `apps/calmpulse/tests/e2e.mjs`

**Schnittstellen:**
- Nutzt: alle Module aus Aufgabe 1 und 2, `addNote`, `listNotes`
- Liefert: Deep-Link-Start, Dimmer-Overlay, Tresor-Liste, Funken-Canvas, Klang-Karte, Rauchglas-Leiste mit gleitender Pill

- [ ] **Schritt 1: Scheiternde Tests im Browser schreiben**

Prüfungen: `?mode=checkin` zeigt den Check-in, `?mode=panic` startet den Seufzer, gesperrte Notiz ohne Text, Leiste mit `rgba(18, 20, 26, 0.78)`.

- [ ] **Schritt 2: Prüfungen ausführen, sie müssen scheitern**

Ausführen: `node tests/e2e.mjs`
Erwartet: FAIL bei den neuen Prüfungen

- [ ] **Schritt 3: Die Oberfläche implementieren**

Funken-Canvas über allem, Klang per Tipp, Pill per CSS-Variable `--x`.

- [ ] **Schritt 4: Prüfungen ausführen, sie müssen bestehen**

Ausführen: `node tests/e2e.mjs`
Erwartet: PASS

- [ ] **Schritt 5: Änderungen committen**

```bash
git add apps/calmpulse docs/app
git commit -m "CalmPulse: Oberfläche für Upgrade"
```

