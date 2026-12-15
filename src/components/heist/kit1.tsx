// Holiday Heist puzzle kit, part 1: locks and answer puzzles (codes, choices, clocks, symbol ciphers, matching, logic
// grids, coordinates, word tiles and the board review). Each piece is filled in by the quest data file. Answers are
// checked against their hash only.
import { useMemo, useState } from 'react';
import type { ClueId, ItemId, PuzzleDef } from '../../lib/heist/types';
import { sayLine, sayPlain } from '../../lib/heist/voice';
import { stepCheck } from '../../lib/heist/hash';
import { HASHES } from '../../lib/heist/hashes';
import { hs } from '../../lib/heist/sounds';
import { Keypad, Listen, Px } from './ui';
import { CatsScene, CellScene, CountCtx, FlagScene, Grid, TableScene, gridPos } from './scenes';

export interface KitProps { def: PuzzleDef; win: () => void; tryAnswer: (a: string) => boolean; items: ItemId[]; clues: ClueId[]; miss: () => void }
export const D = (def: PuzzleDef) => (def.data ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// ---------------------------------------------------------------- padlocks
const COLOR: Record<string, string> = { orange: '#f08a24', black: '#1c1c1c', gray: '#8f949c', white: '#f7f2e6' };
function LockIcon({ label }: { label: string }) {
  if (label.startsWith('/')) return <Px src={label} className="hh-lock-ic" />;
  if (label === 'window') return <svg viewBox="0 0 30 24" className="hh-lock-ic" aria-label="window"><rect x="1" y="1" width="28" height="22" fill="#14205a" stroke="#2a0f0f" strokeWidth="2" />{[0, 1, 2].map((i) => <rect key={i} x={7 + i * 7} y="1" width="2.5" height="22" fill="#9aa3b5" />)}</svg>;
  if (COLOR[label]) return <span className="hh-lock-ic dot" style={{ background: COLOR[label] }} aria-label={label} />;
  return <span className="hh-lock-ic txt">{label}</span>;
}
export function CodeLock(props: KitProps) {
  if (D(props.def).count) return <CountLock {...props} />;
  return <KeyLock {...props} />;
}
function KeyLock({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const slots: number = d.slots ?? 4;
  const [entry, setEntry] = useState('');
  const labels: string[] = d.labels ?? [];
  const key = (k: string) => {
    if (k === 'Clear') return setEntry('');
    const next = (entry + k).slice(0, slots);
    setEntry(next);
    if (next.length === slots) window.setTimeout(() => { if (!tryAnswer(next)) setEntry(''); }, 250);
  };
  return (
    <div className="hh-pz-code">
      {d.scene && (
        <div className="hh-pz-scene">
          {d.scene === 'flag' && <FlagScene code={d.flag} />}
          {d.scene === 'table' && <TableScene rows={d.table} />}
        </div>
      )}
      <div className="hh-lock">
        <div className="hh-lock-body">
          {Array.from({ length: slots }, (_, i) => (
            <div key={i} className="hh-lock-slot">
              {labels[i] && <LockIcon label={labels[i]} />}
              <span className={`hh-lock-digit${entry[i] ? ' set' : ''}`}>{entry[i] ?? ''}</span>
            </div>
          ))}
        </div>
        <Keypad keys={['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0']} onKey={key} />
      </div>
    </div>
  );
}
// Build Queue 917 ("make the remaining number locks visual and game like"): a hidden-object counting game. Tap each
// thing in the picture and the dial with its picture counts up by itself; the arrows fix a dial by hand.
function CountLock({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const kinds: string[] = d.count;
  const labels: string[] = d.labels ?? [];
  const [on, setOn] = useState<Record<string, string>>({});
  const [dial, setDial] = useState<number[]>(() => kinds.map(() => 0));
  const [shake, setShake] = useState(0);
  const bump = (i: number, by: number) => setDial((v) => v.map((n, k) => (k === i ? Math.max(0, Math.min(9, n + by)) : n)));
  const tap = (id: string, kind: string) => {
    const i = kinds.indexOf(kind); if (i < 0) return;
    const was = !!on[id];
    setOn((o) => { const n = { ...o }; if (was) delete n[id]; else n[id] = kind; return n; });
    bump(i, was ? -1 : 1);
  };
  const open = () => { if (!tryAnswer(dial.join(''))) setShake((n) => n + 1); };
  return (
    <div className="hh-pz-code">
      <div className="hh-pz-scene">
        <CountCtx.Provider value={{ on, tap }}>
          {d.scene === 'cell' && <CellScene />}
          {d.scene === 'cats' && <CatsScene cats={d.cats} />}
        </CountCtx.Provider>
        <p className="hh-soft">Tap each thing in the picture to count it. Tap it again to take it back.</p>
      </div>
      <div className={`hh-lock${shake ? ' nope' : ''}`} key={shake}>
        <div className="hh-lock-body">
          {kinds.map((k, i) => (
            <div key={k} className="hh-lock-slot dial">
              {labels[i] && <LockIcon label={labels[i]} />}
              <button type="button" className="hh-dial-btn" aria-label="One more" onClick={() => { hs('festive-click', 0.4); bump(i, 1); }}>▲</button>
              <span className="hh-lock-digit set">{dial[i]}</span>
              <button type="button" className="hh-dial-btn" aria-label="One less" onClick={() => { hs('festive-click', 0.4); bump(i, -1); }}>▼</button>
            </div>
          ))}
        </div>
        <button type="button" className="hh-btn go big" onClick={open}>Open the lock</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- pick one
function Print() {
  return <svg viewBox="0 0 60 60" className="hh-print" aria-label="The frosty print"><g fill="#d9f2ff" stroke="#8ec5ff" strokeWidth="2"><path d="M14 10 q12 -4 14 10 v26 q-2 10 -12 8 q-10 -2 -8 -18z" /><path d="M46 10 q-12 -4 -14 10 v26 q2 10 12 8 q10 -2 8 -18z" /></g></svg>;
}
function Outline({ id }: { id: string }) {
  const s = { fill: 'none', stroke: '#2a0f0f', strokeWidth: 3 };
  if (id === 'dog') return <svg viewBox="0 0 60 60" className="hh-print"><ellipse cx="30" cy="38" rx="13" ry="11" {...s} />{[[14, 22], [24, 14], [36, 14], [46, 22]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="5" ry="6" {...s} />)}</svg>;
  if (id === 'cat') return <svg viewBox="0 0 60 60" className="hh-print"><ellipse cx="30" cy="38" rx="10" ry="9" {...s} />{[[18, 24], [26, 18], [34, 18], [42, 24]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3.5" {...s} />)}</svg>;
  if (id === 'boot') return <svg viewBox="0 0 60 60" className="hh-print"><path d="M22 6 h16 q6 0 6 8 v30 q0 10 -14 10 q-14 0 -14 -10 v-30 q0 -8 6 -8z" {...s} />{[16, 26, 36].map((y) => <line key={y} x1="20" y1={y} x2="40" y2={y} stroke="#2a0f0f" strokeWidth="2" />)}</svg>;
  return <svg viewBox="0 0 60 60" className="hh-print"><path d="M14 10 q12 -4 14 10 v26 q-2 10 -12 8 q-10 -2 -8 -18z" {...s} /><path d="M46 10 q-12 -4 -14 10 v26 q2 10 12 8 q10 -2 8 -18z" {...s} /></svg>;
}
// Build Queue 917: two clock faces and a time ruler, so the countdown is read from pictures, not typed.
function Face({ t }: { t: string }) {
  const [h, m] = t.split(':').map(Number);
  const ha = (((h % 12) * 60 + m) / 720) * Math.PI * 2, ma = (m / 60) * Math.PI * 2;
  return (
    <svg viewBox="0 0 100 100" className="hh-face" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="4" />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={50 + Math.sin((i / 12) * Math.PI * 2) * 38} cy={50 - Math.cos((i / 12) * Math.PI * 2) * 38} r={i % 3 ? 1.6 : 3} fill="#2a0f0f" />)}
      <line x1="50" y1="50" x2={50 + Math.sin(ha) * 22} y2={50 - Math.cos(ha) * 22} stroke="#c8102e" strokeWidth="6" strokeLinecap="round" />
      <line x1="50" y1="50" x2={50 + Math.sin(ma) * 34} y2={50 - Math.cos(ma) * 34} stroke="#2a0f0f" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="50" cy="50" r="4" fill="#e8b04a" />
    </svg>
  );
}
function TimeLine({ clocks }: { clocks: [string, string][] }) {
  const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const a = mins(clocks[0][0]), b = mins(clocks[clocks.length - 1][0]);
  const lo = Math.floor(a / 60) * 60, hi = Math.ceil(b / 60) * 60, X = (m: number) => 10 + ((m - lo) / (hi - lo)) * 300;
  return (
    <div className="hh-timeline">
      <div className="hh-faces">{clocks.map(([t, what]) => <figure key={t}><Face t={t} /><figcaption><b>{t}</b> {what}</figcaption></figure>)}</div>
      <svg viewBox="0 0 320 58" className="hh-ruler" role="img" aria-label={`A time ruler from ${clocks[0][0]} to ${clocks[clocks.length - 1][0]}`}>
        <rect x={X(a)} y="14" width={X(b) - X(a)} height="16" fill="#e8b04a" opacity="0.6" />
        <line x1="10" y1="30" x2="310" y2="30" stroke="#2a0f0f" strokeWidth="3" />
        {Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10).map((m) => (
          <g key={m}>
            <line x1={X(m)} y1={m % 60 ? 24 : 16} x2={X(m)} y2="30" stroke="#2a0f0f" strokeWidth={m % 60 ? 1.5 : 3} />
            {m % 60 === 0 && <text x={X(m)} y="48" textAnchor="middle" className="hh-ruler-n">{`${Math.floor(m / 60) % 12 || 12}:00`}</text>}
          </g>
        ))}
      </svg>
    </div>
  );
}
export function Choice({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const opts = (d.options ?? []) as { id: string; label: string; pic?: string; say?: string }[];
  const [bad, setBad] = useState<string[]>([]);
  const pick = (id: string) => { if (!tryAnswer(id)) setBad((b) => [...b, id]); };
  return (
    <div className="hh-pz-choice">
      {d.shapes && <div className="hh-pz-show"><Print /><span>The frosty print</span></div>}
      {d.audio && <button type="button" className="hh-btn go" onClick={() => sayLine(d.audio, 'grandmere', { fr: true, force: true })}>🔊 Hear Grand-mère</button>}
      {d.flag && <div className="hh-pz-show"><img src={`/heist/flags/${d.flag}.png`} alt="" className="hh-pz-flag" /></div>}
      {d.table && <div className="hh-pz-show"><TableScene rows={d.table} /></div>}
      {d.clocks && <div className="hh-pz-show"><TimeLine clocks={d.clocks} /></div>}
      {d.boxes && <div className="hh-pz-show boxes">{(d.boxes as string[]).map((b, i) => <span key={i} className="hh-box">{b}</span>)}</div>}
      <div className={`hh-options${d.shapes ? ' shapes' : ''}`}>
        {opts.map((o) => (
          <button key={o.id} type="button" className={`hh-option${bad.includes(o.id) ? ' bad' : ''}`} onClick={() => { if (o.say) sayLine(o.say, 'narrator', { fr: !!d.fr, force: true }); pick(o.id); }}>
            {d.shapes && <Outline id={o.id} />}
            {o.pic && <Px src={o.pic} size={56} />}
            <span>{o.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the clock with hands to move
export function ClockPuzzle({ def, tryAnswer }: KitProps) {
  const start = (D(def).start ?? [12, 0]) as number[];
  const [t, setT] = useState(start[0] * 60 + start[1]);
  const h = Math.floor(t / 60) % 12 || 12, m = t % 60;
  const move = (by: number) => { hs('festive-click', 0.5); setT((v) => (v + by + 720) % 720); };
  const ha = ((t % 720) / 720) * Math.PI * 2, ma = (m / 60) * Math.PI * 2;
  return (
    <div className="hh-pz-clock">
      <svg viewBox="0 0 200 200" className="hh-bigclock" aria-label={`The clock says ${h}:${String(m).padStart(2, '0')}`}>
        <circle cx="100" cy="100" r="92" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="6" />
        {Array.from({ length: 12 }, (_, i) => <text key={i} x={100 + Math.sin(((i + 1) / 12) * Math.PI * 2) * 72} y={108 - Math.cos(((i + 1) / 12) * Math.PI * 2) * 72} textAnchor="middle" className="hh-clock-n">{i + 1}</text>)}
        <line x1="100" y1="100" x2={100 + Math.sin(ha) * 46} y2={100 - Math.cos(ha) * 46} stroke="#c8102e" strokeWidth="10" strokeLinecap="round" />
        <line x1="100" y1="100" x2={100 + Math.sin(ma) * 70} y2={100 - Math.cos(ma) * 70} stroke="#2a0f0f" strokeWidth="6" strokeLinecap="round" />
        <circle cx="100" cy="100" r="7" fill="#e8b04a" stroke="#2a0f0f" strokeWidth="2" />
      </svg>
      <div className="hh-clock-ctl">
        <span>Hour hand (red)</span>
        <button type="button" className="hh-btn" onClick={() => move(-60)} aria-label="Hour back">Back 1 hour</button>
        <button type="button" className="hh-btn" onClick={() => move(60)} aria-label="Hour forward">Forward 1 hour</button>
        <span>Minute hand</span>
        <button type="button" className="hh-btn" onClick={() => move(-5)} aria-label="Minutes back">Back 5 minutes</button>
        <button type="button" className="hh-btn" onClick={() => move(5)} aria-label="Minutes forward">Forward 5 minutes</button>
        <button type="button" className="hh-btn go" onClick={() => tryAnswer(`${h}:${String(m).padStart(2, '0')}`)}>This is the time</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- symbol ciphers (snores, stitches)
function Letters({ n, value, onKey, keys }: { n: number; value: string; onKey: (k: string) => void; keys: string[] }) {
  return (
    <>
      <div className="hh-blanks">{Array.from({ length: n }, (_, i) => <span key={i} className={value[i] ? 'set' : ''}>{value[i] ?? ''}</span>)}</div>
      <Keypad keys={[...keys, 'Back']} onKey={onKey} wide={keys.length > 12} />
    </>
  );
}
export function Cipher({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const key = d.keyList as { sym: string; letter: string }[];
  const code = d.code as string[];
  const [v, setV] = useState('');
  const onKey = (k: string) => {
    if (k === 'Back') return setV(v.slice(0, -1));
    const next = (v + k).slice(0, code.length); setV(next);
    if (next.length === code.length) window.setTimeout(() => { if (!tryAnswer(next)) setV(''); }, 250);
  };
  return (
    <div className="hh-pz-cipher">
      <div className="hh-key-chart" aria-label="The key">
        {key.map((k) => <span key={k.sym}><b className="hh-sym-txt">{k.sym}</b>{k.letter}</span>)}
      </div>
      <div className="hh-code-row">{code.map((c, i) => <span key={i} className="hh-sym hh-sym-txt">{c}</span>)}</div>
      <Letters n={code.length} value={v} onKey={onKey} keys={[...new Set(key.map((k) => k.letter))].sort()} />
    </div>
  );
}

// ---------------------------------------------------------------- French match
export function Pairs({ def, win }: KitProps) {
  const pairs = D(def).pairs as { word: string; say: string; pic: string; en: string }[];
  const order = useMemo(() => pairs.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % 5) - ((b * 7 + 3) % 5)), [pairs]);
  const [word, setWord] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const tapPic = (i: number) => {
    if (word === null) return sayPlain('Tap a French word first.');
    if (word === i) { hs('glass-bauble-ting'); const n = [...done, i]; setDone(n); setWord(null); sayPlain(`Yes! ${pairs[i].en}.`); if (n.length === pairs.length) window.setTimeout(win, 500); }
    else { hs('snowball-throw', 0.6); sayPlain('Not that one. Try again.'); }
  };
  return (
    <div className="hh-pz-pairs">
      <div className="hh-col">
        {pairs.map((p, i) => <button key={i} type="button" disabled={done.includes(i)} className={`hh-option${word === i ? ' on' : ''}${done.includes(i) ? ' ok' : ''}`} onClick={() => { setWord(i); sayLine(p.say, 'narrator', { fr: true, force: true }); }}>🔊 {p.word}</button>)}
      </div>
      <div className="hh-col">
        {order.map((i) => <button key={i} type="button" disabled={done.includes(i)} className={`hh-option pic${done.includes(i) ? ' ok' : ''}`} onClick={() => tapPic(i)} aria-label={done.includes(i) ? pairs[i].word : 'A picture'}><Px src={pairs[i].pic} size={56} /></button>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- logic grids
export function Logic({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const items = d.items as { id: string; label: string; pic?: string }[];
  const slots = d.slots as { id: string; label: string; pic?: string }[];
  const clues = d.clues as string[];
  const [held, setHeld] = useState<string | null>(null);
  const [place, setPlace] = useState<Record<string, string>>({});
  const at = (slot: string) => Object.keys(place).find((k) => place[k] === slot);
  const tapSlot = (slot: string) => {
    const there = at(slot);
    if (held) { const n = { ...place }; if (there) delete n[there]; n[held] = slot; setPlace(n); setHeld(null); hs('festive-click', 0.6); return; }
    if (there) { const n = { ...place }; delete n[there]; setPlace(n); }
  };
  const all = items.every((i) => place[i.id]);
  return (
    <div className="hh-pz-logic">
      <ul className="hh-clues">{clues.map((c) => <li key={c}><Listen text={c} />{c}</li>)}</ul>
      <div className="hh-logic-items">
        {items.filter((i) => !place[i.id]).map((i) => <button key={i.id} type="button" className={`hh-option${held === i.id ? ' on' : ''}`} onClick={() => { setHeld(held === i.id ? null : i.id); sayPlain(i.label); }}>{i.pic && <Px src={i.pic} size={40} />}<span>{i.label}</span></button>)}
      </div>
      <div className="hh-logic-slots">
        {slots.map((s) => { const it = items.find((i) => i.id === at(s.id)); return (
          <button key={s.id} type="button" className={`hh-slot${held ? ' ready' : ''}`} onClick={() => tapSlot(s.id)}>
            {s.pic && <Px src={s.pic} size={44} />}<b>{s.label}</b>
            <span className="hh-slot-in">{it ? <>{it.pic && <Px src={it.pic} size={32} />}{it.label}</> : held ? 'Tap to put it here' : 'Empty'}</span>
          </button>
        ); })}
      </div>
      <button type="button" className="hh-btn go" disabled={!all} onClick={() => { if (!tryAnswer(Object.keys(place).sort().map((k) => `${k}:${place[k]}`).join(','))) setPlace({}); }}>Check</button>
    </div>
  );
}

// ---------------------------------------------------------------- coordinates on a grid
export function Coords({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const size: number = d.size ?? 6;
  const pts = d.points as number[][];
  const [n, setN] = useState(0);
  const g = gridPos(size);
  const plotted = pts.slice(0, n);
  const tap = (x: number, y: number) => {
    if (n < pts.length) {
      if (pts[n][0] === x && pts[n][1] === y) { hs('step-snow'); setN(n + 1); sayPlain(`(${x}, ${y})`); }
      else { hs('snowball-throw', 0.5); sayPlain(`That is (${x}, ${y}). Go across first, then up.`); }
      return;
    }
    if (d.then === 'next') tryAnswer(`${x},${y}`);
  };
  return (
    <div className="hh-pz-coords">
      <p className="hh-pill">{n < pts.length ? `Tap (${pts[n][0]}, ${pts[n][1]})` : d.then === 'next' ? 'Now tap where the line points next' : 'Which way does the line point?'}</p>
      <Grid size={size} onTap={tap} label="The coordinate grid">
        {plotted.length > 1 && <polyline points={plotted.map(([x, y]) => `${g.px(x)},${g.py(y)}`).join(' ')} fill="none" stroke="#c8102e" strokeWidth="4" strokeDasharray="8 6" />}
        {plotted.map(([x, y]) => <g key={`${x}${y}`}><ellipse cx={g.px(x) - 5} cy={g.py(y)} rx="4" ry="7" fill="#2a0f0f" /><ellipse cx={g.px(x) + 5} cy={g.py(y)} rx="4" ry="7" fill="#2a0f0f" /></g>)}
      </Grid>
      {n >= pts.length && d.then === 'direction' && (
        <div className="hh-options">{(d.options as { id: string; label: string }[]).map((o) => <button key={o.id} type="button" className="hh-option" onClick={() => tryAnswer(o.id)}>{o.label}</button>)}</div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- word tiles
export function Tiles({ def, tryAnswer }: KitProps) {
  const tiles = D(def).tiles as string[];
  const lines = D(def).lines as string[] | undefined;
  const [line, setLine] = useState<number[]>([]);
  const [nope, setNope] = useState<number | null>(null);
  const word = (i: number) => tiles[i].replace(/[^A-Za-z0-9]/g, '');
  // Build Queue 916: each tile is checked as it is tapped; a wrong one wiggles and bounces off, and the last right tile
  // finishes the puzzle by itself.
  const steps = Object.keys(HASHES).filter((k) => k.startsWith(`${def.id}#`)).length;
  const need = steps > 0 ? steps + 1 : 0;
  const tap = (i: number) => {
    sayPlain(tiles[i].replace(/[^A-Za-z!]/g, ''));
    const next = [...line, i];
    if (need && next.length < need && stepCheck(def.id, next.map(word), HASHES) === false) { hs('snowball-throw', 0.5); setNope(i); window.setTimeout(() => setNope(null), 600); return; }
    hs('festive-click', 0.6); setLine(next);
    if (need && next.length === need && !tryAnswer(next.map(word).join(','))) window.setTimeout(() => setLine([]), 500);
  };
  return (
    <div className="hh-pz-tiles">
      {lines && <div className="hh-carol">{lines.map((l) => <p key={l}><Listen text={l.replace(/_+/g, 'blank')} />{l}</p>)}</div>}
      <div className="hh-sentence" aria-label="Your sentence">{line.length ? line.map((i, k) => <button key={k} type="button" className="hh-tile on" onClick={() => setLine(line.filter((_, j) => j !== k))}>{tiles[i]}</button>) : <span className="hh-soft">Tap tiles to build the sentence.</span>}</div>
      <div className="hh-tiles">{tiles.map((t, i) => <button key={i} type="button" className={`hh-tile${nope === i ? ' nope' : ''}`} disabled={line.includes(i)} onClick={() => tap(i)}>{t}</button>)}</div>
      <button type="button" className="hh-btn go" disabled={!line.length} onClick={() => { if (!tryAnswer(line.map((i) => tiles[i].replace(/[^A-Za-z0-9]/g, '')).join(','))) setLine([]); }}>Check</button>
    </div>
  );
}
// ---------------------------------------------------------------- the Suspect Board review
export function Recap({ def, tryAnswer }: KitProps) {
  const qs = D(def).questions as { q: string; options: { id: string; label: string; pic?: string }[] }[];
  const [a, setA] = useState<string[]>([]);
  const q = qs[a.length];
  const pick = (id: string) => { const n = [...a, id]; if (n.length < qs.length) { setA(n); return; } if (!tryAnswer(n.join('|'))) setA([]); };
  if (!q) return null;
  return (
    <div className="hh-pz-recap">
      <p className="hh-big-say">{q.q} <Listen text={`${q.q} ${q.options.map((o) => o.label).join(', or ')}`} /></p>
      <div className="hh-options">{q.options.map((o) => <button key={o.id} type="button" className="hh-option" onClick={() => pick(o.id)}>{o.pic && <Px src={o.pic} size={56} />}<span>{o.label}</span></button>)}</div>
      <p className="hh-soft">Question {a.length + 1} of {qs.length}</p>
    </div>
  );
}
