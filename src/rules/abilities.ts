import { ABILITIES, BURN, FLOW, type Ability, type AbilityId } from '../data/abilities';
import type { Point } from '../data/level';
import { SUMMONS } from '../data/summons';
import { HEROES, MONSTERS, monsterType, type MonsterType } from '../data/units';
import { applyOnHit, gainFury, hurtMonster, provoke } from './combat';
import { distance, pointAlong, progressAlong } from './geometry';
import { nextRandom } from './random';
import { formOf, heroStats } from './stats';
import { callSummon } from './summons';
import { alive, chainFrom } from './targets';
import { clearLine, nearestFit } from './terrain';
import { TICKS_PER_SECOND, toTicks, type Dash, type Guard, type GameEvent, type Hero, type Monster, type World, type Zone } from './world';
import { asin, atan2, cos, sin } from './trig';

/** What a key does now, and at which rank. Another form can have abilities of its own. */
export function abilityIn(hero: Hero, slot: number): { id: AbilityId; ability: Ability; rank: number } | undefined {
  const changed = formOf(hero.buffs);
  const other = changed?.form.abilities[slot] as AbilityId | undefined;
  if (changed && other) return { id: other, ability: ABILITIES[other], rank: changed.rank + 1 };
  const id = HEROES[hero.type].abilities[slot];
  return id && { id, ability: ABILITIES[id], rank: hero.abilities[slot]?.rank ?? 0 };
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
  if (hero.dash) return 'Still moving';
  if (hero.holding?.slot === slot) return 'Already at it';
  if (state.cooldown > 0) return 'Not ready yet';
  if (hero.mana < found.ability.mana) return heroStats(hero).fury ? 'Not enough fury' : 'Not enough mana';
  return null;
}

/** Where an ability would really take effect, given the place chosen for it. */
export function castPoint(world: World, hero: Hero, ability: Ability, at: Point): Point {
  const here = { x: hero.x, y: hero.y };
  const { castRange, dash, line, cone } = ability;
  if (castRange === undefined) return here;
  const away = distance(here, at);
  if (dash) {
    const to = away > castRange ? pointAlong(here, at, castRange / away) : at;
    return nearestFit(world.level, to, HEROES[hero.type].radius);
  }
  // A line or cone always runs its whole length.
  if (line || cone) return away > 0 ? pointAlong(here, at, castRange / away) : { x: here.x + castRange, y: here.y };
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
  const { id, ability, rank: known } = abilityIn(hero, slot)!;
  const from = { x: hero.x, y: hero.y };
  const centre = castPoint(world, hero, ability, at);
  const needsRange = ability.castRange !== undefined && !ability.dash && !ability.line && !ability.cone;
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
  state.cooldown = toTicks(ability.cooldownSeconds * (1 - cooldownReduction));
  events.push({ type: 'cast', heroId: hero.id, ability: id, ...centre, from });
  helpCaster(world, hero, id, rank, centre);

  if (chain.length > 0) {
    events.push({ type: 'chain', heroId: hero.id, points: chain.map(({ x, y }) => ({ x, y })), ability: id });
    for (const monster of chain) strike(world, hero, id, rank, monster, events);
    if (ability.ride) {
      const last = chain.at(-1)!;
      const gap = HEROES[hero.type].radius + MONSTERS[last.type].radius + 4;
      Object.assign(hero, nearestFit(world.level, { x: last.x - gap, y: last.y }, HEROES[hero.type].radius));
      settle(hero);
    }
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
    if (ability.againAfterKill !== undefined && struck.some((m) => !alive(m))) {
      state.cooldown = Math.min(state.cooldown, toTicks(ability.againAfterKill));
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
    const healing = ability.buff.stats[rank]!.healthPerSecond ?? 0;
    if (ability.shared && healing > 0) {
      for (const guard of world.guards) {
        if (inArea(guard, SUMMONS[guard.kind].radius)) guard.mending = { perTick: (healing * power) / TICKS_PER_SECOND, ticksLeft };
      }
    }
    // What the new form can do is ready at once.
    ability.form?.abilities.forEach((_, slot) => (hero.abilities[slot]!.cooldown = 0));
  }
  if (ability.summon) {
    const count = ability.summon.count[rank]!;
    const { kind } = ability.summon;
    for (let i = 0; i < count; i++) {
      // Side by side in a small ring.
      const angle = (i * Math.PI * 2) / count;
      const apart = count > 1 ? SUMMONS[kind].radius * 1.4 : 0;
      const spot = { x: centre.x + cos(angle) * apart, y: centre.y + sin(angle) * apart };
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
  const { slow } = ability;
  const pulses = ability.pulses!;
  world.zones.push({
    id: world.nextId++,
    ability: id,
    heroId: hero.id,
    ...centre,
    follows: pulses.follows ?? false,
    radius: ability.radius ?? 0,
    strip,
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
    slowDown(monster, ability.slow.toSpeed, toTicks(ability.slow.seconds[rank]!));
    provoke(monster, hero);
  }
  if (ability.hamper) {
    monster.hamperedFor = toTicks(ability.hamper.seconds);
    monster.hamperedTo = ability.hamper.toDamage;
    monster.hamperedPace = ability.hamper.pace ?? 1;
  }
  if (ability.pull) pull(world, hero, monster, id, middle, events);
  const damage = damageOf(hero, ability, rank);
  if (damage <= 0) return;
  const dealt = hurtByAbility(world, hero, monster, damage, events);
  if (ability.onHitChance && nextRandom(world) < ability.onHitChance) applyOnHit(world, hero, monster, dealt, events);
}

function hurtByAbility(world: World, hero: Hero, monster: Monster, damage: number, events: GameEvent[], striker: Hero | null = hero): number {
  const dealt = hurtMonster(world, hero, monster, damage, events, striker);
  const { health, abilityLeech } = heroStats(hero);
  if (hero.respawnIn === 0) hero.health = Math.min(health, hero.health + dealt * abilityLeech);
  return dealt;
}

function damageOf(hero: Hero, ability: Ability, rank: number): number {
  const { abilityPower, damage } = heroStats(hero);
  return Math.round((ability.damage?.[rank] ?? 0) * (1 + abilityPower) + (ability.attackShare?.[rank] ?? 0) * damage);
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

/** Moves a dragged monster one tick. Returns false if it is not being dragged. */
export function slide(world: World, monster: Monster): boolean {
  const { pulledBy } = monster;
  if (!pulledBy) return false;
  const hero = world.heroes.find((h) => h.id === pulledBy.heroId && h.respawnIn === 0);
  const to = pulledBy.to ?? (hero && besideHero(hero, monster));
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

/** Carries on with an ability whose key is held, for as long as there is something to feed it. */
export function keepUp(world: World, hero: Hero, events: GameEvent[]): void {
  const { holding } = hero;
  if (!holding) return;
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
  const { burn, burnRadius, abilityPower } = heroStats(hero);
  if (burn === 0) return;
  const damage = Math.round(burn * BURN.everySeconds * (1 + abilityPower));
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
    if (--zone.nextPulseIn > 0) return true;
    zone.nextPulseIn = zone.ticksBetween;
    zone.pulsesLeft--;
    const ability: Ability = ABILITIES[zone.ability];
    const { strip } = zone;
    const inside = strip ? monstersInLine(world, zone, strip.to, strip.width) : monstersWithin(world, zone, zone.radius);
    if (ability.ball && inside.length > 0) {
      events.push({ type: 'zap', zoneId: zone.id, points: inside.map(({ x, y }) => ({ x, y })) });
    }
    for (const monster of inside) {
      if (zone.slow) slowDown(monster, zone.slow.toSpeed, zone.slow.ticks);
      if (ability.pull) pull(world, hero, monster, zone.ability, zone, events);
      hurtByAbility(world, hero, monster, zone.damage, events, ability.ball ? null : hero);
    }
    return zone.pulsesLeft > 0;
  });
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
