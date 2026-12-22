import type { MonsterTypeId } from './units';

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
  trickle: {
    monster: MonsterTypeId;
    firstAfterSeconds: number;
    /** The gap between monsters is random between these two. */
    minGapSeconds: number;
    maxGapSeconds: number;
  };
}

export const LEVEL: Level = {
  width: 1200,
  height: 800,
  path: [
    { x: 600, y: -30 },
    { x: 600, y: 110 },
    { x: 150, y: 110 },
    { x: 150, y: 350 },
    { x: 1050, y: 350 },
    { x: 1050, y: 590 },
    { x: 600, y: 590 },
    { x: 600, y: 710 },
  ],
  pathWidth: 140, // Five standard monsters side by side.
  goalRadius: 46,
  heroRespawnSeconds: 5,
  trickle: {
    monster: 'standard',
    firstAfterSeconds: 2,
    minGapSeconds: 3,
    maxGapSeconds: 5,
  },
};
