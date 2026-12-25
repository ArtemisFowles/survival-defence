import type { Ability } from '../data/abilities';
import { HELPER } from '../data/helper';
import type { Point } from '../data/level';
import { monsterType } from '../data/units';
import { abilityIn, beamOf, beamTarget, castPoint, CHAIN_REACH, monstersInCone, monstersInLine, monstersWithin } from '../rules/abilities';
import { distance, pointAlong } from '../rules/geometry';
import { heroStats } from '../rules/stats';
import { alive, chainFrom } from '../rules/targets';
import { clearLine } from '../rules/terrain';
import type { Hero, Monster, World } from '../rules/world';

// Chooses where an ability goes on a touch screen, where there is no mouse to point with.
// It asks the rules themselves who would be hit from each place, so what it expects is what happens.

/** Where to cast, or why there is nowhere worth it. */
export type Aimed = { at: Point; targetId?: number } | { problem: string };

const NOBODY: Aimed = { problem: 'No monsters in range' };
/** A hero may move a little before the order arrives, and out of range it would walk there instead. */
const INSIDE = 0.95;
/** How finely places and directions are tried. */
const STEP = 18;
const DIRECTIONS = 180;
/** Heading somewhere nearer than this counts as standing still. */
const NEARLY_THERE = 60;
/** How far round itself a hero looks for monsters to jump away from, and for a helper's spell. */
const CLOSE_BY = 350;
const HELP_NEAR = 500;
/** About as far as those called to fight look for a monster. */
const COMPANY = 120;
/** One of these is worth more than a handful of others. */
const BOSS_WORTH = 6;

const worth = (m: Monster) => (monsterType(m.type).boss ? BOSS_WORTH : 1);
const total = (hit: Monster[]) => hit.reduce((sum, m) => sum + worth(m), 0);

/** Who an ability would touch if it were cast there. */
export function wouldHit(world: World, hero: Hero, { ability, rank }: { ability: Ability; rank: number }, at: Point): Monster[] {
  const centre = castPoint(world, hero, ability, at);
  if (ability.chain) return chainFrom(world, centre, { targets: ability.chain.targets[rank - 1]!, hop: ability.chain.hop, firstHop: CHAIN_REACH });
  if (ability.beam) return [beamTarget(world, hero, ability, Math.atan2(centre.y - hero.y, centre.x - hero.x))].filter((m) => m !== null);
  if (ability.line) return monstersInLine(world, hero, centre, ability.line.width);
  if (ability.cone) return monstersInCone(world, hero, centre, ability.cone.degrees);
  return monstersWithin(world, centre, ability.radius ?? COMPANY);
}

/** Where the hero is on its way to, if it is. */
function heading(hero: Hero): Point | null {
  const { order } = hero;
  if (order.type === 'steer') return { x: hero.x + order.dx * 1000, y: hero.y + order.dy * 1000 };
  if (order.type !== 'move' && order.type !== 'attackMove') return null;
  return distance(hero, order.to) > NEARLY_THERE ? order.to : null;
}

/** The place that hits the most. Between equals, the one with its monsters nearest the middle. */
function best(places: Point[], hits: (at: Point) => Monster[], spread: (at: Point, m: Monster) => number): Point | null {
  let found: Point | null = null;
  let most = 0;
  let least = Infinity;
  for (const at of places) {
    const hit = hits(at);
    const score = total(hit);
    if (score === 0 || score < most) continue;
    const loose = hit.reduce((sum, m) => sum + spread(at, m), 0);
    if (score === most && loose >= least) continue;
    [found, most, least] = [at, score, loose];
  }
  return found;
}

function placesWithin(middle: Point, range: number): Point[] {
  const places: Point[] = [{ x: middle.x, y: middle.y }];
  for (let x = -range; x <= range; x += STEP) for (let y = -range; y <= range; y += STEP) {
    if (Math.hypot(x, y) <= range) places.push({ x: middle.x + x, y: middle.y + y });
  }
  return places;
}

function directionsFrom(middle: Point, range: number): Point[] {
  return Array.from({ length: DIRECTIONS }, (_, i) => {
    const angle = (i / DIRECTIONS) * Math.PI * 2;
    return { x: middle.x + Math.cos(angle) * range, y: middle.y + Math.sin(angle) * range };
  });
}

/** Where to turn a beam: on to whatever it is on already, or else the nearest monster it can reach. */
export function beamAim(world: World, hero: Hero, ability: Ability): Point | null {
  const now = beamOf(hero);
  const same = now && beamTarget(world, hero, ability, now.facing);
  if (same) return { x: same.x, y: same.y };
  const [nearest] = world.monsters
    .filter((m) => alive(m) && distance(m, hero) <= ability.castRange! && clearLine(world.level, hero, m, 0))
    .sort((a, b) => distance(a, hero) - distance(b, hero));
  return nearest ? { x: nearest.x, y: nearest.y } : null;
}

export function autoAim(world: World, hero: Hero, slot: number): Aimed {
  const found = abilityIn(hero, slot);
  const here = { x: hero.x, y: hero.y };
  if (!found) return { at: here };
  const { ability } = found;
  const { castRange, dash } = ability;
  if (castRange === undefined) return { at: here };

  // Jumps follow the player's own wishes: the way the hero is going, or away from trouble.
  if (dash) {
    const to = heading(hero);
    if (to) return { at: to };
    if (dash === 'blink') {
      const close = world.monsters.filter((m) => alive(m) && distance(m, hero) <= CLOSE_BY);
      if (close.length === 0) return { problem: 'Move first, to choose the way' };
      const middle = { x: close.reduce((n, m) => n + m.x, 0) / close.length, y: close.reduce((n, m) => n + m.y, 0) / close.length };
      const away = distance(middle, here);
      return { at: away < 1 ? { x: here.x, y: here.y + castRange } : pointAlong(here, middle, -castRange / away) };
    }
  }
  if (ability.beam) {
    const at = beamAim(world, hero, ability);
    return at ? { at } : NOBODY;
  }
  if (ability.shared) return { at: amongFriends(world, hero, castRange * INSIDE, ability.radius!) };

  const reach = castRange * INSIDE;
  const extent = castRange + (ability.radius ?? ability.line?.width ?? COMPANY) + 60;
  const near = world.monsters.filter((m) => alive(m) && distance(m, hero) <= extent);
  // The rest cannot be touched, apart from by a chain that hops on to them.
  const local: World = ability.chain ? world : { ...world, monsters: near };
  const hits = (at: Point) => wouldHit(local, hero, found, at);

  if (ability.chain) {
    const [target] = near
      .filter((m) => distance(m, hero) <= reach)
      .map((m) => ({ m, score: ability.single ? worth(m) : total(hits(m)) }))
      .sort((a, b) => b.score - a.score || (ability.single ? b.m.health - a.m.health : 0) || distance(a.m, hero) - distance(b.m, hero));
    if (!target) return NOBODY;
    const { x, y, id } = target.m;
    return ability.single ? { at: { x, y }, targetId: id } : { at: { x, y } };
  }
  const at =
    ability.line || ability.cone
      ? best(directionsFrom(here, castRange), hits, (to, m) => aside(here, to, m))
      : best(placesWithin(here, reach), hits, distance);
  if (at) return { at };
  return ability.summon ? { at: here } : NOBODY;
}

/** How far a monster is to the side of the line from one place to another. */
function aside(from: Point, to: Point, m: Point): number {
  const long = distance(from, to) || 1;
  return Math.abs((to.x - from.x) * (m.y - from.y) - (to.y - from.y) * (m.x - from.x)) / long;
}

/** Where a healing ability does the most good, always reaching the hero itself. */
function amongFriends(world: World, hero: Hero, range: number, radius: number): Point {
  const friends = [
    ...world.heroes.filter((h) => h.respawnIn === 0).map((h) => ({ x: h.x, y: h.y, need: 0.05 + 1 - h.health / heroStats(h).health })),
    ...world.guards.map(({ x, y }) => ({ x, y, need: 0.02 })),
  ];
  let place: Point = { x: hero.x, y: hero.y };
  let most = 0;
  for (const at of placesWithin(hero, Math.min(range, radius))) {
    const good = friends.filter((f) => distance(f, at) <= radius).reduce((sum, f) => sum + f.need, 0);
    if (good > most + 1e-9) [place, most] = [at, good];
  }
  return place;
}

/** The same for a spell of the helper: among the monsters round the hero, or the largest crowd anywhere if there are none. */
export function autoHelp(world: World, hero: Hero, slot: number): Aimed {
  const { aimed, radius = 0 } = HELPER.spells[slot]!;
  if (!aimed) return { at: { x: hero.x, y: hero.y } };
  const all = world.monsters.filter(alive);
  const near = hero.respawnIn > 0 ? [] : all.filter((m) => distance(m, hero) <= HELP_NEAR);
  const at = best(near.length > 0 ? near : all, (p) => monstersWithin(world, p, radius), distance);
  return at ? { at: { x: at.x, y: at.y } } : { problem: 'No monsters yet' };
}
