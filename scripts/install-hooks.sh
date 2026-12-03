#!/usr/bin/env bash
# Installiert einen Git-pre-commit-Hook, der `verify_gate.py check` erzwingt, sobald ein
# Verify-Gate-Zustand (.verify-state.json im Repo-Stamm) aktiv ist. Lokal, ohne Netz, ohne Telemetrie.
# Aufruf: scripts/install-hooks.sh [--uninstall] [--force]
# Grenzen (Selbstauskunft): `git commit --no-verify` und das Löschen der Zustandsdatei umgehen den Hook.
# Ohne Zustandsdatei lässt der Hook jeden Commit durch. Fremde pre-commit-Hooks bleiben unberührt (--force: Backup, dann ersetzen).
set -eu
MARK="# god-verify-hook v1"
mode=install; force=0
for a in "$@"; do
  case "$a" in
    --uninstall) mode=uninstall ;;
    --force) force=1 ;;
    *) echo "Aufruf: $0 [--uninstall] [--force]" >&2; exit 2 ;;
  esac
done
top="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "FEHLER: kein Git-Repo." >&2; exit 2; }
hdir="$(git -C "$top" rev-parse --path-format=absolute --git-path hooks)"
hook="$hdir/pre-commit"

if [ "$mode" = uninstall ]; then
  if [ -f "$hook" ] && grep -qF "$MARK" "$hook"; then rm -f -- "$hook"; echo "Hook entfernt."; else echo "Kein god-verify-Hook vorhanden."; fi
  exit 0
fi

if [ -e "$hook" ] && ! grep -qF "$MARK" "$hook"; then
  if [ "$force" -ne 1 ]; then echo "FEHLER: fremder pre-commit-Hook vorhanden ($hook). Mit --force wird er nach .bak gesichert und ersetzt." >&2; exit 1; fi
  cp -- "$hook" "$hook.bak"; echo "Backup: $hook.bak"
fi
mkdir -p -- "$hdir"
cat > "$hook" <<'HOOK'
#!/bin/sh
# god-verify-hook v1
top="$(git rev-parse --show-toplevel)" || exit 1
state="$top/.verify-state.json"
[ -e "$state" ] || exit 0
gate="$top/.claude/skills/god-verify/scripts/verify_gate.py"
if [ ! -f "$gate" ] || ! command -v python3 >/dev/null 2>&1; then
  echo "pre-commit BLOCKIERT: Verify-Zustand aktiv, aber verify_gate.py oder python3 fehlt." >&2; exit 1
fi
if ! python3 -B -I "$gate" --root "$top" --state "$state" check; then
  echo "pre-commit BLOCKIERT: god-verify check nicht bestanden. Erst begin, Prüfbefehl, evidence." >&2; exit 1
fi
HOOK
chmod 755 -- "$hook"
echo "Hook installiert: $hook"
