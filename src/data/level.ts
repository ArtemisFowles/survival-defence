export interface Point {
  x: number;
  y: number;
}

export interface Level {
  width: number;
  height: number;
  /** Monsters appear at the first point and leak at the last one. */
  path: Point[];
  /** Wall to wall. No unit can cross the walls. */
  pathWidth: number;
  goalRadius: number;
  heroRespawnSeconds: number;
  /** Each leak costs one. At 0 the game is lost. */
  lives: number;
}

export const LEVEL: Level = {
  width: 1680,
  height: 1120,
  // A placeholder until the drawn path arrives. Draw one with tools/path-drawer.html.
  path: [
    { x: 840, y: -30 },
    { x: 840, y: 110 },
    { x: 120, y: 110 },
    { x: 120, y: 350 },
    { x: 1560, y: 350 },
    { x: 1560, y: 590 },
    { x: 400, y: 590 },
    { x: 400, y: 1000 },
    { x: 1130, y: 1000 },
  ],
  pathWidth: 140, // Five standard monsters side by side.
  goalRadius: 46,
  heroRespawnSeconds: 5,
  lives: 50,
};
