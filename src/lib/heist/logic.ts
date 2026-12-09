// Holiday Heist puzzle rules with no screen attached, so the tests can prove every puzzle can be solved.

// ---------------------------------------------------------------- pipes (N1 E2 S4 W8)
export const SHAPE: Record<string, number> = { h: 10, v: 5, ld: 12, ur: 3, x1: 3, x2: 2, x3: 12, x4: 5 };
const rot = (m: number) => ((m << 1) | (m >> 3)) & 15;
export const rotN = (m: number, k: number) => { let r = m; for (let i = 0; i < k; i++) r = rot(r); return r; };
export function pipesFlow(masks: number[], n = 3): boolean {
  let r = 0, c = 0, from = 8; // the pot pours in from the left (west)
  for (let step = 0; step < 20; step++) {
    const m = masks[r * n + c];
    if (!(m & from)) return false;
    const out = m & ~from;
    if (!out || (out & (out - 1))) return false;
    if (r === n - 1 && c === n - 1 && out === 2) return true;
    if (out === 1) r -= 1; else if (out === 2) c += 1; else if (out === 4) r += 1; else c -= 1;
    if (r < 0 || c < 0 || r >= n || c >= n) return false;
    from = out === 1 ? 4 : out === 2 ? 8 : out === 4 ? 1 : 2;
  }
  return false;
}

// ---------------------------------------------------------------- mazes (walk, or slide on ice)
export type Dir = 'up' | 'down' | 'left' | 'right';
export const STEP: Record<Dir, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
export function mazeFind(grid: string[], ch: string): [number, number] { for (let r = 0; r < grid.length; r++) { const c = grid[r].indexOf(ch); if (c >= 0) return [r, c]; } return [0, 0]; }
export function slide(grid: string[], at: [number, number], d: Dir, goal: string): [number, number] {
  let [r, c] = at;
  for (;;) {
    const nr = r + STEP[d][0], nc = c + STEP[d][1];
    if (nr < 0 || nc < 0 || nr >= grid.length || nc >= grid[0].length || grid[nr][nc] === '#') return [r, c];
    r = nr; c = nc;
    if (grid[r][c] === goal) return [r, c];
  }
}
