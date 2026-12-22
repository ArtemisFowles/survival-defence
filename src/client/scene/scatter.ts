/** A number from 0 to 1 that looks random but is always the same for the same input. */
export function scatter(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
