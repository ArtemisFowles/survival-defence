import { GUARD, HELPER, type HelperSpell } from '../data/helper';
import type { Point } from '../data/level';
import { MONSTERS } from '../data/units';
import { guardFights, inReach, provoke } from './combat';
import { distance } from './geometry';
import { walkTowards } from './movement';
import { guardStats, heroStats, monsterStats } from './stats';
import { clearLine, nearestFit } from './terrain';
import {
  goalOf,
  TICKS_PER_SECOND,
  toTicks,
  type GameEvent,
  type Guard,
  type Hero,
  type World,
} from './world';

/** Why a helper spell cannot be cast now, or null if it can. */
export function whyNotHelp(hero: Hero, slot: number): string | null {
  const spell = HELPER.spells[slot];
  if (!spell) return 'No such spell';
  if (hero.helper.cooldowns[slot]! > 0) return 'Not ready yet';
  if (hero.helper.mana < spell.mana) return 'Not enough helper mana';
  if (spell.aimed) return null; // Works even while the hero is dead.
  if (hero.respawnIn > 0) return 'Your hero is dead';
  if (spell.heal && hero.health >= heroStats(hero).health) return 'Already at full health';
  return null;
}

export function healAmount(spell: HelperSpell, hero: Hero): number {
  return spell.heal ? spell.heal.base + spell.heal.perHeroLevel * (hero.level - 1) : 0;
}

export function castHelperSpell(
  world: World,
  hero: Hero,
  slot: number,
  at: Point,
  events: GameEvent[],
): void {
  if (whyNotHelp(hero, slot)) return;
  const spell = HELPER.spells[slot]!;
  let place: Point = { x: hero.x, y: hero.y };
  if (spell.aimed) {
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) return;
    place = spell.guard ? nearestFit(world.level, at, GUARD.radius) : { x: at.x, y: at.y };
  }
  hero.helper.mana -= spell.mana;
  hero.helper.cooldowns[slot] = toTicks(spell.cooldownSeconds);
  events.push({ type: 'helperCast', heroId: hero.id, slot, ...place });

  if (spell.heal) {
    hero.health = Math.min(heroStats(hero).health, hero.health + healAmount(spell, hero));
  }
  if (spell.recall) sendHero(hero, goalOf(world.level), events);

  const near = world.monsters.filter(
    (m) => m.health > 0 && distance(m, place) <= (spell.radius ?? 0) + MONSTERS[m.type].radius,
  );
  if (spell.slow) {
    for (const monster of near) {
      monster.slowedFor = toTicks(spell.slow.seconds);
      monster.slowedTo = spell.slow.toSpeed;
    }
  }
  if (spell.guard) {
    const guard = callGuard(world, hero, place);
    for (const monster of near) provoke(monster, guard, true);
  }
}

/** Puts a hero somewhere else at once. */
export function sendHero(hero: Hero, to: Point, events: GameEvent[]): void {
  events.push({
    type: 'teleported',
    heroId: hero.id,
    from: { x: hero.x, y: hero.y },
    to: { x: to.x, y: to.y },
  });
  hero.x = to.x;
  hero.y = to.y;
  hero.autoTargetId = null;
  // Steering carries on; anything else was about the place it left.
  if (hero.order.type !== 'steer') hero.order = { type: 'idle', post: { x: to.x, y: to.y } };
}

function callGuard(world: World, hero: Hero, place: Point): Guard {
  const guard: Guard = {
    id: world.nextId++,
    heroId: hero.id,
    heroLevel: hero.level,
    ...place,
    post: { ...place },
    health: 0,
    cooldown: 0,
    detourSide: 1,
    leavesIn: toTicks(GUARD.lastsSeconds),
  };
  guard.health = guardStats(guard).health;
  world.guards.push(guard);
  return guard;
}

export function updateHelper(hero: Hero): void {
  const { helper } = hero;
  helper.mana = Math.min(HELPER.mana, helper.mana + HELPER.manaPerSecond / TICKS_PER_SECOND);
  helper.cooldowns = helper.cooldowns.map((ticks) => Math.max(0, ticks - 1));
}

/** Guards fight what comes near their post, and go back to it afterwards. */
export function updateGuards(world: World, events: GameEvent[]): void {
  for (const guard of world.guards) {
    if (guard.health <= 0) continue;
    guard.leavesIn--;
    if (guard.cooldown > 0) guard.cooldown--;
    const stats = guardStats(guard);
    const near = world.monsters
      .filter(
        (m) =>
          m.health > 0 &&
          distance(m, guard.post) <= GUARD.noticeRange &&
          clearLine(world.level, guard.post, m, 0),
      )
      .sort((a, b) => distance(a, guard) - distance(b, guard));
    const target = near.find((m) => inReach(world, guard, stats, m, monsterStats(m))) ?? near[0];
    if (target) guardFights(world, guard, target, events);
    else walkTowards(world, guard, stats, guard.post);
  }
}

/** Takes away guards that have fallen or served their time. */
export function clearGuards(world: World, events: GameEvent[]): void {
  world.guards = world.guards.filter((guard) => {
    const stays = guard.health > 0 && guard.leavesIn > 0;
    if (!stays) events.push({ type: 'guardGone', x: guard.x, y: guard.y });
    return stays;
  });
}
