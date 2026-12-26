import type { Level, Point } from '../data/level';
import { MONSTERS, monsterType, type MonsterType, type MonsterTypeId } from '../data/units';
import { extraHealth, TOGETHER, WAVE_TIMING } from '../data/waves';
import { burnAround, castIfInRange, continueDash, continueRide, keepUp, learn, slide, turnBeam, updateBuffs, updateZones, whyNotCast } from './abilities';
import { endCharge, type Foe, foes, heroFights, inReach, LOOKS_AGAIN, monsterFights, refill, shootInPassing, updateArrows, updateSpits } from './combat';
import { distance } from './geometry';
import { castHelperSpell, sendHero, updateHelper } from './helper';
import { buy, sell, useItem } from './items';
import { steer, walkTowards } from './movement';
import { nextRandom } from './random';
import { guardStats, heroStats, monsterStats } from './stats';
import { clearGuards, updateGuards } from './summons';
import { addGold, addLevels, goToWave } from './testing';
import { clearLine, joinRoute, lanePoint, nearestFit, roomEachSide } from './terrain';
import {
  besideGoal,
  forPlayers,
  goalOf,
  TICKS_PER_SECOND,
  toTicks,
  type Command,
  type GameEvent,
  type Hero,
  type Monster,
  type MonsterMood,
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
  updateGuards(world, events);
  updateArrows(world, events);
  updateSpits(world, events);
  updateZones(world, events);
  for (const monster of world.monsters) updateMonster(world, monster, events);
  world.monsters = world.monsters.filter((m) => m.health > 0);
  clearGuards(world, events);
  checkForEnd(world, events);
  return events;
}

// --- Commands ---

function applyCommand(world: World, command: Command, events: GameEvent[]): void {
  const hero = world.heroes.find((h) => h.id === command.heroId);
  if (!hero) return;
  if (command.type === 'learn') learn(hero, command.slot); // Allowed even while dead.
  if (command.type === 'helperCast') castHelperSpell(world, hero, command.slot, command, events);
  if (command.type === 'testGold') addGold(hero, command.amount);
  if (command.type === 'testLevels') addLevels(hero, command.count, events);
  if (command.type === 'testWave') goToWave(world, command.wave);
  if (command.type === 'leave') return leave(world, hero, events);
  if (hero.respawnIn > 0) return;
  if (hero.holding?.beam && endsBeam(hero, command)) hero.holding = null;
  switch (command.type) {
    case 'aim':
      if (Number.isFinite(command.x) && Number.isFinite(command.y)) turnBeam(hero, command);
      return;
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
      const { targetId } = command;
      const target = targetId === undefined ? undefined : findMonster(world, targetId);
      if (targetId !== undefined && !target) {
        events.push({ type: 'noTarget', heroId: hero.id });
        return;
      }
      const { x, y } = target ?? command;
      const at = { x, y };
      // In range, it happens at once and the hero carries on with what it was doing.
      if (castIfInRange(world, hero, command.slot, at, events)) return;
      hero.order = { type: 'cast', slot: command.slot, at, ...(target && { targetId }) };
      break;
    }
    case 'letGo':
      hero.holding = null;
      return;
    case 'steer':
      if (!Number.isFinite(command.dx) || !Number.isFinite(command.dy)) return;
      if (command.dx !== 0 || command.dy !== 0) {
        hero.order = { type: 'steer', dx: command.dx, dy: command.dy };
      } else if (hero.order.type === 'steer') {
        goIdle(hero);
      }
      break;
    case 'teleport':
      teleport(world, hero, events);
      return;
    case 'buy':
      buy(world, hero, command.item);
      return;
    case 'sell':
      sell(world, hero, command.slot);
      return;
    case 'useItem':
      useItem(hero, command.slot);
      return;
    case 'learn':
    case 'helperCast':
    case 'testGold':
    case 'testLevels':
    case 'testWave':
      return; // Dealt with above.
  }
  hero.autoTargetId = null;
}

/** Going anywhere, attacking or using something else ends a beam. Letting go of a movement key does not. */
function endsBeam(hero: Hero, command: Command): boolean {
  switch (command.type) {
    case 'steer':
      return command.dx !== 0 || command.dy !== 0;
    case 'cast':
      return whyNotCast(hero, command.slot) === null;
    case 'move':
    case 'attackMove':
    case 'attack':
    case 'stop':
    case 'letGo':
    case 'teleport':
      return true;
    default:
      return false;
  }
}

/** Takes a hero whose player has gone out of the game. The last one stays. */
function leave(world: World, hero: Hero, events: GameEvent[]): void {
  if (world.heroes.length < 2) return;
  world.heroes = world.heroes.filter((h) => h !== hero);
  world.guards = world.guards.filter((g) => g.heroId !== hero.id);
  events.push({ type: 'heroLeft', heroId: hero.id });
}

/** The nearest place to a click that is on the map and between the walls. */
export function reachable(world: World, margin: number, p: Point): Point {
  const onMap = {
    x: Math.min(world.level.width - margin, Math.max(margin, p.x)),
    y: Math.min(world.level.height - margin, Math.max(margin, p.y)),
  };
  return nearestFit(world.level, onMap, margin);
}

/** The pad a hero is touching and the one it leads to, if any. */
export function padUnder(world: World, hero: Hero): { from: Point; to: Point } | null {
  const touching = world.level.padRadius + heroStats(hero).radius;
  for (const [a, b] of world.level.teleports) {
    if (distance(hero, a) <= touching) return { from: a, to: b };
    if (distance(hero, b) <= touching) return { from: b, to: a };
  }
  return null;
}

function teleport(world: World, hero: Hero, events: GameEvent[]): void {
  const pad = padUnder(world, hero);
  if (pad) sendHero(hero, pad.to, events);
}

function goIdle(hero: Hero): void {
  hero.order = { type: 'idle', post: { x: hero.x, y: hero.y } };
}

// --- Waves ---

function runWaves(world: World, events: GameEvent[]): void {
  // The long wait after a boss is for fighting it, so it ends soon after the boss does.
  if (world.waves[world.wave - 1]?.breakSeconds && world.spawning.length === 0 && world.monsters.length === 0) {
    world.nextWaveIn = Math.min(world.nextWaveIn, toTicks(WAVE_TIMING.breakSeconds));
  }
  if (world.wave < world.waves.length && --world.nextWaveIn <= 0) startWave(world, events);
  for (const coming of world.spawning) {
    if (--coming.nextIn > 0) continue;
    spawnMonster(world, coming.left.shift()!, coming.wave);
    coming.nextIn = coming.ticksBetween;
  }
  world.spawning = world.spawning.filter(({ left }) => left.length > 0);
}

/** Alone, the next wave starts a while after the last monster of this one. Together, it starts from the other side while this one is still coming. */
function startWave(world: World, events: GameEvent[]): void {
  const { monsters, secondsBetween, breakSeconds = WAVE_TIMING.breakSeconds } = world.waves[world.wave]!;
  world.wave++;
  const usual = Object.values(monsters).reduce((sum, n) => sum + n, 0);
  world.nextWaveIn = Math.max(0, usual - 1) * toTicks(secondsBetween) + toTicks(breakSeconds);
  const left = shuffled(world, monsters, forPlayers(world, TOGETHER.crowd));
  const ticksBetween = world.heroes.length > 1 ? Math.max(1, Math.round((world.nextWaveIn * TOGETHER.overlap) / left.length)) : toTicks(secondsBetween);
  if (left.length > 0) world.spawning.push({ wave: world.wave, left, ticksBetween, nextIn: 1 });
  events.push({ type: 'waveStarted', wave: world.wave });
}

/** Waves take the routes in turn. */
export function routeOfWave(level: Level, wave: number): number {
  return (wave - 1) % level.routes.length;
}

/** The monsters of a wave in random order, `crowd` times as many as listed. A boss stays alone. */
function shuffled(world: World, counts: Partial<Record<MonsterTypeId, number>>, crowd: number): MonsterTypeId[] {
  const list = (Object.keys(MONSTERS) as MonsterTypeId[]).flatMap((type) =>
    Array<MonsterTypeId>(Math.round((counts[type] ?? 0) * (monsterType(type).boss ? 1 : crowd))).fill(type),
  );
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(world) * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Where its wave begins. The guide for new players then moves it to where it is wanted. */
export function spawnMonster(world: World, type: MonsterTypeId, wave: number): void {
  const { strength } = world.waves[wave - 1]!;
  const hardiness = extraHealth(wave) * forPlayers(world, monsterType(type).boss ? TOGETHER.bossHealth : TOGETHER.health);
  const stats = monsterStats({ type, strength, hardiness });
  const lane = (nextRandom(world) * 2 - 1) * roomEachSide(world.level, stats.radius);
  const route = routeOfWave(world.level, wave);
  world.monsters.push({
    id: world.nextId++,
    type,
    wave,
    strength,
    hardiness,
    ...lanePoint(world.level.routes[route]!, 0, lane),
    health: stats.health,
    cooldown: 0,
    detourSide: 1,
    route,
    lane,
    heldUp: 0,
    nextPoint: 1,
    mood: { type: 'walk' },
    stunnedFor: 0,
    slowedFor: 0,
    slowedTo: 1,
    hamperedFor: 0,
    hamperedTo: 1,
    hamperedPace: 1,
    vulnerableFor: 0,
    vulnerableTo: 1,
    rootedFor: 0,
    pulledBy: null,
  });
}

/** Lost when lives run out. Won when every wave has come and nothing is left alive. */
function checkForEnd(world: World, events: GameEvent[]): void {
  if (world.lives === 0) world.status = 'lost';
  else if (
    world.wave === world.waves.length &&
    world.spawning.length === 0 &&
    world.monsters.length === 0
  ) {
    world.status = 'won';
  }
  if (world.status !== 'playing') events.push({ type: 'gameOver', result: world.status });
}

// --- Heroes ---

function updateHero(world: World, hero: Hero, events: GameEvent[]): void {
  const stats = heroStats(hero);
  updateHelper(hero);
  for (const ability of hero.abilities) if (ability.cooldown > 0) ability.cooldown--;
  if (hero.respawnIn > 0) {
    if (--hero.respawnIn > 0) return;
    Object.assign(hero, besideGoal(world.level, world.heroes.indexOf(hero), world.heroes.length));
    refill(hero);
    hero.cooldown = 0;
    goIdle(hero);
    events.push({ type: 'heroReturned', heroId: hero.id });
  }
  if (hero.cooldown > 0) hero.cooldown--;
  hero.mana = Math.min(stats.mana, hero.mana + stats.manaPerSecond / TICKS_PER_SECOND);
  hero.health = Math.min(stats.health, hero.health + stats.healthPerSecond / TICKS_PER_SECOND);
  if (hero.shieldFor > 0 && --hero.shieldFor === 0) hero.shield = 0;

  updateBuffs(hero);
  burnAround(world, hero, events);
  if (hero.dash) {
    continueDash(world, hero, hero.dash, events);
    return;
  }
  if (hero.ride) {
    continueRide(world, hero, hero.ride, events);
    return;
  }
  // With a beam it stands still, even as that ends.
  const rooted = !!hero.holding?.beam;
  keepUp(world, hero, events);
  if (rooted) return;

  const order = hero.order;
  switch (order.type) {
    case 'move':
      if (walkTowards(world, hero, stats, order.to)) goIdle(hero);
      break;
    case 'steer':
      steer(world, hero, stats, order.dx, order.dy);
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
    case 'cast': {
      if (order.targetId !== undefined) {
        const target = findMonster(world, order.targetId);
        if (!target) {
          goIdle(hero);
          break;
        }
        order.at = { x: target.x, y: target.y };
      }
      if (castIfInRange(world, hero, order.slot, order.at, events)) goIdle(hero);
      else if (walkTowards(world, hero, stats, order.at)) goIdle(hero); // Cannot get closer.
      break;
    }
    case 'idle': {
      const target = chooseTarget(world, hero, order.post);
      if (target) heroFights(world, hero, target, events);
      break;
    }
  }
  shootInPassing(world, hero, events);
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

/** Ticks without getting on after which a walking monster pushes through others. */
const HELD_UP = 30;
/** And for how many ticks it then does so. */
const PUSHING = 10;

function updateMonster(world: World, monster: Monster, events: GameEvent[]): void {
  if (monster.health <= 0) return;
  const stats = monsterStats(monster);
  if (monster.slowedFor > 0) monster.slowedFor--;
  if (monster.hamperedFor > 0) monster.hamperedFor--;
  if (monster.vulnerableFor > 0) monster.vulnerableFor--;
  if (monster.restFor) monster.restFor--;
  if (monster.rootedFor > 0) monster.rootedFor--;
  if (slide(world, monster)) return;
  if (monster.stunnedFor > 0) {
    monster.stunnedFor--;
    return;
  }
  if (monster.cooldown > 0) monster.cooldown--;

  const closest = () =>
    nearest(
      monster,
      foes(world)
        .map((f) => f.unit)
        .filter((unit) => canNotice(world, monster, unit, stats.noticeRange)),
    );
  if (monster.mood.type === 'walk') {
    const foe = closest();
    if (foe) monster.mood = { type: 'chase', targetId: foe.id, lostFor: 0 };
  }

  if (monster.mood.type === 'chase') {
    let { mood } = monster;
    let foe = foes(world).find((f) => f.unit.id === mood.targetId);
    if (foe) {
      const seen = canNotice(world, monster, foe.unit, stats.noticeRange);
      mood.lostFor = seen ? 0 : mood.lostFor + 1;
      mood.awayFor = seen ? 0 : (mood.awayFor ?? 0) + 1;
      // Whoever stays close keeps its attention. Once they are away, it looks round for someone nearer.
      if (mood.awayFor > 0 && mood.awayFor % LOOKS_AGAIN === 0) {
        const other = closest();
        if (other) {
          monster.mood = mood = { type: 'chase', targetId: other.id, lostFor: 0 };
          foe = foes(world).find((f) => f.unit.id === other.id)!;
        }
      }
      const instead = whenHeldUp(world, monster, mood, stats, foe);
      if (instead) {
        monster.mood = mood = { type: 'chase', targetId: instead.unit.id, lostFor: 0, gaveUp: foe.unit.id };
        foe = instead;
      }
      if (mood.lostFor < toTicks(stats.giveUpSeconds)) {
        if (stats.charge) charge(monster, foe.unit, stats.charge);
        monsterFights(world, monster, foe, events);
        return;
      }
    }
    if (monster.chargingFor) endCharge(monster);
    resumePath(world, monster, stats.radius);
  }

  const { goalRadius } = world.level;
  const route = world.level.routes[monster.route]!;
  const last = route.length - 1;
  const lane = monster.nextPoint === last ? 0 : monster.lane; // All lanes meet at the goal.
  const to = lanePoint(route, monster.nextPoint, lane);
  const before = distance(monster, to);
  const arrived = walkTowards(world, monster, stats, to, monster.heldUp > HELD_UP);
  // Dense crowds lock solid, above all where two meet. Whoever gets no further for a while pushes through.
  if (before - distance(monster, to) < (stats.speed / TICKS_PER_SECOND) * 0.3) monster.heldUp = Math.min(monster.heldUp + 1, HELD_UP + PUSHING);
  else if (monster.heldUp > 0) monster.heldUp--;
  const atGoal =
    distance(monster, goalOf(world.level)) <= goalRadius || (arrived && monster.nextPoint === last);
  if (!atGoal) {
    if (arrived) monster.nextPoint++;
    return;
  }
  monster.health = 0; // Removed at the end of the tick. Not a kill.
  world.leaks++;
  world.lives = Math.max(0, world.lives - (stats.boss?.lives ?? 1));
  events.push({ type: 'leak', monsterId: monster.id });
}

/** Ticks of getting nowhere after which a monster that cannot reach its target takes one it can. */
const BLOCKED = toTicks(1.5);

/** Whoever a monster should strike instead, once others have kept it from its target for a while: the closest in reach. */
function whenHeldUp(world: World, monster: Monster, mood: MonsterMood & { type: 'chase' }, stats: MonsterType, foe: Foe): Foe | undefined {
  const reaches = ({ unit, isHero }: Foe) => inReach(world, monster, stats, unit, isHero ? heroStats(unit) : guardStats(unit));
  if (reaches(foe)) {
    delete mood.held;
    return undefined;
  }
  // Shuffling to and fro behind the others is no more use than standing still.
  const enough = (stats.speed / TICKS_PER_SECOND) * BLOCKED * 0.3;
  if (!mood.held || distance(monster, mood.held) > enough) mood.held = { x: monster.x, y: monster.y, ticks: 0 };
  if (++mood.held.ticks <= BLOCKED) return undefined;
  const others = foes(world).filter(reaches);
  const closest = nearest(monster, others.map((f) => f.unit));
  return others.find((f) => f.unit === closest);
}

/** Starts a rush if there is room for one, and ends it if it has gone on for too long. */
function charge(monster: Monster, target: Point, { seconds, runUp }: NonNullable<MonsterType['charge']>): void {
  if (monster.chargingFor) {
    if (--monster.chargingFor === 0) endCharge(monster);
  } else if (!monster.restFor && distance(monster, target) > runUp) monster.chargingFor = toTicks(seconds);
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
