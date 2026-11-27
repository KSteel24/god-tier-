---
name: skill-forge
description: Baut neue Skills nach dem God-Tier-Standard dieses Repos (Frontmatter, höchstens 35 Zeilen, eigene Worte, Scan, beide Ordner, NOTICE, MEMORY, Plugin-Zähler). Nutzen bei "baue einen Skill", "neuer Skill", "Skill aus diesem Video oder Repo", "Skill-Idee".
---

# Skill Forge

Ziel: jeder neue Skill kurz, sicher, prüfbar und ohne Doppelung. Ergänzt `skill-vetting` (Fremdmaterial prüfen) und das allgemeine `skill-creator`, ersetzt sie nicht.

## 1. Vorprüfung
- Dublette suchen: `ls .claude/skills`, Beschreibungen per `grep -h '^description:'`. Überschneidung: in den passenden Skill einarbeiten. Neu nur für ein ganz neues Fachgebiet.
- Quelle klären: eigener Text, oder Fremdquelle mit Lizenz (MIT, Apache-2.0, CC0) und nur in eigenen Worten (siehe `skill-vetting`).

## 2. Standard
- Ordner `god-tier-skills/<name>/SKILL.md` (Quelle), Kopie nach `.claude/skills/<name>/`.
- Frontmatter: `name` gleich Ordnername (a-z, 0-9, Bindestrich), `description` höchstens 1024 Zeichen, mit "Nutzen bei ..." und Auslösewörtern.
- Körper höchstens 35 Zeilen: Ziel, nummerierter Ablauf, Grenzen, Abgabe. Pure Essenz, Verweise auf andere Skills statt Doppelung.
- Nur Markdown. Kein Code, Hook oder Netz. Keine Gedankenstriche (`stop-slop`).
- Rechts- und Finanzfakten nur mit Paragraf und Quelle, sonst `[prüfen]`. Bei sensiblen Themen Anonymisierungspflicht.

## 3. Verifikation (Pflicht, Beleg zeigen)
1. `bash scripts/vet-scan.sh god-tier-skills/<name>` ohne Treffer, `wc -l` im Limit, `diff -rq god-tier-skills .claude/skills`.
2. Frontmatter-Check, `claude plugin validate .`.
3. Zähler anpassen: `.claude-plugin/plugin.json`, `marketplace.json`, README-Tabelle, `NOTICE.md` (Eigenentwicklungen), eine Zeile `MEMORY.md`.
4. Pre-Commit-Scan auf den Staged-Diff, Commit und Push nur auf die zugewiesene Branch.
5. Probeanfrage durchspielen, Ausgabe prüfen. Für den Chat ein ZIP (`<name>/SKILL.md`) liefern.
