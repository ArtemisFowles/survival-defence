import { GUARD } from '../data/helper';
import { ITEMS, type Item, type ItemStats } from '../data/items';
import { HEROES, MONSTERS, type HeroType, type MonsterType, type UnitStats } from '../data/units';
import type { Guard, Hero, Monster } from './world';

export type HeroStats = HeroType &
  Required<Pick<ItemStats, 'healthPerSecond' | 'lifeSteal' | 'abilityPower'>>;

/** A hero's numbers at its current level, with what it carries. */
export function heroStats(hero: Hero): HeroStats {
  const base = HEROES[hero.type];
  const gained = hero.level - 1;
  const total = (stat: keyof ItemStats) =>
    hero.items.reduce((sum, held) => {
      const item: Item | null = held && ITEMS[held.id];
      return sum + (item?.stats?.[stat] ?? 0);
    }, 0);
  return {
    ...base,
    health: base.health + base.healthPerLevel * gained + total('health'),
    mana: base.mana + base.manaPerLevel * gained + total('mana'),
    damage: base.damage + base.damagePerLevel * gained + total('damage'),
    speed: base.speed + total('speed'),
    secondsPerAttack: base.secondsPerAttack / (1 + total('attackSpeed')),
    manaPerSecond: base.manaPerSecond + total('manaPerSecond'),
    healthPerSecond: total('healthPerSecond'),
    lifeSteal: total('lifeSteal'),
    abilityPower: total('abilityPower'),
  };
}

/** A monster's numbers in the wave it came with, and as slowed as it is now. */
export function monsterStats(
  monster: Pick<Monster, 'type' | 'strength'> & Partial<Pick<Monster, 'slowedFor' | 'slowedTo'>>,
): MonsterType {
  const base = MONSTERS[monster.type];
  return {
    ...base,
    health: Math.round(base.health * monster.strength),
    damage: Math.round(base.damage * monster.strength),
    speed: monster.slowedFor ? base.speed * (monster.slowedTo ?? 1) : base.speed,
  };
}

/** A guard's numbers, from its hero's level when it was called. */
export function guardStats(guard: Pick<Guard, 'heroLevel'>): UnitStats {
  const gained = guard.heroLevel - 1;
  return {
    ...GUARD,
    health: GUARD.health + GUARD.healthPerHeroLevel * gained,
    damage: GUARD.damage + GUARD.damagePerHeroLevel * gained,
  };
}
