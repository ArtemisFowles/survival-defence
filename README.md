# Survival defence (working title)

A browser game: control one hero, seen from above, and stop waves of monsters
reaching your goal. Built one stage at a time. **Current stage: 3.**

## Play a saved build

Each finished stage is one file in [`builds/`](builds). Download it and open it
in a browser. Nothing to install.

## Run from source

Needs [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm run dev      # play, reloading as the code changes
    npm test         # test the rules
    npm run build    # make dist/index.html, a single playable file

## Controls

| Input | Action |
| --- | --- |
| Right-click ground | Move |
| Right-click monster | Attack |
| A, then left-click | Move, attacking anything met on the way |
| Q, W, E, R | Use an ability. Some then need a left-click to choose where |
| Shift + Q, W, E or R | Spend a skill point on that ability |
| S | Stop |
| P | Pause |

## How a game goes

Ten waves, 50 lives, one life lost per monster that gets through. A new wave
starts 20 seconds after the last monster of the one before has appeared,
whether or not it has been dealt with. Odd waves come from the left and go round
the right of the loop; even waves come from the right and go round the left. Kills give gold (nothing to buy yet) and
experience. A new level adds health, damage and mana, refills both bars and gives
a skill point. Otherwise only an ability that says so will heal. Time away after
death grows by a second with each level.

## How monsters behave

A monster follows the path until a hero comes within its notice range, then
chases that hero, round bends too. Being hurt from afar also sets it off. It carries on along the path from wherever
it is (joining the other route if it was lured there) once the hero has been out of range for 30 seconds, or dies. The path is
walled and units block each other.

## Where things are

- `src/data/`: every balance number. `units.ts` has heroes and monsters,
  `abilities.ts` what each ability does,
  `waves.ts` the waves and their timing, `level.ts` the map, path and lives,
  `levelling.ts` the experience needed for each level.
- `src/rules/`: the game itself. Runs at 30 ticks a second with no screen.
  `step(world, commands)` advances one tick. Uses only the seeded random
  numbers in `random.ts`. `terrain.ts` has the walls, `movement.ts` the walking,
  `combat.ts` the fighting and `abilities.ts` the casting.
- `src/client/`: drawing, mouse and keyboard. Reads the world and sends
  commands; never changes the world directly.
- `tests/`: tests for the rules.
