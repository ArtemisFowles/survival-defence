import type { Command, World } from '../rules/world';
import { make, setText } from './panel';

type Send = (command: Command) => void;

const GOLD = [500, 5000, 50000];
const LEVELS = [1, 5, 20];

/** A menu for trying out later parts of the game without playing up to them. */
export class TestMenu {
  private readonly wave: HTMLInputElement;
  private readonly most: HTMLElement;

  constructor(root: HTMLElement, heroId: number, send: Send) {
    const open = make('button', 'open', root, 'Test menu');
    const body = make('div', 'body', root);
    const show = (on: boolean) => {
      body.hidden = !on;
      open.setAttribute('aria-expanded', String(on));
    };
    show(false);
    open.addEventListener('click', () => {
      open.blur();
      show(body.hidden !== false);
    });

    const row = (title: string, choices: number[], command: (n: number) => Command) => {
      const line = make('div', 'line', body);
      make('span', '', line, title);
      for (const n of choices) {
        const button = make('button', '', line, `+${n.toLocaleString('en')}`);
        button.addEventListener('click', () => {
          button.blur(); // So that Space does not press it again.
          send(command(n));
        });
      }
    };
    row('Gold', GOLD, (amount) => ({ type: 'testGold', heroId, amount }));
    row('Levels', LEVELS, (count) => ({ type: 'testLevels', heroId, count }));

    const line = make('div', 'line', body);
    const label = make('label', '', line, 'Wave');
    this.wave = make('input', '', label);
    this.wave.type = 'number';
    this.wave.min = '1';
    this.wave.value = '40';
    this.most = make('span', 'most', line);
    const go = make('button', '', line, 'Start');
    const start = () => {
      this.wave.blur();
      go.blur();
      send({ type: 'testWave', heroId, wave: Number(this.wave.value) });
    };
    go.addEventListener('click', start);
    // Digits typed here are not for the item slots.
    this.wave.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') start();
      if (e.key === 'Escape') this.wave.blur();
    });
    make('p', '', body, 'Starting a wave clears the monsters now on the map.');
  }

  update(world: World): void {
    this.wave.max = String(world.waves.length);
    setText(this.most, `of ${world.waves.length}`);
  }
}
