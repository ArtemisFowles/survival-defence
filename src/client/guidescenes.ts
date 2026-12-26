import { HEROES, type HeroTypeId, type MonsterTypeId } from '../data/units';
import { LEVEL, type Point, type Stock } from '../data/level';
import { HELPER } from '../data/helper';
import type { ItemId } from '../data/items';
import { abilityIn, whyNotCast, whyNotLearn } from '../rules/abilities';
import { distance } from '../rules/geometry';
import { heroStats } from '../rules/stats';
import { spawnMonster } from '../rules/step';
import { createWorld, goalOf, toTicks, type Command, type Hero, type World } from '../rules/world';
import { autoAim } from './autoaim';
import { Bot, junctionOf, shoppingList } from './bot';

// What the guide for new players shows: short scenes, played by the game itself, over and over.
// Nothing here touches the page, so that tests can play them.

export interface Mark {
  at: Point;
  name: string;
  colour: string;
}

export interface Scene {
  title: string;
  /** Lines to read, for a keyboard and mouse or for fingers. */
  text(touch: boolean, hero: string): string[];
  /** How long before it starts again. */
  lasts: number;
  /** The parts of the screen a ring goes round. */
  ring?(touch: boolean): string;
  marks?: Mark[];
  /** What is opened beside it on a phone, where little is always on show. */
  panel?: 'helper';
  /** From when on the shop is open, in seconds. */
  shopFrom?: number;
  /** The player chooses who is seen. */
  anyHero?: true;
  /** Sets the stage. `round` counts how often it has been played. */
  set(world: World, hero: Hero, round: number): void;
  /** What the hero does in each tick, from 1. */
  act?(world: World, hero: Hero, tick: number, bot: Bot): Command[];
  /** Where the camera is. Without it, on the hero. `t` goes from 0 to 1. */
  view?(t: number): Point;
  /** The middle of the picture on a phone, where that takes more care to keep clear of the card. */
  viewByTouch?: Point;
  /** Sees further than usual. */
  wide?: true;
  /** Over before its time. */
  done?(world: World): boolean;
}

const goal = goalOf(LEVEL);
const junction = junctionOf(LEVEL);
const shopOf = (stock: Stock): Point => LEVEL.shops.find((s) => s.stock === stock)!;
const [grand, middle, stalls] = [shopOf('grand'), shopOf('middle'), shopOf('basic')];
const [padBelow, padAbove] = LEVEL.teleports[0]!;
const crossing = { x: junction.x, y: grand.y };
/** Where fights are shown: the corridor, between the junction and the shops. */
const field = { x: junction.x, y: (junction.y + crossing.y) / 2 + 60 };
const WAY_IN = '#ff7a5c';
const GOLD = '#ffd766';
const PAD = '#c9a6ff';

/** A monster at a place on the first way in, heading for the corner after it. */
function put(world: World, type: MonsterTypeId, wave: number, at: Point, nextPoint: number): void {
  spawnMonster(world, type, wave);
  Object.assign(world.monsters.at(-1)!, { route: 0, nextPoint, lane: 0, x: at.x, y: at.y });
}

/** So many in rows, coming down the corridor. */
function rows(world: World, type: MonsterTypeId, wave: number, count: number): void {
  for (let i = 0; i < count; i++) put(world, type, wave, { x: field.x + ((i % 5) - 2) * 48, y: field.y - 170 - Math.floor(i / 5) * 60 }, 3);
}

function place(hero: Hero, at: Point): void {
  Object.assign(hero, { x: at.x, y: at.y, order: { type: 'idle', post: { x: at.x, y: at.y } } });
}

/** As a hero of that level, with these ranks and things. */
function raise(hero: Hero, level: number, ranks: number[], items: ItemId[] = []): void {
  hero.level = level;
  hero.abilities.forEach((a, i) => (a.rank = ranks[i] ?? 0));
  hero.skillPoints = 0;
  hero.items = hero.items.map((_, i) => (items[i] ? { id: items[i]!, count: 1 } : null));
  const { health, mana } = heroStats(hero);
  Object.assign(hero, { health, mana });
}

/** Keeps a hero that is only showing something from dying of it. */
function spare(hero: Hero, share: number): void {
  if (hero.respawnIn === 0) hero.health = Math.max(hero.health, heroStats(hero).health * share);
}

const nearest = (world: World, hero: Hero) => [...world.monsters].sort((a, b) => distance(a, hero) - distance(b, hero))[0];

/** Uses whichever ability is ready, the strongest first. */
function castAny(world: World, hero: Hero): Command[] {
  if (hero.order.type === 'cast' || hero.dash || hero.ride || hero.holding) return [];
  for (let slot = 3; slot >= 0; slot--) {
    if (whyNotCast(hero, slot) || !abilityIn(hero, slot)) continue;
    const aimed = autoAim(world, hero, slot);
    if ('at' in aimed) return [{ type: 'cast', heroId: hero.id, slot, ...aimed.at, ...(aimed.targetId !== undefined && { targetId: aimed.targetId }) }];
  }
  return [];
}

/** A place along a way, from 0 at its start to 1 at its end. */
export function along(way: readonly Point[], t: number): Point {
  let left = way.slice(1).reduce((sum, p, i) => sum + distance(way[i]!, p), 0) * Math.min(1, Math.max(0, t));
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1]!, way[i]!];
    const long = distance(a, b);
    if (left <= long && long > 0) return { x: a.x + ((b.x - a.x) * left) / long, y: a.y + ((b.y - a.y) * left) / long };
    left -= long;
  }
  return { ...way.at(-1)! };
}

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Kinds seen one after the other in the last scene. */
const FOES: [MonsterTypeId, number][] = [
  ['standard', 11],
  ['hound', 12],
  ['wraith', 15],
  ['tusker', 14],
];

export const SCENES: readonly Scene[] = [
  {
    title: 'Hold the goal',
    text: () => ['Monsters come in waves and head for this circle. Each one that gets in costs you a life. Lose them all and the game is over.', 'Hold out for 50 waves. Every tenth is a boss, which costs far more lives if it gets in.'],
    lasts: 7,
    ring: () => 'header',
    marks: [{ at: goal, name: 'Your goal', colour: GOLD }],
    set(world, hero) {
      place(hero, grand); // Away, so that they get in.
      [110, 190, 270].forEach((away) => put(world, 'standard', 1, { x: goal.x, y: goal.y + away }, 8));
    },
    view: () => ({ x: goal.x, y: goal.y + 60 }),
  },
  {
    title: 'Where monsters come from',
    text: () => ['Waves take turns to start from the top left and the top right.', 'They meet at the junction, come down the middle, and go round one side to the goal. The small map shows them on their way.'],
    lasts: 13,
    ring: () => '#minimap',
    marks: LEVEL.routes.map(([at]) => ({ at: at!, name: 'Monsters come in here', colour: WAY_IN })),
    set(world) {
      const way = LEVEL.routes[0]!;
      const long = way.slice(1).reduce((sum, p, i) => sum + distance(way[i]!, p), 0);
      let before = 0;
      for (let i = 1; i < way.length; i++) {
        const here = distance(way[i - 1]!, way[i]!);
        // None so close to the goal that they fight the hero there.
        for (let far = Math.ceil(before / 190) * 190; far < Math.min(before + here, long - 700); far += 190) put(world, 'standard', 1, along(way, far / long), i);
        before += here;
      }
    },
    view: (t) => along(LEVEL.routes[0]!, smooth(Math.min(1, Math.max(0, (t - 0.08) / 0.84)))),
    wide: true,
  },
  {
    title: 'Move and fight',
    text: (touch) =>
      touch
        ? ['Tap the ground to walk there, or hold and draw your finger along.', 'Tap a monster to attack it. Your hero also fights whatever comes close.', 'Kills give gold and experience.']
        : ['Walk with W A S D, or right-click the ground.', 'Right-click a monster to attack it. Your hero also fights whatever comes close.', 'Kills give gold and experience.'],
    lasts: 10,
    set(world, hero) {
      raise(hero, 4, [1]);
      place(hero, { x: field.x - 60, y: field.y + 200 });
      rows(world, 'standard', 2, 5);
    },
    act(world, hero, tick) {
      spare(hero, 0.5);
      if (tick === 12) return [{ type: 'move', heroId: 1, x: field.x + 80, y: field.y + 160 }];
      if (tick === 50) return [{ type: 'move', heroId: 1, x: field.x - 40, y: field.y + 80 }];
      const target = tick >= 80 && tick % 15 === 0 && hero.order.type !== 'attack' ? nearest(world, hero) : undefined;
      return target ? [{ type: 'attack', heroId: 1, targetId: target.id }] : [];
    },
  },
  {
    title: 'Abilities and levels',
    text: (touch) => [
      touch ? 'Your hero has four abilities. Tap one to use it, and it aims itself. Hold it to read what it does.' : 'Your hero has four abilities, on Q, E, F and R. Point at one to read what it does.',
      `Every level gives a skill point. Spend it on the gold + ${touch ? 'of' : 'over'} an ability to learn or improve it. Points wait until you do.`,
      'The big one, your ultimate, opens at level 6.',
    ],
    lasts: 12,
    ring: () => '#abilities button',
    set(world, hero) {
      raise(hero, 6, [1]);
      hero.skillPoints = 3;
      place(hero, { x: field.x, y: field.y + 60 });
      rows(world, 'standard', 8, 10);
    },
    act(world, hero, tick) {
      spare(hero, 0.6);
      hero.mana = Math.max(hero.mana, heroStats(hero).mana * 0.6);
      const slot = { 45: 1, 90: 2, 135: 3 }[tick];
      if (slot !== undefined && !whyNotLearn(hero, slot)) return [{ type: 'learn', heroId: 1, slot }];
      if (tick === 200) rows(world, 'standard', 8, 10);
      return tick % 25 === 0 ? castAny(world, hero) : [];
    },
  },
  {
    title: 'Buy items',
    text: (touch) => [
      'Spend your gold at the stalls just above the goal. Items matter a lot: without them the monsters soon outgrow you.',
      touch ? 'The stall button turns gold when you are close enough to buy. Tap an item to read about it.' : 'Press B or click Shop, which turns gold when you are close enough to buy. Point at an item to read about it.',
      'Healing and mana potions are cheap. You carry six things.',
    ],
    lasts: 11,
    ring: (touch) => (touch ? '#touch-shop' : '#shop-button, #items button'),
    shopFrom: 4,
    set(_, hero) {
      raise(hero, 5, [2, 1, 1]);
      hero.gold = 1200;
      place(hero, { x: goal.x - 150, y: goal.y + 60 });
    },
    act(_, hero, tick) {
      if (tick === 15) return [{ type: 'move', heroId: 1, x: goal.x - 60, y: goal.y - 80 }];
      const item = { 180: shoppingList(hero.type)[0], 225: 'healingPotion' as const, 270: shoppingList(hero.type)[1] }[tick];
      return item ? [{ type: 'buy', heroId: 1, item }] : [];
    },
    view: () => ({ x: stalls.x + 40, y: stalls.y + 110 }),
  },
  {
    title: 'Better shops',
    text: () => ['Two more shops lie either side of the long corridor.', 'On the right, the middle shop makes an item you already have about three times as strong. On the left, the grand shop has the finest, for later in the game.'],
    lasts: 12,
    ring: () => '#minimap',
    // Their names are on them already.
    marks: [
      { at: middle, name: '', colour: GOLD },
      { at: grand, name: '', colour: GOLD },
    ],
    set(_, hero) {
      raise(hero, 12, [3, 2, 2, 1]);
      place(hero, crossing);
    },
    act: (_, __, tick) => (tick === 20 ? [{ type: 'move', heroId: 1, x: middle.x - 60, y: middle.y }] : tick === 170 ? [{ type: 'move', heroId: 1, x: grand.x + 60, y: grand.y }] : []),
    view: (t) => (t < 0.42 ? along([crossing, middle], smooth(Math.min(1, t / 0.25))) : along([middle, { x: grand.x - 130, y: grand.y }], smooth(Math.min(1, (t - 0.42) / 0.33)))),
    wide: true,
  },
  {
    title: 'Teleport pads',
    text: (touch) => ['Two glowing pads are joined: one beside the goal, one up in the corridor.', `Stand on one and ${touch ? 'tap Teleport' : 'press Space'}. It is the quickest way back to the shops, or to a monster that slipped past you.`, 'Monsters cannot use them.'],
    lasts: 9,
    ring: (touch) => (touch ? '#teleport' : '#hint'),
    marks: [
      { at: padBelow, name: 'Teleport pad', colour: PAD },
      { at: padAbove, name: 'Teleport pad', colour: PAD },
    ],
    set(_, hero) {
      raise(hero, 5, [2, 1, 1]);
      place(hero, { x: padBelow.x - 170, y: padBelow.y });
    },
    act(_, __, tick) {
      if (tick === 15) return [{ type: 'move', heroId: 1, ...padBelow }];
      return tick === 120 || tick === 200 ? [{ type: 'teleport', heroId: 1 }] : [];
    },
    view: () => ({ x: (padBelow.x + padAbove.x) / 2, y: (padBelow.y + padAbove.y) / 2 }),
    wide: true,
  },
  {
    title: 'Your helper',
    text: (touch) => [
      'The hooded figure by the goal is yours too, with its own mana. Many new players forget it.',
      'It can heal you, call a guard, slow monsters in a mire, and bring you home from anywhere.',
      touch ? 'Tap the purple hood, then a spell. It works while your hero is dead as well.' : 'Click its spells, or press Tab to give it the Q E F R keys. It works while your hero is dead as well.',
    ],
    lasts: 13,
    ring: (touch) => (touch ? '#helper, [data-opens="helper"]' : '#helper'),
    panel: 'helper',
    set(world, hero) {
      raise(hero, 6, [2, 1, 1, 1]);
      hero.health *= 0.3;
      place(hero, { x: goal.x, y: goal.y + 260 });
      for (let i = 0; i < 6; i++) put(world, 'standard', 7, { x: goal.x + ((i % 3) - 1) * 60, y: goal.y + 420 + Math.floor(i / 3) * 60 }, 8);
    },
    act(world, hero, tick) {
      if (tick > 45) spare(hero, 0.35);
      const slot = { 45: 0, 120: 1, 200: 2, 290: 3 }[tick];
      if (slot === undefined) return [];
      const near = nearest(world, hero);
      hero.helper.mana = HELPER.mana; // All four would take more than it has.
      const at = slot === 0 || slot === 3 || !near ? hero : near;
      return [{ type: 'helperCast', heroId: 1, slot, x: at.x, y: at.y }];
    },
    view: () => ({ x: goal.x + 90, y: goal.y + 190 }),
    viewByTouch: { x: goal.x + 330, y: goal.y + 340 },
  },
  {
    title: 'Watch a hero fight',
    text: (_, hero) => [`This is ${hero} at level 14 against a wave. Pick another below to see how each one plays.`, 'That is all you need. Good luck!'],
    lasts: 14,
    anyHero: true,
    set(world, hero, round) {
      raise(hero, 14, [5, 3, 3, 2], shoppingList(hero.type).slice(0, 3));
      place(hero, { x: field.x, y: field.y + 90 });
      const [type, wave] = FOES[round % FOES.length]!;
      rows(world, type, wave, 15);
    },
    act(world, hero, _, bot) {
      spare(hero, 0.3);
      hero.mana = Math.max(hero.mana, heroStats(hero).mana * 0.5);
      return bot.think(world);
    },
    done: (world) => world.monsters.length === 0,
  },
];

/** A world with a scene set in it. */
export function stage(scene: Scene, type: HeroTypeId, round = 0): World {
  const world = createWorld(round + 1, undefined, undefined, type);
  world.wave = 1;
  scene.set(world, world.heroes[0]!, round);
  return hold(world);
}

/** No waves of its own come. */
export function hold(world: World): World {
  world.nextWaveIn = toTicks(20);
  return world;
}

export const nameOf = (type: HeroTypeId): string => HEROES[type].name;
