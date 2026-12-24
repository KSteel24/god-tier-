# NOTICE

Teile dieses Ordners stammen aus **obra/superpowers** (Jesse Vincent, MIT-Lizenz), Commit `22f0b463e7a5e579904dd6211a520321035526f7`. Lizenztext: `THIRD-PARTY-LICENSE-superpowers.txt`.

Übernommen (nur Markdown):
`test-driven-development` (archiviert unter `archive/skills/`, ersetzt durch `god-tdd`), `systematic-debugging` (archiviert unter `archive/skills/`, ersetzt durch `god-debug`), `verification-before-completion` (archiviert unter `archive/skills/`, ersetzt durch `god-verify`), `writing-plans` (archiviert unter `archive/skills/`, ersetzt durch `god-plan`), `requesting-code-review`, `receiving-code-review` (archiviert unter `archive/skills/`, ersetzt durch `god-review-receive`), `finishing-a-development-branch` (archiviert unter `archive/skills/`, ersetzt durch `god-branch-finish`), `dispatching-parallel-agents` (archiviert unter `archive/skills/`, ersetzt durch `god-dispatch`), `using-git-worktrees` (archiviert unter `archive/skills/`, ersetzt durch `god-worktree`).

Geändert gegenüber dem Original:
- Alle Skripte, `.ts`-Beispiele, der Sitzungsstart-Hook und der Visual-Companion (enthält Versions-Ping an primeradiant.com) entfernt.
- Querverweise auf nicht übernommene Skills (`subagent-driven-development`, `executing-plans`, `brainstorming`, `using-superpowers`) durch eigenständige Anweisungen ersetzt.
- Verdichtet am 2026-11-26: alle 9 SKILL.md auf höchstens 60 Zeilen Handlungs-Checklisten, letzte Zeile trägt den MIT-Vermerk. Unabhängiger Abgleich Gate für Gate gegen die Originale im Git (zwei QA-Prüfer, 9 Skills PASS, `test-driven-development` mit zwei Nachträgen). Zusatzdateien unverändert.
- Nicht übernommen: `using-superpowers` (erzwingt Skill-Aufruf bei "1 % Chance", widerspricht knapper Arbeitsweise).

Eigenentwicklungen: `stop-slop`, `local-memory`, `observer-lite`, `ui-ux-core`, `skill-vetting`, `app-builder`, `universal-shield`, `pre-mortem-oracle`, `workshop-dispatcher`, `god-buyer`, `negotiation-shark`, `feynman-accelerator`, `life-os-optimizer`, `behoerden-schild`, `finanz-kompass-de`, `skill-forge`, `ios-pwa-standard`, `ios-pwa-design` (die letzten zwölf vollständig eigener Text, keine Fremdquelle).
Abgelehnt: context7 (entfernter Dienst, Telemetrie), Claude-Mem (Konto, Bezahl-Observer, Telemetrie).

Inspiration ohne Textübernahme: Abschnitt "Eingriffsdisziplin" in `god-engineer` (Idee: multica-ai/andrej-karpathy-skills, Commit 2c60614, Lizenzdatei fehlt im Repo, plugin.json nennt MIT). Text komplett neu formuliert, nichts kopiert, Plugin nicht installiert.

Inspiration ohne Textübernahme (Ideen neu formuliert, nichts kopiert, nichts installiert):
- `ui-ux-core`: Modus der Fläche, Gewohnheitsmuster, Abnahme am Rendering. Idee: pbakaus/impeccable (Apache-2.0), Commit 9e460a87ef.
- `skill-vetting` (Versionsbindung) und `god-secops` (Agenten und Werkzeugketten). Idee: affaan-m/ECC, Skills mcp-dependency-review und agent-security-hardening (MIT), Commit 4adeee6732.
Geprüft und nicht übernommen (Klone nur gelesen, nie ausgeführt, `scripts/vet-scan.sh` plus Handprüfung):
| Quelle | Commit | Lizenz | Grund |
|---|---|---|---|
| Panniantong/Agent-Reach | 8d9ecc1f55 | MIT | Liest Reddit, X, YouTube (Nutzungsbedingungen, DSGVO), 91 Skripte |
| Egonex-AI/Understand-Anything | b232f35644 | MIT | Hooks laufen nach jedem Werkzeugaufruf (Auto-Update), Build-Schritt bei Installation |
| gsd-build/get-shit-done | bdcaab2c75 | MIT | 345 Skripte, schwerer Workflow, `writing-plans` (jetzt `god-plan`) deckt den Kern |
| bmad-code-org/BMAD-METHOD | e435a22574 | MIT | 415 Markdown-Dateien, Rollenapparat, widerspricht knapper Arbeitsweise |
| affaan-m/ECC | 4adeee6732 | MIT | 1089 Skills, Hooks (`node -e`-Einzeiler), 1422 Skripte: nur Ideen übernommen |
| pbakaus/impeccable | 9e460a87ef | Apache-2.0 | Hook und Startskript (`impeccable hook`/`context`): nur Ideen übernommen |
| hugohe3/ppt-master | 63a03673d5 | MIT | Nischenbedarf, 386 Skripte, `pptx`-Skill vorhanden |
| OpenMontage | 2e003e65fa | AGPL-3.0 | Copyleft, kein Kopieren; 737 Skripte |
| heygen-com/hyperframes | a3e0903763 | Apache-2.0 | 5557 Skripte, Installationsschritte, Nischenbedarf |
| ai-timon/timon | ea9e8da7b9 | AGPL-3.0 | Desktop-App mit stillem Auto-Update, 4226 Skripte, Installationsschritte |
| vercel-labs/skills (find-skills) | 57217cf86b | MIT | Installations-Telemetrie-Ereignis im Quellcode (Abschaltbarkeit nicht geprüft), Auto-Vorschläge aus Riesenverzeichnis |
Die Zahlen sind Funde nach Stichwort und Dateityp, kein Beweis für aktive Telemetrie oder Schadcode.

Inspiration ohne Textübernahme (Klone nur gelesen, nie ausgeführt, nichts installiert; Ideen neu formuliert, kein Satz kopiert):
- `token-surgeon` (Knappmodus): JuliusBrussee/caveman, Commit 47c61be. Seit Version 3.0.0 Apache-2.0 (davor MIT, nicht wie vermutet MIT). Nicht installiert: CLI mit Nutzungs-Telemetrie als Voreinstellung (inhaltsfrei, Abschaltung per Befehl, laut eigener SECURITY.md) und kommerzieller Cloud-Dienst im selben Repo.
- `god-secops` (Code-Audit) und `red-team-guardian` (Auditdisziplin): trailofbits/skills, Commit 149d7b2. Lizenz CC BY-SA 4.0 mit ShareAlike: Texte dürfen nicht übernommen werden, sonst bände die Lizenz unsere Dateien. Nur Konzepte (differential-review, variant-analysis, fp-check, sharp-edges), eigene Fassung. Nicht installiert: 50 Plugins mit Skripten.
- `ui-ux-core` (zwei Durchgänge, Gewohnheitsmuster, Bedientexte) und `app-builder` (Browser-Abnahme): anthropics/skills, Commit e4bb5d9, Skills `frontend-design` und `webapp-testing`, je Apache-2.0 laut `LICENSE.txt` im Skill-Ordner. Andere Skills dieses Repos (docx, pdf, pptx, xlsx) tragen eigene Bedingungen und sind nicht verwendet. Skripte (`with_server.py`) nicht übernommen, Muster neu beschrieben.
- `god-creator` (Anti-Floskel): blader/humanizer, Commit a32f244, MIT. Muster neu gruppiert, Doppelungen mit `stop-slop` vermieden.
Prüfung: Ziel-`SKILL.md` je Quelle auf unsichtbare Zeichen, HTML-Kommentare und Base64 geprüft (sauber). `scripts/vet-scan.sh` über Gesamtrepos liefert Streutreffer (Auswertungstexte, Beispielskripte, Telemetrie-Hinweise in Doku), keine einzeln bis ins Letzte ausgewertet. Zahlen sind Funde nach Stichwort, kein Beweis.

Assimiliert aus Instagram-Liste "15 GitHub-Repos" (quantacortex-Kommentar, Klone nur gelesen, nie ausgeführt, `scripts/vet-scan.sh` plus Handprüfung; Treffer waren Codekommentare, Lockfile-Hashes und Beispiel-URLs, keine versteckten Anweisungen):
- `ui-ux-core` (Politur in Schichten): heydamir/unslop (CC BY 4.0, 620163e) und Nutlope/hallmark (MIT, 04977e1). Nur Konzepte in eigener Formulierung, kein Satz kopiert, daher keine Namensnennungspflicht; Quelle trotzdem hier genannt.
| Quelle | Commit | Lizenz | Urteil / Grund |
|---|---|---|---|
| heydamir/unslop | 620163e | CC BY 4.0 | Verbessert übernommen (Konzepte) |
| Nutlope/hallmark | 04977e1 | MIT | Verbessert übernommen (Regel mit Ausnahme, Konzepte); sloplint.mjs nicht übernommen (Skript, Together-API-Aufruf in Hilfsskript) |
| xikhar/papercraft | 30e9aaf | MIT | Abgelehnt: Nischenstil (Papier-Optik), `ui-ux-core` deckt Kern |
| alexgreensh/anidoodle | 4ae27d2 | Apache-2.0 | Abgelehnt: Nischenbedarf, Engine mit npm-Abhängigkeiten, Beispiele laden Google Fonts und Fremd-Assets (Zero-Data-Leak) |
| Vincentwei1021/mg-styles-15 | 51703de | MIT | Abgelehnt: Demo-Galerie mit 86 Medien, kein Skill |
| nexu-io/open-design | 829d4c6 | Apache-2.0 | Abgelehnt: 562 SKILL.md, Browser-Erweiterung mit Datenschutztext, Analytics-Verweise, Lieferkettenrisiko |
| heygen-com/hyperframes | 5d05e16 | Apache-2.0 | Weiter abgelehnt (siehe oben) |
| remotion-dev/remotion | 9d64310 | Remotion License | Abgelehnt: keine Open-Source-Lizenz, Firmenlizenz kostenpflichtig |
| ahujasid/mcp-for-blender | 76da658 | GPL-3.0 | Abgelehnt: Telemetrie-Modul, Consent-Dialog, Premium-Hinweise, MCP führt Code aus |
| Comfy-Org/ComfyUI | 1271d36 | GPL-3.0 | Kein Skill, Werkzeug; Custom Nodes führen Fremdcode aus. Nur Docker ohne Netz, falls je gebraucht |
| danielgatis/rembg | 61fca30 | MIT | Kein Skill; lokal nutzbar, Modelle werden zur Laufzeit von GitHub geladen (Hash prüfen) |
| xinntao/Real-ESRGAN | a4abfb2 | BSD-3 | Kein Skill; lokal nutzbar, Modellgewichte extern |
| mrdoob/three.js, excalidraw/excalidraw, airbnb/lottie-web | a4066d0, 30a4c63, bede03d | MIT | Kein Skill; Bibliotheken, bei Bedarf als npm-Abhängigkeit mit festem Stand und lokal gebündelt |

Eigenentwicklung 2026-12-01: `god-skill-assimilator` (Skill-Kompiler, 7 Stufen, `scripts/validate_skill.py` als zweite Skript-Ausnahme neben `vet-scan.sh`). Aus Nutzer-Direktive APEX-ZERO v4.0; Validator übernommen und gehärtet (alle Funde statt erstem Fund, Namensprüfung, `__pycache__` übersprungen, Exit-Code 1, 20 Negativtests grün). Überschneidung mit CLAUDE.md-Protokoll und `skill-vetting` bewusst aufgelöst: Skill erzeugt, jene prüfen und registrieren.

Kompiliert 2026-12-01 mit `god-skill-assimilator`: `god-tdd` aus `test-driven-development` (SKILL.md 330 Zeilen und writing-good-tests.md 198 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner. SKILL.md 93 Zeilen, Parity 66 von 66 Zeilen belegt (`references/parity.md`), Prüfskript `scripts/tdd_gate.py` mit 26 Tests, 17 Mutationen (2 äquivalent). Unabhängige Abnahme durch red-team-guardian: Bedeutung ohne Abweichung, 7 Skriptbefunde behoben. SHA-256 (sha256sum, relativ zu `god-tdd/`):
```
5777b37aeeb0c557153683f8eba08f45cde06430fbd477608c8fb21a1c0cba7c  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
b5d4056058d340ec2a8d5775d56a902d19d830072036d83c0f96c457ecc32166  references/examples.md
233a3eecf322d537429c60bd12530f13a14da2d194056fcbd79d8ac031e4c6b2  references/parity.md
aaa63f7f2441f7317b7cca431d2da64d4d1d77e7d1779f1dce0854f360ed9e32  references/rationalizations.md
1081320bfdf2501caa07a0a7f116c254f18bf885741197a1a9eb5eb878bbce50  references/writing-good-tests.md
fccd0314af7eca274ec5fa623d2b2387ac23ba6b048ac1a85b6522c411a13834  scripts/tdd_gate.py
bda8cf484f39ba2f2b381e47f186a44defc500fe60cbdc6b056009644354a697  scripts/test_tdd_gate.py
```

Update `god-tdd` 2026-12-01 (Schritt 2): `tdd_gate.py suite --failed` nimmt Namen als Liste (`nargs="+"`, `extend`), Kommas bleiben im Namen, Leerwerte entfallen, Namen werden gekürzt. Behebt Audit-Befund 4. 33 Tests, 23 Mutationen geprüft (2 äquivalent). Breaking: `--failed a,b` ist jetzt EIN Name. Neue SHA-256 (ersetzen die oben genannten):
```
e5c63ef36a0fec250adbea2146f192d3fc8ac5720d0bf33a253e190a58b9f333  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
b5d4056058d340ec2a8d5775d56a902d19d830072036d83c0f96c457ecc32166  references/examples.md
233a3eecf322d537429c60bd12530f13a14da2d194056fcbd79d8ac031e4c6b2  references/parity.md
aaa63f7f2441f7317b7cca431d2da64d4d1d77e7d1779f1dce0854f360ed9e32  references/rationalizations.md
1081320bfdf2501caa07a0a7f116c254f18bf885741197a1a9eb5eb878bbce50  references/writing-good-tests.md
fbb6715ae28f5418000fbb7ded584997cb9f1d943850d43611ca292c02f9c7db  scripts/tdd_gate.py
d04af69eb71e792cc2105193a3af1f4cfbbecf7286783bf1844f71c1ef7f38e5  scripts/test_tdd_gate.py
```

Update `god-tdd` 2026-12-01 (Härtung): Sperrdatei gilt nach 5 s als veraltet (vorher 30 s, Aussperrung länger als Timeout), `reset` auf ein Verzeichnis meldet Fehler statt Traceback, Verweis auf `god-debug`. 35 Tests. Neue SHA-256 (ersetzen die vorigen):
```
5777b37aeeb0c557153683f8eba08f45cde06430fbd477608c8fb21a1c0cba7c  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
b5d4056058d340ec2a8d5775d56a902d19d830072036d83c0f96c457ecc32166  references/examples.md
233a3eecf322d537429c60bd12530f13a14da2d194056fcbd79d8ac031e4c6b2  references/parity.md
aaa63f7f2441f7317b7cca431d2da64d4d1d77e7d1779f1dce0854f360ed9e32  references/rationalizations.md
1081320bfdf2501caa07a0a7f116c254f18bf885741197a1a9eb5eb878bbce50  references/writing-good-tests.md
fccd0314af7eca274ec5fa623d2b2387ac23ba6b048ac1a85b6522c411a13834  scripts/tdd_gate.py
bda8cf484f39ba2f2b381e47f186a44defc500fe60cbdc6b056009644354a697  scripts/test_tdd_gate.py
```

Kompiliert 2026-12-01 mit `god-skill-assimilator`: `god-debug` aus `systematic-debugging` (SKILL.md 283 Zeilen plus root-cause-tracing.md, defense-in-depth.md, condition-based-waiting.md, zusammen 683 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner. SKILL.md 68 Zeilen, Parity 84 von 84 Zeilen belegt (`references/parity.md`), Prüfskript `scripts/debug_gate.py` (Hypothesen-Protokoll) mit 49 Tests und 40 Mutationen (alle gefangen). Unabhängige Abnahme durch red-team-guardian: Bedeutung ohne Verlust (1 kleiner Befund behoben), 5 Skriptbefunde behoben (no-cause umging Architekturgespräch und Verifikation, reset verwarf die Sperre, dritter gescheiterter verify ohne STOPP-Hinweis, veraltete Sperre, reset auf Verzeichnis), 1 dokumentiert (Text mit führendem Minus). SHA-256 (sha256sum, relativ zu `god-debug/`):
```
d1d10e61cbf8d50485ac818d15ea67c3f06c478097b9aab23a7ef765754397c8  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
1341a982dc7bb6240efc00a653367242f5cd437ca39f8ec2fde8825437631bc5  references/condition-based-waiting.md
53323837f580a6d8e51b2893323c29befdba66748a01613a58bec2614302a295  references/defense-in-depth.md
3db85a6c2f38317e26a53744ffdffa90a8228f72f67be491ba72b2bfcb345b65  references/parity.md
0deee3ec51e0e25dc2ded6129ca93d1c9071ce14307a2ed12ad76afca7ae961f  references/phases.md
f55030e5154bdabc589c9ebaee0803fe32ed6409e44644ff9adf212ed59d481b  references/rationalizations.md
28fe12e764370fb01e1b9a9efe7d29bf1852f2f5a638b053a726a5c624a9ce25  references/root-cause-tracing.md
538906abc9f6f6c82dc8983ae45a9d47e4547626826b4ac28a31de9230235f6b  scripts/debug_gate.py
b9fee8a2519dcadbdb7892ea46e5304de76dd4694be1beb25fd1d54345bcc8dc  scripts/test_debug_gate.py
```

Kompiliert 2026-12-01 mit `god-skill-assimilator`: `god-verify` aus `verification-before-completion` (SKILL.md 120 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner. SKILL.md 64 Zeilen, Parity 37 von 37 Zeilen belegt (`references/parity.md`). Prüfskript `scripts/verify_gate.py`: bindet Evidenz an einen SHA-256-Hash des Arbeitsbaums (Messpunkt `begin` vor dem Prüfbefehl), prüft Rot-Grün samt byteidentischer Wiederherstellung und Dateiliste, Agent-Diffs, Anforderungen und Vermutungswörter; 101 Tests, 84 Mutationen (alle gefangen). Unabhängige Abnahme durch red-team-guardian: Bedeutung ohne Verlust, 9 Skriptbefunde, davon 7 behoben (Evidenz an den Eintragezeitpunkt gebunden, Agent-Evidenz überlebte neue Delegation, Plan konnte schrumpfen, Zustandsdateien per Präfix statt exakt, Rot-Grün ohne Dateiliste, Formulierungslücken, Robustheit: ungültiges UTF-8, FIFO, Heartbeat der Sperre, verschachtelter Zustand), 2 als Grenze dokumentiert und in jeder Freigabe als Umfang ausgewiesen (Symlink-Ziele und Ordner außerhalb von `--root`, ausgeblendete Ordner, Rechte, Zeitstempel). Aktualisierte Prüfsummen von `god-tdd` und `god-debug` (Verweis auf `god-verify`) oben an Ort und Stelle ersetzt. SHA-256 (sha256sum, relativ zu `god-verify/`):
```
ce1994231322c2390f3cc9af29ef093426366bfa4b8dfc7c8bdf367b37657de1  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
c7b9d4eeff91cd50ad8f520d9559e63b5ca424aa6489ca8e3e9715e5d2aebeea  references/parity.md
d50540bdcfc79fcabebf33d95143305d831f27a43370e312a89a3edc843a358a  references/patterns.md
635b1b32a0d8a46cd3f71a8796a172f1827b17610aaef5d38482eb75ec36e5cc  scripts/test_verify_gate.py
b8f79ef19fa98c8671f3806ec823e8d3c2269c928f242e53da4cef9f1a436c53  scripts/verify_gate.py
```

Kompiliert 2026-12-02 mit `god-skill-assimilator`: `god-plan` aus `writing-plans` (SKILL.md 204 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner; Speicherort `docs/plans/` statt `docs/superpowers/plans/`. SKILL.md 64 Zeilen, Parity 53 von 53 Zeilen belegt (exakte Schreibung, `references/parity.md`). Zustandsloses Prüfskript `scripts/plan_gate.py` (Kopf, Aufgaben, Pfade, Schnittstellen, Schritte mit TDD-Reihenfolge, Platzhalter, Namenskonsistenz, Spec-Abdeckung, Verhältnis zur Spec) mit 140 Tests und 102 Mutationen (alle gefangen). Unabhängige Abnahme durch red-team-guardian: Bedeutung ohne Verlust, alle reproduzierbaren Befunde behoben: Falsch-Positive (BOM, `TODO-App`, Ordner `path` und `exact`, `run(` im Titel, `Ein- und Ausgabe`, Bibliothekstypen, Namen in verschiedenen Codesprachen), fehlende Ergebniswörter (Fehler, AssertionError, OK, 0 failed), Hintertür `keine` in der Nutzt-Zeile, fehlende Positionsprüfung (Implementierung vor dem roten Lauf), Commit nur als Befehl, Schreibvarianten bei Platzhaltern, Spec-IDs nur in Aufgaben zählend, Doku-Versprechen zu `keine: <Begründung>`, Laufzeit (200000 IDs von 16,9 s auf 0,24 s, Ausgabe auf 200 Befunde begrenzt), Steuerzeichen C1 und Bidi. Bewusst bleibende Grenzen stehen in SKILL.md. SHA-256 (sha256sum, relativ zu `god-plan/`):
```
b51157122b9996787ad0ca9cf747caf83ce50e26ce0c2ff074441d3a45d6b5af  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
1a1d52850a34616a7d16298b354dee8d81c342c875d471855cbf05e9b4cff89b  references/handoff.md
ce8146cb1c0dcf1052e63df6e36827aeccbb5c4a5667a11791eb9ea3c7c31bd4  references/parity.md
4d0380e8ee81612acf4e6e24de06d907a04e15e23157c2c8d42eb9f52eca3cc2  references/plan-format.md
8e455178d2bfd55325f7767c71a80433d1fef44ff4b663f80fa939f504e39c84  scripts/plan_gate.py
907b7b99040ad9b0a65831ffd585f699b80423e07c6302c4ca67703d13e9151e  scripts/test_plan_gate.py
```

Kompiliert 2026-12-02 mit `god-skill-assimilator`: `god-worktree` aus `using-git-worktrees` (SKILL.md 167 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner. SKILL.md 53 Zeilen, Parity 52 von 52 Zeilen belegt (exakte Schreibung, `references/parity.md`). Zustandsautomat `scripts/worktree_gate.py` (auf dem gemeinsamen Baukasten aus Sperre, Validierung und sauberem Schreiben) mit 114 Tests und 120 Mutationen (108 Domäne, 12 Baukasten, alle gefangen). Das Gate führt kein Git aus, es verlangt Befehlsergebnisse als Angaben. Unabhängige Abnahme durch red-team-guardian: Bedeutung ohne Verlust, Befunde behoben: Build-Fehler mit null Tests umging die rote Baseline (jetzt rot, `--none` danach verboten), erneutes `detect` erlaubte einen zweiten Worktree, Branchname `..` lenkte den Worktree aus dem geprüften Verzeichnis (eigener Fund, jetzt Branchnamen-Prüfung), `--outside-repo` mit relativem Pfad umging die Ignorier-Prüfung, fehlende Zustandsschlüssel erzeugten einen Traceback, Pfad fehlte in der Meldung. Verweis in `god-plan` auf `god-worktree` umgestellt. Bleibende Grenzen (Selbstauskunft) stehen in SKILL.md. SHA-256 (sha256sum, relativ zu `god-worktree/`):
```
19990a444701495070907d674173cdda3ff4b97a1079998e815291686c57f873  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
c7810f47fd611e67f9de25f4bfc919358a3ea396342fce93764e87708626bc60  references/commands.md
39d40d0fe721dcecceb9e9fe08ee0415a8c3664c61f76db72cf70022e94223d0  references/parity.md
f69e5b67af0fd4b8da797c81fd1a3193b249fbc43cbcad280605fccadc9a9db8  references/quick-reference.md
bed5d7e12479d70b4e1d43d35f8dcad3e5aa58f99aa960311bc9f9d769f47dcc  scripts/test_worktree_gate.py
cb597ce770a2c82e5aa58c1746e468421e62b93764132b60d89294584f1d323e  scripts/worktree_gate.py
```

Kompiliert 2026-12-02 mit `god-skill-assimilator`: `god-dispatch` aus `dispatching-parallel-agents` (SKILL.md 167 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner. SKILL.md 47 Zeilen, Parity 46 von 46 Zeilen belegt (exakte Schreibung, `references/parity.md`). Zustandsautomat `scripts/dispatch_gate.py` (auf dem gemeinsamen Baukasten) mit 118 Tests und 108 Mutationen (87 Domäne, 21 Baukasten, alle gefangen). Das Gate startet keine Agents und führt keine Tests aus, es verlangt Angaben. Unabhängige Abnahme durch red-team-guardian: keine kritischen Befunde; sechs Befunde reproduziert und behoben (`reset` löschte fremde Dateien: jetzt nur mit `--force`; Steuer- und Bidi-Zeichen sowie Längenbegrenzung im Baukasten; Zustandskonsistenz in `valid()` statt Traceback oder Umgehung; Zahlen nur als kurze ASCII-Ziffern; Pfadformen im Überschneidungsvergleich; Wortlaut auf Heuristik gemildert). Der Reset-Schutz wurde nach dem Audit des Folgeskills verschärft (nur Dateien mit gültigem Zustand lassen sich ohne `--force` löschen) und `god-dispatch` neu gebaut. Die Baukasten-Korrekturen gelten für neu gebaute Gates; ältere Gates übernehmen sie beim Neubau. Verweis in `god-plan` auf `god-dispatch` umgestellt. SHA-256 (sha256sum, relativ zu `god-dispatch/`):
```
39f9c77b2f10d780aa612c773705d6ae6a456507c273b973556f6c998b0369c5  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
dd7e9ececa510723ca27a6223f4c204c02f60b142611e41466076f99de4411d0  references/parity.md
fccc4208d669d734d56fa78fbd9211030d6d0cdcc0786dcde3028bdf3f424fd6  references/prompt-muster.md
62d64ae0f0509762c71de4a7b922beff63723ef232710e0f65a712511817ac70  scripts/dispatch_gate.py
5fedd0b35798b591f591315cb7480831ece4e26222132ea03a8f3986f5fd8f71  scripts/test_dispatch_gate.py
```

Kompiliert 2026-12-02 mit `god-skill-assimilator`: `god-review-receive` aus `receiving-code-review` (SKILL.md 205 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner. SKILL.md 62 Zeilen, Parity 65 von 65 Zeilen belegt (exakte Schreibung, `references/parity.md`). Zustandsautomat `scripts/review_gate.py` (auf dem gemeinsamen Baukasten) mit 159 Tests und 185 Mutationen (164 Domäne, 21 Baukasten, alle gefangen). Das Gate bewertet keinen Code, es verlangt Angaben. Unabhängige Abnahme durch red-team-guardian: nicht bestanden im ersten Durchlauf (keine kritischen Befunde, 3 mittlere, 4 niedrige); alle mit Tests reproduziert und behoben: gespeicherter, nicht mehr ladbarer Zustand nach `answer` oder `reverse` nach dem Regressionslauf (Regression wird verworfen), umgehbare Reihenfolge blockierend, einfach, komplex über spätere Antworten, `reset` löschte fremde Dateien mit dem Wort events (Baukasten: nur gültiges JSON mit events-Liste ohne `--force`, `god-dispatch` neu gebaut), Floskel-Filter um Combining Marks und weitere Wendungen erweitert und seine Grenzen in SKILL.md benannt, fehlende Befehle `answer` und `report` in SKILL.md ergänzt, Regression-Flag auf Konsistenz geprüft. Offen und dokumentiert: `reset` ist nach Abschluss erlaubt und löscht das Ereignisprotokoll. SHA-256 (sha256sum, relativ zu `god-review-receive/`):
```
0b3c90ea6be3726ac68ed6a521953bac9ff5dce5d0ef660fe5b7b988151df62c  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
3ad911b8a970d9963a3d455a746d1553e211512c4ae49997ab97f6158e1c8842  references/muster.md
d1a669d462cc34c315f65cc147c559725f9527020739279115d6409b9aea23ce  references/parity.md
4c299817bf719cd54c06f34de2f94e2b6fe0218a41720fe02dd58a96447c4c8c  scripts/review_gate.py
323fbb352393317ce11305e8dda203859faac011c3d35f4ea1b41e07091490e1  scripts/test_review_gate.py
```

Update `god-worktree` 2026-12-02: Verweis `finishing-a-development-branch` auf `god-branch-finish` nachgezogen (SKILL.md, Hinweistexte in `worktree_gate.py`, Kit-Quellen). Funktion unverändert, 115 Tests grün; die SHA-256 von SKILL.md und `worktree_gate.py` oben sind bereits die neuen.

Kompiliert 2026-12-02 mit `god-skill-assimilator`: `god-branch-finish` aus `finishing-a-development-branch` (SKILL.md 225 Zeilen, obra/superpowers, MIT, Commit 22f0b463e7a5e579904dd6211a520321035526f7). Übersetzt und verdichtet, Lizenztext liegt im Skill-Ordner. SKILL.md 68 Zeilen, Parity 69 von 69 Zeilen belegt (exakte Schreibung, `references/parity.md`). Zustandsautomat `scripts/branchfinish_gate.py` (auf dem gemeinsamen Baukasten) mit 190 Tests und 217 Mutationen (197 Domäne, 20 Baukasten, alle gefangen; 3 äquivalente Mutanten in `mutants.py` begründet). Das Gate führt weder Git noch Tests aus und nutzt kein Netz, es verlangt Angaben. Hinzugefügt gegenüber dem Original (N01 bis N12): grüne Suite an Commit-ID gebunden, Basis bestätigt, Wahl nur mit Wortlaut von Sir, discard nur mit getipptem Wort im Wortlaut, Bereinigung nach Herkunft (nur direkte Kinder von `.worktrees/` und `worktrees/`), `--force` nur nach Entscheidung `delete`, `git pull` nur mit Freigabe, Push nur auf den eigenen Branch. Unabhängige Abnahme durch red-team-guardian: im ersten Durchlauf nicht bestanden (1 hoch, 3 mittel, 3 niedrig); behoben und mit Tests belegt: Push auf Basis oder fremden Branch, discard ohne getipptes Wort im Zitat, grünes Ergebnis nach rotem ohne neuen Commit, Zustandsdatei cwd-relativ (jetzt `--state` mit absolutem Pfad in `SKILL.md`), von Hand geschriebener Zustand (Kreuzprüfung aller Felder), Ausgabe-Fälschung über den Zustand, Zugangsdaten in der Adresse, Backslash-Pfade, `reset` mitten im Ablauf nur mit `--force`. Bewusst offen und dokumentiert: Zustandsdatei und Worktree-Eigentum sind Selbstauskunft ohne Manipulationsschutz; Sperre gilt nach 5 s als veraltet (Baukasten-Entscheidung, betrifft alle Gates). Archiviert: `finishing-a-development-branch` unter `archive/skills/`. SHA-256 (sha256sum, relativ zu `god-branch-finish/`):
```
c1317dae721ea31b6f49c0d4c06917401be3667297a71a47d383ee8f09507da3  SKILL.md
a37e0e9697144819e1d965176ac4ae5bc3fa02d11e7812036bbcadf6dafe2400  THIRD-PARTY-LICENSE-superpowers.txt
6409abe291364af70ebd52002dec0e39965af6c0a8898b3c9379c2b741ec89a2  references/parity.md
b8a2d59dec369db8c75508b42a54217a57a3b6ca4598283d53f62b68a291b17b  references/vorlagen.md
d40832aedb56dcc8c1ea99f8ba79595beb4e6a6265d35932e8f952615e387fd5  scripts/branchfinish_gate.py
908253ce2c57e3e7b1077713f10055d7f41accac5392162291b1ef02bafb7441  scripts/test_branchfinish_gate.py
```

System-Finale 2026-12-02: `validate_skill.py` über alle 27 aktiven Skill-Ordner: 26 von 27 PASS. Dokumentierter Sonderfall `skill-vetting`: der Skill nennt Prüfmuster wie `rm -rf` als Suchbegriffe, der Muster-Lint schlägt deshalb an; das Muster wird nicht aufgeweicht, der Text ist von Hand geprüft (Beschreibung, keine Anweisung). SHA-256 aller Dateien mit Liste in dieser Datei (8 kompilierte Skills, 56 Dateien) stimmen; `god-tier-skills/` und `.claude/skills/` sind für alle 27 Ordner inhaltsgleich.

Update 2026-12-03 (Live-Funktionstest): `god-tdd` und `god-verify` je eine Zeile in SKILL.md (Python-Aufruf: `python3 -B -m unittest`, nie `-I`; `--cmd` als ein String in Anführungszeichen). SKILL.md-Prüfsummen oben an Ort und Stelle ersetzt, übrige Dateien unverändert. SKILL.md god-tdd 94, god-verify 65 Zeilen, Parity 66/66 und 37/37, validate_skill.py PASS. Neu: `scripts/install-hooks.sh` (dritte Skript-Ausnahme, Git-pre-commit-Hook: blockiert Commits, solange `.verify-state.json` aktiv ist und `verify_gate.py check` scheitert; fehlendes Gate oder python3 bei aktivem Zustand blockiert ebenfalls) und optional `sync-global.ps1 -InstallHooks` (ruft das Skript über bash auf, PowerShell-Teil ungetestet, erst `-DryRun`). Grenzen: `git commit --no-verify` und das Löschen der Zustandsdatei umgehen den Hook, ohne Zustandsdatei lässt er alles durch, fremde pre-commit-Hooks werden nur mit `--force` nach Backup ersetzt. Im Wegwerf-Repo getestet: kein Zustand erlaubt, Plan ohne Evidenz blockiert, frische Evidenz erlaubt, Änderung nach Evidenz blockiert, Gate fehlt blockiert, fremder Hook, idempotent, uninstall.

Update 2026-12-10 (Video "Deepak Automates", 5 Performance-Prompts): nur Konzepte in eigenen Worten als Abschnitt Speed-Pass in `god-engineer` (Quelle und aktiv). Kein Code, kein Text übernommen, Funnel (Kommentar-DM) nicht bedient, Ersteller-Konto nicht kontaktiert. Lizenz des Videos unbekannt, daher keine Übernahme von Wortlaut.

Update 2026-12-10 (Eval-Ergebnis, `evals/results/run2`): `token-surgeon` stillgelegt (archive/skills). `god-engineer` und `god-debug` auf Minimal-Trigger reduziert (Prosa und `god-debug/references/` nach `archive/skills/*-prosa`). Die Prüfsummenlisten oben zu `god-debug/references/*` und `SKILL.md` gelten damit nur noch für das Archiv; `god-debug` ist keine Kompilierung von systematic-debugging mehr, sondern Trigger auf `debug_gate.py` (Skript unverändert, Lizenzdatei bleibt).

Update 2026-12-10 (Schritt 2, Baukasten-Umzug): `god-tdd`, `god-debug`, `god-verify` und `god-worktree` sind aus `scripts/kit/skills/<name>/` mit `scripts/kit/rebuild.py` auf den gehärteten Kern gebaut (Reset nur für gültige Zustandsdateien, Steuer-/Bidi-Filter, Längengrenze, `num`-Parser, Sperrdatei mit Heartbeat). Kernänderung: `run_gate(globals_, extra)` für globale Optionen und Handler-Kontext (verify). Befehle der Gates unverändert, Ereignisprotokoll trägt Exit-Codes jetzt im Feld `text`. Tests: tdd 75, debug 84, verify 137, worktree 122; Mutationen: tdd 57, debug 94 (2 begründet äquivalent), verify 128, worktree 128 (alle gefangen bzw. begründet). `god-dispatch`, `god-review-receive`, `god-branch-finish` neu zusammengesetzt (nur Kernänderung), Tests grün. `god-plan` ist zustandslos (Linter, keine Zustandsdatei): kein Kern, aber `clean` (Zl/Zp, Längengrenze, UTF-8-Ersatz) und strenge Zahlen für `--max-steps`/`--max-ratio` aus dem Baukasten übernommen, 142 Tests, 9 Mutationen der neuen Bausteine gefangen. Diese Prüfsummen ersetzen alle früheren Listen der genannten Dateien (SHA-256, relativ zu `<skill>/`):
`god-tdd`:
0c7f9dc99ee0698c2b1fd224a47fa5ee2ab73924c0f12af8609c0ba4dcd9248a  scripts/tdd_gate.py
2db453ad2f97b12bf4b412d93a31c91614f9dddb69bd123eee66ce3d9e771171  scripts/test_tdd_gate.py
`god-debug`:
6d6194513fffad64cb03f37ab2b879c6514e1b102d02e91c51321f11ae8684fe  SKILL.md
37fd2f89b5660a01ff67c5f1dae4532f0adcea24d64ab3d8c732159de3be0cee  scripts/debug_gate.py
e1033fb0f6a503ccd3dce6d6bad0fe68a33834f07e0d801ffcbcd094892793e4  scripts/test_debug_gate.py
`god-verify`:
c578e617c098b280fd13f40f57a28c63e71a2469f5d201599393c0468066997e  scripts/verify_gate.py
d0d7fe6033603245e607418d1d58d3706fa69b851e5128959290e091b7440bb1  scripts/test_verify_gate.py
`god-plan`:
90a17e5bd4cde35ba1f5a51091ddb2c263eaa204fa50a8b5c19348d4cfa23a51  scripts/plan_gate.py
b390342be2f6e7ae84925920d4f465674f5d8d54ae44872b39ee44348df8ce13  scripts/test_plan_gate.py
`god-worktree`:
fa46295ef5335070c631c777df9448f9c04fd6890af222c15369148e608219bb  scripts/worktree_gate.py
7279f776b2c3a110f61ec4b559b71e734423be60635897690e4a400496005ecb  scripts/test_worktree_gate.py
`god-dispatch`:
ded526d20d59a4be80e62729f731c09501c05e0f5c3e79290bc2c6385769fcdc  scripts/dispatch_gate.py
5fedd0b35798b591f591315cb7480831ece4e26222132ea03a8f3986f5fd8f71  scripts/test_dispatch_gate.py
`god-review-receive`:
48d7a3c19c541f7629bade319e66f43d9e1d6d384a7e5a318470d4794d30ca25  scripts/review_gate.py
323fbb352393317ce11305e8dda203859faac011c3d35f4ea1b41e07091490e1  scripts/test_review_gate.py
`god-branch-finish`:
6748e5c6256b6a99b26db8d55b2ef88ee31a918ba5655c1c1ee5938571a29b7c  scripts/branchfinish_gate.py
908253ce2c57e3e7b1077713f10055d7f41accac5392162291b1ef02bafb7441  scripts/test_branchfinish_gate.py
`god-engineer`:
24c3673a6c0c18facb081468ebdc0401729d872c6ad629e73e8edf799e9a4ce6  SKILL.md

Update 2026-12-10 (Ausmisten, Entscheidung Sir): `requesting-code-review`, `god-engineer`, `god-polymath`, `god-researcher`, `god-strategist`, `god-creator`, `god-automator` stillgelegt (archive/skills). Frühere Einträge zu diesen Skills gelten nur noch für das Archiv.

Stand 2026-12-10: `god-secops` und `app-builder` sind nach `archive/skills/` verschoben, `ui-ux-core` ist auf 5 Prüfkriterien gekürzt (Prosa in `archive/skills/ui-ux-core-prosa`). Die Herkunftsangaben oben gelten für die archivierten Fassungen.

2026-12-22: `ui-ux-core` um Design-Festlegung vor Code, Motion-Regeln und UI-Zustände ergänzt. Quelle: von Sir hochgeladener Skill `god-design`, in eigener Formulierung.

2026-12-24 Apex-Upgrade (Auftrag Sir): `god-design-system`, `god-motion`, `god-visual-qa` sind Eigenentwicklungen ohne Fremdtext. `visual_check.js` nutzt ein bereits lokal vorhandenes Playwright (Apache-2.0), nichts wird installiert oder mitgeliefert. SHA-256 der Skripte:
```
994cb2fa5ef0196342c0713b36ae51874eacfa9d293cd452bcdc40e88d4f4f07  god-design-system/scripts/design_gate.py
f7d053b7e7f4f5cbe1e56fb35888f05ae9e2d97ca6d6a756bf1d148d18cea4ee  god-design-system/scripts/test_design_gate.py
0dbe17f9caabd61b60864d0ac7277574f42d6d64dd079b7e63b8d2451c8d5133  god-visual-qa/scripts/visual_check.js
8eff78508888f1cfc598aff1444291ea7b7f9840eddc4bae21ca0cffa1fe0a44  god-visual-qa/scripts/test_visual_check.js
```
