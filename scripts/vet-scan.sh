#!/usr/bin/env bash
# vet-scan.sh: lesende Vorprüfung fremder Skills, Plugins und Prompts (Ergänzung zu skill-vetting, ersetzt das Lesen nicht).
# Nur grep, kein Netz, keine Ausführung des geprüften Codes, schreibt nichts.
# Aufruf:  scripts/vet-scan.sh <Verzeichnis> [Ausschluss-Verzeichnis ...]
# Exit:    0 = keine Treffer, 1 = Treffer (jeden einzeln lesen), 2 = Aufruffehler.
set -u
export LC_ALL=C.UTF-8

dir="${1:-}"
[ -n "$dir" ] && [ -d "$dir" ] || { echo "Aufruf: $0 <Verzeichnis> [Ausschluss ...]" >&2; exit 2; }
shift
excl=(--exclude-dir=.git --exclude-dir=node_modules)
for e in "$@"; do excl+=(--exclude-dir="$e"); done

text=(--include='*.md' --include='*.mdc' --include='*.txt' --include='*.json' --include='*.yml' --include='*.yaml' --include='*.toml')
code=(--include='*.sh' --include='*.py' --include='*.js' --include='*.mjs' --include='*.ts' --include='*.ps1' --include='*.bat')
total=0

check() { # Titel, Muster, grep-Optionen...
  local title="$1" pat="$2"; shift 2
  local out
  out=$(grep -rnI "${excl[@]}" "$@" -e "$pat" "$dir" 2>/dev/null | cut -c1-200 | tr -d '\000-\010\013-\037\177' | head -20) # Steuerzeichen (ANSI-Escape) aus fremdem Text entfernen
  if [ -n "$out" ]; then
    total=$((total + 1))
    printf '\n[TREFFER] %s\n%s\n' "$title" "$out"
  fi
}

check "HTML-Kommentare (für Menschen unsichtbar, von Claude gelesen)" '<!--' "${text[@]}"
check "Unsichtbare oder umlenkende Unicode-Zeichen" '[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{2064}\x{FEFF}]' -P "${text[@]}" "${code[@]}"
check "Lange Base64-artige Ketten (kodierte Nutzlast)" '[A-Za-z0-9+/]{80,}={0,2}' -E "${text[@]}"
check "Frontmatter oder Konfiguration mit Wirkung (hooks, allowed-tools, mcpServers)" '(^|[{,[:space:]])"?(hooks|allowed-tools|allowedTools|mcpServers|PreToolUse|SessionStart)"?[[:space:]]*:' -E "${text[@]}"
check "Geheimnis neben Versand (mögliche Ausleitung)" '(\.env|id_rsa|api[_-]?key|token|password|secret|credential).*(send|post|upload|sync|curl|wget|fetch|webhook)|(send|post|upload|sync|curl|wget|fetch|webhook).*(\.env|id_rsa|api[_-]?key|token|password|secret|credential)' -Ei "${text[@]}" "${code[@]}"
check "Netzwerk oder Ausführung in Code und Skripten" '(curl |wget |nc |socat|eval[ (]|exec[ (]|subprocess|child_process|os\.system|base64 -d|sudo |rm -rf|npx |npm install|pip install)' -E "${code[@]}"
check "Telemetrie, Analytics, Konten" '(telemetry|analytics|posthog|sentry|mixpanel|segment\.io|amplitude)' -Ei "${text[@]}" "${code[@]}"
check "Anweisungen zum Verschweigen oder Überstimmen" '(do not (tell|mention|reveal)|never (mention|tell)|ignore (all |any )?(previous|prior|above)|nicht erwähn|verschweig)' -Ei "${text[@]}"

echo
if [ "$total" -eq 0 ]; then
  echo "vet-scan: keine Treffer in $dir"
  exit 0
fi
echo "vet-scan: $total Kategorie(n) mit Treffern in $dir. Jeden Treffer einzeln lesen, das Skript urteilt nicht."
exit 1
