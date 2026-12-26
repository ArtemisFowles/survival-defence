# Survival defence: handover

`HANDOVER.md` is the short introduction: where things stand, how a version is made, and what waits for an answer. `README.md` has the controls, heroes, rules of play and a map of
the code. This file has what is not there: how the owner wants to work, what was decided and why, what is open,
and what went wrong before. Update it when any of that changes.

## Where things stand

- Version **0.41.0**, on `main`: sickles add flat damage to every ability strike, and heal less from each further monster.
  0.40.0 was: Frenzy leaves lasting marks on monsters.
  0.39.0 was: items that heal from ability damage.
  0.38.0 was: Ball lightning shoots like a hero, and Forked lightning reaches one more monster with every rank.
  0.37.1 was: a weaker Static field.
  0.37.0 was: Storm ride strikes a lone monster with every blow, Tailwind sends wind through the target, and a pause no longer lowers the picture.
  0.36.0 was: a guide for new players.
  0.35.1 was: pictures instead of words on the phone's side buttons.
  0.35.0 was: on phones, other players are two letters and a health bar, and the ping is a round button beside the abilities.
  0.34.5 was: a weaker Regrowth.
  0.34.4 was: treants take less of their hero's damage and speed.
  0.34.3 was: the camera goes back to the hero when it returns from death.
  0.34.2 was: monsters kept from their target turn on someone they can reach.
  0.34.1 was: "Killing blow!" when Flicker strike is ready again.
  0.34.0 was: thorns that return a share of the blow, richer boss rewards, a shop on the right that can be moved, and wraiths before spiders.
  0.33.0 was: a dragon for half the time with free abilities, shooting on the move in Blood moon, a damage meter, pings between players, and attack damage in every close fighter's area attack. The owner is trying it with a friend.
  0.32.0 was: chat, pings on the ground for bots, and bots that hold the junction.
  0.31.2 was: no more hiss of rain, and a sound for each weapon.
  0.31.1 was: stronger Tangling roots from rank 4.
  0.31.0 was: treants that taunt, hunt spiders and can be sent elsewhere, Regrowth by share of health, 10 seconds to give an item back, and a question before the page is left.
  0.30.0 was: one or two bots beside a single player.
  0.29.1 was: treants that take after their hero, and cheaper mana potions, to match the healing ones.
  0.29.0 was: items a quarter weaker, less from each point of agility and intellect, cleave and critical hits on separate items, grand items made from middle ones, cheaper healing potions, and golems that reach.
  0.28.1 was: weaker Q abilities, measured against the health of each wave.
  0.28.0 was: eight ranks for Q, E and F and four for the ultimate, casters' damage growing the most, and an orb for spell damage in each shop.
  0.27.0 was: on phones, two fingers move the camera, holding an ability shows what it does, and the buttons on the left are smaller.
  0.26.0 was: pulled monsters no longer stack, a jet of frost for Frostweaver's ultimate, a slower Storm ride, and a camera that can leave the hero.
  0.25.1 put improving the ultimate on T, as Shift+R reloaded the owner's page. Never put anything on R with Shift.
  0.25.0 was all spells, arrows and blades redrawn, a loading screen, and notes from the owner's first evening of co-op.
  0.24.0 was a middle shop, a shop that fits on one screen, and items whose rank can be seen.
  0.23.0 brought a row of stalls, tomes, cleave items, mana that matters, pictures of what is at work on monsters, a boss of its own for every tenth
  wave, and a dragon that spits fire. 0.22.0 made it run twice as smoothly, with a cartoon look on phones. 0.21.0 was stage 1 of 3 for phones and tablets. 0.20.0 has waves of one kind of monster each and a boss every tenth. 0.19.0 brought co-op for up to four. Stages 1 to 5 are done, plus attributes, 3D, twelve heroes, nine kinds of
  monster, five bosses, fifty waves, three shops and a dev menu.
- The owner is **testing hero by hero and sending balance and design notes**. Each round of notes becomes one version.
- Notes received so far cover Berserker, Longshot, Nightblade, Wyrmsworn, Tidebreaker's cleave, Tailwind, Heartseeker
  and Split shot. Windlancer had not been played yet when Tailwind was changed.
- Play it at <https://artemisfowles.github.io/survival-defence/>. Every push to `main` runs the tests, builds and
  updates that page (`.github/workflows/pages.yml`), so **pushing to `main` releases it**.
- The "art test" page on claude.ai is an extra copy of the same build. GitHub Pages is enough from now on.

## Open questions for the owner

1. **50 lives or 100?** Twice as many monsters can now leak, and each still costs one life. Asked five times, not answered. Co-op adds 25 a player.
2. **Shields.** The owner said shields will not keep up late in the game and wanted to talk about it. As a proposal,
   Guard and Challenge now also absorb a share of full health (`shield.ofHealth`). Not yet approved.
3. **How the game runs on the owner's phone**, and which phone it is. Asked, not answered. And the frame rate on the owner's laptop with twice the monsters. The aim is now 40 or more. Never measured on a real graphics card.
4. **Is the game hard enough, or too hard?** The owner and a friend have reached the end as Nightblade and Wildkeeper (0.34.3). And do the weapon sounds of 0.31.2 suit? They were checked by measurement only, never heard.
5. **Co-op numbers**: how many monsters and lives, equal shares of gold for all, and how much waves overlap (`TOGETHER`). All chosen by us, tested only by a simulated team.
6. **Does connecting work between real homes?** The public introducer could not be reached from where this was built. It was tested with a local one. The owner has since played whole games with a friend, so it seems to, but nobody has said from where.
7. **Bosses**: is 25 lives for a boss that gets through, and the whole game for the last, right? And do they fall about halfway for a real player?
8. **Should Soulbinder's "Soul feast" be renamed?** An ability of the original game has the same name. Asked with 0.25.1, not answered.
9. **The guide** (0.36.0): are nine pages too many, is it enough that phones do not see the shop open, and should bots, pings and chat have a page?
10. The game's name and setting. "Survival defence" is a working title.

## How the owner wants to work

- **One stage at a time.** Do not start the next until they have played the current one and said so. Do not add
  later features early. Keep it simple.
- At the end of each round say **how to run it, what to try, and what you were unsure about**.
- **If a decision would be hard to undo later, ask first.** Otherwise choose, and say what you chose.
- All numbers are starting guesses. They often leave the exact ones to you.
- Notes are often dictated, so names come out wrong: "Worm Swan" is Wyrmsworn, "Dust Hunter" is Duskhunter,
  "Tidebringer" is Tidebreaker, "Dustbringer" was taken to be Duskhunter. Say which one you took it to mean.
- Plain language. They direct the design and do not read the code.
- Push everything straight to `main`. The owner will say when to make a backup branch. No pull requests unless asked. Save each version they are to test in `builds/`.
- The repository is public: no personal details in it.

## Design decisions in force

**Idea.** Inspired by Enfo's Team Survival in *style only*. Names, heroes, monsters, art and text are our own.
The owner wants its heroes kept in mind for ideas and synergies: **read `docs/enfo-heroes.md` before designing a hero, ability or item**.
Co-op is in. A rival team (stage 6) is not started.

**Co-op.** The owner wants no servers: one player hosts and the rest connect with a code. Every browser plays the whole game from the same
commands (`src/net/session.ts`): guests send theirs to the host, who sends out the commands of each tick. Every two seconds a guest sends a checksum,
and is sent the whole game if it differs. The host never trusts a guest: `cleanCommand()` puts in the right hero and drops nonsense and dev commands.
PeerJS's free public service introduces browsers, and is the one thing relied on that is not ours. All on the same version, no joining midway.
More monsters means more gold to share, as asked. They are also sturdier, as a simulated team otherwise barely lost a life: with this, pairs without items fall
at about wave 18 and fours at 20 to 27, against 8 to 18 alone. The simulated team always fights side by side, which real players may not.

**Chat** (0.32.0, as asked): Enter to type and Enter to send, in the lobby and in the game, only with others (`chat.ts`). The host passes everything on, cleans it and lets a guest say six things in six seconds. It is no part of the rules.

**Pings between players** (0.33.0, as asked): G or the Ping button, then a click on the ground or the small map, shows everyone the place for 6 seconds, in the colour of the hero (`HERO_COLOURS`), with an arrow at the edge of the screen
if it is out of sight. The host passes them on, and they count with chat towards six in six seconds. No part of the rules. Bots' flags and names have those colours too.

**Damage meter** (0.33.0, as asked): `meter.ts`, above the small map, a click on its head folds it. `hero.dealt` counts health really taken, not what a last blow did beyond it, and includes treants and guards, burning and thorns.
The second number is damage a second over the last 10. On phones only its name until tapped (0.35.0).

**Bots** (0.30.0, as asked): one or two beside a single player, never three, each with a hero the player picks on the choice screen. They act by themselves and need not follow the player.
- `src/client/bot.ts` looks at the world and gives ordinary commands, so the rules know nothing of it. It must walk to shops and pay. A bot counts as a player in `TOGETHER`: our choice, to be judged by the owner.
- Since 0.32.0, as asked: left alone they hold the T junction at the top (`junctionOf`), and G then a click sends them to guard a place until sent elsewhere. Our additions: G again picks one of two bots,
  sending one to the junction frees it, one that guards stays 45 seconds before it thinks of shopping and then only goes when it is quiet, and still goes back for a potion when nearly dead. Bots go after what slips past the junction, the second one even in a fight.
- They shop when it is quiet, or after 20 to 40 seconds of having the gold. Their shopping lists are those of `balance.ts`, one per primary attribute and one for Wyrmsworn.
- `tools/bots.ts` plays whole games with bots alone. On seed 1 pairs get past wave 30 with all lives, where they lost at 27 before 0.32.0. With a player who does nothing two bots lose at 23 to 24, and one bot at 13 to 17,
  up to a few waves sooner than when it stayed near the goal: archers and casters die two or three times as often up there alone. Carrying potions and falling back sooner did not help. Not in games with others: they would have to run on the host only.

**Map.** All paths were doubled to 280 wide in 0.19.0 and the map grew to fit. Balance alone hardly moved, except that
Duskhunter with items now falls at waves 18 to 20 (8 on one seed in five), against 19 to beyond 25 before. Left for the owner to judge.

**Heroes.** Q is high damage, E is useful, F is usually a passive, R is the ultimate. Intellect heroes have weak attacks and
rely on spells. Not every hero has to be able to finish the game. Passives show no key letter, as there is nothing to press.

**Healing** comes only from abilities and items that say so. A level up fills health and, since 0.25.0, gives back half of full mana (as asked, since casters never ran short early on). Fury gets none.

**Balance.** A player who buys nothing should lose by around waves 15 to 20: spells alone are not enough. Items must matter a lot. Heroes who only
attack should fall behind (`tools/balance.sh attack`), and players should often be forced back until a strong cooldown is ready.
In 0.18.0 the owner found the game too easy: kills pay 25% less gold, and monsters gain up to 60% extra health from wave 5 to 15 and keep it
(`EXTRA_HEALTH`). The simulated player then lost at waves 8 to 20 without items, 12 to beyond 40 with them, and mostly at 5 to 12 on attacks alone
(17 for Wyrmsworn, whose burning is a passive). Duskhunter shoots slower with fewer extra arrows, but Heartseeker is stronger.
In 0.17.0 Bulwark was given a cheaper, stronger Sweep and stronger attacks (he ran out of mana, not health), Longshot stronger arrows, and Soulbinder
a weaker Soul burst, Grave pull, Soul feast and Unbound. World splitter, Archmage robe and Timeless crown came down, as they were far ahead of others at their price.
In 0.20.1 the owner had Crushing leap's cooldown raised from 9 to 70 seconds, in line with other ultimates. The short one came with the 0.15.0 rework. Berserker then lost at
waves 13 to 17 with items (13 to 27 before) and 13 to 16 without (16 before), over three seeds. In 0.20.2 its damage went up to match, from 100/160/220
to 240/360/480, with a stun of 1.5 to 2.5 seconds. That did not make the simulated player last longer.
Berserker's poor showing was the simulated player's fault: played properly he lasts to waves 18 to 23 without items.
When heroes all survive, set `HP=1.6 DMG=1.6` on the balance run to tell them apart. If a hero does badly, check first that the simulated player plays it sensibly.

**Waves** (0.20.0, as asked): every wave is many of one kind, nine kinds in turn (since 0.34.0 boars, then wraiths, then spiders, as asked), then a boss alone, five times over. Later sets are the same models recoloured and
resized (`dress.ts`), by looks only: the size used by the rules never changes. The first set has 8 to 32 a wave, by how tough the kind is. Later sets have up to 1.6 times as many;
the rest of the growth is in strength (`tougher()`) and pay (`rewardOf()`), to spare the frame rate. **Special abilities for monsters are wanted later, not yet.**

**Bosses** each have a model (`bosses.ts`) but share one set of numbers (`BOSS` in `units.ts`), scaled by wave. They stop and fight heroes, which the owner likes: keep it.
*Later* some waves might go straight for the exit and ignore heroes. After a boss comes a pause of 50 seconds (`BOSS_BREAK`), cut to 20 once it is dead.
The owner wants one to fall "at least halfway down the maze", taken to mean by about halfway. The simulated player goes to meet it, and `balance.sh` prints for each boss how far along
its way it fell, the seconds taken and the hero deaths. With items wave 10's falls at about 50% for most heroes, 75 to 95% for Bulwark, Stormcaller, Frostweaver and Soulbinder.
Wave 20's falls at about 90%, by heroes who are about to lose anyway; with monsters at half strength all fall at about 50%. The last one has beaten every simulated player so far.
With several players a boss stays alone and has more health instead (`bossHealth`). Stuns and roots hold it half as long.
In 0.20.0 heroes with items lose at waves 17 to 27, without at 11 to 21, two together at 17 to 23 and four at 27.

**Phones and tablets**, in three stages, each tried by the owner on their phone before the next. Played sideways only. All of it on touch screens only:
the rules, the network and the desktop game are the same, as touch only sends the usual commands.
1. *Playable*, built in 0.21.0: `touch.ts` (detection by the main pointer being a finger, moving, pinching, buttons that work with another finger on the map),
   `autoaim.ts` (where an ability goes) and the end of `style.css` (everything under `body.touch`). `?touch` in the address tries it on a computer.
   Aiming asks the rules who would be hit from each place in range and takes the most, a boss counting as six. Leaps go where the hero is heading, and into the
   crowd only when it stands still. Blink then goes away from monsters. With nobody in range nothing is spent. The helper's spells go near the hero first.
2. *Comfortable*, begun in 0.27.0 with what the owner asked for: looking around with two fingers, descriptions by holding a button (`#read`, anything with a `.tip` beside its button), small
   buttons on screens under 500 high. Since a held button is read, buttons with a description act when the finger lifts, and Whirlwind goes from one tap to the next. A finger on the map waits 90 ms
   for a second one (`JOINED`), so that looking around does not send the hero off. Left: the hero choice screen, dragging to aim.
   0.35.0, as asked by the owner, who plays on a 7-inch phone and wants the view clear: extras are small and open at a tap, then fade after 6 seconds (`Glimpse`). Friends and bots are chips with initials and health
   (seconds to go when dead), and a tap opens the card with items, Send and Leave game. The ping is a round target over Q (`#touch-ping`), with a description when held. Our addition: the damage meter is only its name until tapped.
   In 0.35.1, as asked, pause, sound, chat, stats, helper, items and shop are pictures (drawn in `index.html`), with a `.tip` inside each to read when held. The dev menu stays in words: the owner does not want it in the finished game.
   **Anything new on the phone's screen should follow this.**
3. *Polished*, not started (speed was done in 0.22.0): stopping when the player switches apps, keeping the screen awake, full screen, co-op between phone and computer.

**Guide** (0.36.0, as asked): "How to play" on the first screen and the hero choice screen. Instead of a recorded video, which would need files, the game itself plays nine short scenes in a world of its own, over and over
(`guidescenes.ts`), with a card and a ring round the part of the screen it is about (`guide.ts`). The last one is a bot playing any hero the player picks. `choosing` stays true meanwhile, so no key or button reaches a game.
In a lobby it closes by itself when the host starts. `tests/guide.test.ts` plays every scene with every hero. **When a rule, key or shop changes, check the words of the guide too.** On phones the shop itself is not opened in it, as the card would cover it.

**Shops** (0.23.0). The four stalls between the corridor and the goal are looks only: one trading place with a range of 420, reaching both sides. Each opens the shop with its own goods' heading lit.
0.24.0: the owner had six full slots and could not reach the grand shop's prices, so the **middle shop** makes a plain combined item about three times as strong for 1000 gold,
in the same slot. Every combined item has one since 0.29.0. It mirrors the grand shop, on the right of the corridor.
On seed 1 with items it took Longshot from wave 21 to 23, Soulbinder from 22 to 30 and Frostweaver from 27 to past 30. Stormcaller went from 27 to 26, and the rest did not move.
The **shop panel** must fit on one screen without scrolling, as it is used in the middle of a fight: pictures and prices only, with a card for the item pointed at. Checked at
1366×768, 1000×700 and an 839×345 phone. A 740×340 phone scrolls by a row. On touch the first tap shows the card, which has the button to buy.
Since 0.34.0 it is on the right, as the others' panels hid it on the left. About 508 wide so that the hero stays in view, 534 high to end above the bars at 768. It can be dragged by its top edge, is remembered, and a double click there puts it back.
The card for an item lies under it, or over the half the item is not in. On windows wider than 1330 but under 930 high the small map shrinks beneath it. On narrower ones the shop covers the map. The phone's shop is as it was.
Green means there is gold enough, near the shop or not. Rank shows as edge, light and gems (`itemIcon`).

**Items** (0.29.0, as asked). All bonuses came down by a quarter, on-hit effects and tomes included, as the owner's Nightblade could not be killed at level 21. Only the Thirsting blade was left as it was, by request.
- A combined grand item is now made from the **middle shop's version, one plain grand item and a fee**, for the same whole price as before. Five more middle items were added so that all have one. Like in the middle shop,
  a hero without the parts pays for them too. The plain part was chosen so that nothing it gave is lost, which a test checks (cooldowns aside), and seven grand items gained a little for that. Upgrading no longer wastes the middle item, so grand items come sooner.
- **Cleave and critical hits are never on one item.** Cleave goes with strength (Reaping axe, Harvest axe, Great scythe) and is for close fighters only, critical hits with agility (Tiger, Sabre and Dire fang), near or far. Neither is an on-hit effect.
- **Healing potions**: 40 gold for 150, 100 for 500 in the middle shop, 200 for 1500 in the grand one (was 480). **Mana potions** (0.29.1, as asked) in the same proportions: 35 for 100, 90 for 330, 175 for 1000 (was 420).

**What a point gives** (0.29.0). The owner likes very quick attacks but not five a second at level 22, and chose to change what a point is worth and *not* what a level gives, and not both at once. Agility 1% to 0.6% attack speed,
intellect 1.5% to 1.3% spell strength and 0.035 to 0.03 mana a second for casters. At 1.2% a caster's spells gained less than a Berserker's, which a test forbids. Casters' top ranks of Q were raised to match.
There was no limit to attack speed. Beyond 3 a second more now counts for less, and 6 is never reached (`ATTACKS_A_SECOND`), our addition. At level 22 with two Kestrel cloaks Nightblade went from 4.8 to 3.4. If still too strong, look at Evasion (64% at level 16) next.

**Treants** (0.29.1, as asked). The owner does not expect Wildkeeper to buy intellect, and wants Q to carry the early game and treants the late one. A treant gets half of its hero's attack damage, health and extra attack speed when called
(`takesAfterHero`), so agility counts too and intellect a little. With damage and speed items they do about 1.6 times as much as before at wave 11, 2.4 at 26 and 4.7 at 46; without items 1.3. The description says what each would be like now.
Over four seeds the simulated Wildkeeper loses at waves 17 to 31 with intellect items (17 to 20 before) and at 17 to 20 with damage and speed: it does not outlive the early waves long enough to show the late game.

In 0.34.4, as asked, their shares of damage and attack speed went from a half to 30%, health stays at a half (`takesAfterHero`). The owner and a friend had reached the end of the game: Wildkeeper did 3.5 million damage, Nightblade 2.5, and the owner
feels Nightblade should be a little ahead. Six treants with damage and speed items now do 57% of what they did at wave 46, 76% at 21 and about 90% at 6; with spell items 80% at 46. If treants did about 70% of that 3.5 million, the two come out about level. How much they did is not known:
the damage meter counts them with their hero. If still too much, look at the extra levels of the top ranks (`older`) next, which add more than items do for a hero with spell items.

In 0.31.0, all as asked: they turn monsters within 180 on themselves when called and every 2.5 seconds (`taunt`), unless those fight another treant or guard already. One shot at by a spider beyond its place goes after it
(`huntsShooters`). While the ability is not ready, using it again sends those still standing to any place, for no mana (`canSend`, `sendSummons`). Five at rank 7, six at rank 8.
They gain none of their hero's critical hits, lifesteal, cleave or on-hit effects. The owner was told and is content with that.
**Regrowth** (0.31.0, as asked) heals 8% of the full health of whoever has it each second for 7 seconds, rising to 29%, which is twice over. Ability power adds nothing, our choice, as it would run away. It is ready every 14 seconds,
less with cooldown items. The owner found twice over far too much after playing to the end, so since 0.34.5, as asked, it gives back 50% of full health in all, rising evenly to 120% at rank 8 (7 to 17% a second). The simulated Wildkeeper loses at waves 17 to 23, no later than before. If too strong, look at the healing of heroes first.

**Giving back** (0.31.0, as asked). For 10 seconds an item can be sold for all that was paid (`RETURN_SECONDS`), its parts coming back too. The health that came with it goes again, or it would be free healing. Tomes cannot be given back.

**Leaving the page** (0.31.0). The owner still lost games to Shift+R. It is now caught before anything else on the page, with Ctrl or Cmd too, and says that T is the key. A browser extension could still act first, so the browser
asks before a game under way is left. The browser words that question.

**Golems** (0.29.0). The owner saw them surround a hero and stop hitting. Eight big bodies wedge against each other 20 to 25 away, and reached 14, so only 1 to 4 of 8 hit. Golems now reach 28, trolls and tuskers 20, and 5 to 7 hit.

**Tomes** take no slot, so cost about 80 gold a point against 30 to 34 for items. Buying nothing else is worse than items (lost at waves 13 to 17).

**Mana** (0.23.0). The owner wants it to matter, for casters above all: potions first, then items that return it. Intellect gave 0.05 a second a point (0.15 for casters) and now gives
0.015 (0.035). Costs are unchanged. Moon dew and Moon well are new, and Deep robe and Sage band give 2 rather than 1. Without items, the simulated casters are below a quarter
of their mana 5 to 20% of the time, with them about 1%. Fighters run near empty 5 to 11% of the time even with potions.

**Monster damage** (0.23.0). The boar was found too strong and the rest too weak: boar 7 to 6, spiders and bosses unchanged, all others up by about a quarter.
With all of 0.23.0, heroes with items lose at waves 17 to 27 on seed 1, the same span as before.

**Attention** (0.25.0, as asked). A monster stays on its hero for as long as that hero is in notice range, however close others come, so that a tank can hold
them off a Nightblade. Once the hero is out of range it looks round every 3 seconds (`LOOKS_AGAIN`) and takes the closest it can notice. Our addition: by then it also turns
on whoever hurts it from further away, or an archer beyond 200 could still stand and shoot while a friend ran about.

**Blocked monsters** (0.34.2, as asked). A boss after a treant behind the hero and another treant stood still and hit nobody. Any monster that has got nowhere for 1.5 seconds (`BLOCKED`) and cannot reach its target now takes the closest it can reach.
Shuffling to and fro counts as getting nowhere, chasing someone who runs does not, so a tank still holds them. Our addition: the taunt of a treant it gave up on does not turn it back (`gaveUp`); Challenge does.

**Tuskers** (0.25.0). "Boars" to the owner, who found them too strong as they kept up their charge for ever. A charge lasts 3 seconds at most, needs a run-up of 60, and is followed by
10 seconds of rest, whether or not it lands. The heavy blow only comes at the end of a charge.

**Boss timing** (0.25.0). 160 seconds let players lead a boss about without being punished, so it is 50, as for other waves (47 to 54). Still 20 once it is dead.
**Spoils** (0.34.0, as asked): the first two bosses leave each hero one random basic item of about 150 gold that suits it (`SPOILS`), the third a combined one (`RICH_SPOILS`), the fourth the middle shop's version of one. The last boss ends the game.
Our addition: a hero without a free slot gets what it would sell for, as by the fourth boss most are full.

**Balance at 0.25.0**, with items on seed 1: most heroes lose at waves 17 to 27, Wildkeeper and Soulbinder get past 30, Duskhunter falls at 10. Duskhunter is no worse than before:
on seeds 2 to 5 the simulated one falls at waves 7 to 13, and at 7 to 17 in 0.24.0. Find out whether that is the hero or how it is played before changing any numbers.

**Ranks** (0.28.0, as asked). The owner reaches about level 30, so there are 28 ranks, learned from levels 1, 3, 5, 7, 10, 13, 16 and 19, and 6, 9, 12 and 18 for ultimates. Level 28 comes at about wave 47.
The first four ranks (three of an ultimate) kept their numbers, so the early game is the same. Exceptions: Evasion was already 60% at rank 4, so it is 50% there and 68% at the last, and Split shot's
extra arrows gain damage from rank 3, as that rank gave nothing. Last rank against the old best: casters' damage about 2.7 times, other heroes' about 2.2, stuns and shields by a third or less.
A number that used to be the same at every rank can now be a list (`atRank()`). Tests insist that every rank improves something and that every level has something to spend on.
With items and monsters hitting a quarter as hard (`DMG=0.25`), to see the late game, Frostweaver went from losing at wave 31 to 40 and Stormcaller from 41 to 50. Soulbinder and Wildkeeper did not move
(23 and 31), nor most fighters, except Longshot, 23 to 31. One seed only.

**Strength of Q** (0.28.1, as asked). One Q should take 80 to 130% of the health of an ordinary monster (devil, skeleton, spider, wraith) without items early on, as a rank is learned, and less if it slows.
Tuskers, beetles, trolls, golems and bosses take more; hounds may die at once. From wave 30 it is judged *with* items. Beyond wave 42 only Heartseeker may kill in one, everybody else needs two or, for those who live by
their attacks, three or four. Heartseeker (one target) and Iron chains (weak, for pulling) were left alone. This overrides "the first four ranks kept their numbers" and "2.7 times" above for Q.
Tangling roots strikes 11 times, once a second, instead of 21. The owner said half the damage; it was cut by two thirds at first, and since 0.29.1 is about half up to rank 7, so its share is above the 80 to 130%, but it is only ready every 15 seconds.
The owner then found 32 a second at rank 6 far too weak, so 0.31.1 raised ranks 4 to 8, by 1.3 to 1.9 times (57 there). Judge it apart from the others: the whole 10 seconds used to do as much as one cast of a Q that is ready every 4 seconds,
and few monsters stay in it that long. For one that does, it is 104% of a devil at wave 21 and 52% at 41 without items, 195% and 142% with them. The simulated Wildkeeper went from losing at waves 17 to 23 to 17 to 30. With all their gold in items casters take 75 to 100% at waves 41 to 46, with one Sunheart orb about 50%, with none 21 to 27%.
That gap comes from the items, not from Q. On seed 1 without items heroes lose at waves 13 to 17 (13 to 21 before), Duskhunter at 7. With items Wildkeeper went from 33 to 20, Tidebreaker 31 to 21 and Windlancer 27 to 17; the rest are within four waves, Bulwark, Nightblade and Stormcaller later than before.

With 0.29.0 on seed 1 heroes with items lose at waves 13 to 23, close to the 13 to 17 without. Nightblade reached 30 there but fell at 21 to 23 on three other seeds, and Wildkeeper at 17 on those.

**Spell items** (0.28.0). The owner wants a choice between spell damage with mana, and cooldown with mana, and never both in one item. The second was there already (Sage band, Seer band, Timeless crown), so the
Kindled, Blazing and Sunheart orbs are its partner, at the same price and with the same mana. The bands' mana went up to match, 2 to 3, 5 to 8 and 10 to 16. Robes are the sturdy choice. Three orbs and three crowns
beat six of either, which a test keeps so. In `balance.sh`, NOORB=1 leaves the orbs out.

**Spell lifesteal** (0.39.0 and 0.41.0, as asked): Moon sickle, from Moon dew and Iron blade, then Crimson and Eclipse sickle. 15% of ability damage heals, as the owner asked; 17 and 20% for the later two, the names and the mana are ours.
- **Only the best one heals** (`spellLeech`), and since 0.41.0, as asked, less over several targets: in full from the first monster struck in a tick, a half from the second, a third from the third (`hero.striking`). The shares are ours. Twelve at once give about three times one, not twelve.
  A repeating ability starts afresh with each pulse. Soul feast (`abilityLeech`) does not fall off: it was tuned for crowds and nobody asked. One Forked lightning at level 9 on 12 monsters heals 21% of full health, 56% before.
- **Flat damage** (`spellDamage`, 0.41.0, as asked): 12, 34 and 128 on *every strike* of an ability that does damage, burning too, several sickles adding up. The numbers are those of the Thirsting blade and its kin. It was 12, 35 and 80% at first. The owner knows that quick abilities gain most and wants to see it, as "interesting and fun".
  Ability power does not raise it. Only the sickles were changed: we took the note to be about them, and asked whether orbs and robes should follow.
- Against one monster at level 28 a grand sickle adds 20% to Ball lightning and Winter's breath, less than an orb, but 60% to Whirlwind and 140% to Burning scales, more than an orb. If too strong, look at those two first.
- Over three seeds with one sickle Stormcaller loses at waves 30 to 33 (23 before), Frostweaver at 23 to 33 as before. Bots do not buy it.

**Pulls** (0.26.0). Monsters dragged together used to end in one spot and all hit the hero at once. `dragTowards()` in `movement.ts` now takes each as close as the bodies in the way allow.
Ordinary fights were measured and never stacked them.

**Winter's breath** (0.26.0) replaced Falling glacier, as asked: a `beam` ability. Ten times a second it strikes the one monster closest to its middle, and walls stop it. It starts at once towards the mouse
with no click to aim, turns 300 degrees a second (`aim` command), and holds the hero still. A movement key *pressed during it* ends it, not one still held from before (`input.steps`). On touch it aims itself.
Its damage is a guess: with items on seed 1 Frostweaver now gets past wave 30, against 26 before.

**Storm ride** (0.26.0). The owner likes it but could not see the blows, so it takes 0.2 seconds a monster (`ride.everySeconds`), half of it on the way (`RIDE_TICKS`) and the rest beside the one just hit.
Each next monster is chosen on arrival. Nothing can hurt or stop Windlancer for that second or two: our choice, as it used to be over in an instant. Over four seeds Windlancer loses at about the same waves.

In 0.37.0, as asked, it always strikes its full 7 to 13 times: whoever in reach was struck least comes next, never the same one twice in a row unless it is alone, so a lone monster takes every blow. The owner wants it to go *right behind* each monster
and swing from there. It is 10 clear of it (`RIDE_GAP`, ours), and the side is fixed when it sets off (`ride.from`): before, a hero close by passed the monster, turned round and ended in front of it.
Measured alone, with few items: 76% of the health of wave 10's boss, 63% of wave 20's, and all of wave 30's with grand items. Over eight seeds the simulated Windlancer loses at wave 22.5 on average with items (23.1 before) and at 13 to 15 without (the same), but it never spends the ultimate on a lone boss, so that says nothing about bosses. If too strong, let blows on the same monster count for less first.

**Frenzy** (0.40.0, as asked) leaves marks on the monster instead of counting blows in a row, so that striking another by accident while kiting loses nothing. Up to 10, and they never wear off, not even when Windlancer dies. The speed for each mark is as it was.
Our choices: only Windlancer attacks faster for them, each Windlancer has their own (`monster.frenzy`, by hero), only attacks on the target itself leave them (not Tailwind's wind, Skewer or Storm ride), and a green picture with the count shows over the monster to that player only.
A blow now takes its pace from the marks on its own target, where the first blow on another used to go at the speed built up on the last. Over six seeds the simulated player loses at wave 21.8 on average, 22.3 before, which is chance: it seldom changes target.

**Tailwind** (0.37.0, as asked) is no cleave any more, which the owner found haphazard. An attack goes on through its target into a wedge of 45 degrees, as asked, 200 long, our choice (`pierce`, `PIERCE`, `pierced()`), at the same shares as before. Those beside the target
are not touched, and walls shelter. Cleave items still work besides. The blows of Storm ride do the same while it is up, for the share of *their* damage, which clears a crowd of 20 in one go: the owner asked for "absolutely insane".
On attacks it heals by lifesteal as cleave does, on Storm ride not. The wind is `gust()`, drawn as long as it reaches. Bots use Tailwind first if there is mana for both, our addition.

**Ball lightning** (0.38.0, as asked) no longer strikes everything near it at once, which the owner found generic. It shoots as a ranged hero standing there would: one bolt at a time, at the same monster until it is dead or gone, and walls block it.
Damage is 1.25 times what a pulse did, as asked for now. A bolt comes every 0.3 seconds, 0.25 with more than 10 monsters in reach, 0.2 with more than 20, then 0.15 and 0.1, where it stops (the last two are our reading of "and so on").
**Players are not told of the quickening**: the owner wants it hidden. Our choices: a reach of 210, Stormcaller's own (was 140), no bolts at one that those on their way will kill, and only a small mark on the ground.
In all it does twice what it did to a single monster or boss, but a fifth to ten monsters and 10 to 15% to crowds of 17 to 45. The simulated Stormcaller loses at wave 23.8 on average over eight seeds, 23.5 before. The damage is to be tuned.
**Forked lightning** (0.38.0, as asked) strikes 4 to 11 monsters, one more with every rank (was 4 to 9, with ranks that added none).

**Static field** (0.37.1, as asked): the owner found its damage too much for the slow it gives, so it slows by 25% rather than 45%, and does a fifth less at every rank. `balance.sh` says nothing about it, as its player never gets round to learning it.

**Camera** (0.26.0). Arrow keys let it go of the hero, V or the button under the map ties it again, and so does the hero's return from death (0.34.3, as asked). Lamps and rain follow the camera. On phones since 0.27.0: two fingers draw the map along, and "Back to hero" shows only while the camera is away.

**Close fighters** have 20 armour of their own (`CLOSE_ARMOUR`), as asked: the six heroes without `arrowSpeed`.

**Noticing.** A hero in the middle half of the path's width must be noticed; right at the edge monsters may run past. So all notice from 200 (`NOTICES`).

**Dragon form** attacks from afar and burns twice as far out, as asked. Skill points wait until it ends. Since 0.33.0, as asked, its two abilities cost nothing and it lasts 18, 20, 30 and 40 seconds (was up to 24) of 80.
The owner is wary of free spells for too much of the time, so it can never be up for more than half: cooldown items stop helping there (`cooldownOf`). That is our addition. The damage of the two was left alone. If too strong, start there.
With items the simulated Wyrmsworn loses at waves 21, 23, 21 and 30 over seeds 1 to 4, against 23, 23, 21 and 22 before. Those runs hardly reach the last rank, which comes at level 18.

**Blood moon** (0.33.0, as asked) lets Duskhunter shoot while she walks (`onTheMove`, `shootInPassing()`): at the one she shot last, else the closest in reach. The simulated player never walks and shoots, so its results say nothing about this.

**Attack damage in close fighters' area attacks** (0.33.0, as asked): Cinder cleave, Sweep, Anchor drop and Skewer add 50% of attack damage at rank 1 to 110% at rank 8, and Nightblade's ultimate 25 to 40% a cut. Their own damage came down so that
without items they do what they did, at the level each rank is learned. With items they do 10 to 25% more, up to about 1500 for the strongest build at wave 46, where a devil has 1900, so none kills in one there. Stomp, Quake, Maelstrom, Storm ride and Fan of knives were left alone, as they are not blade sweeps.
On seeds 1 and 2 with items Bulwark went from losing at waves 17 and 23 to 20 and 23, Tidebreaker 17 and 17 to 20 and 20, Windlancer 17 and 17 to 21 and 21. Nightblade went from 25 to 22 on average over twelve seeds, though the ultimate
does as much or more when measured alone. That is chance: one more point of damage on the *old* ultimate cost three waves too. **So a difference of three or four waves in `balance.sh` means nothing by itself**: nudge a number by a point and see whether that swings as far, and measure the ability alone.

**Killing blow** (0.34.1, as asked): when Nightblade's Q kills and so is ready again, red words say it once a dash, over the one it killed closest to where she lands (`killingBlow` event). Only that player sees it, our choice.

**Cleave items** are for close fighters only, the best one counts, and it adds to the hero's own. They do not take the place of an on-hit effect.

**Armour, not flat blocking.** The owner first suggested blocking, say, 40 from each attack. That makes a hero immune early and does little
late, so damage is × 100 / (100 + armour), on attacks only. The owner felt almost immune as Wyrmsworn after buying Ring mail. Measured, that was Challenge (half damage and a shield),
Burning scales, and small hits being rounded down, not armour. Damage to heroes is no longer rounded. Spells are meant to get past it, but no monster casts any yet.

**Cooldown reduction** never passes 50%, and each source counts for less the more there are (`cooldownReduced()`), buffs included.

**Critical hits** do double damage, on attacks only. The chance comes from two items so far.

**Thorns** come from items, and answer every attack that lands, spitters' included. Since 0.34.0, as asked, they give back a share of the blow besides a fixed amount: 30, 70 and 130% for the three mails (`thornsShare`), with 4, 12 and 35 fixed
(was 9, 29 and 90). The share is of the blow *before* armour, our choice, or armour would weaken thorns on the very heroes meant to have them, and ability power only raises the fixed part. Bosses take 1.2 to 2.1 times what they did, ordinary
monsters less early on and up to 1.35 times late. With shields and thorns, over six seeds, Wyrmsworn went from losing at wave 28.7 to 31.5 on average, and Bulwark from 21.5 to 24.3. An evaded attack gives none. Challenge makes
monsters hit half as hard but 50% faster so that thorns do more.

**On-hit effects.** Lifesteal works on every monster an attack reaches (cleaves, extra arrows). The others only come from the main
target, unless an ability says otherwise, as Whirlwind does at a third of the chance. Abilities such as Anchor drop do not lifesteal.
Split shot does full damage to the main target and 60% to the others.

**Monsters** fix on a hero who comes near and chase for 30 seconds after losing them. Blocking and luring matter. A walking monster held
up for a second pushes through other *walking* monsters, never through a fight or a hero.

**Aiming.** What is highlighted must be exactly what is hit. An ability on one monster (`single` in `abilities.ts`) highlights that monster and
sends its id. So far only Heartseeker does. Forked lightning and Storm ride could.

**Look.** Dim, moonlit slate-blue with warm firelight and rain, wet masonry, seen from 45 degrees. The owner gave concept images in
chat, which are not in the repository, and wants to get closer to them. A version with five times the polygons (`npm run build:high`) did not run on their laptop.
Quality drops by itself to hold about 40 frames a second (`pace.ts`). Frames in which nothing moves, as while paused, are not counted (`rest()`, 0.37.0, as asked): browsers slow a page nobody looks at. If a simpler picture is no quicker, as on a phone that holds pages to 30, it goes back up.

**Spells and shots** (0.25.0, `magic.ts`). The owner found them primitive beside the ground, whose wet detail and reflections they like: leave that alone.
- *Puffs* are flames, smoke, mist, motes, leaves and drops, *ribbons* are lightning and streaks, *crystals* are ice and rock. Each kind is one pool drawn in one go and moved by the graphics card.
- `Effects` turns them into `cloud`, `beam`, `spikes`, `wave`, `slash` and so on. `ELEMENTS` in `render.ts` says what the wave of an ability is made of, and `GLOWING` what each caster's shots look like.
- Keep colours low: puffs lie on top of each other and soon go white. Crystals must not hide who is fighting, and do not grow outside the walls (`isOpen`).
- After emptying a pool, name the whole of it as changed, or only what is added next is sent to the card and the old ones stay.
- Lamps were "almost blinding" at the finest step. Real lights near a fire hang higher and shine half as much, and the gleam on wet ground has a ceiling (`directSpecular` in `materials.ts`).

**Loading** (0.25.0, `loading.ts`). Everything is made before the first menu, as asked, so that nobody waits in a lobby. Add new work there with `loading.add()`.
The words and shares are only for show. The ground took 22 seconds of the machine this was built on and now takes 5, as each spot looks only at the trees near it.

**Speed** (0.22.0). The owner asked for twice as smooth with fewer resources, allows 30 seconds of loading for it, and welcomes a cartoon look on phones.
Steps 0 to 4 on a computer are the moonlit look, 5 and 6 the cartoon as a last resort. Touch screens always get the cartoon, at five sharpnesses.
- Rain was under 2% of the cost, so it stayed on computers down to step 3. Cartoon and step 4 have none. The cost was monsters drawn one by one (nearly half), shadows and lamps.
- Monsters are drawn a kind at a time (`crowd.ts`). Heroes and the helper are still drawn alone. Below step 0 the ground and lamplight are worked out once, and nothing uses point lights.
- `tools/bench.cjs`, 60 monsters at 683×384, drawn without a graphics card, in thousandths of a second a frame, before and after: the usual step 2, 1371 and 628. The simplest, 165 and 33.
  A phone's usual step now takes 49. Script time 10 to 13 before, 3 to 5 now. Only the comparison means anything.
- `rehearse()` draws one of everything behind the loading screen, as a shader first met in a fight is a hitch. A new kind of effect should be drawn there too.
  Effects' materials are left undisposed on purpose, as disposing of the last one throws its shader away.
- Scenery needs a `toon` shape (`place.ts`) if the ordinary one is heavy, or `null` to leave it out of the cartoon.

**Sound** is made in code (`sound.ts`): effects and no music. Each is a list of layers. Keep new ones about as loud as their kin.
The owner heard the steady rain and wind as a hiss, so since 0.31.2 **nothing may sound all the time**: rain is three to seven soft drops every 5 to 12 seconds, only where rain is drawn.
Each hero has a weapon (`WEAPONS`) with a sound for the swing or shot and one for the landing. Bright noise is what makes a sound hiss: use low, narrow noise and tones.

**Later, not now:** ramps and tunnels, an intellect hero who turns intellect into physical damage.

## Technical rules

- TypeScript and Vite. The build is one self-contained HTML file. All art is made in code; there are no image or model files.
- `src/rules/` runs without a screen at a fixed 30 ticks a second and must not import from `src/client/`. Player actions are
  commands. **Never `Math.random()` in the rules**: use the seeded one.
  **Never `Math.sin`, `cos`, `atan2`, `pow` or the like either**: browsers differ in the last digit, and co-op would drift apart. Use `trig.ts`.
  Nothing about one screen (such as whose hero it is) may reach the rules.
- Heroes, monsters, waves, abilities and items are data. An ability does everything it has a field for, so most new
  ones need only data. Passives, buffs and items are all bonuses added up in `heroStats()`.
- `hero.mana` is fury for a hero with `fury`.
- Desktop, mouse and keyboard first. Touch must not change it.

## Checking a change

    npm run typecheck
    npm test                          # 309 tests at 0.41.0
    npm run build
    tools/balance.sh plain "1 2 3" 28 # which wave each hero loses at, no items. Several seeds share one queue
    tools/balance.sh items 1 40       # the same, buying items. Pick heroes with HEROES="0 2 6"
    tools/balance.sh tomes 1 28       # buying nothing but tomes. `low` is time below a quarter of full mana, `drunk` mana potions. NOMIDDLE=1 leaves out the middle shop
    BUILD="hawkCloak thirstingBlade splitter" GRANDBUILD="eagleMantle vampireBlade" tools/balance.sh items 1 40  # with other items
    HEROES="0,6 0,2,6,10" tools/balance.sh plain 1 28  # teams of two and of four. Fours need SECONDS_EACH=165
    PLAYERS=4 tools/crowd.sh 1 1 12   # the same as below with overlapping waves
    npx rolldown tools/bots.ts --platform node --file /tmp/bots.mjs && node /tmp/bots.mjs 2,4 1 30  # bots playing Berserker and Stormcaller. IDLE=1: the first hero does nothing
    tools/crowd.sh 2 1 25             # waves with nobody fighting: must end with "left 0"
    node tools/bench.cjs 4,2          # time a frame takes at those picture steps. Needs `npx vite --port 5199`. TOUCH=1 for phones

To try co-op without the public service, run the `peer` package from npm on some port with `--host 127.0.0.1` (outside the project), build with
`VITE_INTRODUCER=127.0.0.1:<port>`, and open the file in several browsers.

Then play it in a browser. In `npm run dev`, `window.game` gives `world()` and `renderer` for setting up a scene. `tools/still.cjs` takes pictures
of a staged fight, and `tools/look-*.cjs` play the guide, a phone with bots, and a game between a computer and a phone. Check the hero choice screen at 1366×768 and 1000×700.

For a new version: raise it in `package.json` and `package-lock.json` (two places), copy `dist/index.html` to `builds/`, update the README, push.

## Things that went wrong before

- **Crowds locked solid** where the two routes meet once waves were doubled. Nothing died or leaked, so balance runs looked merely odd: the same gold and
  level at wave 14 and at wave 19. Run `tools/crowd.sh` after any change to waves, movement or the map.
- **Pointing dead centre at a monster picked its neighbour**: the distance squared came out just below zero, and its root was not a number.
- **Units stuck for ever at a corner** the straight line only just clipped. They now slide past.
- **A button does nothing while another finger is on the map**: browsers send no click then. `touch.ts` presses it when the finger comes down (`AT_ONCE`).
- **A release failed on a test that ran out of time**, as GitHub's machine is two to three times slower than the one used here. Tests that play whole games have a limit of 20 seconds. Look at the run after every push.
- **A test that waits for something with `while` hung the whole run**. Give it a limit.
- GitHub Pages must have its source set to **GitHub Actions**. Set to a branch, it shows the unbuilt page: bare text and no game.
- Effect colours have to be dark, as the glow brightens them; thick beams turn white. No `\n` in single-quoted shader strings.
- Pictures taken from a machine with no graphics card are slow, and say nothing about frame rate.
