#!/usr/bin/env bash
# Erzeugt die eingebaute Weltkarte (Zoom 0 bis 4, rund 6 MB) in waypoint/public/world-z4.pmtiles.
# Braucht das Programm go-pmtiles oder pmtiles (go install github.com/protomaps/go-pmtiles@latest).
# Aufruf: PMTILES=/pfad/zu/go-pmtiles waypoint/tools/make-world.sh 20261207
set -euo pipefail
BUILD="${1:?Build-Datum angeben, zum Beispiel 20261207}"
OUT="$(dirname "$0")/../public/world-z4.pmtiles"
mkdir -p "$(dirname "$OUT")"
"${PMTILES:-pmtiles}" extract "https://build.protomaps.com/${BUILD}.pmtiles" "$OUT" --maxzoom=4
