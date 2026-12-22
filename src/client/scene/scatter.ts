/** A number from 0 to 1 that looks random but is always the same for the same input. */
export function scatter(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const LATTICE = 32;
const lattice = Float32Array.from({ length: LATTICE ** 3 }, (_, i) => scatter(i * 1.731 + 5.3));

/** Smooth noise from 0 to 1. */
export function noise(x: number, y: number, z: number): number {
  const [fx, fy, fz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  let [u, v, w] = [x - fx, y - fy, z - fz];
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  w = w * w * (3 - 2 * w);
  const m = LATTICE - 1;
  const [x0, x1] = [fx & m, (fx + 1) & m];
  const [y0, y1] = [(fy & m) << 5, ((fy + 1) & m) << 5];
  const [z0, z1] = [(fz & m) << 10, ((fz + 1) & m) << 10];
  const row = (yy: number, zz: number) => lattice[x0 + yy + zz]! * (1 - u) + lattice[x1 + yy + zz]! * u;
  return (row(y0, z0) * (1 - v) + row(y1, z0) * v) * (1 - w) + (row(y0, z1) * (1 - v) + row(y1, z1) * v) * w;
}
