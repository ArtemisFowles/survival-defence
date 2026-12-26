import type { Point } from '../data/level';
import { SUMMONS, type Summon, type SummonId } from '../data/summons';
import { HEROES } from '../data/units';
import { guardFights, inReach, provoke } from './combat';
import { distance } from './geometry';
import { walkTowards } from './movement';
import { guardStats, heroStats, monsterStats } from './stats';
import { clearLine, nearestFit } from './terrain';
import { cos, sin } from './trig';
import { TICKS_PER_SECOND, toTicks, waveStrength, type GameEvent, type Guard, type Hero, type Monster, type World } from './world';

/** What one would have from its hero, if called now. */
export function giftOf(hero: Hero, kind: SummonId): Guard['gift'] {
  const own = heroStats(hero);
  const share = (SUMMONS[kind] as Summon).takesAfterHero ?? { damage: 0, health: 0, attackSpeed: 0 };
  return {
    damage: Math.round(own.damage * share.damage),
    health: Math.round(own.health * share.health),
    pace: 1 + share.attackSpeed * (HEROES[hero.type].secondsPerAttack / own.secondsPerAttack - 1),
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
    tauntIn: 1,
    shooterId: 0,
    health: 0,
    cooldown: 0,
    detourSide: 1,
    leavesIn: toTicks(SUMMONS[kind].lastsSeconds),
  };
  guard.health = guardStats(guard).health;
  world.guards.push(guard);
  return guard;
}

/** Places side by side in a small ring, one for each of so many. */
export function ringOf(world: World, kind: SummonId, centre: Point, count: number): Point[] {
  const { radius } = SUMMONS[kind];
  const apart = count > 1 ? radius * (count > 4 ? 2 : 1.4) : 0;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i * Math.PI * 2) / count;
    return nearestFit(world.level, { x: centre.x + cos(angle) * apart, y: centre.y + sin(angle) * apart }, radius);
  });
}

/** Those a hero called that still stand. */
export const standing = (world: World, hero: Hero, kind: SummonId) => world.guards.filter((g) => g.heroId === hero.id && g.kind === kind && g.health > 0);

/** Gives those a hero called a new spot to hold, wherever it is. */
export function sendSummons(world: World, hero: Hero, kind: SummonId, to: Point): void {
  const all = standing(world, hero, kind);
  const spots = ringOf(world, kind, to, all.length);
  all.forEach((guard, i) => {
    guard.post = spots[i]!;
    guard.shooterId = 0;
  });
}

/** Turns the monsters round a guard on it, unless they are fighting another one already. */
function taunt(world: World, guard: Guard, radius: number): void {
  for (const m of world.monsters) {
    if (m.health <= 0 || distance(m, guard) > radius || !clearLine(world.level, guard, m, 0)) continue;
    const { mood } = m;
    if (mood.type === 'chase' && world.guards.some((g) => g.id === mood.targetId && g.health > 0)) continue;
    // One that could not get at it a moment ago would only stand there again.
    if (mood.type === 'chase' && mood.gaveUp === guard.id) continue;
    provoke(m, guard, true);
  }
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
    if (stats.taunt && --guard.tauntIn <= 0) {
      guard.tauntIn = toTicks(stats.taunt.everySeconds);
      taunt(world, guard, stats.taunt.radius);
    }
    const touching = (m: Monster) => inReach(world, guard, stats, m, monsterStats(m));
    const shooter = stats.huntsShooters && world.monsters.find((m) => m.id === guard.shooterId && m.health > 0);
    const target = near.find(touching) ?? near[0] ?? shooter;
    if (target) {
      guardFights(world, guard, target, events);
      continue;
    }
    const from = { x: guard.x, y: guard.y };
    walkTowards(world, guard, stats, guard.post);
    // Hemmed in on its way, it cuts itself free.
    if (distance(guard, guard.post) < stats.radius || distance(from, guard) > (stats.speed / TICKS_PER_SECOND) * 0.3) continue;
    const inTheWay = world.monsters.find((m) => m.health > 0 && touching(m));
    if (inTheWay) guardFights(world, guard, inTheWay, events);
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
