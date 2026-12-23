import { carve, type MaterialId, type Shape } from './paint';

// The carved surround of the bars and buttons at the foot of the window.

const [WIDE, MARGIN, TALL] = [708, 44, 179];
/** Heights down the frame: the foot of the attributes, the middle of the bars, and their foot. */
const [PLAQUE, POINT, RAIL] = [29, 50, 88];

/** Ironwork for both ends, drawn once for the left and mirrored for the right. */
function both(of: MaterialId, line: number, points: string): Shape[] {
  const flip = points.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x: string, y: string) => `${WIDE - Number(x)} ${y}`);
  return [points, flip].map((path) => ({ of, path, line }));
}

const OUTLINE = `M4 ${PLAQUE}H704L734 ${POINT} 712 80V${TALL + 6}H-4V80L-26 ${POINT}Z`;

const SHAPES: Shape[] = [
  // Scrolls behind the corners.
  ...both('oldiron', 3, 'M-2 100C-22 100 -36 114 -30 126C-26 133 -15 130 -17 122C-18 118 -23 118 -23 122'),
  ...both('oldiron', 2.4, 'M-2 116C-10 134 -36 136 -34 154C-32 164 -20 162 -21 154C-22 150 -27 150 -27 154'),
  ...both('oldiron', 3, 'M-2 140C-6 156 -22 160 -24 180'),
  ...both('oldiron', 2, 'M-8 131C-14 142 -10 150 -4 154M-22 108C-30 102 -34 96 -30 88'),
  ...both('oldiron', 2.4, 'M132 29C112 28 104 12 114 7C122 4 126 13 120 16M104 28C96 26 90 20 92 14'),
  { of: 'basalt', path: `M156 1H552L586 ${PLAQUE + 3}H122Z`, deep: 3 },
  { of: 'oldiron', path: `M122 ${PLAQUE}L156 2H552L586 ${PLAQUE}`, line: 3 },
  { of: 'basalt', path: OUTLINE, deep: 4 },
  { of: 'oldiron', path: OUTLINE, line: 4.6 },
  { of: 'oldiron', path: `M-2 ${RAIL}H710`, line: 3.4 },
  { of: 'oldiron', path: `M478 ${RAIL}V${TALL}`, line: 2.4 },
  // Spear points at the ends, and bosses where the bars meet.
  ...[[-26, -1], [734, 1]].map(([x, d]): Shape => ({ of: 'oldiron', path: `M${x! + d! * 17} ${POINT}L${x! - d! * 2} ${POINT - 11}L${x! - d! * 10} ${POINT}L${x! - d! * 2} ${POINT + 11}Z`, deep: 6 })),
  { of: 'oldiron', path: `M354 ${PLAQUE - 11}L365 ${PLAQUE}L354 ${PLAQUE + 11}L343 ${PLAQUE}Z`, deep: 6 },
  { of: 'oldiron', path: `M354 ${RAIL - 6}L362 ${RAIL}L354 ${RAIL + 6}L346 ${RAIL}Z`, deep: 4 },
  { of: 'gold', path: `M354 ${PLAQUE}l0.01 0`, line: 5 },
  ...both('oldiron', 5.4, `M6 ${RAIL + 9}l0.01 0M6 171l0.01 0`),
];

export function makeFrame(footer: HTMLElement): void {
  const canvas = carve(WIDE + MARGIN * 2, TALL, 2, SHAPES.map((s) => ({ ...s, path: shifted(s.path) })));
  canvas.id = 'frame';
  canvas.setAttribute('aria-hidden', 'true');
  footer.prepend(canvas);
}

/** Moves an outline over by the margin. Corners given by one number (H) move as well; V and small steps (l) do not. */
function shifted(path: string): string {
  return path.replace(/([MLCHVl])([^MLCHVlZ]*)/g, (_, letter: string, rest: string) => {
    if (letter === 'V' || letter === 'l') return letter + rest;
    let n = 0;
    return letter + rest.replace(/-?[\d.]+/g, (v) => (letter === 'H' || n++ % 2 === 0 ? String(Number(v) + MARGIN) : v));
  });
}
