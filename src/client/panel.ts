import { ABILITIES, type Ability } from '../data/abilities';
import { ATTRIBUTE_IDS, ATTRIBUTES, PER_POINT, type AttributeId } from '../data/attributes';
import { HEROES, type HeroTypeId } from '../data/units';
import { abilityIn, whyNotCast, whyNotLearn } from '../rules/abilities';
import { heroStats } from '../rules/stats';
import { TICKS_PER_SECOND, type Hero } from '../rules/world';
import { ABILITY_KEYS } from './input';

/** Sets text only when it has changed, so an unchanged page is left alone. */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: Element,
  text = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  parent.append(el);
  return el;
}

/** What an ability does at each rank, in words. */
function facts(ability: Ability): string[] {
  const list = (values: number[]) => values.join(' / ');
  const lines: string[] = [];
  if (ability.damage) {
    const often = ability.pulses ? `, ${ability.pulses.count} times` : '';
    lines.push(`Damage ${list(ability.damage)}${often}`);
  }
  if (ability.stunSeconds) lines.push(`Stun ${list(ability.stunSeconds)} seconds`);
  if (ability.slow) {
    const less = Math.round((1 - ability.slow.toSpeed) * 100);
    lines.push(`Slows by ${less}% for ${list(ability.slow.seconds)} seconds`);
  }
  if (ability.shield) {
    lines.push(`Takes ${list(ability.shield.amount)} damage, lasts ${ability.shield.seconds} seconds`);
  }
  if (ability.heal) lines.push(`Heals ${list(ability.heal)}`);
  lines.push(`Mana ${ability.mana}, every ${ability.cooldownSeconds} seconds`);
  return lines;
}

/** The four ability buttons. */
export class AbilityBar {
  private slots: {
    box: HTMLElement;
    cast: HTMLButtonElement;
    ranks: HTMLElement;
    wait: HTMLElement;
    count: HTMLElement;
    learn: HTMLButtonElement;
    need: HTMLElement;
  }[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly onCast: (slot: number) => void,
    private readonly onLearn: (slot: number) => void,
  ) {}

  build(type: HeroTypeId): void {
    this.root.replaceChildren();
    this.slots = HEROES[type].abilities.map((id, slot) => {
      const ability: Ability = ABILITIES[id];
      const key = ABILITY_KEYS[slot]!;
      const box = make('div', 'ability', this.root);
      const cast = make('button', 'cast', box);
      make('kbd', '', cast, key);
      make('span', 'name', cast, ability.name);
      make('span', 'cost', cast, String(ability.mana));
      const ranks = make('span', 'ranks', cast);
      const wait = make('i', 'wait', cast);
      const count = make('b', 'count', cast);
      const learn = make('button', 'learn', box, '+');
      learn.setAttribute('aria-label', `Improve ${ability.name}`);
      const tip = make('div', 'tip', box);
      make('b', '', tip, ability.name);
      make('p', '', tip, ability.text);
      for (const line of facts(ability)) make('div', '', tip, line);
      const need = make('em', '', tip);
      cast.addEventListener('click', () => {
        cast.blur();
        this.onCast(slot);
      });
      learn.addEventListener('click', () => {
        learn.blur();
        this.onLearn(slot);
      });
      return { box, cast, ranks, wait, count, learn, need };
    });
  }

  update(hero: Hero, aiming: number | null): void {
    this.slots.forEach((ui, slot) => {
      const state = hero.abilities[slot]!;
      const { ability } = abilityIn(hero, slot)!;
      const total = ability.levelNeeded.length;
      setText(ui.ranks, '●'.repeat(state.rank) + '○'.repeat(total - state.rank));
      const seconds = state.cooldown / TICKS_PER_SECOND;
      setText(ui.count, seconds > 0 ? String(Math.ceil(seconds)) : '');
      ui.wait.style.transform = `scaleY(${seconds / ability.cooldownSeconds})`;
      ui.box.classList.toggle('off', state.rank === 0);
      ui.box.classList.toggle('poor', state.rank > 0 && hero.mana < ability.mana);
      ui.box.classList.toggle('ready', whyNotCast(hero, slot) === null && hero.respawnIn === 0);
      ui.box.classList.toggle('aiming', aiming === slot);
      const reason = whyNotLearn(hero, slot);
      ui.learn.hidden = reason !== null;
      setText(ui.need, reason ?? `Shift+${ABILITY_KEYS[slot]} to improve`);
    });
  }
}

/** The three attributes, with the primary one picked out, and what the hero hits for. */
export class AttributePanel {
  private readonly rows: { id: AttributeId; row: HTMLElement; value: HTMLElement; tip: HTMLElement }[];
  private readonly attack: HTMLElement;

  constructor(root: HTMLElement) {
    this.rows = ATTRIBUTE_IDS.map((id) => {
      const row = make('div', `attribute ${id}`, root);
      make('span', '', row, ATTRIBUTES[id].short);
      const value = make('b', '', row);
      const tip = make('div', 'tip', row);
      make('b', '', tip, ATTRIBUTES[id].name);
      return { id, row, value, tip: make('p', '', tip) };
    });
    this.attack = make('div', 'attack', root);
  }

  update(hero: Hero): void {
    const stats = heroStats(hero);
    for (const { id, row, value, tip } of this.rows) {
      const points = stats.attributes[id];
      const isPrimary = stats.primary === id;
      setText(value, String(Math.floor(points)));
      row.classList.toggle('primary', isPrimary);
      const damage = isPrimary ? ` Primary: also ${Math.round(points * PER_POINT.primary.damage)} damage.` : '';
      setText(tip, `${worth(id, points)}.${damage} Grows by ${stats.attributesPerLevel[id]} a level.`);
    }
    setText(this.attack, `${stats.damage} damage, ${(1 / stats.secondsPerAttack).toFixed(2)} a second`);
  }
}

/** What so many points of an attribute add up to. */
function worth(id: AttributeId, points: number): string {
  if (id === 'strength') return `${Math.round(points * PER_POINT.strength.health)} health`;
  if (id === 'agility') return `${Math.round(points * PER_POINT.agility.attackSpeed * 100)}% attack speed`;
  const { mana, manaPerSecond } = PER_POINT.intellect;
  return `${Math.round(points * mana)} mana and ${(points * manaPerSecond).toFixed(1)} mana a second`;
}

/** Fills the choice screen with one card for each hero. */
export function buildHeroCards(
  root: HTMLElement,
  portrait: (canvas: HTMLCanvasElement, type: HeroTypeId) => void,
  onChoose: (type: HeroTypeId) => void,
): void {
  root.replaceChildren();
  for (const type of Object.keys(HEROES) as HeroTypeId[]) {
    const hero = HEROES[type];
    const card = make('button', 'hero', root);
    portrait(make('canvas', '', card), type);
    make('strong', '', card, hero.name);
    make('span', '', card, hero.text);
    const reach = hero.attackRange > 50 ? 'attacks from afar' : 'attacks close up';
    const { health, damage } = heroStats({ type, level: 1, items: [] });
    make('span', 'dim', card, `${health} health, ${damage} damage, ${reach}`);
    const attributes = make('span', 'attributes', card);
    for (const id of ATTRIBUTE_IDS) {
      const chosen = hero.primary === id;
      const box = make('span', `attribute ${id}${chosen ? ' primary' : ''}`, attributes);
      make('span', '', box, ATTRIBUTES[id].name);
      make('b', '', box, String(hero.attributes[id]));
      make('small', '', box, `+${hero.attributesPerLevel[id]} a level`);
    }
    const list = make('span', 'list', card);
    hero.abilities.forEach((id, slot) => {
      const ability = ABILITIES[id];
      const row = make('span', '', list);
      make('kbd', '', row, ABILITY_KEYS[slot]);
      make('b', '', row, ability.name);
      make('span', 'dim', row, ability.text);
    });
    card.addEventListener('click', () => onChoose(type));
  }
}
