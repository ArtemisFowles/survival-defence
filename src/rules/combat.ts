import { ABILITIES, CLEAVE_REACH, EXTRA_ARROW, MOST_FRENZY, PIERCE, type Ability } from '../data/abilities';
import { experienceForNextLevel } from '../data/levelling';
import { MONSTERS, monsterType, type UnitStats } from '../data/units';
import { CRITICAL_DAMAGE, type OnHit } from '../data/items';
import { setOf, TOGETHER } from '../data/waves';
import type { Point } from '../data/level';
import { distance, pointAlong } from './geometry';
import { activeOnHit, itemOf, leaveSpoils } from './items';
import { walkTowards } from './movement';
import { nextRandom } from './random';
import { guardStats, heroStats, monsterStats, shootsMoving } from './stats';
import { chainFrom } from './targets';
import { clearLine } from './terrain';
import { cos, sin } from './trig';
import {
  forPlayers,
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
  // As fast as the marks on this target allow, whoever was struck last.
  const stats = heroStats({ ...hero, streak: { targetId: target.id, blows: target.frenzy?.[hero.id] ?? 0 } });
  if (!readyToStrike(world, hero, stats, target, monsterStats(target), events)) return;
  const gap = distance(hero, target) - stats.radius - MONSTERS[target.type].radius;
  const far = 1 + stats.farDamage * Math.min(1, Math.max(0, gap / stats.attackRange));
  const critical = stats.critChance > 0 && nextRandom(world) < stats.critChance;
  if (critical) events.push({ type: 'critical', heroId: hero.id, x: target.x, y: target.y });
  const damage = Math.round(stats.damage * far * (critical ? CRITICAL_DAMAGE : 1));
  if (stats.arrowSpeed) {
    const { x, y } = hero;
    const changed = hero.buffs.find((b) => (ABILITIES[b.ability] as Ability).form)?.ability;
    const shot = { heroId: hero.id, x, y, speed: stats.arrowSpeed, ...(changed && { form: changed }) };
    world.arrows.push({ ...shot, id: world.nextId++, targetId: target.id, damage });
    for (const other of othersInReach(world, hero, stats, target).slice(0, stats.moreTargets)) {
      const share = Math.round(damage * (EXTRA_ARROW + stats.extraArrow));
      world.arrows.push({ ...shot, id: world.nextId++, targetId: other.id, damage: share, extra: true });
    }
  } else {
    landHit(world, hero, target, damage, events);
  }
}

/** Shoots at something in reach without stopping, for a hero that can. Goes on with the one it shot last. */
export function shootInPassing(world: World, hero: Hero, events: GameEvent[]): void {
  if (hero.cooldown > 0 || !shootsMoving(hero)) return;
  const stats = heroStats(hero);
  if (!stats.arrowSpeed) return;
  const handy = world.monsters.filter((m) => m.health > 0 && inReach(world, hero, stats, m, monsterStats(m)));
  const target = handy.find((m) => m.id === hero.streak.targetId) ?? handy.sort((a, b) => distance(a, hero) - distance(b, hero))[0];
  if (target) heroFights(world, hero, target, events);
}

/** The other monsters a hero could attack from where it stands, nearest first. */
function othersInReach(world: World, hero: Hero, stats: UnitStats, target: Monster): Monster[] {
  return world.monsters
    .filter((m) => m !== target && m.health > 0 && inReach(world, hero, stats, m, monsterStats(m)))
    .sort((a, b) => distance(a, hero) - distance(b, hero));
}

/** Someone a monster can see and fight: a living hero or guard. */
export type Foe = { unit: Hero; isHero: true } | { unit: Guard; isHero: false };

export function foes(world: World): Foe[] {
  return [
    ...world.heroes
      .filter((h) => h.respawnIn === 0)
      .map((unit): Foe => ({ unit, isHero: true })),
    ...world.guards.filter((g) => g.health > 0).map((unit): Foe => ({ unit, isHero: false })),
  ];
}

export function endCharge(monster: Monster): void {
  monster.chargingFor = 0;
  monster.restFor = toTicks(MONSTERS[monster.type as 'tusker'].charge.restSeconds);
}

export function monsterFights(world: World, monster: Monster, foe: Foe, events: GameEvent[]): void {
  const stats = monsterStats(monster);
  const theirs = foe.isHero ? heroStats(foe.unit) : guardStats(foe.unit);
  if (!readyToStrike(world, monster, stats, foe.unit, theirs, events)) return;
  if (monster.chargingFor) endCharge(monster);
  if (stats.spitSpeed) {
    const { id: monsterId, x, y } = monster;
    const { damage, spitSpeed: speed } = stats;
    world.spits.push({ id: world.nextId++, monsterId, targetId: foe.unit.id, x, y, damage, speed });
  } else {
    strikeFoe(world, foe, monster, stats.damage, events);
  }
}

/** An attack reaching a hero or guard, from a monster that may be dead by now. */
function strikeFoe(world: World, foe: Foe, by: Monster | undefined, damage: number, events: GameEvent[]): void {
  if (!foe.isHero) {
    foe.unit.health = Math.max(0, foe.unit.health - damage);
    if (by && monsterStats(by).spitSpeed) foe.unit.shooterId = by.id;
    events.push({ type: 'hurt', targetId: foe.unit.id, damage });
    return;
  }
  const { evasion, armour, thorns, thornsShare, abilityPower } = heroStats(foe.unit);
  if (evasion > 0 && nextRandom(world) < evasion) {
    events.push({ type: 'evaded', heroId: foe.unit.id });
    return;
  }
  // Armour is only for attacks. Whatever else may come to hurt a hero should go straight to hurtHero.
  hurtHero(world, foe.unit, (damage * 100) / (100 + armour), events);
  const back = Math.round(thorns * (1 + abilityPower) + thornsShare * damage);
  if (back > 0 && by) hurtMonster(world, foe.unit, by, back, events);
}

/** What has been spat flies until it reaches its target, or until that is gone or out of sight. */
export function updateSpits(world: World, events: GameEvent[]): void {
  world.spits = world.spits.filter((spit) => {
    const foe = foes(world).find((f) => f.unit.id === spit.targetId);
    if (!foe) return false;
    const flight = spit.speed / TICKS_PER_SECOND;
    const left = distance(spit, foe.unit);
    if (left <= flight) {
      strikeFoe(world, foe, world.monsters.find((m) => m.id === spit.monsterId), spit.damage, events);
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
    const flight = arrow.speed / TICKS_PER_SECOND;
    const left = distance(arrow, target);
    if (left <= flight) {
      if (arrow.ball) hurtByAbility(world, hero, target, arrow.damage, events, null);
      else if (arrow.extra) alsoHit(world, hero, target, arrow.damage, events);
      else landHit(world, hero, target, arrow.damage, events);
      return false;
    }
    Object.assign(arrow, pointAlong(arrow, target, flight / left));
    return true;
  });
}

/** Does nothing for heroes that use mana. */
export function gainFury(hero: Hero, amount: number): void {
  const { fury } = heroStats(hero);
  if (fury && hero.respawnIn === 0) hero.mana = Math.min(fury.most, hero.mana + amount);
}

/** An attack going on to a monster that was not its target. It heals like the rest of the attack, but has no other on-hit effect. */
function alsoHit(world: World, hero: Hero, monster: Monster, damage: number, events: GameEvent[]): void {
  const dealt = hurtMonster(world, hero, monster, damage, events);
  const { health, lifeSteal } = heroStats(hero);
  const active = activeOnHit(hero);
  const { leech = 0 }: OnHit = (active && itemOf(active).onHit) || {};
  if (hero.respawnIn === 0) hero.health = Math.min(health, hero.health + dealt * (lifeSteal + leech));
}

/** A hero's own attack reaching a monster, with whatever its items and abilities add to that. */
function landHit(world: World, hero: Hero, target: Monster, damage: number, events: GameEvent[]): void {
  const dealt = hurtMonster(world, hero, target, damage, events);
  const stats = heroStats(hero);
  gainFury(hero, stats.fury?.perAttack ?? 0);
  if (stats.frenzy > 0) target.frenzy = { ...target.frenzy, [hero.id]: Math.min(MOST_FRENZY, (target.frenzy?.[hero.id] ?? 0) + 1) };
  hero.streak = { targetId: target.id, blows: target.frenzy?.[hero.id] ?? 0 };
  const { health, lifeSteal, cleave, pierce } = stats;
  if (hero.respawnIn === 0) hero.health = Math.min(health, hero.health + dealt * lifeSteal);

  if (cleave > 0) {
    const beside = world.monsters.filter(
      (m) => m !== target && m.health > 0 && distance(m, target) <= CLEAVE_REACH + MONSTERS[m.type].radius,
    );
    if (beside.length > 0) events.push({ type: 'cleave', heroId: hero.id, x: target.x, y: target.y });
    for (const m of beside) alsoHit(world, hero, m, Math.round(damage * cleave), events);
  }

  if (pierce > 0) {
    for (const m of pierced(world, hero, hero, target, events)) alsoHit(world, hero, m, Math.round(damage * pierce), events);
  }

  applyOnHit(world, hero, target, dealt, events);
}

/**
 * The monsters behind a target struck from `from`: those whose bodies touch a wedge that opens at the target and leads away.
 * Walls shelter them. Also tells of the wind that goes there.
 */
export function pierced(world: World, hero: Hero, from: Point, target: Monster, events: GameEvent[]): Monster[] {
  const away = distance(from, target);
  const way = away > 0 ? { x: (target.x - from.x) / away, y: (target.y - from.y) / away } : { x: 1, y: 0 };
  const half = (PIERCE.degrees * Math.PI) / 360;
  const [across, along] = [cos(half), sin(half)];
  const behind = world.monsters.filter((m) => {
    const { radius } = MONSTERS[m.type];
    if (m === target || m.health <= 0 || distance(m, target) > PIERCE.reach + radius) return false;
    const [x, y] = [m.x - target.x, m.y - target.y];
    const beyond = x * way.x + y * way.y;
    const aside = Math.abs(x * way.y - y * way.x);
    return beyond > 0 && aside * across - beyond * along <= radius && clearLine(world.level, target, m, 0);
  });
  const to = { x: target.x + way.x * PIERCE.reach, y: target.y + way.y * PIERCE.reach };
  events.push({ type: 'pierce', heroId: hero.id, x: target.x, y: target.y, to, struck: behind.map(({ x, y }) => ({ x, y })) });
  return behind;
}

/** What the item whose effect is working adds to a blow that did `dealt` damage. */
export function applyOnHit(world: World, hero: Hero, target: Monster, dealt: number, events: GameEvent[]): void {
  const active = activeOnHit(hero);
  if (!active) return;
  const { leech = 0, slow, lightning, vulnerable }: OnHit = itemOf(active).onHit!;
  const { health, abilityPower } = heroStats(hero);
  if (hero.respawnIn === 0) hero.health = Math.min(health, hero.health + dealt * leech);

  // A weaker slow never replaces a stronger one.
  if (slow && !(target.slowedFor > 0 && target.slowedTo < slow.toSpeed)) {
    target.slowedFor = toTicks(slow.seconds);
    target.slowedTo = slow.toSpeed;
  }
  if (vulnerable && nextRandom(world) < vulnerable.chance) {
    target.vulnerableFor = toTicks(vulnerable.seconds);
    target.vulnerableTo = 1 + vulnerable.more;
  }
  if (lightning && nextRandom(world) < lightning.chance) {
    const struck = chainFrom(world, target, { ...lightning, skip: [target] });
    if (struck.length === 0) return;
    const at = ({ x, y }: Point) => ({ x, y });
    events.push({ type: 'chain', heroId: hero.id, from: at(target), points: struck.map(at) });
    for (const monster of struck) {
      hurtMonster(world, hero, monster, Math.round(lightning.damage * (1 + abilityPower)), events);
    }
  }
}

/**
 * All damage to monsters comes through here. It provokes them against whoever struck
 * the blow, unless that is nobody they could blame, and pays `hero` for a kill. Returns how much was dealt.
 */
export function hurtMonster(
  world: World,
  hero: Hero,
  monster: Monster,
  damage: number,
  events: GameEvent[],
  striker: Hero | Guard | null = hero,
): number {
  if (monster.health <= 0) return 0;
  // What those called to fight do is their own.
  const own = striker === null || striker === hero;
  const { allDamage, allLeech, health } = heroStats(hero);
  if (own) damage = Math.round(damage * (1 + allDamage));
  if (monster.vulnerableFor > 0) damage = Math.round(damage * monster.vulnerableTo);
  // Only what it had left counts, not what a last blow did beyond that.
  hero.dealt += Math.min(monster.health, damage);
  monster.health = Math.max(0, monster.health - damage);
  if (own && hero.respawnIn === 0) hero.health = Math.min(health, hero.health + damage * allLeech);
  events.push({ type: 'hurt', targetId: monster.id, damage });
  if (monster.health > 0) {
    if (striker) provoke(monster, striker);
    return damage;
  }
  world.kills++;
  events.push({ type: 'monsterKilled', monsterId: monster.id, x: monster.x, y: monster.y });
  const type = monsterType(monster.type);
  // Everyone gains alike, wherever they are and whoever struck the blow.
  const share = ((world.waves[monster.wave - 1]?.reward ?? 1) * (type.boss ? forPlayers(world, TOGETHER.crowd) : 1)) / world.heroes.length;
  for (const one of world.heroes) one.gold += type.gold * share;
  const { mana, manaPerKill } = heroStats(hero);
  if (hero.respawnIn === 0) hero.mana = Math.min(mana, hero.mana + manaPerKill);
  for (const one of world.heroes) gainExperience(one, type.experience * share, events);
  if (type.boss) leaveSpoils(world, setOf(monster.wave), events);
  return damage;
}

/** Damage from an ability, which can heal the hero in its own way. */
export function hurtByAbility(world: World, hero: Hero, monster: Monster, damage: number, events: GameEvent[], striker: Hero | null = hero): number {
  const dealt = hurtMonster(world, hero, monster, damage, events, striker);
  const { health, abilityLeech, spellLeech } = heroStats(hero);
  if (spellLeech > 0 && dealt > 0) {
    hero.striking = { tick: world.tick, count: hero.striking?.tick === world.tick ? hero.striking.count + 1 : 1 };
  }
  const leech = abilityLeech + spellLeech / (hero.striking?.count ?? 1);
  if (hero.respawnIn === 0) hero.health = Math.min(health, hero.health + dealt * leech);
  return dealt;
}

/** How often, in ticks, a monster whose hero has gone out of range looks for someone nearer. */
export const LOOKS_AGAIN = toTicks(3);

/**
 * Sets a monster on someone, however far away. One already chasing somebody else
 * only changes its mind if told to, or if that somebody has been out of range for a while.
 */
export function provoke(monster: Monster, by: Hero | Guard, evenIfBusy = false): void {
  if (by.health <= 0) return;
  const { mood } = monster;
  if (mood.type === 'chase') {
    if (mood.targetId === by.id) return void (mood.lostFor = 0);
    if (!evenIfBusy && (mood.awayFor ?? 0) < LOOKS_AGAIN) return;
  }
  monster.mood = { type: 'chase', targetId: by.id, lostFor: 0 };
}

function hurtHero(world: World, hero: Hero, damage: number, events: GameEvent[]): void {
  if (hero.ride) return;
  // Not rounded: early attacks do 4, and rounding what is left of 1.45 down to 1 would make armour far too good.
  damage *= 1 - heroStats(hero).toughness;
  const absorbed = Math.min(hero.shield, damage);
  hero.shield -= absorbed;
  hero.health = Math.max(0, hero.health - (damage - absorbed));
  events.push({ type: 'hurt', targetId: hero.id, damage: Math.round(damage - absorbed) });
  if (hero.health > 0) return;
  const { heroRespawnSeconds, heroRespawnSecondsPerLevel } = world.level;
  hero.respawnIn = toTicks(heroRespawnSeconds + heroRespawnSecondsPerLevel * (hero.level - 1));
  hero.autoTargetId = null;
  hero.shield = 0;
  hero.shieldFor = 0;
  hero.buffs = [];
  hero.holding = null;
  hero.dash = null;
  hero.ride = null;
  hero.flow = { casts: 0, ticksLeft: 0 };
  hero.deaths++;
  events.push({ type: 'heroDied', heroId: hero.id, x: hero.x, y: hero.y });
}

/** Share of full mana that a new level gives back. Health is filled. */
export const LEVEL_UP_MANA = 0.5;

export function gainExperience(hero: Hero, amount: number, events: GameEvent[]): void {
  hero.experience += amount;
  while (hero.experience >= experienceForNextLevel(hero.level)) {
    hero.experience -= experienceForNextLevel(hero.level);
    hero.level++;
    hero.skillPoints++;
    if (hero.respawnIn === 0) {
      const { health, mana, fury } = heroStats(hero);
      hero.health = health;
      if (!fury) hero.mana = Math.min(mana, hero.mana + mana * LEVEL_UP_MANA);
    }
    events.push({ type: 'levelUp', heroId: hero.id, level: hero.level });
  }
}

/** Full health and mana, on returning from death. Fury has to be earned. */
export function refill(hero: Hero): void {
  const { health, mana, fury } = heroStats(hero);
  hero.health = health;
  if (!fury) hero.mana = mana;
}
