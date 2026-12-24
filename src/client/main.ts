import { makeFrame } from './frame';
import type { Point } from '../data/level';
import { ABILITIES, type Ability } from '../data/abilities';
import { HELPER } from '../data/helper';
import { ITEM_SLOTS, type OnHit } from '../data/items';
import { experienceForNextLevel } from '../data/levelling';
import { HEROES, type HeroTypeId } from '../data/units';
import { abilityIn, castPoint, whyNotCast } from '../rules/abilities';
import { distance } from '../rules/geometry';
import { heroStats } from '../rules/stats';
import { createWorld, TICKS_PER_SECOND, type Command } from '../rules/world';
import { whyNotHelp } from '../rules/helper';
import { activeOnHit, itemOf, shopNear } from '../rules/items';
import { padUnder, reachable, step } from '../rules/step';
import { HelperBar } from './helperbar';
import { Input, type Caster } from './input';
import { Minimap } from './minimap';
import { AbilityBar, AttributePanel, buildHeroChoice, setText } from './panel';
import { Renderer, type AimPreview } from './render';
import { MODEL_IDS } from './scene/models';
import { describeOnHit, ItemBar, ShopPanel } from './shop';
import { PurseWatcher, SoundPlayer } from './sound';
import { SoundControl } from './soundcontrol';
import { TestMenu } from './testmenu';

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
  manaFill: element('mana-fill'),
  manaText: element('mana-text'),
  hint: element('hint'),
  choose: element('choose'),
  ready: element('ready'),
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
/** How many times as fast as usual the game runs. Only the dev menu changes it. */
let speed = 1;
const sound = new SoundPlayer();
const purse = new PurseWatcher();
const renderer = startRenderer();
const minimap = new Minimap(element('minimap') as HTMLCanvasElement);
const shop = new ShopPanel(element('shop'), element('shop-gold'), element('shop-tabs'), element('goods'), HERO_ID, send);
const testMenu = new TestMenu(element('test'), HERO_ID, send, renderer, chooseHero, (times) => (speed = times));
const itemBar = new ItemBar(element('items'), ITEM_SLOTS, HERO_ID, send);

function startRenderer(): Renderer {
  try {
    return new Renderer(canvas, element('overlay') as HTMLCanvasElement);
  } catch (error) {
    ui.choose.textContent =
      'This game needs 3D graphics (WebGL), which this browser has turned off or does not have. Try another browser, or turn on hardware acceleration in its settings.';
    throw error;
  }
}

let waiting: Command[] = [];
let paused = false;
/** The game waits while a hero is being chosen. */
let choosing = true;
let hintUntil = 0;
/** The direction last sent to the rules. */
let steered = { dx: 0, dy: 0 };
let chosenCaster: Caster = 'hero';
/** The ability button last clicked, which keeps a held ability going without its key. */
let clickedSlot: number | null = null;
let unspent = 0;
let lastFrame = performance.now();

const alpha = () => unspent / TICK_SECONDS;

const input = new Input(canvas, {
  heroId: HERO_ID,
  toMap: (e) => renderer.toMap(e),
  monsterAt: (mouse) => renderer.monsterAt(world, mouse, alpha()),
  send,
  activeCaster,
  switchCaster() {
    chosenCaster = activeCaster() === 'hero' ? 'helper' : 'hero';
  },
  useAbility(who, slot) {
    if (!accepting()) return false;
    const hero = myHero();
    const problem =
      who === 'helper'
        ? whyNotHelp(hero, slot)
        : hero.respawnIn > 0
          ? 'Your hero is dead'
          : whyNotCast(hero, slot);
    if (problem) {
      showHint(problem);
      return false;
    }
    if (who === 'helper') {
      if (HELPER.spells[slot]!.aimed) return true;
      send({ type: 'helperCast', heroId: HERO_ID, slot, x: 0, y: 0 });
    } else {
      if (abilityIn(hero, slot)!.ability.castRange !== undefined) return true;
      send({ type: 'cast', heroId: HERO_ID, slot, x: 0, y: 0 });
    }
    return false;
  },
  click(mouse) {
    const stock = renderer.shopAt(mouse);
    if (stock && !choosing && world.status === 'playing') shop.toggle(true, stock);
  },
  monsterFor,
  missed: () => showHint('Point at a monster'),
  zoom: (notches) => renderer.zoomBy(notches),
  toggleShop,
  closeShop: () => shop.toggle(false),
  togglePause() {
    if (world.status === 'playing' && !choosing) paused = !paused;
  },
  toggleStats: () => attributePanel.toggle(),
  toggleSound: () => soundControl.toggle(),
});

const abilityBar = new AbilityBar(
  element('abilities'),
  (slot) => {
    // With the mouse, one click starts a held ability and another ends it.
    if (myHero().holding?.slot === slot) return send({ type: 'letGo', heroId: HERO_ID });
    clickedSlot = slot;
    input.pressAbility('hero', slot);
  },
  (slot) => send({ type: 'learn', heroId: HERO_ID, slot }),
);
const attributePanel = new AttributePanel(element('attributes'), (hero) => {
  const id = activeOnHit(hero);
  const onHit: OnHit = (id && itemOf(id).onHit) || {};
  return { leech: onHit.leech ?? 0, text: describeOnHit(onHit).replace('On hit: ', '') };
});
const soundControl = new SoundControl(element('sound'), sound);
const helperBar = new HelperBar(element('helper'), (slot) => input.pressAbility('helper', slot));

element('minimap').addEventListener('pointerdown', (e) => {
  window.focus();
  if (e.button === 0 && input.aim !== null) input.aimAt(minimap.toMap(e, world.level));
});

// Shaping the figures takes a few seconds in all, so it is done one at a time while the player reads.
interface Job {
  run: () => void;
  /** Only needed to play as this hero. */
  hero?: HeroTypeId;
}
let gettingReady: Job[] = [];
let jobs = 0;
/** The hero picked before everything was ready. */
let wanted: HeroTypeId | null = null;

/** What must be done before the game can start as the hero that was picked. */
const needed = () => gettingReady.filter(({ hero }) => !wanted || !hero || hero === wanted);

function getReady(): void {
  // The rest of the faces can wait until the choice screen is next open.
  if (choosing) {
    const [job] = needed();
    gettingReady = gettingReady.filter((other) => other !== job);
    job?.run();
    showReady();
    if (wanted && needed().length === 0) startGame(wanted);
  }
  if (gettingReady.length > 0) setTimeout(getReady, choosing ? 30 : 500);
}

function showReady(): void {
  const percent = Math.floor((1 - needed().length / jobs) * 100);
  setText(ui.ready, `${wanted ? `Starting as ${HEROES[wanted].name} when the figures are ready` : 'Getting the figures ready'}: ${percent}%`);
  ui.ready.hidden = needed().length === 0;
}

buildHeroChoice(element('heroes'), (canvas, type) => gettingReady.push({ hero: type, run: () => renderer.portrait(canvas, type) }), startGame);
gettingReady.push({ run: () => makeFrame(document.querySelector('footer')!) });
// Drawn once behind the choice screen, which gets everything else ready.
gettingReady.push({ run: () => draw(0) });
for (const id of MODEL_IDS) {
  if (id in HEROES || id === 'helper') continue;
  const owner = (Object.keys(HEROES) as HeroTypeId[]).find((type) =>
    HEROES[type].abilities.some((ability) => (ABILITIES[ability] as Ability).form?.model === id),
  );
  gettingReady.push({ hero: owner, run: () => renderer.prepare(id) });
}
jobs = gettingReady.length;
showReady();
setTimeout(getReady, 60);
abilityBar.build(HEROES[myHero().type].abilities);

/** Back to the choice screen. The game now under way ends when a hero is picked. */
function chooseHero(): void {
  choosing = true;
  ui.choose.hidden = false;
  showReady();
}
ui.restart.addEventListener('click', chooseHero);

function startGame(type: HeroTypeId): void {
  wanted = type;
  // Starting sooner would make the game stop and start while figures are made.
  if (needed().length > 0) return showReady();
  wanted = null;
  world = createWorld(Date.now(), undefined, undefined, type);
  renderer.reset();
  purse.reset();
  abilityBar.build(HEROES[type].abilities);
  input.cancelAim();
  shop.toggle(false);
  steered = { dx: 0, dy: 0 };
  chosenCaster = 'hero';
  waiting = [];
  unspent = 0;
  paused = false;
  clickedSlot = null;
  choosing = false;
  ui.choose.hidden = true;
  ui.end.hidden = true;
}

function toggleShop(): void {
  if (!choosing && world.status === 'playing') shop.toggle(undefined, shopNear(world, myHero())?.stock);
}
element('shop-button').addEventListener('click', () => {
  element('shop-button').blur();
  toggleShop();
});

/** While the hero is dead its keys are no use, so they go to the helper. */
function activeCaster(): Caster {
  return myHero().respawnIn > 0 ? 'helper' : chosenCaster;
}

function accepting(): boolean {
  return !paused && !choosing && world.status === 'playing';
}

function send(command: Command): void {
  if (!accepting()) return;
  const worksWhileDead = command.type === 'learn' || command.type === 'helperCast' || command.type.startsWith('test');
  if (myHero().respawnIn > 0 && !worksWhileDead) return;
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
}

/** Tells the rules when the movement keys change, or when a held key should take over again. */
function sendSteering(): void {
  const hero = myHero();
  if (!accepting() || hero.respawnIn > 0) return;
  const { dx, dy } = input.steering;
  const changed = dx !== steered.dx || dy !== steered.dy;
  const waitingToMove = (dx !== 0 || dy !== 0) && hero.order.type === 'idle';
  if (!changed && !waitingToMove) return;
  steered = { dx, dy };
  send({ type: 'steer', heroId: HERO_ID, dx, dy });
}

/** Ends a held ability once its key is up. */
function sendLetGo(): void {
  const { holding } = myHero();
  if (!holding) return;
  if (input.isHeld(holding.slot)) clickedSlot = null;
  else if (clickedSlot !== holding.slot) send({ type: 'letGo', heroId: HERO_ID });
}

function showHint(text: string): void {
  sound.play('refused');
  setText(ui.hint, text);
  hintUntil = performance.now() + 1500;
}

/** Near enough to a monster for a click beside it to mean that one. */
const CLOSE_CLICK = 60;

/** The monster an ability aimed at one would go to: the one under the mouse, or else the nearest to it. */
function monsterFor(slot: number, hovered: number | null, at: Point): number | null | undefined {
  if (!abilityIn(myHero(), slot)?.ability.single) return undefined;
  if (hovered !== null) return hovered;
  const [nearest] = world.monsters
    .map((m) => ({ id: m.id, away: distance(m, at) }))
    .filter(({ away }) => away <= CLOSE_CLICK)
    .sort((a, b) => a.away - b.away);
  return nearest?.id ?? null;
}

/** The circle to show while choosing where to cast. */
function aimPreview(): AimPreview | null {
  const at = input.pointer;
  const helperSlot = input.aimedSlot('helper');
  if (helperSlot !== null) {
    return { heroId: HERO_ID, range: null, radius: HELPER.spells[helperSlot]!.radius ?? 0, at };
  }
  const slot = input.aimedSlot('hero');
  const found = slot === null ? undefined : abilityIn(myHero(), slot);
  if (!found || myHero().respawnIn > 0) return null;
  const { ability } = found;
  const { castRange = 0, radius = 26, line, cone } = ability;
  const targetId = at ? monsterFor(slot!, input.hovered, at) : undefined;
  if (ability.single) return { heroId: HERO_ID, range: castRange, radius: 0, at: null, targetId: targetId ?? undefined };
  // Lines, cones and dashes only take the direction, so this shows where they really end.
  return { heroId: HERO_ID, range: castRange, radius: line || cone ? 0 : radius, at: at && castPoint(world, myHero(), ability, at), strip: line?.width, cone: cone?.degrees };
}

function myHero() {
  return world.heroes.find((h) => h.id === HERO_ID)!;
}

function frame(now: number): void {
  const dt = paused || choosing ? 0 : Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - lastFrame) / 1000)) * speed;
  lastFrame = now;
  unspent += dt;
  while (unspent >= TICK_SECONDS) {
    unspent -= TICK_SECONDS;
    sendSteering();
    sendLetGo();
    renderer.beforeTick(world);
    const events = step(world, waiting);
    waiting = [];
    renderer.afterTick(world, events);
    sound.hear(world, events, HERO_ID);
    purse.trading = shop.open;
    purse.check(world, HERO_ID, sound);
    if (events.some((e) => e.type === 'noTarget')) showHint('No monster there');
    if (events.some((e) => e.type === 'gameOver')) showEnd();
  }
  sound.setWeather(!paused && !choosing);
  // Nothing shows behind the choice screen.
  if (!choosing) draw(dt);
  requestAnimationFrame(frame);
}

function draw(dt: number): void {
  renderer.draw(world, alpha(), dt, input.hovered, aimPreview());
  minimap.draw(world, renderer.view());
  updateText();
}

function updateText(): void {
  const hero = myHero();
  const { health, mana, fury } = heroStats(hero);
  const needed = experienceForNextLevel(hero.level);
  setText(ui.lives, String(world.lives));
  setText(ui.wave, `${world.wave} of ${world.waves.length}`);
  setText(ui.next, nextWaveText());
  setText(ui.kills, String(world.kills));
  setText(ui.gold, String(Math.floor(hero.gold)));
  setText(ui.time, clock());
  const shield = hero.shield > 0 ? ` + ${hero.shield} shield` : '';
  setText(ui.healthText, `HP ${Math.ceil(hero.health)} / ${health}${shield}`);
  setText(ui.manaText, `${fury ? 'Fury' : 'MP'} ${Math.floor(hero.mana)} / ${mana}`);
  ui.manaFill.classList.toggle('fury', fury !== undefined);
  ui.manaFill.style.transform = `scaleX(${hero.mana / mana})`;
  const active = activeCaster();
  abilityBar.update(hero, input.aimedSlot('hero'));
  element('abilities').classList.toggle('idle', active === 'helper');
  helperBar.update(world, hero, active === 'helper', input.aimedSlot('helper'));
  ui.hint.hidden = performance.now() > hintUntil;
  ui.healthFill.style.transform = `scaleX(${hero.health / health})`;
  setText(ui.experienceText, `Level ${hero.level}, ${hero.experience} / ${needed}`);
  ui.experienceFill.style.transform = `scaleX(${hero.experience / needed})`;
  attributePanel.update(hero);
  shop.update(world, hero);
  testMenu.update(world);
  itemBar.update(world, hero, shop.open);
  element('shop-button').classList.toggle('near', shopNear(world, hero) !== null);
  if (performance.now() > hintUntil && hero.respawnIn === 0 && padUnder(world, hero)) {
    setText(ui.hint, 'Press Space to teleport');
    ui.hint.hidden = false;
  }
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
  shop.toggle(false);
  const hero = myHero();
  const won = world.status === 'won';
  setText(ui.endTitle, won ? 'You held out' : 'The goal has fallen');
  setText(
    ui.endText,
    won
      ? `All ${world.waves.length} waves beaten with ${world.lives} lives left.`
      : `You lost your last life in wave ${world.wave} of ${world.waves.length}.`,
  );
  const facts = { Hero: HEROES[hero.type].name, Time: clock(), Kills: world.kills, Leaks: world.leaks, Level: hero.level, Deaths: hero.deaths };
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

// Lets automated browser checks see the game state. Left out of builds.
if (import.meta.env.DEV) Object.assign(window, { game: { world: () => world, renderer } });

requestAnimationFrame(frame);
