import type { Point } from '../data/level';
import { HEROES, MONSTERS, type UnitStats } from '../data/units';
import { distance, pointAlong, progressAlong, stepTowards } from './geometry';
import { nextRandom } from './random';
import {
  goalOf,
  TICKS_PER_SECOND,
  toTicks,
  type Command,
  type GameEvent,
  type Hero,
  type Monster,
  type Unit,
  type World,
} from './world';

/** Advances the game by one tick (1/30 second). */
export function step(world: World, commands: readonly Command[] = []): GameEvent[] {
  const events: GameEvent[] = [];
  world.tick++;
  for (const command of commands) applyCommand(world, command);
  spawnMonsters(world);
  for (const hero of world.heroes) updateHero(world, hero, events);
  for (const monster of world.monsters) updateMonster(world, monster, events);
  world.monsters = world.monsters.filter((m) => m.health > 0);
  spreadMonsters(world);
  return events;
}

// --- Commands ---

function applyCommand(world: World, command: Command): void {
  const hero = world.heroes.find((h) => h.id === command.heroId);
  if (!hero || hero.respawnIn > 0) return;
  switch (command.type) {
    case 'move':
    case 'attackMove': {
      if (!Number.isFinite(command.x) || !Number.isFinite(command.y)) return;
      hero.order = { type: command.type, to: insideMap(world, HEROES[hero.type].radius, command) };
      break;
    }
    case 'attack':
      if (!findMonster(world, command.targetId)) return;
      hero.order = { type: 'attack', targetId: command.targetId };
      break;
    case 'stop':
      goIdle(hero);
      break;
  }
  hero.autoTargetId = null;
}

function insideMap(world: World, margin: number, p: Point): Point {
  return {
    x: Math.min(world.level.width - margin, Math.max(margin, p.x)),
    y: Math.min(world.level.height - margin, Math.max(margin, p.y)),
  };
}

function goIdle(hero: Hero): void {
  hero.order = { type: 'idle', post: { x: hero.x, y: hero.y } };
}

// --- Spawning ---

function spawnMonsters(world: World): void {
  if (--world.nextSpawnIn > 0) return;
  const { trickle, path } = world.level;
  const start = path[0]!;
  world.monsters.push({
    id: world.nextId++,
    type: trickle.monster,
    x: start.x,
    y: start.y,
    health: MONSTERS[trickle.monster].health,
    cooldown: 0,
    nextPoint: 1,
    mood: { type: 'walk' },
  });
  const gap = trickle.maxGapSeconds - trickle.minGapSeconds;
  world.nextSpawnIn = toTicks(trickle.minGapSeconds + nextRandom(world) * gap);
}

// --- Fighting ---

function inReach(attacker: Unit, a: UnitStats, target: Unit, t: UnitStats): boolean {
  return distance(attacker, target) <= a.radius + t.radius + a.attackRange;
}

/** Closes in on the target, then hits it as often as the attack speed allows. */
function fight(
  attacker: Unit,
  a: UnitStats,
  target: Unit,
  t: UnitStats,
  events: GameEvent[],
): void {
  if (!inReach(attacker, a, target, t)) {
    stepTowards(attacker, target, a.speed / TICKS_PER_SECOND);
    return;
  }
  if (attacker.cooldown > 0) return;
  attacker.cooldown = toTicks(a.secondsPerAttack);
  target.health = Math.max(0, target.health - a.damage);
  events.push({ type: 'hit', attackerId: attacker.id, targetId: target.id, damage: a.damage });
}

// --- Heroes ---

function updateHero(world: World, hero: Hero, events: GameEvent[]): void {
  const stats = HEROES[hero.type];
  if (hero.respawnIn > 0) {
    if (--hero.respawnIn > 0) return;
    Object.assign(hero, goalOf(world.level));
    hero.health = stats.health;
    hero.cooldown = 0;
    goIdle(hero);
    events.push({ type: 'heroReturned', heroId: hero.id });
  }
  if (hero.cooldown > 0) hero.cooldown--;

  const order = hero.order;
  switch (order.type) {
    case 'move':
      if (stepTowards(hero, order.to, stats.speed / TICKS_PER_SECOND)) goIdle(hero);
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
      else if (stepTowards(hero, order.to, stats.speed / TICKS_PER_SECOND)) goIdle(hero);
      break;
    }
    case 'idle': {
      const target = chooseTarget(world, hero, order.post);
      if (target) heroFights(world, hero, target, events);
      break;
    }
  }
}

function heroFights(world: World, hero: Hero, target: Monster, events: GameEvent[]): void {
  fight(hero, HEROES[hero.type], target, MONSTERS[target.type], events);
  if (target.health > 0) return;
  world.kills++;
  events.push({ type: 'monsterKilled', monsterId: target.id, x: target.x, y: target.y });
}

/** Sticks with the current target while it stays close to `centre`, otherwise takes the nearest. */
function chooseTarget(world: World, hero: Hero, centre: Point): Monster | undefined {
  const range = HEROES[hero.type].noticeRange;
  const near = (m: Monster) => m.health > 0 && distance(m, centre) <= range;
  const current = world.monsters.find((m) => m.id === hero.autoTargetId);
  if (current && near(current)) return current;
  const target = nearest(hero, world.monsters.filter(near));
  hero.autoTargetId = target?.id ?? null;
  return target;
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
  const stats = MONSTERS[monster.type];
  const speed = stats.speed / TICKS_PER_SECOND;
  if (monster.cooldown > 0) monster.cooldown--;

  const hero = nearest(
    monster,
    world.heroes.filter((h) => h.respawnIn === 0),
  );

  if (monster.mood.type === 'walk' && hero && distance(monster, hero) <= stats.noticeRange) {
    monster.mood = { type: 'fight', heroId: hero.id, from: { x: monster.x, y: monster.y } };
  }

  if (monster.mood.type === 'fight') {
    const { heroId, from } = monster.mood;
    const target = world.heroes.find((h) => h.id === heroId && h.respawnIn === 0);
    if (
      target &&
      distance(monster, target) <= stats.loseRange &&
      distance(monster, from) <= stats.chaseLimit
    ) {
      monsterFights(world, monster, target, events);
      return;
    }
    monster.mood = { type: 'return', to: rejoinPoint(world, monster, from) };
  }

  if (monster.mood.type === 'return') {
    // Will not chase again until back on the path, but never takes free hits.
    if (hero && inReach(monster, stats, hero, HEROES[hero.type])) {
      monsterFights(world, monster, hero, events);
      return;
    }
    if (stepTowards(monster, monster.mood.to, speed)) monster.mood = { type: 'walk' };
    return;
  }

  if (!stepTowards(monster, world.level.path[monster.nextPoint]!, speed)) return;
  monster.nextPoint++;
  if (monster.nextPoint < world.level.path.length) return;
  monster.health = 0; // Removed at the end of the tick. Not a kill.
  world.leaks++;
  events.push({ type: 'leak', monsterId: monster.id });
}

/** Where to rejoin the path: nearest point to here, but never further back than it had already got. */
function rejoinPoint(world: World, monster: Monster, from: Point): Point {
  const a = world.level.path[monster.nextPoint - 1]!;
  const b = world.level.path[monster.nextPoint]!;
  return pointAlong(a, b, Math.max(progressAlong(from, a, b), progressAlong(monster, a, b)));
}

function monsterFights(world: World, monster: Monster, hero: Hero, events: GameEvent[]): void {
  fight(monster, MONSTERS[monster.type], hero, HEROES[hero.type], events);
  if (hero.health > 0) return;
  hero.respawnIn = toTicks(world.level.heroRespawnSeconds);
  hero.autoTargetId = null;
  events.push({ type: 'heroDied', heroId: hero.id, x: hero.x, y: hero.y });
}

/** Pushes overlapping monsters apart, so a crowd surrounds the hero instead of stacking up. */
function spreadMonsters(world: World): void {
  const list = world.monsters;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]!;
      const b = list[j]!;
      const wanted = MONSTERS[a.type].radius + MONSTERS[b.type].radius;
      const d = distance(a, b);
      if (d >= wanted) continue;
      // Exactly on top of each other: any fixed direction will do.
      const nx = d > 0 ? (b.x - a.x) / d : 1;
      const ny = d > 0 ? (b.y - a.y) / d : 0;
      const push = (wanted - d) / 4;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
}
