// Holiday Heist scenes: the story backgrounds, and the pictures the puzzles are counted from (the sock closet, a flag
// up close, the ruin cats, the dance contest score card, the closet search). Drawn here in flat pixel colors with the
// quest sprites, so nothing needs a new image file.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { COUNTRIES, DECO, FLAG, SPR } from '../../lib/heist/data';
import type { BgId } from '../../lib/heist/types';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';

const SNOWY: BgId[] = ['snow', 'farm', 'ice', 'wind', 'stable', 'agency', 'london', 'paris', 'city', 'shoe'];
export function Scene({ bg, props = [], children }: { bg: BgId; props?: string[]; children?: ReactNode }) {
  return (
    <div className={`hh-scene hh-bg-${bg}`}>
      <div className="hh-scene-sky" aria-hidden="true" />
      <div className="hh-scene-ground" aria-hidden="true" />
      {props.map((p, i) => <img key={p} src={SPR(p)} alt="" aria-hidden="true" className={`hh-prop hh-prop-${i}`} draggable={false} />)}
      {SNOWY.includes(bg) && <div className="hh-snow" aria-hidden="true" />}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- tappable things to count
// Build Queue 917: on a counting lock, tapping a thing counts it (a gold ring and a tick) and the lock's dial for that
// kind goes up by one; tap it again to un-count it. Outside a counting lock, a tap only says what the thing is.
export const CountCtx = createContext<{ on: Record<string, string>; tap: (id: string, kind: string) => void } | null>(null);
function Thing({ x, y, w, h, name, kind, cid, children }: { x: number; y: number; w: number; h: number; name: string; kind?: string; cid?: string; children: ReactNode }) {
  const [pop, setPop] = useState(0);
  const ctx = useContext(CountCtx);
  const counted = !!(ctx && cid && ctx.on[cid]);
  return (
    <g className={`hh-thing${pop ? ' pop' : ''}${counted ? ' counted' : ''}`} key={pop} role="button" aria-label={counted ? `${name}, counted` : name} aria-pressed={ctx && cid ? counted : undefined}
      onClick={() => { hs('glass-bauble-ting', 0.5); sayPlain(name); setPop((n) => n + 1); if (ctx && cid && kind) ctx.tap(cid, kind); }}>
      <rect x={x} y={y} width={w} height={h} fill="transparent" />
      {children}
      {counted && <g pointerEvents="none"><rect x={x - 2} y={y - 2} width={w + 4} height={h + 4} rx="5" fill="none" stroke="#e8b04a" strokeWidth="3" /><circle cx={x + w} cy={y} r="6" fill="#2e8b57" stroke="#fff" strokeWidth="1.5" /><path d={`M${x + w - 3} ${y} l2 2.5 l4 -4.5`} fill="none" stroke="#fff" strokeWidth="1.8" /></g>}
    </g>
  );
}
const Img = ({ href, x, y, w, h, rot }: { href: string; x: number; y: number; w: number; h?: number; rot?: number }) => (
  <image href={href} x={x} y={y} width={w} height={h ?? w} style={{ imageRendering: 'pixelated' }} transform={rot ? `rotate(${rot} ${x + w / 2} ${y + (h ?? w) / 2})` : undefined} />
);

export function CellScene() {
  const flake = DECO('trinket_15_snowflake'), cane = DECO('trinket_05_candy_cane'), sock = DECO('trinket_08_stocking');
  return (
    <svg viewBox="0 0 320 200" className="hh-pic" role="img" aria-label="Santa's sock closet">
      <rect width="320" height="150" fill="#2e6b4a" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={i * 40} y="0" width="20" height="150" fill="#c8102e" opacity="0.35" />)}
      <rect y="150" width="320" height="50" fill="#a5743f" />
      {/* the closet door with 3 candy canes on hooks */}
      <rect x="18" y="40" width="70" height="110" fill="#8a4b1c" stroke="#2a0f0f" strokeWidth="3" />
      {[0, 1, 2].map((i) => <Thing key={i} x={24 + i * 21} y={46} w={20} h={26} name="Candy cane" kind="cane" cid={`cane${i}`}><Img href={cane} x={24 + i * 21} y={46} w={20} /></Thing>)}
      <rect x="70" y="92" width="10" height="16" fill="#e8b04a" stroke="#2a0f0f" strokeWidth="2" />
      {/* the round window with 3 snowflakes */}
      <Thing x={120} y={18} w={84} h={60} name="Window" kind="window" cid="window">
        <rect x="120" y="18" width="84" height="60" fill="#14205a" stroke="#2a0f0f" strokeWidth="3" />
        <rect x="160" y="18" width="4" height="60" fill="#f7ead0" /><rect x="120" y="46" width="84" height="4" fill="#f7ead0" />
      </Thing>
      {[[126, 24], [158, 46], [184, 26]].map(([x, y], i) => <Thing key={i} x={x} y={y} w={16} h={16} name="Snowflake" kind="flake" cid={`flake${i}`}><Img href={flake} x={x} y={y} w={16} /></Thing>)}
      {/* 2 snowflakes painted on the floor */}
      {[[118, 168], [250, 176]].map(([x, y], i) => <Thing key={i} x={x} y={y} w={20} h={20} name="Snowflake painted on the floor" kind="flake" cid={`floor${i}`}><Img href={flake} x={x} y={y} w={20} /></Thing>)}
      {/* the laundry basket with a sock on it */}
      <rect x="222" y="112" width="80" height="36" rx="6" fill="#d9a35b" stroke="#2a0f0f" strokeWidth="3" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={230 + i * 18} y="116" width="6" height="28" fill="#b07a36" />)}
      <Thing x={262} y={98} w={22} h={22} name="Sock" kind="sock" cid="sock1"><Img href={sock} x={262} y={98} w={22} /></Thing>
      {/* Yoga, asleep, with a sock on his head */}
      <Img href={SPR('yoga')} x={150} y={118} w={44} />
      <Thing x={160} y={102} w={22} h={22} name="Sock on Yoga's head" kind="sock" cid="sock2"><Img href={sock} x={160} y={102} w={22} rot={-25} /></Thing>
    </svg>
  );
}

// A coordinate grid, x across and y up, with numbered gifts (Argentina) or plotted points.
export function Grid({ size, children, onTap, label }: { size: number; children?: ReactNode; onTap?: (x: number, y: number) => void; label: string }) {
  const S = 36, P = 30, W = P + size * S + 10;
  const px = (x: number) => P + x * S, py = (y: number) => 10 + (size - y) * S;
  return (
    <svg viewBox={`0 0 ${W} ${W}`} className="hh-grid" role="img" aria-label={label}>
      <rect x={P} y={10} width={size * S} height={size * S} fill="#f7ead0" stroke="#2a0f0f" strokeWidth="3" />
      {Array.from({ length: size + 1 }, (_, i) => (
        <g key={i}>
          <line x1={px(i)} y1={py(0)} x2={px(i)} y2={py(size)} stroke="#c9b48e" strokeWidth="1.5" />
          <line x1={px(0)} y1={py(i)} x2={px(size)} y2={py(i)} stroke="#c9b48e" strokeWidth="1.5" />
          <text x={px(i)} y={py(0) + 20} textAnchor="middle" className="hh-grid-n">{i}</text>
          <text x={P - 14} y={py(i) + 5} textAnchor="middle" className="hh-grid-n">{i}</text>
        </g>
      ))}
      {onTap && Array.from({ length: (size + 1) * (size + 1) }, (_, k) => {
        const x = k % (size + 1), y = Math.floor(k / (size + 1));
        return <circle key={k} cx={px(x)} cy={py(y)} r="15" fill="transparent" className="hh-grid-hit" onClick={() => onTap(x, y)} role="button" aria-label={`Point ${x}, ${y}`} />;
      })}
      <g pointerEvents="none">{children}</g>
    </svg>
  );
}
// Where a grid point sits, so callers can place marks in grid units.
export const gridPos = (size: number) => { const S = 36, P = 30; return { px: (x: number) => P + x * S, py: (y: number) => 10 + (size - y) * S }; };

// ---------------------------------------------------------------- a flag up close, with its Atlas words
export function FlagScene({ code }: { code: string }) {
  const c = COUNTRIES[code];
  if (!c) return null;
  return (
    <div className="hh-flagscene">
      <img src={FLAG(code)} alt={`The flag of ${c.name}`} className="hh-flag-big" draggable={false} />
      <p><b>{c.name}.</b> {c.flagText} <button type="button" className="hh-listen" aria-label="Hear the flag" onClick={() => sayPlain(`${c.name}. ${c.flagText}`)}>🔊</button></p>
    </div>
  );
}

// ---------------------------------------------------------------- the cats in the ruins of Rome (counted for a lock)
const CAT_FILL: Record<string, string> = { orange: '#f08a24', black: '#1c1c1c', gray: '#8f949c', white: '#f7f2e6' };
function Cat({ x, y, color, flip, cid }: { x: number; y: number; color: string; flip?: boolean; cid: string }) {
  const f = CAT_FILL[color];
  return (
    <Thing x={x - 14} y={y - 16} w={28} h={28} name={`A ${color} cat`} kind={color} cid={cid}>
      <g transform={flip ? `translate(${2 * x} 0) scale(-1 1)` : undefined}>
        <ellipse cx={x} cy={y + 4} rx="11" ry="7" fill={f} stroke="#2a0f0f" strokeWidth="1.5" />
        <circle cx={x + 8} cy={y - 4} r="6" fill={f} stroke="#2a0f0f" strokeWidth="1.5" />
        <path d={`M${x + 3} ${y - 8} l2 -6 l3 5z M${x + 9} ${y - 9} l3 -6 l2 6z`} fill={f} stroke="#2a0f0f" strokeWidth="1.2" />
        <path d={`M${x - 11} ${y + 3} q-8 -2 -6 -12`} fill="none" stroke={color === 'white' ? '#9aa3b5' : f} strokeWidth="3" strokeLinecap="round" />
        <circle cx={x + 10} cy={y - 5} r="1.2" fill={color === 'black' ? '#e8d04a' : '#2a0f0f'} />
      </g>
    </Thing>
  );
}
export function CatsScene({ cats }: { cats: Record<string, number> }) {
  // fixed spots on the ruins so the picture never changes between visits
  const spots: [number, number][] = [[40, 60], [96, 52], [150, 64], [214, 50], [272, 62], [30, 118], [84, 126], [138, 112], [196, 124], [252, 116], [296, 128], [120, 170], [176, 172], [240, 168]];
  const list = Object.entries(cats).flatMap(([color, n]) => Array.from({ length: n }, () => color));
  // spread the colors out so no color sits in one clump
  const order = list.map((c, i) => ({ c, k: (i * 5) % list.length })).sort((a, b) => a.k - b.k).map((x) => x.c);
  return (
    <svg viewBox="0 0 320 200" className="hh-pic" role="img" aria-label="Cats sitting on the ancient ruins">
      <rect width="320" height="200" fill="#ffe3c2" />
      <rect y="150" width="320" height="50" fill="#c9a26b" />
      {[20, 80, 136, 196, 256].map((x, i) => <g key={x}><rect x={x} y={70 - (i % 2) * 14} width="44" height={86 + (i % 2) * 14} fill="#e8d2a6" stroke="#8a6d4a" strokeWidth="2" />{[0, 1, 2].map((k) => <line key={k} x1={x + 11 + k * 11} y1={74 - (i % 2) * 14} x2={x + 11 + k * 11} y2={152} stroke="#c9b48e" strokeWidth="2" />)}</g>)}
      <rect x="10" y="98" width="300" height="10" fill="#d9bf8f" stroke="#8a6d4a" strokeWidth="2" />
      {order.slice(0, spots.length).map((c, i) => <Cat key={i} cid={`cat${i}`} x={spots[i][0]} y={spots[i][1]} color={c} flip={i % 3 === 0} />)}
    </svg>
  );
}

// ---------------------------------------------------------------- a score card table
export function TableScene({ rows }: { rows: string[][] }) {
  return (
    <table className="hh-scoretable">
      <thead><tr>{rows[0].map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{rows.slice(1).map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={c === '?' ? 'snow' : ''}>{c === '?' ? 'snow' : c}</td>)}</tr>)}</tbody>
    </table>
  );
}

// ---------------------------------------------------------------- the sock closet, for the search (things to tap)
export type SearchArt = 'print' | 'crumbs' | 'puddle' | 'carrot' | 'yarn' | 'polish' | 'clock' | 'socks' | 'coat' | 'hat';
export function SearchArtOf({ art, x, y }: { art: SearchArt; x: number; y: number }) {
  switch (art) {
    case 'print': return <g><g fill="#d9f2ff" stroke="#8ec5ff" strokeWidth="1.5" opacity="0.9"><ellipse cx={x - 5} cy={y} rx="5" ry="9" /><ellipse cx={x + 5} cy={y} rx="5" ry="9" /></g><path d={`M${x + 6} ${y - 14} l3 4 l4 -1 l-2 4 l3 3 h-4 l-1 4 l-3 -3 l-3 3 l-1 -4 h-4 l3 -3 l-2 -4 l4 1z`} fill="#c8102e" /></g>;
    case 'crumbs': return <g fill="#b0703a">{[[-6, 0], [0, -3], [5, 2], [-2, 4], [8, -2]].map(([dx, dy], i) => <rect key={i} x={x + dx} y={y + dy} width="3.5" height="3" />)}</g>;
    case 'puddle': return <ellipse cx={x} cy={y} rx="16" ry="5" fill="#8ec5ff" opacity="0.8" stroke="#5a9be6" strokeWidth="1.5" />;
    case 'carrot': return <g transform={`rotate(-20 ${x} ${y})`}><path d={`M${x - 12} ${y} l22 -4 l0 8z`} fill="#f08a24" stroke="#8a4b1c" strokeWidth="1.5" /><path d={`M${x + 10} ${y - 3} l6 -5 M${x + 10} ${y} l7 0 M${x + 10} ${y + 3} l6 4`} stroke="#2e9e4f" strokeWidth="2" /></g>;
    case 'yarn': return <g><rect x={x - 2} y={y - 12} width="4" height="6" fill="#8a8a8a" /><path d={`M${x} ${y - 6} q6 8 -2 12 q-8 4 2 10`} fill="none" stroke="#c8102e" strokeWidth="2.5" /></g>;
    case 'polish': return <ellipse cx={x} cy={y} rx="10" ry="3.5" fill="#1c1c1c" />;
    case 'clock': return <g><circle cx={x} cy={y} r="12" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="2.5" /><line x1={x} y1={y} x2={x - 6} y2={y + 0.5} stroke="#c8102e" strokeWidth="2.5" /><line x1={x} y1={y} x2={x + 8} y2={y - 4.5} stroke="#2a0f0f" strokeWidth="1.8" /></g>;
    case 'socks': return <g>{[[-14, 0, '#c8102e'], [0, -6, '#2e9e4f'], [12, 2, '#f7ead0']].map(([dx, dy, c], i) => <path key={i} d={`M${x + Number(dx) - 5} ${y + Number(dy) - 10} h8 v12 q0 5 5 5 h3 v5 h-9 q-7 0 -7 -7z`} fill={String(c)} stroke="#2a0f0f" strokeWidth="1.5" />)}<image href={SPR('yoga')} x={x - 14} y={y - 26} width="28" height="28" style={{ imageRendering: 'pixelated' }} /></g>;
    case 'coat': return <g><path d={`M${x - 14} ${y - 18} h28 l6 34 h-40z`} fill="#c8102e" stroke="#2a0f0f" strokeWidth="2" /><rect x={x - 16} y={y + 12} width="32" height="5" fill="#f7f2e6" /><line x1={x} y1={y - 18} x2={x} y2={y + 12} stroke="#2a0f0f" strokeWidth="1.5" /></g>;
    case 'hat': return <g><path d={`M${x - 10} ${y + 6} q10 -26 22 -6z`} fill="#2e9e4f" stroke="#14321f" strokeWidth="1.5" /><circle cx={x + 12} cy={y - 1} r="3" fill="#f7f2e6" /></g>;
    default: return null;
  }
}
export function ClosetBackdrop() {
  return (
    <g>
      <rect width="320" height="150" fill="#2e6b4a" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={i * 40} y="0" width="20" height="150" fill="#c8102e" opacity="0.3" />)}
      <rect y="150" width="320" height="50" fill="#a5743f" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={0} y={156 + i * 9} width="320" height="1.5" fill="#8a5a2a" />)}
      <rect x="196" y="30" width="110" height="5" fill="#6e3b16" />
      {[214, 238, 262, 286].map((x) => <rect key={x} x={x} y={35} width="3" height="9" fill="#8a8a8a" />)}
      <text x="250" y="60" textAnchor="middle" fontSize="8" fill="#f7ead0" fontFamily="monospace">BOOT HOOKS (EMPTY)</text>
    </g>
  );
}
