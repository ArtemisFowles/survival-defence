import { ABILITIES, type Ability, type AbilityId } from '../data/abilities';
import type { Point } from '../data/level';
import { SUMMONS } from '../data/summons';
import { HEROES, MONSTERS, type MonsterType } from '../data/units';
import { hurtMonster, provoke, reveal } from './combat';
import { distance, pointAlong, progressAlong } from './geometry';
import { heroStats } from './stats';
import { callSummon } from './summons';
import { clearLine, nearestFit } from './terrain';
import { toTicks, type Dash, type GameEvent, type Hero, type Monster, type World } from './world';

export function abilityIn(hero: Hero, slot: number): { id: AbilityId; ability: Ability } | undefined {
  const id = HEROES[hero.type].abilities[slot];
  return id && { id, ability: ABILITIES[id] };
}

/** Why an ability cannot be learned or improved now, or null if it can. */
export function whyNotLearn(hero: Hero, slot: number): string | null {
  const found = abilityIn(hero, slot);
  const state = hero.abilities[slot];
  if (!found || !state) return 'No such ability';
  const needed = found.ability.levelNeeded[state.rank];
  if (needed === undefined) return 'Fully learned';
  if (hero.level < needed) return `Needs level ${needed}`;
  if (hero.skillPoints < 1) return 'No skill points';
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
  if (state.rank === 0) return 'Not learned yet';
  if (hero.dash) return 'Still moving';
  if (state.cooldown > 0) return 'Not ready yet';
  if (hero.mana < found.ability.mana) return 'Not enough mana';
  return null;
}

/** Where an ability would really take effect, given the place chosen for it. */
export function castPoint(world: World, hero: Hero, ability: Ability, at: Point): Point {
  const here = { x: hero.x, y: hero.y };
  const { castRange, dash, line } = ability;
  if (castRange === undefined) return here;
  const away = distance(here, at);
  if (dash) {
    const to = away > castRange ? pointAlong(here, at, castRange / away) : at;
    return nearestFit(world.level, to, HEROES[hero.type].radius);
  }
  // A line always runs its whole length.
  if (line) return away > 0 ? pointAlong(here, at, castRange / away) : { x: here.x + castRange, y: here.y };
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
  if (whyNotCast(hero, slot)) return true;
  const { id, ability } = abilityIn(hero, slot)!;
  const from = { x: hero.x, y: hero.y };
  const centre = castPoint(world, hero, ability, at);
  const needsRange = ability.castRange !== undefined && !ability.dash && !ability.line;
  if (needsRange && distance(hero, centre) > ability.castRange!) return false;

  const state = hero.abilities[slot]!;
  const rank = state.rank - 1;
  const chain = ability.chain ? chainFrom(world, centre, ability.chain, rank) : [];
  if (ability.chain && chain.length === 0) {
    events.push({ type: 'noTarget', heroId: hero.id });
    return true;
  }

  hero.mana -= ability.mana;
  state.cooldown = toTicks(ability.cooldownSeconds);
  reveal(hero);
  events.push({ type: 'cast', heroId: hero.id, ability: id, ...centre, from });
  helpCaster(world, hero, id, rank, centre);

  if (chain.length > 0) {
    events.push({ type: 'chain', heroId: hero.id, points: chain.map(({ x, y }) => ({ x, y })) });
    for (const monster of chain) strike(world, hero, ability, rank, monster, events);
  }
  if (ability.line) {
    for (const monster of monstersInLine(world, from, centre, ability.line.width)) {
      strike(world, hero, ability, rank, monster, events);
    }
  }
  if (ability.dash === 'blink') {
    Object.assign(hero, centre);
    settle(hero);
  } else if (ability.dash) {
    const landing = ability.dash === 'leap' ? { ability: id, rank } : null;
    hero.dash = { to: centre, ticksLeft: DASH_TICKS, landing };
    return true; // A leap does the rest when it lands.
  }
  if (ability.radius !== undefined) strikeArea(world, hero, id, rank, centre, events);
  return true;
}

export const DASH_TICKS = 9;
const PULL_TICKS = 8;

/** The parts of an ability that are for the hero: shield, healing, buffs, hiding and company. */
function helpCaster(world: World, hero: Hero, id: AbilityId, rank: number, centre: Point): void {
  const ability: Ability = ABILITIES[id];
  const power = 1 + heroStats(hero).abilityPower;
  if (ability.shield) {
    hero.shield = Math.round(ability.shield.amount[rank]! * power);
    hero.shieldFor = toTicks(ability.shield.seconds);
  }
  if (ability.heal) {
    hero.health = Math.min(heroStats(hero).health, hero.health + Math.round(ability.heal[rank]! * power));
  }
  if (ability.buff) {
    hero.buffs = hero.buffs.filter((b) => b.ability !== id);
    hero.buffs.push({ ability: id, rank, ticksLeft: toTicks(ability.buff.seconds[rank]!) });
  }
  if (ability.hide) {
    hero.hiddenFor = toTicks(ability.hide.seconds[rank]!);
    hero.ambush = Math.round(ability.hide.ambush[rank]! * power);
    hero.autoTargetId = null;
  }
  if (ability.summon) {
    const count = ability.summon.count[rank]!;
    const { kind } = ability.summon;
    for (let i = 0; i < count; i++) {
      // Side by side in a small ring.
      const angle = (i * Math.PI * 2) / count;
      const apart = count > 1 ? SUMMONS[kind].radius * 1.4 : 0;
      const spot = { x: centre.x + Math.cos(angle) * apart, y: centre.y + Math.sin(angle) * apart };
      callSummon(world, hero, kind, nearestFit(world.level, spot, SUMMONS[kind].radius));
    }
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
  if (!ability.pulses) {
    for (const monster of near) strike(world, hero, ability, rank, monster, events);
    return;
  }
  for (const monster of near) stun(monster, ability, rank);
  const { slow, pulses } = ability;
  world.zones.push({
    id: world.nextId++,
    ability: id,
    heroId: hero.id,
    ...centre,
    follows: pulses.follows ?? false,
    radius: ability.radius!,
    damage: damageOf(hero, ability, rank),
    slow: slow ? { toSpeed: slow.toSpeed, ticks: toTicks(slow.seconds[rank]!) } : null,
    pulsesLeft: pulses.count,
    ticksBetween: toTicks(pulses.everySeconds),
    nextPulseIn: 1,
  });
}

/** Everything an ability does to one monster. */
function strike(
  world: World,
  hero: Hero,
  ability: Ability,
  rank: number,
  monster: Monster,
  events: GameEvent[],
): void {
  stun(monster, ability, rank);
  if (ability.slow) {
    slowDown(monster, ability.slow.toSpeed, toTicks(ability.slow.seconds[rank]!));
    provoke(monster, hero);
  }
  if (ability.pull) pull(world, hero, monster, events);
  const damage = damageOf(hero, ability, rank);
  if (damage > 0) hurtMonster(world, hero, monster, damage, events);
}

function damageOf(hero: Hero, ability: Ability, rank: number): number {
  return Math.round((ability.damage?.[rank] ?? 0) * (1 + heroStats(hero).abilityPower));
}

function stun(monster: Monster, { stunSeconds }: Ability, rank: number): void {
  if (!stunSeconds) return;
  monster.stunnedFor = Math.max(monster.stunnedFor, toTicks(stunSeconds[rank]!));
}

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

/** Sets a monster sliding to the hero's side, unless it is too heavy or behind a wall. */
function pull(world: World, hero: Hero, monster: Monster, events: GameEvent[]): void {
  const type: MonsterType = MONSTERS[monster.type];
  if (type.heavy || !besideHero(hero, monster) || !clearLine(world.level, hero, monster, 0)) return;
  monster.pulledBy = { heroId: hero.id, ticksLeft: PULL_TICKS };
  events.push({ type: 'pulled', heroId: hero.id, monsterId: monster.id });
}

/** Moves a dragged monster one tick. Returns false if it is not being dragged. */
export function slide(world: World, monster: Monster): boolean {
  const { pulledBy } = monster;
  if (!pulledBy) return false;
  const hero = world.heroes.find((h) => h.id === pulledBy.heroId && h.respawnIn === 0);
  const to = hero && besideHero(hero, monster);
  if (to) {
    const next = pointAlong(monster, to, 1 / pulledBy.ticksLeft);
    Object.assign(monster, nearestFit(world.level, next, MONSTERS[monster.type].radius));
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

/** After a jump, a walk to somewhere no longer makes sense. Steering and attacking carry on. */
function settle(hero: Hero): void {
  if (hero.order.type === 'steer' || hero.order.type === 'attack') return;
  hero.order = { type: 'idle', post: { x: hero.x, y: hero.y } };
}

export function updateBuffs(hero: Hero): void {
  for (const buff of hero.buffs) buff.ticksLeft--;
  hero.buffs = hero.buffs.filter((b) => b.ticksLeft > 0);
  if (hero.hiddenFor > 0 && --hero.hiddenFor === 0) hero.ambush = 0;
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
    if (--zone.nextPulseIn > 0) return true;
    zone.nextPulseIn = zone.ticksBetween;
    zone.pulsesLeft--;
    for (const monster of monstersWithin(world, zone, zone.radius)) {
      if (zone.slow) slowDown(monster, zone.slow.toSpeed, zone.slow.ticks);
      hurtMonster(world, hero, monster, zone.damage, events);
    }
    return zone.pulsesLeft > 0;
  });
}

const alive = (m: Monster) => m.health > 0;

/** Living monsters whose bodies touch a circle. Walls do not protect them. */
function monstersWithin(world: World, centre: Point, radius: number): Monster[] {
  return world.monsters.filter((m) => alive(m) && distance(m, centre) <= radius + MONSTERS[m.type].radius);
}

/** Living monsters whose bodies touch a strip between two places. */
function monstersInLine(world: World, a: Point, b: Point, width: number): Monster[] {
  return world.monsters.filter((m) => {
    const nearest = pointAlong(a, b, progressAlong(m, a, b));
    return alive(m) && distance(m, nearest) <= width / 2 + MONSTERS[m.type].radius;
  });
}

/** How far from the chosen place the first monster of a chain can be. */
const CHAIN_REACH = 120;

/** The monsters a bolt would jump between, each one once. */
function chainFrom(
  world: World,
  at: Point,
  { targets, hop }: NonNullable<Ability['chain']>,
  rank: number,
): Monster[] {
  const hit: Monster[] = [];
  let from = at;
  while (hit.length < targets[rank]!) {
    const next = world.monsters
      .filter((m) => alive(m) && !hit.includes(m))
      .filter((m) => distance(m, from) <= (hit.length === 0 ? CHAIN_REACH : hop))
      .sort((p, q) => distance(p, from) - distance(q, from))[0];
    if (!next) break;
    hit.push(next);
    from = next;
  }
  return hit;
}
