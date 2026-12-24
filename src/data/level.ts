export interface Point {
  x: number;
  y: number;
}

/** From the humblest shop to the finest. */
export const STOCKS = ['basic', 'middle', 'grand'] as const;
export type Stock = (typeof STOCKS)[number];

/** The kinds of goods in the basic shop, each with a stall of its own. */
export type Wares = 'potions' | 'basic' | 'combined' | 'tomes';

export interface Stall extends Point {
  wares: Wares;
}

/** Heroes can trade within `range` of it. */
export interface Shop extends Point {
  range: number;
  /** Which items it sells. */
  stock: Stock;
  /** By looks only: all of it can be bought anywhere in range. Without any, one stall stands at the end of the shop's path. */
  stalls?: Stall[];
}

export interface Level {
  width: number;
  height: number;
  /**
   * The ways from a spawn to the goal. Each starts where its monsters appear and
   * all end at the goal. Waves take them in turn: wave 1 the first, wave 2 the
   * second, and so on. Routes may share stretches, which must then use exactly
   * the same points.
   */
  routes: Point[][];
  /** Walkable ground that no route uses. Must meet the routes at exactly the same points. */
  yards: Point[][];
  /** Pairs of pads that take a hero from one to the other. Monsters ignore them. */
  teleports: [Point, Point][];
  padRadius: number;
  /** Where the helper stands: off the path, out of reach. */
  helperSpot: Point;
  shops: Shop[];
  /** Wall to wall. No unit can cross the walls. */
  pathWidth: number;
  goalRadius: number;
  /** Time away after death at level 1, and the extra for each level after. */
  heroRespawnSeconds: number;
  heroRespawnSecondsPerLevel: number;
  /** Each leak costs one. At 0 the game is lost. */
  lives: number;
  /** Further lives for each player after the first, as more monsters come. */
  livesPerExtraPlayer: number;
}

// The two routes mirror each other: down from a corner, together through the
// middle, apart round either side of the loop, then together up to the goal.
const PATH_WIDTH = 280; // Ten standard monsters side by side, so that several heroes can fight together.
/** From the edge of the map to the middle of the outermost paths. */
const EDGE = PATH_WIDTH / 2 + 40;
const LEFT = EDGE;
const MIDDLE = EDGE + 1190;
const RIGHT = MIDDLE * 2 - EDGE;
const SPAWN = EDGE;
const UPPER = SPAWN + 280;
/** Open ground in the shared corridor, from the wall of one crossing to the next. */
const CORRIDOR = 720;
/** Where a side path leaves the corridor for the grand shop, a quarter of the map to the left. */
const BRANCH = UPPER + (CORRIDOR + PATH_WIDTH) / 2;
const GRAND = MIDDLE / 2;
/** The middle shop is across the corridor from the grand one, and not as far. */
const FINER = MIDDLE + 500;
const FORK = UPPER + CORRIDOR + PATH_WIDTH;
/** Between the lower corridor and the ground round the goal: wide enough for the walls and a row of stalls. */
const STRIP = 130;
const GOAL = FORK + PATH_WIDTH + STRIP;
const STALLS = { x: MIDDLE - 100, y: (FORK + GOAL) / 2 };
const BOTTOM = GOAL + PATH_WIDTH + 370;

function route(from: number, round: number): Point[] {
  return [
    { x: from, y: SPAWN },
    { x: from, y: UPPER },
    { x: MIDDLE, y: UPPER },
    { x: MIDDLE, y: BRANCH },
    { x: MIDDLE, y: FORK },
    { x: round, y: FORK },
    { x: round, y: BOTTOM },
    { x: MIDDLE, y: BOTTOM },
    { x: MIDDLE, y: GOAL },
  ];
}

export const LEVEL: Level = {
  width: MIDDLE * 2,
  height: BOTTOM + EDGE,
  routes: [
    route(LEFT, RIGHT), // Odd waves.
    route(RIGHT, LEFT), // Even waves.
  ],
  yards: [
    [
      { x: MIDDLE - 280, y: GOAL },
      { x: MIDDLE, y: GOAL },
      { x: MIDDLE + 260, y: GOAL },
    ],
    [
      { x: GRAND, y: BRANCH },
      { x: MIDDLE, y: BRANCH },
    ],
    [
      { x: MIDDLE, y: BRANCH },
      { x: FINER, y: BRANCH },
    ],
  ],
  teleports: [
    [
      { x: MIDDLE + 260, y: GOAL },
      { x: MIDDLE, y: FORK - 40 },
    ],
  ],
  padRadius: 46,
  helperSpot: { x: MIDDLE + PATH_WIDTH / 2 + 100, y: GOAL + PATH_WIDTH / 2 + 100 },
  shops: [
    {
      ...STALLS,
      // All the ground round the goal, and the corridor above as far as the teleport.
      range: 420,
      stock: 'basic',
      stalls: (['potions', 'basic', 'combined', 'tomes'] as const).map((wares, i) => ({ x: STALLS.x + (i - 1.5) * 134, y: STALLS.y, wares })),
    },
    { x: GRAND, y: BRANCH, range: 260, stock: 'grand' },
    { x: FINER, y: BRANCH, range: 260, stock: 'middle' },
  ],
  pathWidth: PATH_WIDTH,
  goalRadius: 46,
  heroRespawnSeconds: 5,
  heroRespawnSecondsPerLevel: 1,
  lives: 50,
  livesPerExtraPlayer: 25,
};
