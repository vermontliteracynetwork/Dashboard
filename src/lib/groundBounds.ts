import type { GroundBounds } from '../types';

// The saved town ground size (moved out of the removed routes/world/townLayout.ts in V2 Phase 1, Build Queue 976).
// The live world is gone, but saved rows still carry this field, so loading keeps it valid.
export const GROUND_HALF = 22;
export const DEFAULT_GROUND_BOUNDS: GroundBounds = { north: GROUND_HALF, south: GROUND_HALF, east: GROUND_HALF, west: GROUND_HALF };
const GROUND_BOUNDS_MIN = 12;
const GROUND_BOUNDS_MAX = 150;

export function clampGroundBoundsValue(v: number): number {
  return Math.min(GROUND_BOUNDS_MAX, Math.max(GROUND_BOUNDS_MIN, v));
}

export function sanitizeGroundBounds(raw: unknown): GroundBounds {
  const r = raw as Partial<GroundBounds> | null | undefined;
  const edge = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? clampGroundBoundsValue(v) : fallback;
  return {
    north: edge(r?.north, GROUND_HALF),
    south: edge(r?.south, GROUND_HALF),
    east: edge(r?.east, GROUND_HALF),
    west: edge(r?.west, GROUND_HALF),
  };
}
