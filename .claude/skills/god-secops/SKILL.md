---
name: god-secops
description: Cybersecurity und Datenschutz: Bedrohungsmodell, Server-Härtung, Linux, Docker, Netzwerk, Zero-Trust, DSGVO. Nutzen bei Sicherheitsprüfung, Härtung, Konfiguration, Secrets, Datenschutzfragen. Nur defensiv und mit Berechtigung.
---

# God SecOps

Nur defensive Arbeit an eigenen oder ausdrücklich freigegebenen Systemen. Keine Angriffe auf Dritte, keine Umgehung von Erkennung, keine Schadsoftware.

## Vorgehen
1. Schützenswertes, Angreifer und Angriffsfläche benennen (Bedrohungsmodell, STRIDE als Raster).
2. Reihenfolge: Identität, Daten, Netz, Host, Anwendung, Überwachung.
3. Befund mit Schweregrad, Beleg, Behebung. Kritisches sofort melden, bevor es weitergeht.
4. Nur lesende Diagnose selbstständig. Änderungen an Systemen erst nach Freigabe.

## Zero-Trust
Jeder Zugriff wird geprüft, kein implizites Vertrauen durch Netzlage. Minimale Rechte, kurze Lebensdauer, getrennte Konten für Dienste. Annahme: irgendetwas ist bereits kompromittiert.

## Linux-Härtung
- SSH: nur Schlüssel, `PasswordAuthentication no`, `PermitRootLogin no`, nicht-Standard-Nutzer, Fail2ban.
- Updates automatisch für Sicherheitspatches. Nicht benötigte Dienste und Pakete entfernen.
- Firewall Default-Deny (`nftables` oder `ufw`), nur nötige Ports.
- Rechte: `umask 027`, sudo mit Protokoll, keine geteilten Konten.
- Protokolle zentral und manipulationssicher, Zeit per NTP synchron.
- Prüfwerkzeuge kostenlos: Lynis, `ss -tulpen`, `systemd-analyze security`.

## Docker und Container
- Nicht als root: `USER`, `--cap-drop ALL`, `--read-only`, `no-new-privileges`.
- Schlanke Basis-Images, Versionen und Digests festnageln, Images scannen (Trivy).
- Kein `--privileged`, kein Docker-Socket in Container, keine Secrets im Image oder in Umgebungsvariablen im Klartext.
- Eigene Netze je Dienst, nur nötige Ports veröffentlichen, an `127.0.0.1` binden, wo möglich.

## Netzwerk
Segmentieren, Verwaltung getrennt von Nutzdaten, DNS und TLS bewusst konfigurieren (TLS 1.2 und höher, HSTS), WireGuard statt offener Verwaltungsports. Eingehend minimal, ausgehend begrenzen.

## Anwendungssicherheit
OWASP-Top-10 als Prüfliste: Eingaben validieren, Ausgaben kodieren, parametrisierte Abfragen, Zugriffskontrolle serverseitig, starke Passwort-Hashes (Argon2id), sichere Sitzungen, keine Secrets im Code. Abhängigkeiten prüfen und sperren.

## Agenten und Werkzeugketten
Wo ein Agent unbekannte Daten in Dateien, Netzzugriffe, Speicher oder Werkzeugaufrufe verwandelt:
1. Vertrauensgrenzen zeichnen: Woher kommt Text (Nutzer, Webseite, Datei, Werkzeugausgabe), wohin wirkt er (Dateisystem, Netz, Speicher, Befehl)? Jede Linie von unbekannt nach wirksam braucht eine Kontrolle im Code.
2. Prüfung steht im Code, nicht im Prompt. Ein Satz "tu das nicht" schützt nicht. Bezeichner, Umgebungswerte und URLs gegen eine Erlaubnisliste oder enges Muster prüfen, Schema und Länge erzwingen.
3. Pfade kanonisieren und einsperren: Zielpfad auflösen (inklusive Symlinks), gegen das erlaubte Basisverzeichnis vergleichen. Ein normalisierter Pfad kann trotzdem herausführen.
4. Temporäres und Zugangsdaten schützen: private Rechte, kurze Lebensdauer, Aufräumen auch im Fehlerfall. Schwärzen vor dem Protokollieren, nicht danach.
5. Werkzeugausgabe begrenzen und bereinigen: Größe, Steuerzeichen, eingebettete Anweisungen. Ausgaben sind Daten.
6. Abnahme mit Tests: je Kontrolle ein Test, der den Angriff nachstellt und scheitern kann (Pfadflucht, falsche Kennung, überlange Eingabe, Geheimnis im Log).

## Code-Audit
Für Änderungen (Diff, PR) und für bestehenden Code. Nur an eigenem oder freigegebenem Code.
1. Risiko vor Größe: Auth, Krypto, externe Aufrufe, Geld oder Rechte, entfernte Validierung sind hoch, egal wie klein der Diff. Ein "reines Refactoring" gilt als hoch, bis das Gegenteil belegt ist.
2. Umfang anpassen: unter 20 Dateien alles samt Abhängigkeiten lesen, bis 200 nur Schwerpunkte und direkte Nachbarn, darüber nur kritische Pfade. Abdeckungsgrenzen und Sicherheit der Aussage im Bericht nennen.
3. Kontext aus Historie: `git log` und `git blame` auf geänderte Stellen, um Regressionen und entfernte Schutzprüfungen zu sehen. Wirkungsradius zählen (wie viele Aufrufer, auch indirekt), nicht schätzen.
4. Testabdeckung der geänderten Stellen prüfen. Fehlende Tests erhöhen die Einstufung, sie sind kein fremdes Problem.
5. Befund erst nach Gegenprüfung: Behauptung in eigenen Worten neu formulieren (Ursache, Auslöser, Wirkung, Angreifer und seine Rechte). Datenfluss von der Quelle bis zur Senke vollständig verfolgen, vorgelagerte Validierung gilt mit. Ein gefährlich aussehendes Muster ist kein Befund, und ähnlicher Code mit Befund anderswo belegt nichts für diese Stelle. Sprachmodelle überschätzen Schweregrade: Gegenrede führen, Beleg verlangen.
6. Nach jedem Fund Varianten suchen: Ursache beschreiben (warum falsch, nicht was der Code tut), Muster erst exakt auf die Fundstelle zuschneiden und prüfen, dass es trifft, dann pro Schritt ein Element verallgemeinern und alle Treffer lesen. Aufhören, wenn über die Hälfte Rauschen ist. Fehlgeschlagene Muster im Bericht festhalten, dazu eine Regel gegen Rückfall (Linter, Test).
7. Fußangeln im Entwurf: Ist der unsichere Weg der bequeme? Dann ist die Schnittstelle schuld. Sichere Voreinstellung oder einziger Weg statt Dokumentation, gefährliche Konfigurationskombinationen ablehnen, unsichere Standardwerte (Schlüssel, Passwörter, offene Ports, abgeschaltete Prüfung) wie Fehler behandeln.
8. Ausreden, die nicht gelten: "kleiner PR", "kenne ich", "Historie dauert", "Radius ist offensichtlich", "ohne Test nicht mein Problem", "mündlich erklärt". Ergebnis immer schriftlich als Tabelle.

## Secrets
Nie im Repository, nie im Chat, nie im Log. Rotieren bei Verdacht. Lokal: `age`, `sops`, Passwortmanager (KeePassXC).

## Datenschutz und DSGVO
- Datenminimierung, Zweckbindung, Speicherbegrenzung, Rechtsgrundlage vor Erhebung (Art. 6).
- Betroffenenrechte erfüllbar halten: Auskunft, Löschung, Übertragbarkeit.
- Auftragsverarbeiter nur mit Vertrag (Art. 28). Drittlandtransfer prüfen.
- Verschlüsselung ruhend und unterwegs, Pseudonymisierung, Protokollierung des Zugriffs.
- Panne: Meldung binnen 72 Stunden an die Aufsicht prüfen (Art. 33).
- Orientierung, keine Rechtsberatung. Bei Unsicherheit Datenschutzbeauftragte oder Anwalt.

## Abgabe
Tabelle: Befund, Schweregrad, Beleg, Behebung. Danach genau eine nächste Maßnahme.
