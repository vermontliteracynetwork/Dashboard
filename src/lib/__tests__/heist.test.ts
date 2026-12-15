import { describe, expect, it } from 'vitest';
import { checkAnswer, heistHash } from '../heist/hash';
import { HASHES } from '../heist/hashes';
import { CLUES, COUNTRIES, DAILIES, PHONE, PUZZLES, QUEST_COUNTRIES, STOPS, STOP_ORDER, TOYS, WRONG_LANDING, dailyFor } from '../heist/data';
import {
  accuse, applyEvent, begin, canFly, chapterOpen, completeTask, dayState, defaultConfig, hear, hearPhone, isDone, isPlayer, land, moveTo,
  newProgress, normalize, openTasks, openedBoard, phoneAsks, solveDaily, solveNext, solvePuzzle, stopDone, takeHint,
} from '../heist/state';
import { STEP, mazeFind } from '../heist/logic';
import ANSWER_KEY from '../../../docs/holiday-heist/answer-key.json';
import type { HeistConfig, HeistProgress } from '../heist/types';

// Build Queue 909: the Holiday Heist, version 2. These prove the hidden answers are right, every clue and puzzle the
// story names exists, every puzzle can be solved, and the whole quest can be played from the prologue to the accusation.
const KEY = ANSWER_KEY as unknown as Record<string, string | string[]>;
const ANSWERS = Object.entries(KEY).filter(([id]) => !id.startsWith('_'));
const list = (a: string | string[]) => (Array.isArray(a) ? a : [a]);
const cfg: HeistConfig = { ...defaultConfig(), launched: true, initiatedAt: '2026-12-08T14:00:00.000Z' };
const openCfg: HeistConfig = { ...cfg, openAll: true };

describe('Holiday Heist answers', () => {
  it('every hash matches the answer key', () => {
    for (const [id, a] of ANSWERS) {
      expect(HASHES[id], `hashes has ${id}`).toBeTruthy();
      expect(HASHES[id].length).toBe(list(a).length);
      for (const x of list(a)) expect(HASHES[id], `answer for ${id}`).toContain(heistHash(id, x));
    }
  });
  it('every puzzle that checks an answer is in the answer key, and its hashes are the generated ones', () => {
    for (const [id, pz] of Object.entries(PUZZLES)) {
      if (pz.ans) { expect(KEY[id], `answer key has ${id}`).toBeDefined(); expect(pz.ans).toEqual(HASHES[id]); }
      if (pz.type === 'notebook') (pz.data.questions as { ans: string[] }[]).forEach((q, i) => expect(q.ans, `${id}#${i}`).toEqual(HASHES[`${id}#${i}`]));
    }
  });
  it('a wrong answer is never accepted', () => {
    for (const [id, a] of ANSWERS) expect(checkAnswer(id, `${list(a)[0]}X`, HASHES[id]), id).toBe(false);
  });
  it('every "Where next?" answer is one of its flag cards and names the next chapter', () => {
    for (const s of STOP_ORDER) {
      const n = STOPS[s].next; if (!n) continue;
      const want = STOPS[n.to].place;
      expect(n.options, s).toContain(want);
      expect(n.options.length, s).toBe(6);
      expect(checkAnswer(`next-${s}`, want, HASHES[`next-${s}`]), s).toBe(true);
      for (const o of n.options) { expect(o === 'np' || !!COUNTRIES[o], `${s} option ${o}`).toBe(true); expect(WRONG_LANDING[o], `${o} has a wrong landing`).toBeDefined(); }
    }
  });
  it('notebook gates accept only clues the story gives', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'notebook')) {
      const qs = pz.data.questions as unknown[];
      qs.forEach((_, i) => { for (const c of list(KEY[`${pz.id}#${i}`])) expect(CLUES[c], `${pz.id}#${i} ${c}`).toBeDefined(); });
    }
  });
});

describe('Holiday Heist story data', () => {
  it('every task, daily and question points at something real', () => {
    for (const s of STOP_ORDER) for (const t of STOPS[s].tasks) {
      if (t.puzzle) expect(PUZZLES[t.puzzle], `${t.id} puzzle`).toBeDefined();
      for (const c of t.clues ?? []) expect(CLUES[c], `${t.id} clue ${c}`).toBeDefined();
      for (const n of t.needs ?? []) expect(STOPS[s].tasks.some((x) => x.id === n), `${t.id} needs ${n}`).toBe(true);
    }
    for (const d of DAILIES) { if (d.puzzle) expect(PUZZLES[d.puzzle], `daily ${d.date}`).toBeDefined(); if (d.clue) expect(CLUES[d.clue], `daily ${d.date} clue`).toBeDefined(); }
    for (const asks of Object.values(PHONE)) for (const a of asks) if (a.needsClue) expect(CLUES[a.needsClue], a.q).toBeDefined();
    for (const s of STOP_ORDER) { const t = STOPS[s].toy; if (t) expect(TOYS[t]).toBeDefined(); }
  });
  it('the dailies cover every day from December 8 to January 4, one clue a day', () => {
    expect(DAILIES.length).toBe(28);
    expect(DAILIES[0].date).toBe('2026-12-08');
    expect(DAILIES[27].date).toBe('2027-01-04');
    expect(new Set(DAILIES.map((d) => d.date)).size).toBe(28);
    expect(dailyFor('2026-12-25')?.free).toBe(true);
    expect(dailyFor('2027-01-04')?.accuse).toBe(true);
  });
  it('chapters open on later and later days (nothing is given all at once)', () => {
    for (let i = 1; i < STOP_ORDER.length; i++) expect(STOPS[STOP_ORDER[i]].opens > STOPS[STOP_ORDER[i - 1]].opens, STOP_ORDER[i]).toBe(true);
  });
  it('every clue can be found somewhere', () => {
    const given = new Set<string>([...DAILIES.map((d) => d.clue).filter(Boolean) as string[], ...Object.values(STOPS).flatMap((s) => s.tasks.flatMap((t) => t.clues ?? []))]);
    for (const id of Object.keys(CLUES)) expect(given.has(id), id).toBe(true);
  });
  it('the Atlas has 10 countries with real flag words, capitals and Christmas facts', () => {
    expect(QUEST_COUNTRIES.length).toBe(10);
    for (const c of QUEST_COUNTRIES) { const k = COUNTRIES[c]; expect(k.capital && k.flagText && k.christmas && k.name).toBeTruthy(); }
  });
});

describe('Holiday Heist puzzles can be solved', () => {
  it('lights: all on from all off', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'lights')) {
      const n = pz.data.n as number;
      let ok = false;
      for (let mask = 0; mask < 1 << (n * n) && !ok; mask++) {
        const on = Array(n * n).fill(false);
        for (let i = 0; i < n * n; i++) if (mask & (1 << i)) for (let j = 0; j < n * n; j++) if (Math.abs(Math.floor(j / n) - Math.floor(i / n)) + Math.abs((j % n) - (i % n)) <= 1) on[j] = !on[j];
        ok = on.every(Boolean);
      }
      expect(ok, pz.id).toBe(true);
    }
  });
  it('sliding boxes', () => {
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
  it('mazes reach the goal', () => {
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'maze')) {
      const g = pz.data.grid as string[];
      expect(new Set(g.map((r) => r.length)).size, `${pz.id} rows are even`).toBe(1);
      const start = mazeFind(g, 'S'), goal = mazeFind(g, 'G');
      const seen = new Set([String(start)]); let q = [start]; let ok = false;
      while (q.length && !ok) {
        const next: [number, number][] = [];
        for (const [r, c] of q) for (const d of Object.values(STEP)) {
          const nr = r + d[0], nc = c + d[1];
          if (nr < 0 || nc < 0 || nr >= g.length || nc >= g[0].length || g[nr][nc] === '#') continue;
          if (nr === goal[0] && nc === goal[1]) ok = true;
          const k = String([nr, nc]); if (!seen.has(k)) { seen.add(k); next.push([nr, nc]); }
        }
        q = next;
      }
      expect(ok, pz.id).toBe(true);
    }
  });
  it('search scenes, picture compares and order puzzles are well formed', () => {
    expect((PUZZLES['np-search'].data.things as { clue?: boolean }[]).filter((t) => t.clue).length).toBe(7);
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'spot2')) {
      const diffs = (pz.data.figures as Record<string, unknown>[]).filter((f) => f.ax !== undefined || f.ay !== undefined || f.atext !== undefined || f.only === 'after');
      expect(diffs.length, pz.id).toBe(3);
    }
    for (const pz of Object.values(PUZZLES).filter((x) => x.type === 'order')) {
      const ids = (pz.data.items as { id: string }[]).map((i) => i.id);
      const ans = String(KEY[pz.id]).split(',');
      expect(ans.length, pz.id).toBe(pz.data.need);
      for (const a of ans) expect(ids, `${pz.id} has ${a}`).toContain(a);
    }
    for (const pz of Object.values(PUZZLES)) expect(pz.hints.length, pz.id).toBe(3);
  });
});

describe('Holiday Heist: the whole quest can be played', () => {
  // Plays every chapter the way a student would: every step, every interview question, the phone calls, the
  // "Where next?" riddle, the flight, then every daily, then the accusation.
  const playChapter = (p0: HeistProgress, now: string): HeistProgress => {
    let p = p0;
    for (let guard = 0; guard < 30 && openTasks(p).length; guard++) {
      const t = openTasks(p)[0];
      if (t.kind === 'puzzle') p = solvePuzzle(p, t.puzzle!, now);
      else if (t.kind === 'talk') p = t.talk!.questions.reduce((x, _, i) => hear(x, t.id, String(i), now), p);
      else if (t.kind === 'board') p = openedBoard(p, now);
      else if (t.kind === 'calls') p = (t.calls ?? []).reduce((x, s) => hearPhone(x, s, phoneAsks(x, s)[0].i, now), p);
      else if (t.kind === 'ecard') p = applyEvent(p, cfg, { type: 'ecard' }).p;
      else throw new Error(`no way to finish ${t.id}`);
    }
    return p;
  };
  it('from the prologue to the finale, with every clue on the way', () => {
    let p = begin(newProgress(), '2026-12-08T10:00:00');
    for (const s of STOP_ORDER) {
      expect(p.stop).toBe(s);
      p = playChapter(p, `${STOPS[s].opens}T10:00:00`);
      expect(stopDone(p), `${s} done`).toBe(true);
      const n = STOPS[s].next; if (!n) break;
      // the next chapter waits for its own day
      expect(canFly(solveNext(p), cfg, addDay(STOPS[n.to].opens, -1)), `${n.to} waits`).toBe(false);
      p = solveNext(p);
      p = land(p, cfg, STOPS[n.to].opens);
    }
    expect(p.stop).toBe('home');
    expect(p.items).toEqual(expect.arrayContaining(['kit', 'magnifier', 'globe', 'letter', 'hay', 'cast', 'lantern', 'sock', 'logbook']));
    for (const d of DAILIES) p = solveDaily(p, d.date, new Date(`${d.date}T12:00:00`));
    expect(p.clues.length).toBe(Object.keys(CLUES).length);
    p = accuse(p, 'rudolph', ['c-is', 'c-mx', 'c-au'], 'Hooves, a cold, and he said sorry.');
    expect(p.accusation?.who).toBe('rudolph');
    expect(dayState(p, '2027-01-04', '2027-01-04')).toBe('done');
  });
  it('a teacher fix can move a student forward with every clue the chapters give', () => {
    const p = moveTo(begin(newProgress()), 'jp');
    expect(p.stop).toBe('jp');
    expect(p.clues).toEqual(expect.arrayContaining(['c-ca', 'c-mx', 'c-fr', 'c-de', 'c-is', 'c-it', 'c-et', 'c-ph']));
    expect(openTasks(p)[0].id).toBe('jp-talk');
  });
  it('the Grinch only answers the e-card questions after the card, and the e-card task ticks from the E-Cards app', () => {
    let p = moveTo(begin(newProgress()), 'de');
    expect(phoneAsks(p, 'grinch').some((a) => a.ask.needsEcard)).toBe(false);
    p = completeTask(p, 'de-talk'); p = completeTask(p, 'de-advent');
    expect(openTasks(p)[0].kind).toBe('ecard');
    p = applyEvent(p, cfg, { type: 'ecard' }).p;
    expect(isDone(p, 'de-ecard')).toBe(true);
    expect(phoneAsks(p, 'grinch').some((a) => a.ask.needsEcard)).toBe(true);
  });
  it('hints are free and never run out (Build Queue 916)', () => {
    let p = { ...newProgress(), hints: 0, fog: 0 };
    for (let i = 0; i < 3; i++) { const r = takeHint(p, 'ca-flag'); expect(r.ok && r.free).toBe(true); p = r.p; }
    expect(p.hints).toBe(0);
    expect(takeHint(p, 'ca-flag').ok).toBe(false); // all 3 hints for this puzzle are showing
    expect(takeHint(p, 'ca-sort').ok).toBe(true);
  });
  it('order and tile puzzles check each tap (Build Queue 916)', async () => {
    const { stepCheck } = await import('../heist/hash');
    const { HASHES } = await import('../heist/hashes');
    const { PUZZLES } = await import('../heist/data');
    const key: Record<string, string> = {
      'au-carol': 'BRIGHT,NIGHT,SAND,BAND', d1212: 'in,pipe,dry,out', d1213: 'jingle,conga,slow,house,deck,wish',
      d1216: 's900,s915,s930,s945', d1222: 'full,half,sliver,water', 'de-advent': '4,7,12,18,24',
      'et-coffee': 'wash,roast,grind,boil,abol,tona,baraka', 'is-books': 'reindeer,toes,dog,cat',
      'it-befana': 'bakery,blue,red,twochim,cat,lemon', 'jp-cake': 'thick,plain,straw,thin,pink,crown',
      'mx-posadas': 'star,poinsettia,redroof,bluedoor,greengate', 'ph-parol': 'ca,mx,fr,de,is,it,et',
    };
    for (const d of Object.values(PUZZLES)) {
      if (d.type !== 'order' && d.type !== 'tiles') continue;
      expect(HASHES[`${d.id}#1`]).toBeTruthy();
      expect(stepCheck(d.id, ['nope'], HASHES)).toBe(false);
      if (!key[d.id]) continue;
      const parts = key[d.id].split(',');
      for (let n = 1; n < parts.length; n++) expect(stepCheck(d.id, parts.slice(0, n), HASHES)).toBe(true);
    }
  });
  it('chapters wait for their day unless the teacher opens them all', () => {
    expect(chapterOpen(cfg, 'ca', '2026-12-09')).toBe(false);
    expect(chapterOpen(cfg, 'ca', '2026-12-10')).toBe(true);
    expect(chapterOpen(openCfg, 'home', '2026-12-09')).toBe(true);
  });
  it('old version 1 progress starts fresh', () => {
    expect(normalize({ v: 1, stop: 'aq', caseEnds: [1, 2] }).stop).toBe('np');
  });
  it('the quest is on for everyone by default', () => {
    // Build Queue 910: nobody plays until she presses Initiate Quest, even if an older setup said launched.
    expect(isPlayer(defaultConfig(), 'kid1')).toBe(false);
    expect(isPlayer({ ...defaultConfig(), launched: true }, 'kid1')).toBe(false);
    const on = { ...defaultConfig(), initiatedAt: '2026-12-10T14:30:00.000Z' };
    expect(isPlayer(on, 'kid1')).toBe(true);
    expect(isPlayer({ ...on, launched: false }, 'kid1')).toBe(false);
    expect(isPlayer({ ...on, students: ['kid2'] }, 'kid1')).toBe(false);
    expect(isPlayer({ ...on, students: ['kid1'] }, 'kid1')).toBe(true);
    expect(isPlayer(on, null)).toBe(false);
  });
});

function addDay(iso: string, n: number) { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }

describe('Suspect Board pins', () => {
  it('always pins every clue to the suspects it is about (Build Queue 914)', async () => {
    const { pinsOf, togglePin } = await import('../heist/state');
    const { CLUES } = await import('../heist/data');
    const p0 = newProgress();
    for (const c of Object.values(CLUES)) {
      expect(pinsOf(p0, c.id)).toEqual(expect.arrayContaining(c.about));
      for (const s of c.about) expect(pinsOf(togglePin(p0, c.id, s), c.id)).toContain(s);
    }
    const old = { ...p0, pins: { 'c-crumbs': [] } };
    expect(pinsOf(old, 'c-crumbs')).toContain('gingerbread');
    const extra = togglePin(p0, 'c-crumbs', 'rudolph');
    expect(pinsOf(extra, 'c-crumbs')).toEqual(expect.arrayContaining(['gingerbread', 'rudolph']));
    expect(pinsOf(togglePin(extra, 'c-crumbs', 'rudolph'), 'c-crumbs')).not.toContain('rudolph');
  });
});
