/** Experience needed to go from this level to the next. */
export function experienceForNextLevel(level: number): number {
  return 60 + 50 * (level - 1);
}
