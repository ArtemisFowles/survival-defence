import { TICKS_PER_SECOND, type World } from '../rules/world';
import { Glimpse } from './glimpse';
import { HERO_COLOURS } from './herocolours';
import { make, setText } from './panel';

/** What a hero does a second is taken over the last so many. */
const OVER = 10;

/** 950, 12.3k, 1.25M. */
export function short(n: number): string {
  if (n < 1000) return String(Math.round(n));
  return n < 999_950 ? `${(n / 1000).toFixed(n < 99_950 ? 1 : 0)}k` : `${(n / 1_000_000).toFixed(2)}M`;
}

/** Damage done by every hero so far, those it called to fight included, the most first. */
export class DamageMeter {
  private readonly list: HTMLElement;
  private rows = new Map<number, { row: HTMLElement; fill: HTMLElement; name: HTMLElement; total: HTMLElement; rate: HTMLElement }>();
  /** What each had done, a second apart, the latest last. */
  private past: { tick: number; dealt: Map<number, number> }[] = [];

  constructor(root: HTMLElement) {
    const glimpse = new Glimpse(root);
    const head = make('button', 'head', root);
    make('span', '', head, 'Damage');
    make('small', '', head, 'a second');
    head.title = 'Folds up or opens. Counts what a hero and those it calls to fight take off monsters';
    head.addEventListener('click', () => {
      head.blur();
      if (!document.body.classList.contains('touch')) root.classList.toggle('folded');
      else if (glimpse.open) glimpse.close();
      else glimpse.show();
    });
    this.list = make('div', '', root);
  }

  reset(): void {
    this.rows.clear();
    this.past = [];
    this.list.replaceChildren();
  }

  update(world: World, me: number, names: ReadonlyMap<number, string>): void {
    const last = this.past.at(-1);
    if (!last || world.tick >= last.tick + TICKS_PER_SECOND) {
      this.past.push({ tick: world.tick, dealt: new Map(world.heroes.map((h) => [h.id, h.dealt])) });
      if (this.past.length > OVER + 1) this.past.shift();
    }
    const from = this.past[0]!;
    const seconds = Math.max(1, (world.tick - from.tick) / TICKS_PER_SECOND);
    const most = Math.max(1, ...world.heroes.map((h) => h.dealt));
    for (const [id, { row }] of this.rows) {
      if (world.heroes.some((h) => h.id === id)) continue;
      row.remove();
      this.rows.delete(id);
    }
    const order = [...world.heroes].sort((a, b) => b.dealt - a.dealt || a.id - b.id);
    order.forEach((hero, place) => {
      let ui = this.rows.get(hero.id);
      if (!ui) {
        const row = make('div', 'row', this.list);
        ui = { row, fill: make('i', '', row), name: make('b', '', row), total: make('span', '', row), rate: make('small', '', row) };
        ui.fill.style.background = HERO_COLOURS[hero.type];
        this.rows.set(hero.id, ui);
      }
      setText(ui.name, hero.id === me ? 'You' : (names.get(hero.id) ?? ''));
      setText(ui.total, short(hero.dealt));
      setText(ui.rate, short((hero.dealt - (from.dealt.get(hero.id) ?? 0)) / seconds));
      ui.fill.style.transform = `scaleX(${hero.dealt / most})`;
      ui.row.style.order = String(place);
    });
  }
}
