# Gute Tests schreiben

**Laden, wenn:** Tests geschrieben oder geändert werden, Mocks hinzukommen oder Aufräum- und Hilfsmethoden für Tests entstehen.

## Überblick
Ein Test existiert, um einen bestimmten Bruch zu fangen. Zwei Prinzipien gelten für alles hier:
```
1. Jeder Test benennt den Bruch, den er fängt
2. Jeder Test prüft die echte Sache
```
Striktes TDD liefert beides von selbst: Ein Test, der zuerst gegen echten Code geschrieben und scheiternd beobachtet wurde, hat bereits bewiesen, dass er scheitern kann, und verdient einen Mock erst, wenn die echte Abhängigkeit sich als langsam oder extern erweist.

## Prinzip 1: Den Bruch benennen
Vor dem Testkörper beantworten: **Welche Produktionsänderung soll diesen Test scheitern lassen, und ist diese Änderung ein Fehler oder eine Entscheidung?** Ein Test verdient seinen Platz, wenn er einen falschen Zweig, eine fehlende Nebenwirkung, ein falsches Argument, einen Grenzfall oder einen gebrochenen Vertrag fängt.

**Erwartungen unabhängig ableiten.** Literale und von Hand geprüfte Fixtures verwenden. Tabellengetriebene Tests mit literalen `want`-Werten sind die bevorzugte Form. Eine Erwartung, die der zu testende Code oder seine Hilfen berechnen, besteht unabhängig davon, was der Code tut:
```typescript
// ❌ Spiegel-Assertion: derselbe Builder berechnet beide Seiten, immer wahr
const expected = buildSearchQuery({ tag: 'urgent' });
expect(buildSearchQuery({ tag: 'urgent' })).toBe(expected);

// ✅ Von Hand abgeleitetes Literal
expect(buildSearchQuery({ tag: 'urgent' })).toBe('tag:"urgent"');
```

**Keine Änderungsdetektoren.** Wenn nur bewusste Entscheidungen einen Test scheitern lassen (Wert einer Konstante, genauer Meldungstext, private Struktur), schlägt er bei Neugestaltung an und schläft bei Fehlern. Das Verhalten testen, das von der Entscheidung abhängt: nicht `expect(MAX_RETRIES).toBe(5)`, sondern "ein scheiternder Aufruf wird 5-mal wiederholt und der 6. Versuch findet nie statt".

**Verhalten, nicht Text.** Zu prüfen, ob ein Skript, Skill oder eine Konfiguration eine bestimmte Zeile enthält, beweist nur, dass die Quelle die Quelle ist. Skripte gegen kontrollierte Eingaben ausführen und Ausgaben, Nebenwirkungen oder Exit-Codes prüfen. Dokumente, die Agenten anweisen, werden durch das Verhalten des nutzenden Agenten getestet; Prosa für Menschen verdient gar keinen Test.

**Dein Code, nicht das Framework.** Den Vertrag testen, den dein Code an seinen Grenzen macht: die Route, die du registrierst, die Abfrage, die du ausgibst, die Nutzlast, die du erzeugst. Upstream-Mechanik ist deren Wartern zum Testen überlassen (der Klassiker: prüfen, dass dein Router einen registrierten Handler aufruft, das ist der Test des Frameworks, nicht deiner). Hat dich Upstream-Verhalten wirklich überrascht, einen schmalen Charakterisierungstest schreiben, der die Annahme benennt. Dieselbe Grenze gilt im eigenen Code: Konstruktoren, Getter, Konstanten und triviale Weiterleitung verdienen Tests nur, wenn sie validieren, normalisieren, Standardwerte setzen, ableiten, durchsetzen oder Nebenwirkungen auslösen, sonst das erste für Verbraucher sichtbare Ergebnis prüfen, das von ihnen abhängt.

### Torfunktion
```
VOR dem Schreiben des Testkörpers:
  Die Produktionsänderung benennen, die diesen Test scheitern ließe.

  Keine benennbar              → um beobachtbares Verhalten neu entwerfen
  "Der Quelltext änderte sich" → das Artefakt ausführen, Wirkungen prüfen
  Nur bewusste Entscheidungen  → Änderungsdetektor; das Verhalten testen,
                                 das von der Entscheidung abhängt

  Bestätigen, dass der erwartete Wert ohne den getesteten Code abgeleitet ist.
  WENN er die Logik oder Hilfen des Codes wiederverwendet:
    Durch Literal oder von Hand geprüfte Fixture ersetzen
```

## Prinzip 2: Die echte Sache prüfen
**Der Mock verdient keine Assertions.** Eine Mock-Assertion besteht, wenn der Mock da ist, und scheitert, wenn er fehlt, sie sagt nichts über die Komponente. Das Verhalten der echten Komponente prüfen. Prüft man den Mock selbst, ihn entfernen oder die Assertion löschen.
```typescript
// ✅ Echtes Verhalten
expect(screen.getByRole('navigation')).toBeInTheDocument();

// ❌ Existenz des Mocks
expect(screen.getByTestId('sidebar-mock')).toBeInTheDocument();
```
**Korrektur von Sir:** "Testen wir gerade das Verhalten eines Mocks?"

**Auf der richtigen Ebene mocken.** Jede Nebenwirkung der echten Methode kennen, bevor man sie ersetzt. Den langsamen oder externen Vorgang mocken, alles Übrige, wovon der Test abhängt, echt lassen. Im Zweifel den Test zuerst gegen die echte Implementierung laufen lassen und beobachten, was tatsächlich geschehen muss.
```typescript
// ❌ Der Mock verschluckt das Schreiben der Konfiguration, das die Duplikaterkennung liest
vi.mock('ToolCatalog', () => ({
  discoverAndCacheTools: vi.fn().mockResolvedValue(undefined)
}));

// ✅ Nur den langsamen Serverstart mocken, das Schreiben der Konfiguration bleibt echt
vi.mock('MCPServerManager');
```

**Doubles spezifisch machen.** Gehören Argumente, Aufrufzahl oder Reihenfolge zum Vertrag, sie prüfen: ein Fake, der alles akzeptiert, verifiziert nichts. Jedem Zweig (Erfolg, Fehler, fehlerhaft) eine eigene Fixture oder einen eigenen Spy geben, damit der falsche Zweig die Erwartung nicht erfüllen kann.

**Echte Daten vollständig spiegeln.** Die vollständige Struktur so mocken, wie sie in der Wirklichkeit existiert, alle dokumentierten Felder, nicht nur die vom Test gelesenen. Teilweise Mocks scheitern still, wenn nachgelagerter Code ein ausgelassenes Feld liest: der Test besteht, während die Integration bricht.

**Produktionsklassen tragen nur Produktionsmethoden.** Aufräumcode, den nur Tests brauchen, gehört in Test-Hilfen, nie als `destroy()` in die Produktionsklasse. Fragen: Wird diese Methode nur von Tests aufgerufen? Besitzt diese Klasse den Lebenszyklus dieser Ressource? Falsche Antworten: Test-Hilfe.

**Echte Komponenten komplexen Mocks vorziehen.** Wächst der Mock-Aufbau über die Testlogik hinaus, fehlen Mocks Methoden, die echte Komponenten haben, oder brechen Tests, wenn der Mock sich ändert, auf einen Integrationstest mit echten Komponenten wechseln. **Frage von Sir:** "Brauchen wir hier überhaupt einen Mock?"

### Torfunktion
```
VOR dem Hinzufügen eines Mocks oder einer Test-Hilfe:
  Nebenwirkungen der echten Methode auflisten; die, von denen der Test
  abhängt, echt lassen, die langsame/externe Ebene darunter mocken.

  Mock-Antworten spiegeln die vollständige echte Struktur.

  Eine Methode, die nur Tests aufrufen, gehört in Test-Hilfen, nicht in Produktion.

  Kurz davor, auf den Mock selbst zu prüfen?
    Mock entfernen oder Assertion löschen.
```

## Tests liefern mit der Implementierung
Der TDD-Zyklus (scheiternder Test, minimale Implementierung, Refactor) ist, was "fertig" bedeutet. Die Tests liefern, die das Verhalten braucht, und nur diese: triviale Codeteile und Prosa für Menschen verdienen keine, und ein Test, nur um den Prozess zu erfüllen, kostet für immer Wartung.

## Die Mutationsprüfung
Vor dem Abschluss den Produktionscode gedanklich mutieren. Für jede realistische Mutation sollte mindestens ein Test scheitern:
- Falsche Konstante oder falsches Argument
- Falscher Zweig-Handler
- Fehlende Zustandsänderung oder Nebenwirkung
- Leere oder Standard-Rückgabe
- Fehlende Validierung für null, leer, nil, nicht autorisiert oder fehlerhafte Eingabe

Eine Mutation, die nichts fängt, markiert das Verhalten als ungeschützt, oder den Test als tautologisch.

## Kurzreferenz
| Wenn du ... | Tu ... |
|---|---|
| Irgendeinen Test schreibst | Den Bruch benennen, den er fängt: ein Fehler, keine Entscheidung |
| Einen erwarteten Wert baust | Von Hand ableiten, nie mit dem getesteten Code |
| Ein Skript oder Dokument testest | Ausführen bzw. den Verbraucher unter Druck prüfen, nie den Text greppen |
| Nach einem Test für eine Abhängigkeit greifst | Deinen Grenzvertrag testen, nicht deren dokumentierte Mechanik |
| Auf ein gemocktes Element prüfen willst | Die echte Komponente testen oder den Mock entfernen |
| Eine Methode mocken willst | Nebenwirkungen kennen; die langsame/externe Ebene mocken |
| Eine Mock-Antwort baust | Die echte Struktur vollständig spiegeln |
| Aufräumcode nur für Tests brauchst | In Test-Hilfen legen |
| Den Mock-Aufbau anschwellen siehst | Auf Integrationstest mit echten Komponenten wechseln |
| Eine Testdatei abschließt | Die Mutationsprüfung durchführen |

## Warnzeichen
- Aufbau und Assertion teilen dasselbe Objekt und garantieren Gleichheit
- Der Test kann nur durch Absturz, Panik oder fehlenden Selektor scheitern
- Der Test scheitert bei jeder bewussten Änderung, nie bei versehentlichem Bruch
- Erwartete Werte stecken hinter Schleifen, Buildern oder Hilfen
- Der Test greppt Quelltext oder prüft, dass ein entferntes Symbol entfernt bleibt
- Der Test wäre noch wichtig, wenn nur das Framework übrig bliebe
- Der Test existiert für Abdeckung und prüft keine Nebenwirkung oder kein Ergebnis
- Eine Assertion prüft eine `*-mock`-Test-ID oder scheitert, wenn man den Mock entfernt
- Eine Methode wird nur aus Testdateien aufgerufen
- Mock-Aufbau ist mehr als der halbe Test, oder man kann nicht erklären, warum der Mock nötig ist
- Mocken "nur zur Sicherheit"
