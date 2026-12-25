# What the original's heroes do: a source of ideas

The owner asked for this to be kept in mind when designing heroes, items and synergies. Read on 2026-12-24 from
<https://enfosmtguide.com/heroes.html> (the data is in its `scripts/heros.js`), and put in our own words.
**Ideas only**: names, art, text and exact numbers stay our own, as `CLAUDE.md` says.

How it is built: 32 heroes, each with an innate skill from the start, two skills from level 1, one from level 6 and an ultimate from
level 10. Each goes to rank 10, and damage grows 30 to 500 times over from rank 1 to 10. Ours have four abilities, with eight ranks each and four for the ultimate.
Numbers below are rank 1 to rank 10. The site has no numbers for the Revenant.

## Strength

| Hero | Innate | First two | Level 6 | Ultimate |
|---|---|---|---|---|
| Magic Infuser | may heal when hit | hits may stun around; crit and evasion | hits may strip armour | 40 s in which every hit bursts around the target |
| Holy Warrior | taunt | stuns a crowd 30 s and leaves it at 1 health, at the cost of own health; armour | returns 18 to 180% of damage taken | 40 s of far more health, damage, armour and spell immunity |
| Stonecrusher | strips armour around | damage and stun around; crit and evasion | much faster, but takes more damage | long rage: damage, armour, healing |
| Paladin | taunt | aura of healing and speed; crit and evasion | whole team cannot be hurt for 10 s | gives anyone damage and lifesteal |
| Weaponsmith | charges the hammer: triple base damage for 4.5 s, and changes the next skill | stun around (charged: also slows); crit and evasion | double damage but slower at first | **permanent** damage with every use (charged: twice as much) |
| Ahlen | lifesteal | hits may burst around; crit and evasion | kills one outright and stuns those around | cannot be hurt for 20 s |
| Blood Dancer | speed | blocks a hostile spell now and then; evasion | damage and slow around | 7 s of spinning damage |
| Troll Cannibal (ranged) | eats a corpse to heal | weakens attacks around; chance of 5 times damage | more damage while losing health | **takes the ultimate of any hero who falls**, for one use |
| Faenrae Champion | unseen when not attacking | curse on 4 to 7, unlocked by 20 kills; crit and evasion | gamble: kill, stun, halve or nothing | becomes a ranged unit with splash |
| Entropist | aura of speed | damage and stun around; shield | strong slow in a wide area | spears: damage and stun over a wide area |
| Cabalist | oil: slower, and misses more | fireball every 3 s with stun; shield | burns around while draining mana | cone of fire that goes on burning |
| Cleric | allies nearby return to life sooner | holds an area 20 s; returns from death herself | may block a flat amount | bolts around while standing still |
| Spiked Tree | bark: damage and armour | plain strength; poison gas that also strips armour | aura that returns damage for everyone near | holds one hero |
| Empath | sleep on a hero | restores own health and mana; gives own health and mana to an ally | aura of armour | makes a random item |
| Battle Chanter | nobody near can attack or cast, 20 s | wide slow; crit and evasion | aura that strips armour | **resets an ally's cooldowns** |
| Trader | runs unseen | makes the second currency; calls a shop with special goods | aura of more gold for kills | bomb |

## Agility

| Hero | Innate | First two | Level 6 | Ultimate |
|---|---|---|---|---|
| Ranger (longest range) | marks a kind of enemy: stun and extra damage | roots one, nearly without pause; aura of damage | chance of 11 to 20 times damage | calls beasts |
| Thief | steals gold | half of hits stun and hurt more; evasion | unseen, then one huge hit | hits poison and slow |

## Intellect

| Hero | Innate | First two | Level 6 | Ultimate |
|---|---|---|---|---|
| Sniper | stance: cannot move, but huge range and shots that pierce | pays mana for damage on each shot; chance to kill outright | grenade from far off | attack speed |
| Hypnotist | ward that returns mana | permanent attributes for an ally; copies a unit | turns a crowd harmless | slivers that follow and strike |
| Bard | mana for the team's helper | more experience for an ally; mana for all near | makes enemies unable to attack, slow, and **weaker to spells** | sirens fight for them |
| Time Mage | teleport | haste for an ally; slow | aura of slow | freezes everyone for 30 s |
| Shadow Priest | a life for the team | drains experience; a skill that only **improves the others** | copies an ally and heals them | random meteors with stun |
| Warlock | blocks a spell now and then | steals mana, twice over | stops a hero casting | burns all mana to kill those near |
| Evoker | halves one enemy's damage | cone; shield | chain lightning | ball lightning that stays |
| Moon Mage | moonbeam: a place that returns mana | cheap quick bolt; a sphere to set off later | gate that slows and **sends enemies to the moonbeam** | kills what stands in the moonbeam |
| Warrior Mage | makes an enemy drop an item | piercing line; shield | ice fort that enemies must attack | rain of fire |
| Summoner | spell shield for a summoned unit | fighters; archers | calls monsters from four waves ahead | flag: armour and speed for all near |
| Tempest | heals an area | throws back, for a **share of the health left**; shield | burst that hurts but cannot kill | tornadoes |
| Arcane Mistress | ten free casts of her first skill at random | quick bolt that freezes; shield | damage and slow | hailstorm |
| Mentalist | moonbeam, as above | halves health of all near the beam; **mana takes the damage** | hits also strike around, past armour | mana back quickly |
| Revenant | kills one at random every 10 s | raises the dead; wave that weakens and slows | bursts corpses | drains one until it dies |

## Patterns worth borrowing

These are our own conclusions, not the site's.

- **Gather, then burst.** Taunt, roots or the gate, then a big area. Holy Warrior alone: leave a crowd at 1 health, then taunt it onto returned damage.
- **A place that matters.** Moon Mage and Mentalist put down a spot, and their other skills work on it.
- **One skill that changes another.** Weaponsmith's charge, Arcane Mistress's free casts, Shadow Priest's skill that only improves the rest.
- **Strip first, then hit.** Lower armour helps those who attack; making enemies weak to spells but unable to attack helps casters. Good reasons to pick heroes as a team.
- **Pay with something else.** Health for damage, mana as a shield, all mana for one burst, standing still for range.
- **Corpses as a resource.** Eaten, raised or burst.
- **Allies' cooldowns, mana, experience and return to life** as things a support can give.
- **Growing for ever.** Permanent damage or attributes for every use, which rewards keeping it on cooldown.
- **Economy heroes**: gold for kills, a shop of their own, stolen gold, items made or dropped.

Beware of:
- Killing outright, a 90% critical chance and being beyond all harm for long. They suit damage that grows 500 times over, not our numbers.
- The same shield, or the same crit and evasion, on many heroes. Each of ours should differ.
- Skills used on rival heroes (sleep, silence, stolen experience or mana). They only make sense with a rival team, stage 6.

## Where ours stand

- Much the same already: taunt with thorns (Challenge), a form (Dragon form), chain and ball lightning, on-hit bursts, roots, summoned treants, frost that slows, a pull (Undertow, Grave pull).
- Hunter's mark already makes monsters take more damage from everyone.
- Nobody has yet: weakness to spells alone, marks on the ground that other skills use, corpses, mana as a shield, a stance, resetting or sharing cooldowns, skills that grow for ever, or gold.
- **Soul feast** (Soulbinder) has the same name as the Troll Cannibal's ultimate, by chance. Names are to be our own, so rename it if the owner agrees.
