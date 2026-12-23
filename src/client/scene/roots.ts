import { CatmullRomCurve3, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import { ball, finish, join } from './shapes';
import { scatter } from './scatter';

const MADE = new Map<string, BufferGeometry>();
const BROWNS = ['#3a2716', '#463019', '#2d1f12', '#513a22'];

/** Vines and roots sprawled over a strip of ground that starts at the origin and runs along x. */
export function tangle(long: number, width: number): BufferGeometry {
  const key = `${Math.round(long)} ${width}`;
  const made = MADE.get(key) ?? weave(long, width);
  MADE.set(key, made);
  return made;
}

function weave(long: number, width: number): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const half = width / 2;
  const run = (points: Vector3[], thick: number, colour: string) => {
    const curve = new CatmullRomCurve3(points);
    const tube = new TubeGeometry(curve, points.length * 5, thick, 6);
    taper(tube, curve, points.length * 5, 6);
    parts.push(finish(tube, colour, [0, 0, 0], [0, 0, 0], [1, 1, 1]));
  };
  // Long ones that wind from end to end, over and under each other.
  for (let i = 0; i < 11; i++) {
    const start = scatter(i) * long * 0.12;
    const end = long * (0.8 + scatter(i + 20) * 0.2);
    const lane = ((i + 0.5) / 11 - 0.5) * width * 0.86;
    const steps = 9;
    const points = Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      const aside = lane * (0.45 + 0.55 * Math.min(1, t * 2.5)) + Math.sin(t * 9 + i * 1.7) * 11 + (scatter(i * 31 + k) - 0.5) * 16;
      return new Vector3(start + (end - start) * t, 2 + Math.max(0, Math.sin(t * 13 + i * 2.3)) * 9, Math.max(-half, Math.min(half, aside)));
    });
    run(points, 2.4 + scatter(i + 40) * 4.2, BROWNS[i % BROWNS.length]!);
  }
  // Short ones that break out of the ground and curl over to snatch at legs.
  for (let i = 0; i < 26; i++) {
    const x = long * (0.05 + 0.92 * ((i + scatter(i + 60)) / 26));
    const z = (scatter(i + 70) * 2 - 1) * half * 0.88;
    const way = scatter(i + 80) * Math.PI * 2;
    const [dx, dz] = [Math.cos(way), Math.sin(way)];
    const tall = 13 + scatter(i + 90) * 17;
    const at = (away: number, up: number) => new Vector3(x + dx * away, up, z + dz * away);
    run([at(0, -3), at(3, tall * 0.6), at(10, tall), at(18, tall * 0.8), at(20, tall * 0.4)], 2 + scatter(i + 100) * 1.4, BROWNS[(i + 1) % BROWNS.length]!);
    if (i % 3 === 0) parts.push(ball(2.6, '#5f7a34', [x + dx * 10, tall + 1.5, z + dz * 10], [1.6, 0.4, 1]));
  }
  return join(...parts);
}

/** Thins a tube towards its far end. */
function taper(tube: BufferGeometry, curve: CatmullRomCurve3, rings: number, round: number): void {
  const at = tube.getAttribute('position');
  const spot = new Vector3();
  for (let ring = 0; ring <= rings; ring++) {
    const middle = curve.getPointAt(ring / rings);
    const thin = 1 - 0.8 * (ring / rings) ** 1.5;
    for (let k = 0; k <= round; k++) {
      const i = ring * (round + 1) + k;
      spot.fromBufferAttribute(at, i).sub(middle).multiplyScalar(thin).add(middle);
      at.setXYZ(i, spot.x, spot.y, spot.z);
    }
  }
  tube.computeVertexNormals();
}
