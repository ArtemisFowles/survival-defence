import { Color, InstancedMesh, Object3D, type BufferGeometry, type Group, type Material } from 'three';
import type { Point } from '../../data/level';
import { SHADOW_ONLY } from './materials';
import { scatter } from './scatter';

/** One copy of something there are many of. */
export interface Copy extends Point {
  size?: number;
  turn?: number;
  height?: number;
  /** Extra length along its own x, and height along y. */
  long?: number;
  tall?: number;
  /** Leaning, in radians. */
  lean?: number;
  shade?: string;
}

/** How to draw a batch when the computer is slow. */
export interface Less {
  /** A shape with fewer faces. */
  shape?: BufferGeometry;
  /** Whether some copies can be left out. */
  thin?: boolean;
  /** What takes its place in the drawn look, or null for nothing. */
  toon?: BufferGeometry | null;
}

/** Draws everything in a group in full, or with less. `share` is how many of the copies that can be left out still stand. */
export function drawLess(group: Object3D, simple: boolean, share: number): void {
  group.traverse((thing) => {
    const kept = thing.userData as { full?: BufferGeometry; count?: number; less?: Less };
    if (!(thing instanceof InstancedMesh) || !kept.less || thing.material === SHADOW_ONLY) return;
    thing.geometry = (simple && kept.less.shape) || kept.full!;
    thing.count = kept.less.thin ? Math.round(kept.count! * share) : kept.count!;
    thing.visible = thing.count > 0;
  });
}

/** Copies are drawn in batches by neighbourhood, so those out of sight cost nothing. */
const NEIGHBOURHOOD = 480;

export function addCopies(group: Group, shape: BufferGeometry, material: Material, copies: readonly Copy[], shadows: boolean, less: Less = {}): void {
  const batches = new Map<string, Copy[]>();
  for (const copy of copies) {
    const key = `${Math.floor(copy.x / NEIGHBOURHOOD)},${Math.floor(copy.y / NEIGHBOURHOOD)}`;
    batches.set(key, [...(batches.get(key) ?? []), copy]);
  }
  const dummy = new Object3D();
  const colour = new Color();
  for (const batch of batches.values()) {
    // In no order, so that leaving out the last ones thins them evenly.
    if (less.thin) batch.sort((a, b) => scatter(a.x * 1.7 + a.y) - scatter(b.x * 1.7 + b.y));
    const mesh = new InstancedMesh(shape, material, batch.length);
    batch.forEach(({ x, y, size = 1, turn = 0, height = 0, long = 1, tall = 1, lean = 0, shade = '#ffffff' }, i) => {
      dummy.position.set(x, height, y);
      dummy.rotation.set(lean, turn, 0, 'YXZ');
      dummy.scale.set(size * long, size * tall, size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, colour.set(shade));
    });
    mesh.computeBoundingSphere();
    mesh.userData = { full: shape, count: batch.length, less };
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    if (material === SHADOW_ONLY) {
      mesh.count = 0;
      mesh.onBeforeShadow = () => (mesh.count = batch.length);
      mesh.onAfterShadow = () => (mesh.count = 0);
    }
    group.add(mesh);
  }
}
