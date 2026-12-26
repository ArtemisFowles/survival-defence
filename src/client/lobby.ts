import { ITEMS } from '../data/items';
import { HEROES } from '../data/units';
import { LONGEST_NAME, type Player } from '../net/messages';
import { isCode, tidyCode } from '../net/peers';
import { heroStats } from '../rules/stats';
import { TICKS_PER_SECOND, type World } from '../rules/world';
import { Glimpse } from './glimpse';
import { initials } from './initials';
import { HERO_COLOURS } from './herocolours';
import { itemIcon } from './icons';
import { make, setText } from './panel';

// Everything on screen that is about playing with others: the way in, the list while heroes
// are chosen, and how the rest of the team is doing during the game.

const NAME = 'survival-defence.name';
/** Remembered between visits where the browser allows it. */
function savedName(): string {
  try {
    return localStorage.getItem(NAME) ?? '';
  } catch {
    return '';
  }
}

interface Choices {
  single(): void;
  /** Both tell once it has worked, or fail with words for the player. */
  host(name: string): Promise<void>;
  join(name: string, code: string): Promise<void>;
  /** Shows a new player round. */
  guide(): void;
}

/** The first screen: alone or with others, and then hosting or joining. */
export class StartScreen {
  private readonly together: HTMLElement;
  private readonly first: HTMLElement;
  private readonly said: HTMLElement;
  private readonly buttons: HTMLButtonElement[];

  constructor(private readonly root: HTMLElement, choices: Choices) {
    // Letters typed here are not for the game.
    root.addEventListener('keydown', (e) => e.stopPropagation());
    make('h1', '', root, 'Survival defence');
    this.first = make('div', 'ways', root);
    const single = make('button', 'play', this.first, 'Single player');
    const multi = make('button', 'play', this.first, 'Multiplayer');

    make('button', 'plain guide', this.first, 'How to play').addEventListener('click', () => choices.guide());

    this.together = make('div', 'together', root);
    const named = make('label', '', this.together, 'Your name');
    const name = make('input', '', named);
    name.maxLength = LONGEST_NAME;
    name.value = savedName();
    const sides = make('div', 'sides', this.together);
    const hosting = make('div', 'side', sides);
    make('h2', '', hosting, 'Host');
    make('p', '', hosting, 'Start a game for up to four. You get a code to give to the others, and the game runs on your computer, so keep this page open.');
    const host = make('button', 'play', hosting, 'Host a game');
    const joining = make('form', 'side', sides);
    make('h2', '', joining, 'Join');
    const coded = make('label', '', joining, 'Code from the host');
    const code = make('input', 'code', coded);
    code.autocomplete = 'off';
    code.spellcheck = false;
    code.addEventListener('input', () => (code.value = tidyCode(code.value)));
    const join = make('button', 'play', joining, 'Join the game');
    const back = make('button', 'plain', this.together, 'Back');
    this.said = make('p', 'said', root);
    this.said.setAttribute('role', 'status');
    this.buttons = [host, join, back];

    const attempt = async (words: string, start: () => Promise<void>) => {
      try {
        localStorage.setItem(NAME, name.value);
      } catch {
        // Then it is typed again next time.
      }
      this.busy(true);
      setText(this.said, words);
      try {
        await start();
        setText(this.said, '');
      } catch (error) {
        setText(this.said, error instanceof Error ? error.message : 'That did not work. Try again.');
      }
      this.busy(false);
    };
    single.addEventListener('click', () => choices.single());
    multi.addEventListener('click', () => {
      this.showTogether(true);
      name.focus();
    });
    back.addEventListener('click', () => this.showTogether(false));
    host.addEventListener('click', () => void attempt('Opening a game…', () => choices.host(name.value)));
    joining.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isCode(code.value)) return setText(this.said, 'The code has six letters and digits. It never has I, L, O, 0 or 1 in it.');
      void attempt('Looking for the game…', () => choices.join(name.value, code.value));
    });
    this.showTogether(false);
  }

  /** Shows the screen, with a word on why the last game ended if there is one. */
  show(why = ''): void {
    this.root.hidden = false;
    this.showTogether(why !== '');
    setText(this.said, why);
  }

  hide(): void {
    this.root.hidden = true;
  }

  private showTogether(on: boolean): void {
    this.first.hidden = on;
    this.together.hidden = !on;
    setText(this.said, '');
  }

  private busy(on: boolean): void {
    for (const button of this.buttons) button.disabled = on;
  }
}

/** Above the heroes while they are chosen: the code, who is here and what they picked. */
export class Lobby {
  private readonly code: HTMLElement;
  private readonly copy: HTMLButtonElement;
  private readonly list: HTMLElement;
  private readonly start: HTMLButtonElement;
  private readonly status: HTMLElement;

  constructor(private readonly root: HTMLElement, onStart: () => void, onLeave: () => void) {
    const top = make('div', 'top', root);
    const coded = make('span', 'coded', top, 'Code ');
    this.code = make('b', '', coded);
    this.copy = make('button', 'plain', top, 'Copy');
    this.copy.addEventListener('click', () => {
      navigator.clipboard?.writeText(this.code.textContent ?? '').then(
        () => setText(this.copy, 'Copied'),
        () => setText(this.copy, 'Copying is not allowed here'),
      );
    });
    this.start = make('button', 'play', top, 'Start the game');
    this.start.addEventListener('click', onStart);
    const leave = make('button', 'plain', top, 'Leave');
    leave.addEventListener('click', onLeave);
    this.status = make('p', '', root);
    this.status.setAttribute('role', 'status');
    this.list = make('ol', '', root);
  }

  /** `whyNot` is what the host still waits for. For the others it is left out. */
  show(code: string, players: readonly Player[], me: number, isHost: boolean, whyNot: string | null): void {
    this.root.hidden = false;
    if (this.code.textContent !== code) setText(this.copy, 'Copy');
    setText(this.code, code);
    this.start.hidden = !isHost;
    this.start.disabled = whyNot !== null;
    const picked = players[me]?.hero;
    setText(this.status, isHost ? (whyNot ?? 'Everyone is ready') : picked ? 'Waiting for the host to start' : 'Pick a hero');
    this.list.replaceChildren(
      ...players.map((player, i) => {
        const line = document.createElement('li');
        make('b', '', line, player.name);
        const notes = [i === 0 && 'host', i === me && 'you'].filter(Boolean).join(', ');
        if (notes) make('small', '', line, ` (${notes})`);
        make('span', '', line, player.hero ? `${HEROES[player.hero].name}${player.ready ? '' : ', getting ready'}` : 'choosing');
        return line;
      }),
    );
  }

  hide(): void {
    this.root.hidden = true;
  }
}

/** The other players, in a corner during the game. On a phone only their initials and health, and the rest for a while at a tap. */
export class TeamPanel {
  private readonly chips: HTMLElement;
  private readonly list: HTMLElement;
  private readonly glimpse: Glimpse;
  /** Whose card is open on a phone. */
  private about = 0;
  private readonly leave: HTMLButtonElement;
  private readonly help: HTMLButtonElement;
  private readonly helpText: HTMLElement;
  private shown = '';
  private rows: { id: number; row: HTMLElement; chip: HTMLElement; letters: HTMLElement; chipFill: HTMLElement; what: HTMLElement; fill: HTMLElement; carried: HTMLElement; shown: string }[] = [];

  constructor(private readonly root: HTMLElement, onLeave: () => void, onPing: () => void, private readonly pingOne: (id: number) => void) {
    this.glimpse = new Glimpse(root);
    this.chips = make('div', 'chips', root);
    this.list = make('div', '', root);
    this.help = make('button', 'help', root);
    make('kbd', '', this.help, 'G');
    make('span', '', this.help, '');
    this.helpText = this.help.lastElementChild as HTMLElement;
    this.help.addEventListener('click', () => {
      this.help.blur();
      onPing();
    });
    this.leave = make('button', 'plain', root, 'Leave game');
    let sure: ReturnType<typeof setTimeout> | undefined;
    this.leave.addEventListener('click', () => {
      this.leave.blur();
      this.glimpse.show();
      const settle = () => {
        sure = undefined;
        setText(this.leave, 'Leave game');
      };
      if (sure === undefined) {
        setText(this.leave, 'Click again to leave');
        sure = setTimeout(settle, 3000);
        return;
      }
      clearTimeout(sure);
      settle();
      onLeave();
    });
  }

  hide(): void {
    this.root.hidden = true;
    this.glimpse.close();
    this.shown = '';
  }

  /** `pinging` holds the bots about to be sent somewhere, and is null when no place is being chosen. `guarding` is left out in a game with others. */
  update(world: World, me: number, names: ReadonlyMap<number, string>, pinging: readonly number[] | null, guarding?: ReadonlySet<number>): void {
    this.root.hidden = false;
    this.leave.hidden = guarding !== undefined;
    setText(this.helpText, guarding ? 'Send bots' : 'Ping');
    this.help.title = guarding
      ? 'Then click the ground: your bots guard that place until you send them elsewhere. Press G again to pick just one of them. Without orders, or sent back there, they hold the junction at the top of the map'
      : 'Then click the ground or the small map to point out a place to the others';
    this.help.classList.toggle('coming', pinging !== null);
    const others = world.heroes.filter((h) => h.id !== me);
    const now = others.map((h) => `${h.id}${names.get(h.id)}`).join();
    if (this.shown !== now || others.length === 0) {
      this.shown = now;
      this.list.replaceChildren();
      this.chips.replaceChildren();
      this.root.classList.toggle('alone', others.length === 0);
      this.rows = others.map(({ id }) => {
        const row = make('div', 'mate', this.list);
        const type = world.heroes.find((h) => h.id === id)!.type;
        const name = names.get(id) ?? '';
        make('b', '', row, name).style.color = HERO_COLOURS[type];
        const chip = make('button', 'chip', this.chips);
        chip.setAttribute('aria-label', name);
        const letters = make('b', '', chip, initials(name));
        letters.style.color = HERO_COLOURS[type];
        const chipFill = make('i', '', make('div', 'bar', chip));
        chip.addEventListener('click', () => {
          chip.blur();
          if (this.glimpse.open && this.about === id) return this.glimpse.close();
          this.about = id;
          this.glimpse.show();
        });
        const send = make('button', 'send', row, 'Send');
        // With one bot the button below does the same.
        send.hidden = guarding === undefined || others.length < 2;
        send.title = 'Then click the place it is to guard';
        send.addEventListener('click', () => {
          send.blur();
          this.glimpse.close();
          this.pingOne(id);
        });
        const what = make('small', '', row);
        const bar = make('div', 'bar', row);
        const fill = make('i', '', bar);
        return { id, row, chip, letters, chipFill, what, fill, carried: make('div', 'carried', row), shown: '' };
      });
    }
    for (const row of this.rows) {
      const { id, chip, letters, chipFill, what, fill, carried } = row;
      for (const box of [row.row, chip]) box.classList.toggle('picked', !!pinging?.includes(id));
      row.row.classList.toggle('about', id === this.about);
      const hero = world.heroes.find((h) => h.id === id);
      if (!hero) continue;
      const back = Math.ceil(hero.respawnIn / TICKS_PER_SECOND);
      setText(what, `${HEROES[hero.type].name}, level ${hero.level}${back > 0 ? `, back in ${back}` : guarding?.has(id) ? ', on guard' : ''}`);
      fill.style.transform = chipFill.style.transform = `scaleX(${back > 0 ? 0 : hero.health / heroStats(hero).health})`;
      setText(letters, back > 0 ? String(back) : initials(names.get(id) ?? ''));
      chip.classList.toggle('dead', back > 0);
      const items = hero.items.map((held) => held?.id ?? '').join();
      if (row.shown === items) continue;
      row.shown = items;
      carried.replaceChildren(
        ...hero.items.map((held) => {
          const slot = document.createElement('span');
          if (held) {
            slot.append(itemIcon(held.id));
            slot.title = ITEMS[held.id].name;
          }
          return slot;
        }),
      );
    }
  }
}
