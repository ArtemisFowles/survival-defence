import { ATTRIBUTE_IDS } from '../data/attributes';
import { ITEMS, type Item, type ItemId, type ItemStats, type OnHit } from '../data/items';
import type { Stock, Wares } from '../data/level';
import { activeOnHit, fullPrice, itemOf, partsOf, priceFor, sellPrice, shopNear, stockOf, whyNotBuy } from '../rules/items';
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
  critChance: (n) => `${percent(n)} chance of a critical hit, for double damage`,
  cleave: (n) => `attacks up close also do ${Math.round(n * 100)}% to monsters beside the target (only one such item works at a time)`,
  abilityPower: (n) => `${percent(n)} ability damage`,
  armour: (n) => `+${n} armour`,
  thorns: (n) => `deals ${n} damage back to whoever attacks you`,
  cooldownReduction: (n) => `abilities ready ${Math.round(n * 100)}% sooner (less with others like it, 50% at most)`,
};

export function describeItem(id: ItemId): string {
  const { stats = {}, potion, tome }: Item = itemOf(id);
  if (tome) return `${ATTRIBUTE_IDS.flatMap((a) => (tome[a] ? [DESCRIBE[a](tome[a])] : [])).join(', ')} for good`;
  if (potion) return potion.health ? `Restores ${potion.health} health` : `Restores ${potion.mana} mana`;
  return (Object.keys(DESCRIBE) as (keyof ItemStats)[])
    .flatMap((stat) => (stats[stat] === undefined ? [] : [DESCRIBE[stat](stats[stat])]))
    .join(', ');
}

const whole = (n: number) => Math.round(n * 100);

/** What an item adds to a hero's attacks, or nothing. */
export function describeOnHit({ leech, slow, lightning, vulnerable }: OnHit = {}): string {
  const parts: string[] = [];
  if (leech) parts.push(`heals you for ${whole(leech)}% of the damage`);
  if (slow) parts.push(`slows by ${whole(1 - slow.toSpeed)}% for ${slow.seconds} seconds`);
  if (lightning) parts.push(`${whole(lightning.chance)}% chance of lightning, ${lightning.damage} damage to ${lightning.targets} more monsters`);
  if (vulnerable) parts.push(`${whole(vulnerable.chance)}% chance that it takes ${whole(vulnerable.more)}% more damage from everything for ${vulnerable.seconds} seconds`);
  return parts.length ? `On hit: ${parts.join(', ')}` : '';
}

const SHOPS: Record<Stock, { tab: string; where: string }> = {
  basic: { tab: 'Shop', where: 'The row of stalls between the goal and the corridor above. All of it can be bought anywhere near them, on either side.' },
  grand: { tab: 'Grand shop', where: 'At the end of the path that leaves the long corridor to the left. Far stronger, at twelve times the price.' },
};

type Send = (command: Command) => void;

/** The lists of things to buy, one for each shop. */
export class ShopPanel {
  private readonly pages = new Map<Stock, { tab: HTMLElement; page: HTMLElement }>();
  private rows: { id: ItemId; button: HTMLButtonElement; price: HTMLElement; why: HTMLElement; parts: Map<ItemId, HTMLElement> }[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly gold: HTMLElement,
    tabs: HTMLElement,
    list: HTMLElement,
    heroId: number,
    send: Send,
  ) {
    for (const stock of Object.keys(SHOPS) as Stock[]) {
      const tab = make('button', '', tabs, SHOPS[stock].tab);
      tab.addEventListener('click', () => {
        tab.blur();
        this.show(stock);
      });
      const page = make('div', '', list);
      page.dataset.stock = stock;
      make('p', 'where', page, SHOPS[stock].where);
      this.pages.set(stock, { tab, page });
      this.fill(page, (Object.keys(ITEMS) as ItemId[]).filter((id) => stockOf(id) === stock), heroId, send);
    }
    this.show('basic');
  }

  private show(stock: Stock): void {
    for (const [name, { tab, page }] of this.pages) {
      page.hidden = name !== stock;
      tab.setAttribute('aria-pressed', String(name === stock));
    }
  }

  private fill(list: HTMLElement, all: ItemId[], heroId: number, send: Send): void {
    const groups: [string, Wares, ItemId[]][] = [
      ['Potions', 'potions', all.filter((id) => itemOf(id).potion)],
      ['Basic items', 'basic', all.filter((id) => !itemOf(id).potion && !itemOf(id).tome && partsOf(id).length === 0)],
      ['Combined items', 'combined', all.filter((id) => partsOf(id).length > 0)],
      ['Tomes: take no slot, and last for good', 'tomes', all.filter((id) => itemOf(id).tome)],
    ];
    for (const [title, wares, ids] of groups) {
      if (ids.length === 0) continue;
      make('h3', '', list, title).dataset.wares = wares;
      const grid = make('div', 'goods', list);
      for (const id of ids) {
        const button = make('button', 'good', grid);
        make('span', 'icon', button).append(itemIcon(id));
        make('b', '', button, itemOf(id).name);
        const price = make('span', 'price', button);
        make('span', 'dim', button, describeItem(id));
        const effect = describeOnHit(itemOf(id).onHit);
        if (effect) make('span', 'effect', button, effect);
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

  /** Opens at the shop the hero is standing by, if it is by one, and at some of its goods if a stall was chosen. */
  toggle(open = !this.open, near: Stock | null = null, wares?: Wares): void {
    this.root.hidden = !open;
    if (!open || !near) return;
    this.show(near);
    if (wares) this.pages.get(near)!.page.querySelector(`[data-wares=${wares}]`)?.scrollIntoView({ block: 'start' });
  }

  update(world: World, hero: Hero): void {
    if (!this.open) return;
    setText(this.gold, String(Math.floor(hero.gold)));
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
    const trading = shopOpen && shopNear(world, hero) !== null;
    const working = activeOnHit(hero);
    const choice = hero.items.filter((i) => i && itemOf(i.id).onHit).length > 1;
    this.slots.forEach((ui, slot) => {
      const held = hero.items[slot] ?? null;
      const id = held?.id ?? null;
      if (ui.shown !== id) {
        ui.shown = id;
        ui.icon.replaceChildren(...(id ? [itemIcon(id)] : []));
        ui.tip.replaceChildren();
        if (id) {
          make('b', '', ui.tip, itemOf(id).name);
          make('p', '', ui.tip, describeItem(id));
          const effect = describeOnHit(itemOf(id).onHit);
          if (effect) {
            make('p', 'effect', ui.tip, effect);
            make('p', 'dim', ui.tip, `Only one on-hit effect works at a time. Press ${slot + 1} to choose this one.`);
          }
        }
        ui.box.classList.toggle('empty', id === null);
      }
      ui.box.classList.toggle('working', choice && id !== null && id === working);
      setText(ui.count, held && held.count > 1 ? String(held.count) : '');
      ui.sell.hidden = !id || !trading;
      if (id) setText(ui.sell, `Sell ${sellPrice(id)}`);
    });
  }
}
