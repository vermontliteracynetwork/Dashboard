// Holiday Heist puzzle kit, part 1: locks and answer puzzles (codes, choices, clocks, ciphers, the Decoder Ring,
// matching, logic grids, coordinates, word tiles, unscrambles, the silly quizzes, the recap and the backward message).
// Each piece is filled in by the quest data file. Answers are checked against their hash only.
import { useMemo, useState } from 'react';
import { DECO, HIERO_KEY, ITEMS, PAW_KEY, PERSONALITY_RESULTS, SPR, WARMUPS } from '../../lib/heist/data';
import type { ItemId, PuzzleDef } from '../../lib/heist/types';
import { sayLine, sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { ItemTray, Keypad, Listen, Px, useItemPick } from './ui';
import { CellScene, CookiesScene, Grid, PenguinsScene, PizzaScene, SockIcon, SocksScene, gridPos } from './scenes';

export interface KitProps { def: PuzzleDef; win: () => void; tryAnswer: (a: string) => boolean; items: ItemId[] }
const D = (def: PuzzleDef) => (def.data ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// ---------------------------------------------------------------- padlocks
function LockIcon({ label }: { label: string }) {
  if (label.startsWith('/')) return <Px src={label} className="hh-lock-ic" />;
  if (label === 'window') return <svg viewBox="0 0 30 24" className="hh-lock-ic" aria-label="window"><rect x="1" y="1" width="28" height="22" fill="#14205a" stroke="#2a0f0f" strokeWidth="2" />{[0, 1, 2].map((i) => <rect key={i} x={7 + i * 7} y="1" width="2.5" height="22" fill="#9aa3b5" />)}</svg>;
  if (label === 'olive') return <svg viewBox="0 0 20 20" className="hh-lock-ic" aria-label="olive"><circle cx="10" cy="10" r="8" fill="#1c1c1c" /><circle cx="10" cy="10" r="3" fill="#5a3d2b" /></svg>;
  if (label === 'pepper') return <svg viewBox="0 0 24 16" className="hh-lock-ic" aria-label="pepper"><path d="M2 9 q10 -14 20 0 q-10 7 -20 0z" fill="#2e9e4f" stroke="#14321f" strokeWidth="2" /></svg>;
  if (label === 'mushroom') return <svg viewBox="0 0 26 24" className="hh-lock-ic" aria-label="mushroom"><path d="M2 13 q11 -18 22 0z" fill="#d9c2a4" stroke="#6e5440" strokeWidth="2" /><rect x="9" y="12" width="8" height="10" fill="#efe1cc" stroke="#6e5440" strokeWidth="2" /></svg>;
  if (label === 'basil') return <svg viewBox="0 0 24 16" className="hh-lock-ic" aria-label="basil"><ellipse cx="12" cy="8" rx="10" ry="5.5" fill="#1e6b3a" /></svg>;
  if (label === 'red' || label === 'green' || label === 'striped') return <SockIcon kind={label} />;
  return <span className="hh-lock-ic txt">{label}</span>;
}
export function CodeLock({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const slots: number = d.slots ?? 4;
  const [entry, setEntry] = useState('');
  const labels: string[] = d.labels ?? (d.scene === 'penguins' ? Array(slots).fill(SPR('penguin')) : d.scene === 'coords' ? (d.order as number[][]).map(([x, y]) => `(${x}, ${y})`) : d.scene === 'cookies' ? [DECO('trinket_18_star_cookie')] : []);
  const key = (k: string) => {
    if (k === 'Clear') return setEntry('');
    const next = (entry + k).slice(0, slots);
    setEntry(next);
    if (next.length === slots) window.setTimeout(() => { if (!tryAnswer(next)) setEntry(''); }, 250);
  };
  const size = d.scene === 'coords' ? 6 : 0;
  const g = gridPos(6);
  return (
    <div className="hh-pz-code">
      <div className="hh-pz-scene">
        {d.scene === 'cell' && <CellScene />}
        {d.scene === 'pizza' && <PizzaScene />}
        {d.scene === 'socks' && <SocksScene />}
        {d.scene === 'cookies' && <CookiesScene />}
        {d.scene === 'penguins' && <PenguinsScene groups={d.groups ?? [3, 5, 2]} />}
        {d.scene === 'coords' && (
          <Grid size={size} label="Gifts on the grid">
            {(d.points as number[][]).map(([x, y, n]) => (
              <g key={`${x}${y}`}><image href={DECO('trinket_10_gift_red')} x={g.px(x) - 15} y={g.py(y) - 15} width="30" height="30" style={{ imageRendering: 'pixelated' }} /><text x={g.px(x)} y={g.py(y) + 22} textAnchor="middle" className="hh-grid-gift">{n}</text></g>
            ))}
          </Grid>
        )}
        {d.scene === 'scale' && null}
        {d.scene && d.scene !== 'coords' && <p className="hh-soft">Tap things in the picture to hear what they are.</p>}
      </div>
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
function MiniClock({ h, m }: { h: number; m: number }) {
  const ha = (((h % 12) + m / 60) / 12) * Math.PI * 2, ma = (m / 60) * Math.PI * 2;
  return (
    <svg viewBox="0 0 60 60" className="hh-miniclock" aria-label={`${h}:${String(m).padStart(2, '0')}`}>
      <circle cx="30" cy="30" r="26" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="3" />
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={30 + Math.sin((i / 12) * Math.PI * 2) * 21} cy={30 - Math.cos((i / 12) * Math.PI * 2) * 21} r="1.8" fill="#2a0f0f" />)}
      <line x1="30" y1="30" x2={30 + Math.sin(ha) * 13} y2={30 - Math.cos(ha) * 13} stroke="#c8102e" strokeWidth="4" strokeLinecap="round" />
      <line x1="30" y1="30" x2={30 + Math.sin(ma) * 19} y2={30 - Math.cos(ma) * 19} stroke="#2a0f0f" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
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
      {d.audio && <button type="button" className="hh-btn go" onClick={() => sayLine(d.audio, 'narrator', { fr: true, force: true })}>🔊 Play the French word</button>}
      {d.pic && <div className="hh-pz-show"><Px src={d.pic} size={96} /><span>Waving hello</span></div>}
      {d.clocks && <div className="hh-pz-show">{(d.clocks as number[][]).map(([h, m], i) => <MiniClock key={i} h={h} m={m} />)}</div>}
      {d.boxes && <div className="hh-pz-show">{(d.boxes as string[]).map((b, i) => <span key={i} className="hh-box">{b}</span>)}</div>}
      {d.scene === 'scale' && (
        <svg viewBox="0 0 240 110" className="hh-pic small" aria-label="2 small gifts weigh the same as 1 big gift">
          <rect x="116" y="30" width="8" height="70" fill="#6e3b16" /><rect x="40" y="30" width="160" height="6" fill="#e8b04a" stroke="#2a0f0f" strokeWidth="2" />
          <rect x="80" y="100" width="80" height="8" fill="#6e3b16" />
          <image href={DECO('trinket_10_gift_red')} x="36" y="6" width="24" height="24" style={{ imageRendering: 'pixelated' }} /><image href={DECO('trinket_10_gift_red')} x="62" y="6" width="24" height="24" style={{ imageRendering: 'pixelated' }} />
          <image href={DECO('trinket_11_gift_green')} x="160" y="-10" width="40" height="40" style={{ imageRendering: 'pixelated' }} />
        </svg>
      )}
      {d.calendar && (
        <div className="hh-minical" aria-label="January">
          <b>January</b>
          <div>{Array.from({ length: 7 }, (_, i) => <span key={i} className="hh-minical-d">{i + 1}</span>)}</div>
        </div>
      )}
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

// ---------------------------------------------------------------- symbol ciphers (paw prints and hieroglyphs)
export const SYM: Record<string, string> = { paw: '🐾', bone: '🦴', fish: '🐟', mouse: '🐭', ball: '⚽', yarn: '🧶', bell: '🔔', star: '⭐', eye: '👁️', owl: '🦉', snake: '🐍', feather: '🪶', ankh: '☥', reed: '🌾', lion: '🦁', water: '🌊' };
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
  const key = d.key === 'hiero' ? HIERO_KEY : PAW_KEY;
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
        {key.map((k) => <span key={k.sym}><b aria-hidden="true">{SYM[k.sym]}</b>{k.letter}</span>)}
      </div>
      <div className="hh-code-row">{code.map((c, i) => <span key={i} className="hh-sym" aria-label={c}>{SYM[c]}</span>)}</div>
      <Letters n={code.length} value={v} onKey={onKey} keys={[...new Set(key.map((k) => k.letter))].sort()} />
    </div>
  );
}

// ---------------------------------------------------------------- the Decoder Ring
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export function Ring({ def, tryAnswer, items }: KitProps) {
  const d = D(def);
  const note = d.note as string;
  const [on, setOn] = useState(!def.needsItem);
  const [shift, setShift] = useState(0);
  const [v, setV] = useState('');
  const [picked, setPicked] = useItemPick();
  const drop = (item: ItemId, target: string) => {
    setPicked(null);
    if (target !== 'note') return;
    if (item === def.needsItem) { hs('festive-confirm'); setOn(true); sayPlain('The Decoder Ring clicks onto the note.'); }
    else { hs('snowball-throw', 0.6); sayPlain(`The ${ITEMS[item].name} does not decode anything.`); }
  };
  const onKey = (k: string) => {
    if (k === 'Back') return setV(v.slice(0, -1));
    const next = (v + k).slice(0, note.length); setV(next);
    if (next.length === note.length) window.setTimeout(() => { if (!tryAnswer(next)) setV(''); }, 250);
  };
  const R1 = 92, R2 = 66;
  return (
    <div className="hh-pz-ring">
      <button type="button" className={`hh-note${on ? '' : ' droppable'}`} data-hh-drop="note" onClick={() => picked && drop(picked, 'note')} aria-label={`The note says ${note.split('').join(' ')}`}>
        <span className="hh-note-paper">{note.split('').map((c, i) => <b key={i}>{c}</b>)}</span>
        {!on && <small>Drag the Decoder Ring here</small>}
      </button>
      {on ? (
        <>
          <svg viewBox="0 0 220 220" className="hh-wheel" aria-label={`The ring is set to ${shift}`}>
            <circle cx="110" cy="110" r="106" fill="#e8b04a" stroke="#2a0f0f" strokeWidth="4" />
            <circle cx="110" cy="110" r="80" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="3" />
            <circle cx="110" cy="110" r="52" fill="#c8102e" stroke="#2a0f0f" strokeWidth="3" />
            {AZ.map((c, i) => { const a = (i / 26) * Math.PI * 2; return <text key={c} x={110 + Math.sin(a) * R1} y={115 - Math.cos(a) * R1} textAnchor="middle" className="hh-wheel-o">{c}</text>; })}
            <g style={{ transition: 'transform 0.3s' }}>
              {AZ.map((c, i) => { const a = ((i + shift) / 26) * Math.PI * 2; return <text key={c} x={110 + Math.sin(a) * R2} y={115 - Math.cos(a) * R2} textAnchor="middle" className="hh-wheel-i">{c}</text>; })}
            </g>
            <text x="110" y="120" textAnchor="middle" className="hh-wheel-n">{shift}</text>
          </svg>
          <div className="hh-row">
            <button type="button" className="hh-btn" onClick={() => { hs('festive-click', 0.5); setShift((s) => (s + 25) % 26); }}>Turn back</button>
            <span className="hh-pill">Ring set to {shift}</span>
            <button type="button" className="hh-btn" onClick={() => { hs('festive-click', 0.5); setShift((s) => (s + 1) % 26); }}>Turn forward</button>
          </div>
          <p className="hh-soft">Find each note letter on the gold ring. The letter under it on the cream ring is the real letter.</p>
          <Letters n={note.length} value={v} onKey={onKey} keys={AZ} />
        </>
      ) : (
        <ItemTray items={items} picked={picked} setPicked={setPicked} onDrop={drop} hint="Drag the Decoder Ring onto the note, or tap it and then tap the note." />
      )}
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

// ---------------------------------------------------------------- word tiles and unscrambles
export function Tiles({ def, tryAnswer }: KitProps) {
  const tiles = D(def).tiles as string[];
  const [line, setLine] = useState<number[]>([]);
  return (
    <div className="hh-pz-tiles">
      <div className="hh-sentence" aria-label="Your sentence">{line.length ? line.map((i, k) => <button key={k} type="button" className="hh-tile on" onClick={() => setLine(line.filter((_, j) => j !== k))}>{tiles[i]}</button>) : <span className="hh-soft">Tap tiles to build the sentence.</span>}</div>
      <div className="hh-tiles">{tiles.map((t, i) => <button key={i} type="button" className="hh-tile" disabled={line.includes(i)} onClick={() => { sayPlain(t.replace(/[^A-Za-z!]/g, '')); setLine([...line, i]); }}>{t}</button>)}</div>
      <button type="button" className="hh-btn go" disabled={!line.length} onClick={() => { if (!tryAnswer(line.map((i) => tiles[i].replace(/[^A-Za-z0-9]/g, '')).join(','))) setLine([]); }}>Check</button>
    </div>
  );
}
export function Unscramble({ def, tryAnswer }: KitProps) {
  const words = D(def).words as { s: string; pic: string }[];
  const [built, setBuilt] = useState<number[][]>(words.map(() => []));
  const tap = (w: number, i: number) => { hs('festive-click', 0.5); const b = built.map((x) => [...x]); b[w].push(i); setBuilt(b); const all = b.every((x, k) => x.length === words[k].s.length); if (all && !tryAnswer(b.map((x, k) => x.map((j) => words[k].s[j]).join('')).join(','))) setBuilt(words.map(() => [])); };
  return (
    <div className="hh-pz-unscramble">
      {words.map((w, k) => (
        <div key={k} className="hh-uns-row">
          <Px src={w.pic} size={44} />
          <div className="hh-blanks">{Array.from({ length: w.s.length }, (_, i) => <span key={i} className={built[k][i] !== undefined ? 'set' : ''}>{built[k][i] !== undefined ? w.s[built[k][i]] : ''}</span>)}</div>
          <div className="hh-tiles">{w.s.split('').map((c, i) => <button key={i} type="button" className="hh-tile" disabled={built[k].includes(i)} onClick={() => tap(k, i)}>{c}</button>)}</div>
          <button type="button" className="hh-btn ghost small" onClick={() => setBuilt(built.map((x, j) => (j === k ? [] : x)))}>Clear</button>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- silly quizzes (no wrong answers)
export function Silly({ mode, questions, items, yoga, title, onDone }: { mode: 'personality' | 'thisorthat' | 'rank'; questions?: string[][]; items?: string[]; yoga?: string; title?: string; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [votes, setVotes] = useState<number[]>([]);
  const [rank, setRank] = useState<string[]>([]);
  const qs = questions ?? [];
  if (mode === 'rank') {
    const left = (items ?? []).filter((i) => !rank.includes(i));
    return (
      <div className="hh-pz-silly">
        {title && <h3>{title}</h3>}
        <p className="hh-soft">Tap them from best to worst. Any order works.</p>
        <ol className="hh-rank">{rank.map((r) => <li key={r}>{r}</li>)}</ol>
        <div className="hh-tiles">{left.map((i) => <button key={i} type="button" className="hh-tile" onClick={() => { sayPlain(i); setRank([...rank, i]); }}>{i}</button>)}</div>
        {!left.length && <><p className="hh-yoga-says">{yoga}</p><button type="button" className="hh-btn go" onClick={onDone}>Done</button></>}
      </div>
    );
  }
  if (step >= qs.length) {
    const tally = [0, 0, 0, 0, 0]; votes.forEach((v) => { tally[v] += 1; });
    const best = tally.indexOf(Math.max(...tally));
    const text = mode === 'personality' ? `You are ${PERSONALITY_RESULTS[best]}!` : 'Great picks! Yoga agrees with every one.';
    return <div className="hh-pz-silly"><p className="hh-big-say">{text}</p><Listen text={text} /><button type="button" className="hh-btn go" onClick={onDone}>Done</button></div>;
  }
  const q = qs[step];
  const ask = mode === 'personality' ? q[0] : 'This or that?';
  const opts = mode === 'personality' ? q.slice(1) : q;
  return (
    <div className="hh-pz-silly">
      {title && <h3>{title}</h3>}
      <p className="hh-big-say">{ask} <Listen text={`${ask} ${opts.join(', or ')}`} /></p>
      <div className="hh-options">{opts.map((o, i) => <button key={o} type="button" className="hh-option" onClick={() => { hs('festive-click', 0.6); setVotes([...votes, i]); setStep(step + 1); }}>{o}</button>)}</div>
      <p className="hh-soft">Question {step + 1} of {qs.length}. No wrong answers.</p>
    </div>
  );
}
export function SillyPuzzle({ def, win }: KitProps) {
  const d = D(def);
  return <Silly mode={d.mode} questions={d.questions} items={d.items} yoga={d.yoga} onDone={win} />;
}
export function Warmup({ id, onDone }: { id: string; onDone: () => void }) {
  const w = WARMUPS[id];
  if (!w) { onDone(); return null; }
  return <Silly mode={w.mode} questions={w.questions} items={w.items} yoga={w.yoga} title={`Warm-up: ${w.title}`} onDone={onDone} />;
}

// ---------------------------------------------------------------- the trophy room recap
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

// ---------------------------------------------------------------- the backward voice message
export function Backward({ def, tryAnswer }: KitProps) {
  const d = D(def);
  const phrase = d.phrase as string;
  const gibberish = phrase.replace(/[.]/g, '').split(' ').reverse().map((w) => w.split('').reverse().join('')).join(' ');
  return (
    <div className="hh-pz-backward">
      <div className="hh-tape" aria-hidden="true"><span /><span /></div>
      <div className="hh-row">
        <button type="button" className="hh-btn" onClick={() => sayLine(gibberish, 'snowman', { force: true })}>Play the message</button>
        <button type="button" className="hh-btn" onClick={() => sayLine(phrase, 'snowman', { force: true })}>Play it backward</button>
      </div>
      <div className="hh-options">{(d.options as { id: string; label: string; pic: string }[]).map((o) => <button key={o.id} type="button" className="hh-option" onClick={() => tryAnswer(o.id)}><Px src={o.pic} size={56} /><span>{o.label}</span></button>)}</div>
    </div>
  );
}
