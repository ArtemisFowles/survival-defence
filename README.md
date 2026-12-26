# Survival defence (working title)

A browser game in 3D: control one hero, seen from above and behind, and stop waves of monsters
reaching your goal. Built one stage at a time. **Stages 1 to 5 are done**, along with
attributes, 3D, twelve heroes, nine kinds of monster and five bosses, fifty waves and co-op for up to four. The rival team
(stage 6) is still to come.

## Play a saved build

Each finished stage is one file in [`builds/`](builds). Download it and open it
in a browser. Nothing to install.

The latest version is at <https://artemisfowles.github.io/survival-defence/>, rebuilt after every push
to `main` by [`pages.yml`](.github/workflows/pages.yml).

## Play together

Choose **Multiplayer**, then **Host a game**, and give the six-character code to up to three others, who choose
**Join the game**. Everyone clicks a hero, and the host starts. The game runs on the host's computer, so it ends if the
host leaves, though their page may be hidden behind another. Anyone else can leave and the game goes on. Nobody can join once it has begun.

Browsers talk straight to each other. The free public [PeerJS](https://peerjs.com) service only introduces them, or passes
messages on where a network allows no direct connection. A very strict network can prevent both.

- **More monsters**: 1.8, 2.5 or 3.2 times as many for two, three or four players, and sturdier ones (`TOGETHER` in `waves.ts`).
- **Shared gains**: gold and experience from every kill are split equally, wherever each player is.
- **Overlapping waves**: the next wave starts from the other side while this one is still coming.
- **More lives**: 25 for each player after the first.
- You see what your friends carry under their health bars, and are told when one of them dies.
- Only the host can pause or use the dev menu, whose gold and levels go to everyone.

## New here?

**How to play**, on the first screen and beside the heroes, shows you round in nine short scenes: the goal, where monsters come from, fighting, abilities and
levels, the shops, the teleport pads and your helper. In the last one you can watch any hero fight. Arrow keys turn the pages and Esc closes it.

## Play with bots

Choose **Single player**, then **Add a bot teammate**, once or twice, and click a face to say which hero it plays. Click **You** to choose your own.
Bots fight, learn, shop and drink potions by themselves. Left alone they hold the junction at the top of the map, and go after what slips past.
**G**, or **Send bots** under their health bars, and then a click on the ground or the small map sends them to guard that place until you send them elsewhere.
With two bots, press **G** again to pick just one, or use the button beside it. Send them to the junction and they look after themselves again.
A bot counts as a player: there are more and sturdier monsters, gold and experience are shared, and there are 25 more lives.
The game is still yours alone, so you can pause it.

## Run from source

Needs [Node.js](https://nodejs.org) 22 or newer.

    npm install
    npm run dev      # play, reloading as the code changes
    npm test         # test the rules
    npm run build    # make dist/index.html, a single playable file
    npm run build:high # the same game with five times the triangles, in dist-high/

## Controls

| Input | Action |
| --- | --- |
| W, A, S, D, or right-click | Move |
| Right-click a monster | Attack it |
| X, then left-click | Move, attacking anything met on the way |
| Q, E, F, R | Use an ability. Some then need a left-click to choose where |
| Shift + Q, E or F | Spend a skill point on that ability |
| T | Spend a skill point on the ultimate, R |
| 1 to 6 | Use the item in that slot, or make its on-hit effect the working one |
| B | Open or close the shop |
| Space | Teleport, when standing on a pad |
| Tab | Switch Q, E, F and R between the hero and its helper. Movement stays with the hero |
| Mouse wheel | See further, up to 30% wider, or come back in |
| Arrow keys | Move the camera away from your hero |
| G | Then left-click the ground or the minimap: send your bots to guard a place, or with others point it out to everyone, in the colour of your hero |
| Enter | Talk to the others in a multiplayer game, also while choosing heroes |
| V, or the button under the map | Bring the camera back to your hero, or let it go |
| C | Show or hide your hero's numbers, such as damage, critical chance, lifesteal and cooldown reduction |
| M | Sound on or off. The volume is in the bar at the top |
| P | Pause |

### On a phone or tablet

Phones and tablets show a simpler, cartoon look, which runs far more smoothly. The rules are the same.

Hold it sideways. The game notices by itself that it is played with fingers (`?touch` after the address tries it on a computer).

| Touch | Action |
| --- | --- |
| Tap the ground | Move there |
| Hold, or draw a finger along | The hero follows it |
| Tap a monster | Attack it |
| Hold an ability, a helper's spell or an item | Read what it does, its damage, mana and cooldown, without using it. Letting go closes it |
| Draw two fingers | Look around the map. "Back to hero" brings the camera back |
| Tap an ability | Use it. It aims itself at the place in range that hits the most, bosses first. Leaps go the way the hero is heading |
| Tap Whirlwind | Start spinning. Tap again to stop |
| + on an ability | Spend a skill point on it |
| Pinch | See more or less |
| Bars, hooded figure, backpack, stall | Open and close your stats, the helper, your items and the shop. Hold one to read what it is. Teleport appears on a pad |
| Tap the small map | Make it larger or small again |
| Tap the initials of a friend or a bot | Show its hero, level and items for a few seconds |
| Tap the target beside the abilities, then the ground | Send your bots there, or point the place out to the others |
| Tap Damage | Show who has done how much, for a few seconds |

### Attributes

| Attribute | Each point adds |
| --- | --- |
| Strength | 10 health |
| Agility | 0.6% attack speed |
| Intellect | 8 mana, and 0.015 mana a second |

Each hero has one primary attribute, which adds more. For strength and agility that is 1 damage and
1% stronger abilities a point. Intellect is for casting: 0.4 damage, 1.3% stronger abilities and another
0.015 mana a second. Beyond three attacks a second more speed counts for less, and never passes six. All three grow with every level, by amounts set for each hero, and items can add more.

### Heroes

| Hero | Primary | Fights | Q | E | F | R |
| --- | --- | --- | --- | --- | --- | --- |
| Bulwark | Strength | Close | Sweep | Stomp | Guard | Quake |
| Longshot | Agility | Afar | Flurry | Frost | *Long draw* | Arrow storm |
| Berserker | Strength | Close | Iron chains | Whirlwind | Blood rage | Crushing leap |
| Nightblade | Agility | Close | Flicker strike | Fan of knives | *Evasion* | Thousand cuts |
| Stormcaller | Intellect | Afar | Forked lightning | Static field | Blink | Ball lightning |
| Wildkeeper | Intellect | Afar | Tangling roots | Regrowth | Wake the wood | Grasping roots |
| Wyrmsworn | Strength | Close | Cinder cleave | Challenge | *Burning scales* | Dragon form |
| Tidebreaker | Strength | Close | Anchor drop | Undertow | *Wide swing* | Maelstrom |
| Duskhunter | Agility | Afar | Heartseeker | Hunter's mark | *Split shot* | Blood moon |
| Windlancer | Agility | Close | Skewer | Tailwind | *Frenzy* | Storm ride |
| Frostweaver | Intellect | Afar | Ice lance | Deep freeze | *Gathering cold* | Winter's breath |
| Soulbinder | Intellect | Afar | Soul burst | Grave pull | *Soul feast* | Unbound |

Use Wake the wood again while its treants stand to send them somewhere else. An item bought by mistake can be given back for all that was paid, for 10 seconds.

Those in italics are **passives**: always at work once learned, with nothing to press. The usual pattern
for a hero is high damage on Q, something useful on E, a passive on F and the ultimate on R. In Dragon form Wyrmsworn attacks from a distance, burns twice as far out, uses its two abilities for no mana, cannot spend skill points, and
Q and E become Fire breath and Wing beat for as long as it lasts.

Berserker uses **fury** in place of mana. It starts at none, and comes from blows struck and from monsters caught by
Iron chains and Crushing leap. Whirlwind burns it for as long as E is held down, or on a phone from one tap to the next.

Frostweaver's **Winter's breath** (R) is a jet of frost that follows the mouse for 6 to 8 seconds. Ten times a second it hurts the one monster closest
to it, so it can be kept on one or swept over many. Frostweaver stands still meanwhile. Any movement key, a right-click or another ability ends it.
On a phone it aims itself, a finger on the map turns it, and tapping the ability again ends it.

Windlancer's **Frenzy** marks whoever an attack is aimed at, up to 10 times, and each mark makes attacks on that monster faster. Marks never wear off, so you can fight something else and come back. A green picture over the monster counts them.

Windlancer's **Storm ride** (R) strikes 7 to 13 times, 0.2 seconds apart, each time from right behind a monster, going from one to the next and round again if there are few, so a single one takes every blow.
Nothing can hurt or stop Windlancer on the way. While Tailwind is up, each attack and each blow of Storm ride sends wind on through its target, which
opens into a cone of 45 degrees and strikes every monster up to 200 behind it.

Stormcaller's **Ball lightning** (R) stays where it is put for 20 seconds and shoots at one monster after another, as a hero who fights from afar would. Monsters pay it no attention.

### The helper

Each hero has a helper standing beside the goal, out of reach, with its own mana. It
heals the hero, calls a guard, slows a crowd or brings the hero home, at any distance.
Its spells can be clicked at any time. Those that need a place can be aimed on the map
or the minimap. Above the minimap is the damage each hero has done so far, and what it does a second. While the hero is dead, the ability keys belong to the helper.

## How a game goes

Fifty waves, 50 lives, one life lost per monster that gets through. Each wave is a crowd of **one kind** of monster: nine kinds in turn,
then **a boss alone on every tenth wave**. The same ten come five times over, each time in new colours, a little larger or smaller,
more of them and tougher: as they are, then Frozen, Blighted, Shadow and Burning. Every boss is a creature of its own. The line at the top says what comes next.
A boss that falls leaves everyone an item that suits their hero: a basic one from the first two, a combined one from the third and one of the middle shop's from the fourth, or what it would sell for if there is no free slot. A boss that gets through costs 25 lives, and the dragon of wave 50 ends the game. A new wave
starts 20 seconds after the last monster of the one before has appeared,
whether or not it has been dealt with. A boss gets 50 seconds, or 20 from when it falls if that is sooner. Odd waves come from the left and go round
the right of the loop; even waves come from the right and go round the left. Kills give gold, to spend at the row of stalls just above the goal, which can be reached from the corridor on their other side too, or, for
about ten times the strength at twelve times the price, at the grand shop, whose combined items are made from those of the middle shop, down the path left of the long corridor, and
experience. A new level adds to all three attributes, fills health, gives back half of full mana and gives
a skill point. Q, E and F have eight ranks each and R has four: 28 in all, for the 28 levels or so of a whole game. Pointing at an ability, or holding it on a phone,
shows what it does now and what the next rank makes of it. Otherwise only abilities and items that say so will heal. Time away after
death grows by a second with each level.

Monsters gain extra health from wave 5 to 15, and grow stronger faster from wave 9 on. Attacks alone are not enough. Without buying items a hero is meant to lose at around wave 15 to 20.

The **middle shop**, down the shorter path to the right of the long corridor, makes every combined item about three times as strong for 1000 gold each.
The item handed in gives up its slot to the better one. Its items have a silver edge and two gems, and those of the grand shop a gold edge and three.

The shop shows pictures and prices. Green means there is gold enough for it, and a green edge that it can be bought here and now. Point at an item (or tap it) to read
what it does, what it is made from and what it goes into.

**Mana** comes back slowly by itself. Potions will do for a start, and after that items such as the Moon dew, Sage band, Kindled orb and Deep robe
are what keeps spells coming.

**Tomes** add to an attribute for good and take no slot, for about three times what the same would cost as an item.

The Moon sickle, Crimson sickle and Eclipse sickle heal you for 15, 17 and 20% of the damage your **abilities** do: in full from the first monster struck at once, a half from the second, a third from the third and so on. Only the best one you carry heals.
They also add 12, 34 and 128 damage to every strike of your abilities, and there each one you carry counts. Abilities that strike quickly gain the most.

Some items have an **on-hit effect**: healing from the damage, slowing, a chance of chain
lightning, or a chance to make a monster take more damage from everything. Only one works at a
time, whatever a hero carries: the first, unless the player picks another. Items that shorten
cooldowns count for less the more there are, and never pass 50%. Healing from the damage counts for every monster an attack reaches, such as those
beside the target of a wide swing. The other effects touch only the target.

A **critical hit** does double damage. Only attacks can be critical, and the chance comes from the Keen lens and All-seeing lens,
and the agility items made from them, the Tiger, Sabre and Dire fangs. It works from close up and from afar.

The strength items Reaping axe, Harvest axe and Great scythe **cleave**: part of each blow goes on to monsters beside the target. That is for heroes who fight up close,
only the best one carried works, and it adds to what the hero can do already. Neither takes the place of an on-hit effect.

Small pictures over a hero's or monster's health bar show what is at work on it and for how many more seconds. Point at one to read what it does.

**Armour** softens attacks: with 100 of it they do half damage, with 200 a third. Heroes who fight close up have 20 by themselves. **Thorns** hurt whoever lands an attack on the hero, by a fixed amount and a share of the blow as it was before armour.
Both come from items: no hero has any to start with. The numbers under C say how much of a hero's toughness was bought.

The **Dev menu**, top right, has the hero's name beside it. It goes back to the choice of heroes, gives gold and levels, starts any wave and runs the game at two or three times its speed, for trying out the later game.

## How monsters behave

A monster follows the path until a hero comes within its notice range, then
chases that hero, round bends too. Being hurt from afar also sets it off. It carries on along the path from wherever
it is (joining the other route if it was lured there) once the hero has been out of range for 30 seconds, or dies.
It stays on the same hero for as long as that hero is in range. Once they are out of range it looks round every 3 seconds, and goes for
the closest hero it can notice instead, or for one who hurts it from afar. The path is
walled and units block each other.

| Monster | What to expect |
| --- | --- |
| 1. Devil | The basic one |
| 2. Hound | On four legs. Quick, and comes in packs |
| 3. Skeleton | Sword and broken shield. Many of them |
| 4. Tusker | On four legs. Plods along, then charges for up to 3 seconds, with a double-strength blow at the end. Then it cannot charge again for 10 |
| 5. Wraith | Frail and fast |
| 6. Spider | Attacks from a distance |
| 7. Beetle | Slow and hard to kill |
| 8. Troll | Slower, harder to kill and hits hard |
| 9. Golem | Huge and slow, and few. Cannot be dragged |
| 10. Overlord | A boss. Cannot be dragged, and stuns and roots hold it for half as long |
| 20. Frost giant | A boss, stronger |
| 30. Brood mother | A boss, stronger still |
| 40. Reaper | A boss, stronger again |
| 50. Elder dragon | The last boss |

## Where things are

- `src/data/`: every balance number. `units.ts` has heroes and monsters, `attributes.ts` what each attribute is worth,
  `abilities.ts` what each ability does, `items.ts` what each shop sells, `helper.ts` the helper's spells, `summons.ts` guards and treants,
  `waves.ts` the waves and their timing, `level.ts` the map, path and lives,
  `levelling.ts` the experience needed for each level.
- `src/rules/`: the game itself. Runs at 30 ticks a second with no screen.
  `step(world, commands)` advances one tick. Uses only the seeded random
  numbers in `random.ts`. `terrain.ts` has the walls, `movement.ts` the walking,
  `combat.ts` the fighting, `abilities.ts` the casting, `items.ts` the shop, `helper.ts` the helper and `summons.ts` those it or a hero calls.
- `tools/`: a simulated player for balance, a check for stuck crowds, stills, and a measure of how long a frame takes (`bench.cjs`). See [`CLAUDE.md`](CLAUDE.md), which also has the design decisions.
- `src/net/`: playing together. `session.ts` is the host's side and a guest's, `peers.ts` finds the other browsers.
- `src/client/`: drawing, mouse, keyboard and touch (`touch.ts`, with `autoaim.ts` choosing where abilities go), and the bots (`bot.ts`). Reads the world and sends
  commands; never changes the world directly. `render.ts` draws each frame in 3D
  with [three.js](https://threejs.org). In `scene/`, `people.ts`, `newcomers.ts`, `monsters.ts` and `horde.ts`
  describe every figure as muscles, plates and cloth, `bodies.ts` has the parts they share, `sculpt.ts` turns that into one
  smooth skin, and `models.ts` hangs it on the joints in `skeletons.ts` (upright, four legs, eight legs). `CELL` in `models.ts`
  sets how finely figures are made.
 
  `poses.ts` moves them (walking, swinging, shooting, falling), `ground.ts` lays out the land and its places,
  `walls.ts` and `forest.ts` build on it, `lamps.ts` and `weather.ts` have the fires, mist and rain, `textures.ts` and
  `materials.ts` make every surface in code (there are no picture files), `effects.ts` has the sparks, flashes and stains, and `magic.ts` the fire, ice, lightning and mist of spells and shots.
  `crowd.ts` draws all monsters of a kind in one go, `field.ts` works out the lamplight and `floor.ts` paints the ground, both once at loading,
  and `toon.ts` is the cartoon look of phones and slow computers.
  `QUALITY` in `render.ts` lists the steps taken when a computer can't keep up, and `pace.ts` chooses among them. The lettering is Cinzel and Alegreya Sans,
  both under the SIL Open Font Licence.
  `guide.ts` shows new players round, and `guidescenes.ts` has its scenes and words.
  `sound.ts` makes every sound in code, from tones and filtered noise. `underway.ts` lists what is at work on a hero.
- `tests/`: tests for the rules, the sounds, that list, the aiming and the guide.
