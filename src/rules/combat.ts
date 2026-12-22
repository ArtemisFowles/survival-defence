import { experienceForNextLevel } from '../data/levelling';
import { MONSTERS, type UnitStats } from '../data/units';
import { distance, pointAlong } from './geometry';
import { walkTowards } from './movement';
import { heroStats, monsterStats } from './stats';
import { clearLine } from './terrain';
import {
  TICKS_PER_SECOND,
  toTicks,
  type GameEvent,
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
  if (stats.arrowSpeed) {
    const { x, y } = hero;
    const { damage } = stats;
    world.arrows.push({ id: world.nextId++, heroId: hero.id, targetId: target.id, x, y, damage });
  } else {
    hurtMonster(world, hero, target, stats.damage, events);
    stealLife(hero, stats.damage);
  }
}

export function monsterFights(world: World, monster: Monster, hero: Hero, events: GameEvent[]): void {
  const stats = monsterStats(monster);
  if (readyToStrike(world, monster, stats, hero, heroStats(hero), events)) {
    hurtHero(world, hero, stats.damage, events);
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

/** All damage to monsters comes through here: it provokes them, and pays for a kill. */
export function hurtMonster(
  world: World,
  hero: Hero,
  monster: Monster,
  damage: number,
  events: GameEvent[],
): void {
  if (monster.health <= 0) return;
  monster.health = Math.max(0, monster.health - damage);
  events.push({ type: 'hurt', targetId: monster.id, damage });
  if (monster.health > 0) {
    provoke(monster, hero);
    return;
  }
  world.kills++;
  events.push({ type: 'monsterKilled', monsterId: monster.id, x: monster.x, y: monster.y });
  const reward = MONSTERS[monster.type];
  hero.gold += reward.gold;
  gainExperience(hero, reward.experience, events);
}

/** A monster that is hurt goes after whoever did it, however far away. */
export function provoke(monster: Monster, hero: Hero): void {
  if (hero.respawnIn > 0) return;
  if (monster.mood.type === 'walk') monster.mood = { type: 'chase', heroId: hero.id, lostFor: 0 };
  else if (monster.mood.heroId === hero.id) monster.mood.lostFor = 0;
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
