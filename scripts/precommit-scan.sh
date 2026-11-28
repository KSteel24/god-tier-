#!/usr/bin/env bash
# precommit-scan.sh: Zero-Data-Leak-Prüfung vor dem Commit (setzt die Pflicht aus CLAUDE.md um).
# Prüft nur HINZUGEFÜGTE Zeilen des Staged-Diffs auf Geheimnisse, IP-Adressen, E-Mails,
# Telefonnummern, lokale Benutzerpfade und geheimnisartige Dateinamen.
# Nur git + awk, kein Netz, schreibt nichts, gibt NIE den gefundenen Wert aus (nur Datei:Zeile und Regel).
# Aufruf:  scripts/precommit-scan.sh            Staged-Diff (vor git commit)
#          scripts/precommit-scan.sh --tree     alle versionierten Dateien (Audit des Bestands)
#          scripts/precommit-scan.sh --install-hook    Commit ohne grünen Scan blockieren (freiwillig, nur lokal in .git)
#          scripts/precommit-scan.sh --uninstall-hook  nur den eigenen Hook wieder entfernen
# Erkennung: bekannte Formate (Regeln) plus unbekannte Geheimnisse (hohe Zufälligkeit, Entropie).
# Ausnahmen: Marker "leak-ok" in der Zeile, oder Datei-Glob in .leakignore (eine Zeile je Muster, # = Kommentar).
# Exit:    0 = sauber, 1 = Treffer (beheben, nicht committen), 2 = Aufruffehler.
set -u
export LC_ALL=C

mode="${1:-staged}"
case "$mode" in
  staged|--staged) mode=staged ;;
  --tree) mode=tree ;;
  --install-hook|--uninstall-hook) ;;
  *) echo "Aufruf: $0 [--staged|--tree|--install-hook|--uninstall-hook]" >&2; exit 2 ;;
esac
git rev-parse --git-dir >/dev/null 2>&1 || { echo "Fehler: kein Git-Repository" >&2; exit 2; }
root="$(git rev-parse --show-toplevel)"

hook_marker="# precommit-scan.sh (god-tier)"
if [ "$mode" = --install-hook ] || [ "$mode" = --uninstall-hook ]; then
  hook="$(git rev-parse --git-path hooks)/pre-commit"
  if [ "$mode" = --install-hook ]; then
    [ -e "$hook" ] && { echo "Abbruch: $hook existiert bereits (wird nie überschrieben)" >&2; exit 2; }
    mkdir -p "$(dirname "$hook")"
    printf '#!/bin/sh\n%s\nexec "$(git rev-parse --show-toplevel)/scripts/precommit-scan.sh"\n' "$hook_marker" > "$hook"
    chmod +x "$hook"; echo "Hook installiert: Commits mit Treffern werden blockiert (Umgehen nur bewusst mit git commit --no-verify)."
  else
    [ -e "$hook" ] && grep -qF "$hook_marker" "$hook" || { echo "Kein eigener Hook vorhanden, nichts entfernt." >&2; exit 2; }
    rm -f "$hook"; echo "Hook entfernt."
  fi
  exit 0
fi

# Strom normalisieren: DATEI<TAB>ZEILE<TAB>TEXT
stream() {
  if [ "$mode" = staged ]; then
    git -c core.quotepath=off diff --cached -U0 --no-color --no-ext-diff --no-renames --diff-filter=ACMR |
    awk '
      /^\+\+\+ / { f=$0; sub(/^\+\+\+ /,"",f); gsub(/^"|"$/,"",f); sub(/^b\//,"",f); next }
      /^--- /    { next }
      /^@@ /     { h=$3; sub(/^\+/,"",h); sub(/,.*/,"",h); ln=h+0; next }
      /^\+/      { printf "%s\t%d\t%s\n", f, ln, substr($0,2); ln++ }'
  else
    git -c core.quotepath=off grep -nI --no-color '' -- . |
    awk '{ i=index($0,":"); f=substr($0,1,i-1); r=substr($0,i+1);
           j=index(r,":"); printf "%s\t%d\t%s\n", f, substr(r,1,j-1), substr(r,j+1) }'
  fi
}

# Dateinamen, die nie in ein Repository gehören
names() {
  if [ "$mode" = staged ]; then git -c core.quotepath=off diff --cached --name-only --diff-filter=ACMR
  else git -c core.quotepath=off ls-files; fi
}
bad_names=$(names | grep -Ei '(^|/)(\.env(\..*)?|id_rsa.*|id_ed25519.*|\.credentials\.json|\.npmrc|\.netrc|\.pypirc|\.git-credentials)$|\.(pem|key|p12|pfx)$' || true)

findings=$(stream | awk -F'\t' '
function hit(rule) { k=f SUBSEP ln SUBSEP rule; if (!(k in seen)) { seen[k]=1; n++; printf "  %s:%s  [%s]\n", f, ln, rule } }
function digits(s,  t) { t=s; gsub(/[^0-9]/,"",t); return length(t) }
function entropy(s,  i, c, n, e, p, cnt) { n=length(s); delete cnt; for (i=1;i<=n;i++) cnt[substr(s,i,1)]++; e=0; for (c in cnt) { p=cnt[c]/n; e-=p*log(p)/log(2) } return e }
function placeholder(s) { return (s ~ /^[<%${]/ || s ~ /^(user|username|name|you|me|public|default|shared|runner|ubuntu)$/) }
{
  f=$1; ln=$2; line=substr($0, length($1)+length($2)+3)
  if (line ~ /leak-ok/) next
  low=tolower(line)

  # --- Geheimnisse ---
  if (line ~ /-----BEGIN [A-Z ]*PRIVATE KEY-----/)                       hit("privater Schlüssel")
  if (line ~ /AKIA[0-9A-Z]{16}/)                                          hit("AWS-Zugangsschlüssel")
  if (line ~ /gh[pousr]_[A-Za-z0-9]{30}[A-Za-z0-9]*/ || line ~ /github_pat_[A-Za-z0-9_]{20}[A-Za-z0-9_]*/) hit("GitHub-Token")
  if (line ~ /sk-[A-Za-z0-9_-]{20}[A-Za-z0-9_-]*/)                                     hit("API-Schlüssel (sk-...)")
  if (line ~ /xox[baprs]-[A-Za-z0-9-]{10}[A-Za-z0-9-]*/)                              hit("Slack-Token")
  if (line ~ /eyJ[A-Za-z0-9_-]{10}[A-Za-z0-9_-]*\.eyJ[A-Za-z0-9_-]{5}[A-Za-z0-9_-]*/)               hit("JWT")
  if (low ~ /bearer [a-z0-9._~+\/=-]{24}[a-z0-9._~+\/=-]*/)                               hit("Bearer-Token")
  if (match(low, /(password|passwd|pwd|secret|token|api[_-]?key|apikey|auth)[a-z0-9_]*["\047]?[ ]*[:=][ ]*["\047][^"\047<>$ {}()]{8}[^"\047<>$ {}()]*["\047]/)) {
    v=substr(low,RSTART,RLENGTH)
    if (v !~ /(changeme|example|placeholder|xxxx|your[_-]|dummy|redacted)/) hit("Zuweisung Passwort/Token/Schlüssel")
  }

  # --- unbekannte Geheimnisse: lange, zufällig wirkende Zeichenkette (Groß, Klein, Ziffer, Entropie >= 4.2 Bit/Zeichen) ---
  if (f !~ /(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|\.lock|\.min\.js|\.map|\.svg)$/) {
    rest=line
    while (match(rest, /[A-Za-z0-9+\/=_-]{24}[A-Za-z0-9+\/=_-]*/)) {
      tok=substr(rest,RSTART,RLENGTH); rest=substr(rest,RSTART+RLENGTH)
      if (tok ~ /[A-Z]/ && tok ~ /[a-z]/ && tok ~ /[0-9]/ && gsub(/\//,"/",tok) < 2 && entropy(tok) >= 4.2) hit("zufällige Zeichenkette (mögliches Geheimnis)")
    }
  }

  # --- IPv4 ---
  rest=line
  while (match(rest, /(^|[^0-9.])[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+([^0-9]|$)/)) {
    tok=substr(rest,RSTART,RLENGTH); rest=substr(rest,RSTART+RLENGTH-1)
    sub(/^[^0-9]/,"",tok); sub(/[^0-9]$/,"",tok)
    split(tok,o,"."); ok=1
    for (i=1;i<=4;i++) if (o[i]+0>255 || length(o[i])>3) ok=0
    if (ok && tok !~ /^(0\.0\.0\.0|127\.|255\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)/) hit("IP-Adresse")
  }

  # --- E-Mail ---
  rest=line
  while (match(rest, /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z][A-Za-z]+/)) {
    tok=tolower(substr(rest,RSTART,RLENGTH)); rest=substr(rest,RSTART+RLENGTH)
    if (tok ~ /(^|[^a-z])no-?reply@/ || tok ~ /@users\.noreply\.github\.com$/ || tok ~ /@(example\.(com|org|net)|localhost)$/ || tok ~ /\.(png|jpe?g|gif|svg|webp|css|js|mjs|json|ico)$/) continue
    hit("E-Mail-Adresse")
  }

  # --- Telefonnummer (international +CC oder deutsch national mit Trenner), mind. 9 Ziffern ---
  rest=line
  while (match(rest, /(^|[^0-9A-Za-z])\+[1-9][0-9 ()\/.-]{7}[0-9 ()\/.-]*[0-9]/)) {
    tok=substr(rest,RSTART,RLENGTH); rest=substr(rest,RSTART+RLENGTH)
    if (digits(tok)>=9) hit("Telefonnummer")
  }
  rest=line
  while (match(rest, /(^|[^0-9A-Za-z])0[1-9][0-9]{1,4}[ \/-][0-9][0-9 \/-]{3}[0-9 \/-]*[0-9]/)) {
    tok=substr(rest,RSTART,RLENGTH); rest=substr(rest,RSTART+RLENGTH)
    if (digits(tok)>=9 && tok !~ /[0-9]{4}-[0-9]{2}-[0-9]{2}/) hit("Telefonnummer")
  }

  # --- lokale Benutzerpfade ---
  rest=line
  while (match(rest, /(\/home\/|\/Users\/|[A-Za-z]:[\\\/]Users[\\\/])[^\/\\ "\047<>:*?|]+/)) {
    tok=substr(rest,RSTART,RLENGTH); rest=substr(rest,RSTART+RLENGTH)
    sub(/^.*[\/\\]/,"",tok)
    if (!placeholder(tolower(tok))) hit("lokaler Benutzerpfad")
  }
}
END { exit (n>0) }' ; echo "rc=$?")
rc="${findings##*rc=}"
findings="${findings%rc=*}"

# .leakignore: Treffer in Dateien entfernen, die einem Glob entsprechen
if [ -f "$root/.leakignore" ] && [ -n "$findings" ]; then
  kept=""
  while IFS= read -r l; do
    [ -z "$l" ] && continue
    file="${l#  }"; file="${file%%:*}"; skip=0
    while IFS= read -r g; do
      case "$g" in ''|'#'*) continue ;; esac
      # shellcheck disable=SC2254
      case "$file" in $g) skip=1; break ;; esac
    done < "$root/.leakignore"
    [ "$skip" -eq 0 ] && kept="$kept$l"$'\n'
  done <<EOF
$findings
EOF
  findings="$kept"; rc=0; [ -n "$findings" ] && rc=1
fi

total=0
if [ -n "$bad_names" ]; then
  total=1
  printf '\n[TREFFER] Geheimnisartige Dateien im Commit\n'
  printf '%s\n' "$bad_names" | sed 's/^/  /'
fi
if [ "$rc" = 1 ]; then
  total=1
  printf '\n[TREFFER] Verdächtige Zeilen (Wert bewusst nicht angezeigt)\n%s' "$findings"
fi

echo
if [ "$total" -eq 0 ]; then
  echo "precommit-scan: sauber ($mode)"
  exit 0
fi
echo "precommit-scan: Treffer ($mode). Nicht committen. Wert entfernen, durch Platzhalter wie <API_KEY> ersetzen oder bewusst mit 'leak-ok' markieren."
exit 1
