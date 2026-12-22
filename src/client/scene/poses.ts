import { HIP, type Puppet } from './models';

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
  /** 0 to 1 as it gets ready for its next. */
  windUp: number;
  /** 0 to 1: how far a bow is raised. */
  aiming: number;
  gesture: Gesture | null;
  sinceGesture: number;
  /** Since it died, or null. */
  sinceDeath: number | null;
}

/** Movements for abilities. */
export type Gesture = 'spin' | 'slam' | 'raise';
export const GESTURE_SECONDS: Record<Gesture, number> = { spin: 0.45, slam: 0.5, raise: 0.6 };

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
export function pose({ joints: j, model }: Puppet, m: Motion): void {
  const step = Math.sin(m.stride) * m.walking;
  const lift = Math.cos(m.stride) * m.walking;
  const breath = Math.sin(m.time * 2) * 0.03;
  for (const joint of Object.values(j)) joint.rotation.set(0, 0, 0);

  // Legs: one forward as the other goes back, each knee bending on the way forward.
  j.legL.rotation.z = step * 0.75;
  j.legR.rotation.z = -step * 0.75;
  j.shinL.rotation.z = -Math.max(0, lift) * 0.95;
  j.shinR.rotation.z = -Math.max(0, -lift) * 0.95;
  j.body.position.y = HIP + Math.abs(lift) * 2.2 - m.walking * 1.4;
  j.torso.rotation.z = -model.stoop - m.walking * 0.1;
  j.torso.rotation.y = step * 0.14;
  j.head.rotation.z = model.stoop * 0.8 + breath;
  j.cape.rotation.z = -0.1 - m.walking * (0.45 + Math.sin(m.stride * 2) * 0.09) - breath;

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
      const drawn = m.sinceAttack < 0.12 ? 0 : m.windUp;
      j.torso.rotation.y = mix(j.torso.rotation.y, -1.35, aiming);
      j.head.rotation.y = 1.25 * aiming;
      j.armL.rotation.x = mix(0.12, 1.5, aiming);
      j.armL.rotation.z *= 1 - aiming;
      j.foreL.rotation.z = mix(0.35, 0, aiming);
      j.toolL.rotation.y = mix(Math.PI / 2, 0, aiming);
      j.armR.rotation.x = mix(-0.12, mix(0.75, -1.25, drawn), aiming);
      j.armR.rotation.z = mix(j.armR.rotation.z, 0.5, aiming);
      j.foreR.rotation.x = mix(0, mix(0.6, 2.5, drawn), aiming);
      j.foreR.rotation.z = mix(0.35, 0, aiming);
      break;
    }
    case 'staff':
      j.armR.rotation.z = 0.85 + breath;
      j.foreR.rotation.z = 0.7;
      j.armL.rotation.z = 0.3 + breath;
      j.foreL.rotation.z = 0.9;
      break;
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
    }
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
