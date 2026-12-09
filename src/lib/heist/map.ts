// Holiday Heist world map: tap areas made from Double C's Pixel World Map (scripts in the PR notes). mask.json holds,
// at 2x the 854 by 540 map, one run-length row per pixel line for the 20 traced countries and for the continents.
// The map pack has no Antarctica or Arctic, so the screen adds an ice strip at the bottom and a North Pole star.
import type { ContinentId } from './types';

export const MAP_W = 854, MAP_H = 540, ICE_H = 64, VIEW_H = MAP_H + ICE_H;
export const NORTH_POLE = { x: 300, y: 14 };
export const ANTARCTICA = { x: 560, y: MAP_H + ICE_H / 2 };

interface Mask { w: number; h: number; codes: string[]; countries: number[][]; continents: number[][]; dots: Record<string, [number, number]> }
let mask: Mask | null = null;
let loading: Promise<Mask | null> | null = null;
export function loadMask(): Promise<Mask | null> {
  if (mask) return Promise.resolve(mask);
  if (!loading) loading = fetch('/heist/map/mask.json').then((r) => (r.ok ? r.json() : null)).then((m: Mask | null) => { mask = m; return m; }).catch(() => null);
  return loading;
}
export const maskReady = () => !!mask;
const CONT: ContinentId[] = ['na', 'sa', 'eu', 'af', 'as', 'oc'];

function at(rows: number[][], X: number, Y: number): number {
  const r = rows[Y]; if (!r) return 0;
  for (let i = 0; i < r.length; i += 3) { if (X < r[i]) return 0; if (X < r[i] + r[i + 1]) return r[i + 2]; }
  return 0;
}
// Nearest label within a few pixels, so small countries are easy to tap with a finger.
function near(rows: number[][], x: number, y: number, radius: number): number {
  const X = Math.round(x * 2), Y = Math.round(y * 2);
  const hit = at(rows, X, Y); if (hit) return hit;
  for (let r = 2; r <= radius * 2; r += 2) {
    for (let a = 0; a < 16; a++) {
      const v = at(rows, Math.round(X + Math.cos((a / 16) * Math.PI * 2) * r), Math.round(Y + Math.sin((a / 16) * Math.PI * 2) * r));
      if (v) return v;
    }
  }
  return 0;
}
// x and y are in map pixels (0 to 854, 0 to 604 with the ice strip).
export function countryAt(x: number, y: number, radius = 7): string | null {
  if (y >= MAP_H) return 'aq';
  if (Math.hypot(x - NORTH_POLE.x, y - NORTH_POLE.y) < 18) return 'np';
  if (!mask) return null;
  const v = near(mask.countries, x, y, radius);
  return v ? mask.codes[v - 1] : null;
}
export function continentAt(x: number, y: number): ContinentId | null {
  if (y >= MAP_H) return 'an';
  if (!mask) return null;
  const v = near(mask.continents, x, y, 4);
  return v ? CONT[v - 1] : null;
}
// Build Queue 909: four quest countries are not traced in the map pack, so they get a dot only (no tap area).
const EXTRA_DOTS: Record<string, { x: number; y: number }> = { de: { x: 426, y: 212 }, is: { x: 362, y: 168 }, et: { x: 502, y: 315 }, ph: { x: 712, y: 295 } };
export function dotOf(code: string): { x: number; y: number } {
  if (code === 'np') return NORTH_POLE;
  if (code === 'aq') return ANTARCTICA;
  const d = mask?.dots[code];
  if (d) return { x: d[0] / 2, y: d[1] / 2 };
  return EXTRA_DOTS[code] ?? { x: MAP_W / 2, y: MAP_H / 2 };
}
// Direction words for a gentle "Try further south" hint.
export function directionTo(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const dx = to.x - from.x, dy = to.y - from.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'further east (right)' : 'further west (left)';
  return dy > 0 ? 'further south (down)' : 'further north (up)';
}
