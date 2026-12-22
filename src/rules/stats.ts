import { PER_POINT, type AttributeId } from '../data/attributes';
import { ABILITIES, type Ability } from '../data/abilities';
import { SUMMONS, type Summon } from '../data/summons';
import { ITEMS, MOST_COOLDOWN_REDUCTION, type Item, type ItemStats } from '../data/items';
import { HEROES, MONSTERS, type HeroType, type MonsterType } from '../data/units';
import type { Guard, Hero, Monster } from './world';

export type HeroStats = HeroType &
  Required<Pick<ItemStats, 'healthPerSecond' | 'lifeSteal' | 'abilityPower' | 'cooldownReduction'>>;

/** A hero's numbers at its current level, with what it carries and what it is under the effect of. */
export function heroStats({
  type,
  level,
  items,
  buffs = [],
}: Pick<Hero, 'type' | 'level' | 'items'> & Partial<Pick<Hero, 'buffs'>>): HeroStats {
  const base: HeroType = HEROES[type];
  const fromItems = (stat: keyof ItemStats) =>
    items.reduce((sum, held) => {
      const item: Item | null = held && ITEMS[held.id];
      return sum + (item?.stats?.[stat] ?? 0);
    }, 0);
  const fromBuffs = (stat: keyof ItemStats) =>
    buffs.reduce((sum, { ability, rank }) => {
      const { buff }: Ability = ABILITIES[ability];
      return sum + (buff?.stats[rank]?.[stat] ?? 0);
    }, 0);
  const added = (stat: keyof ItemStats) => fromItems(stat) + fromBuffs(stat);
  const attribute = (id: AttributeId) =>
    base.attributes[id] + base.attributesPerLevel[id] * (level - 1) + added(id);
  const attributes = {
    strength: attribute('strength'),
    agility: attribute('agility'),
    intellect: attribute('intellect'),
  };
  const { strength, agility, intellect, primary } = PER_POINT;
  const attackSpeed = 1 + agility.attackSpeed * attributes.agility + added('attackSpeed');
  const abilityPower = primary.abilityPower * attributes[base.primary] + added('abilityPower');
  return {
    ...base,
    attributes,
    // Whole numbers, as attributes can have halves.
    health: Math.round(base.health + strength.health * attributes.strength + added('health')),
    mana: Math.round(base.mana + intellect.mana * attributes.intellect + added('mana')),
    damage: Math.round(
      base.damage + primary.damage * attributes[base.primary] + added('damage'),
    ),
    speed: base.speed + added('speed'),
    secondsPerAttack: base.secondsPerAttack / attackSpeed,
    manaPerSecond:
      base.manaPerSecond +
      intellect.manaPerSecond * attributes.intellect +
      added('manaPerSecond'),
    // An ability's healing grows with its hero, but an item's does not.
    healthPerSecond: fromItems('healthPerSecond') + fromBuffs('healthPerSecond') * (1 + abilityPower),
    lifeSteal: added('lifeSteal'),
    cooldownReduction: Math.min(MOST_COOLDOWN_REDUCTION, added('cooldownReduction')),
    abilityPower,
  };
}

/** A monster's numbers in the wave it came with, and as slowed or as set on charging as it is now. */
export function monsterStats(
  monster: Pick<Monster, 'type' | 'strength'> & Partial<Pick<Monster, 'slowedFor' | 'slowedTo' | 'mood'>>,
): MonsterType {
  const base: MonsterType = MONSTERS[monster.type];
  const { mood } = monster;
  const charging = base.charge && mood?.type === 'chase' && !mood.struck;
  const pace = base.speed * (charging ? base.charge!.speed : 1);
  return {
    ...base,
    health: Math.round(base.health * monster.strength),
    damage: Math.round(base.damage * monster.strength * (charging ? base.charge!.damage : 1)),
    speed: monster.slowedFor ? pace * (monster.slowedTo ?? 1) : pace,
  };
}

/** A guard's numbers, from its hero's level and the strength of the monsters when it was called. */
export function guardStats({ kind, heroLevel, strength }: Pick<Guard, 'kind' | 'heroLevel' | 'strength'>): Summon {
  const base: Summon = SUMMONS[kind];
  const { grows } = base;
  const grown =
    grows === 'withMonsters'
      ? { health: base.health * strength, damage: base.damage * strength }
      : {
          health: base.health + grows.healthPerHeroLevel * (heroLevel - 1),
          damage: base.damage + grows.damagePerHeroLevel * (heroLevel - 1),
        };
  return { ...base, health: Math.round(grown.health), damage: Math.round(grown.damage) };
}
