// Holiday Heist scenes: the story backgrounds, and the pictures the puzzles are counted from (the sock closet, the pizza
// slice, the sock drawer, the cookie plates, the penguin beach, the coordinate gifts) and the spot-the-difference
// pictures. Drawn here in flat pixel colors with the quest sprites, so nothing needs a new image file.
import { useState, type ReactNode } from 'react';
import { DECO, SPR } from '../../lib/heist/data';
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
function Thing({ x, y, w, h, name, children }: { x: number; y: number; w: number; h: number; name: string; children: ReactNode }) {
  const [pop, setPop] = useState(0);
  return (
    <g className={`hh-thing${pop ? ' pop' : ''}`} key={pop} onClick={() => { hs('glass-bauble-ting', 0.5); sayPlain(name); setPop((n) => n + 1); }} role="button" aria-label={name}>
      <rect x={x} y={y} width={w} height={h} fill="transparent" />
      {children}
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
      {[0, 1, 2].map((i) => <Thing key={i} x={24 + i * 21} y={46} w={20} h={26} name="Candy cane"><Img href={cane} x={24 + i * 21} y={46} w={20} /></Thing>)}
      <rect x="70" y="92" width="10" height="16" fill="#e8b04a" stroke="#2a0f0f" strokeWidth="2" />
      {/* the round window with 3 snowflakes */}
      <Thing x={120} y={18} w={84} h={60} name="Window">
        <rect x="120" y="18" width="84" height="60" fill="#14205a" stroke="#2a0f0f" strokeWidth="3" />
        <rect x="160" y="18" width="4" height="60" fill="#f7ead0" /><rect x="120" y="46" width="84" height="4" fill="#f7ead0" />
      </Thing>
      {[[126, 24], [158, 46], [184, 26]].map(([x, y], i) => <Thing key={i} x={x} y={y} w={16} h={16} name="Snowflake"><Img href={flake} x={x} y={y} w={16} /></Thing>)}
      {/* 2 snowflakes painted on the floor */}
      {[[118, 168], [250, 176]].map(([x, y], i) => <Thing key={i} x={x} y={y} w={20} h={20} name="Snowflake painted on the floor"><Img href={flake} x={x} y={y} w={20} /></Thing>)}
      {/* the laundry basket with a sock on it */}
      <rect x="222" y="112" width="80" height="36" rx="6" fill="#d9a35b" stroke="#2a0f0f" strokeWidth="3" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={230 + i * 18} y="116" width="6" height="28" fill="#b07a36" />)}
      <Thing x={262} y={98} w={22} h={22} name="Sock"><Img href={sock} x={262} y={98} w={22} /></Thing>
      {/* Yoga, asleep, with a sock on his head */}
      <Img href={SPR('yoga')} x={150} y={118} w={44} />
      <Thing x={160} y={102} w={22} h={22} name="Sock on Yoga's head"><Img href={sock} x={160} y={102} w={22} rot={-25} /></Thing>
    </svg>
  );
}

export function PizzaScene() {
  const olive = (x: number, y: number, k: number) => <Thing key={`o${k}`} x={x - 8} y={y - 8} w={16} h={16} name="Olive"><circle cx={x} cy={y} r="7" fill="#1c1c1c" /><circle cx={x} cy={y} r="3" fill="#5a3d2b" /></Thing>;
  const pep = (x: number, y: number, k: number) => <Thing key={`p${k}`} x={x - 10} y={y - 7} w={20} h={14} name="Pepper"><path d={`M${x - 9} ${y} q9 -12 18 0 q-9 6 -18 0z`} fill="#2e9e4f" stroke="#14321f" strokeWidth="2" /></Thing>;
  return (
    <svg viewBox="0 0 320 200" className="hh-pic" role="img" aria-label="A pizza slice">
      <rect width="320" height="200" fill="#f3d9b1" />
      <path d="M60 30 L260 30 L160 190 Z" fill="#e8b04a" stroke="#8a4b1c" strokeWidth="6" />
      <path d="M72 40 L248 40 L160 178 Z" fill="#c8102e" opacity="0.85" />
      <path d="M80 44 L240 44 L160 170 Z" fill="#f7e08a" opacity="0.9" />
      {olive(110, 60, 1)}{olive(200, 88, 2)}
      {pep(150, 58, 1)}{pep(190, 56, 2)}{pep(130, 92, 3)}{pep(165, 126, 4)}
      <Thing x={176} y={100} w={26} h={22} name="Mushroom"><path d="M178 112 q11 -16 22 0z" fill="#d9c2a4" stroke="#6e5440" strokeWidth="2" /><rect x="185" y="111" width="8" height="10" fill="#efe1cc" stroke="#6e5440" strokeWidth="2" /></Thing>
      {[[112, 78], [148, 146]].map(([x, y], i) => <Thing key={i} x={x - 9} y={y - 9} w={18} h={18} name="Basil leaf"><ellipse cx={x} cy={y} rx="9" ry="5" fill="#1e6b3a" transform={`rotate(-30 ${x} ${y})`} /></Thing>)}
    </svg>
  );
}

function SockShape({ x, y, kind, rot = 0 }: { x: number; y: number; kind: 'red' | 'green' | 'striped'; rot?: number }) {
  const fill = kind === 'red' ? '#c8102e' : kind === 'green' ? '#2e9e4f' : '#f7ead0';
  const id = `st${x}${y}`;
  return (
    <Thing x={x - 4} y={y - 4} w={34} h={42} name={kind === 'striped' ? 'Striped sock' : `${kind[0].toUpperCase()}${kind.slice(1)} sock`}>
      <g transform={`rotate(${rot} ${x + 12} ${y + 16})`}>
        {kind === 'striped' && <defs><pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="4" fill="#c8102e" /><rect y="4" width="8" height="4" fill="#f7ead0" /></pattern></defs>}
        <path d={`M${x} ${y} h14 v20 q0 8 8 8 h4 v8 h-14 q-12 0 -12 -12z`} fill={kind === 'striped' ? `url(#${id})` : fill} stroke="#2a0f0f" strokeWidth="2.5" />
        <rect x={x} y={y} width="14" height="5" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="2" />
      </g>
    </Thing>
  );
}
export const SockIcon = ({ kind }: { kind: 'red' | 'green' | 'striped' }) => (
  <svg viewBox="-4 -4 36 44" className="hh-lock-ic" aria-label={`${kind} sock`}><SockIconPath kind={kind} /></svg>
);
function SockIconPath({ kind }: { kind: 'red' | 'green' | 'striped' }) {
  const fill = kind === 'red' ? '#c8102e' : kind === 'green' ? '#2e9e4f' : '#f7ead0';
  return (
    <g>
      {kind === 'striped' && <defs><pattern id="sti" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="4" fill="#c8102e" /><rect y="4" width="8" height="4" fill="#f7ead0" /></pattern></defs>}
      <path d="M0 0 h14 v20 q0 8 8 8 h4 v8 h-14 q-12 0 -12 -12z" fill={kind === 'striped' ? 'url(#sti)' : fill} stroke="#2a0f0f" strokeWidth="2.5" />
    </g>
  );
}
export function SocksScene() {
  const socks: [number, number, 'red' | 'green' | 'striped', number][] = [
    [20, 40, 'red', -10], [70, 30, 'striped', 15], [120, 50, 'red', 5], [170, 28, 'striped', -20], [222, 44, 'green', 12], [270, 34, 'striped', -5],
    [36, 110, 'striped', 20], [90, 118, 'red', -15], [140, 104, 'green', 8], [190, 116, 'striped', -12], [240, 108, 'red', 18], [280, 120, 'striped', 0], [112, 150, 'striped', 30],
  ];
  return (
    <svg viewBox="0 0 320 200" className="hh-pic" role="img" aria-label="The sock drawer">
      <rect width="320" height="200" fill="#8a4b1c" />
      <rect x="8" y="16" width="304" height="176" fill="#a8693a" stroke="#2a0f0f" strokeWidth="4" />
      {socks.map(([x, y, k, r]) => <SockShape key={`${x}${y}`} x={x} y={y} kind={k} rot={r} />)}
    </svg>
  );
}

export function CookiesScene() {
  const plates = [60, 160, 260];
  const cookies = [[0, 0], [1, 0], [1, 1], [2, 0], [2, 1], [2, 2], [0, 1]]; // plate, slot: 7 cookies left
  const crumbs = [[0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]; // 5 crumb piles where Yoga ate
  const pos = (p: number, s: number) => ({ x: plates[p] - 22 + (s % 2) * 26, y: 86 + Math.floor(s / 2) * 26 });
  return (
    <svg viewBox="0 0 320 200" className="hh-pic" role="img" aria-label="Three plates of cookies">
      <rect width="320" height="200" fill="#7a1c1c" />
      <rect y="140" width="320" height="60" fill="#5a3d2b" />
      {plates.map((x) => <ellipse key={x} cx={x} cy="112" rx="46" ry="38" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="3" />)}
      {cookies.map(([p, s]) => { const q = pos(p, s); return <Thing key={`c${p}${s}`} x={q.x - 2} y={q.y - 2} w={24} h={24} name="Cookie"><circle cx={q.x + 10} cy={q.y + 10} r="11" fill="#c58a4a" stroke="#6e3b16" strokeWidth="2" /><circle cx={q.x + 6} cy={q.y + 8} r="2" fill="#3b2412" /><circle cx={q.x + 14} cy={q.y + 13} r="2" fill="#3b2412" /></Thing>; })}
      {crumbs.map(([p, s]) => { const q = pos(p, s); return <Thing key={`k${p}${s}`} x={q.x} y={q.y} w={20} h={20} name="Crumbs where Yoga ate a cookie">{[0, 1, 2, 3].map((i) => <rect key={i} x={q.x + 4 + i * 4} y={q.y + 10 + (i % 2) * 3} width="3" height="3" fill="#c58a4a" />)}</Thing>; })}
      <Img href={SPR('yoga')} x={268} y={150} w={44} />
    </svg>
  );
}

export function PenguinsScene({ groups }: { groups: number[] }) {
  return (
    <svg viewBox="0 0 320 200" className="hh-pic" role="img" aria-label="Penguins on the beach">
      <rect width="320" height="90" fill="#8ec5ff" />
      <rect y="70" width="320" height="30" fill="#2d7fc1" />
      <rect y="100" width="320" height="100" fill="#f3d9a0" />
      {groups.map((n, g) => (
        <g key={g}>
          <rect x={10 + g * 104} y={104} width={96} height={90} rx="10" fill="#fff" opacity="0.25" />
          {Array.from({ length: n }, (_, i) => { const x = 18 + g * 104 + (i % 3) * 28, y = 110 + Math.floor(i / 3) * 40; return <Thing key={i} x={x} y={y} w={26} h={34} name="Penguin"><Img href={SPR('penguin')} x={x} y={y} w={26} h={32} /></Thing>; })}
        </g>
      ))}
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

// ---------------------------------------------------------------- spot the difference
export interface SpotDiff { id: string; x: number; y: number; say: string }
export interface SpotScene { diffs: SpotDiff[]; draw: (after: boolean) => ReactNode; label: string }
const sky = (fill: string) => <rect width="200" height="140" fill={fill} />;
const glow = (x: number, y: number) => <g><circle cx={x} cy={y} r="16" fill="#ff3b3b" opacity="0.35" /><circle cx={x} cy={y} r="8" fill="#ff5a5a" opacity="0.8" /><circle cx={x} cy={y} r="3" fill="#fff" /></g>;
const hoof = (x: number, y: number, c = '#2a0f0f') => <g fill={c}><ellipse cx={x - 4} cy={y} rx="3.5" ry="5.5" /><ellipse cx={x + 4} cy={y} rx="3.5" ry="5.5" /></g>;
const cane = (x: number, y: number, rot: number) => <image href={DECO('trinket_05_candy_cane')} x={x} y={y} width="18" height="18" style={{ imageRendering: 'pixelated' }} transform={`rotate(${rot} ${x + 9} ${y + 9})`} />;
const clockFace = (x: number, y: number, h: number) => {
  const a = ((h % 12) / 12) * Math.PI * 2;
  return <g><circle cx={x} cy={y} r="11" fill="#f7ead0" stroke="#2a0f0f" strokeWidth="2" /><line x1={x} y1={y} x2={x} y2={y - 8} stroke="#2a0f0f" strokeWidth="1.5" /><line x1={x} y1={y} x2={x + Math.sin(a) * 6} y2={y - Math.cos(a) * 6} stroke="#c8102e" strokeWidth="2.5" /></g>;
};
export const SPOT_SCENES: Record<string, SpotScene> = {
  cams: {
    label: 'The shoe store security camera',
    diffs: [
      { id: 'boots', x: 60, y: 92, say: 'The boots in the window are gone.' },
      { id: 'glow', x: 160, y: 24, say: 'A red glow is in the sky.' },
      { id: 'frost', x: 128, y: 92, say: 'Frost is on the glass.' },
      { id: 'cane', x: 175, y: 120, say: 'A candy cane fell over.' },
      { id: 'hoof', x: 92, y: 40, say: 'A hoofprint is on the roof.' },
    ],
    draw: (b) => (
      <>
        {sky('#1c2a66')}
        {[20, 70, 120, 180].map((x) => <rect key={x} x={x} y={8 + (x % 3) * 4} width="2" height="2" fill="#fff" />)}
        {b && glow(160, 24)}
        <path d="M20 48 L100 30 L180 48 Z" fill="#7a1c1c" stroke="#2a0f0f" strokeWidth="2" />
        {b && hoof(92, 40, '#f7ead0')}
        <rect x="26" y="48" width="150" height="88" fill="#d9c2a4" stroke="#2a0f0f" strokeWidth="2" />
        <rect x="36" y="72" width="54" height="44" fill="#8ec5ff" stroke="#2a0f0f" strokeWidth="2" />
        {!b && <image href={SPR('lm_boots')} x="46" y="80" width="30" height="30" style={{ imageRendering: 'pixelated' }} />}
        <rect x="104" y="72" width="54" height="44" fill="#8ec5ff" stroke="#2a0f0f" strokeWidth="2" />
        {b && <g opacity="0.85">{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={108 + i * 10} y={76 + (i % 2) * 6} width="7" height="34" fill="#fff" opacity="0.55" />)}</g>}
        <rect x="26" y="52" width="150" height="14" fill="#c8102e" /><text x="101" y="63" textAnchor="middle" fontSize="10" fill="#fff" fontFamily="monospace">SHOES</text>
        {cane(166, 112, b ? 90 : 0)}
      </>
    ),
  },
  jungle: {
    label: 'The rainforest',
    diffs: [
      { id: 'frost', x: 40, y: 76, say: 'Frost is on a leaf.' },
      { id: 'toucan', x: 150, y: 52, say: 'The toucan is gone from its branch.' },
      { id: 'glow', x: 100, y: 22, say: 'A red glow is behind the clouds.' },
      { id: 'banana', x: 74, y: 104, say: 'A banana is missing from the bunch.' },
      { id: 'hoof', x: 150, y: 128, say: 'A hoofprint is in the mud.' },
    ],
    draw: (b) => (
      <>
        {sky('#9fd6a8')}
        {b && glow(100, 24)}
        <ellipse cx="80" cy="22" rx="30" ry="10" fill="#fff" /><ellipse cx="118" cy="20" rx="24" ry="9" fill="#fff" />
        <rect y="112" width="200" height="28" fill="#5a3d2b" />
        <rect x="18" y="40" width="10" height="80" fill="#6e3b16" />
        <ellipse cx="40" cy="76" rx="24" ry="9" fill={b ? '#d9f2ff' : '#1e6b3a'} stroke="#14321f" strokeWidth="2" />
        <ellipse cx="22" cy="46" rx="26" ry="10" fill="#2e9e4f" stroke="#14321f" strokeWidth="2" />
        <rect x="130" y="62" width="60" height="6" fill="#6e3b16" />
        {!b && <image href={SPR('toucan')} x="138" y="34" width="28" height="28" style={{ imageRendering: 'pixelated' }} />}
        <rect x="66" y="78" width="4" height="16" fill="#6e3b16" />
        {[0, 1, 2].filter((i) => !b || i !== 2).map((i) => <path key={i} d={`M${60 + i * 8} 94 q4 14 10 16 q-10 2 -14 -14z`} fill="#f2d03b" stroke="#8a6d00" strokeWidth="1.5" />)}
        {b && hoof(150, 128, '#2a0f0f')}
        <ellipse cx="150" cy="128" rx="20" ry="6" fill="#3e2a1c" opacity="0.6" />
      </>
    ),
  },
  workshop: {
    label: "Santa's workshop",
    diffs: [
      { id: 'train', x: 46, y: 40, say: 'The toy train is gone.' },
      { id: 'hoof', x: 100, y: 124, say: 'A hoofprint is on the rug.' },
      { id: 'window', x: 150, y: 44, say: 'The window is open.' },
      { id: 'stocking', x: 30, y: 92, say: 'A stocking is missing.' },
      { id: 'clock', x: 100, y: 26, say: 'The clock went from 8:00 to 9:00.' },
    ],
    draw: (b) => (
      <>
        {sky('#8a4b1c')}
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={i * 40} y="0" width="38" height="104" fill="#a8693a" />)}
        <rect y="104" width="200" height="36" fill="#6e3b16" />
        <ellipse cx="100" cy="124" rx="50" ry="12" fill="#c8102e" />
        {b && hoof(100, 124, '#2a0f0f')}
        <rect x="16" y="52" width="66" height="5" fill="#3e2a1c" />
        {!b && <g><rect x="30" y="38" width="26" height="12" fill="#2e9e4f" stroke="#2a0f0f" strokeWidth="1.5" /><rect x="50" y="32" width="10" height="18" fill="#c8102e" stroke="#2a0f0f" strokeWidth="1.5" /><circle cx="36" cy="51" r="3" fill="#2a0f0f" /><circle cx="52" cy="51" r="3" fill="#2a0f0f" /></g>}
        <image href={DECO('trinket_10_gift_red')} x="62" y="34" width="18" height="18" style={{ imageRendering: 'pixelated' }} />
        <rect x="128" y="22" width="44" height="44" fill={b ? '#1c2a66' : '#8ec5ff'} stroke="#2a0f0f" strokeWidth="2" />
        {b ? <g><rect x="110" y="22" width="18" height="44" fill="#8ec5ff" stroke="#2a0f0f" strokeWidth="2" opacity="0.8" /><rect x="133" y="30" width="2" height="2" fill="#fff" /><rect x="160" y="40" width="2" height="2" fill="#fff" /></g> : <line x1="150" y1="22" x2="150" y2="66" stroke="#2a0f0f" strokeWidth="2" />}
        {clockFace(100, 26, b ? 9 : 8)}
        <rect x="14" y="80" width="80" height="4" fill="#3e2a1c" />
        {(b ? [56, 80] : [24, 56, 80]).map((x) => <image key={x} href={DECO('trinket_08_stocking')} x={x - 8} y="82" width="18" height="22" style={{ imageRendering: 'pixelated' }} />)}
      </>
    ),
  },
};
