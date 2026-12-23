#!/bin/sh
# balance.sh <plain|items> <seed> <last wave>
# Which wave a simple player loses at, with each hero. HEROES="0 2" picks some, by their order in units.ts.
# HP=0.8 DMG=1.2 multiply monster health and damage, to try numbers out. Each game stops after 56 seconds ("time").
cd "$(dirname "$0")/.." && OUT=$(mktemp -d) && npx rolldown tools/balance.ts --platform node --file "$OUT/b.mjs" >/dev/null || exit 1
echo ${HEROES:-0 1 2 3 4 5 6 7 8 9 10 11} | tr ' ' '\n' | xargs -P4 -I{} node "$OUT/b.mjs" {} "${1:-plain}" "${2:-1}" "${3:-28}"
