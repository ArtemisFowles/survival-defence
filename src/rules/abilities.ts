import { ABILITIES, type Ability, type AbilityId } from '../data/abilities';
import type { Point } from '../data/level';
import { HEROES, MONSTERS } from '../data/units';
import { hurtMonster, provoke } from './combat';
import { distance } from './geometry';
import { heroStats } from './stats';
import { toTicks, type GameEvent, type Hero, type Monster, type World } from './world';

export function abilityIn(hero: Hero, slot: number): { id: AbilityId; ability: Ability } | undefined {
  const id = HEROES[hero.type].abilities[slot];
  return id && { id, ability: ABILITIES[id] };
}

/** Why an ability cannot be learned or improved now, or null if it can. */
export function whyNotLearn(hero: Hero, slot: number): string | null {
  const found = abilityIn(hero, slot);
  const state = hero.abilities[slot];
  if (!found || !state) return 'No such ability';
  const needed = found.ability.levelNeeded[state.rank];
  if (needed === undefined) return 'Fully learned';
  if (hero.level < needed) return `Needs level ${needed}`;
  if (hero.skillPoints < 1) return 'No skill points';
  return null;
}

export function learn(hero: Hero, slot: number): void {
  if (whyNotLearn(hero, slot)) return;
  hero.abilities[slot]!.rank++;
  hero.skillPoints--;
}

/** Why an ability cannot be cast now, or null if it can. */
export function whyNotCast(hero: Hero, slot: number): string | null {
  const found = abilityIn(hero, slot);
  const state = hero.abilities[slot];
  if (!found || !state) return 'No such ability';
  if (state.rank === 0) return 'Not learned yet';
  if (state.cooldown > 0) return 'Not ready yet';
  if (hero.mana < found.ability.mana) return 'Not enough mana';
  return null;
}

/** Casts at once if it can and the place is in range. Returns false only if it is too far away. */
export function castIfInRange(
  world: World,
  hero: Hero,
  slot: number,
  at: Point,
  events: GameEvent[],
): boolean {
  if (whyNotCast(hero, slot)) return true;
  const { id, ability } = abilityIn(hero, slot)!;
  const centre = ability.castRange === undefined ? { x: hero.x, y: hero.y } : { x: at.x, y: at.y };
  if (ability.castRange !== undefined && distance(hero, centre) > ability.castRange) return false;

  const state = hero.abilities[slot]!;
  const rank = state.rank - 1;
  hero.mana -= ability.mana;
  state.cooldown = toTicks(ability.cooldownSeconds);
  events.push({ type: 'cast', heroId: hero.id, ability: id, ...centre });

  if (ability.shield) {
    hero.shield = ability.shield.amount[rank]!;
    hero.shieldFor = toTicks(ability.shield.seconds);
  }
  if (ability.heal) {
    hero.health = Math.min(heroStats(hero).health, hero.health + ability.heal[rank]!);
  }
  if (ability.radius === undefined) return true;

  const { abilityPower } = heroStats(hero);
  const damage = Math.round((ability.damage?.[rank] ?? 0) * (1 + abilityPower));
  if (ability.pulses) {
    world.zones.push({
      id: world.nextId++,
      heroId: hero.id,
      ...centre,
      radius: ability.radius,
      damage,
      pulsesLeft: ability.pulses.count,
      ticksBetween: toTicks(ability.pulses.everySeconds),
      nextPulseIn: 1,
    });
    return true;
  }
  for (const monster of monstersWithin(world, centre, ability.radius)) {
    if (ability.stunSeconds) {
      monster.stunnedFor = Math.max(monster.stunnedFor, toTicks(ability.stunSeconds[rank]!));
    }
    if (ability.slow) {
      monster.slowedFor = toTicks(ability.slow.seconds[rank]!);
      monster.slowedTo = ability.slow.toSpeed;
      provoke(monster, hero);
    }
    if (damage > 0) hurtMonster(world, hero, monster, damage, events);
  }
  return true;
}

export function updateZones(world: World, events: GameEvent[]): void {
  for (const zone of world.zones) {
    if (--zone.nextPulseIn > 0) continue;
    zone.nextPulseIn = zone.ticksBetween;
    zone.pulsesLeft--;
    const hero = world.heroes.find((h) => h.id === zone.heroId);
    if (!hero) continue;
    for (const monster of monstersWithin(world, zone, zone.radius)) {
      hurtMonster(world, hero, monster, zone.damage, events);
    }
  }
  world.zones = world.zones.filter((z) => z.pulsesLeft > 0);
}

/** Living monsters whose bodies touch a circle. Walls do not protect them. */
function monstersWithin(world: World, centre: Point, radius: number): Monster[] {
  return world.monsters.filter(
    (m) => m.health > 0 && distance(m, centre) <= radius + MONSTERS[m.type].radius,
  );
}
