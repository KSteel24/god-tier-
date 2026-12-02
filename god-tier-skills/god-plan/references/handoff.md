# Übergabe

Nach dem Speichern und der Selbstprüfung den Plan für Sir zum Lesen verlinken.
Hat Sir bereits ausdrücklich eine Ausführungsmethode vorgegeben: ihn bitten, den Plan zu prüfen und zu bestätigen, dass er festhält, was er will. Auf diese Prüfung warten, bevor die Umsetzung beginnt, und dann die vorgegebene Methode verwenden. Sonst: ihn bitten, den Plan zu prüfen und vor der Umsetzung eine Ausführungsmethode zu wählen.

**Wenn noch keine Ausführungsmethode vorgegeben wurde:**

**"Plan fertig und gespeichert unter `docs/plans/<Dateiname>.md`. Bitte den Plan prüfen. Welchen Ausführungsweg bevorzugen Sie?**

- **Subagenten-getrieben:** Ein frischer Subagent setzt jede Aufgabe um, ein frischer Prüfer kontrolliert sie, bevor die nächste beginnt, am Ende folgt eine Prüfung des ganzen Zweigs. Am gründlichsten; kostet einen frischen Kontext je Aufgabe und je Prüfung.
- **Nativ:** Ich setze jede Aufgabe selbst in dieser Sitzung um, so wie diese Umgebung Arbeit ausführt, danach prüft ein frischer Prüfer auf dem leistungsfähigsten Modell den ganzen Zweig. Am günstigsten und schnellsten; keine unabhängige Prüfung bis zum Ende. Läuft gut mit einem Sitzungsmodell der mittleren Klasse, denn der Plan trägt den Entwurf.

**Für diesen Plan empfehle ich <eine der beiden>, weil <ein Satz aus dem Plan: wie sehr die Aufgaben von den Schnittstellen der anderen abhängen, wie viele es sind, was ein ausgelieferter Fehler kosten würde>. Hält der Plan fest, was Sie wollen, und welchen Weg nehmen wir?"**

**Wenn eine Ausführungsmethode bereits vorgegeben wurde:**

**"Plan fertig und gespeichert unter `docs/plans/<Dateiname>.md`. Bitte den Plan prüfen. Hält er fest, was Sie wollen?"**

**Wurde Subagenten-getrieben gewählt:**
- Einen Subagenten je Aufgabe starten (siehe `dispatching-parallel-agents`), zwischen den Aufgaben prüfen.

**Wurde Nativ gewählt:**
- Aufgaben der Reihe nach in dieser Sitzung ausführen, nach jeder verifizieren (`god-verify`).
