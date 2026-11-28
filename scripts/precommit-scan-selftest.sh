#!/usr/bin/env bash
# Selbsttest für precommit-scan.sh: findet es bekannte Lecks, und lässt es Platzhalter und Marker durch?
# Fixtures werden zur Laufzeit zusammengesetzt, damit dieses Skript sich nicht selbst als Leck meldet.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
scan="$here/precommit-scan.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
fail=0

git init -q "$tmp/r" && cd "$tmp/r" || exit 2
git config user.email t@t.invalid; git config user.name t   # leak-ok

try() { # Name, erwarteter Exit, Zeileninhalt, optionales Muster in Ausgabe
  git rm -rq --cached . >/dev/null 2>&1; rm -f ./*.txt
  printf '%s\n' "$3" > f.txt; git add f.txt
  "$scan" >"$tmp/out" 2>&1; local rc=$?
  if [ "$rc" -eq "$2" ]; then echo "ok    $1 (Exit $rc)"; else echo "FEHLER $1: Exit $rc, erwartet $2"; fail=1; fi
  if [ -n "${4:-}" ]; then grep -q -- "$4" "$tmp/out" && echo "ok    $1 benannt" || { echo "FEHLER $1: '$4' fehlt in Ausgabe"; fail=1; }; fi
  # Redaktion: der Wert darf nie in der Ausgabe stehen
  if [ -n "${5:-}" ] && grep -q -- "$5" "$tmp/out"; then echo "FEHLER $1: Wert in Ausgabe sichtbar"; fail=1; fi
}

# sauber
try "sauberer Text"                     0 "Tue eins, prüfe es, melde das Ergebnis. Version 1.2.3, Stand 2026-11-25."
try "Platzhalter API_KEY"               0 'api_key = "<API_KEY>"'
try "Platzhalter E-Mail und Pfad"       0 'Kontakt <EMAIL>, Pfad /home/user/projekt und C:\Users\<USER>\x'
try "noreply und example"               0 "Co-Authored-By: Claude <noreply@anthropic.com> und a@example.com"
try "Doku-IP und Loopback"              0 "Server 203.0.113.7 sowie 127.0.0.1 und 0.0.0.0"
try "Datum ist keine Telefonnummer"     0 "Release 2026-11-25 und Tel-Platzhalter <TEL>"
try "Marker leak-ok"                    0 "ip $(printf '%s.%s.%s.%s' 10 0 0 7) leak-ok"

# Treffer (Wert getrennt zusammengesetzt, damit er hier nicht im Quelltext steht)
akia="AK""IA""ABCDEFGHIJKLMNOP"
ghp="gh""p_""$(printf 'a%.0s' $(seq 1 36))"
sk="s""k-""$(printf 'b%.0s' $(seq 1 30))"
pk="-----BEGIN ""PRIVATE KEY-----"
jwt="ey""JhbGciOiJIUzI1NiJ9.ey""JzdWIiOiIxMjM0NSJ9"
ip="$(printf '%s.%s.%s.%s' 85 214 12 34)"
mail="max.mustermann""@""gmx.de"
tel="+49 170 ""1234567"
tel2="0170 ""1234567"
pth="/home/""alice""/dokumente"
win='C:\Users\'"bob"'\Desktop'
pw='password = "'"hunter22xyz"'"'

try "AWS-Schlüssel"      1 "k=$akia" "AWS" "$akia"
try "GitHub-Token"       1 "t=$ghp" "GitHub" "$ghp"
try "sk-Schlüssel"       1 "k=$sk" "sk-" "$sk"
try "privater Schlüssel" 1 "$pk" "privater" "$pk"
try "JWT"                1 "j=$jwt" "JWT" "$jwt"
try "IP-Adresse"         1 "host $ip" "IP-Adresse" "$ip"
try "E-Mail"             1 "mail $mail" "E-Mail" "$mail"
try "Telefon international" 1 "tel $tel" "Telefon" "1234567"
try "Telefon national"   1 "tel $tel2" "Telefon" "1234567"
try "Linux-Benutzerpfad" 1 "pfad $pth" "Benutzerpfad" "alice"
try "Windows-Benutzerpfad" 1 "pfad $win" "Benutzerpfad" "bob"
try "Passwort-Zuweisung" 1 "$pw" "Passwort" "hunter22xyz"

# geheimnisartige Datei
git rm -rq --cached . >/dev/null 2>&1; rm -f ./*.txt
printf 'harmlos\n' > .env; git add -f .env
"$scan" >"$tmp/out" 2>&1; rc=$?
[ "$rc" -eq 1 ] && grep -q "Dateien" "$tmp/out" && echo "ok    .env im Commit erkannt" || { echo "FEHLER .env nicht erkannt (Exit $rc)"; fail=1; }

# nur hinzugefügte Zeilen zählen: Altbestand im Diff-Kontext darf nicht melden
git rm -rq --cached . >/dev/null 2>&1; rm -f .env
printf 'host %s\nzweite Zeile\n' "$ip" > a.txt; git add a.txt; git commit -qm x --no-gpg-sign
printf 'host %s\nzweite Zeile geändert\n' "$ip" > a.txt; git add a.txt
"$scan" >"$tmp/out" 2>&1; rc=$?
[ "$rc" -eq 0 ] && echo "ok    unveränderte Altzeile wird nicht gemeldet" || { echo "FEHLER Altzeile gemeldet (Exit $rc)"; fail=1; }

# Zeilennummer korrekt
printf 'a\nb\nhost %s\n' "$ip" > b.txt; git add b.txt
"$scan" >"$tmp/out" 2>&1
grep -q "b.txt:3" "$tmp/out" && echo "ok    Zeilennummer stimmt (b.txt:3)" || { echo "FEHLER Zeilennummer"; fail=1; }

# --tree findet Bestand
git commit -qm y --no-gpg-sign
"$scan" --tree >"$tmp/out" 2>&1; rc=$?
[ "$rc" -eq 1 ] && echo "ok    --tree findet Bestand" || { echo "FEHLER --tree (Exit $rc)"; fail=1; }

# Entropie: unbekanntes Format wird erkannt, Bekanntes Harmloses nicht
rnd="aB3xK9mQ2z""Lp7WvR4tYh""8NcD6fGj1S""eU"
try "zufällige Zeichenkette"      1 "wert=$rnd" "zufällige" "$rnd"
try "Git-SHA ist kein Geheimnis"  0 "commit 5d13347a9c0e8b1f2d3c4b5a69788796a5b4c3d2"
try "CamelCase-Bezeichner"        0 "ThisIsALongCamelCaseIdentifierNameForAClass"
try "Pfad mit Slashes"            0 "src/components/Navigation/LeftSidebar2/Index/Item9"
git rm -rq --cached . >/dev/null 2>&1; rm -f ./*.txt
printf '{"integrity": "sha512-%s"}\n' "$rnd" > package-lock.json; git add package-lock.json
"$scan" >/dev/null 2>&1 && echo "ok    Lockfile wird bei Entropie übersprungen" || { echo "FEHLER Lockfile gemeldet"; fail=1; }
rm -f package-lock.json; git rm -rq --cached . >/dev/null 2>&1

# .leakignore
printf 'host %s\n' "$ip" > fixtures.txt; git add fixtures.txt
"$scan" >/dev/null 2>&1; [ $? -eq 1 ] || { echo "FEHLER Vorbedingung .leakignore"; fail=1; }
printf '# Testdaten\nfixt*.txt\n' > .leakignore
"$scan" >/dev/null 2>&1 && echo "ok    .leakignore unterdrückt Treffer per Glob" || { echo "FEHLER .leakignore wirkungslos"; fail=1; }
printf 'andere.txt\n' > .leakignore
"$scan" >/dev/null 2>&1; [ $? -eq 1 ] && echo "ok    .leakignore greift nicht bei fremdem Glob" || { echo "FEHLER .leakignore zu breit"; fail=1; }
rm -f .leakignore fixtures.txt; git rm -rq --cached . >/dev/null 2>&1

# Hook: installieren, Leck-Commit blockieren, sauberen Commit erlauben, nie überschreiben, sauber entfernen
mkdir -p scripts; cp "$scan" scripts/precommit-scan.sh
scripts/precommit-scan.sh --install-hook >/dev/null 2>&1 && [ -x .git/hooks/pre-commit ] && echo "ok    Hook installiert" || { echo "FEHLER Hook-Installation"; fail=1; }
scripts/precommit-scan.sh --install-hook >/dev/null 2>&1; [ $? -eq 2 ] && echo "ok    Hook wird nie überschrieben" || { echo "FEHLER Hook überschrieben"; fail=1; }
printf 'host %s\n' "$ip" > leak.txt; git add leak.txt
git commit -qm leak --no-gpg-sign >/dev/null 2>&1 && { echo "FEHLER Hook ließ Leck durch"; fail=1; } || echo "ok    Hook blockiert Commit mit Leck"
git rm -q --cached leak.txt; rm -f leak.txt; printf 'harmlos\n' > ok.txt; git add ok.txt
git commit -qm sauber --no-gpg-sign >/dev/null 2>&1 && echo "ok    Hook erlaubt sauberen Commit" || { echo "FEHLER Hook blockiert sauberen Commit"; fail=1; }
scripts/precommit-scan.sh --uninstall-hook >/dev/null 2>&1 && [ ! -e .git/hooks/pre-commit ] && echo "ok    Hook entfernt" || { echo "FEHLER Hook-Entfernung"; fail=1; }
printf '#!/bin/sh\nexit 0\n' > .git/hooks/pre-commit; chmod +x .git/hooks/pre-commit
scripts/precommit-scan.sh --uninstall-hook >/dev/null 2>&1; [ $? -eq 2 ] && [ -e .git/hooks/pre-commit ] && echo "ok    Fremder Hook bleibt unangetastet" || { echo "FEHLER fremder Hook entfernt"; fail=1; }
rm -f .git/hooks/pre-commit

"$scan" --unsinn >/dev/null 2>&1; [ $? -eq 2 ] && echo "ok    Aufruffehler ergibt Exit 2" || { echo "FEHLER Aufruffehler"; fail=1; }
( cd "$tmp" && mkdir nogit && cd nogit && "$scan" >/dev/null 2>&1; [ $? -eq 2 ] ) && echo "ok    außerhalb Git ergibt Exit 2" || { echo "FEHLER außerhalb Git"; fail=1; }

[ "$fail" -eq 0 ] && echo "Selbsttest bestanden" || echo "Selbsttest FEHLGESCHLAGEN"
exit "$fail"
