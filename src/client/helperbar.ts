import { HELPER, type HelperSpell } from '../data/helper';
import { healAmount, whyNotHelp } from '../rules/helper';
import { guardStats } from '../rules/stats';
import { TICKS_PER_SECOND, waveStrength, type Hero, type World } from '../rules/world';
import { abilityIcon } from './abilityicons';
import { ABILITY_KEYS } from './input';
import { make, setText } from './panel';

/** In the order of its spells. */
const PICTURES = ['soothe', 'callGuard', 'mire', 'recall'] as const;

/** What a spell does at present, in words. */
function facts(spell: HelperSpell, hero: Hero, world: World): string {
  const parts: string[] = [];
  if (spell.heal) parts.push(`Heals ${healAmount(spell, hero)}.`);
  if (spell.slow) {
    parts.push(`Slows by ${Math.round((1 - spell.slow.toSpeed) * 100)}% for ${spell.slow.seconds} seconds.`);
  }
  if (spell.guard) {
    const { health, damage, lastsSeconds } = guardStats({ kind: 'guard', heroLevel: hero.level, strength: waveStrength(world) });
    parts.push(`${health} health, ${damage} damage, stays ${lastsSeconds} seconds.`);
  }
  parts.push(`Mana ${spell.mana}, every ${spell.cooldownSeconds} seconds.`);
  return parts.join(' ');
}

/** The helper's mana and spells. Always clickable; the keys work while it is active. */
export class HelperBar {
  private readonly manaFill: HTMLElement;
  private readonly manaText: HTMLElement;
  private readonly slots: {
    button: HTMLButtonElement;
    wait: HTMLElement;
    count: HTMLElement;
    facts: HTMLElement;
  }[];

  constructor(
    private readonly root: HTMLElement,
    onCast: (slot: number) => void,
  ) {
    const head = make('div', 'head', root);
    make('b', '', head, HELPER.name);
    make('kbd', '', head, 'Tab');
    const bar = make('div', 'bar', root);
    this.manaFill = make('i', '', bar);
    this.manaText = make('b', '', bar);
    const row = make('div', 'spells', root);
    this.slots = HELPER.spells.map((spell, slot) => {
      const box = make('div', 'spell', row);
      const button = make('button', '', box);
      make('kbd', '', button, ABILITY_KEYS[slot]);
      make('span', 'icon drawn', button).innerHTML = abilityIcon(PICTURES[slot]!);
      make('span', '', button, spell.name);
      const wait = make('i', 'wait', button);
      const count = make('b', 'count', button);
      const tip = make('div', 'tip', box);
      make('b', '', tip, spell.name);
      make('p', '', tip, spell.text);
      const facts = make('div', '', tip);
      button.addEventListener('click', () => {
        button.blur();
        onCast(slot);
      });
      return { button, wait, count, facts };
    });
  }

  update(world: World, hero: Hero, active: boolean, aiming: number | null): void {
    const { helper } = hero;
    this.root.classList.toggle('active', active);
    this.manaFill.style.transform = `scaleX(${helper.mana / HELPER.mana})`;
    setText(this.manaText, `${Math.floor(helper.mana)} / ${HELPER.mana} mana`);
    this.slots.forEach((ui, slot) => {
      const spell = HELPER.spells[slot]!;
      const seconds = helper.cooldowns[slot]! / TICKS_PER_SECOND;
      ui.wait.style.transform = `scaleY(${seconds / spell.cooldownSeconds})`;
      setText(ui.count, seconds > 0 ? String(Math.ceil(seconds)) : '');
      setText(ui.facts, facts(spell, hero, world));
      ui.button.classList.toggle('usable', whyNotHelp(hero, slot) === null);
      ui.button.classList.toggle('chosen', aiming === slot);
    });
  }
}
