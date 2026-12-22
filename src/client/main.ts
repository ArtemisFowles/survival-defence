import { experienceForNextLevel } from '../data/levelling';
import { HEROES } from '../data/units';
import { reachable, step } from '../rules/step';
import { heroStats } from '../rules/stats';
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
  lives: element('lives'),
  wave: element('wave'),
  next: element('next'),
  kills: element('kills'),
  gold: element('gold'),
  time: element('time'),
  level: element('level'),
  healthFill: element('health-fill'),
  healthText: element('health-text'),
  experienceFill: element('experience-fill'),
  experienceText: element('experience-text'),
  notice: element('notice'),
  end: element('end'),
  endTitle: element('end-title'),
  endText: element('end-text'),
  endFacts: element('end-facts'),
  restart: element('restart'),
};

// The seed is chosen out here; inside the rules everything follows from it.
let world = createWorld(Date.now());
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
    if (paused || world.status !== 'playing' || myHero().respawnIn > 0) return;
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
  togglePause() {
    if (world.status === 'playing') paused = !paused;
  },
});

ui.restart.addEventListener('click', () => {
  world = createWorld(Date.now());
  renderer.reset();
  waiting = [];
  unspent = 0;
  ui.end.hidden = true;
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
    if (events.some((e) => e.type === 'gameOver')) showEnd();
  }
  const hovered = input.pointer && renderer.monsterAt(world, input.pointer, alpha());
  renderer.draw(world, alpha(), dt, hovered);
  updateText();
  requestAnimationFrame(frame);
}

function updateText(): void {
  const hero = myHero();
  const { health } = heroStats(hero);
  const needed = experienceForNextLevel(hero.level);
  setText(ui.lives, String(world.lives));
  setText(ui.wave, `${world.wave} of ${world.waves.length}`);
  setText(ui.next, nextWaveText());
  setText(ui.kills, String(world.kills));
  setText(ui.gold, String(hero.gold));
  setText(ui.time, clock());
  setText(ui.level, `Level ${hero.level}`);
  setText(ui.healthText, `${hero.health} / ${health}`);
  ui.healthFill.style.transform = `scaleX(${hero.health / health})`;
  setText(ui.experienceText, `${hero.experience} / ${needed} exp`);
  ui.experienceFill.style.transform = `scaleX(${hero.experience / needed})`;
  const back = Math.ceil(hero.respawnIn / TICKS_PER_SECOND);
  const notice = paused ? 'Paused. Press P to carry on.' : back > 0 ? `Back in ${back}` : '';
  setText(ui.notice, notice);
  ui.notice.hidden = notice === '' || world.status !== 'playing';
}

function nextWaveText(): string {
  if (world.toSpawn.length > 0) return `${world.toSpawn.length} still to come`;
  if (world.wave === world.waves.length) return `Last ${world.monsters.length}`;
  return `Next wave in ${Math.ceil(world.nextSpawnIn / TICKS_PER_SECOND)}`;
}

function clock(): string {
  const seconds = Math.floor(world.tick / TICKS_PER_SECOND);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function showEnd(): void {
  const hero = myHero();
  const won = world.status === 'won';
  setText(ui.endTitle, won ? 'You held out' : 'The goal has fallen');
  setText(
    ui.endText,
    won
      ? `All ${world.waves.length} waves beaten with ${world.lives} lives left.`
      : `You lost your last life in wave ${world.wave} of ${world.waves.length}.`,
  );
  const facts = { Time: clock(), Kills: world.kills, Leaks: world.leaks, Level: hero.level, Deaths: hero.deaths };
  ui.endFacts.replaceChildren(
    ...Object.entries(facts).map(([label, value]) => {
      const pair = document.createElement('div');
      for (const [tag, text] of [['dt', label], ['dd', String(value)]] as const) {
        const el = document.createElement(tag);
        el.textContent = text;
        pair.append(el);
      }
      return pair;
    }),
  );
  ui.end.hidden = false;
  ui.restart.focus();
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

// Lets automated browser checks see the game state. Left out of builds.
if (import.meta.env.DEV) Object.assign(window, { game: { world: () => world, renderer } });

requestAnimationFrame(frame);
