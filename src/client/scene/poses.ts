import type { Object3D } from 'three';
import type { Beast, Puppet, Upright } from './models';
import { archery, BOW_ARM, reachFor } from './archery';
import { BEAST_HEIGHT, SPIDER_HEIGHT, spiderSpread, type BeastJoint, type SpiderJoint, type UprightJoint } from './skeletons';

/** Everything that decides how a figure is standing at one moment. Times are in seconds. */
export interface Motion {
  /** Runs on for as long as the figure lives, for breathing and swaying. */
  time: number;
  /** How far through its steps it is, in radians. */
  stride: number;
  /** 0 standing, 1 walking. */
  walking: number;
  /** Since its last attack. */
  sinceAttack: number;
  /** Which hand struck last, for those that use both. */
  leftHand: boolean;
  /** 0 to 1 as it gets ready for its next. */
  windUp: number;
  /** For archers: 0 as an arrow leaves, 1 when the next is drawn. And 0 to 1 for how much time there is between. */
  reload: number;
  leisure: number;
  /** 0 to 1: how far a bow is raised. */
  aiming: number;
  /** Spinning round and round, for as long as it lasts. */
  whirling: boolean;
  gesture: Gesture | null;
  sinceGesture: number;
  /** Since it died, or null. */
  sinceDeath: number | null;
}

/** Movements for abilities. */
export type Gesture = 'spin' | 'slam' | 'raise' | 'thrust' | 'chop';
export const GESTURE_SECONDS: Record<Gesture, number> = { spin: 0.45, slam: 0.5, raise: 0.6, thrust: 0.4, chop: 0.55 };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3;
/** Up and back down again as t goes from 0 to 1. */
const hump = (t: number) => Math.sin(clamp(t) * Math.PI);

const STRIKE = 0.13;
const RECOVER = 0.28;

/** For a swing: 0 at rest, up to 1 fully raised, and `through` from 0 to 1 as it comes down. */
function swing({ sinceAttack, windUp }: Motion): { raised: number; through: number } {
  if (sinceAttack < STRIKE) {
    const t = ease(sinceAttack / STRIKE);
    return { raised: 1 - t, through: t };
  }
  const settling = 1 - clamp((sinceAttack - STRIKE) / RECOVER);
  return { raised: windUp * (1 - settling), through: settling };
}

/** Bends every joint of a figure to suit a moment. */
export function pose(puppet: Puppet, motion: Omit<Motion, 'time'>, time: number): void {
  const m = motion as Motion;
  m.time = time;
  for (const name in puppet.joints) (puppet.joints as Record<string, Object3D>)[name]!.rotation.set(0, 0, 0);
  // Naming both halves lets the compiler match the joints to the body.
  const { model } = puppet;
  if (model.body === 'upright') poseUpright(puppet.joints as Record<UprightJoint, Object3D>, model, m);
  else if (model.body === 'beast') poseBeast(puppet.joints as Record<BeastJoint, Object3D>, model, m);
  else poseSpider(puppet.joints as Record<SpiderJoint, Object3D>, m);
}

/** On four legs, biting or goring to attack. */
function poseBeast(j: Record<BeastJoint, Object3D>, { gait }: Beast, m: Motion): void {
  const bounding = gait === 'bound';
  const reach = (bounding ? 0.85 : 0.6) * m.walking;
  // Bounding keeps each pair nearly together; trotting pairs opposite corners.
  const legs = [
    { upper: j.foreL, lower: j.pawL, at: 0, front: true },
    { upper: j.foreR, lower: j.pawR, at: bounding ? 0.5 : Math.PI, front: true },
    { upper: j.hindL, lower: j.hockL, at: bounding ? 2.6 : Math.PI, front: false },
    { upper: j.hindR, lower: j.hockR, at: bounding ? 3.1 : 0, front: false },
  ];
  for (const { upper, lower, at, front } of legs) {
    const bend = Math.max(0, Math.cos(m.stride + at)) * m.walking;
    upper.rotation.z = Math.sin(m.stride + at) * reach + (front ? 0.08 : -0.3);
    lower.rotation.z = (front ? -bend * 1.1 - 0.08 : bend * 0.5 + 0.3) - (front ? 0 : bend * 0.9);
  }
  const { raised, through } = swing(m);
  j.body.position.set(raised * -4 + through * 8, BEAST_HEIGHT + Math.sin(m.stride * (bounding ? 1 : 2)) * (bounding ? 2.6 : 1) * m.walking, 0);
  j.body.rotation.z = (bounding ? Math.cos(m.stride) * 0.11 * m.walking : 0) + raised * 0.1 - through * 0.08;
  j.head.rotation.z = -0.12 + Math.sin(m.time * 2) * 0.04 - Math.cos(m.stride) * 0.1 * m.walking;
  // A hound snaps downwards; a boar tosses its head up.
  j.head.rotation.z += bounding ? raised * 0.5 - through * 0.35 : -raised * 0.55 + through * 0.65;
  j.tail.rotation.set(0, Math.sin(m.time * (gait === 'stalk' ? 1.6 : 7)) * 0.25, gait === 'stalk' ? 0 : m.walking * -0.25);
  if (gait === 'stalk') {
    // Wings half folded, beating as it hurries or rears, and thrown wide on landing.
    const wide = m.gesture ? hump(m.sinceGesture / GESTURE_SECONDS[m.gesture]) : 0;
    const beat = Math.sin(m.time * (2 + m.walking * 6)) * (0.07 + 0.2 * m.walking);
    const up = 0.62 + beat + raised * 0.35 - through * 0.5 - wide * 0.7;
    j.wingL.rotation.set(up, 0.5 - wide * 0.5, 0);
    j.wingR.rotation.set(-up, -0.5 + wide * 0.5, 0);
    j.body.rotation.z += wide * 0.16;
    j.head.rotation.z += wide * 0.25;
  }

  if (m.sinceDeath !== null) {
    const fall = ease(m.sinceDeath / 0.4);
    j.body.rotation.x = fall * 1.5;
    j.body.position.y = BEAST_HEIGHT + (8 - BEAST_HEIGHT) * fall;
    for (const { upper } of legs) upper.rotation.z += fall * 0.35;
    j.head.rotation.z -= fall * 0.3;
  }
}

/** On eight legs, moved in two sets of four, rearing up to spit. */
function poseSpider(j: Record<SpiderJoint, Object3D>, m: Motion): void {
  const { raised, through } = swing(m);
  const curl = m.sinceDeath === null ? 0 : ease(m.sinceDeath / 0.45);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const row = i % 4;
    const phase = m.stride + ((row + (side > 0 ? 1 : 0)) % 2) * Math.PI;
    const lift = Math.max(0, Math.cos(phase)) * m.walking * 0.3 + (row === 0 ? raised * 0.5 : 0);
    // Spread like a fan, the front legs forward and the back legs behind.
    const spread = side * spiderSpread(i);
    j[`leg${i}` as SpiderJoint].rotation.set(-side * (lift + curl * 1.1), side * (spread + Math.sin(phase) * 0.28 * m.walking), 0, 'YXZ');
  }
  j.body.position.set(through * 5, SPIDER_HEIGHT + Math.abs(Math.sin(m.stride)) * m.walking + Math.sin(m.time * 2.4) * 0.5, 0);
  j.body.rotation.z = raised * 0.4 - through * 0.12;
  j.belly.rotation.z = -raised * 0.55 + through * 0.3 + Math.sin(m.time * 2.4) * 0.03;
  j.head.rotation.z = raised * 0.3;
  if (curl > 0) {
    // Over on its back.
    j.body.rotation.x = curl * Math.PI;
    j.body.position.y = SPIDER_HEIGHT + hump(curl) * 10 - curl * 4;
  }
}

function poseUpright(j: Record<UprightJoint, Object3D>, model: Upright, m: Motion): void {
  const step = Math.sin(m.stride) * m.walking;
  const lift = Math.cos(m.stride) * m.walking;
  const breath = Math.sin(m.time * 2) * 0.03;

  // Legs: one forward as the other goes back, each knee bending on the way forward.
  j.legL.rotation.z = step * 0.75;
  j.legR.rotation.z = -step * 0.75;
  j.shinL.rotation.z = -Math.max(0, lift) * 0.95;
  j.shinR.rotation.z = -Math.max(0, -lift) * 0.95;
  j.body.position.y = model.build.hip + Math.abs(lift) * 2.2 - m.walking * 1.4;
  j.torso.rotation.z = -model.stoop - m.walking * 0.1;
  j.torso.rotation.y = step * 0.14;
  j.head.rotation.z = model.stoop * 0.8 + breath;
  j.cape.rotation.z = -0.1 - m.walking * (0.27 + Math.sin(m.stride * 2) * 0.09) - breath;

  j.hem.rotation.z = m.walking * (0.16 + Math.sin(m.stride * 2 - 1.2) * 0.14) - Math.sin(m.time * 1.3) * 0.05;
  j.hem.rotation.x = Math.sin(m.time * 0.9) * 0.05;

  // Arms: opposite to the legs.
  j.armL.rotation.set(0.12, 0, -step * 0.6 + breath);
  j.armR.rotation.set(-0.12, 0, step * 0.6 + breath);
  j.foreL.rotation.z = j.foreR.rotation.z = 0.35;

  switch (model.fighting) {
    case 'sword': {
      const { raised, through } = swing(m);
      j.armR.rotation.z = mix(mix(step * 0.4 + 0.15, 2.5, raised), 0.35, through);
      j.armR.rotation.x = mix(-0.15, -0.5, raised) + through * 0.55;
      j.foreR.rotation.z = mix(0.35, 0.8, raised) - through * 0.35;
      j.torso.rotation.y += -0.6 * raised + 0.7 * through;
      j.torso.rotation.z -= through * 0.22;
      // The shield stays in front.
      j.armL.rotation.z = 0.5 - step * 0.2;
      j.foreL.rotation.set(0, 0.5, 0.75);
      break;
    }
    case 'axe': {
      // Both hands on the haft, carried across the body and brought down from high up.
      const { raised, through } = swing(m);
      j.armR.rotation.set(mix(mix(0.1, -0.15, raised), 0.25, through), 0, mix(mix(0.35 + step * 0.2, 2.9, raised), 0.5, through));
      j.foreR.rotation.z = mix(mix(0.9, 1.1, raised), 0.15, through);
      j.armL.rotation.set(mix(-0.35, -0.2, raised), 0, mix(mix(0.6 + step * 0.2, 2.7, raised), 0.75, through));
      j.foreL.rotation.set(-0.5, 0, mix(1.1, 0.4, through));
      j.toolR.rotation.y = mix(mix(0.8, 0.2, raised), 0, through);
      j.torso.rotation.y += -0.45 * raised + 0.4 * through;
      j.torso.rotation.z += raised * 0.2 - through * 0.42;
      break;
    }
    case 'daggers': {
      // Quick cuts from alternate hands, blades held low between them.
      const { raised, through } = swing(m);
      const [near, far] = m.leftHand ? [j.armL, j.armR] : [j.armR, j.armL];
      const [nearFore, farFore] = m.leftHand ? [j.foreL, j.foreR] : [j.foreR, j.foreL];
      const side = m.leftHand ? -1 : 1;
      near.rotation.set(-side * (0.35 + raised * 0.7 - through * 0.75), 0, mix(mix(-0.25 + side * step * 0.5, 0.7, raised), 1.45, through));
      nearFore.rotation.z = mix(mix(0.9, 1.5, raised), 0.1, through);
      far.rotation.set(side * 0.35, 0, -0.2 - side * step * 0.5);
      farFore.rotation.z = 1;
      j.torso.rotation.y += side * (through * 0.7 - raised * 0.45);
      j.torso.rotation.z -= through * 0.15;
      break;
    }
    case 'orb': {
      // One palm holds the lightning; the attack pushes it forward.
      const { raised, through } = swing(m);
      j.armR.rotation.z = mix(mix(0.55 + breath, 0.1, raised), 1.55, through);
      j.foreR.rotation.z = mix(mix(1, 1.9, raised), 0.05, through);
      j.armL.rotation.set(0.35, 0, 0.1 - step * 0.4 + raised * 0.6);
      j.foreL.rotation.z = 0.5 + raised * 0.6;
      j.torso.rotation.y += -0.35 * raised + 0.4 * through;
      break;
    }
    case 'claws': {
      const { raised, through } = swing(m);
      const sway = 0.35;
      j.armL.rotation.z = mix(sway - step * 0.7, 2.5, raised) + through * 0.75;
      j.armR.rotation.z = mix(sway + step * 0.7, 2.2, raised) + through * 0.95;
      j.armL.rotation.x = 0.25 + raised * 0.3;
      j.armR.rotation.x = -0.25 - raised * 0.3;
      j.foreL.rotation.z = j.foreR.rotation.z = 0.5;
      j.torso.rotation.z += raised * 0.3 - through * 0.3;
      j.head.rotation.z += through * 0.2;
      break;
    }
    case 'bow': {
      // Side on, with the left arm out towards the target and the right hand at the string.
      const { aiming } = m;
      const { hand, elbow, reaching } = archery(model.build, m.reload, m.leisure);
      const kick = m.reload < 0.16 ? 1 - m.reload / 0.16 : 0;
      j.torso.rotation.y = mix(j.torso.rotation.y, -1.35 - reaching * 0.2, aiming);
      j.torso.rotation.x = -reaching * 0.1 * aiming;
      j.head.rotation.y = (1.25 + reaching * 0.2) * aiming;
      j.head.rotation.x = reaching * 0.12 * aiming;
      j.armL.rotation.x = mix(0.12, BOW_ARM - kick * 0.07 - reaching * 0.16, aiming);
      j.armL.rotation.z *= 1 - aiming;
      j.foreL.rotation.z = mix(0.35, 0, aiming);
      j.toolL.rotation.y = mix(Math.PI / 2, 0, aiming);
      reachFor(j.armR, j.foreR, model.build, j.armR.position, hand, elbow, aiming);
      break;
    }
    case 'spear': {
      // Held level in both hands, drawn back and driven straight forward.
      const { raised, through } = swing(m);
      const back = mix(mix(-0.35 + step * 0.15, -1, raised), 0.95, through);
      const bent = mix(mix(1.15, 1.9, raised), 0.35, through);
      j.armR.rotation.set(-0.1, 0, back);
      j.foreR.rotation.z = bent;
      j.toolR.rotation.z = -(back + bent) + j.torso.rotation.z * -1 + 0.1 - through * 0.08;
      j.armL.rotation.set(-0.5, 0, mix(0.3 - step * 0.15, 0.95, through));
      j.foreL.rotation.set(-0.95, 0, mix(0.85, 0.4, through));
      j.torso.rotation.y += -0.5 * raised + 0.55 * through;
      j.torso.rotation.z -= through * 0.2;
      break;
    }
    case 'staff': {
      const { raised, through } = swing(m);
      j.armR.rotation.z = 0.85 + breath + raised * 0.5 + through * 0.35;
      j.foreR.rotation.z = 0.7 - through * 0.5;
      j.toolR.rotation.z = -through * 0.8;
      j.armL.rotation.z = 0.3 + breath + raised * 0.7;
      j.foreL.rotation.z = 0.9;
      j.torso.rotation.z -= through * 0.15;
      break;
    }
  }

  if (m.gesture && m.sinceGesture < GESTURE_SECONDS[m.gesture]) {
    const t = m.sinceGesture / GESTURE_SECONDS[m.gesture];
    const most = hump(t);
    switch (m.gesture) {
      case 'spin':
        // Once round with the blade held straight out.
        j.body.rotation.y = -ease(t) * Math.PI * 2;
        j.armR.rotation.set(-1.45 * Math.min(1, most * 2.5), 0, 0);
        j.foreR.rotation.z = 0;
        j.toolR.rotation.z = -1.5 * Math.min(1, most * 2.5);
        break;
      case 'slam': {
        const jump = hump(t / 0.4);
        const crouch = t > 0.4 ? hump((t - 0.4) / 0.6) : 0;
        j.body.position.y += jump * 20 - crouch * 7;
        j.armR.rotation.z = mix(0.3, 2.7, jump);
        j.armL.rotation.z = mix(0.5, 2.5, jump);
        j.torso.rotation.z -= crouch * 0.55;
        j.legL.rotation.z = crouch * 0.9;
        j.legR.rotation.z = -crouch * 0.3 + jump * 0.4;
        j.shinL.rotation.z = -crouch * 1.1;
        j.shinR.rotation.z = -crouch * 0.6 - jump * 0.8;
        break;
      }
      case 'raise':
        j.armR.rotation.z += most * 1.3;
        j.armL.rotation.z += most * 1.7;
        j.toolR.rotation.z = -most * 1.1;
        j.head.rotation.z += most * 0.25;
        break;
      case 'thrust':
        // Both hands pushed out at the target.
        j.armR.rotation.z = mix(j.armR.rotation.z, 1.5, most);
        j.armL.rotation.z = mix(j.armL.rotation.z, 1.5, most);
        j.foreR.rotation.z = mix(j.foreR.rotation.z, 0.1, most);
        j.foreL.rotation.z = mix(j.foreL.rotation.z, 0.1, most);
        j.torso.rotation.z -= most * 0.22;
        break;
      case 'chop': {
        const up = clamp(t / 0.35) * (1 - ease((t - 0.35) / 0.15));
        const down = ease((t - 0.35) / 0.15) * (1 - clamp((t - 0.75) / 0.25));
        j.armR.rotation.z = mix(mix(j.armR.rotation.z, 3, up), 0.3, down);
        j.armL.rotation.z = mix(mix(j.armL.rotation.z, 2.9, up), 0.45, down);
        j.foreR.rotation.z = mix(j.foreR.rotation.z, 0.1, down);
        j.toolR.rotation.y *= 1 - Math.max(up, down);
        j.torso.rotation.z += up * 0.25 - down * 0.75;
        j.body.position.y -= down * 5;
        break;
      }
    }
  }

  if (m.whirling) {
    j.body.rotation.y = -m.time * 19;
    j.torso.rotation.set(0, 0, -0.18);
    j.armR.rotation.set(-1.4, 0, 0.1);
    j.armL.rotation.set(1.1, 0, 0.7);
    j.foreR.rotation.z = j.foreL.rotation.z = 0.1;
    j.toolR.rotation.set(0, 0, -1.45);
    j.cape.rotation.z = -1.1;
    j.hem.rotation.z = 0.5;
  }

  if (m.sinceDeath !== null) {
    // Knocked over backwards.
    const fall = ease(m.sinceDeath / 0.4);
    j.body.rotation.z = fall * 1.5;
    j.body.position.y = mix(j.body.position.y, 9, fall);
    j.armL.rotation.z = j.armR.rotation.z = fall * 1.3;
    j.legL.rotation.z = fall * 0.5;
    j.shinL.rotation.z = -fall * 0.7;
  }
}
