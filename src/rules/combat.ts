import { experienceForNextLevel } from '../data/levelling';
import { MONSTERS, type UnitStats } from '../data/units';
import { distance, pointAlong } from './geometry';
import { walkTowards } from './movement';
import { guardStats, heroStats, monsterStats } from './stats';
import { clearLine } from './terrain';
import {
  TICKS_PER_SECOND,
  toTicks,
  type GameEvent,
  type Guard,
  type Hero,
  type Monster,
  type Unit,
  type World,
} from './world';

/** Close enough to attack, with no wall in between. */
export function inReach(world: World, attacker: Unit, a: UnitStats, target: Unit, t: UnitStats): boolean {
  return (
    distance(attacker, target) <= a.radius + t.radius + a.attackRange &&
    clearLine(world.level, attacker, target, 0)
  );
}

/** Closes in on the target. Returns true when it is time to land a blow. */
function readyToStrike(
  world: World,
  attacker: Unit,
  a: UnitStats,
  target: Unit,
  t: UnitStats,
  events: GameEvent[],
): boolean {
  if (!inReach(world, attacker, a, target, t)) {
    walkTowards(world, attacker, a, target);
    return false;
  }
  if (attacker.cooldown > 0) return false;
  attacker.cooldown = toTicks(a.secondsPerAttack);
  events.push({ type: 'attack', attackerId: attacker.id, targetId: target.id });
  return true;
}

export function heroFights(world: World, hero: Hero, target: Monster, events: GameEvent[]): void {
  const stats = heroStats(hero);
  if (!readyToStrike(world, hero, stats, target, monsterStats(target), events)) return;
  const damage = stats.damage + hero.ambush;
  reveal(hero);
  if (stats.arrowSpeed) {
    const { x, y } = hero;
    world.arrows.push({ id: world.nextId++, heroId: hero.id, targetId: target.id, x, y, damage });
  } else {
    hurtMonster(world, hero, target, damage, events);
    stealLife(hero, damage);
  }
}

/** Ends hiding, which an attack or an ability always does. */
export function reveal(hero: Hero): void {
  hero.hiddenFor = 0;
  hero.ambush = 0;
}

/** Someone a monster can see and fight: a living hero or guard. */
export type Foe = { unit: Hero; isHero: true } | { unit: Guard; isHero: false };

export function foes(world: World): Foe[] {
  return [
    ...world.heroes
      .filter((h) => h.respawnIn === 0 && h.hiddenFor === 0)
      .map((unit): Foe => ({ unit, isHero: true })),
    ...world.guards.filter((g) => g.health > 0).map((unit): Foe => ({ unit, isHero: false })),
  ];
}

export function monsterFights(world: World, monster: Monster, foe: Foe, events: GameEvent[]): void {
  const stats = monsterStats(monster);
  const theirs = foe.isHero ? heroStats(foe.unit) : guardStats(foe.unit);
  if (!readyToStrike(world, monster, stats, foe.unit, theirs, events)) return;
  if (monster.mood.type === 'chase') monster.mood.struck = true;
  if (stats.spitSpeed) {
    const { id: monsterId, x, y } = monster;
    const { damage, spitSpeed: speed } = stats;
    world.spits.push({ id: world.nextId++, monsterId, targetId: foe.unit.id, x, y, damage, speed });
  } else {
    hurtFoe(world, foe, stats.damage, events);
  }
}

function hurtFoe(world: World, foe: Foe, damage: number, events: GameEvent[]): void {
  if (foe.isHero) {
    hurtHero(world, foe.unit, damage, events);
  } else {
    foe.unit.health = Math.max(0, foe.unit.health - damage);
    events.push({ type: 'hurt', targetId: foe.unit.id, damage });
  }
}

/** What has been spat flies until it reaches its target, or until that is gone or out of sight. */
export function updateSpits(world: World, events: GameEvent[]): void {
  world.spits = world.spits.filter((spit) => {
    const foe = foes(world).find((f) => f.unit.id === spit.targetId);
    if (!foe) return false;
    const flight = spit.speed / TICKS_PER_SECOND;
    const left = distance(spit, foe.unit);
    if (left <= flight) {
      hurtFoe(world, foe, spit.damage, events);
      return false;
    }
    Object.assign(spit, pointAlong(spit, foe.unit, flight / left));
    return true;
  });
}

export function guardFights(world: World, guard: Guard, target: Monster, events: GameEvent[]): void {
  const stats = guardStats(guard);
  const hero = world.heroes.find((h) => h.id === guard.heroId);
  if (hero && readyToStrike(world, guard, stats, target, monsterStats(target), events)) {
    hurtMonster(world, hero, target, stats.damage, events, guard);
  }
}

export function updateArrows(world: World, events: GameEvent[]): void {
  world.arrows = world.arrows.filter((arrow) => {
    const target = world.monsters.find((m) => m.id === arrow.targetId && m.health > 0);
    const hero = world.heroes.find((h) => h.id === arrow.heroId);
    if (!target || !hero) return false;
    const flight = (heroStats(hero).arrowSpeed ?? 0) / TICKS_PER_SECOND;
    const left = distance(arrow, target);
    if (left <= flight) {
      hurtMonster(world, hero, target, arrow.damage, events);
      stealLife(hero, arrow.damage);
      return false;
    }
    Object.assign(arrow, pointAlong(arrow, target, flight / left));
    return true;
  });
}

function stealLife(hero: Hero, damage: number): void {
  if (hero.respawnIn > 0) return;
  const { health, lifeSteal } = heroStats(hero);
  hero.health = Math.min(health, hero.health + damage * lifeSteal);
}

/**
 * All damage to monsters comes through here. It provokes them against whoever struck
 * the blow, and pays `hero` for a kill.
 */
export function hurtMonster(
  world: World,
  hero: Hero,
  monster: Monster,
  damage: number,
  events: GameEvent[],
  striker: Hero | Guard = hero,
): void {
  if (monster.health <= 0) return;
  monster.health = Math.max(0, monster.health - damage);
  events.push({ type: 'hurt', targetId: monster.id, damage });
  if (monster.health > 0) {
    provoke(monster, striker);
    return;
  }
  world.kills++;
  events.push({ type: 'monsterKilled', monsterId: monster.id, x: monster.x, y: monster.y });
  const reward = MONSTERS[monster.type];
  hero.gold += reward.gold;
  gainExperience(hero, reward.experience, events);
}

/**
 * Sets a monster on someone, however far away. One already chasing somebody else
 * only changes its mind if told to.
 */
export function provoke(monster: Monster, by: Hero | Guard, evenIfBusy = false): void {
  if (by.health <= 0) return;
  const { mood } = monster;
  if (mood.type === 'chase' && mood.targetId !== by.id && !evenIfBusy) return;
  monster.mood = { type: 'chase', targetId: by.id, lostFor: 0 };
}

function hurtHero(world: World, hero: Hero, damage: number, events: GameEvent[]): void {
  const absorbed = Math.min(hero.shield, damage);
  hero.shield -= absorbed;
  hero.health = Math.max(0, hero.health - (damage - absorbed));
  events.push({ type: 'hurt', targetId: hero.id, damage: damage - absorbed });
  if (hero.health > 0) return;
  const { heroRespawnSeconds, heroRespawnSecondsPerLevel } = world.level;
  hero.respawnIn = toTicks(heroRespawnSeconds + heroRespawnSecondsPerLevel * (hero.level - 1));
  hero.autoTargetId = null;
  hero.shield = 0;
  hero.shieldFor = 0;
  hero.buffs = [];
  hero.dash = null;
  reveal(hero);
  hero.deaths++;
  events.push({ type: 'heroDied', heroId: hero.id, x: hero.x, y: hero.y });
}

function gainExperience(hero: Hero, amount: number, events: GameEvent[]): void {
  hero.experience += amount;
  while (hero.experience >= experienceForNextLevel(hero.level)) {
    hero.experience -= experienceForNextLevel(hero.level);
    hero.level++;
    hero.skillPoints++;
    if (hero.respawnIn === 0) refill(hero);
    events.push({ type: 'levelUp', heroId: hero.id, level: hero.level });
  }
}

/** Full health and mana, on a new level or on returning from death. */
export function refill(hero: Hero): void {
  const { health, mana } = heroStats(hero);
  hero.health = health;
  hero.mana = mana;
}
