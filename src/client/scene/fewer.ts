import { BufferAttribute, BufferGeometry } from 'three';

/**
 * The same shape with far fewer faces: points in the same small cube of space,
 * facing much the same way, become one. Every other property is kept from one of them.
 */
export function fewer(shape: BufferGeometry, cell: number): BufferGeometry {
  const at = shape.getAttribute('position');
  const facing = shape.getAttribute('normal');
  const groups = new Map<string, number>();
  const kept: number[] = [];
  const sums: number[] = [];
  const became = new Uint32Array(at.count);
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const key = [x, y, z].map((v) => Math.round(v / cell)).join() + (facing.getX(i) > 0 ? 'a' : 'b') + (facing.getZ(i) > 0 ? 'a' : 'b');
    let to = groups.get(key);
    if (to === undefined) {
      to = kept.length;
      groups.set(key, to);
      kept.push(i);
      sums.push(0, 0, 0, 0, 0, 0, 0);
    }
    became[i] = to;
    [x, y, z, facing.getX(i), facing.getY(i), facing.getZ(i), 1].forEach((v, k) => (sums[to * 7 + k]! += v));
  }
  const faces: number[] = [];
  const seen = new Set<string>();
  const corners = shape.index ? shape.index.count : at.count;
  for (let i = 0; i < corners; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => became[shape.index ? shape.index.getX(i + k) : i + k]!) as [number, number, number];
    if (a === b || b === c || a === c) continue;
    const least = Math.min(a, b, c);
    const key = a === least ? `${a},${b},${c}` : b === least ? `${b},${c},${a}` : `${c},${a},${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push(a, b, c);
  }
  const g = new BufferGeometry();
  for (const [name, from] of Object.entries(shape.attributes)) {
    const size = from.itemSize;
    const Kind = from.array.constructor as new (length: number) => Float32Array;
    const values = new Kind(kept.length * size);
    kept.forEach((i, to) => {
      for (let k = 0; k < size; k++) values[to * size + k] = from.array[i * size + k]!;
    });
    g.setAttribute(name, new BufferAttribute(values, size, from.normalized));
  }
  kept.forEach((_, i) => {
    const [x, y, z, nx, ny, nz, n] = sums.slice(i * 7, i * 7 + 7) as [number, number, number, number, number, number, number];
    const long = Math.hypot(nx, ny, nz) || 1;
    g.getAttribute('position').setXYZ(i, x / n, y / n, z / n);
    g.getAttribute('normal').setXYZ(i, nx / long, ny / long, nz / long);
  });
  g.setIndex(faces);
  return g;
}
