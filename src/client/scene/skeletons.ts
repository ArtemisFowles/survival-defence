import type { Triple } from './shapes';

// The joints each kind of body hangs on. Pieces are placed relative to their own
// joint, with limbs hanging straight down. Parents are listed before their children.

export type Joints<J extends string> = Record<J, [parent: J | null, at: Triple]>;

/** Shoulder height of figures on four legs. */
export const BEAST_HEIGHT = 26;
export const SPIDER_HEIGHT = 17;

export type UprightJoint =
  | 'body' | 'torso' | 'head' | 'cape' | 'hem'
  | 'armL' | 'armR' | 'foreL' | 'foreR' | 'toolL' | 'toolR'
  | 'legL' | 'legR' | 'shinL' | 'shinR';

/** The proportions of an upright figure. */
export interface Build {
  /** Height of the hips. */
  hip: number;
  /** Half the distance between the shoulders, and between the hips. */
  shoulder: number;
  stance: number;
  /** Length of the upper and lower arm. */
  arm: number;
  fore: number;
  /** Length of the back, from hips to shoulders. */
  back: number;
}

export const PERSON: Build = { hip: 37, shoulder: 9.4, stance: 4.6, arm: 12, fore: 11.5, back: 19.5 };

export function uprightJoints({ hip, shoulder, stance, arm, fore, back }: Build): Joints<UprightJoint> {
  return {
    body: [null, [0, hip, 0]],
    torso: ['body', [0, 0, 0]],
    head: ['torso', [0.4, back + 3, 0]],
    cape: ['torso', [-6, back + 0.5, 0]],
    hem: ['cape', [0, -17, 0]],
    armL: ['torso', [0, back, -shoulder]],
    armR: ['torso', [0, back, shoulder]],
    foreL: ['armL', [0, -arm, 0]],
    foreR: ['armR', [0, -arm, 0]],
    toolL: ['foreL', [0, -fore, 0]],
    toolR: ['foreR', [0, -fore, 0]],
    legL: ['body', [0, 0, -stance]],
    legR: ['body', [0, 0, stance]],
    shinL: ['legL', [0, -hip * 0.48, 0]],
    shinR: ['legR', [0, -hip * 0.48, 0]],
  };
}

export type BeastJoint =
  | 'body' | 'head' | 'tail'
  | 'foreL' | 'foreR' | 'hindL' | 'hindR'
  | 'pawL' | 'pawR' | 'hockL' | 'hockR'
  /** Only a dragon has anything hung on these. */
  | 'wingL' | 'wingR';

export const BEAST: Joints<BeastJoint> = {
  body: [null, [0, BEAST_HEIGHT, 0]],
  head: ['body', [19, 6, 0]],
  tail: ['body', [-20, 5, 0]],
  foreL: ['body', [13, 0, -6.5]],
  foreR: ['body', [13, 0, 6.5]],
  hindL: ['body', [-14, 0, -6.5]],
  hindR: ['body', [-14, 0, 6.5]],
  pawL: ['foreL', [0, -13, 0]],
  pawR: ['foreR', [0, -13, 0]],
  hockL: ['hindL', [0, -13, 0]],
  hockR: ['hindR', [0, -13, 0]],
  wingL: ['body', [7, 9, -4]],
  wingR: ['body', [7, 9, 4]],
};

/** Legs 0 to 3 are on the left from front to back, and 4 to 7 on the right. */
export type SpiderJoint = 'body' | 'head' | 'belly' | `leg${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`;

const legAt = (i: number): Triple => [7 - (i % 4) * 4, 0, i < 4 ? -6 : 6];
/** How far each leg is turned about the upright, to spread them like a fan. */
export const spiderSpread = (i: number) => (i < 4 ? -1 : 1) * (0.85 - (i % 4) * 0.55);

export const SPIDER: Joints<SpiderJoint> = {
  body: [null, [0, SPIDER_HEIGHT, 0]],
  head: ['body', [9, 1, 0]],
  belly: ['body', [-8, 3, 0]],
  leg0: ['body', legAt(0)],
  leg1: ['body', legAt(1)],
  leg2: ['body', legAt(2)],
  leg3: ['body', legAt(3)],
  leg4: ['body', legAt(4)],
  leg5: ['body', legAt(5)],
  leg6: ['body', legAt(6)],
  leg7: ['body', legAt(7)],
};
