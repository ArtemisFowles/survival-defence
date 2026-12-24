#!/bin/sh
# crowd.sh <seed> <first wave> <last wave>
# Sends waves through with nobody fighting. Should end with "left 0" and report nothing standing still.
# PLAYERS=4 sends as many as four players would meet, with waves overlapping.
cd "$(dirname "$0")/.." && OUT=$(mktemp -d) && npx rolldown tools/crowd.ts --platform node --file "$OUT/c.mjs" >/dev/null || exit 1
node "$OUT/c.mjs" "${1:-1}" "${2:-1}" "${3:-25}"
