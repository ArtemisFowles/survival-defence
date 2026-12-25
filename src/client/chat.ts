import { LONGEST_CHAT } from '../net/messages';
import { make } from './panel';

/** Lines kept, and how long one stays on screen during a game, in thousandths of a second. */
const KEPT = 60;
const SHOWN_FOR = 12_000;

/** What the players of a game say to each other. One box, which is moved between the choice of heroes and the game. */
export class Chat {
  private readonly box = document.createElement('div');
  private readonly log: HTMLElement;
  private readonly input: HTMLInputElement;
  /** Whether there is anyone to talk to. */
  private on = false;

  constructor(say: (text: string) => void, private readonly heard: () => void) {
    this.box.id = 'chat';
    this.log = make('div', 'log', this.box);
    this.log.setAttribute('role', 'log');
    const form = make('form', '', this.box);
    this.input = make('input', '', form);
    this.input.maxLength = LONGEST_CHAT;
    this.input.autocomplete = 'off';
    this.input.enterKeyHint = 'send';
    this.input.setAttribute('aria-label', 'Say something to the others');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.input.value.trim();
      this.input.value = '';
      if (text) say(text);
      this.close();
    });
    this.input.addEventListener('keydown', (e) => {
      // Letters typed here are not for the game.
      e.stopPropagation();
      if (e.key !== 'Escape') return;
      this.input.value = '';
      this.close();
    });
    this.input.addEventListener('focus', () => this.box.classList.add('open'));
    this.input.addEventListener('blur', () => this.box.classList.remove('open'));
    // Before anything else on the page, as Enter would also press the button last clicked. One reached with the keyboard is left to work.
    let tabbed = false;
    window.addEventListener('pointerdown', () => (tabbed = false), { capture: true });
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Tab') tabbed = true;
        if (!this.on || e.key !== 'Enter' || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
        const at = e.target;
        if (at instanceof HTMLInputElement || (at instanceof HTMLButtonElement && tabbed)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.open();
      },
      { capture: true },
    );
  }

  /** Shows it in one part of the page, with whatever was being typed. */
  place(parent: HTMLElement, playing: boolean): void {
    this.on = true;
    this.box.classList.toggle('playing', playing);
    this.input.placeholder = playing ? 'Enter to send, Escape to close' : 'Press Enter to talk to the others';
    if (this.box.parentElement === parent) return;
    const typing = document.activeElement === this.input;
    parent.append(this.box);
    this.log.scrollTop = this.log.scrollHeight;
    if (typing) this.input.focus();
  }

  /** The game with others is over, and what was said with it. */
  end(): void {
    this.on = false;
    this.input.value = '';
    this.log.replaceChildren();
    this.box.remove();
  }

  open(): void {
    if (!this.on) return;
    this.input.focus();
    this.log.scrollTop = this.log.scrollHeight;
  }

  add(name: string, text: string, mine: boolean): void {
    if (!this.on) return;
    const line = make('p', mine ? 'mine' : '', this.log);
    make('b', '', line, `${name}: `);
    line.append(text);
    while (this.log.childElementCount > KEPT) this.log.firstElementChild!.remove();
    this.log.scrollTop = this.log.scrollHeight;
    setTimeout(() => line.classList.add('old'), SHOWN_FOR);
    if (!mine) this.heard();
  }

  private close(): void {
    // While choosing heroes there is nothing else to type at, so it stays ready for more.
    if (this.box.classList.contains('playing')) this.input.blur();
  }
}
