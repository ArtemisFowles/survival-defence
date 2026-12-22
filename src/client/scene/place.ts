import { Color, InstancedMesh, Object3D, type BufferGeometry, type Group, type Material } from 'three';
import type { Point } from '../../data/level';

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

/** Copies are drawn in batches by neighbourhood, so those out of sight cost nothing. */
const NEIGHBOURHOOD = 640;

export function addCopies(group: Group, shape: BufferGeometry, material: Material, copies: readonly Copy[], shadows: boolean): void {
  const batches = new Map<string, Copy[]>();
  for (const copy of copies) {
    const key = `${Math.floor(copy.x / NEIGHBOURHOOD)},${Math.floor(copy.y / NEIGHBOURHOOD)}`;
    batches.set(key, [...(batches.get(key) ?? []), copy]);
  }
  const dummy = new Object3D();
  const colour = new Color();
  for (const batch of batches.values()) {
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
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
