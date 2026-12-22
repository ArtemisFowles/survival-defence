export interface Point {
  x: number;
  y: number;
}

export type Stock = 'basic' | 'grand';

/** Heroes can trade within `range` of it. */
export interface Shop extends Point {
  range: number;
  /** Which items it sells. */
  stock: Stock;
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
}

// The two routes mirror each other: down from a corner, together through the
// middle, apart round either side of the loop, then together up to the goal.
const PATH_WIDTH = 140; // Five standard monsters side by side.
const MIDDLE = 1200;
const LEFT = 110;
const RIGHT = 2290;
const SPAWN = 100;
const UPPER = 320;
/** Open ground in the shared corridor, from the wall of one crossing to the next: four times what it first was. */
const CORRIDOR = 4 * 180;
/** Where a side path leaves the corridor for the grand shop, a quarter of the map to the left. */
const BRANCH = UPPER + (CORRIDOR + PATH_WIDTH) / 2;
const GRAND = MIDDLE - 600;
const FORK = UPPER + CORRIDOR + PATH_WIDTH;
const BOTTOM = FORK + 710;
const GOAL = FORK + 200;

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
  width: 2400,
  height: BOTTOM + 100,
  routes: [
    route(LEFT, RIGHT), // Odd waves.
    route(RIGHT, LEFT), // Even waves.
  ],
  yards: [
    [
      { x: MIDDLE - 230, y: GOAL },
      { x: MIDDLE, y: GOAL },
      { x: MIDDLE + 200, y: GOAL },
    ],
    [
      { x: GRAND, y: BRANCH },
      { x: MIDDLE, y: BRANCH },
    ],
  ],
  teleports: [
    [
      { x: MIDDLE + 200, y: GOAL },
      { x: MIDDLE, y: FORK - 40 },
    ],
  ],
  padRadius: 46,
  helperSpot: { x: MIDDLE + 160, y: GOAL + 155 },
  shops: [
    { x: MIDDLE - 230, y: GOAL, range: 260, stock: 'basic' },
    { x: GRAND, y: BRANCH, range: 260, stock: 'grand' },
  ],
  pathWidth: PATH_WIDTH,
  goalRadius: 46,
  heroRespawnSeconds: 5,
  heroRespawnSecondsPerLevel: 1,
  lives: 50,
};
