import type { Triple } from './shapes';

// The joints each kind of body hangs on. Pieces are placed relative to their own
// joint, with limbs hanging straight down. Parents are listed before their children.

type Joints<J extends string> = Record<J, [parent: J | null, at: Triple]>;

/** Hip height of upright figures, and shoulder height of those on four legs. */
export const HIP = 26;
export const SPIDER_HEIGHT = 17;

export type UprightJoint =
  | 'body' | 'torso' | 'head' | 'cape'
  | 'armL' | 'armR' | 'foreL' | 'foreR' | 'toolL' | 'toolR'
  | 'legL' | 'legR' | 'shinL' | 'shinR';

const UPRIGHT: Joints<UprightJoint> = {
  body: [null, [0, HIP, 0]],
  torso: ['body', [0, 0, 0]],
  head: ['torso', [0, 22, 0]],
  cape: ['torso', [-6.5, 19, 0]],
  armL: ['torso', [0, 18, -11]],
  armR: ['torso', [0, 18, 11]],
  foreL: ['armL', [0, -10, 0]],
  foreR: ['armR', [0, -10, 0]],
  toolL: ['foreL', [0, -10, 0]],
  toolR: ['foreR', [0, -10, 0]],
  legL: ['body', [0, 0, -5]],
  legR: ['body', [0, 0, 5]],
  shinL: ['legL', [0, -13, 0]],
  shinR: ['legR', [0, -13, 0]],
};

export type BeastJoint =
  | 'body' | 'head' | 'tail'
  | 'foreL' | 'foreR' | 'hindL' | 'hindR'
  | 'pawL' | 'pawR' | 'hockL' | 'hockR';

const BEAST: Joints<BeastJoint> = {
  body: [null, [0, HIP, 0]],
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
};

/** Legs 0 to 3 are on the left from front to back, and 4 to 7 on the right. */
export type SpiderJoint = 'body' | 'head' | 'belly' | `leg${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`;

const legAt = (i: number): Triple => [7 - (i % 4) * 4, 0, i < 4 ? -6 : 6];

const SPIDER: Joints<SpiderJoint> = {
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

export const SKELETONS = { upright: UPRIGHT, beast: BEAST, spider: SPIDER };
