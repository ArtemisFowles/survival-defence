# Handover: start here

For whoever continues this project, written at version **0.41.0**. It takes a few minutes. Then read
[`CLAUDE.md`](CLAUDE.md), which has every design decision with its reasons, the technical rules and what went wrong before.
[`README.md`](README.md) has the controls, the heroes, the rules of play and a map of the code.
If the three disagree, the code is right, then `CLAUDE.md`. Keep `CLAUDE.md` up to date with every version; this file only when the way of working changes.

## What it is

A 3D hero-defence game that runs in a browser: one hero each, fifty waves, a goal to protect. Twelve heroes with four abilities, three shops,
five bosses, co-op for up to four by a code, one or two bots beside a single player, and controls for computers, phones and tablets.
TypeScript, Vite and three.js. Everything is made in code, with no picture, model or sound files, and the build is one HTML file.

- Play it: <https://artemisfowles.github.io/survival-defence/>
- **Every push to `main` releases it** to that page, once the tests pass. Work goes straight to `main`, as the owner asked.

## Where things stand

All work is finished, released and pushed. Nothing is half done. The latest versions, none of which the owner has reported back on yet:

| Version | What to hear about |
| --- | --- |
| 0.41.0 | Sickles add flat damage to every ability strike, and heal less from each further monster. Too strong on fast spells and on Burning scales? Should orbs and robes be flat too? |
| 0.40.0 | Frenzy leaves up to 10 marks on each monster for good. Is it too strong on bosses, and is the green count over monsters clear? |
| 0.39.0 | Moon, Crimson and Eclipse sickles, changed again in 0.41.0. Are casters still in danger in a crowd? |
| 0.38.0 | Ball lightning shoots one bolt at a time. Is it strong enough against crowds, where it does far less than before? Forked lightning reaches 11 monsters at the last rank |
| 0.37.1 | Static field slows by 25% (was 45%) and does a fifth less damage. Is Stormcaller still fun to play? |
| 0.37.0 | Windlancer. Is Storm ride on a lone boss too strong now, and is Tailwind's cone long and wide enough? Does the picture keep its quality after a pause? |
| 0.36.0 | The "How to play" guide. Are nine pages too many? Is it enough that phones see the stalls but not the open shop? Should bots, pings and chat have a page? |
| 0.35.1 | Pictures on the phone's side buttons. Is each clear without holding it, the helper above all? |
| 0.35.0 | Small chips for friends and bots on phones, and the round ping button. Big enough on a 7-inch phone? Is 6 seconds long enough to read a card? |
| 0.34.5 | Regrowth heals 50 to 120% of full health in all, down from 203%. Can they still be killed late in the game? |
| 0.34.4 | Weaker treants. The owner wants Nightblade slightly ahead of Wildkeeper in total damage over a whole game. Before, it was 2.5 million against 3.5, with Wildkeeper thought to have bought damage items |

If Wildkeeper is still ahead, lower the treants' top ranks next (`older` and `count` in `abilities.ts`). If far behind, raise the 30% share a little (`takesAfterHero` in `summons.ts`).

## What comes next

**Nothing is promised.** Wait for the owner's notes and do those. Do not start any of this without being asked:

- the third stage for phones: stopping when the player switches apps, keeping the screen awake, full screen;
- special abilities for monsters, and waves that ignore heroes;
- a rival team; ramps and tunnels; an intellect hero who turns intellect into physical damage;
- removing the dev menu, which the owner does not want in the finished game.

`CLAUDE.md` lists the questions still open. The ones that matter most: 50 lives or 100, how shields should keep up late in the game, and whether the game is hard enough.

## Working with the owner

- They direct the design and do not read code. Use plain language, with no file names or jargon in messages to them.
- Notes come in rounds, often dictated, so names arrive garbled. Work out what was meant and say which you took it to be.
- Each round of notes becomes one version. Finish it, release it, then say **how to run it, what to try, and what you were unsure about**.
- Choose sensible numbers yourself and say what you chose. Ask first only if something would be hard to undo.
- When they say "a little", change a little. Measure before and after, and give them the figures.
- Do not add things they did not ask for. If a small addition is needed, say it was yours.
- No pull requests unless asked. They will say when they want a backup branch.
- The repository is public: no names, addresses or other personal details in it.

## Making a version

1. `npm ci`, then change the code. Numbers are in `src/data/`, rules in `src/rules/`, everything on screen in `src/client/`.
2. Add or change tests. Then `npm run typecheck`, `npm test` and `npm run build`.
3. If it changes the balance, run `tools/balance.sh` before and after, on several seeds. **A difference of three or four waves is chance**, so also measure the ability by itself.
   If it changes waves, movement or the map, run `tools/crowd.sh`: it must end with "left 0".
4. If it can be seen, look at it in a real browser, on a computer's size and a phone's.
5. If a rule, key or shop changed, correct the words of the guide too (`src/client/guidescenes.ts`).
6. Raise the version in `package.json` and `package-lock.json` (two places). Build again and copy `dist/index.html` to `builds/stage-<next>-<what>.html`.
7. Update `CLAUDE.md` (the version, the number of tests, the decision and who made it) and `README.md`.
8. Commit, push to `main`, and check that the run on GitHub succeeds. Its machine is two to three times slower, so tests that play whole games need generous limits.

## Looking at it

`npx vite --port 5199` serves the game, and `?touch` after the address gives the phone's controls. `window.game` gives `world()`, `renderer` and `session()` there, for setting up a scene.
These need Playwright, and save pictures in the folder named by `S`:

- `tools/look-guide.cjs`: every page of the guide.
- `tools/look-phone.cjs`: the phone's screen with bots, and the ping button.
- `tools/look-coop.cjs`: a game between a computer and a phone. It needs a local introducer, as its first lines say.
- `tools/still.cjs`: pictures of a staged fight.

Things that cost time before:

- Only one Vite server can run in the project at a time.
- Without a graphics card a computer's picture takes up to 50 seconds to load, so give scripts time, or use a phone's size. The frame rate there means nothing.
- Phones have five steps of picture quality (0 to 4) and computers seven (0 to 6). Setting one that does not exist fails.
- The local introducer needs `--host 127.0.0.1` where there is no IPv6.

## Rules that must not be broken

- `src/rules/` has to give the same result in every browser, or co-op drifts apart: no `Math.random()`, no `Math.sin`, `cos`, `pow` and the like, nothing from `src/client/`, and nothing about whose screen it is.
- Touch must not change how the game plays on a computer.
- Nothing on R with Shift, as it reloads the page. Nothing that sounds all the time, as the owner heard it as a hiss.
- Names, heroes, monsters, art and text are our own. The game that inspired it is a source of ideas only (`docs/enfo-heroes.md`).

## Never checked

- On a real phone, or on a real graphics card, by us. Only the owner has.
- By ear. Sounds were measured, not heard.
- The public service that connects players. We only tested with a local one, though the owner has played whole games with a friend.
