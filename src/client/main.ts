import { HEROES } from '../data/units';
import { reachable, step } from '../rules/step';
import { createWorld, TICKS_PER_SECOND, type Command } from '../rules/world';
import { listenForInput } from './input';
import { Renderer } from './render';

const TICK_SECONDS = 1 / TICKS_PER_SECOND;
/** After a stall (such as a hidden tab), skip ahead rather than catching up. */
const MAX_FRAME_SECONDS = 0.25;
const HERO_ID = 1;

const element = (id: string) => document.getElementById(id)!;
const canvas = element('game') as HTMLCanvasElement;
const ui = {
  kills: element('kills'),
  leaks: element('leaks'),
  time: element('time'),
  healthFill: element('health-fill'),
  healthText: element('health-text'),
  notice: element('notice'),
};

// The seed is chosen out here; inside the rules everything follows from it.
const world = createWorld(Date.now());
const renderer = new Renderer(canvas);
let waiting: Command[] = [];
let paused = false;
let unspent = 0;
let lastFrame = performance.now();

const alpha = () => unspent / TICK_SECONDS;

const input = listenForInput(canvas, {
  heroId: HERO_ID,
  toMap: (e) => renderer.toMap(e),
  monsterAt: (p) => renderer.monsterAt(world, p, alpha()),
  send(command) {
    if (paused || myHero().respawnIn > 0) return;
    waiting.push(command);
    if (command.type === 'move' || command.type === 'attackMove') {
      // Marks where the hero will really go, which differs for a click on a wall.
      const spot = reachable(world, HEROES[myHero().type].radius, command);
      renderer.mark(command.type === 'move' ? 'moveMark' : 'attackMark', spot);
    }
    if (command.type === 'attack') {
      const target = world.monsters.find((m) => m.id === command.targetId);
      if (target) renderer.mark('attackMark', target);
    }
  },
  togglePause: () => (paused = !paused),
});

function myHero() {
  return world.heroes.find((h) => h.id === HERO_ID)!;
}

function frame(now: number): void {
  const dt = paused ? 0 : Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  unspent += dt;
  while (unspent >= TICK_SECONDS) {
    unspent -= TICK_SECONDS;
    renderer.beforeTick(world);
    const events = step(world, waiting);
    waiting = [];
    renderer.afterTick(world, events);
  }
  const hovered = input.pointer && renderer.monsterAt(world, input.pointer, alpha());
  renderer.draw(world, alpha(), dt, hovered);
  updateText();
  requestAnimationFrame(frame);
}

function updateText(): void {
  const hero = myHero();
  const full = HEROES[hero.type].health;
  const seconds = Math.floor(world.tick / TICKS_PER_SECOND);
  setText(ui.kills, String(world.kills));
  setText(ui.leaks, String(world.leaks));
  setText(ui.time, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
  setText(ui.healthText, `${hero.health} / ${full}`);
  ui.healthFill.style.transform = `scaleX(${hero.health / full})`;
  const back = Math.ceil(hero.respawnIn / TICKS_PER_SECOND);
  const notice = paused ? 'Paused. Press P to carry on.' : back > 0 ? `Back in ${back}` : '';
  setText(ui.notice, notice);
  ui.notice.hidden = notice === '';
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

// Lets automated browser checks see the game state. Left out of builds.
if (import.meta.env.DEV) Object.assign(window, { game: { world, renderer } });

requestAnimationFrame(frame);
