# Architektur

Reines HTML, CSS und JavaScript (ES-Module), keine Bibliotheken, kein Build-Werkzeug außer einem 40-Zeilen-Skript. Gründe: die Angriffsfläche klein halten, offline zuverlässig laufen, jede Zeile prüfbar machen.

## Module

| Datei | Aufgabe | Kennt das DOM |
|---|---|---|
| `core.js` | Erkennen, Platzhalter vergeben, ersetzen, zurückholen, Sicherheitsstufe. Reine Funktionen | nein |
| `storage.js` | Fehlertolerante Ablage (Sitzung getrennt von Einstellungen), Tresor, Frist, Aktenzahl | nein |
| `state.js` | Gemeinsamer Zustand der Sitzung | liest zwei Felder |
| `bus.js` | Kleiner Ereignisverteiler, damit Ansichten einander nicht kennen | nein |
| `dom.js`, `strings.js` | Helfer ohne Zustand, alle Texte des Skripts | ja / nein |
| `motion.js` | Edding-Striche, Buchstabensalat, Stempel, Aktenvernichter, "Bewegung reduzieren" | ja |
| `clip.js` | Zwischenablage mit Ersatzweg und Leeren | ja |
| `protect.js`, `restore.js`, `more.js` | Die drei Ansichten | ja |
| `vanish.js` | Selbstvernichtung, Aktenvernichter, `wipeAll` | ja |
| `shell.js` | Reiter, Einführung, Hinweise, Service Worker, Fehlerfänger, Tastenkürzel | ja |
| `app.js` | Verdrahtung in fester Reihenfolge | ja |
| `sw.template.js` → `sw.js` | Vorab-Speicher, nur eigene GET-Anfragen | n. a. |
| `build.mjs` | Build-Kennung (Hash), Dateilisten, `sw.js`, `version.js` | n. a. |

Abhängigkeiten laufen nur in eine Richtung: `core` ← `storage` ← `state` ← Ansichten ← `shell` ← `app`. `vanish` kennt keine Ansicht, es meldet `reset` über den Verteiler.

## Datenfluss

```
Einfügen → detect() → Treffer → assign() (Platzhalter, ohne den Tresor zu ändern)
        → Vorschau (S.pending) → Kopieren: Tresor bestätigen (sessionStorage) → Zwischenablage
KI-Antwort → restore(S.vault) → Anzeige (Text bleibt Text, nie HTML)
```

## Unverrückbare Regeln (durch Tests gesichert)

1. Nutzertext gelangt nur über `textContent` oder Textknoten ins DOM. Keine Zuweisung von HTML, kein `eval`.
2. Kopieren geschieht **zuerst**, in der Nutzergeste. Animationen kommen danach, sonst blockt iOS das Schreiben.
3. Der Tresor liegt nur in `sessionStorage`. Echte Daten stehen nie im dauerhaften Speicher.
4. Platzhalter, die schon im Originaltext stehen, werden nie vergeben (`reserved`), sonst würde das Zurückholen den Text verfälschen.
5. Alle Bewegung entfällt bei "Bewegung reduzieren" und bei mehr als 300 Stellen.
6. Jede neue Datei muss in `ASSETS` stehen, sonst startet die App offline nicht (statische Prüfung).

## Entscheidungen

- **Kein Framework:** Die App hat drei Ansichten. Ein Framework würde Fremdcode, Build und Angriffsfläche bringen, ohne etwas zu lösen.
- **Content-Security-Policy per Meta-Tag:** GitHub Pages erlaubt keine eigenen Header. `connect-src 'none'` macht aus dem Datenschutzversprechen eine technische Tatsache.
- **Service Worker mit `skipWaiting`:** Ein Werkzeug ohne Konto braucht keine Update-Abstimmung. Die neue Version wird gemeldet (`controllerchange`) und beim nächsten Laden aktiv.
- **Stabiler Zufall (`seeded`):** Balken sehen bei jedem Zeichnen gleich aus, kein Flackern bei Neuzeichnung.
- **Regex statt Wörterbuch:** Feste Formate werden sicher erkannt, Namen nur mit Anrede oder aus der eigenen Liste. Das ist bewusst und steht in der App.

## Erweitern

Neue Art von Angabe: Detektor in `core.js` ergänzen, Priorität in `PRIO`, Anzeigename in `TYPE_LABEL`, Test in `test/core.test.mjs`. Neue Ansicht: Datei `xyz.js` mit `initXyz()`, in `app.js` verdrahten, Datei in `build.mjs` unter `ASSETS` eintragen, `node build.mjs`.
