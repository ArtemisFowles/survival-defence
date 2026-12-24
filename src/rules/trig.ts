// Browsers may differ in the last digit of Math.sin and the like, and with several players every browser
// must work out exactly the same game. These use only sums, products and square roots, which never differ.
// The rules must use these and never those of Math.

const HALF = Math.PI / 2;

/** Good for angles between plus and minus an eighth of a turn. */
function sineOf(x: number): number {
  const z = x * x;
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
}

function cosineOf(x: number): number {
  const z = x * x;
  return 1 - z / 2 + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.0875723212981748279e-9 - z * 1.13596475577881948265e-11)))));
}

export function sin(angle: number): number {
  const quarter = Math.round(angle / HALF);
  const x = angle - quarter * HALF;
  switch (((quarter % 4) + 4) % 4) {
    case 0:
      return sineOf(x);
    case 1:
      return cosineOf(x);
    case 2:
      return -sineOf(x);
    default:
      return -cosineOf(x);
  }
}

export const cos = (angle: number): number => sin(angle + HALF);

/** For x from 0 to 1. */
function arctangent(x: number): number {
  // Halving the angle twice makes it small enough for the series to be exact.
  let t = x / (1 + Math.sqrt(1 + x * x));
  t /= 1 + Math.sqrt(1 + t * t);
  const z = t * t;
  let sum = 0;
  for (let n = 21; n >= 1; n -= 2) sum = 1 / n - z * sum;
  return 4 * t * sum;
}

export function atan2(y: number, x: number): number {
  const [up, along] = [Math.abs(y), Math.abs(x)];
  if (up === 0 && along === 0) return 0;
  let angle = up <= along ? arctangent(up / along) : HALF - arctangent(along / up);
  if (x < 0) angle = Math.PI - angle;
  return y < 0 ? -angle : angle;
}

export const asin = (x: number): number => atan2(x, Math.sqrt(Math.max(0, 1 - x * x)));
