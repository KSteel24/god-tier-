2026-11-24 [präferenz] Anrede "Sir", Stil technisch-höflich, minimalistisch, loyal, keine Floskeln, maximale Token-Effizienz.
2026-11-24 [präferenz] Alles 100 % kostenlos, lokal, privat, EU/DSGVO-konform, zero-trust, ohne Telemetrie und ohne Konto.
2026-11-24 [entscheidung] Vor jeder Installation fremder Skills oder Plugins prüfen (Klon mit Commit-Hash, Inventar, Hooks, Netz, Telemetrie, Lizenz). Nie automatisch installieren. Skill: skill-vetting.
2026-11-24 [entscheidung] Abgelehnt: Claude-Mem (Konto, Bezahl-Observer, Telemetrie), context7 (entfernter Dienst, Telemetrie). Übernommen: superpowers-Teilmenge (MIT, nur Markdown, ohne Hook).
2026-11-24 [projekt] Entwicklungsbranch `claude/ecstatic-bell-6y1dxg`, Push nur dorthin, kein Pull Request ohne Auftrag.
2026-11-24 [projekt] Skills liegen in `god-tier-skills/` (Quelle) und `.claude/skills/` (aktiv). Globale Nutzung: Ordner nach `~/.claude/skills/` kopieren. Subagenten in `.claude/agents/`.
2026-11-25 [fakt] `~/.claude/` im Cloud-Container ist flüchtig. Dauerhaftes gehört ins Repo.
2026-11-25 [entscheidung] omniscient-scout läuft auf model haiku (nur lesend, billig). Übrige Agenten bleiben inherit.
2026-11-25 [entscheidung] Graphify (Graphify-Labs, Commit 14f35e3, Apache-2.0): nur bei großen Code-Repos, ohne Hook, ohne Dokument-Indexierung (Anthropic-API), Telemetrie-Variablen setzen. Hier nicht installiert.
2026-11-25 [entscheidung] Neuer Skill app-builder (feature-weise, Architektur zuerst, DSGVO ab Entwurf); token-surgeon um Modell-Routing erweitert (aus Video-Sichtung).
2026-11-25 [entscheidung] Karpathy-Skills (multica-ai, 2c60614): sauber, aber Lizenzdatei fehlt. Nicht installiert, Ideen in eigener Formulierung als Abschnitt Eingriffsdisziplin in god-engineer. Funnel-Plugins (ECC, Agent Reach, GSD, BMAD) abgelehnt.
2026-11-25 [projekt] Palabra (KSteel24/Palabra, Next.js-PWA): Branch claude/palabra-god-tier ohne PR. Erledigt: Tests (node:test, 39), Rate-Bremse gehärtet, SW-Version automatisch. Offen: Barrierefreiheit/Lighthouse, Inhalt (88 Wörter), Audio-Cache pro Release.
2026-11-25 [entscheidung] Launchpad-Video (Ein-Befehl-Store-Veröffentlichung, PostHog, Konten): nicht installiert/ungeprüft. app-builder um Abschnitt Veröffentlichung erweitert (PWA zuerst, Stores nur bei Bedarf). Palabra: A11y geprüft (5 Tabs, hell/dunkel), 2 Befunde behoben.
2026-11-25 [entscheidung] skill-vetting um Prüfung auf versteckte Anweisungen (HTML-Kommentare, unsichtbare Zeichen, Base64, Frontmatter) und Scanner-Regel erweitert. Eigene Skills und Karpathy-Klon: sauber. find-skills/Vercel-Verzeichnis, Timon, Launchpad bleiben ungenutzt.
2026-11-25 [entscheidung] Prüfskript scripts/vet-scan.sh (nur grep, lesend, kein Netz, Steuerzeichen gefiltert) mit Selbsttest (15 Prüfungen) als einzige Skript-Ausnahme im Repo; Selbsttest fand Lücke bei minifizierter hooks.json, behoben.
