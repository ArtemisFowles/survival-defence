import { ABILITIES, type Ability } from '../data/abilities';
import { ATTRIBUTE_IDS, ATTRIBUTES, PER_POINT, type AttributeId } from '../data/attributes';
import type { ItemStats } from '../data/items';
import { SUMMONS } from '../data/summons';
import { HEROES, type HeroTypeId } from '../data/units';
import { abilityIn, whyNotCast, whyNotLearn } from '../rules/abilities';
import { heroStats } from '../rules/stats';
import { TICKS_PER_SECOND, type Hero } from '../rules/world';
import { abilityIcon } from './abilityicons';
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

/** What an ability does at each rank, in words, with a hero's ability power counted in. */
function facts(ability: Ability, power: number, sooner = 0): string[] {
  // The same at every rank is said only once.
  const list = (values: number[]) => [...new Set(values)].join(' / ');
  const powered = (values: number[]) => list(values.map((v) => Math.round(v * (1 + power))));
  const lines: string[] = [];
  if (ability.damage) {
    const often = ability.pulses ? `, ${ability.pulses.count} times` : '';
    lines.push(`Damage ${powered(ability.damage)}${often}`);
  }
  if (ability.chain) lines.push(`Hits up to ${list(ability.chain.targets)} monsters`);
  if (ability.stunSeconds) lines.push(`Stun ${list(ability.stunSeconds)} seconds`);
  if (ability.slow) {
    const less = Math.round((1 - ability.slow.toSpeed) * 100);
    lines.push(`Slows by ${less}% for ${list(ability.slow.seconds)} seconds`);
  }
  if (ability.shield) {
    lines.push(`Takes ${powered(ability.shield.amount)} damage, lasts ${ability.shield.seconds} seconds`);
  }
  if (ability.heal) lines.push(`Heals ${powered(ability.heal)}`);
  if (ability.hide) {
    lines.push(`Hidden for ${list(ability.hide.seconds)} seconds`, `Next attack does ${powered(ability.hide.ambush)} more damage`);
  }
  if (ability.buff) {
    const { stats, seconds } = ability.buff;
    const each = (stat: keyof ItemStats) => stats.map((s) => s[stat] ?? 0);
    const percent = (stat: keyof ItemStats) => list(each(stat).map((v) => Math.round(v * 100)));
    const { attackSpeed, lifeSteal, speed, healthPerSecond } = stats[0]!;
    if (attackSpeed) lines.push(`Attacks ${percent('attackSpeed')}% faster`);
    if (lifeSteal) lines.push(`Heals for ${percent('lifeSteal')}% of attack damage`);
    if (speed) lines.push(`Moves ${list(each('speed'))} faster`);
    if (healthPerSecond) lines.push(`Heals ${powered(each('healthPerSecond'))} a second`);
    if (!ability.hide) lines.push(`Lasts ${list(seconds)} seconds`);
  }
  if (ability.summon) {
    const { count, kind } = ability.summon;
    lines.push(`Calls ${list(count)}, for ${SUMMONS[kind].lastsSeconds} seconds`);
  }
  lines.push(`Mana ${ability.mana}, every ${+(ability.cooldownSeconds * (1 - sooner)).toFixed(1)} seconds`);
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
    facts: HTMLElement;
  }[] = [];
  /** The numbers the descriptions were last written for. */
  private shown = '';

  constructor(
    private readonly root: HTMLElement,
    private readonly onCast: (slot: number) => void,
    private readonly onLearn: (slot: number) => void,
  ) {}

  build(type: HeroTypeId): void {
    this.root.replaceChildren();
    this.shown = '';
    this.slots = HEROES[type].abilities.map((id, slot) => {
      const ability: Ability = ABILITIES[id];
      const key = ABILITY_KEYS[slot]!;
      const box = make('div', 'ability', this.root);
      const cast = make('button', 'cast', box);
      make('kbd', '', cast, key);
      cast.setAttribute('aria-label', ability.name);
      make('span', 'icon drawn', cast).innerHTML = abilityIcon(id);
      make('span', 'cost', cast, String(ability.mana));
      const wait = make('i', 'wait', cast);
      const count = make('b', 'count', cast);
      const ranks = make('span', 'ranks', box);
      const learn = make('button', 'learn', box, '+');
      learn.setAttribute('aria-label', `Improve ${ability.name}`);
      const tip = make('div', 'tip', box);
      make('b', '', tip, ability.name);
      make('p', '', tip, ability.text);
      const known = make('div', '', tip);
      const need = make('em', '', tip);
      cast.addEventListener('click', () => {
        cast.blur();
        this.onCast(slot);
      });
      learn.addEventListener('click', () => {
        learn.blur();
        this.onLearn(slot);
      });
      return { box, cast, ranks, wait, count, learn, need, facts: known };
    });
  }

  update(hero: Hero, aiming: number | null): void {
    const { abilityPower, cooldownReduction } = heroStats(hero);
    const shown = `${abilityPower} ${cooldownReduction}`;
    if (shown !== this.shown) {
      this.shown = shown;
      this.slots.forEach((ui, slot) => {
        ui.facts.replaceChildren();
        for (const line of facts(abilityIn(hero, slot)!.ability, abilityPower, cooldownReduction)) make('div', '', ui.facts, line);
      });
    }
    this.slots.forEach((ui, slot) => {
      const state = hero.abilities[slot]!;
      const { ability } = abilityIn(hero, slot)!;
      const total = ability.levelNeeded.length;
      setText(ui.ranks, '◆'.repeat(state.rank) + '◇'.repeat(total - state.rank));
      const seconds = state.cooldown / TICKS_PER_SECOND;
      setText(ui.count, seconds > 0 ? String(Math.ceil(seconds)) : '');
      ui.wait.style.transform = `scaleY(${Math.min(1, seconds / (ability.cooldownSeconds * (1 - cooldownReduction)))})`;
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
      const damage = isPrimary ? ` Primary: also ${Math.round(points * PER_POINT.primary.damage)} damage and ${Math.round(points * PER_POINT.primary.abilityPower * 100)}% stronger abilities.` : '';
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

/** Fills the choice screen: a row of faces, and everything about the one picked. */
export function buildHeroChoice(
  root: HTMLElement,
  portrait: (canvas: HTMLCanvasElement, type: HeroTypeId) => void,
  onChoose: (type: HeroTypeId) => void,
): void {
  root.replaceChildren();
  const faces = make('div', 'faces', root);
  const details = make('div', 'details', root);
  const types = Object.keys(HEROES) as HeroTypeId[];
  const buttons = types.map((type) => {
    const { name, primary } = HEROES[type];
    const face = make('button', 'face', faces);
    portrait(make('canvas', '', face), type);
    make('strong', '', face, name);
    make('span', primary, face, ATTRIBUTES[primary].name);
    face.addEventListener('click', () => pick(type));
    face.addEventListener('dblclick', () => onChoose(type));
    return face;
  });

  const pick = (type: HeroTypeId) => {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(types[i] === type)));
    describeHero(details, type);
    const play = make('button', 'play', details, `Play as ${HEROES[type].name}`);
    play.addEventListener('click', () => onChoose(type));
  };
  pick(types[0]!);
}

function describeHero(root: HTMLElement, type: HeroTypeId): void {
  root.replaceChildren();
  const hero = HEROES[type];
  const { health, damage, abilityPower } = heroStats({ type, level: 1, items: [] });
  const about = make('div', 'about', root);
  make('h2', '', about, hero.name);
  make('p', '', about, hero.text);
  const reach = hero.attackRange > 50 ? 'attacks from afar' : 'attacks close up';
  make('p', 'dim', about, `${health} health, ${damage} damage, ${reach}`);
  const attributes = make('div', 'attributes', about);
  for (const id of ATTRIBUTE_IDS) {
    const box = make('span', `attribute ${id}${hero.primary === id ? ' primary' : ''}`, attributes);
    make('span', '', box, ATTRIBUTES[id].name);
    make('b', '', box, String(hero.attributes[id]));
    make('small', '', box, `+${hero.attributesPerLevel[id]} a level`);
  }
  const list = make('div', 'list', root);
  hero.abilities.forEach((id, slot) => {
    const ability: Ability = ABILITIES[id];
    const row = make('div', '', list);
    const picture = make('span', 'icon drawn', row);
    picture.innerHTML = abilityIcon(id);
    make('kbd', '', picture, ABILITY_KEYS[slot]);
    make('b', '', row, ability.name);
    make('span', '', row, ability.text);
    make('span', 'dim', row, facts(ability, abilityPower).slice(0, 2).join('. '));
  });
}
