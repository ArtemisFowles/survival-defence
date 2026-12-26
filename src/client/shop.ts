import { ATTRIBUTE_IDS } from '../data/attributes';
import { ITEMS, type Item, type ItemId, type ItemStats, type OnHit } from '../data/items';
import { STOCKS, type Stock, type Wares } from '../data/level';
import { activeOnHit, fullPrice, itemOf, partsOf, priceFor, returnable, sellPrice, shopNear, stockOf, whyNotBuy } from '../rules/items';
import { TICKS_PER_SECOND, type Command, type Hero, type World } from '../rules/world';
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
  spellDamage: (n) => `+${n} damage to every strike of your abilities`,
  abilityLeech: (n) => `${Math.round(n * 100)}% of ability damage heals you`,
  spellLeech: (n) => `${Math.round(n * 100)}% of ability damage heals you, less for each further monster hit at once (only the best such item counts)`,
  critChance: (n) => `${percent(n)} chance of a critical hit, for double damage`,
  cleave: (n) => `attacks up close also do ${Math.round(n * 100)}% to monsters beside the target (only one such item works at a time)`,
  abilityPower: (n) => `${percent(n)} ability damage`,
  armour: (n) => `+${n} armour`,
  thorns: (n) => `deals ${n} damage back to whoever attacks you`,
  thornsShare: (n) => `and ${Math.round(n * 100)}% of the blow as it was before armour`,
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
  basic: { tab: 'Shop', where: 'The row of stalls above the goal' },
  middle: { tab: 'Middle shop', where: 'Right of the long corridor. Makes your combined items about three times as strong' },
  grand: { tab: 'Grand shop', where: 'Left of the long corridor. Combined items are made from those of the middle shop' },
};
const ALL = Object.keys(ITEMS) as ItemId[];

type Send = (command: Command) => void;
type State = 'ready' | 'away' | 'full' | 'poor';

interface Tile {
  id: ItemId;
  button: HTMLButtonElement;
  price: HTMLElement;
  parts: { id: ItemId; icon: HTMLElement }[];
}

/** Which of a hero's items would go into another. */
function owned(hero: Hero, id: ItemId): boolean[] {
  const left = hero.items.map((held) => held?.id ?? null);
  return partsOf(id).map((part) => {
    const slot = left.indexOf(part);
    if (slot >= 0) left[slot] = null;
    return slot >= 0;
  });
}

const KEPT = 'survival-defence.shop';
/** Browsers may refuse to keep anything, which only means that it starts in its usual place next time. */
function remember(spot: { x: number; y: number } | null): void {
  try {
    if (spot) localStorage.setItem(KEPT, JSON.stringify(spot));
    else localStorage.removeItem(KEPT);
  } catch {
    // As above.
  }
}
function remembered(): { x: number; y: number } | null {
  try {
    const { x, y } = JSON.parse(localStorage.getItem(KEPT) ?? '{}') as { x?: unknown; y?: unknown };
    return Number.isFinite(x) && Number.isFinite(y) ? { x: x as number, y: y as number } : null;
  } catch {
    return null;
  }
}

/** Everything there is to buy, a page for each shop: only pictures and prices, with the rest on a card for the one pointed at. */
export class ShopPanel {
  private readonly pages = new Map<Stock, { tab: HTMLElement; page: HTMLElement }>();
  private readonly tiles: Tile[] = [];
  private readonly card: HTMLElement;
  private shown: Tile | null = null;
  /** Where the player put it, on the page, or null for its usual place. */
  private spot = remembered();
  /** What the card says, to write it again only when that changes. */
  private written = '';

  constructor(
    private readonly root: HTMLElement,
    private readonly gold: HTMLElement,
    tabs: HTMLElement,
    list: HTMLElement,
    private readonly heroId: number,
    private readonly send: Send,
  ) {
    // Outside the game's own box, to lie over the bars below it too.
    this.card = make('div', '', document.body);
    this.card.id = 'ware';
    this.card.hidden = true;
    for (const stock of STOCKS) {
      const tab = make('button', '', tabs, SHOPS[stock].tab);
      tab.addEventListener('click', () => {
        tab.blur();
        this.show(stock);
      });
      const page = make('div', 'page', list);
      page.dataset.stock = stock;
      this.pages.set(stock, { tab, page });
      this.fill(page, ALL.filter((id) => stockOf(id) === stock));
      make('p', 'where', page, SHOPS[stock].where);
    }
    // Touching anywhere else puts the card away.
    list.addEventListener('click', (e) => {
      if (!(e.target as Element).closest('.good')) this.look(null);
    });
    this.show('basic');
    this.makeMovable(root.querySelector<HTMLElement>('.head')!);
  }

  /** Can be drawn along by its top edge, and stays where it was put. A double click there sends it back. */
  private makeMovable(head: HTMLElement): void {
    const { root } = this;
    const onButton = (e: Event) => (e.target as Element).closest('button') !== null;
    head.title = 'Drag to move the shop. Double-click to put it back';
    let held: { x: number; y: number } | null = null;
    head.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || onButton(e) || document.body.classList.contains('touch')) return;
      e.preventDefault();
      const box = root.getBoundingClientRect();
      held = { x: e.clientX - box.left, y: e.clientY - box.top };
      head.setPointerCapture(e.pointerId);
      this.look(null);
    });
    head.addEventListener('pointermove', (e) => {
      if (!held) return;
      this.spot = { x: e.clientX - held.x, y: e.clientY - held.y };
      this.settle();
    });
    const drop = () => {
      if (held && this.spot) remember(this.spot);
      held = null;
    };
    head.addEventListener('pointerup', drop);
    head.addEventListener('pointercancel', drop);
    head.addEventListener('dblclick', (e) => {
      if (onButton(e)) return;
      this.spot = null;
      remember(null);
      this.settle();
    });
    window.addEventListener('resize', () => this.settle());
  }

  /** Puts it where the player wants it, but never off the screen, or in its usual place. */
  private settle(): void {
    const { root, spot } = this;
    root.classList.toggle('moved', spot !== null);
    if (!spot || document.body.classList.contains('touch')) {
      root.style.left = root.style.top = root.style.right = '';
      return;
    }
    const around = root.parentElement!.getBoundingClientRect();
    const within = (at: number, size: number, room: number) => Math.max(4, Math.min(at, room - size - 4));
    root.style.right = 'auto';
    root.style.left = `${within(spot.x - around.left, root.offsetWidth, around.width)}px`;
    root.style.top = `${within(spot.y - around.top, root.offsetHeight, innerHeight - around.top)}px`;
  }

  private show(stock: Stock): void {
    this.look(null);
    for (const [name, { tab, page }] of this.pages) {
      page.hidden = name !== stock;
      tab.setAttribute('aria-pressed', String(name === stock));
    }
    // Pages differ in height.
    if (this.open) this.settle();
  }

  private fill(page: HTMLElement, all: ItemId[]): void {
    const groups: [string, Wares, ItemId[]][] = [
      ['Potions', 'potions', all.filter((id) => itemOf(id).potion)],
      ['Tomes: for good, and take no slot', 'tomes', all.filter((id) => itemOf(id).tome)],
      ['Basic items', 'basic', all.filter((id) => !itemOf(id).potion && !itemOf(id).tome && partsOf(id).length === 0)],
      ['Combined items, and what they are made from', 'combined', all.filter((id) => partsOf(id).length > 0)],
    ];
    for (const [title, wares, ids] of groups) {
      if (ids.length === 0) continue;
      const group = make('section', '', page);
      group.dataset.wares = wares;
      make('h3', '', group, title);
      const grid = make('div', 'goods', group);
      for (const id of ids) this.tiles.push(this.tile(id, grid));
    }
  }

  private tile(id: ItemId, grid: HTMLElement): Tile {
    const button = make('button', 'good', grid);
    button.setAttribute('aria-label', itemOf(id).name);
    make('span', 'icon', button).append(itemIcon(id));
    const price = make('span', 'price', button);
    const line = partsOf(id).length > 0 ? make('span', 'parts', button) : null;
    const parts = partsOf(id).map((part) => {
      const icon = make('span', '', line!);
      icon.append(itemIcon(part));
      return { id: part, icon };
    });
    const tile: Tile = { id, button, price, parts };
    button.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && this.look(tile));
    button.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && this.look(null));
    button.addEventListener('click', () => {
      button.blur();
      // A finger cannot point, so it is shown first and bought with the button on its card.
      if (document.body.classList.contains('touch')) this.look(tile);
      else this.buy(id);
    });
    return tile;
  }

  private buy(id: ItemId): void {
    this.send({ type: 'buy', heroId: this.heroId, item: id });
  }

  /** Shows the card of one item, and marks what it is made from and what it goes into. */
  private look(tile: Tile | null): void {
    this.shown = tile;
    this.written = '';
    this.card.hidden = !tile;
    for (const { id, button } of this.tiles) {
      button.classList.toggle('looked', id === tile?.id);
      button.classList.toggle('kin', !!tile && (partsOf(tile.id).includes(id) || partsOf(id).includes(tile.id)));
    }
  }

  private write(world: World, hero: Hero, { id, button }: Tile): void {
    const cost = priceFor(hero, id);
    const { state, says } = this.stateOf(world, hero, id);
    const have = owned(hero, id);
    const written = [id, cost, says, have].join();
    if (written === this.written) return;
    this.written = written;
    const { card } = this;
    card.replaceChildren();
    card.dataset.state = state;
    make('b', 'name', card, itemOf(id).name);
    make('p', '', card, describeItem(id));
    const effect = describeOnHit(itemOf(id).onHit);
    if (effect) make('p', 'effect', card, `${effect}. Only one item's on-hit effect works at a time.`);
    const parts = partsOf(id);
    if (parts.length > 0) {
      const line = make('p', 'made', card, 'Made from ');
      parts.forEach((part, i) => {
        if (i > 0) line.append(' + ');
        make('span', have[i] ? 'have' : '', line, `${itemOf(part).name}${have[i] ? ' (have it)' : ` ${fullPrice(part)}`}`);
      });
      line.append(` + ${itemOf(id).gold} gold`);
    }
    const into = ALL.filter((other) => partsOf(other).includes(id)).map((other) => itemOf(other).name + (stockOf(other) === stockOf(id) ? '' : ` (${SHOPS[stockOf(other)].tab.toLowerCase()})`));
    if (into.length > 0) make('p', 'dim', card, `Goes into: ${into.join(', ')}`);
    make('p', 'says', card, says);
    const buy = make('button', 'buy', card, `Buy for ${cost}`);
    buy.disabled = state !== 'ready';
    buy.addEventListener('click', () => this.buy(id));
    this.place(button);
  }

  /** Under the shop if that is clear of the bars, or else over the half of it the item is not in. Never beside it, as that is where the fight is. */
  private place(button: HTMLElement): void {
    const { card } = this;
    card.style.cssText = '';
    if (document.body.classList.contains('touch')) return; // The style sheet has a place for it.
    const [shop, item] = [this.root, button].map((el) => el.getBoundingClientRect()) as [DOMRect, DOMRect];
    const width = shop.width - 20;
    card.style.width = `${width}px`;
    const { height } = card.getBoundingClientRect();
    const under = shop.bottom + 8 + height < innerHeight - 180;
    const upper = item.top + item.height / 2 < shop.top + shop.height / 2;
    const top = under ? shop.bottom + 8 : upper ? Math.max(item.bottom + 8, shop.bottom - height - 8) : Math.min(item.top - height - 8, shop.top + 8);
    Object.assign(card.style, { left: `${shop.left + 10}px`, top: `${Math.max(8, top)}px` });
  }

  /** Whether an item can be bought, telling apart what is wrong: gold first, as that is what takes time. */
  private stateOf(world: World, hero: Hero, id: ItemId): { state: State; says: string } {
    const reason = whyNotBuy(world, hero, id);
    if (!reason) return { state: 'ready', says: 'You can buy this now' };
    const short = Math.ceil(priceFor(hero, id) - hero.gold);
    if (short > 0) return { state: 'poor', says: `${short} more gold needed` };
    if (shopNear(world, hero)?.stock !== stockOf(id)) return { state: 'away', says: `You can afford this. ${reason}` };
    return { state: 'full', says: `${reason}: sell something first` };
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  /** Opens at the shop the hero is standing by, if it is by one, and points out some of its goods if a stall was chosen. */
  toggle(open = !this.open, near: Stock | null = null, wares?: Wares): void {
    this.root.hidden = !open;
    if (open) this.settle();
    this.look(null);
    if (!open || !near) return;
    this.show(near);
    for (const group of this.root.querySelectorAll<HTMLElement>('section')) group.classList.toggle('called', group.dataset.wares === wares);
  }

  update(world: World, hero: Hero): void {
    if (!this.open) return;
    setText(this.gold, String(Math.floor(hero.gold)));
    for (const { id, button, price, parts } of this.tiles) {
      setText(price, String(priceFor(hero, id)));
      const { state } = this.stateOf(world, hero, id);
      if (button.dataset.state !== state) button.dataset.state = state;
      const have = owned(hero, id);
      parts.forEach(({ icon }, i) => icon.classList.toggle('have', have[i]!));
    }
    if (this.shown) this.write(world, hero, this.shown);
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
            make('p', 'dim', ui.tip, `Only one on-hit effect works at a time. Press ${slot + 1}, or tap it, to choose this one.`);
          }
        }
        ui.box.classList.toggle('empty', id === null);
      }
      ui.box.classList.toggle('working', choice && id !== null && id === working);
      setText(ui.count, held && held.count > 1 ? String(held.count) : '');
      ui.sell.hidden = !id || !trading;
      const purchase = held && returnable(world, held);
      ui.sell.classList.toggle('return', !!purchase);
      if (purchase) setText(ui.sell, `Return ${purchase.paid} (${Math.ceil((purchase.until - world.tick) / TICKS_PER_SECOND)})`);
      else if (id) setText(ui.sell, `Sell ${sellPrice(id)}`);
    });
  }
}
