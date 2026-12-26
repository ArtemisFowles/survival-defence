import { PER_POINT, PER_PRIMARY_POINT, type AttributeId } from '../data/attributes';
import { ABILITIES, BURN, FLOW, MOST_FRENZY, type Ability, type AbilityStats, type Form } from '../data/abilities';
import { SUMMONS, type Summon } from '../data/summons';
import { ITEMS, MOST_COOLDOWN_REDUCTION, ATTACKS_A_SECOND, type Item, type ItemStats } from '../data/items';
import { CLOSE_ARMOUR, HEROES, MONSTERS, type HeroType, type MonsterType } from '../data/units';
import type { Guard, Hero, Monster } from './world';

const TRAITS = ['cleave', 'pierce', 'moreTargets', 'extraArrow', 'burn', 'evasion', 'abilityLeech', 'manaPerKill', 'flow', 'farDamage', 'allDamage', 'allLeech', 'frenzy'] as const;

export type HeroStats = HeroType &
  Required<
    Pick<AbilityStats, 'healthPerSecond' | 'lifeSteal' | 'abilityPower' | 'armour' | 'thorns' | 'thornsShare' | 'cooldownReduction' | 'critChance' | 'toughness' | 'spellLeech' | 'spellDamage' | (typeof TRAITS)[number]>
  > & {
    /** How far out from its body `burn` reaches. */
    burnRadius: number;
  };

/** What a hero has turned into for now, if anything, and at which rank. */
export function formOf(buffs: Hero['buffs']): { form: Form; rank: number } | null {
  for (const { ability, rank } of buffs) {
    const { form }: Ability = ABILITIES[ability];
    if (form) return { form, rank };
  }
  return null;
}

/** Whether a hero shoots without standing still for it. */
export const shootsMoving = (hero: Pick<Hero, 'buffs'>): boolean => hero.buffs.some(({ ability }) => (ABILITIES[ability] as Ability).buff?.onTheMove);

/**
 * Several sources of cooldown reduction together. One alone counts in full, and each more
 * closes a share of the gap that is left, so they never pass the most there can be.
 */
export function cooldownReduced(sources: number[]): number {
  const left = sources.reduce((gap, one) => gap * (1 - Math.min(1, one / MOST_COOLDOWN_REDUCTION)), 1);
  return MOST_COOLDOWN_REDUCTION * (1 - left);
}

/** Seconds from one attack to the next, once so many a second is as much as a hero can manage. */
function paced(seconds: number): number {
  const { inFull, most } = ATTACKS_A_SECOND;
  const over = 1 / seconds - inFull;
  const room = most - inFull;
  return over <= 0 ? seconds : 1 / (inFull + (room * over) / (room + over));
}

/** However it is come by, a hero always takes at least the rest. */
const MOST_TOUGHNESS = 0.6;

/** A hero's numbers at its current level, with what it carries and what it is under the effect of. */
export function heroStats({
  type,
  level,
  items,
  tomes,
  buffs = [],
  abilities = [],
  streak,
  flow,
  holding,
}: Pick<Hero, 'type' | 'level' | 'items'> & { tomes?: Hero['tomes'] | undefined } & Partial<Pick<Hero,  'buffs' | 'abilities' | 'streak' | 'flow' | 'holding'>>): HeroStats {
  const base: HeroType = HEROES[type];
  const fromItems = (stat: keyof ItemStats) =>
    items.reduce((sum, held) => {
      const item: Item | null = held && ITEMS[held.id];
      return sum + (item?.stats?.[stat] ?? 0);
    }, 0);
  const learned: AbilityStats[] = abilities.flatMap(({ rank }, slot) => {
    const { passive }: Ability = ABILITIES[base.abilities[slot]!];
    return passive?.[rank - 1] ?? [];
  });
  const underWay = buffs.flatMap(({ ability, rank }) => {
    const { buff }: Ability = ABILITIES[ability];
    return buff?.stats[rank] ?? [];
  });
  /** From abilities, whether always at work or for a while. */
  const fromAbilities = (stat: keyof AbilityStats) =>
    [...learned, ...underWay].reduce((sum, stats) => sum + (stats[stat] ?? 0), 0);
  const added = (stat: keyof ItemStats) => fromItems(stat) + fromAbilities(stat);
  const attribute = (id: AttributeId) =>
    base.attributes[id] + base.attributesPerLevel[id] * (level - 1) + added(id) + (tomes?.[id] ?? 0);
  const attributes = {
    strength: attribute('strength'),
    agility: attribute('agility'),
    intellect: attribute('intellect'),
  };
  const { strength, agility, intellect } = PER_POINT;
  const primary = PER_PRIMARY_POINT[base.primary];
  const attackSpeed =
    1 +
    agility.attackSpeed * attributes.agility +
    added('attackSpeed') +
    fromAbilities('frenzy') * Math.min(MOST_FRENZY, streak?.blows ?? 0);
  const abilityPower =
    primary.abilityPower * attributes[base.primary] +
    added('abilityPower') +
    fromAbilities('flow') * Math.min(FLOW.most, flow?.casts ?? 0);
  const traits = Object.fromEntries(TRAITS.map((id) => [id, fromAbilities(id)])) as Record<(typeof TRAITS)[number], number>;
  // Items that cleave or heal from abilities do not add up: the best one works, on top of what the hero can do by itself.
  const { form } = formOf(buffs) ?? {};
  const arrowSpeed = form?.arrowSpeed ?? base.arrowSpeed;
  const bestItem = (stat: keyof ItemStats) => Math.max(0, ...items.map((held) => (held && (ITEMS[held.id] as Item).stats?.[stat]) || 0));
  if (!base.arrowSpeed) traits.cleave += bestItem('cleave');
  const reach = 1 + fromAbilities('reach');
  const held: Ability | null = holding ? ABILITIES[base.abilities[holding.slot]!] : null;
  // Whole numbers, as attributes can have halves.
  const health = Math.round(base.health + strength.health * attributes.strength + added('health'));
  return {
    ...base,
    ...traits,
    spellLeech: bestItem('spellLeech'),
    spellDamage: added('spellDamage'),
    attributes,
    ...(arrowSpeed && { arrowSpeed }),
    burnRadius: BURN.radius * (form?.burnReach ?? 1),
    attackRange: (form?.attackRange ?? base.attackRange) * reach,
    noticeRange: (form?.noticeRange ?? base.noticeRange) * reach,
    health,
    // Nothing adds to fury.
    mana: base.fury?.most ?? Math.round(base.mana + intellect.mana * attributes.intellect + added('mana')),
    damage: Math.round(
      base.damage + primary.damage * attributes[base.primary] + added('damage'),
    ),
    speed: (base.speed + added('speed')) * (held?.hold?.speed ?? 1),
    secondsPerAttack: paced(base.secondsPerAttack / attackSpeed),
    manaPerSecond: base.fury
      ? 0
      : base.manaPerSecond +
        intellect.manaPerSecond * attributes.intellect +
        primary.manaPerSecond * attributes[base.primary] +
        added('manaPerSecond'),
    // An ability's healing grows with its hero, but an item's does not.
    healthPerSecond: fromItems('healthPerSecond') + fromAbilities('healthPerSecond') * (1 + abilityPower) + fromAbilities('healthShare') * health,
    lifeSteal: added('lifeSteal'),
    cooldownReduction: cooldownReduced([
      ...items.map((held) => (held && (ITEMS[held.id] as Item).stats?.cooldownReduction) ?? 0),
      ...[...learned, ...underWay].map((stats) => stats.cooldownReduction ?? 0),
    ]),
    critChance: Math.min(1, added('critChance')),
    abilityPower,
    armour: (base.arrowSpeed ? 0 : CLOSE_ARMOUR) + added('armour'),
    thorns: added('thorns'),
    thornsShare: added('thornsShare'),
    toughness: Math.min(MOST_TOUGHNESS, fromAbilities('toughness')),
  };
}

/** A monster's numbers in the wave it came with, and as slowed or as set on charging as it is now. */
export function monsterStats(
  monster: Pick<Monster, 'type' | 'strength'> & Partial<Pick<Monster, 'hardiness' | 'slowedFor' | 'slowedTo' | 'hamperedFor' | 'hamperedTo' | 'hamperedPace' | 'rootedFor' | 'chargingFor'>>,
): MonsterType {
  const base: MonsterType = MONSTERS[monster.type];
  const charging = base.charge && !!monster.chargingFor;
  const pace = base.speed * (charging ? base.charge!.speed : 1);
  return {
    ...base,
    health: Math.round(base.health * monster.strength * (monster.hardiness ?? 1)),
    damage: Math.round(
      base.damage * monster.strength * (charging ? base.charge!.damage : 1) * (monster.hamperedFor ? (monster.hamperedTo ?? 1) : 1),
    ),
    secondsPerAttack: base.secondsPerAttack / (monster.hamperedFor ? (monster.hamperedPace ?? 1) : 1),
    speed: monster.rootedFor ? 0 : monster.slowedFor ? pace * (monster.slowedTo ?? 1) : pace,
  };
}

/** A guard's numbers, from its hero and the strength of the monsters when it was called. */
export function guardStats({ kind, heroLevel, strength, gift }: Pick<Guard, 'kind' | 'heroLevel' | 'strength'> & Partial<Pick<Guard, 'gift'>>): Summon {
  const base: Summon = SUMMONS[kind];
  const { grows } = base;
  const grown =
    grows === 'withMonsters'
      ? { health: base.health * strength, damage: base.damage * strength }
      : {
          health: base.health + grows.healthPerHeroLevel * (heroLevel - 1),
          damage: base.damage + grows.damagePerHeroLevel * (heroLevel - 1),
        };
  return {
    ...base,
    health: Math.round(grown.health) + (gift?.health ?? 0),
    damage: Math.round(grown.damage) + (gift?.damage ?? 0),
    secondsPerAttack: base.secondsPerAttack / (gift?.pace ?? 1),
  };
}
