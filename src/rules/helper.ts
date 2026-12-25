import { HELPER, type HelperSpell } from '../data/helper';
import type { Point } from '../data/level';
import { SUMMONS } from '../data/summons';
import { MONSTERS } from '../data/units';
import { provoke } from './combat';
import { distance } from './geometry';
import { heroStats } from './stats';
import { callSummon } from './summons';
import { nearestFit } from './terrain';
import {
  goalOf,
  TICKS_PER_SECOND,
  toTicks,
  type GameEvent,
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
    place = spell.guard ? nearestFit(world.level, at, SUMMONS.guard.radius) : { x: at.x, y: at.y };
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
    const guard = callSummon(world, hero, 'guard', place);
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
  hero.dash = null;
  hero.ride = null;
  if (hero.holding?.beam) hero.holding = null;
  // Steering carries on; anything else was about the place it left.
  if (hero.order.type !== 'steer') hero.order = { type: 'idle', post: { x: to.x, y: to.y } };
}

export function updateHelper(hero: Hero): void {
  const { helper } = hero;
  helper.mana = Math.min(HELPER.mana, helper.mana + HELPER.manaPerSecond / TICKS_PER_SECOND);
  helper.cooldowns = helper.cooldowns.map((ticks) => Math.max(0, ticks - 1));
}
