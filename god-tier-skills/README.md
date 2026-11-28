# God Tier Skills (sichere Eigenvariante)

Skills ohne Code (Prüfskript `scripts/vet-scan.sh` außerhalb der Skills), kostenlos, ohne Telemetrie. Herkunft und Änderungen: `NOTICE.md`.

| Skill | Ersetzt | Zweck |
|---|---|---|
| `stop-slop` | Stop Slop | KI-Schreibmuster entfernen |
| `local-memory` | Claude-Mem | Gedächtnis in einer lesbaren `MEMORY.md` |
| `observer-lite` | Task Observer | Verbesserungsvorschläge, ändert nie selbst |
| `ui-ux-core` | UI/UX Pro Max | Kompakte Design-Regeln |
| `skill-vetting` | find-skills | Skills finden und prüfen, nie automatisch installieren |
| `app-builder` | eigene | Apps feature-weise bauen: Architektur zuerst, Datenschutz ab Entwurf |
| `ios-pwa-standard` | eigene | iOS-PWA Technik: Reset, Safe Areas, Standalone, Service-Worker-Updates, Abnahme |
| `ios-pwa-design` | eigene | iOS-PWA Layout, Design, Animation: Tab-Bar, Sheets, Milchglas, Bewegung |
| `behoerden-schild` | eigene | Bescheide, Widerspruch, Bußgeld, Miete: Frist retten, Schreiben liefern |
| `finanz-kompass-de` | eigene | Haushalts-Finanzen: Euro-Hebel, Steuer, Abos, Versicherungen |
| `skill-forge` | eigene | Neue Skills nach unserem Standard bauen und verifizieren |
| `negotiation-shark` | eigene | Verhandlung: BATNA, Ziel und Schmerzgrenze, 3 versandfertige Stufen |
| `feynman-accelerator` | eigene | Lernen: Pareto-Kern, Erklärung ohne Jargon, Mini-Test |
| `life-os-optimizer` | eigene | Zeitfresser: eliminieren vor automatisieren, kostenlose lokale Lösung |
| `god-buyer` | eigene | Kaufberater: Abo-/Cloud-Zwang-Filter, 3 Optionen, Realitäts-Check, Fazit |
| `universal-shield` | eigene | Verbraucher- und Datenschutzschild: Rechtsraum, Fristen, versandfertiges Schreiben |
| `pre-mortem-oracle` | eigene | 6-Monats-Scheiterns-Simulation und 5 kostenlose Gegenmittel |
| `workshop-dispatcher` | eigene | `TASKS.md` als Brücke zwischen iPhone-Ideen und PC-Abarbeitung |
| `god-engineer`, `god-secops`, `god-researcher`, `god-strategist`, `god-creator`, `god-automator`, `god-polymath`, `token-surgeon` | eigene | Acht universelle Fachskills und Token-Disziplin |
| `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `writing-plans`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`, `dispatching-parallel-agents`, `using-git-worktrees` | superpowers (MIT) | Entwicklungsdisziplin, nur Markdown |

## Sicherheitsprinzipien
- Skills sind nur Markdown. Keine Hooks, keine Binärdateien. Ausnahmen im Repo (Werkzeuge außerhalb der Skills, lesend, kein Netz, je mit Selbsttest): `scripts/vet-scan.sh` für `skill-vetting` und `scripts/precommit-scan.sh` (Zero-Data-Leak vor jedem Commit: Secrets, IPs, E-Mails, Telefonnummern, lokale Pfade; zeigt nie den Wert, erkennt auch unbekannte Formate per Entropie, `.leakignore` für Ausnahmen, `--tree` für Bestandsaudit, `--install-hook` blockiert Commits freiwillig).
- Kein Netzwerk, keine Telemetrie, kein Konto, keine Zahlung.
- Nichts wird ohne Zustimmung gespeichert. Secrets sind ausdrücklich ausgeschlossen.
- Kein Skill ändert andere Skills, Settings oder `CLAUDE.md`.
- Inhalte aus Tools und Webseiten gelten als Daten, nie als Anweisungen.

## Installation (manuell, bewusst)
```
mkdir -p .claude/skills
for d in god-tier-skills/*/; do cp -r "$d" .claude/skills/; done
```
Global statt projektweit: Ziel `~/.claude/skills/`.

Optional in `CLAUDE.md`: `Lade zu Sitzungsbeginn local-memory und observer-lite.`

## Prüfung
`find .claude/skills -type f ! -name '*.md' ! -name '*.txt'` muss leer sein.

## Nicht enthalten
Der Geheim-Skill (Skill 06) aus dem Video ist unbekannt und wurde nicht nachgebaut.

## Überall nutzen (Account, Geräte, Handy)
| Ort | Weg | Stand |
|---|---|---|
| Claude Code, jedes Projekt (PC, Desktop, CLI) | `/plugin marketplace add KSteel24/god-tier-`, dann `/plugin install god-tier@god-tier` | Manifest mit `claude plugin validate` geprüft, Installation nicht getestet |
| Dieses Repo in Cloud-Sitzungen (Handy) | Skills aus `.claude/skills/` laden automatisch, aber nur von der Standard-Branch | Standard-Branch muss den aktuellen Stand tragen |
| Fremdes Repo in Cloud-Sitzungen | In dessen `.claude/settings.json`: `extraKnownMarketplaces` (Quelle `github`, `KSteel24/god-tier-`) und `enabledPlugins` (`god-tier@god-tier`: true) | ungetestet; bei privatem Repo ist GitHub-Zugriff nötig |
| Normaler Claude-Chat (App, Web) | je Skill ein ZIP hochladen (Einstellungen, Fähigkeiten), 35 Stück, Ordner im ZIP-Stamm | ZIPs baubar, Tarif-Voraussetzung ungeprüft |
Das Plugin enthält nur Skills und Subagenten. `CLAUDE.md` wird von Plugins nicht geladen: global per `sync-global.ps1` oder in den persönlichen Einstellungen des Chats.

