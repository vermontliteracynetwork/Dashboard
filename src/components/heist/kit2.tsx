// Holiday Heist puzzle kit, part 2: the game-style puzzles that check themselves (lights out, memory, picture grids,
// sliding boxes, the jigsaw and mazes). Each one only calls win() when it is really solved.
import { useEffect, useMemo, useState } from 'react';
import { SPR } from '../../lib/heist/data';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { Px } from './ui';
import type { KitProps } from './kit1';
import { STEP, mazeFind, slide, type Dir } from '../../lib/heist/logic';

const D = (p: KitProps) => (p.def.data ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const shuffle = <T,>(a: T[], seed = 7): T[] => { const r = [...a]; let s = seed; for (let i = r.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// ---------------------------------------------------------------- lights out
export function Lights(p: KitProps) {
  const n: number = D(p).n ?? 3;
  const [on, setOn] = useState<boolean[]>(Array(n * n).fill(false));
  const tap = (i: number) => {
    hs('glass-bauble-ting', 0.5);
    const r = Math.floor(i / n), c = i % n;
    const next = on.map((v, j) => { const rr = Math.floor(j / n), cc = j % n; return (Math.abs(rr - r) + Math.abs(cc - c) <= 1) ? !v : v; });
    setOn(next);
    if (next.every(Boolean)) window.setTimeout(p.win, 400);
  };
  return (
    <div className="hh-pz-lights">
      <div className="hh-tree" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {on.map((v, i) => <button key={i} type="button" className={`hh-bulb b${i % 4}${v ? ' on' : ''}`} onClick={() => tap(i)} aria-label={`Light ${i + 1}, ${v ? 'on' : 'off'}`} />)}
      </div>
      <button type="button" className="hh-btn ghost small" onClick={() => setOn(Array(n * n).fill(false))}>Start over</button>
    </div>
  );
}

// ---------------------------------------------------------------- memory match
export function Memory(p: KitProps) {
  const faces = D(p).faces as string[];
  const deck = useMemo(() => shuffle([...faces, ...faces].map((f, i) => ({ f, k: i })), 11), [faces]);
  const [up, setUp] = useState<number[]>([]);
  const [got, setGot] = useState<string[]>([]);
  const tap = (i: number) => {
    if (up.length >= 2 || up.includes(i) || got.includes(deck[i].f)) return;
    hs('paper-crinkle', 0.5);
    const u = [...up, i]; setUp(u);
    if (u.length === 2) {
      if (deck[u[0]].f === deck[u[1]].f) { hs('glass-bauble-ting'); const g = [...got, deck[i].f]; setGot(g); setUp([]); if (g.length === faces.length) window.setTimeout(p.win, 500); }
      else window.setTimeout(() => setUp([]), 900);
    }
  };
  return (
    <div className="hh-pz-memory">
      {deck.map((c, i) => { const shown = up.includes(i) || got.includes(c.f); return (
        <button key={c.k} type="button" className={`hh-card${shown ? ' up' : ''}`} onClick={() => tap(i)} aria-label={shown ? 'A matched card' : 'A face-down card'}>
          {shown ? <Px src={c.f} size={48} /> : <span className="hh-card-back" />}
        </button>
      ); })}
    </div>
  );
}

const runs = (cells: boolean[]) => { const r: number[] = []; let n = 0; cells.forEach((c) => { if (c) n += 1; else if (n) { r.push(n); n = 0; } }); if (n) r.push(n); return r.length ? r : [0]; };
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
export function Nonogram(p: KitProps) {
  const d = D(p);
  const rows = d.rows as number[][], cols = d.cols as number[][];
  const R = rows.length, C = cols.length;
  const [g, setG] = useState<boolean[]>(Array(R * C).fill(false));
  const tap = (i: number) => {
    hs('festive-click', 0.5);
    const n = g.map((v, j) => (j === i ? !v : v)); setG(n);
    const okR = rows.every((cl, r) => same(runs(n.slice(r * C, r * C + C)), cl));
    const okC = cols.every((cl, c) => same(runs(Array.from({ length: R }, (_, r) => n[r * C + c])), cl));
    if (okR && okC) { sayPlain(`It is ${d.name}!`); window.setTimeout(p.win, 700); }
  };
  return (
    <div className="hh-pz-nono" style={{ gridTemplateColumns: `auto repeat(${C}, 1fr)` }}>
      <span />
      {cols.map((c, i) => <span key={i} className="hh-nono-cl col">{c.join(' ')}</span>)}
      {rows.map((r, ri) => (
        <div key={ri} className="hh-nono-row" style={{ display: 'contents' }}>
          <span className="hh-nono-cl">{r.join(' ')}</span>
          {Array.from({ length: C }, (_, ci) => { const i = ri * C + ci; return <button key={ci} type="button" className={`hh-nono-cell${g[i] ? ' on' : ''}`} onClick={() => tap(i)} aria-label={`Row ${ri + 1}, column ${ci + 1}, ${g[i] ? 'filled' : 'empty'}`} />; })}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- sliding presents
export function Sliding(p: KitProps) {
  const [b, setB] = useState<number[]>(D(p).start as number[]);
  const tap = (i: number) => {
    const e = b.indexOf(0);
    const ok = (Math.abs(i - e) === 3) || (Math.abs(i - e) === 1 && Math.floor(i / 3) === Math.floor(e / 3));
    if (!ok) { hs('snowball-throw', 0.4); return; }
    hs('paper-crinkle', 0.6);
    const n = [...b]; [n[i], n[e]] = [n[e], n[i]]; setB(n);
    if (n.join(',') === '1,2,3,4,5,6,7,8,0') window.setTimeout(p.win, 500);
  };
  return (
    <div className="hh-pz-slide">
      {b.map((v, i) => v ? <button key={v} type="button" className={`hh-present g${v % 3}`} onClick={() => tap(i)} aria-label={`Present ${v}`}>{v}</button> : <span key="e" className="hh-present empty" aria-label="Empty space" />)}
    </div>
  );
}

// ---------------------------------------------------------------- jigsaw
export function Jigsaw(p: KitProps) {
  const img = D(p).img as string;
  const tray = useMemo(() => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], 5), []);
  const [placed, setPlaced] = useState<number[]>([]);
  const [held, setHeld] = useState<number | null>(null);
  const piece = (k: number, size: number) => ({ backgroundImage: `url(${img})`, backgroundSize: `${size * 3}px ${size * 3}px`, backgroundPosition: `${-(k % 3) * size}px ${-Math.floor(k / 3) * size}px`, width: size, height: size });
  const slot = (k: number) => {
    if (held === null || placed.includes(k)) return;
    if (held === k) { hs('glass-bauble-ting'); const n = [...placed, k]; setPlaced(n); setHeld(null); if (n.length === 9) window.setTimeout(p.win, 600); }
    else { hs('snowball-throw', 0.5); sayPlain('That piece goes somewhere else.'); setHeld(null); }
  };
  return (
    <div className="hh-pz-jigsaw">
      <div className="hh-jig-board">{Array.from({ length: 9 }, (_, k) => <button key={k} type="button" className={`hh-jig-slot${held !== null ? ' ready' : ''}`} onClick={() => slot(k)} aria-label={`Space ${k + 1}`}>{placed.includes(k) && <span className="hh-jig-piece" style={piece(k, 84)} />}</button>)}</div>
      <div className="hh-jig-tray">{tray.filter((k) => !placed.includes(k)).map((k) => <button key={k} type="button" className={`hh-jig-pick${held === k ? ' on' : ''}`} onClick={() => setHeld(held === k ? null : k)} aria-label="A puzzle piece"><span className="hh-jig-piece" style={piece(k, 64)} /></button>)}</div>
    </div>
  );
}

// ---------------------------------------------------------------- mazes (walk, or slide on ice)
export function Maze(p: KitProps & { ice?: boolean }) {
  const grid = D(p).grid as string[];
  const goal = p.ice ? 'E' : 'G';
  const goalPic = (D(p).goalPic as string | undefined) ?? SPR('lm_boots');
  const [at, setAt] = useState<[number, number]>(() => mazeFind(grid, 'S'));
  const end = mazeFind(grid, goal);
  const go = (d: Dir) => {
    const [r, c] = at;
    let next: [number, number];
    if (p.ice) next = slide(grid, at, d, goal);
    else { const nr = r + STEP[d][0], nc = c + STEP[d][1]; next = nr < 0 || nc < 0 || nr >= grid.length || nc >= grid[0].length || grid[nr][nc] === '#' ? at : [nr, nc]; }
    if (next[0] === r && next[1] === c) { hs('snowball-throw', 0.35); return; }
    hs(p.ice ? 'frostsparkle' : 'step-snow', 0.6); setAt(next);
    if (next[0] === end[0] && next[1] === end[1]) window.setTimeout(p.win, 500);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const m: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }; if (m[e.key]) { e.preventDefault(); go(m[e.key]); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  return (
    <div className="hh-pz-maze">
      <div className={`hh-maze${p.ice ? ' ice' : ''}`} style={{ gridTemplateColumns: `repeat(${grid[0].length}, 1fr)` }}>
        {grid.flatMap((row, r) => row.split('').map((ch, c) => (
          <span key={`${r}-${c}`} className={`hh-mz ${ch === '#' ? 'wall' : ''}`}>
            {r === at[0] && c === at[1] ? <Px src={SPR('yoga')} /> : ch === goal ? (p.ice ? <b>EXIT</b> : <Px src={goalPic} />) : null}
          </span>
        )))}
      </div>
      <div className="hh-arrows">
        <button type="button" className="hh-btn" onClick={() => go('up')} aria-label="Up">Up</button>
        <div className="hh-row"><button type="button" className="hh-btn" onClick={() => go('left')} aria-label="Left">Left</button><button type="button" className="hh-btn" onClick={() => go('right')} aria-label="Right">Right</button></div>
        <button type="button" className="hh-btn" onClick={() => go('down')} aria-label="Down">Down</button>
        <button type="button" className="hh-btn ghost small" onClick={() => setAt(mazeFind(grid, 'S'))}>Start over</button>
      </div>
    </div>
  );
}
