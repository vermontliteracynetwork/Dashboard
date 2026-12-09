import { describe, expect, it } from 'vitest';
import { heistHash, unscrambleLetter } from '../heist/hash';
import { DAILIES, LETTER_DAYS, PUZZLES, STOPS, dailyFor } from '../heist/data';
import { applyEvent, begin, choicesOf, completeTask, defaultConfig, isDone, isPlayer, letterOf, newProgress, openTasks } from '../heist/state';
import { SHAPE, mazeFind, pipesFlow, rotN, slide, STEP, type Dir } from '../heist/logic';
import ANSWER_KEY from '../../../docs/holiday-heist/answer-key.json';
import type { HeistConfig, ItemId, StopId, ToyId } from '../heist/types';

// Build Queue 897: the Holiday Heist. These prove the quest can always be finished and the hidden answers are right.
const KEY = ANSWER_KEY as Record<string, string>;
const ANSWERS = Object.entries(KEY).filter(([id]) => !id.startsWith('_'));

describe('Holiday Heist answers', () => {
  it('every hash in the quest data matches the answer key', () => {
    for (const [id, a] of ANSWERS) {
      const hash = PUZZLES[id]?.ans;
      expect(hash, `puzzle ${id} has a hash`).toBeTruthy();
      expect(heistHash(id, a), `answer for ${id}`).toBe(hash);
    }
  });
  it('every puzzle that checks an answer is in the answer key', () => {
    for (const [id, pz] of Object.entries(PUZZLES)) if (pz.ans) expect(KEY[id], `answer key has ${id}`).toBeDefined();
  });
  it('the Password Scroll letters spell the Master Password', () => {
    expect(LETTER_DAYS.map(letterOf).join('')).toBe('THETHIEFHASCOLDHOOVES');
    expect(LETTER_DAYS.map((d) => unscrambleLetter(`d${d}`, dailyFor(d)!.letter!)).join('')).toHaveLength(21);
  });
  it('every daily challenge points at a real puzzle', () => {
    for (const d of DAILIES) if (d.puzzle) expect(PUZZLES[d.puzzle], `daily ${d.date}`).toBeDefined();
  });
});

describe('Holiday Heist routes', () => {
  // Walk every choice from the North Pole. Each stop's tasks may only ask for items the student already has, or gets at
  // that same stop, and every path has to reach the Reindeer Stable.
  it('every path reaches the stable with the items it needs', () => {
    const paths: StopId[][] = [];
    const walk = (at: StopId, items: Set<ItemId>, path: StopId[], toys: ToyId[]) => {
      expect(path.length, `path too long: ${path.join(' > ')}`).toBeLessThan(40);
      const stop = STOPS[at];
      const here = new Set(items);
      if (path.length > 1) here.add('mappiece'); // landing on a second continent
      here.add('scroll'); // the first daily challenge
      for (const t of stop.tasks) { for (const g of t.gives ?? []) here.add(g); if (t.use?.turnsInto) here.add(t.use.turnsInto); for (const g of (t.puzzle && PUZZLES[t.puzzle]?.gives) || []) here.add(g); }
      for (const t of stop.tasks) {
        if (t.optional) continue;
        const need = [t.talk?.needs, t.use?.item, t.puzzle ? PUZZLES[t.puzzle]?.needsItem : undefined].filter(Boolean) as ItemId[];
        for (const n of need) expect(here.has(n), `${t.id} at ${path.join(' > ')} needs ${n}`).toBe(true);
        if (t.puzzle) expect(PUZZLES[t.puzzle], `${t.id} puzzle`).toBeDefined();
        for (const n of t.needs ?? []) expect(stop.tasks.some((x) => x.id === n), `${t.id} waits on ${n}`).toBe(true);
      }
      if (at === 'stable') { paths.push(path); return; }
      expect(stop.choices.length, `${at} has a way out`).toBeGreaterThan(0);
      const offered = choicesOf({ ...newProgress(), stop: at, route: path, toys, hiddenFound: ['paw', 'croissant', 'elephant', 'sheep'] });
      expect(offered.length, `${at} has a way out`).toBeGreaterThan(0);
      for (const c of offered) walk(c.to, here, [...path, c.to], c.detour ? [...toys, c.detour] : toys);
    };
    walk('np', new Set(), ['np'], []);
    // the shortest and longest trips, for the record
    const lens = paths.map((x) => x.length);
    expect(Math.min(...lens)).toBeGreaterThan(5);
    expect(Math.max(...lens)).toBeLessThan(25);
    expect(paths.length).toBeGreaterThan(0);
    // Build Queue 900: the e-card task is in Antarctica, so every route has to pass through it.
    for (const path of paths) expect(path, path.join(' > ')).toContain('aq');
  });
});

describe('Holiday Heist puzzles can be solved', () => {
  it('lights out (all on from all off)', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'lights')) {
      const n: number = pz.data?.n ?? 3;
      let ok = false;
      for (let mask = 0; mask < 1 << (n * n) && !ok; mask++) {
        const on = Array(n * n).fill(false);
        for (let i = 0; i < n * n; i++) if (mask & (1 << i)) for (let j = 0; j < n * n; j++) if (Math.abs(Math.floor(j / n) - Math.floor(i / n)) + Math.abs((j % n) - (i % n)) <= 1) on[j] = !on[j];
        ok = on.every(Boolean);
      }
      expect(ok, pz.id).toBe(true);
    }
  });
  it('pipes: the solved board flows and the starting board does not', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'pipes')) {
      const solved = pz.data.solved as string[];
      expect(pipesFlow(solved.map((s) => SHAPE[s])), pz.id).toBe(true);
      const start = solved.map((s, i) => (s.startsWith('x') ? (i % 3) + 1 : s === 'h' || s === 'v' ? 1 : 2));
      expect(pipesFlow(solved.map((s, i) => rotN(SHAPE[s], start[i]))), `${pz.id} starts unsolved`).toBe(false);
    }
  });
  it('sliding presents', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'sliding')) {
      const goal = '1,2,3,4,5,6,7,8,0';
      const seen = new Set<string>([String(pz.data.start)]);
      let q: number[][] = [pz.data.start];
      while (q.length && !seen.has(goal)) {
        const next: number[][] = [];
        for (const b of q) {
          const e = b.indexOf(0);
          for (const i of [e - 3, e + 3, e % 3 ? e - 1 : -1, e % 3 < 2 ? e + 1 : -1]) {
            if (i < 0 || i > 8) continue;
            const n = [...b]; [n[i], n[e]] = [n[e], n[i]];
            const k = String(n); if (!seen.has(k)) { seen.add(k); next.push(n); }
          }
        }
        q = next;
      }
      expect(seen.has(goal), pz.id).toBe(true);
    }
  });
  it('nonograms have a picture that fits the numbers', () => {
    const runs = (row: boolean[]) => row.reduce<number[]>((a, v, i) => { if (v) { if (i && row[i - 1]) a[a.length - 1]++; else a.push(1); } return a; }, []);
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'nonogram')) {
      const rows = pz.data.rows as number[][], cols = pz.data.cols as number[][];
      const C = cols.length;
      const options = rows.map((clue) => {
        const out: boolean[][] = [];
        for (let m = 0; m < 1 << C; m++) { const r = Array.from({ length: C }, (_, i) => !!(m & (1 << i))); if (String(runs(r)) === String(clue)) out.push(r); }
        return out;
      });
      let found = false;
      const go = (ri: number, grid: boolean[][]) => {
        if (found) return;
        if (ri === rows.length) { found = cols.every((clue, c) => String(runs(grid.map((r) => r[c]))) === String(clue)); return; }
        for (const r of options[ri]) go(ri + 1, [...grid, r]);
      };
      go(0, []);
      expect(found, pz.id).toBe(true);
    }
  });
  it('mazes and the ice maze reach the goal', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'maze' || x.type === 'ice')) {
      const grid = pz.data.grid as string[];
      const ice = pz.type === 'ice', goal = ice ? 'E' : 'R';
      const end = mazeFind(grid, goal);
      const seen = new Set<string>();
      let q: [number, number][] = [mazeFind(grid, 'S')];
      let ok = false;
      while (q.length && !ok) {
        const next: [number, number][] = [];
        for (const at of q) {
          if (at[0] === end[0] && at[1] === end[1]) { ok = true; break; }
          for (const d of Object.keys(STEP) as Dir[]) {
            let to: [number, number];
            if (ice) to = slide(grid, at, d, goal);
            else { const r = at[0] + STEP[d][0], c = at[1] + STEP[d][1]; to = r < 0 || c < 0 || r >= grid.length || c >= grid[0].length || grid[r][c] === '#' ? at : [r, c]; }
            const k = String(to); if (!seen.has(k)) { seen.add(k); next.push(to); }
          }
        }
        q = next;
      }
      expect(ok, pz.id).toBe(true);
    }
  });
  it('word search words are all in the grid in a straight line', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'wordsearch')) {
      const grid = pz.data.grid as string[];
      for (const { w } of pz.data.words as { w: string }[]) {
        let hit = false;
        for (let r = 0; r < grid.length; r++) for (let c = 0; c < grid[0].length; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]]) {
          if ([...w].every((ch, i) => grid[r + dr * i]?.[c + dc * i] === ch)) hit = true;
        }
        expect(hit, `${pz.id} ${w}`).toBe(true);
      }
    }
  });
});

describe('Holiday Heist auto-check', () => {
  const cfg: HeistConfig = { ...defaultConfig(), launched: true, launchedAt: '2026-12-08T09:00:00.000Z', students: ['s1'] };
  const now = new Date('2026-12-10T15:00:00');
  it('an app added to the dashboard opens the badge, and right answers power the Sniff-o-Meter', () => {
    let p = begin(newProgress(), now.toISOString());
    const badge = openTasks(p).find((t) => t.kind === 'app');
    expect(badge).toBeDefined();
    p = applyEvent(p, cfg, { type: 'app', app: badge!.app! }, now).p;
    expect(isDone(p, badge!.id)).toBe(true);
    // Questions only count when they are right.
    const before = applyEvent({ ...p, stop: 'ca' }, cfg, { type: 'question', game: 'Space Bowling', right: false }, now);
    expect(before.ticked).toHaveLength(0);
    let q = { ...p, stop: 'ca' as StopId };
    for (let i = 0; i < 20; i++) q = applyEvent(q, cfg, { type: 'question', game: 'Space Bowling', right: true }, now).p;
    expect(isDone(q, 'ca-math')).toBe(true);
    expect(q.wyg.some((w) => w.includes('Sniff'))).toBe(true);
  });
  it('saving an e-card ticks off the Antarctica card task', () => {
    let p = { ...begin(newProgress(), now.toISOString()), stop: 'aq' as StopId };
    p = completeTask(completeTask(p, 'aq-goggles'), 'aq-penguins');
    const r = applyEvent(p, cfg, { type: 'ecard' }, now);
    expect(isDone(r.p, 'aq-ecard')).toBe(true);
  });
  it('the quest is on for everyone unless the teacher pauses it or picks students', () => {
    expect(isPlayer(defaultConfig(), 'anyone')).toBe(true);
    expect(isPlayer({ ...defaultConfig(), launched: false }, 'anyone')).toBe(false);
    expect(isPlayer({ ...defaultConfig(), students: ['s1'] }, 'anyone')).toBe(false);
  });
  it('nothing counts before the quest is launched', () => {
    const p = begin(newProgress(), now.toISOString());
    const r = applyEvent(p, { ...cfg, launched: false }, { type: 'app', app: 'assess' }, now);
    expect(r.p).toBe(p);
  });
  it('a teacher can mark a task done', () => {
    const p = completeTask(begin(newProgress()), 'np-badge', undefined, 'teacher');
    expect(p.tasks['np-badge'].by).toBe('teacher');
    expect(p.items).toContain('badge');
  });
});
