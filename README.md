# Survival defence (working title)

A browser game: control one hero, seen from above, and stop waves of monsters
reaching your goal. Built one stage at a time. **Current stage: 1.**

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
| S | Stop |
| P | Pause |

## How monsters behave

A monster follows the path until a hero comes within its notice range, then
chases that hero, round bends too. It carries on along the path from wherever
it is once the hero has been out of range for 30 seconds, or dies. The path is
walled and units block each other.

## Where things are

- `src/data/`: every balance number. `units.ts` has heroes and monsters,
  `level.ts` has the map, path and spawn timing.
- `src/rules/`: the game itself. Runs at 30 ticks a second with no screen.
  `step(world, commands)` advances one tick. Uses only the seeded random
  numbers in `random.ts`. `terrain.ts` has the walls and `movement.ts` the walking.
- `src/client/`: drawing, mouse and keyboard. Reads the world and sends
  commands; never changes the world directly.
- `tests/`: tests for the rules.
