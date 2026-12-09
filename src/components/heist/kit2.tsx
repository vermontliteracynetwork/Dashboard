// Holiday Heist puzzle kit, part 2: the game-style puzzles that check themselves (lights out, pipes, memory, Simon,
// picture grids, sliding tiles, spot the difference, the jigsaw, mazes, word search, match three, symmetry, and the
// listen-and-tap map). Each one only calls win() when it is really solved.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CONTINENTS, DECO, SPR } from '../../lib/heist/data';
import type { ContinentId } from '../../lib/heist/types';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { Px } from './ui';
import { SPOT_SCENES } from './scenes';
import WorldMap from './WorldMap';
import type { KitProps } from './kit1';
import { SHAPE, rotN, pipesFlow, STEP, mazeFind, slide, type Dir } from '../../lib/heist/logic';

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

// ---------------------------------------------------------------- pipes (N1 E2 S4 W8)
export function Pipes(p: KitProps) {
  const solved = D(p).solved as string[];
  const [turns, setTurns] = useState<number[]>(() => solved.map((s, i) => (s.startsWith('x') ? (i % 3) + 1 : s === 'h' || s === 'v' ? 1 : 2)));
  const masks = solved.map((s, i) => rotN(SHAPE[s], turns[i]));
  const flowing = pipesFlow(masks);
  const tap = (i: number) => {
    hs('festive-click', 0.6);
    const t = turns.map((v, j) => (j === i ? (v + 1) % 4 : v)); setTurns(t);
    if (pipesFlow(solved.map((s, j) => rotN(SHAPE[s], t[j])))) { hs('festive-confirm'); window.setTimeout(p.win, 900); }
  };
  return (
    <div className="hh-pz-pipes">
      <span className="hh-pipe-end left" aria-label="The cocoa pot"><Px src={DECO('trinket_19_cocoa')} size={40} /></span>
      <div className="hh-pipes">
        {masks.map((m, i) => (
          <button key={i} type="button" className={`hh-pipe${flowing ? ' flow' : ''}`} onClick={() => tap(i)} aria-label={`Pipe ${i + 1}. Tap to turn it.`}>
            <svg viewBox="0 0 60 60" aria-hidden="true">
              <rect width="60" height="60" fill="#14321f" />
              {m & 1 ? <rect x="22" y="0" width="16" height="38" className="p" /> : null}
              {m & 2 ? <rect x="22" y="22" width="38" height="16" className="p" /> : null}
              {m & 4 ? <rect x="22" y="22" width="16" height="38" className="p" /> : null}
              {m & 8 ? <rect x="0" y="22" width="38" height="16" className="p" /> : null}
            </svg>
          </button>
        ))}
      </div>
      <span className="hh-pipe-end right" aria-label="Azalea's mug"><Px src={SPR('azalea')} size={40} /></span>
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

// ---------------------------------------------------------------- Simon bells
const BELLS = [{ id: 'red', rate: 1 }, { id: 'green', rate: 1.25 }, { id: 'gold', rate: 1.5 }, { id: 'white', rate: 0.8 }];
function bell(rate: number) { try { const a = new Audio('/heist/sfx/hand-bell.mp3'); (a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = false; a.playbackRate = rate; a.volume = 0.5; void a.play().catch(() => undefined); } catch { /* fine */ } }
export function Simon(p: KitProps) {
  const seq = D(p).seq as string[];
  const [lit, setLit] = useState('');
  const [watching, setWatching] = useState(false);
  const [got, setGot] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const watch = () => {
    setGot(0); setWatching(true);
    seq.forEach((s, i) => {
      timers.current.push(window.setTimeout(() => { setLit(s); bell(BELLS.find((b) => b.id === s)!.rate); }, 300 + i * 800));
      timers.current.push(window.setTimeout(() => setLit(''), 300 + i * 800 + 550));
    });
    timers.current.push(window.setTimeout(() => setWatching(false), 300 + seq.length * 800));
  };
  const tap = (id: string) => {
    if (watching) return;
    bell(BELLS.find((b) => b.id === id)!.rate); setLit(id); window.setTimeout(() => setLit(''), 250);
    if (seq[got] === id) { const g = got + 1; setGot(g); if (g === seq.length) window.setTimeout(p.win, 500); }
    else { hs('ice-crack', 0.6); setGot(0); sayPlain('Oops. Watch again.'); }
  };
  return (
    <div className="hh-pz-simon">
      <div className="hh-bells">{BELLS.map((b) => <button key={b.id} type="button" className={`hh-bell ${b.id}${lit === b.id ? ' lit' : ''}`} onClick={() => tap(b.id)} aria-label={`${b.id} bell`}><Px src={DECO('decor_09_bell')} size={56} /></button>)}</div>
      <button type="button" className="hh-btn go" onClick={watch} disabled={watching}>{watching ? 'Watch...' : got ? 'Watch again' : 'Watch the bells'}</button>
      <p className="hh-soft">{got} of {seq.length}</p>
    </div>
  );
}

// ---------------------------------------------------------------- picture grid (nonogram)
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

// ---------------------------------------------------------------- spot the difference
export function Spot(p: KitProps) {
  const d = D(p);
  const scene = SPOT_SCENES[d.scene as string];
  const [found, setFound] = useState<string[]>([]);
  const tap = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 200, y = ((e.clientY - r.top) / r.height) * 140;
    const hit = scene.diffs.find((df) => !found.includes(df.id) && Math.hypot(df.x - x, df.y - y) < 22);
    if (!hit) { hs('snowball-throw', 0.35); return; }
    hs('step-snow'); sayPlain(hit.say);
    const f = [...found, hit.id]; setFound(f);
    if (f.length === scene.diffs.length) window.setTimeout(p.win, 700);
  };
  const panel = (after: boolean, label: string) => (
    <figure className="hh-spot-panel">
      <figcaption>{label}</figcaption>
      <svg viewBox="0 0 200 140" onClick={tap} role="img" aria-label={`${scene.label}, ${label}`}>
        {scene.draw(after)}
        {scene.diffs.filter((df) => found.includes(df.id)).map((df) => <circle key={df.id} cx={df.x} cy={df.y} r="16" fill="none" stroke="#e8b04a" strokeWidth="3.5" />)}
      </svg>
    </figure>
  );
  return (
    <div className="hh-pz-spot">
      <div className="hh-spot-pair">{panel(false, d.a)}{panel(true, d.b)}</div>
      <p className="hh-pill">Found {found.length} of {scene.diffs.length}</p>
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
  const goal = p.ice ? 'E' : 'R';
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
            {r === at[0] && c === at[1] ? <Px src={SPR('yoga')} /> : ch === goal ? (p.ice ? <b>EXIT</b> : <Px src={SPR('roomba')} />) : null}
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

// ---------------------------------------------------------------- word search
export function WordSearch(p: KitProps) {
  const d = D(p);
  const grid = d.grid as string[];
  const words = d.words as { w: string; pic: string }[];
  const [first, setFirst] = useState<[number, number] | null>(null);
  const [found, setFound] = useState<{ w: string; cells: string[] }[]>([]);
  const tap = (r: number, c: number) => {
    hs('festive-click', 0.5);
    if (!first) { setFirst([r, c]); return; }
    const [r0, c0] = first; setFirst(null);
    const dr = Math.sign(r - r0), dc = Math.sign(c - c0), len = Math.max(Math.abs(r - r0), Math.abs(c - c0)) + 1;
    if ((r - r0) && (c - c0) && Math.abs(r - r0) !== Math.abs(c - c0)) return;
    const cells: string[] = []; let s = '';
    for (let i = 0; i < len; i++) { const rr = r0 + dr * i, cc = c0 + dc * i; cells.push(`${rr}-${cc}`); s += grid[rr][cc]; }
    const hit = words.find((w) => (w.w === s || w.w === s.split('').reverse().join('')) && !found.some((f) => f.w === w.w));
    if (!hit) { hs('snowball-throw', 0.4); return; }
    hs('glass-bauble-ting'); sayPlain(hit.w);
    const f = [...found, { w: hit.w, cells }]; setFound(f);
    if (f.length === words.length) window.setTimeout(p.win, 600);
  };
  const lit = new Set(found.flatMap((f) => f.cells));
  return (
    <div className="hh-pz-words">
      <div className="hh-ws" style={{ gridTemplateColumns: `repeat(${grid[0].length}, 1fr)` }}>
        {grid.flatMap((row, r) => row.split('').map((ch, c) => <button key={`${r}-${c}`} type="button" className={`hh-ws-c${lit.has(`${r}-${c}`) ? ' found' : ''}${first && first[0] === r && first[1] === c ? ' first' : ''}`} onClick={() => tap(r, c)}>{ch}</button>))}
      </div>
      <ul className="hh-ws-list">{words.map((w) => <li key={w.w} className={found.some((f) => f.w === w.w) ? 'done' : ''}><Px src={w.pic} size={28} />{w.w}</li>)}</ul>
    </div>
  );
}

// ---------------------------------------------------------------- match three (snowball fight)
const KINDS = ['snow', 'cane', 'bell', 'star'] as const;
const KPIC: Record<string, string> = { snow: DECO('trinket_04_frost_bauble'), cane: DECO('trinket_05_candy_cane'), bell: DECO('decor_09_bell'), star: DECO('decor_11_star') };
const N6 = 6;
function matches(b: string[]): Set<number> {
  const m = new Set<number>();
  for (let r = 0; r < N6; r++) for (let c = 0; c < N6; c++) {
    const i = r * N6 + c, k = b[i];
    if (c <= N6 - 3 && b[i + 1] === k && b[i + 2] === k) { m.add(i); m.add(i + 1); m.add(i + 2); }
    if (r <= N6 - 3 && b[i + N6] === k && b[i + 2 * N6] === k) { m.add(i); m.add(i + N6); m.add(i + 2 * N6); }
  }
  return m;
}
const swap = (b: string[], i: number, j: number) => { const n = [...b]; [n[i], n[j]] = [n[j], n[i]]; return n; };
export function hasMove(b: string[]) {
  for (let i = 0; i < N6 * N6; i++) for (const j of [i + 1, i + N6]) { if (j >= N6 * N6 || (j === i + 1 && j % N6 === 0)) continue; if (matches(swap(b, i, j)).size) return true; }
  return false;
}
function fresh(rand: () => number): string[] {
  for (;;) {
    const b = Array.from({ length: N6 * N6 }, () => KINDS[Math.floor(rand() * 4)]);
    if (!matches(b).size && hasMove(b)) return b;
  }
}
export function Match3(p: KitProps) {
  const goal: number = D(p).goal ?? 10;
  const [b, setB] = useState<string[]>(() => fresh(Math.random));
  const [sel, setSel] = useState<number | null>(null);
  const [n, setN] = useState(0);
  const settle = (start: string[]) => {
    let cur = start, got = 0;
    for (let loop = 0; loop < 12; loop++) {
      const m = matches(cur); if (!m.size) break;
      m.forEach((i) => { if (cur[i] === 'snow') got += 1; });
      const next = [...cur];
      for (let c = 0; c < N6; c++) {
        const col = Array.from({ length: N6 }, (_, r) => r * N6 + c).filter((i) => !m.has(i)).map((i) => cur[i]);
        while (col.length < N6) col.unshift(KINDS[Math.floor(Math.random() * 4)]);
        col.forEach((k, r) => { next[r * N6 + c] = k; });
      }
      cur = next;
    }
    if (!hasMove(cur)) cur = fresh(Math.random);
    return { cur, got };
  };
  const tap = (i: number) => {
    if (sel === null) { setSel(i); hs('festive-click', 0.4); return; }
    const j = sel; setSel(null);
    const adj = Math.abs(i - j) === N6 || (Math.abs(i - j) === 1 && Math.floor(i / N6) === Math.floor(j / N6));
    if (!adj) { setSel(i); return; }
    const sw = swap(b, i, j);
    if (!matches(sw).size) { hs('snowball-throw', 0.35); return; }
    const { cur, got } = settle(sw);
    hs(got ? 'snowball-throw' : 'glass-bauble-ting', 0.7);
    setB(cur);
    const total = n + got; setN(total);
    if (total >= goal) window.setTimeout(p.win, 500);
  };
  return (
    <div className="hh-pz-m3">
      <p className="hh-pill">Snowballs cleared: {Math.min(n, goal)} of {goal}</p>
      <div className="hh-m3" style={{ gridTemplateColumns: `repeat(${N6}, 1fr)` }}>
        {b.map((k, i) => <button key={i} type="button" className={`hh-m3-c${sel === i ? ' on' : ''}`} onClick={() => tap(i)} aria-label={k === 'snow' ? 'Snowball' : k}><Px src={KPIC[k]} /></button>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- symmetry snowflake
export function Symmetry(p: KitProps) {
  const half = D(p).half as string[];
  const W = half[0].length * 2 - 1, mid = half[0].length - 1;
  const [right, setRight] = useState<boolean[]>(Array(half.length * mid).fill(false));
  const tap = (r: number, k: number) => {
    hs('frostsparkle', 0.5);
    const n = right.map((v, j) => (j === r * mid + k ? !v : v)); setRight(n);
    const ok = half.every((row, rr) => Array.from({ length: mid }, (_, kk) => n[rr * mid + kk] === (row[mid - 1 - kk] === '#')).every(Boolean));
    if (ok) window.setTimeout(p.win, 500);
  };
  return (
    <div className="hh-pz-sym" style={{ gridTemplateColumns: `repeat(${W}, 1fr)` }}>
      {half.flatMap((row, r) => [
        ...row.split('').map((ch, c) => <span key={`l${r}-${c}`} className={`hh-sym-c given${ch === '#' ? ' on' : ''}${c === mid ? ' mid' : ''}`} />),
        ...Array.from({ length: mid }, (_, k) => <button key={`r${r}-${k}`} type="button" className={`hh-sym-c${right[r * mid + k] ? ' on' : ''}`} onClick={() => tap(r, k)} aria-label={`Row ${r + 1}, square ${k + 1} on the right`} />),
      ])}
    </div>
  );
}

// ---------------------------------------------------------------- Santa's radar: listen, then tap continents in order
export function MapListen(p: KitProps) {
  const targets = D(p).targets as ContinentId[];
  const [got, setGot] = useState(0);
  const read = () => sayPlain(`Santa's radar says: ${targets.map((t) => CONTINENTS[t]).join(', then ')}.`);
  useEffect(() => { const t = window.setTimeout(read, 400); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = (c: ContinentId | null) => {
    if (!c) return;
    if (c === targets[got]) { hs('glass-bauble-ting'); const g = got + 1; setGot(g); sayPlain(CONTINENTS[c]); if (g === targets.length) window.setTimeout(p.win, 500); }
    else { hs('snowball-throw', 0.5); setGot(0); sayPlain(`That is ${CONTINENTS[c]}. Listen again and start over.`); }
  };
  return (
    <div className="hh-pz-maplisten">
      <div className="hh-row"><button type="button" className="hh-btn go" onClick={read}>🔊 Listen to the radar</button><span className="hh-pill">{got} of {targets.length}</span></div>
      <WorldMap mode="continent" onContinent={tap} labels={false} />
    </div>
  );
}
