import { useState } from 'react';
import { PANEL, PanelHeader, useDraggable } from './QuestionTools';

// Build Queue 786: math supports for the Math check-in, in the same draggable
// panel style as the Quiz Mode calculator and scratchpad. Each one is
// interactive (tap to mark), so it is a tool to think with, not an answer.

// The panel you touch comes to the front, so overlapping tools never trap each other.
let topZ = 206;
function useFront() {
  const [z, setZ] = useState(() => ++topZ);
  return { z, front: () => setZ(++topZ) };
}

const cellBase: React.CSSProperties = {
  border: '1px solid #F2E8D6', background: '#fff', color: '#3A342A', fontWeight: 700, fontFamily: "'Lexend', system-ui, sans-serif",
  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, touchAction: 'manipulation',
};
const smallBtn: React.CSSProperties = { minHeight: 44, minWidth: 44, borderRadius: 12, border: '2px solid #F2E8D6', background: '#FBF3E3', fontWeight: 700, fontSize: 14, color: '#3A342A', cursor: 'pointer', padding: '0 12px' };

/** 10 by 10 multiplication table: tap a square to light its row and column and see the fact. */
export function MultiplicationTable({ onClose }: { onClose: () => void }) {
  const drag = useDraggable();
  const f = useFront();
  const [pick, setPick] = useState<[number, number] | null>(null);
  const N = 10;
  return (
    <div role="dialog" aria-label="Multiplication table" onPointerDownCapture={f.front} style={{ ...PANEL, zIndex: f.z, right: 16, top: 96, width: 'min(470px, calc(100vw - 32px))', transform: drag.transform }}>
      <PanelHeader title="Multiplication table" onClose={onClose} handle={drag.handle} />
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${N + 1}, 1fr)`, gap: 2 }}>
        {Array.from({ length: (N + 1) * (N + 1) }).map((_, k) => {
          const r = Math.floor(k / (N + 1)), c = k % (N + 1);
          const head = r === 0 || c === 0;
          const label = r === 0 && c === 0 ? '×' : r === 0 ? c : c === 0 ? r : r * c;
          const on = pick && !head && (r === pick[0] || c === pick[1]) && r <= pick[0] && c <= pick[1];
          const hit = pick && r === pick[0] && c === pick[1];
          return (
            <button key={k} type="button" disabled={head} onClick={() => setPick([r, c])} aria-label={head ? String(label) : `${r} times ${c} is ${r * c}`}
              style={{ ...cellBase, height: 36, fontSize: 14, borderRadius: 6, background: head ? '#F5EFE3' : hit ? '#FF8A4C' : on ? '#FFE2CC' : '#fff', color: hit ? '#fff' : '#3A342A', cursor: head ? 'default' : 'pointer' }}>
              {label}
            </button>
          );
        })}
      </div>
      <div style={{ minHeight: 28, textAlign: 'center', fontWeight: 800, fontSize: 20, color: '#3A342A' }}>{pick ? `${pick[0]} × ${pick[1]} = ${pick[0] * pick[1]}` : 'Tap a square'}</div>
    </div>
  );
}

/** 1 to 100: tap squares to shade them, for counting on, skip counting and place value. */
export function HundredsChart({ onClose }: { onClose: () => void }) {
  const drag = useDraggable();
  const f = useFront();
  const [on, setOn] = useState<Set<number>>(new Set());
  const toggle = (n: number) => setOn((s) => { const x = new Set(s); if (x.has(n)) x.delete(n); else x.add(n); return x; });
  return (
    <div role="dialog" aria-label="Hundreds chart" onPointerDownCapture={f.front} style={{ ...PANEL, zIndex: f.z, left: 16, top: 150, width: 'min(440px, calc(100vw - 32px))', transform: drag.transform }}>
      <PanelHeader title="Hundreds chart" onClose={onClose} handle={drag.handle} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 2 }}>
        {Array.from({ length: 100 }).map((_, i) => (
          <button key={i} type="button" onClick={() => toggle(i + 1)} aria-pressed={on.has(i + 1)}
            style={{ ...cellBase, height: 34, fontSize: 13, borderRadius: 6, background: on.has(i + 1) ? '#9FD3F5' : '#fff' }}>{i + 1}</button>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 700, color: '#6B6355' }}>{on.size} shaded</span>
        <button type="button" style={smallBtn} onClick={() => setOn(new Set())}>Clear</button>
      </div>
    </div>
  );
}

/** A number line: whole numbers 0 to 20, 0 to 100, or fractions from 0 to 2. Tap a tick to drop a dot. */
export function NumberLine({ onClose }: { onClose: () => void }) {
  const drag = useDraggable();
  const f = useFront();
  const [mode, setMode] = useState<'20' | '100' | 'frac'>('20');
  const [den, setDen] = useState(4);
  const [dots, setDots] = useState<Set<number>>(new Set());
  const ticks = mode === '20' ? 21 : mode === '100' ? 11 : 2 * den + 1;
  const labelOf = (i: number) => (mode === '20' ? String(i) : mode === '100' ? String(i * 10) : i % den === 0 ? String(i / den) : `${i}/${den}`);
  const W = 420, pad = 18;
  const x = (i: number) => pad + ((W - 2 * pad) * i) / (ticks - 1);
  const toggle = (i: number) => setDots((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (
    <div role="dialog" aria-label="Number line" onPointerDownCapture={f.front} style={{ ...PANEL, zIndex: f.z, left: 16, top: 96, width: 'min(470px, calc(100vw - 32px))', transform: drag.transform }}>
      <PanelHeader title="Number line" onClose={onClose} handle={drag.handle} />
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {([['20', '0 to 20'], ['100', '0 to 100'], ['frac', 'Fractions']] as const).map(([m, l]) => (
          <button key={m} type="button" onClick={() => { setMode(m); setDots(new Set()); }} style={{ ...smallBtn, background: mode === m ? '#E3F0FB' : '#FBF3E3', borderColor: mode === m ? '#2E7BB8' : '#F2E8D6' }}>{l}</button>
        ))}
        {mode === 'frac' && [2, 3, 4, 5, 6, 8, 10, 12].map((d) => (
          <button key={d} type="button" onClick={() => { setDen(d); setDots(new Set()); }} style={{ ...smallBtn, minWidth: 44, padding: 0, background: den === d ? '#E3F0FB' : '#fff', borderColor: den === d ? '#2E7BB8' : '#F2E8D6' }}>1/{d}</button>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} 90`} style={{ width: '100%', touchAction: 'manipulation' }} role="img" aria-label="Number line, tap a mark to place a dot">
        <line x1={pad - 8} y1={40} x2={W - pad + 8} y2={40} stroke="#3A342A" strokeWidth={3} />
        {Array.from({ length: ticks }).map((_, i) => (
          <g key={i} onClick={() => toggle(i)} style={{ cursor: 'pointer' }}>
            <rect x={x(i) - 10} y={14} width={20} height={70} fill="transparent" />
            <line x1={x(i)} y1={mode === 'frac' && i % den !== 0 ? 32 : 28} x2={x(i)} y2={mode === 'frac' && i % den !== 0 ? 48 : 52} stroke="#3A342A" strokeWidth={2} />
            {dots.has(i) && <circle cx={x(i)} cy={40} r={8} fill="#FF8A4C" />}
            <text x={x(i)} y={72} textAnchor="middle" fontSize={ticks > 13 ? 10 : 13} fontWeight={700} fill="#3A342A" fontFamily="Lexend, sans-serif">{labelOf(i)}</text>
          </g>
        ))}
      </svg>
      <button type="button" style={{ ...smallBtn, alignSelf: 'flex-end' }} onClick={() => setDots(new Set())}>Clear</button>
    </div>
  );
}

/** A coordinate grid from 0 to 10: tap to plot a point and see its (x, y). */
export function CoordinateGraph({ onClose }: { onClose: () => void }) {
  const drag = useDraggable();
  const f = useFront();
  const [pts, setPts] = useState<[number, number][]>([]);
  const S = 30, M = 30, N = 10;
  const toggle = (px: number, py: number) => setPts((p) => (p.some(([a, b]) => a === px && b === py) ? p.filter(([a, b]) => !(a === px && b === py)) : [...p, [px, py]]));
  return (
    <div role="dialog" aria-label="Coordinate graph" onPointerDownCapture={f.front} style={{ ...PANEL, zIndex: f.z, right: 16, bottom: 16, width: 'min(400px, calc(100vw - 32px))', transform: drag.transform }}>
      <PanelHeader title="Graph (x, y)" onClose={onClose} handle={drag.handle} />
      <svg viewBox={`0 0 ${M + S * N + 16} ${M + S * N + 16}`} style={{ width: '100%', touchAction: 'manipulation' }} role="img" aria-label="Coordinate grid, tap a corner to plot a point">
        {Array.from({ length: N + 1 }).map((_, i) => (
          <g key={i}>
            <line x1={M + i * S} y1={8} x2={M + i * S} y2={8 + S * N} stroke={i === 0 ? '#3A342A' : '#E6D9BF'} strokeWidth={i === 0 ? 2.5 : 1} />
            <line x1={M} y1={8 + i * S} x2={M + S * N} y2={8 + i * S} stroke={i === N ? '#3A342A' : '#E6D9BF'} strokeWidth={i === N ? 2.5 : 1} />
            <text x={M + i * S} y={8 + S * N + 18} textAnchor="middle" fontSize={12} fontWeight={700} fill="#3A342A">{i}</text>
            <text x={M - 10} y={8 + S * N - i * S + 4} textAnchor="end" fontSize={12} fontWeight={700} fill="#3A342A">{i}</text>
          </g>
        ))}
        {Array.from({ length: (N + 1) * (N + 1) }).map((_, k) => {
          const gx = k % (N + 1), gy = Math.floor(k / (N + 1));
          return <circle key={k} cx={M + gx * S} cy={8 + S * N - gy * S} r={11} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => toggle(gx, gy)} />;
        })}
        {pts.map(([a, b]) => (
          <g key={`${a},${b}`} pointerEvents="none">
            <circle cx={M + a * S} cy={8 + S * N - b * S} r={7} fill="#FF8A4C" />
            <text x={M + a * S + 9} y={8 + S * N - b * S - 9} fontSize={12} fontWeight={800} fill="#B04A12">({a}, {b})</text>
          </g>
        ))}
      </svg>
      <button type="button" style={{ ...smallBtn, alignSelf: 'flex-end' }} onClick={() => setPts([])}>Clear</button>
    </div>
  );
}
