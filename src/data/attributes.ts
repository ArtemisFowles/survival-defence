// Every hero has these three. One of them is its primary attribute.

export const ATTRIBUTES = {
  strength: { name: 'Strength', short: 'STR', text: 'Adds health.' },
  agility: { name: 'Agility', short: 'AGI', text: 'Adds attack speed.' },
  intellect: { name: 'Intellect', short: 'INT', text: 'Adds mana, and mana a second.' },
} as const;

export type AttributeId = keyof typeof ATTRIBUTES;
export type Attributes = Record<AttributeId, number>;
export const ATTRIBUTE_IDS = Object.keys(ATTRIBUTES) as AttributeId[];

/** What one point of each is worth. */
export const PER_POINT = {
  strength: { health: 10 },
  agility: { attackSpeed: 0.006 },
  intellect: { mana: 8, manaPerSecond: 0.015 },
};

/**
 * On top of the above, for a hero's primary attribute only: what a point adds to its
 * attacks, its abilities and its mana a second. Intellect is for casting, not hitting.
 */
export const PER_PRIMARY_POINT: Record<AttributeId, { damage: number; abilityPower: number; manaPerSecond: number }> = {
  strength: { damage: 1, abilityPower: 0.01, manaPerSecond: 0 },
  agility: { damage: 1, abilityPower: 0.01, manaPerSecond: 0 },
  intellect: { damage: 0.4, abilityPower: 0.013, manaPerSecond: 0.015 },
};
