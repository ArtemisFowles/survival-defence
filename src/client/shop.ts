import { ITEMS, type Item, type ItemId, type ItemStats } from '../data/items';
import { atShop, fullPrice, itemOf, partsOf, priceFor, sellPrice, whyNotBuy } from '../rules/items';
import type { Command, Hero, World } from '../rules/world';
import { itemIcon } from './icons';
import { make, setText } from './panel';

const percent = (n: number) => `+${Math.round(n * 100)}%`;
const DESCRIBE: { [K in keyof Required<ItemStats>]: (n: number) => string } = {
  strength: (n) => `+${n} strength`,
  agility: (n) => `+${n} agility`,
  intellect: (n) => `+${n} intellect`,
  health: (n) => `+${n} health`,
  mana: (n) => `+${n} mana`,
  damage: (n) => `+${n} damage`,
  speed: (n) => `+${n} speed`,
  attackSpeed: (n) => `${percent(n)} attack speed`,
  healthPerSecond: (n) => `+${n} health a second`,
  manaPerSecond: (n) => `+${n} mana a second`,
  lifeSteal: (n) => `${Math.round(n * 100)}% of attack damage heals you`,
  abilityPower: (n) => `${percent(n)} ability damage`,
};

export function describeItem(id: ItemId): string {
  const { stats = {}, potion }: Item = itemOf(id);
  if (potion) return potion.health ? `Restores ${potion.health} health` : `Restores ${potion.mana} mana`;
  return (Object.keys(DESCRIBE) as (keyof ItemStats)[])
    .flatMap((stat) => (stats[stat] === undefined ? [] : [DESCRIBE[stat](stats[stat])]))
    .join(', ');
}

type Send = (command: Command) => void;

/** The list of things to buy. */
export class ShopPanel {
  private rows: { id: ItemId; button: HTMLButtonElement; price: HTMLElement; why: HTMLElement; parts: Map<ItemId, HTMLElement> }[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly gold: HTMLElement,
    list: HTMLElement,
    heroId: number,
    send: Send,
  ) {
    const all = Object.keys(ITEMS) as ItemId[];
    const groups: [string, ItemId[]][] = [
      ['Potions', all.filter((id) => itemOf(id).potion)],
      ['Basic items', all.filter((id) => !itemOf(id).potion && partsOf(id).length === 0)],
      ['Combined items', all.filter((id) => partsOf(id).length > 0)],
    ];
    for (const [title, ids] of groups) {
      make('h3', '', list, title);
      const grid = make('div', 'goods', list);
      for (const id of ids) {
        const button = make('button', 'good', grid);
        make('span', 'icon', button).innerHTML = itemIcon(id);
        make('b', '', button, itemOf(id).name);
        const price = make('span', 'price', button);
        make('span', 'dim', button, describeItem(id));
        const parts = new Map<ItemId, HTMLElement>();
        if (partsOf(id).length > 0) {
          const line = make('span', 'parts', button);
          for (const part of partsOf(id)) parts.set(part, make('span', '', line, itemOf(part).name));
        }
        const why = make('em', '', button);
        button.addEventListener('click', () => {
          button.blur();
          send({ type: 'buy', heroId, item: id });
        });
        this.rows.push({ id, button, price, why, parts });
      }
    }
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  toggle(open = !this.open): void {
    this.root.hidden = !open;
  }

  update(world: World, hero: Hero): void {
    if (!this.open) return;
    setText(this.gold, String(hero.gold));
    for (const { id, button, price, why, parts } of this.rows) {
      const cost = priceFor(hero, id);
      setText(price, String(cost));
      price.classList.toggle('less', cost < fullPrice(id)); // Some parts already owned.
      const reason = whyNotBuy(world, hero, id);
      button.classList.toggle('refused', reason !== null);
      setText(why, reason ?? '');
      for (const [part, el] of parts) el.classList.toggle('have', hero.items.some((i) => i?.id === part));
    }
  }
}

/** The six slots a hero carries. */
export class ItemBar {
  private readonly slots: { box: HTMLElement; button: HTMLButtonElement; icon: HTMLElement; count: HTMLElement; sell: HTMLButtonElement; tip: HTMLElement; shown: ItemId | null }[] = [];

  constructor(root: HTMLElement, slots: number, heroId: number, send: Send) {
    for (let slot = 0; slot < slots; slot++) {
      const box = make('div', 'slot', root);
      const button = make('button', '', box);
      button.setAttribute('aria-label', `Item ${slot + 1}`);
      const icon = make('span', 'icon', button);
      make('kbd', '', button, String(slot + 1));
      const count = make('b', '', button);
      const sell = make('button', 'sell', box);
      const tip = make('div', 'tip', box);
      button.addEventListener('click', () => {
        button.blur();
        send({ type: 'useItem', heroId, slot });
      });
      sell.addEventListener('click', () => {
        sell.blur();
        send({ type: 'sell', heroId, slot });
      });
      this.slots.push({ box, button, icon, count, sell, tip, shown: null });
    }
  }

  update(world: World, hero: Hero, shopOpen: boolean): void {
    const trading = shopOpen && atShop(world, hero);
    this.slots.forEach((ui, slot) => {
      const held = hero.items[slot] ?? null;
      const id = held?.id ?? null;
      if (ui.shown !== id) {
        ui.shown = id;
        ui.icon.innerHTML = id ? itemIcon(id) : '';
        ui.tip.replaceChildren();
        if (id) {
          make('b', '', ui.tip, itemOf(id).name);
          make('p', '', ui.tip, describeItem(id));
        }
        ui.box.classList.toggle('empty', id === null);
      }
      setText(ui.count, held && held.count > 1 ? String(held.count) : '');
      ui.sell.hidden = !id || !trading;
      if (id) setText(ui.sell, `Sell ${sellPrice(id)}`);
    });
  }
}
