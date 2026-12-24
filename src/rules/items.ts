import { ATTRIBUTE_IDS } from '../data/attributes';
import { ITEMS, ITEM_SLOTS, POTIONS_PER_SLOT, SELL_FRACTION, SPOILS, type Item, type ItemId } from '../data/items';
import type { Shop, Stock } from '../data/level';
import { HEROES, type HeroType } from '../data/units';
import { distance } from './geometry';
import { nextRandom } from './random';
import { heroStats } from './stats';
import type { GameEvent, Hero, World } from './world';

export function itemOf(id: ItemId): Item {
  return ITEMS[id];
}

export function partsOf(id: ItemId): ItemId[] {
  return (itemOf(id).parts ?? []) as ItemId[];
}

/** The whole price, parts included. */
export function fullPrice(id: ItemId): number {
  return itemOf(id).gold + partsOf(id).reduce((sum, part) => sum + fullPrice(part), 0);
}

/** Slots holding parts that would go into an item. */
function slotsUsedFor(hero: Hero, id: ItemId): number[] {
  const used: number[] = [];
  for (const part of partsOf(id)) {
    const slot = hero.items.findIndex((held, i) => held?.id === part && !used.includes(i));
    if (slot >= 0) used.push(slot);
  }
  return used;
}

/** What the hero would pay, given the parts it already has. */
export function priceFor(hero: Hero, id: ItemId): number {
  const saved = slotsUsedFor(hero, id).reduce((sum, slot) => sum + fullPrice(hero.items[slot]!.id), 0);
  return fullPrice(id) - saved;
}

export const stockOf = (id: ItemId): Stock => itemOf(id).stock ?? 'basic';

/** The shop a hero can trade at from where it stands, if any. */
export function shopNear(world: World, hero: Hero): Shop | null {
  if (hero.respawnIn > 0) return null;
  return world.level.shops.find((shop) => distance(hero, shop) <= shop.range) ?? null;
}

/**
 * The one item whose on-hit effect is working: the one the player last chose,
 * or else the first in the hero's slots.
 */
export function activeOnHit(hero: Hero): ItemId | null {
  const carried = hero.items.flatMap((held) => (held && itemOf(held.id).onHit ? [held.id] : []));
  return carried.find((id) => id === hero.chosenOnHit) ?? carried[0] ?? null;
}

function slotFor(hero: Hero, id: ItemId): number {
  if (itemOf(id).potion) {
    const stack = hero.items.findIndex((held) => held?.id === id && held.count < POTIONS_PER_SLOT);
    if (stack >= 0) return stack;
  }
  const freed = slotsUsedFor(hero, id);
  if (freed.length > 0) return Math.min(...freed);
  return hero.items.indexOf(null);
}

const GO: Record<Stock, string> = { basic: 'Go to the shop', middle: 'Go to the middle shop', grand: 'Go to the grand shop' };

/** Why an item cannot be bought now, or null if it can. */
export function whyNotBuy(world: World, hero: Hero, id: ItemId): string | null {
  if (!Object.hasOwn(ITEMS, id)) return 'No such item';
  if (shopNear(world, hero)?.stock !== stockOf(id)) return GO[stockOf(id)];
  if (hero.gold < priceFor(hero, id)) return 'Not enough gold';
  if (!itemOf(id).tome && slotFor(hero, id) < 0) return 'No free slot';
  return null;
}

export function buy(world: World, hero: Hero, id: ItemId): void {
  if (whyNotBuy(world, hero, id)) return;
  const { tome } = itemOf(id);
  if (tome) {
    hero.gold -= priceFor(hero, id);
    changeItems(hero, () => {
      for (const attribute of ATTRIBUTE_IDS) hero.tomes[attribute] += tome[attribute] ?? 0;
    });
    return;
  }
  const slot = slotFor(hero, id);
  const used = slotsUsedFor(hero, id);
  hero.gold -= priceFor(hero, id);
  changeItems(hero, () => {
    for (const i of used) hero.items[i] = null;
    const held = hero.items[slot];
    hero.items[slot] = { id, count: held ? held.count + 1 : 1 };
  });
}

/** Leaves every hero with a free slot a basic item that suits it, picked at random. */
export function leaveSpoils(world: World, events: GameEvent[]): void {
  for (const hero of world.heroes) {
    const slot = hero.items.indexOf(null);
    if (slot < 0) continue;
    const { primary, arrowSpeed }: HeroType = HEROES[hero.type];
    const choice: readonly ItemId[] = [...SPOILS[primary], ...(arrowSpeed ? [] : SPOILS.close)];
    const id = choice[Math.floor(nextRandom(world) * choice.length)]!;
    changeItems(hero, () => (hero.items[slot] = { id, count: 1 }));
    events.push({ type: 'spoils', heroId: hero.id, item: id });
  }
}

/** Sells one from a slot. */
export function sell(world: World, hero: Hero, slot: number): void {
  const held = hero.items[slot];
  if (!held || !shopNear(world, hero)) return;
  hero.gold += sellPrice(held.id);
  changeItems(hero, () => takeOne(hero, slot));
}

export function sellPrice(id: ItemId): number {
  return Math.floor(fullPrice(id) * SELL_FRACTION);
}

/** Drinks a potion, or puts an item's on-hit effect to work in place of any other. */
export function useItem(hero: Hero, slot: number): void {
  const held = hero.items[slot];
  if (held && itemOf(held.id).onHit) hero.chosenOnHit = held.id;
  const potion = held && itemOf(held.id).potion;
  if (!potion) return;
  const { health, mana, fury } = heroStats(hero);
  const extraMana = fury ? 0 : (potion.mana ?? 0);
  const wasted = (!potion.health || hero.health >= health) && (!extraMana || hero.mana >= mana);
  if (wasted) return;
  hero.health = Math.min(health, hero.health + (potion.health ?? 0));
  hero.mana = Math.min(mana, hero.mana + extraMana);
  takeOne(hero, slot);
}

function takeOne(hero: Hero, slot: number): void {
  const held = hero.items[slot];
  if (held) hero.items[slot] = held.count > 1 ? { ...held, count: held.count - 1 } : null;
}

/** Extra health and mana from an item or tome arrive filled, and leave without killing. */
function changeItems(hero: Hero, change: () => void): void {
  const before = heroStats(hero);
  change();
  const after = heroStats(hero);
  const adjust = (now: number, was: number, is: number) =>
    Math.min(is, now + Math.max(0, is - was));
  hero.health = adjust(hero.health, before.health, after.health);
  hero.mana = adjust(hero.mana, before.mana, after.mana);
}

export function noItems(): null[] {
  return Array<null>(ITEM_SLOTS).fill(null);
}
