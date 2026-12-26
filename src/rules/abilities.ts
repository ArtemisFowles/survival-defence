import { ABILITIES, atRank, BURN, FLOW, type Ability, type AbilityId } from '../data/abilities';
import type { Point } from '../data/level';
import { SUMMONS } from '../data/summons';
import { HEROES, MONSTERS, monsterType, type MonsterType } from '../data/units';
import { applyOnHit, gainFury, hurtByAbility, pierced, provoke } from './combat';
import { distance, pointAlong, progressAlong } from './geometry';
import { nextRandom } from './random';
import { formOf, guardStats, heroStats } from './stats';
import { callSummon, ringOf, sendSummons, standing } from './summons';
import { alive, chainFrom } from './targets';
import { dragTowards } from './movement';
import { clearLine, nearestFit } from './terrain';
import { TICKS_PER_SECOND, toTicks, type Dash, type Guard, type GameEvent, type Hero, type Monster, type Ride, type World, type Zone } from './world';
import { asin, atan2, cos, sin } from './trig';

/** What a key does now, and at which rank. Another form can have abilities of its own. */
export function abilityIn(hero: Hero, slot: number): { id: AbilityId; ability: Ability; rank: number } | undefined {
  const changed = formOf(hero.buffs);
  const other = changed?.form.abilities[slot] as AbilityId | undefined;
  if (changed && other) return { id: other, ability: ABILITIES[other], rank: changed.rank + 1 };
  const id = HEROES[hero.type].abilities[slot];
  return id && { id, ability: ABILITIES[id], rank: hero.abilities[slot]?.rank ?? 0 };
}

/** Seconds until an ability is ready again. Another form can never be kept up for more than half the time, as what it can do is free. */
export function cooldownOf(ability: Ability, rank: number, reduction: number): number {
  const seconds = ability.cooldownSeconds * (1 - reduction);
  return ability.form ? Math.max(seconds, ability.buff!.seconds[rank]! * 2) : seconds;
}

/** Why an ability cannot be learned or improved now, or null if it can. */
export function whyNotLearn(hero: Hero, slot: number): string | null {
  const id = HEROES[hero.type].abilities[slot];
  const state = hero.abilities[slot];
  if (!id || !state) return 'No such ability';
  const needed = ABILITIES[id].levelNeeded[state.rank];
  if (needed === undefined) return 'Fully learned';
  if (hero.level < needed) return `Needs level ${needed}`;
  if (hero.skillPoints < 1) return 'No skill points';
  // The buttons then show what the form lends, which is not what would be learned. The point keeps.
  if (formOf(hero.buffs)) return 'Wait until you are yourself again';
  return null;
}

export function learn(hero: Hero, slot: number): void {
  if (whyNotLearn(hero, slot)) return;
  hero.abilities[slot]!.rank++;
  hero.skillPoints--;
}

/** Why an ability cannot be cast now, or null if it can. */
export function whyNotCast(hero: Hero, slot: number): string | null {
  const found = abilityIn(hero, slot);
  const state = hero.abilities[slot];
  if (!found || !state) return 'No such ability';
  if (found.rank === 0) return 'Not learned yet';
  if (found.ability.passive) return 'Always at work';
  if (hero.dash || hero.ride) return 'Still moving';
  if (hero.holding?.slot === slot) return 'Already at it';
  if (state.cooldown > 0) return 'Not ready yet';
  if (hero.mana < found.ability.mana) return heroStats(hero).fury ? 'Not enough fury' : 'Not enough mana';
  return null;
}

/** Whether using an ability now would send those it called to another place: until it is ready again, for as long as any of them stand. */
export function canSend(world: World, hero: Hero, slot: number): boolean {
  const found = abilityIn(hero, slot);
  const { summon } = found?.ability ?? {};
  return !!summon && found!.rank > 0 && hero.respawnIn === 0 && hero.abilities[slot]!.cooldown > 0 && standing(world, hero, summon.kind).length > 0;
}

/** Where an ability would really take effect, given the place chosen for it. */
export function castPoint(world: World, hero: Hero, ability: Ability, at: Point): Point {
  const here = { x: hero.x, y: hero.y };
  const { castRange, dash, line, cone, beam } = ability;
  if (castRange === undefined) return here;
  const away = distance(here, at);
  if (dash) {
    const to = away > castRange ? pointAlong(here, at, castRange / away) : at;
    return nearestFit(world.level, to, HEROES[hero.type].radius);
  }
  // A line, cone or beam always runs its whole length.
  if (line || cone || beam) return away > 0 ? pointAlong(here, at, castRange / away) : { x: here.x + castRange, y: here.y };
  return { x: at.x, y: at.y };
}

/** Casts at once if it can and the place is in range. Returns false only if it is too far away. */
export function castIfInRange(
  world: World,
  hero: Hero,
  slot: number,
  at: Point,
  events: GameEvent[],
): boolean {
  if (canSend(world, hero, slot)) {
    sendSummons(world, hero, abilityIn(hero, slot)!.ability.summon!.kind, at);
    return true;
  }
  if (whyNotCast(hero, slot)) return true;
  const { id, ability, rank: known } = abilityIn(hero, slot)!;
  const from = { x: hero.x, y: hero.y };
  const centre = castPoint(world, hero, ability, at);
  const needsRange = ability.castRange !== undefined && !ability.dash && !ability.line && !ability.cone && !ability.beam;
  if (needsRange && distance(hero, centre) > ability.castRange!) return false;

  const state = hero.abilities[slot]!;
  const rank = known - 1;
  const chain = ability.chain
    ? chainFrom(world, centre, { targets: ability.chain.targets[rank]!, hop: ability.chain.hop, firstHop: CHAIN_REACH })
    : [];
  if (ability.chain && chain.length === 0) {
    events.push({ type: 'noTarget', heroId: hero.id });
    return true;
  }

  hero.mana -= ability.mana;
  const { cooldownReduction } = heroStats(hero);
  state.cooldown = toTicks(cooldownOf(ability, rank, cooldownReduction));
  events.push({ type: 'cast', heroId: hero.id, ability: id, ...centre, from });
  helpCaster(world, hero, id, rank, centre);

  if (chain.length > 0 && ability.ride) {
    settle(hero);
    hero.ride = { ability: id, rank, targetId: chain[0]!.id, from, struck: [], left: ability.chain!.targets[rank]!, ticksLeft: RIDE_TICKS };
  } else if (chain.length > 0) {
    events.push({ type: 'chain', heroId: hero.id, points: chain.map(({ x, y }) => ({ x, y })), ability: id });
    for (const monster of chain) strike(world, hero, id, rank, monster, events);
  }
  if (ability.beam) {
    const facing = atan2(centre.y - from.y, centre.x - from.x);
    hero.holding = { slot, nextPulseIn: 1, beam: { facing, wanted: facing, ticksLeft: toTicks(ability.beam.seconds[rank]!) } };
    hero.order = { type: 'idle', post: from };
    addToFlow(hero);
    return true;
  }
  if (ability.hold) {
    hero.holding = { slot, nextPulseIn: 1 };
    addToFlow(hero);
    return true;
  }
  if (ability.line && ability.pulses) {
    layZone(world, hero, id, rank, from, { to: centre, width: ability.line.width });
  } else if (ability.line || ability.cone) {
    const struck = ability.line
      ? monstersInLine(world, from, centre, ability.line.width)
      : monstersInCone(world, from, centre, ability.cone!.degrees);
    for (const monster of struck) strike(world, hero, id, rank, monster, events);
    const killed = struck.filter((m) => !alive(m)).sort((a, b) => distance(a, centre) - distance(b, centre))[0];
    if (ability.againAfterKill !== undefined && killed) {
      state.cooldown = Math.min(state.cooldown, toTicks(ability.againAfterKill));
      events.push({ type: 'killingBlow', heroId: hero.id, x: killed.x, y: killed.y });
    }
  }
  if (ability.dash === 'blink') {
    Object.assign(hero, centre);
    settle(hero);
  } else if (ability.dash) {
    const landing = ability.dash === 'leap' ? { ability: id, rank } : null;
    hero.dash = { to: centre, ticksLeft: DASH_TICKS, landing };
    addToFlow(hero);
    return true; // A leap does the rest when it lands.
  }
  if (ability.radius !== undefined && !ability.shared) strikeArea(world, hero, id, rank, centre, events);
  addToFlow(hero);
  return true;
}

/** Counts an ability just cast towards those that follow. */
function addToFlow(hero: Hero): void {
  if (heroStats(hero).flow === 0) return;
  hero.flow = { casts: Math.min(FLOW.most, hero.flow.casts + 1), ticksLeft: toTicks(FLOW.seconds) };
}

/** How far from the chosen place the first monster of a chain can be. */
export const CHAIN_REACH = 120;
export const DASH_TICKS = 9;
const PULL_TICKS = 8;
/** Of the time for each monster of a ride, this much is spent getting there. */
const RIDE_TICKS = 3;
/** The gap between a riding hero and the monster it has just gone behind, to turn round and strike. */
const RIDE_GAP = 10;

/** The parts of an ability that are for the hero: shield, buffs, hiding and company. */
function helpCaster(world: World, hero: Hero, id: AbilityId, rank: number, centre: Point): void {
  const ability: Ability = ABILITIES[id];
  const { abilityPower, health } = heroStats(hero);
  const power = 1 + abilityPower;
  if (ability.shield) {
    const { amount, ofHealth } = ability.shield;
    hero.shield = Math.round(amount[rank]! * power + (ofHealth?.[rank] ?? 0) * health);
    hero.shieldFor = toTicks(ability.shield.seconds);
  }
  if (ability.buff) {
    const ticksLeft = toTicks(ability.buff.seconds[rank]!);
    const inArea = (unit: Hero | Guard, radius: number) => distance(unit, centre) <= ability.radius! + radius;
    const gaining = ability.shared
      ? world.heroes.filter((h) => h.respawnIn === 0 && inArea(h, HEROES[h.type].radius))
      : [hero];
    for (const one of gaining) {
      one.buffs = one.buffs.filter((b) => b.ability !== id);
      one.buffs.push({ ability: id, rank, ticksLeft });
    }
    const { healthPerSecond = 0, healthShare = 0 } = ability.buff.stats[rank]!;
    if (ability.shared && healthPerSecond + healthShare > 0) {
      for (const guard of world.guards) {
        if (!inArea(guard, SUMMONS[guard.kind].radius)) continue;
        const aSecond = healthPerSecond * power + healthShare * guardStats(guard).health;
        guard.mending = { perTick: aSecond / TICKS_PER_SECOND, ticksLeft, ability: id, rank };
      }
    }
    // What the new form can do is ready at once.
    ability.form?.abilities.forEach((_, slot) => (hero.abilities[slot]!.cooldown = 0));
  }
  if (ability.summon) {
    const { kind, count, older } = ability.summon;
    for (const spot of ringOf(world, kind, centre, count[rank]!)) callSummon(world, hero, kind, spot, older?.[rank]);
  }
}

/** Everything an ability does to the monsters round a place. */
function strikeArea(
  world: World,
  hero: Hero,
  id: AbilityId,
  rank: number,
  centre: Point,
  events: GameEvent[],
): void {
  const ability: Ability = ABILITIES[id];
  const near = monstersWithin(world, centre, ability.radius!);
  if (!ability.pulses && !ability.ball) {
    for (const monster of near) strike(world, hero, id, rank, monster, events, centre);
    if (ability.fury) gainFury(hero, Math.min(ability.fury.most, near.length * ability.fury.perMonster));
    return;
  }
  for (const monster of near) stun(monster, ability, rank);
  layZone(world, hero, id, rank, centre, null);
}

/** Leaves something behind that goes on dealing damage. */
function layZone(world: World, hero: Hero, id: AbilityId, rank: number, centre: Point, strip: Zone['strip']): void {
  const ability: Ability = ABILITIES[id];
  const { slow, ball } = ability;
  // A ball strikes by shooting, and is gone after its one long beat.
  const pulses = ability.pulses ?? { count: 1, everySeconds: ball!.seconds };
  world.zones.push({
    id: world.nextId++,
    ability: id,
    heroId: hero.id,
    ...centre,
    follows: pulses.follows ?? false,
    radius: ability.radius ?? 0,
    strip,
    damage: damageOf(hero, ability, rank),
    slow: slow ? { toSpeed: atRank(slow.toSpeed, rank), ticks: toTicks(slow.seconds[rank]!) } : null,
    pulsesLeft: pulses.count,
    ticksBetween: toTicks(pulses.everySeconds),
    nextPulseIn: ball ? toTicks(ball.seconds) : 1,
    ...(ball && { shooting: { nextIn: 0, targetId: 0 } }),
  });
}

/** Everything an ability does to one monster. */
function strike(
  world: World,
  hero: Hero,
  id: AbilityId,
  rank: number,
  monster: Monster,
  events: GameEvent[],
  middle: Point = hero,
): void {
  const ability: Ability = ABILITIES[id];
  stun(monster, ability, rank);
  if (ability.rootSeconds) monster.rootedFor = Math.max(monster.rootedFor, holdTicks(monster, ability.rootSeconds[rank]!));
  if (ability.weaken) {
    const { more, seconds } = ability.weaken;
    // A lesser mark never replaces a greater one.
    const already = monster.vulnerableFor > 0 ? monster.vulnerableTo : 1;
    monster.vulnerableTo = Math.max(already, 1 + more[rank]!);
    monster.vulnerableFor = toTicks(seconds);
    provoke(monster, hero);
  }
  if (ability.taunt) provoke(monster, hero, true);
  if (ability.slow) {
    slowDown(monster, atRank(ability.slow.toSpeed, rank), toTicks(ability.slow.seconds[rank]!));
    provoke(monster, hero);
  }
  if (ability.hamper) {
    monster.hamperedFor = toTicks(ability.hamper.seconds);
    monster.hamperedTo = atRank(ability.hamper.toDamage, rank);
    monster.hamperedPace = ability.hamper.pace ?? 1;
  }
  if (ability.pull) pull(world, hero, monster, id, middle, events);
  const damage = damageOf(hero, ability, rank);
  if (damage <= 0) return;
  const dealt = hurtByAbility(world, hero, monster, damage, events);
  if (ability.onHitChance && nextRandom(world) < ability.onHitChance) applyOnHit(world, hero, monster, dealt, events);
}

function damageOf(hero: Hero, ability: Ability, rank: number): number {
  const { abilityPower, damage, spellDamage } = heroStats(hero);
  if (!ability.damage) return 0;
  return Math.round(ability.damage[rank]! * (1 + abilityPower) + spellDamage + (ability.attackShare?.[rank] ?? 0) * damage);
}

function stun(monster: Monster, { stunSeconds }: Ability, rank: number): void {
  if (!stunSeconds) return;
  monster.stunnedFor = Math.max(monster.stunnedFor, holdTicks(monster, stunSeconds[rank]!));
}

/** How long a monster is stunned or rooted. */
const holdTicks = (monster: Monster, seconds: number) => toTicks(monsterType(monster.type).boss ? seconds / 2 : seconds);

function slowDown(monster: Monster, toSpeed: number, ticks: number): void {
  monster.slowedFor = ticks;
  monster.slowedTo = toSpeed;
}

/** Where a monster stands once dragged to a hero's side, or null if it is there already. */
function besideHero(hero: Hero, monster: Monster): Point | null {
  const gap = HEROES[hero.type].radius + MONSTERS[monster.type].radius + 4;
  const away = distance(hero, monster);
  return away > gap ? pointAlong(hero, monster, gap / away) : null;
}

/** Where a monster ends up when a group is dragged to one place: close to it, on its own side. */
function closeTo(middle: Point, monster: Monster): Point | null {
  const gap = MONSTERS[monster.type].radius + 6;
  const away = distance(middle, monster);
  return away > gap ? pointAlong(middle, monster, gap / away) : null;
}

/** Sets a monster sliding to the hero's side or to a place, unless it is too heavy or behind a wall. */
function pull(world: World, hero: Hero, monster: Monster, id: AbilityId, middle: Point, events: GameEvent[]): void {
  const type: MonsterType = MONSTERS[monster.type];
  const ability: Ability = ABILITIES[id];
  const toHero = ability.pull === 'toHero';
  const to = toHero ? besideHero(hero, monster) : closeTo(middle, monster);
  if (type.heavy || !to || !clearLine(world.level, toHero ? hero : middle, monster, 0)) return;
  monster.pulledBy = { heroId: hero.id, to: toHero ? null : to, ticksLeft: PULL_TICKS };
  events.push({ type: 'pulled', heroId: hero.id, monsterId: monster.id, ability: id });
}

/** Moves a dragged monster one tick, as far as the bodies in its way allow. Returns false if it is not being dragged. */
export function slide(world: World, monster: Monster): boolean {
  const { pulledBy } = monster;
  if (!pulledBy) return false;
  const hero = world.heroes.find((h) => h.id === pulledBy.heroId && h.respawnIn === 0);
  const to = pulledBy.to ?? (hero && besideHero(hero, monster));
  if (to) {
    dragTowards(world, monster, MONSTERS[monster.type].radius, to, distance(monster, to) / pulledBy.ticksLeft);
  }
  if (!to || --pulledBy.ticksLeft === 0) monster.pulledBy = null;
  return true;
}

/** Moves a dashing hero one tick, and lands it at the end. */
export function continueDash(world: World, hero: Hero, dash: Dash, events: GameEvent[]): void {
  Object.assign(hero, pointAlong(hero, dash.to, 1 / dash.ticksLeft));
  if (--dash.ticksLeft > 0) return;
  hero.dash = null;
  settle(hero);
  if (!dash.landing) return;
  const { ability, rank } = dash.landing;
  events.push({ type: 'landed', heroId: hero.id, ability, x: hero.x, y: hero.y });
  strikeArea(world, hero, ability, rank, { x: hero.x, y: hero.y }, events);
}

/** Takes a riding hero one tick further: through a monster to right behind it, a blow from there, and on to the next. */
export function continueRide(world: World, hero: Hero, ride: Ride, events: GameEvent[]): void {
  const { hop } = (ABILITIES[ride.ability] as Ability).chain!;
  const { everySeconds } = (ABILITIES[ride.ability] as Ability).ride!;
  if (ride.targetId === 0 && --ride.ticksLeft > 0) return;
  let target = world.monsters.find((m) => m.id === ride.targetId && alive(m));
  if (!target) {
    // Chosen only now, as they move about and die meanwhile.
    if (ride.left > 0) target = nextOfRide(world, hero, ride, hop);
    if (!target) {
      hero.ride = null;
      if (hero.order.type === 'idle') hero.order.post = { x: hero.x, y: hero.y };
      return;
    }
    ride.targetId = target.id;
    ride.from = { x: hero.x, y: hero.y };
    ride.ticksLeft = RIDE_TICKS;
  }
  const from = { x: hero.x, y: hero.y };
  const { radius } = HEROES[hero.type];
  // Seen from where it set off, as it may be past the monster already.
  const away = distance(ride.from, target);
  const beyond = away + radius + MONSTERS[target.type].radius + RIDE_GAP;
  const to = away > 0 ? pointAlong(ride.from, target, beyond / away) : { x: target.x + beyond, y: target.y };
  Object.assign(hero, nearestFit(world.level, pointAlong(hero, to, 1 / ride.ticksLeft), radius));
  if (--ride.ticksLeft > 0) return;
  events.push({ type: 'chain', heroId: hero.id, points: [{ x: target.x, y: target.y }], from, ability: ride.ability });
  ride.struck.push(target.id);
  ride.left--;
  ride.targetId = 0;
  ride.ticksLeft = toTicks(everySeconds) - RIDE_TICKS + 1;
  strike(world, hero, ride.ability, ride.rank, target, events);
  const { pierce } = heroStats(hero);
  if (pierce === 0) return;
  const damage = Math.round(damageOf(hero, ABILITIES[ride.ability], ride.rank) * pierce);
  for (const monster of pierced(world, hero, hero, target, events)) hurtByAbility(world, hero, monster, damage, events);
}

/** Whoever in reach was struck least so far, the closest first. Never the same one twice in a row, unless it is alone. */
function nextOfRide(world: World, hero: Hero, { struck }: Ride, hop: number): Monster | undefined {
  const inReach = world.monsters.filter((m) => alive(m) && distance(m, hero) <= hop);
  const others = inReach.filter((m) => m.id !== struck[struck.length - 1]);
  const times = (m: Monster) => struck.filter((id) => id === m.id).length;
  return (others.length > 0 ? others : inReach).sort((a, b) => times(a) - times(b) || distance(a, hero) - distance(b, hero))[0];
}

/** After a jump, a walk to somewhere no longer makes sense. Steering and attacking carry on. */
function settle(hero: Hero): void {
  if (hero.order.type === 'steer' || hero.order.type === 'attack') return;
  hero.order = { type: 'idle', post: { x: hero.x, y: hero.y } };
}

/** The beam a hero is standing still for, if any. */
export function beamOf(hero: Hero): { id: AbilityId; ability: Ability; rank: number; facing: number } | null {
  const beam = hero.holding?.beam;
  return beam ? { ...abilityIn(hero, hero.holding!.slot)!, facing: beam.facing } : null;
}

/** Turns a hero's beam towards a place, as fast as it can turn. */
export function turnBeam(hero: Hero, to: Point): void {
  const beam = hero.holding?.beam;
  if (beam && distance(hero, to) > 1) beam.wanted = atan2(to.y - hero.y, to.x - hero.x);
}

/**
 * The one monster a beam goes to: whichever is closest to its middle. Of several that are right in it, the first in the way.
 * Walls stop it.
 */
export function beamTarget(world: World, hero: Point, { beam, castRange }: Ability, facing: number): Monster | null {
  const end = { x: hero.x + cos(facing) * castRange!, y: hero.y + sin(facing) * castRange! };
  let best: { monster: Monster; off: number; along: number } | null = null;
  for (const monster of monstersInLine(world, hero, end, beam!.width)) {
    const along = progressAlong(monster, hero, end);
    const off = Math.max(0, distance(monster, pointAlong(hero, end, along)) - MONSTERS[monster.type].radius);
    if (best && (off > best.off || (off === best.off && along >= best.along))) continue;
    if (clearLine(world.level, hero, monster, 0)) best = { monster, off, along };
  }
  return best && best.monster;
}

function keepBeam(world: World, hero: Hero, holding: NonNullable<Hero['holding']>, events: GameEvent[]): void {
  const beam = holding.beam!;
  const { id, ability, rank } = abilityIn(hero, holding.slot)!;
  const { degreesPerSecond, everySeconds } = ability.beam!;
  hero.cooldown = Math.max(hero.cooldown, 2);
  const off = beam.wanted - beam.facing;
  const turn = atan2(sin(off), cos(off));
  const most = (degreesPerSecond * Math.PI) / 180 / TICKS_PER_SECOND;
  beam.facing = Math.abs(turn) <= most ? beam.wanted : beam.facing + Math.sign(turn) * most;
  if (--holding.nextPulseIn === 0) {
    holding.nextPulseIn = toTicks(everySeconds);
    const monster = beamTarget(world, hero, ability, beam.facing);
    if (monster) strike(world, hero, id, rank - 1, monster, events);
  }
  if (--beam.ticksLeft === 0) hero.holding = null;
}

/** Carries on with an ability whose key is held, for as long as there is something to feed it, or with a beam until its time is up. */
export function keepUp(world: World, hero: Hero, events: GameEvent[]): void {
  const { holding } = hero;
  if (!holding) return;
  if (holding.beam) return keepBeam(world, hero, holding, events);
  const { id, ability, rank } = abilityIn(hero, holding.slot)!;
  const { perSecond, everySeconds } = ability.hold!;
  hero.cooldown = Math.max(hero.cooldown, 2); // Too busy for ordinary attacks.
  hero.mana -= perSecond / TICKS_PER_SECOND;
  if (--holding.nextPulseIn === 0) {
    holding.nextPulseIn = toTicks(everySeconds);
    events.push({ type: 'whirl', heroId: hero.id, ability: id });
    strikeArea(world, hero, id, rank - 1, { x: hero.x, y: hero.y }, events);
  }
  if (hero.mana > 0) return;
  hero.mana = 0;
  hero.holding = null;
}

/** Burns whatever is close, for a hero that has that. Walls shelter monsters from it. */
export function burnAround(world: World, hero: Hero, events: GameEvent[]): void {
  if (world.tick % toTicks(BURN.everySeconds) !== 0) return;
  const { burn, burnRadius, abilityPower, spellDamage } = heroStats(hero);
  if (burn === 0) return;
  const damage = Math.round(burn * BURN.everySeconds * (1 + abilityPower) + spellDamage);
  for (const monster of monstersWithin(world, hero, burnRadius)) {
    if (clearLine(world.level, hero, monster, 0)) hurtByAbility(world, hero, monster, damage, events);
  }
}

export function updateBuffs(hero: Hero): void {
  for (const buff of hero.buffs) buff.ticksLeft--;
  hero.buffs = hero.buffs.filter((b) => b.ticksLeft > 0);
  if (hero.flow.ticksLeft > 0 && --hero.flow.ticksLeft === 0) hero.flow.casts = 0;
}

export function updateZones(world: World, events: GameEvent[]): void {
  world.zones = world.zones.filter((zone) => {
    const hero = world.heroes.find((h) => h.id === zone.heroId);
    if (!hero) return false;
    if (zone.follows) {
      if (hero.respawnIn > 0) return false;
      zone.x = hero.x;
      zone.y = hero.y;
    }
    if (zone.shooting) shootFrom(world, hero, zone, zone.shooting, events);
    if (--zone.nextPulseIn > 0) return true;
    if (zone.shooting) return false;
    zone.nextPulseIn = zone.ticksBetween;
    zone.pulsesLeft--;
    const ability: Ability = ABILITIES[zone.ability];
    const { strip } = zone;
    const inside = strip ? monstersInLine(world, zone, strip.to, strip.width) : monstersWithin(world, zone, zone.radius);
    for (const monster of inside) {
      if (zone.slow) slowDown(monster, zone.slow.toSpeed, zone.slow.ticks);
      if (ability.pull) pull(world, hero, monster, zone.ability, zone, events);
      hurtByAbility(world, hero, monster, zone.damage, events);
    }
    return zone.pulsesLeft > 0;
  });
}

/** A ball shoots like a hero who fights from afar: at whoever it shot last for as long as that one is in reach, then at the closest. */
function shootFrom(world: World, hero: Hero, zone: Zone, shooting: NonNullable<Zone['shooting']>, events: GameEvent[]): void {
  shooting.nextIn = Math.max(0, shooting.nextIn - 1);
  if (shooting.nextIn >= 1) return;
  const { shotSpeed: speed, everySeconds, crowd } = (ABILITIES[zone.ability] as Ability).ball!;
  const inReach = monstersWithin(world, zone, zone.radius).filter((m) => clearLine(world.level, zone, m, 0));
  // No more bolts for one that those on their way will kill.
  const coming = (m: Monster) => world.arrows.reduce((sum, a) => sum + (a.ball && a.targetId === m.id ? a.damage : 0), 0);
  const left = inReach.filter((m) => coming(m) < m.health);
  const target = left.find((m) => m.id === shooting.targetId) ?? left.sort((a, b) => distance(a, zone) - distance(b, zone))[0];
  if (!target) return;
  shooting.targetId = target.id;
  shooting.nextIn += everySeconds[Math.min(everySeconds.length - 1, Math.floor((inReach.length - 1) / crowd))]! * TICKS_PER_SECOND;
  const { x, y } = zone;
  world.arrows.push({ id: world.nextId++, heroId: hero.id, targetId: target.id, x, y, speed, damage: zone.damage, ball: true });
  events.push({ type: 'zap', heroId: hero.id, x, y });
}

/** Living monsters whose bodies touch a circle. Walls do not protect them. */
export function monstersWithin(world: World, centre: Point, radius: number): Monster[] {
  return world.monsters.filter((m) => alive(m) && distance(m, centre) <= radius + MONSTERS[m.type].radius);
}

/** Living monsters whose bodies touch a strip between two places. */
export function monstersInLine(world: World, a: Point, b: Point, width: number): Monster[] {
  return world.monsters.filter((m) => {
    const nearest = pointAlong(a, b, progressAlong(m, a, b));
    return alive(m) && distance(m, nearest) <= width / 2 + MONSTERS[m.type].radius;
  });
}

/** Living monsters whose bodies touch a wedge that opens from one place towards another. */
export function monstersInCone(world: World, from: Point, to: Point, degrees: number): Monster[] {
  const facing = atan2(to.y - from.y, to.x - from.x);
  const half = (degrees * Math.PI) / 360;
  return world.monsters.filter((m) => {
    const { radius } = MONSTERS[m.type];
    const away = distance(m, from);
    if (!alive(m) || away > distance(from, to) + radius) return false;
    if (away <= radius * 2) return true; // Right on top of it.
    const off = atan2(m.y - from.y, m.x - from.x) - facing;
    return Math.abs(atan2(sin(off), cos(off))) <= half + asin(radius / away);
  });
}
