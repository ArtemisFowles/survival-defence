import type { Point } from '../data/level';
import { SUMMONS, type Summon, type SummonId } from '../data/summons';
import { HEROES } from '../data/units';
import { guardFights, inReach } from './combat';
import { distance } from './geometry';
import { walkTowards } from './movement';
import { guardStats, heroStats, monsterStats } from './stats';
import { clearLine } from './terrain';
import { toTicks, waveStrength, type GameEvent, type Guard, type Hero, type World } from './world';

/** What one would have from its hero, if called now. */
export function giftOf(hero: Hero, kind: SummonId): Guard['gift'] {
  const own = heroStats(hero);
  const share = (SUMMONS[kind] as Summon).takesAfterHero ?? 0;
  return {
    damage: Math.round(own.damage * share),
    health: Math.round(own.health * share),
    pace: 1 + share * (HEROES[hero.type].secondsPerAttack / own.secondsPerAttack - 1),
  };
}

export function callSummon(world: World, hero: Hero, kind: SummonId, place: Point, older = 0): Guard {
  const guard: Guard = {
    id: world.nextId++,
    kind,
    heroId: hero.id,
    heroLevel: hero.level + older,
    strength: waveStrength(world),
    gift: giftOf(hero, kind),
    ...place,
    post: { ...place },
    mending: null,
    health: 0,
    cooldown: 0,
    detourSide: 1,
    leavesIn: toTicks(SUMMONS[kind].lastsSeconds),
  };
  guard.health = guardStats(guard).health;
  world.guards.push(guard);
  return guard;
}

/** Guards fight what comes near their post, and go back to it afterwards. */
export function updateGuards(world: World, events: GameEvent[]): void {
  for (const guard of world.guards) {
    if (guard.health <= 0) continue;
    guard.leavesIn--;
    if (guard.cooldown > 0) guard.cooldown--;
    const stats = guardStats(guard);
    if (guard.mending) {
      guard.health = Math.min(stats.health, guard.health + guard.mending.perTick);
      if (--guard.mending.ticksLeft === 0) guard.mending = null;
    }
    const near = world.monsters
      .filter(
        (m) =>
          m.health > 0 &&
          distance(m, guard.post) <= stats.noticeRange &&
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
