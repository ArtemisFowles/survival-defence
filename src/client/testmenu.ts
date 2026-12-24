import { HEROES, type HeroTypeId } from '../data/units';
import type { Command, World } from '../rules/world';
import { make, setText } from './panel';
import type { Renderer } from './render';

type Send = (command: Command) => void;

const GOLD = [500, 5000, 50000];
const LEVELS = [1, 5, 20];
const SPEEDS = [1, 2, 3];

/** A menu for trying out later parts of the game without playing up to them. */
export class TestMenu {
  /** As last chosen here. */
  speed = 1;
  private readonly wave: HTMLInputElement;
  private readonly most: HTMLElement;
  private readonly body: HTMLElement;
  private readonly picture: HTMLElement;
  private readonly who: HTMLElement;

  constructor(private readonly root: HTMLElement, heroId: number, send: Send, private readonly renderer: Renderer, chooseHero: () => void, setSpeed: (times: number) => void) {
    const head = make('div', 'head', root);
    this.who = make('span', 'who', head);
    const open = make('button', 'open', head, 'Dev menu');
    const body = make('div', 'body', root);
    this.body = body;
    const show = (on: boolean) => {
      body.hidden = !on;
      open.setAttribute('aria-expanded', String(on));
    };
    show(false);
    open.addEventListener('click', () => {
      open.blur();
      show(body.hidden !== false);
    });

    const again = make('button', '', body, 'Choose another hero');
    again.addEventListener('click', () => {
      again.blur();
      chooseHero();
    });

    const pace = make('div', 'line', body);
    make('span', '', pace, 'Speed');
    const speeds = SPEEDS.map((times) => {
      const button = make('button', '', pace, `x${times}`);
      const choose = () => {
        this.speed = times;
        setSpeed(times);
        speeds.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      };
      button.addEventListener('click', () => {
        button.blur();
        choose();
      });
      button.setAttribute('aria-pressed', String(times === 1));
      return button;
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

    const drawing = make('div', 'line', body);
    make('span', '', drawing, 'Picture');
    for (const [name, way] of [['Automatic', 'automatic'], ['Finer', 'finer'], ['Simpler', 'simpler']] as const) {
      const button = make('button', '', drawing, name);
      button.addEventListener('click', () => {
        button.blur();
        renderer.choosePicture(way);
      });
    }
    this.picture = make('p', '', body);
  }

  /** In a game with others the menu is the host's alone. */
  update(world: World, type: HeroTypeId, speed: number, guest: boolean): void {
    this.root.classList.toggle('guest', guest);
    setText(this.who, `${HEROES[type].name}${speed > 1 ? `, x${speed}` : ''}`);
    if (guest) return;
    if (this.body.hidden) return;
    const { pace, card } = this.renderer;
    const alone = /swiftshader|llvmpipe|basic render|software/i.test(card) ? ' The browser is drawing without a graphics card: turn on hardware acceleration in its settings.' : '';
    setText(this.picture, `${Math.round(pace.rate)} frames a second. Step ${pace.step + 1} of ${pace.steps}, ${pace.automatic ? 'automatic' : 'chosen by hand'}. ${card}.${alone}`);
    this.wave.max = String(world.waves.length);
    setText(this.most, `of ${world.waves.length}`);
  }
}
