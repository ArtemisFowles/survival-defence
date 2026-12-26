import { makeFrame } from './frame';
import type { Point } from '../data/level';
import { ABILITIES } from '../data/abilities';
import { HELPER } from '../data/helper';
import { ITEM_SLOTS, ITEMS, type OnHit } from '../data/items';
import { experienceForNextLevel } from '../data/levelling';
import { HEROES, type HeroTypeId, type MonsterTypeId } from '../data/units';
import { abilityIn, beamOf, canSend, castPoint, whyNotCast } from '../rules/abilities';
import { distance } from '../rules/geometry';
import { heroStats } from '../rules/stats';
import { createWorld, TICKS_PER_SECOND, type Command, type GameEvent, type World } from '../rules/world';
import { knock, openDoor, type Door } from '../net/peers';
import { GuestSession, HostSession, type Hooks, type Session } from '../net/session';
import { Bot, GUARDS } from './bot';
import { Chat } from './chat';
import { HERO_COLOURS } from './herocolours';
import { Guide } from './guide';
import { startHeartbeat } from './heartbeat';
import { LoadingScreen } from './loading';
import { Lobby, StartScreen, TeamPanel } from './lobby';
import { whyNotHelp } from '../rules/helper';
import { activeOnHit, itemOf, shopNear } from '../rules/items';
import { padUnder, reachable, step } from '../rules/step';
import { HelperBar } from './helperbar';
import { ABILITY_KEYS, Input, ULTIMATE_KEY, type Caster } from './input';
import { DamageMeter, short } from './meter';
import { Minimap } from './minimap';
import { AbilityBar, AttributePanel, buildHeroChoice, describeUnderWay, make, seatName, setText } from './panel';
import { Renderer, type AimPreview } from './render';
import { titleOf } from './scene/dress';
import { MODEL_IDS } from './scene/models';
import { describeOnHit, ItemBar, ShopPanel } from './shop';
import { PurseWatcher, SoundPlayer } from './sound';
import { SoundControl } from './soundcontrol';
import { TestMenu } from './testmenu';
import { autoAim, autoHelp, beamAim } from './autoaim';
import { byFinger, Touch } from './touch';

/** Put in by the build. */
declare const VERSION: string;

const TICK_SECONDS = 1 / TICKS_PER_SECOND;
/** After a stall (such as a hidden tab), skip ahead rather than catching up. */
const MAX_FRAME_SECONDS = 0.25;
/** The host of a game must not lose time, as everyone waits for it, but a long stall is still not worth catching up. */
const MAX_FRAME_SECONDS_TOGETHER = 1;
/** Ticks before an order that the game has not yet shown a result of is sent again. A guest's take a while. */
const ASK_AGAIN = 12;
/** Ticks between two turns of a beam in a game with others, to spare the line. */
const AIM_EVERY = 2;

const element = (id: string) => document.getElementById(id)!;
const canvas = element('game') as HTMLCanvasElement;
const ui = {
  explain: element('explain'),
  read: element('read'),
  explainName: element('explain').querySelector('b')!,
  explainText: element('explain').querySelector('p')!,
  explainTime: element('explain').querySelector('small')!,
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
  healthFill: element('health-fill'),
  healthText: element('health-text'),
  experienceFill: element('experience-fill'),
  experienceText: element('experience-text'),
  notice: element('notice'),
  news: element('news'),
  end: element('end'),
  endTitle: element('end-title'),
  endText: element('end-text'),
  endFacts: element('end-facts'),
  restart: element('restart') as HTMLButtonElement,
  endWait: element('end-wait'),
};

// The seed is chosen out here; inside the rules everything follows from it.
let world = createWorld(Date.now());
/** The hero of the player at this screen. */
let me = 1;
/** The game with others, if this is one, and how they come in. */
let session: Session | null = null;
let door: Door | null = null;
let code = '';
let names: ReadonlyMap<number, string> = new Map();
/** Heroes picked for bots, which only come along when playing alone, and those now playing. */
const botHeroes: HeroTypeId[] = [];
let bots: Bot[] = [];
/** How many times as fast as usual the game runs. Only the dev menu changes it. */
let speed = 1;
const sound = new SoundPlayer();
const purse = new PurseWatcher();
const renderer = startRenderer();
const minimap = new Minimap(element('minimap') as HTMLCanvasElement);
const meter = new DamageMeter(element('meter'));
const shop = new ShopPanel(element('shop'), element('shop-gold'), element('shop-tabs'), element('goods'), me, send);
const testMenu = new TestMenu(element('test'), me, send, renderer, chooseAgain, (times) => (session?.isHost ? session.setPace({ speed: times }) : (speed = times)));
const itemBar = new ItemBar(element('items'), ITEM_SLOTS, me, send);

function startRenderer(): Renderer {
  try {
    return new Renderer(canvas, element('overlay') as HTMLCanvasElement, byFinger());
  } catch (error) {
    element('loading').textContent =
      'This game needs 3D graphics (WebGL), which this browser has turned off or does not have. Try another browser, or turn on hardware acceleration in its settings.';
    throw error;
  }
}

let waiting: Command[] = [];
let paused = false;
/** The game waits while a hero is being chosen, and on the start screen. */
let choosing = true;
let hintUntil = 0;
/** The direction last sent to the rules. */
let steered = { dx: 0, dy: 0 };
/** Ticks since steering, and letting go, were last sent. */
let sinceSteered = 0;
let sinceLetGo = 0;
/** Movement keys pressed before the last beam began. One still held from then does not end it. */
let stepsBefore = 0;
/** The direction last sent for a beam, and ticks since. */
let aimed = 0;
let sinceAimed = 0;
let chosenCaster: Caster = 'hero';
/** The ability button last clicked, which keeps a held ability going without its key. */
let clickedSlot: number | null = null;
let unspent = 0;
let lastFrame = performance.now();

const alpha = () => unspent / TICK_SECONDS;

/** On a phone a fingertip covers this much more than the monster under it, in map units. */
const FINGERTIP = 26;
/** Following a finger this close to the hero would only make it fidget. */
const UNDER_FINGER = 24;

const touch = new Touch(canvas, {
  press(at) {
    if (input.pinging && !paused) {
      input.aimAt(renderer.toMap(at));
      return true;
    }
    if (paused) {
      togglePause();
      return true;
    }
    const stall = renderer.shopAt(at);
    if (stall && !choosing && shopNear(world, myHero())?.stock === stall.stock) {
      if (world.status === 'playing') shop.toggle(true, stall.stock, stall.wares);
      return true;
    }
    if (myHero().holding?.beam) return false; // The finger turns it.
    const targetId = renderer.monsterAt(world, at, alpha(), FINGERTIP);
    if (targetId !== null) send({ type: 'attack', heroId: me, targetId });
    else send({ type: 'move', heroId: me, ...renderer.toMap(at) });
    return targetId !== null;
  },
  follow(at) {
    if (myHero().holding?.beam) return;
    const to = renderer.toMap(at);
    if (distance(to, myHero()) > UNDER_FINGER) send({ type: 'move', heroId: me, ...to }, false);
  },
  zoom: (notches) => renderer.zoomBy(notches),
  pan: (from, to) => !choosing && renderer.dragMap(from, to),
  read(about) {
    ui.read.hidden = !about;
    ui.read.replaceChildren(...(about ? [...about.childNodes].map((node) => node.cloneNode(true)) : []));
  },
  changed(on) {
    document.body.classList.toggle('touch', on);
    renderer.setSmall(on);
    input.cancelAim();
    showPanel('');
  },
});

/** What is open beside the buttons on a phone: 'helper', 'items', 'stats' or nothing. */
function showPanel(name: string): void {
  document.body.dataset.panel = name;
  for (const button of document.querySelectorAll<HTMLElement>('#touch [data-opens]')) button.setAttribute('aria-pressed', String(button.dataset.opens === name));
  attributePanel.toggle(name === 'stats');
}

/** Casts at the place worth most, as there is no mouse to point with. */
function castByTouch(who: Caster, slot: number): void {
  const aimed = who === 'helper' ? autoHelp(world, myHero(), slot) : autoAim(world, myHero(), slot);
  if ('problem' in aimed) return showHint(aimed.problem);
  const { at, targetId } = aimed;
  if (who === 'helper') send({ type: 'helperCast', heroId: me, slot, ...at });
  else send({ type: 'cast', heroId: me, slot, ...at, ...(targetId !== undefined && { targetId }) });
}

function togglePause(): void {
  if (world.status !== 'playing' || choosing) return;
  if (!session) paused = !paused;
  else if (session.isHost) session.setPace({ paused: !paused });
  else showHint('Only the host can pause');
}

/** Every bot, then each of several by itself, then none. */
function nextPing(): void {
  if (!accepting()) return;
  // With others it only points out a place.
  if (session) return aimPing(input.pinging ? null : []);
  if (bots.length === 0) return;
  const all = bots.map((bot) => bot.heroId);
  const choices = all.length > 1 ? [all, ...all.map((id) => [id])] : [all];
  const now = input.pinging?.join();
  aimPing(choices[now === undefined ? 0 : choices.findIndex((ids) => ids.join() === now) + 1] ?? null);
}

/** On a phone, beside the abilities, with a description for whoever holds it. */
function showPingButton(): void {
  const box = element('touch-ping');
  const about = session ? 'ping' : bots.length > 0 ? `bots${bots.length}` : '';
  box.hidden = !about;
  box.classList.toggle('coming', input.pinging !== null);
  if (box.dataset.about === about) return;
  box.dataset.about = about;
  const tip = box.querySelector<HTMLElement>('.tip')!;
  tip.replaceChildren();
  if (!about) return;
  make('b', '', tip, session ? 'Ping' : 'Send bots');
  if (session) make('p', '', tip, 'Tap this, then the ground or the small map, to point out a place to the others for a few seconds.');
  else {
    make('p', '', tip, `Tap this, then the ground or the small map. Your ${bots.length > 1 ? 'bots guard' : 'bot guards'} that place until sent elsewhere.`);
    if (bots.length > 1) make('p', '', tip, 'Tap it again to pick just one of them, and once more for the other.');
    make('div', '', tip, 'Without orders they hold the junction at the top of the map. Send them there to free them again.');
  }
}
element('touch-ping').querySelector('button')!.addEventListener('click', nextPing);

function aimPing(ids: readonly number[] | null): void {
  if (!accepting()) return;
  input.aimPing(ids);
  if (!ids) hintUntil = 0;
  else say(`${touch.on ? 'Tap' : 'Click'} the place ${ids.length === 0 ? 'to point out' : ids.length > 1 ? 'your bots are to guard' : `${names.get(ids[0]!)} is to guard`}`, 4000);
}

/** Sends bots to guard a place, until they are sent elsewhere. */
function ping(ids: readonly number[], at: Point): void {
  if (!accepting()) return;
  const spot = reachable(world, 17, at);
  hintUntil = 0;
  if (session) return session.ping(spot);
  for (const bot of bots) if (ids.includes(bot.heroId)) bot.guard(world, spot);
  // In the colour of the one that is sent, or of the player for both.
  showPing(ids.length === 1 ? ids[0]! : me, spot);
}

function showPing(heroId: number, at: Point): void {
  const hero = world.heroes.find((h) => h.id === heroId);
  if (!hero || choosing) return;
  renderer.ping(at, HERO_COLOURS[hero.type], names.get(heroId) ?? 'You');
  sound.play('ping');
}

/** Back to the hero, or free to look elsewhere. */
function toggleCamera(): void {
  if (choosing) return;
  renderer.lockCamera(!renderer.locked);
}
element('camera').addEventListener('click', () => {
  element('camera').blur();
  toggleCamera();
});

const input = new Input(canvas, {
  touching: () => touch.on,
  heroId: me, // Replaced by the right one as commands are sent.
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
    const sending = who === 'hero' && canSend(world, hero, slot);
    const problem = sending
      ? null
      : who === 'helper'
        ? whyNotHelp(hero, slot)
        : hero.respawnIn > 0
          ? 'Your hero is dead'
          : whyNotCast(hero, slot);
    if (problem) {
      showHint(problem);
      return false;
    }
    if (touch.on) {
      castByTouch(who, slot);
      return false;
    }
    if (who === 'helper') {
      if (HELPER.spells[slot]!.aimed) return true;
      send({ type: 'helperCast', heroId: me, slot, x: 0, y: 0 });
    } else {
      const { ability } = abilityIn(hero, slot)!;
      if (ability.beam) {
        // Starts at once towards the mouse, and follows it from then on.
        stepsBefore = input.steps;
        const at = input.pointingTo ?? beamAim(world, hero, ability) ?? { x: hero.x + 1, y: hero.y };
        send({ type: 'cast', heroId: me, slot, x: at.x, y: at.y });
        return false;
      }
      if (ability.castRange !== undefined) return true;
      send({ type: 'cast', heroId: me, slot, x: 0, y: 0 });
    }
    return false;
  },
  click(mouse) {
    const stall = renderer.shopAt(mouse);
    if (stall && !choosing && world.status === 'playing') shop.toggle(true, stall.stock, stall.wares);
  },
  monsterFor,
  missed: () => showHint('Point at a monster'),
  zoom: (notches) => renderer.zoomBy(notches),
  toggleShop,
  closeShop: () => shop.toggle(false),
  togglePause,
  toggleStats: () => attributePanel.toggle(),
  toggleCamera,
  nextPing,
  ping,
  wrongKey: () => accepting() && showHint(`Press ${ULTIMATE_KEY} to improve ${ABILITY_KEYS[3]}`),
  toggleSound: () => soundControl.toggle(),
});

const abilityBar = new AbilityBar(
  element('abilities'),
  (slot) => {
    // One click or tap starts a held ability and another ends it. With a mouse a beam is ended by moving instead,
    // but on a phone there are no movement keys, and the ground is for turning it.
    const { holding } = myHero();
    if (holding?.slot === slot && (touch.on || !holding.beam)) return send({ type: 'letGo', heroId: me });
    clickedSlot = slot;
    input.pressAbility('hero', slot);
  },
  (slot) => send({ type: 'learn', heroId: me, slot }),
);
const attributePanel = new AttributePanel(element('attributes'), (hero) => {
  const id = activeOnHit(hero);
  const onHit: OnHit = (id && itemOf(id).onHit) || {};
  return { leech: onHit.leech ?? 0, text: describeOnHit(onHit).replace('On hit: ', '') };
});
const soundControl = new SoundControl(element('sound'), sound);
const helperBar = new HelperBar(element('helper'), (slot) => input.pressAbility('helper', slot));

/** The tap that chose a place on the small map does not also change its size. */
let aimedOnMinimap = false;
element('minimap').addEventListener('pointerdown', (e) => {
  window.focus();
  const aiming = e.button === 0 && input.aim !== null;
  if (aiming) input.aimAt(minimap.toMap(e, world.level));
  aimedOnMinimap = aiming;
});

// Everything is made while the loading screen is up, so that nothing has to be waited for later on,
// above all not by friends in a game together. One piece at a time, so that the screen can show how far it is.
/** The hero last looked at on the choice screen, whom the guide shows first. */
let looked: HeroTypeId = 'bulwark';
const loading = new LoadingScreen(element('loading'));
const showHeroAgain = buildHeroChoice(element('heroes'), (canvas, type) => loading.add('Calling the heroes', 2, () => renderer.portrait(canvas, type)), pickHero, () => session !== null, botHeroes, (type) => (looked = type));
for (const says of ['Raising the walls', 'Growing the forest', 'Laying the stones', 'Hanging the lamps', 'Hanging the lamps']) loading.first(says, 5, () => renderer.build(world.level));
loading.first('Lighting the fires', 25, () => draw(0));
loading.first('Forging the iron', 8, () => makeFrame(document.querySelector('footer')!));
for (const id of MODEL_IDS) if (!(id in HEROES) && id !== 'helper') loading.add('Waking the monsters', 1, () => renderer.prepare(id));
// Everything is drawn once now, so that nothing has to be got ready in the middle of a fight.
loading.add('Trying out the spells', 14, () => renderer.rehearse(world));
abilityBar.build(HEROES[myHero().type].abilities);

/** Back to the choice screen. The game now under way ends when a hero is picked. */
function chooseHero(): void {
  choosing = true;
  start.hide();
  ui.choose.hidden = false;
  showHeroAgain();
  element('back').hidden = session !== null; // The list of players has its own way out.
}

/** From the end of a game or the dev menu. With others, the host brings everyone along. */
function chooseAgain(): void {
  if (!session) chooseHero();
  else if (session.isHost) session.backToLobby();
  else leaveGame();
}
ui.restart.addEventListener('click', chooseAgain);

function pickHero(type: HeroTypeId): void {
  if (session) session.pick(type);
  else startGame(type);
}

function startGame(type: HeroTypeId): void {
  const next = createWorld(Date.now(), undefined, undefined, [type, ...botHeroes]);
  const company = next.heroes.slice(1);
  begin(next, 1, new Map(company.map((h, i) => [h.id, seatName(i + 1)])));
  bots = company.map((h, i) => new Bot(h.id, i, h.type));
  paused = false;
  speed = testMenu.speed;
}

// --- Playing with others ---

const lobby = new Lobby(element('lobby'), () => session?.isHost && session.start(Date.now()), () => leaveGame());
const team = new TeamPanel(element('team'), () => leaveGame(), nextPing, (id) => aimPing(input.pinging?.join() === String(id) ? null : [id]));
const chat = new Chat((text) => session?.say(text), () => sound.play('chat'));
element('touch-chat').addEventListener('click', () => chat.open());
const start = new StartScreen(element('start'), {
  single: chooseHero,
  guide: showGuide,
  async host(name) {
    const hosting = new HostSession(hooks, VERSION, name);
    door = await openDoor((link) => hosting.welcome(link));
    code = door.code;
    hosting.speed = testMenu.speed;
    enter(hosting);
    lobby.show(code, hosting.players, 0, true, hosting.whyNotStart);
    chat.place(element('lobby'), false);
  },
  async join(name, typed) {
    const link = await knock(typed);
    code = typed;
    enter(new GuestSession(hooks, link, VERSION, name));
  },
});
// --- Showing a new player round ---

/** The game itself plays out behind the guide, in a world of its own, while `choosing` keeps every key and button from it. */
const guide = new Guide(element('guide'), renderer, {
  stage(next) {
    world = next;
    me = renderer.me = 1;
    renderer.reset();
    purse.reset();
    meter.reset();
    renderer.pings = [];
    abilityBar.build(HEROES[myHero().type].abilities);
  },
  happened(events) {
    if (!document.hidden) sound.hear(world, events, me);
  },
  openPanel: (name) => touch.on && showPanel(name),
  openShop: (open) => shop.toggle(open, 'basic'),
  touching: () => touch.on,
  closed: hideGuide,
});
let hiddenByGuide: HTMLElement[] = [];

function showGuide(): void {
  if (guide.open) return;
  bots = [];
  paused = false;
  hintUntil = 0;
  attributePanel.toggle(false);
  ui.news.replaceChildren();
  // Whichever screen it was opened from comes back afterwards.
  hiddenByGuide = [ui.choose, element('start'), ui.end].filter((screen) => !screen.hidden);
  for (const screen of hiddenByGuide) screen.hidden = true;
  guide.show(looked);
}

function hideGuide(): void {
  shop.toggle(false);
  document.body.classList.remove('shopping');
  showPanel('');
  for (const screen of hiddenByGuide) screen.hidden = false;
  hiddenByGuide = [];
}
element('how').addEventListener('click', showGuide);
element('back').addEventListener('click', () => (session ? leaveGame() : showStart()));
start.hide();
loading.run(() => showStart());

const hooks: Hooks = {
  lobbyChanged(players, place) {
    if (!session) return;
    if (!choosing || (ui.choose.hidden && !guide.open)) chooseHero();
    lobby.show(code, players, place, session.isHost, session.isHost ? session.whyNotStart : null);
    chat.place(element('lobby'), false);
  },
  started: begin,
  beforeTick: (world) => renderer.beforeTick(world),
  afterTick: played,
  replaced: (right) => (world = right),
  paceChanged(stopped, times) {
    paused = stopped;
    speed = times;
  },
  pinged: showPing,
  chatted: (from, text, mine) => chat.add(from, text, mine),
  over: (why) => leaveGame(why),
};

function enter(joined: Session): void {
  session = joined;
  chooseHero();
  session.setReady();
}

function leaveGame(why = ''): void {
  session?.close();
  // The last thing said to the others needs a moment to go.
  const shut = door;
  setTimeout(() => shut?.close(), 600);
  session = door = null;
  paused = false;
  chat.end();
  lobby.hide();
  team.hide();
  showStart(why);
}

function showStart(why = ''): void {
  guide.leave();
  choosing = true;
  input.cancelAim();
  ui.choose.hidden = true;
  ui.end.hidden = true;
  start.show(why);
}

function begin(next: World, hero: number, called: ReadonlyMap<number, string>): void {
  guide.leave();
  world = next;
  bots = [];
  ui.news.replaceChildren();
  me = renderer.me = hero;
  names = renderer.names = called;
  const { type } = myHero();
  renderer.reset();
  purse.reset();
  meter.reset();
  renderer.pings = [];
  abilityBar.build(HEROES[type].abilities);
  input.cancelAim();
  shop.toggle(false);
  if (session) chat.place(document.querySelector('main')!, true);
  steered = { dx: 0, dy: 0 };
  chosenCaster = 'hero';
  waiting = [];
  unspent = 0;
  clickedSlot = null;
  choosing = false;
  ui.choose.hidden = true;
  ui.end.hidden = true;
}

// A key or a click that would reload or leave the page asks first, as the game would be gone.
window.addEventListener('beforeunload', (e) => {
  if (session || (!choosing && world.status === 'playing')) e.preventDefault();
});

function toggleShop(): void {
  if (!choosing && world.status === 'playing') shop.toggle(undefined, shopNear(world, myHero())?.stock);
}
element('shop-button').addEventListener('click', () => {
  element('shop-button').blur();
  toggleShop();
});

for (const button of document.querySelectorAll<HTMLElement>('#touch [data-opens]')) {
  button.addEventListener('click', () => showPanel(document.body.dataset.panel === button.dataset.opens ? '' : button.dataset.opens!));
}
element('touch-shop').addEventListener('click', toggleShop);
element('shop-close').addEventListener('click', () => shop.toggle(false));
element('touch-pause').addEventListener('click', togglePause);
element('touch-sound').addEventListener('click', () => soundControl.toggle());
element('teleport').addEventListener('click', () => send({ type: 'teleport', heroId: me }));
element('minimap').addEventListener('click', () => touch.on && !aimedOnMinimap && element('minimap').classList.toggle('large'));
touch.start();

/** While the hero is dead its keys are no use, so they go to the helper. */
function activeCaster(): Caster {
  return myHero().respawnIn > 0 ? 'helper' : chosenCaster;
}

function accepting(): boolean {
  return !paused && !choosing && world.status === 'playing';
}

function send(command: Command, marked = true): void {
  if (!accepting()) return;
  const worksWhileDead = command.type === 'learn' || command.type === 'helperCast' || command.type.startsWith('test');
  if (myHero().respawnIn > 0 && !worksWhileDead) return;
  if (command.type === 'cast' && canSend(world, myHero(), command.slot)) renderer.mark('moveMark', reachable(world, 17, command));
  if (session) session.command({ ...command, heroId: me });
  else waiting.push({ ...command, heroId: me });
  if (marked && (command.type === 'move' || command.type === 'attackMove')) {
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
  if (hero.holding?.beam) {
    if (input.steps === stepsBefore) return;
    // The key may have been up again before anyone looked.
    if (dx === 0 && dy === 0) {
      stepsBefore = input.steps;
      return send({ type: 'letGo', heroId: me });
    }
  }
  const changed = dx !== steered.dx || dy !== steered.dy;
  const waitingToMove = (dx !== 0 || dy !== 0) && hero.order.type === 'idle';
  sinceSteered++;
  if (!changed && !(waitingToMove && (!session || sinceSteered > ASK_AGAIN))) return;
  sinceSteered = 0;
  steered = { dx, dy };
  send({ type: 'steer', heroId: me, dx, dy });
}

/** Turns a beam to where the mouse or a finger points. With neither it looks after itself. */
function sendAim(): void {
  const hero = myHero();
  const found = beamOf(hero);
  if (!found || ++sinceAimed < (session ? AIM_EVERY : 1)) return;
  const at = (touch.on ? touch.at && renderer.toMap(touch.at) : input.pointingTo) ?? beamAim(world, hero, found.ability);
  if (!at) return;
  const way = Math.atan2(at.y - hero.y, at.x - hero.x);
  if (Math.abs(way - aimed) < 0.004) return;
  aimed = way;
  sinceAimed = 0;
  send({ type: 'aim', heroId: me, x: at.x, y: at.y });
}

/** Ends a held ability once its key is up. */
function sendLetGo(): void {
  const { holding } = myHero();
  if (holding?.beam) return;
  if (!holding) aimed = NaN;
  if (!holding) {
    sinceLetGo = ASK_AGAIN; // So that the next one goes at once.
    return;
  }
  if (input.isHeld(holding.slot)) clickedSlot = null;
  else if (clickedSlot !== holding.slot && ++sinceLetGo > (session ? ASK_AGAIN : 0)) {
    sinceLetGo = 0;
    send({ type: 'letGo', heroId: me });
  }
}

function showHint(text: string): void {
  sound.play('refused');
  say(text, 1500);
}

function say(text: string, lasts: number): void {
  setText(ui.hint, text);
  hintUntil = performance.now() + lasts;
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
  if (input.pinging) return { heroId: me, range: null, radius: session ? 60 : GUARDS, at };
  const helperSlot = input.aimedSlot('helper');
  if (helperSlot !== null) {
    return { heroId: me, range: null, radius: HELPER.spells[helperSlot]!.radius ?? 0, at };
  }
  const slot = input.aimedSlot('hero');
  const found = slot === null ? undefined : abilityIn(myHero(), slot);
  if (!found || myHero().respawnIn > 0) return null;
  const { ability } = found;
  const { castRange = 0, radius = 26, line, cone } = ability;
  if (canSend(world, myHero(), slot!)) return { heroId: me, range: null, radius, at };
  const targetId = at ? monsterFor(slot!, input.hovered, at) : undefined;
  if (ability.single) return { heroId: me, range: castRange, radius: 0, at: null, targetId: targetId ?? undefined };
  // Lines, cones and dashes only take the direction, so this shows where they really end.
  return { heroId: me, range: castRange, radius: line || cone ? 0 : radius, at: at && castPoint(world, myHero(), ability, at), strip: line?.width, cone: cone?.degrees };
}

function myHero() {
  return world.heroes.find((h) => h.id === me)!;
}

/** Moves the game on by the time since the last call. Returns how many seconds of play that came to. */
function advance(now: number): number {
  const passed = Math.max(0, (now - lastFrame) / 1000);
  lastFrame = now;
  const pace = session && !session.isHost ? session.pace : speed;
  const dt = paused || choosing || (touch.turned && !session) ? 0 : Math.min(session ? MAX_FRAME_SECONDS_TOGETHER : MAX_FRAME_SECONDS, passed) * pace;
  unspent += dt;
  while (unspent >= TICK_SECONDS) {
    sendSteering();
    sendLetGo();
    sendAim();
    if (!playTick()) {
      unspent = TICK_SECONDS; // Nothing has come from the host yet.
      break;
    }
    unspent -= TICK_SECONDS;
  }
  session?.flush();
  return dt;
}

function playTick(): boolean {
  if (session?.isHost) session.tick();
  else if (session) return session.tick();
  else {
    renderer.beforeTick(world);
    const events = step(world, [...waiting, ...bots.flatMap((bot) => bot.think(world))]);
    waiting = [];
    played(world, events);
  }
  return true;
}

/** Tells of something that matters, across the top of the screen. */
function tell(text: string): void {
  const line = document.createElement('p');
  line.textContent = text;
  line.addEventListener('animationend', () => line.remove());
  ui.news.append(line);
}

/** Shows and sounds what happened in a tick. */
function played(world: World, events: GameEvent[]): void {
  // Nothing is drawn while the page is hidden, so it would all pile up.
  if (!document.hidden) {
    renderer.afterTick(world, events);
    sound.hear(world, events, me);
  }
  purse.trading = shop.open;
  purse.check(world, me, sound);
  for (const e of events) {
    if (e.type === 'noTarget' && e.heroId === me) showHint('No monster there');
    if (e.type === 'heroLeft') showHint(`${names.get(e.heroId) ?? 'A player'} has left`);
    if (e.type === 'heroDied' && e.heroId !== me) tell(`${names.get(e.heroId) ?? 'An ally'} has died`);
    if (e.type === 'spoils' && e.heroId === me) {
      sound.play('learned');
      tell(e.gold ? `No room for the ${ITEMS[e.item].name} the boss dropped: ${e.gold} gold instead` : `The boss dropped: ${ITEMS[e.item].name}`);
    }
    // Wherever the player was looking meanwhile.
    if (e.type === 'heroReturned' && e.heroId === me) renderer.snapToHero();
    if (e.type === 'gameOver') showEnd();
  }
}

function frame(now: number): void {
  const dt = advance(now);
  touch.update(now);
  sound.setWeather(!paused && !choosing && renderer.raining);
  // Nothing shows behind the choice screen.
  if (!choosing) draw(dt);
  else if (guide.open) draw(guide.advance(now));
  requestAnimationFrame(frame);
}

// A game alone waits while its page is hidden. One with others cannot.
startHeartbeat(() => {
  if (session && document.hidden) advance(performance.now());
});

/** Between two updates of the words and small map, in thousandths of a second. */
const WRITE_EVERY = 60;
let lastWritten = 0;

function draw(dt: number): void {
  if (!choosing) renderer.look(input.looking);
  element('camera').setAttribute('aria-pressed', String(renderer.locked));
  if (guide.open) renderer.posts = guide.marks;
  else renderer.posts = bots.flatMap(({ guarding, heroId }) => (guarding ? { at: guarding, name: names.get(heroId) ?? '', colour: HERO_COLOURS[world.heroes.find((h) => h.id === heroId)!.type] } : []));
  renderer.draw(world, guide.open ? guide.alpha : alpha(), dt, input.hovered, aimPreview());
  explain();
  // Words and the small map need not change with every frame.
  const now = performance.now();
  if (now - lastWritten < WRITE_EVERY) return;
  lastWritten = now;
  minimap.draw(world, renderer.view(), me, renderer.posts, renderer.pings);
  updateText();
}

/** Says what the small picture over a hero or monster under the mouse is doing. */
function explain(): void {
  const mouse = choosing ? null : input.spot;
  const small = mouse && renderer.smallAt(mouse);
  ui.explain.hidden = !small;
  if (!small) return;
  const { buff, trouble } = small;
  setText(ui.explainName, trouble?.name ?? ABILITIES[buff!.ability].name);
  setText(ui.explainText, trouble?.text ?? describeUnderWay(myHero(), buff!).map((line) => `${line}.`.replace('..', '.')).join('\n'));
  const { secondsLeft } = trouble ?? buff!;
  setText(ui.explainTime, Number.isFinite(secondsLeft) ? `${secondsLeft.toFixed(1)} seconds left` : 'For good');
  ui.explain.style.left = `${Math.min(mouse!.clientX + 14, window.innerWidth - ui.explain.offsetWidth - 8)}px`;
  ui.explain.style.top = `${Math.max(8, mouse!.clientY - ui.explain.offsetHeight - 10)}px`;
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
  const shield = hero.shield > 0 ? ` + ${Math.ceil(hero.shield)} shield` : '';
  setText(ui.healthText, `HP ${Math.ceil(hero.health)} / ${health}${shield}`);
  setText(ui.manaText, `${fury ? 'Fury' : 'MP'} ${Math.floor(hero.mana)} / ${mana}`);
  ui.manaFill.classList.toggle('fury', fury !== undefined);
  ui.manaFill.style.transform = `scaleX(${hero.mana / mana})`;
  const active = activeCaster();
  abilityBar.update(world, hero, input.aimedSlot('hero'));
  element('abilities').classList.toggle('idle', active === 'helper');
  helperBar.update(world, hero, active === 'helper', input.aimedSlot('helper'));
  ui.hint.hidden = performance.now() > hintUntil;
  ui.healthFill.style.transform = `scaleX(${hero.health / health})`;
  setText(ui.experienceText, `Level ${hero.level}, ${Math.floor(hero.experience)} / ${needed}`);
  ui.experienceFill.style.transform = `scaleX(${hero.experience / needed})`;
  attributePanel.update(hero);
  shop.update(world, hero);
  testMenu.update(world, hero.type, speed, session !== null && !session.isHost);
  meter.update(world, me, names);
  showPingButton();
  if (session) team.update(world, me, names, input.pinging);
  else if (bots.length > 0) team.update(world, me, names, input.pinging, new Set(bots.filter((bot) => bot.guarding).map((bot) => bot.heroId)));
  else team.hide();
  itemBar.update(world, hero, shop.open);
  element('shop-button').classList.toggle('near', shopNear(world, hero) !== null);
  const onPad = hero.respawnIn === 0 && padUnder(world, hero);
  if (touch.on) {
    const { classList } = document.body;
    classList.toggle('shopping', shop.open);
    element('teleport').hidden = !onPad;
    element('touch-shop').classList.toggle('near', shopNear(world, hero) !== null);
    element('touch-sound').classList.toggle('other', sound.muted);
    element('touch-chat').hidden = session === null;
    element('touch-pause').classList.toggle('other', paused);
  } else if (performance.now() > hintUntil && onPad) {
    setText(ui.hint, 'Press Space to teleport');
    ui.hint.hidden = false;
  }
  const back = Math.ceil(hero.respawnIn / TICKS_PER_SECOND);
  const guest = session && !session.isHost ? session : null;
  const notice = paused ? (guest ? 'Paused by the host' : touch.on ? 'Paused. Tap to carry on.' : 'Paused. Press P to carry on.') : guest && guest.silence > 2500 ? 'Waiting for the host' : back > 0 ? `Back in ${back}` : '';
  setText(ui.notice, notice);
  ui.notice.hidden = notice === '' || world.status !== 'playing';
}

function nextWaveText(): string {
  const coming = world.spawning.reduce((sum, { left }) => sum + left.length, 0);
  const last = world.wave === world.waves.length;
  // With others the next wave comes before this one is all here, so its time matters more.
  if (coming > 0 && (last || !session)) return `${coming} still to come`;
  if (last) return `Last ${world.monsters.length}`;
  const { monsters } = world.waves[world.wave]!;
  const next = (Object.keys(monsters) as MonsterTypeId[]).map((type) => titleOf({ type, wave: world.wave + 1 })).join(', ');
  return `${next} in ${Math.ceil(world.nextWaveIn / TICKS_PER_SECOND)}`;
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
  const facts = { Hero: HEROES[hero.type].name, Time: clock(), Damage: short(hero.dealt), Kills: world.kills, Leaks: world.leaks, Level: hero.level, Deaths: hero.deaths };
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
  const guest = session !== null && !session.isHost;
  setText(ui.restart, guest ? 'Leave game' : 'Play again');
  ui.endWait.hidden = !guest;
  ui.end.hidden = false;
  // With others Enter is for talking about it.
  if (!session) ui.restart.focus();
}

// Lets automated browser checks see the game state. Left out of builds.
if (import.meta.env.DEV) Object.assign(window, { game: { world: () => world, renderer, session: () => session } });

requestAnimationFrame(frame);
