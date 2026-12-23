import { Quaternion, Vector3, type Object3D } from 'three';
import type { Build, UprightJoint } from './skeletons';

// How an archer looses, reaches over the shoulder for the next arrow, and draws again.
// Places are relative to the torso, which stands side on: the bow is out along -z.

/** Turn of the bow arm at the shoulder when raised. */
export const BOW_ARM = 1.5;
/** From the grip of the bow back to its string, at rest and fully drawn. */
const STRING = 9.4;
const DRAW = 14;
/** Length of an arrow from its point to its nock. */
export const ARROW_LONG = 29;

const DOWN = new Vector3(0, -1, 0);
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export interface Archery {
  /** Where the drawing hand is. */
  hand: Vector3;
  /** Which way the elbow points. */
  elbow: Vector3;
  /** The way the arrow in hand points, or null when there is none. */
  arrow: Vector3 | null;
  /** From the grip back to the middle of the string. */
  string: number;
  /** 0 to 1: how far the hand is on its way to the quiver. */
  reaching: number;
}

/** The way the bow arm points, which is also the way an arrow leaves. */
export const AIM = new Vector3(0, -Math.cos(BOW_ARM), -Math.sin(BOW_ARM));
/** The arrow rides this far above the hand that holds the bow. */
export const REST = 2.6;

/**
 * @param reload 0 as an arrow leaves, 1 when the next is drawn and held
 * @param ease 1 to reach all the way back, less when shots come too fast for it
 */
export function archery({ back, shoulder, arm, fore }: Build, reload: number, ease: number): Archery {
  const grip = new Vector3(0, back, -shoulder).addScaledVector(AIM, arm + fore).add(new Vector3(0.6, REST, 0));
  const onString = (pull: number) => grip.clone().addScaledVector(AIM, -(STRING + pull));
  const drawn = smooth(0.74, 0.96, reload) * DRAW;
  const out = new Vector3(0, 0.88, 0.48);
  const quiver = new Vector3(-9, back + 7, 7.6);
  const pulled = quiver.clone().addScaledVector(out, 11).add(new Vector3(5, 0, 2));
  const full = onString(DRAW);
  const rest = onString(0);
  // Shots in quick succession take the arrow from beside the head instead.
  for (const p of [quiver, pulled]) p.lerp(full, (1 - ease) * 0.7);

  // Round a bend from one place to another.
  const curve = (a: Vector3, bend: Vector3, b: Vector3, t: number) =>
    a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(bend, 2 * t * (1 - t)).addScaledVector(b, t * t);
  const flung = full.clone().add(new Vector3(-1, 1, 6));
  let hand: Vector3;
  if (reload < 0.1) hand = full.lerp(flung, smooth(0, 0.1, reload));
  else if (reload < 0.34) hand = curve(flung, new Vector3(1, back + 12, shoulder + 9), quiver, smooth(0.1, 0.34, reload));
  else if (reload < 0.4) hand = quiver.clone();
  else if (reload < 0.55) hand = quiver.clone().lerp(pulled, smooth(0.4, 0.55, reload));
  else if (reload < 0.74) hand = curve(pulled, new Vector3(9, back + 7, 2), rest, smooth(0.55, 0.74, reload));
  else hand = onString(drawn);

  // The arrow comes out of the quiver point last, then swings round to lie along the bow arm.
  const swing = smooth(0.46, 0.74, reload);
  const side = new Vector3(0.75, -0.25, -0.6).normalize();
  const arrow = reload < 0.38 ? null : curve(out.clone().negate(), side, AIM, swing).normalize();
  const reaching = smooth(0.08, 0.3, reload) * (1 - smooth(0.5, 0.74, reload)) * ease;
  const elbow = new Vector3(-0.35, 0.25, 1).lerp(new Vector3(0.75, 0.9, 0.5), reaching).normalize();
  // It hums for a moment after the arrow has gone.
  const hum = reload < 0.3 ? Math.sin(reload * 150) * 1.4 * (1 - reload / 0.3) ** 2 : 0;
  return { hand, elbow, arrow, string: STRING + drawn + hum, reaching };
}

/** Bends an arm so that its hand comes to a place, as far as it can reach. */
export function reachFor(upper: Object3D, lower: Object3D, { arm, fore }: Build, shoulder: Vector3, hand: Vector3, elbow: Vector3, amount: number): void {
  const way = hand.clone().sub(shoulder);
  const far = Math.min(way.length(), (arm + fore) * 0.995);
  way.normalize();
  const along = (arm * arm - fore * fore + far * far) / (2 * far);
  const off = Math.sqrt(Math.max(0, arm * arm - along * along));
  const out = elbow.clone().addScaledVector(way, -elbow.dot(way)).normalize();
  const first = way.clone().multiplyScalar(along).addScaledVector(out, off);
  const second = way.clone().multiplyScalar(far).sub(first).normalize();
  const turn = new Quaternion().setFromUnitVectors(DOWN, first.normalize());
  const bend = new Quaternion().setFromUnitVectors(DOWN, second.applyQuaternion(turn.clone().invert()));
  upper.quaternion.slerp(turn, amount);
  lower.quaternion.slerp(bend, amount);
}

export type ArcherJoints = Record<UprightJoint, Object3D>;
