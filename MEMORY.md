2026-11-24 [präferenz] Anrede "Sir", Stil technisch-höflich, minimalistisch, loyal, keine Floskeln, maximale Token-Effizienz.
2026-11-24 [präferenz] Alles 100 % kostenlos, lokal, privat, EU/DSGVO-konform, zero-trust, ohne Telemetrie und ohne Konto.
2026-11-24 [entscheidung] Vor jeder Installation fremder Skills oder Plugins prüfen (Klon mit Commit-Hash, Inventar, Hooks, Netz, Telemetrie, Lizenz). Nie automatisch installieren. Skill: skill-vetting.
2026-11-24 [entscheidung] Abgelehnt: Claude-Mem (Konto, Bezahl-Observer, Telemetrie), context7 (entfernter Dienst, Telemetrie). Übernommen: superpowers-Teilmenge (MIT, nur Markdown, ohne Hook).
2026-11-24 [projekt] Entwicklungsbranch `claude/zealous-bohr-2gnll8`, Push nur dorthin, kein Pull Request ohne Auftrag.
2026-11-24 [projekt] Skills liegen in `god-tier-skills/` (Quelle) und `.claude/skills/` (aktiv). Globale Nutzung: Ordner nach `~/.claude/skills/` kopieren. Subagenten in `.claude/agents/`.
2026-11-25 [fakt] `~/.claude/` im Cloud-Container ist flüchtig. Dauerhaftes gehört ins Repo.
2026-11-25 [entscheidung] Härtung nach Red-Team-Audit: settings.json (defaultMode, mehr ask/deny), Lizenzdateien in .claude/skills, .gitignore, MIT-LICENSE. Offen: Sandbox (ungetestet), Agent-Bash technisch nicht beschränkbar.
2026-11-25 [präferenz] Oberste Direktive "Zero-Data-Leak": keine echten personenbezogenen Daten, Passwörter, API-Keys, Finanzdaten oder vertraulichen Dokumente in Cloud-Chats (vorab lokal anonymisieren, Platzhalter); Projekte strikt local-first (SQLite/IndexedDB/verschlüsselte Container, null Analytics, Telemetrie, Fremd-Fonts/CDNs); vor jedem git commit Staged-Diff auf Secrets, IP-Adressen und persönliche Metadaten prüfen. Siehe CLAUDE.md.
2026-11-25 [fakt] Lokaltest Windows: deny-Regeln wirksam, Sandbox nicht aktiv (WRITE_OK, NET_OK). Echte Isolation nur via WSL2 oder Cloud-Container.
2026-11-25 [entscheidung] Global-Sync: `sync-global.ps1` (PowerShell, -DryRun, Backup, settings-Merge) kopiert CLAUDE.md, 22 Skills, 6 Agents, MEMORY.md nach ~/.claude. Nach Repo-Aenderungen erneut ausfuehren.
