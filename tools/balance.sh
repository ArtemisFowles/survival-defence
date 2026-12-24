#!/bin/sh
# balance.sh <plain|items|attack> <seeds> <last wave>
# plain buys nothing. attack buys items but never uses an ability, and should fall behind.
# Which wave a simple player loses at, with each hero. HEROES="0 2" picks some, by their order in units.ts.
# HEROES="0,2 0,2,6,9" plays with two together and then with four.
# Several seeds can go in one call, as in "1 2 3": all the games share one queue, so no processor waits for a slow game.
# HP=0.8 DMG=1.2 multiply monster health and damage, to try numbers out. Each game stops after 56 seconds ("time"),
# or after SECONDS_EACH of them, so do not run anything else heavy meanwhile. JOBS sets how many play at once: 4, and never more than there are processors.
cd "$(dirname "$0")/.." && OUT=$(mktemp -d) && npx rolldown tools/balance.ts --platform node --file "$OUT/b.mjs" >/dev/null || exit 1
for seed in ${2:-1}; do for hero in ${HEROES:-0 1 2 3 4 5 6 7 8 9 10 11}; do echo "$hero $seed"; done; done |
  xargs -P"${JOBS:-4}" -L1 sh -c 'exec node "$0" "$3" "$1" "$4" "$2"' "$OUT/b.mjs" "${1:-plain}" "${3:-28}"
