import { ABILITIES, atRank, BURN, EXTRA_ARROW, FLOW, MOST_FRENZY, PIERCE, type Ability, type AbilityId, type AbilityStats } from '../data/abilities';
import { ATTRIBUTE_IDS, ATTRIBUTES, PER_POINT, PER_PRIMARY_POINT, type AttributeId } from '../data/attributes';
import { MOST_COOLDOWN_REDUCTION } from '../data/items';
import { SUMMONS } from '../data/summons';
import { HEROES, type HeroTypeId } from '../data/units';
import { cooldownOf, abilityIn, canSend, whyNotCast, whyNotLearn } from '../rules/abilities';
import { guardStats, heroStats, type HeroStats } from '../rules/stats';
import { giftOf } from '../rules/summons';
import { TICKS_PER_SECOND, type Hero, type World } from '../rules/world';
import type { UnderWay } from './underway';
import { MOST_BOTS } from './bot';
import { abilityIcon } from './abilityicons';
import { ABILITY_KEYS, ULTIMATE_KEY } from './input';
import { byFinger } from './touch';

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

/**
 * A number that grows with rank: what it is now and what the next rank makes it, or from first to last when
 * no rank is given. Nothing is learned at rank 0, so that shows the first.
 */
function growing(values: (number | string)[], rank?: number): string {
  const last = values.length - 1;
  const [now, then] = rank === undefined ? [values[0], values[last]] : [values[Math.min(last, Math.max(0, rank - 1))], values[Math.min(last, rank)]];
  return now === then ? String(now) : `${now} ${rank === undefined ? 'to' : '→'} ${then}`;
}

/** What those an ability calls would be like now, or nothing if it calls none. */
function summoned(hero: Hero, slot: number): string {
  const { ability, rank } = abilityIn(hero, slot)!;
  if (!ability.summon) return '';
  const { kind, older } = ability.summon;
  const heroLevel = hero.level + (older?.[Math.max(0, rank - 1)] ?? 0);
  const { damage, health, secondsPerAttack } = guardStats({ kind, heroLevel, strength: 1, gift: giftOf(hero, kind) });
  return `Each now: ${damage} damage, ${(1 / secondsPerAttack).toFixed(1)} times a second, ${health} health`;
}

/** What an ability does, in words, with a hero's ability power counted in. See `growing()` for `rank`. */
function facts(ability: Ability, power: number, sooner = 0, fuel = 'Mana', rank?: number, more = 0): string[] {
  const list = (values: number[]) => growing(values, rank);
  const ranks = ability.levelNeeded.map((_, i) => i);
  const powered = (values: number[]) => list(values.map((v) => Math.round(v * (1 + power))));
  const lines: string[] = [];
  // `more` is what items add to every strike.
  const strikes = (values: number[]) => list(values.map((v) => Math.round(v * (1 + power) + more)));
  const { beam } = ability;
  if (ability.passive) return statLines(ability.passive, power, rank, more);
  if (ability.damage) {
    const { pulses, hold, attackShare, ball } = ability;
    const plus = attackShare ? `, plus ${list(attackShare.map((v) => Math.round(v * 100)))}% of attack damage` : '';
    const every = pulses?.everySeconds ?? hold?.everySeconds ?? beam?.everySeconds ?? ball?.everySeconds[0];
    const often = every ? `, every ${every} seconds` : '';
    const lasting = pulses ? ` for ${Math.round((pulses.count - 1) * pulses.everySeconds)} seconds` : beam ? ` for ${list(beam.seconds)} seconds` : ball ? ` for ${ball.seconds} seconds` : '';
    const each = ball ? ' to one monster' : '';
    lines.push(`Damage ${strikes(ability.damage)}${plus}${each}${often}${lasting}`);
  }
  if (ability.ride) lines.push(`Strikes ${list(ability.chain!.targets)} times, ${ability.ride.everySeconds} seconds apart`);
  else if (ability.chain && ability.chain.targets[0]! > 1) lines.push(`Hits up to ${list(ability.chain.targets)} monsters`);
  if (ability.onHitChance) lines.push(`${Math.round(ability.onHitChance * 100)}% chance for each strike to set off your on-hit effect`);
  if (ability.stunSeconds) lines.push(`Stun ${list(ability.stunSeconds)} seconds`);
  if (ability.slow) {
    const { toSpeed } = ability.slow;
    const less = list(ranks.map((r) => Math.round((1 - atRank(toSpeed, r)) * 100)));
    lines.push(`Slows by ${less}%${ability.pulses ? '' : ` for ${list(ability.slow.seconds)} seconds`}`);
  }
  if (ability.hamper) {
    const { toDamage, pace = 1, seconds } = ability.hamper;
    const faster = pace > 1 ? ` but come ${Math.round((pace - 1) * 100)}% faster` : '';
    lines.push(`Their attacks do ${list(ranks.map((r) => Math.round((1 - atRank(toDamage, r)) * 100)))}% less damage${faster} for ${seconds} seconds`);
  }
  if (ability.rootSeconds) lines.push(`Holds them for ${list(ability.rootSeconds)} seconds`);
  if (ability.weaken) {
    lines.push(`They take ${list(ability.weaken.more.map((v) => Math.round(v * 100)))}% more damage for ${ability.weaken.seconds} seconds`);
  }
  if (ability.shield) {
    const { ofHealth } = ability.shield;
    const plus = ofHealth ? ` plus ${list(ofHealth.map((v) => Math.round(v * 100)))}% of your full health in` : '';
    lines.push(`Takes ${powered(ability.shield.amount)}${plus} damage, lasts ${ability.shield.seconds} seconds`);
  }
  if (ability.fury) lines.push(`Gives ${ability.fury.perMonster} fury for each monster, up to ${ability.fury.most}`);
  if (ability.hold) lines.push(byFinger() ? 'Tap to start, and again to stop' : 'Lasts while the key is held');
  if (beam) lines.push(byFinger() ? 'A finger on the map turns it. Tap again to stop' : 'Moving ends it');
  if (ability.hold) lines.push(`Uses ${ability.hold.perSecond} fury a second. You move ${Math.round((ability.hold.speed - 1) * 100)}% faster`);
  if (ability.againAfterKill) lines.push(`Ready again in ${ability.againAfterKill} second if it kills`);
  if (ability.buff) {
    lines.push(...statLines(ability.buff.stats, power, rank));
    const { seconds, stats } = ability.buff;
    lines.push(`Lasts ${list(seconds)} seconds`);
    if (stats[0]!.healthShare) lines.push(`${list(stats.map((s, i) => Math.round(s.healthShare! * seconds[i]! * 100)))}% of full health in all`);
  }
  if (ability.summon) {
    const { count, kind, older } = ability.summon;
    lines.push(`Calls ${list(count)}, for ${SUMMONS[kind].lastsSeconds} seconds`);
    if (older) lines.push(`As strong as if you were ${list(older)} levels higher`);
  }
  const start = ability.hold ? ' to start' : '';
  if (ability.cooldownSeconds === 0) lines.push(`${fuel} ${ability.mana}${start}. No wait between uses`);
  else lines.push(`${ability.mana > 0 ? `${fuel} ${ability.mana}${start}, cooldown` : 'Cooldown'} ${+cooldownOf(ability, Math.max(0, (rank ?? 1) - 1), sooner).toFixed(1)} seconds`);
  return lines;
}

/** What something at work on a hero is doing for it now. */
export function describeUnderWay(hero: Hero, { ability: id, count }: UnderWay): string[] {
  const ability: Ability = ABILITIES[id];
  const { abilityPower } = heroStats(hero);
  const lines: string[] = [];
  const buff = hero.buffs.find((b) => b.ability === id);
  if (buff && ability.buff) lines.push(...statLines([ability.buff.stats[buff.rank]!], abilityPower));
  if (ability.shield && hero.shield > 0) lines.push(`Takes the next ${Math.ceil(hero.shield)} damage for you`);
  const flow = count && ability.passive?.[(hero.abilities[(HEROES[hero.type].abilities as AbilityId[]).indexOf(id)]?.rank ?? 1) - 1]?.flow;
  if (flow) lines.push(`Your abilities are ${Math.round(flow * Math.min(FLOW.most, count) * 100)}% stronger`);
  return lines.length > 0 ? lines : [ability.text];
}

/** What a passive or a buff adds at each rank. */
function statLines(stats: AbilityStats[], power: number, rank?: number, more = 0): string[] {
  const list = (values: number[]) => growing(values, rank);
  const each = (stat: keyof AbilityStats, times = 1) => list(stats.map((s) => +((s[stat] ?? 0) * times).toFixed(1)));
  const percent = (stat: keyof AbilityStats) => list(stats.map((s) => Math.round((s[stat] ?? 0) * 100)));
  const lines: [keyof AbilityStats, () => string][] = [
    ['damage', () => `Attacks do ${each('damage')} more damage`],
    ['attackSpeed', () => `Attacks ${percent('attackSpeed')}% faster`],
    ['cleave', () => `Monsters beside the target take ${percent('cleave')}% of attack damage`],
    ['pierce', () => `Everything up to ${PIERCE.reach} behind the target, in a ${PIERCE.degrees} degree cone, takes ${percent('pierce')}% of the blow`],
    ['moreTargets', () => `${each('moreTargets')} more targets, for ${list(stats.map((s) => Math.round((EXTRA_ARROW + (s.extraArrow ?? 0)) * 100)))}% damage each`],
    ['frenzy', () => `Each mark makes your attacks on that monster ${percent('frenzy')}% faster, up to ${MOST_FRENZY} marks`],
    ['lifeSteal', () => `Heals for ${percent('lifeSteal')}% of attack damage`],
    ['allDamage', () => `All your damage is ${percent('allDamage')}% higher`],
    ['allLeech', () => `Heals for ${percent('allLeech')}% of all damage you do`],
    ['toughness', () => `Takes ${percent('toughness')}% less damage`],
    ['evasion', () => `${percent('evasion')}% of attacks miss you`],
    ['burn', () => `Everything close by takes ${list(stats.map((s) => Math.round((s.burn ?? 0) * (1 + power) + more / BURN.everySeconds)))} damage a second`],
    ['reach', () => `Attacks reach ${percent('reach')}% further`],
    ['farDamage', () => `Up to ${percent('farDamage')}% more damage at full range`],
    ['flow', () => `Each ability makes the next ones ${percent('flow')}% stronger for ${FLOW.seconds} seconds, up to ${FLOW.most} times`],
    ['abilityLeech', () => `Heals for ${percent('abilityLeech')}% of ability damage`],
    ['manaPerKill', () => `${each('manaPerKill')} mana for each kill`],
    ['abilityPower', () => `Abilities ${percent('abilityPower')}% stronger`],
    ['cooldownReduction', () => `Abilities ready ${percent('cooldownReduction')}% sooner`],
    ['manaPerSecond', () => `${each('manaPerSecond')} more mana a second`],
    ['speed', () => `Moves ${each('speed')} faster`],
    ['healthShare', () => `Heals ${percent('healthShare')}% of full health a second`],
    ['healthPerSecond', () => `Heals ${each('healthPerSecond', 1 + power)} a second`],
  ];
  return lines.filter(([stat]) => stats[0]![stat]).map(([, say]) => say());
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
  /** Which abilities the buttons are for. They change with the hero's form. */
  private ids: AbilityId[] = [];

  constructor(
    private readonly root: HTMLElement,
    private readonly onCast: (slot: number) => void,
    private readonly onLearn: (slot: number) => void,
  ) {}

  build(ids: AbilityId[]): void {
    this.root.replaceChildren();
    this.shown = '';
    this.ids = ids;
    this.slots = ids.map((id, slot) => {
      const ability: Ability = ABILITIES[id];
      const key = ABILITY_KEYS[slot]!;
      const box = make('div', `ability${ability.passive ? ' passive' : ''}`, this.root);
      const cast = make('button', 'cast', box);
      if (!ability.passive) make('kbd', '', cast, key);
      cast.setAttribute('aria-label', ability.name);
      make('span', 'icon drawn', cast).append(abilityIcon(id));
      if (ability.mana > 0) make('span', 'cost', cast, String(ability.mana));
      const wait = make('i', 'wait', cast);
      const count = make('b', 'count', cast);
      const ranks = make('span', 'ranks', box);
      const learn = make('button', 'learn', box, '+');
      learn.setAttribute('aria-label', `Improve ${ability.name}`);
      const tip = make('div', 'tip', box);
      make('b', '', tip, ability.name);
      if (ability.passive) make('small', '', tip, 'Passive: always at work once learned');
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

  update(world: World, hero: Hero, aiming: number | null): void {
    const now = hero.abilities.map((_, slot) => abilityIn(hero, slot)!.id);
    if (now.some((id, slot) => id !== this.ids[slot])) this.build(now);
    const { abilityPower, cooldownReduction, fury, spellDamage } = heroStats(hero);
    this.root.classList.toggle('fury', fury !== undefined);
    const called = now.map((_, slot) => summoned(hero, slot));
    const shown = `${abilityPower} ${spellDamage} ${cooldownReduction} ${hero.abilities.map((a) => a.rank)} ${called}`;
    if (shown !== this.shown) {
      this.shown = shown;
      this.slots.forEach((ui, slot) => {
        ui.facts.replaceChildren();
        const { ability, rank } = abilityIn(hero, slot)!;
        for (const line of facts(ability, abilityPower, cooldownReduction, fury ? 'Fury' : 'Mana', rank, spellDamage)) make('div', '', ui.facts, line);
        if (called[slot]) make('div', '', ui.facts, called[slot]);
      });
    }
    this.slots.forEach((ui, slot) => {
      const state = hero.abilities[slot]!;
      const { ability, rank } = abilityIn(hero, slot)!;
      const total = ability.levelNeeded.length;
      setText(ui.ranks, '◆'.repeat(rank) + '◇'.repeat(total - rank));
      const seconds = state.cooldown / TICKS_PER_SECOND;
      setText(ui.count, seconds > 0 ? String(Math.ceil(seconds)) : '');
      const whole = cooldownOf(ability, Math.max(0, rank - 1), cooldownReduction);
      ui.wait.style.transform = `scaleY(${whole > 0 ? Math.min(1, seconds / whole) : 0})`;
      ui.box.classList.toggle('off', rank === 0);
      ui.box.classList.toggle('poor', rank > 0 && hero.mana < ability.mana);
      const sending = canSend(world, hero, slot);
      ui.box.classList.toggle('sending', sending);
      ui.box.classList.toggle('ready', sending || (whyNotCast(hero, slot) === null && hero.respawnIn === 0));
      ui.box.classList.toggle('aiming', aiming === slot || hero.holding?.slot === slot);
      const reason = whyNotLearn(hero, slot);
      ui.learn.hidden = reason !== null;
      setText(ui.need, reason ?? (byFinger() ? 'Tap the + to improve' : `${ABILITY_KEYS[slot] === 'R' ? ULTIMATE_KEY : `Shift+${ABILITY_KEYS[slot]}`} to improve`));
    });
  }
}

/** The three attributes, with the primary one picked out, and what the hero hits for, which opens the rest of its numbers. */
export class AttributePanel {
  private readonly rows: { id: AttributeId; row: HTMLElement; value: HTMLElement; tip: HTMLElement }[];
  private readonly attack: HTMLButtonElement;
  private readonly hits: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly lines = new Map<string, { row: HTMLElement; value: HTMLElement }>();

  /** `onHit` puts the on-hit effect at work into words, or nothing. */
  constructor(
    root: HTMLElement,
    private readonly onHit: (hero: Hero) => { leech: number; text: string },
  ) {
    this.rows = ATTRIBUTE_IDS.map((id) => {
      const row = make('div', `attribute ${id}`, root);
      make('span', '', row, ATTRIBUTES[id].short);
      const value = make('b', '', row);
      const tip = make('div', 'tip', row);
      make('b', '', tip, ATTRIBUTES[id].name);
      return { id, row, value, tip: make('p', '', tip) };
    });
    this.attack = make('button', 'attack', root);
    this.hits = make('span', '', this.attack);
    make('kbd', '', this.attack, 'C');
    this.attack.addEventListener('click', () => {
      this.attack.blur();
      this.toggle();
    });
    this.sheet = make('dl', '', root);
    this.sheet.id = 'stats';
    this.toggle(false);
  }

  toggle(open = this.sheet.hidden !== false): void {
    this.sheet.hidden = !open;
    this.attack.setAttribute('aria-expanded', String(open));
  }

  /** One line of the sheet, or none when there is nothing to say. */
  private line(name: string, text: string | null): void {
    let found = this.lines.get(name);
    if (!found) {
      const row = make('div', '', this.sheet);
      make('dt', '', row, name);
      this.lines.set(name, (found = { row, value: make('dd', '', row) }));
    }
    found.row.hidden = text === null;
    setText(found.value, text ?? '');
  }

  private updateSheet(hero: Hero, stats: HeroStats): void {
    const whole = (n: number) => `${Math.round(n * 100)}%`;
    const onHit = this.onHit(hero);
    const most = stats.cooldownReduction >= MOST_COOLDOWN_REDUCTION - 0.005 ? ' (the most)' : '';
    this.line('Attack damage', String(Math.round(stats.damage * (1 + stats.allDamage))));
    this.line('Attack speed', `${(1 / stats.secondsPerAttack).toFixed(2)} a second`);
    this.line('Critical chance', whole(stats.critChance));
    this.line('Lifesteal', whole(stats.lifeSteal + stats.allLeech + onHit.leech));
    this.line('Spell lifesteal', stats.abilityLeech + stats.spellLeech > 0 ? whole(stats.abilityLeech + stats.spellLeech) : null);
    this.line('On hit', onHit.text || 'None');
    this.line('Cooldown reduction', whole(stats.cooldownReduction) + most);
    this.line('Ability power', `+${whole(stats.abilityPower)}`);
    this.line('Each ability strike', stats.spellDamage > 0 ? `+${stats.spellDamage}` : null);
    this.line('Cleave', stats.cleave > 0 ? whole(stats.cleave) : null);
    this.line('Behind target', stats.pierce > 0 ? whole(stats.pierce) : null);
    // What the hero is by itself, to tell that from what was bought.
    const bare = heroStats({ ...hero, items: [], tomes: undefined });
    const bought = (all: number, own: number) => (all <= own ? '' : own === 0 ? ', all bought' : `, ${Math.round(all - own)} bought`);
    this.line('Health', `${stats.health}${bought(stats.health, bare.health)}`);
    this.line('Armour', stats.armour > 0 ? `${stats.armour}${bought(stats.armour, bare.armour)}: ${whole(stats.armour / (100 + stats.armour))} less` : '0');
    this.line('From abilities', stats.toughness > 0 ? `all damage ${whole(stats.toughness)} less` : null);
    this.line('Evasion', stats.evasion > 0 ? `${whole(stats.evasion)} of attacks miss` : null);
    this.line('Survives', `${withstands(stats)} damage${withstands(stats) > withstands(bare) ? `, ${withstands(bare)} unaided` : ''}`);
    this.line('Thorns', stats.thorns > 0 ? `${Math.round(stats.thorns * (1 + stats.abilityPower))}, and ${whole(stats.thornsShare)} of the blow` : null);
    this.line('Health a second', stats.healthPerSecond.toFixed(1));
    this.line('Mana a second', stats.fury ? null : stats.manaPerSecond.toFixed(1));
    this.line('Movement speed', String(Math.round(stats.speed)));
  }

  update(hero: Hero): void {
    const stats = heroStats(hero);
    for (const { id, row, value, tip } of this.rows) {
      const points = stats.attributes[id];
      const isPrimary = stats.primary === id;
      setText(value, String(Math.floor(points)));
      row.classList.toggle('primary', isPrimary);
      const { damage: hits, abilityPower, manaPerSecond } = PER_PRIMARY_POINT[id];
      const mana = manaPerSecond > 0 ? `, ${(points * manaPerSecond).toFixed(1)} more mana a second` : '';
      const damage = isPrimary ? ` Primary: also ${Math.round(points * hits)} damage${mana} and ${Math.round(points * abilityPower * 100)}% stronger abilities.` : '';
      setText(tip, `${id === 'intellect' && stats.fury ? 'Nothing, for a hero that uses fury' : worth(id, points)}.${damage} Grows by ${stats.attributesPerLevel[id]} a level.${hero.tomes[id] ? ` ${hero.tomes[id]} of it is from tomes.` : ''}`);
    }
    setText(this.hits, `${Math.round(stats.damage * (1 + stats.allDamage))} damage, ${(1 / stats.secondsPerAttack).toFixed(2)} a second`);
    if (!this.sheet.hidden) this.updateSheet(hero, stats);
  }
}

/** How much monsters have to deal in attacks to bring a hero down from full health, without shields or healing. */
function withstands({ health, armour, toughness, evasion }: HeroStats): number {
  return Math.round((health * (100 + armour)) / 100 / (1 - toughness) / (1 - evasion));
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
  /** Whether pointing out a hero is enough to pick it, as it is with others, where nothing starts yet. */
  atOnce: () => boolean,
  /** The bots to come along, chosen here too. Not used with others. */
  bots: HeroTypeId[],
  /** Told whenever another hero is looked at. */
  onLook: (type: HeroTypeId) => void = () => {},
): () => void {
  root.replaceChildren();
  const seats = make('div', 'seats', root);
  const faces = make('div', 'faces', root);
  const details = make('div', 'details', root);
  const all = Object.keys(HEROES) as HeroTypeId[];
  /** Kept together by primary attribute. */
  const types = ATTRIBUTE_IDS.flatMap((id) => all.filter((type) => HEROES[type].primary === id));
  const groups = Object.fromEntries(
    ATTRIBUTE_IDS.map((id) => {
      const group = make('section', `group ${id}`, faces);
      make('h2', '', group, ATTRIBUTES[id].name);
      return [id, group];
    }),
  ) as Record<AttributeId, HTMLElement>;
  const buttons = types.map((type) => {
    const { name, primary } = HEROES[type];
    const face = make('button', 'face', groups[primary]);
    portrait(make('canvas', '', face), type);
    make('strong', '', face, name);
    make('small', 'whose', face);
    face.addEventListener('click', () => {
      pick(type);
      if (atOnce()) onChoose(type);
    });
    face.addEventListener('dblclick', () => !atOnce() && seat === 0 && onChoose(type));
    return face;
  });

  let mine = types[0]!;
  /** Whose hero is being chosen: 0 for the player, and then the bots. */
  let seat = 0;
  const heroOf = (n: number) => (n === 0 ? mine : bots[n - 1]!);
  const pick = (type: HeroTypeId) => {
    if (atOnce()) seat = 0;
    if (seat === 0) mine = type;
    else bots[seat - 1] = type;
    show();
  };
  const show = () => {
    const alone = !atOnce();
    const type = heroOf(seat);
    seats.hidden = !alone;
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(types[i] === type));
      const whose = alone && bots.length > 0 ? [0, 1, 2].filter((n) => heroOf(n) === types[i]).map(seatName) : [];
      setText(b.querySelector('.whose')!, whose.join(', '));
    });
    describeHero(details, type);
    onLook(type);
    if (!alone) return;
    showSeats();
    const company = bots.length === 0 ? '' : bots.length === 1 ? ' with a bot' : ` with ${bots.length} bots`;
    const play = make('button', 'play', details, `Play as ${HEROES[mine].name}${company}`);
    play.addEventListener('click', () => onChoose(mine));
  };
  const showSeats = () => {
    seats.replaceChildren();
    for (let n = 0; n <= bots.length; n++) {
      const box = make('span', 'seat', seats);
      const choose = make('button', 'who', box);
      make('small', '', choose, seatName(n));
      make('b', '', choose, HEROES[heroOf(n)].name);
      choose.setAttribute('aria-pressed', String(n === seat));
      choose.addEventListener('click', () => {
        seat = n;
        show();
      });
      if (n === 0) continue;
      const away = make('button', 'away', box, '×');
      away.setAttribute('aria-label', `Remove ${seatName(n)}`);
      away.title = 'Remove';
      away.addEventListener('click', () => {
        bots.splice(n - 1, 1);
        seat = 0;
        show();
      });
    }
    if (bots.length < MOST_BOTS) {
      const add = make('button', 'add', seats, bots.length === 0 ? '+ Add a bot teammate' : '+ Add another bot');
      add.addEventListener('click', () => {
        // Somebody of another kind than those already there, until the player picks.
        const taken = [mine, ...bots].map((t) => HEROES[t].primary);
        bots.push(types.find((t) => !taken.includes(HEROES[t].primary))!);
        seat = bots.length;
        show();
      });
    }
    const hint = seat === 0 ? '' : `Now pick a hero for ${seatName(seat)}`;
    make('span', 'dim', seats, hint);
  };
  show();
  return () => {
    seat = 0;
    show();
  };
}

/** What a place in the team is called: the player first, and then the bots. */
export const seatName = (n: number) => (n === 0 ? 'You' : `Bot ${n}`);

function describeHero(root: HTMLElement, type: HeroTypeId): void {
  root.replaceChildren();
  const hero = HEROES[type];
  const { health, damage, abilityPower, fury } = heroStats({ type, level: 1, items: [] });
  const about = make('div', 'about', root);
  make('h2', '', about, hero.name);
  make('p', '', about, hero.text);
  const reach = hero.attackRange > 50 ? 'attacks from afar' : 'attacks close up';
  make('p', 'dim', about, `${health} health, ${damage} damage, ${reach}${fury ? ', uses fury instead of mana' : ''}`);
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
    picture.append(abilityIcon(id));
    if (!ability.passive) make('kbd', '', picture, ABILITY_KEYS[slot]);
    make('b', '', row, ability.name);
    make('span', '', row, ability.text);
    make('span', 'dim', row, (ability.passive ? 'Passive. ' : '') + facts(ability, abilityPower, 0, fury ? 'Fury' : 'Mana').slice(0, 2).join('. '));
  });
}
