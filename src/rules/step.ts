import type { Level, Point } from '../data/level';
import { MONSTERS, type MonsterTypeId } from '../data/units';
import { WAVE_TIMING } from '../data/waves';
import { castIfInRange, learn, updateZones } from './abilities';
import { heroFights, inReach, monsterFights, refill, updateArrows } from './combat';
import { distance } from './geometry';
import { walkTowards } from './movement';
import { nextRandom } from './random';
import { heroStats, monsterStats } from './stats';
import { clearLine, joinRoute, lanePoint, nearestFit, roomEachSide } from './terrain';
import {
  goalOf,
  TICKS_PER_SECOND,
  toTicks,
  type Command,
  type GameEvent,
  type Hero,
  type Monster,
  type World,
} from './world';

/** Advances the game by one tick (1/30 second). */
export function step(world: World, commands: readonly Command[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  if (world.status !== 'playing') return events;
  world.tick++;
  for (const command of commands) applyCommand(world, command, events);
  runWaves(world, events);
  for (const hero of world.heroes) updateHero(world, hero, events);
  updateArrows(world, events);
  updateZones(world, events);
  for (const monster of world.monsters) updateMonster(world, monster, events);
  world.monsters = world.monsters.filter((m) => m.health > 0);
  checkForEnd(world, events);
  return events;
}

// --- Commands ---

function applyCommand(world: World, command: Command, events: GameEvent[]): void {
  const hero = world.heroes.find((h) => h.id === command.heroId);
  if (!hero) return;
  if (command.type === 'learn') learn(hero, command.slot); // Allowed even while dead.
  if (hero.respawnIn > 0) return;
  switch (command.type) {
    case 'move':
    case 'attackMove': {
      if (!Number.isFinite(command.x) || !Number.isFinite(command.y)) return;
      hero.order = { type: command.type, to: reachable(world, heroStats(hero).radius, command) };
      break;
    }
    case 'attack':
      if (!findMonster(world, command.targetId)) return;
      hero.order = { type: 'attack', targetId: command.targetId };
      break;
    case 'stop':
      goIdle(hero);
      break;
    case 'cast': {
      if (!Number.isFinite(command.x) || !Number.isFinite(command.y)) return;
      const at = { x: command.x, y: command.y };
      // In range, it happens at once and the hero carries on with what it was doing.
      if (castIfInRange(world, hero, command.slot, at, events)) return;
      hero.order = { type: 'cast', slot: command.slot, at };
      break;
    }
    case 'learn':
      return;
  }
  hero.autoTargetId = null;
}

/** The nearest place to a click that is on the map and between the walls. */
export function reachable(world: World, margin: number, p: Point): Point {
  const onMap = {
    x: Math.min(world.level.width - margin, Math.max(margin, p.x)),
    y: Math.min(world.level.height - margin, Math.max(margin, p.y)),
  };
  return nearestFit(world.level, onMap, margin);
}

function goIdle(hero: Hero): void {
  hero.order = { type: 'idle', post: { x: hero.x, y: hero.y } };
}

// --- Waves ---

function runWaves(world: World, events: GameEvent[]): void {
  const finished = world.wave === world.waves.length && world.toSpawn.length === 0;
  if (finished || --world.nextSpawnIn > 0) return;

  if (world.toSpawn.length === 0) {
    const wave = world.waves[world.wave]!;
    world.wave++;
    world.toSpawn = shuffled(world, wave.monsters);
    events.push({ type: 'waveStarted', wave: world.wave });
  }
  const wave = world.waves[world.wave - 1]!;
  const type = world.toSpawn.shift();
  if (type) spawnMonster(world, type, wave.strength);
  world.nextSpawnIn = toTicks(
    world.toSpawn.length > 0 ? wave.secondsBetween : WAVE_TIMING.breakSeconds,
  );
}

/** Waves take the routes in turn. */
export function routeOfWave(level: Level, wave: number): number {
  return (wave - 1) % level.routes.length;
}

/** The monsters of a wave in random order. */
function shuffled(world: World, counts: Partial<Record<MonsterTypeId, number>>): MonsterTypeId[] {
  const list = (Object.keys(MONSTERS) as MonsterTypeId[]).flatMap((type) =>
    Array<MonsterTypeId>(counts[type] ?? 0).fill(type),
  );
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(world) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

function spawnMonster(world: World, type: MonsterTypeId, strength: number): void {
  const stats = monsterStats({ type, strength });
  const lane = (nextRandom(world) * 2 - 1) * roomEachSide(world.level, stats.radius);
  const route = routeOfWave(world.level, world.wave);
  world.monsters.push({
    id: world.nextId++,
    type,
    strength,
    ...lanePoint(world.level.routes[route]!, 0, lane),
    health: stats.health,
    cooldown: 0,
    detourSide: 1,
    route,
    lane,
    nextPoint: 1,
    mood: { type: 'walk' },
    stunnedFor: 0,
    slowedFor: 0,
    slowedTo: 1,
  });
}

/** Lost when lives run out. Won when every wave has come and nothing is left alive. */
function checkForEnd(world: World, events: GameEvent[]): void {
  if (world.lives === 0) world.status = 'lost';
  else if (
    world.wave === world.waves.length &&
    world.toSpawn.length === 0 &&
    world.monsters.length === 0
  ) {
    world.status = 'won';
  }
  if (world.status !== 'playing') events.push({ type: 'gameOver', result: world.status });
}

// --- Heroes ---

function updateHero(world: World, hero: Hero, events: GameEvent[]): void {
  const stats = heroStats(hero);
  for (const ability of hero.abilities) if (ability.cooldown > 0) ability.cooldown--;
  if (hero.respawnIn > 0) {
    if (--hero.respawnIn > 0) return;
    Object.assign(hero, goalOf(world.level));
    refill(hero);
    hero.cooldown = 0;
    goIdle(hero);
    events.push({ type: 'heroReturned', heroId: hero.id });
  }
  if (hero.cooldown > 0) hero.cooldown--;
  hero.mana = Math.min(stats.mana, hero.mana + stats.manaPerSecond / TICKS_PER_SECOND);
  if (hero.shieldFor > 0 && --hero.shieldFor === 0) hero.shield = 0;

  const order = hero.order;
  switch (order.type) {
    case 'move':
      if (walkTowards(world, hero, stats, order.to)) goIdle(hero);
      break;
    case 'attack': {
      const target = findMonster(world, order.targetId);
      if (target) heroFights(world, hero, target, events);
      else goIdle(hero);
      break;
    }
    case 'attackMove': {
      const target = chooseTarget(world, hero, hero);
      if (target) heroFights(world, hero, target, events);
      else if (walkTowards(world, hero, stats, order.to)) goIdle(hero);
      break;
    }
    case 'cast':
      if (castIfInRange(world, hero, order.slot, order.at, events)) goIdle(hero);
      else if (walkTowards(world, hero, stats, order.at)) goIdle(hero); // Cannot get closer.
      break;
    case 'idle': {
      const target = chooseTarget(world, hero, order.post);
      if (target) heroFights(world, hero, target, events);
      break;
    }
  }
}

/**
 * Sticks with the current target while it stays close to `centre`, otherwise takes the nearest.
 * If the current target is out of reach but another is not, hits that one instead.
 */
function chooseTarget(world: World, hero: Hero, centre: Point): Monster | undefined {
  const stats = heroStats(hero);
  const near = world.monsters.filter(
    (m) => m.health > 0 && canNotice(world, centre, m, stats.noticeRange),
  );
  const handy = near.filter((m) => inReach(world, hero, stats, m, monsterStats(m)));
  const isCurrent = (m: Monster) => m.id === hero.autoTargetId;
  const target =
    handy.find(isCurrent) ?? nearest(hero, handy) ?? near.find(isCurrent) ?? nearest(hero, near);
  hero.autoTargetId = target?.id ?? null;
  return target;
}

/** In range, with no wall in between. */
function canNotice(world: World, from: Point, to: Point, range: number): boolean {
  return distance(from, to) <= range && clearLine(world.level, from, to, 0);
}

function findMonster(world: World, id: number): Monster | undefined {
  return world.monsters.find((m) => m.id === id && m.health > 0);
}

function nearest<T extends Point>(from: Point, candidates: readonly T[]): T | undefined {
  let best: T | undefined;
  for (const c of candidates) {
    if (!best || distance(from, c) < distance(from, best)) best = c;
  }
  return best;
}

// --- Monsters ---

function updateMonster(world: World, monster: Monster, events: GameEvent[]): void {
  if (monster.health <= 0) return;
  const stats = monsterStats(monster);
  if (monster.slowedFor > 0) monster.slowedFor--;
  if (monster.stunnedFor > 0) {
    monster.stunnedFor--;
    return;
  }
  if (monster.cooldown > 0) monster.cooldown--;

  if (monster.mood.type === 'walk') {
    const hero = nearest(
      monster,
      world.heroes.filter((h) => h.respawnIn === 0 && canNotice(world, monster, h, stats.noticeRange)),
    );
    if (hero) monster.mood = { type: 'chase', heroId: hero.id, lostFor: 0 };
  }

  if (monster.mood.type === 'chase') {
    const { mood } = monster;
    const hero = world.heroes.find((h) => h.id === mood.heroId && h.respawnIn === 0);
    if (hero) {
      mood.lostFor = canNotice(world, monster, hero, stats.noticeRange) ? 0 : mood.lostFor + 1;
      if (mood.lostFor < toTicks(stats.giveUpSeconds)) {
        monsterFights(world, monster, hero, events);
        return;
      }
    }
    resumePath(world, monster, stats.radius);
  }

  const { goalRadius } = world.level;
  const route = world.level.routes[monster.route]!;
  const last = route.length - 1;
  const lane = monster.nextPoint === last ? 0 : monster.lane; // All lanes meet at the goal.
  const arrived = walkTowards(world, monster, stats, lanePoint(route, monster.nextPoint, lane));
  const atGoal =
    distance(monster, goalOf(world.level)) <= goalRadius || (arrived && monster.nextPoint === last);
  if (!atGoal) {
    if (arrived) monster.nextPoint++;
    return;
  }
  monster.health = 0; // Removed at the end of the tick. Not a kill.
  world.leaks++;
  world.lives = Math.max(0, world.lives - 1);
  events.push({ type: 'leak', monsterId: monster.id });
}

/** Carries on towards the goal from wherever the chase ended. */
function resumePath(world: World, monster: Monster, radius: number): void {
  const { route, nextPoint, lane } = joinRoute(world.level, monster.route, monster);
  const room = roomEachSide(world.level, radius);
  monster.mood = { type: 'walk' };
  monster.route = route;
  monster.nextPoint = nextPoint;
  monster.lane = Math.min(room, Math.max(-room, lane));
}
