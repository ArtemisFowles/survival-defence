import { PER_POINT, type AttributeId } from '../data/attributes';
import { GUARD } from '../data/helper';
import { ITEMS, type Item, type ItemStats } from '../data/items';
import { HEROES, MONSTERS, type HeroType, type MonsterType, type UnitStats } from '../data/units';
import type { Guard, Hero, Monster } from './world';

export type HeroStats = HeroType &
  Required<Pick<ItemStats, 'healthPerSecond' | 'lifeSteal' | 'abilityPower'>>;

/** A hero's numbers at its current level, with what it carries. */
export function heroStats({ type, level, items }: Pick<Hero, 'type' | 'level' | 'items'>): HeroStats {
  const base: HeroType = HEROES[type];
  const fromItems = (stat: keyof ItemStats) =>
    items.reduce((sum, held) => {
      const item: Item | null = held && ITEMS[held.id];
      return sum + (item?.stats?.[stat] ?? 0);
    }, 0);
  const attribute = (id: AttributeId) =>
    base.attributes[id] + base.attributesPerLevel[id] * (level - 1) + fromItems(id);
  const attributes = {
    strength: attribute('strength'),
    agility: attribute('agility'),
    intellect: attribute('intellect'),
  };
  const { strength, agility, intellect, primary } = PER_POINT;
  const attackSpeed = 1 + agility.attackSpeed * attributes.agility + fromItems('attackSpeed');
  return {
    ...base,
    attributes,
    // Whole numbers, as attributes can have halves.
    health: Math.round(base.health + strength.health * attributes.strength + fromItems('health')),
    mana: Math.round(base.mana + intellect.mana * attributes.intellect + fromItems('mana')),
    damage: Math.round(
      base.damage + primary.damage * attributes[base.primary] + fromItems('damage'),
    ),
    speed: base.speed + fromItems('speed'),
    secondsPerAttack: base.secondsPerAttack / attackSpeed,
    manaPerSecond:
      base.manaPerSecond +
      intellect.manaPerSecond * attributes.intellect +
      fromItems('manaPerSecond'),
    healthPerSecond: fromItems('healthPerSecond'),
    lifeSteal: fromItems('lifeSteal'),
    abilityPower: fromItems('abilityPower'),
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
