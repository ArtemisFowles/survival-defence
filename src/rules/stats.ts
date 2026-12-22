import { HEROES, MONSTERS, type HeroType, type MonsterType } from '../data/units';
import type { Hero, Monster } from './world';

/** A hero's numbers at its current level. */
export function heroStats(hero: Hero): HeroType {
  const base = HEROES[hero.type];
  const gained = hero.level - 1;
  return {
    ...base,
    health: base.health + base.healthPerLevel * gained,
    damage: base.damage + base.damagePerLevel * gained,
  };
}

/** A monster's numbers in the wave it came with. */
export function monsterStats(monster: Pick<Monster, 'type' | 'strength'>): MonsterType {
  const base = MONSTERS[monster.type];
  return {
    ...base,
    health: Math.round(base.health * monster.strength),
    damage: Math.round(base.damage * monster.strength),
  };
}
