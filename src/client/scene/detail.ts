/**
 * How many times the usual number of triangles everything is made of. Set when building:
 * VITE_DETAIL=5 makes the high-detail test version.
 */
export const DETAIL = Number(import.meta.env.VITE_DETAIL ?? 1);

/** The same, along one direction of a surface. */
export const FINER = Math.sqrt(DETAIL);

/** A number of steps along one direction of a surface, made finer to match. */
export const fine = (steps: number) => Math.round(steps * FINER);
