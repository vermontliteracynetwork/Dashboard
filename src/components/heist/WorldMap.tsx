// Holiday Heist world map (plan: "Building the map"): Double C's Pixel World Map, an ice strip for Antarctica, a North
// Pole star, the dotted route in Christmas-light colors, Yoga's pulsing dot, labels, a coordinate grid, and the flight
// (a dot gliding along a curved path with a sparkly trail, about 2 seconds).
import { useEffect, useRef, useState } from 'react';
import { CONTINENTS, COUNTRIES, FLAG, QUEST_COUNTRIES, SPR } from '../../lib/heist/data';
import { ANTARCTICA, MAP_H, MAP_W, NORTH_POLE, VIEW_H, continentAt, countryAt, dotOf, loadMask } from '../../lib/heist/map';
import type { ContinentId } from '../../lib/heist/types';
import { reducedMotion } from './ui';

export interface Flight { from: string; to: string; onLanded: () => void }
const LIGHTS = ['#c8102e', '#e8b04a', '#2e9e4f', '#3a8ee6'];
export const MAP_LABEL_CODES = [...QUEST_COUNTRIES, 'ng', 'ma'];

export default function WorldMap({ mode = 'country', route = [], here, labels = false, grid = false, marks = [], onCountry, onContinent, flight, zoom = false, children }: {
  mode?: 'country' | 'continent' | 'none'; route?: string[]; here?: string; labels?: boolean; grid?: boolean; marks?: string[];
  onCountry?: (code: string | null, at: { x: number; y: number }) => void; onContinent?: (c: ContinentId | null) => void; flight?: Flight | null; zoom?: boolean;
  children?: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const [fly, setFly] = useState<{ x: number; y: number; t: number } | null>(null);
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);
  useEffect(() => { void loadMask().then(() => setReady(true)); }, []);

  // the flight animation
  useEffect(() => {
    if (!flight || !ready) return;
    const a = dotOf(flight.from), b = dotOf(flight.to);
    const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - Math.max(40, Math.hypot(b.x - a.x, b.y - a.y) * 0.3);
    const pt = (t: number) => ({ x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * mx + t ** 2 * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * my + t ** 2 * b.y });
    const dur = reducedMotion() ? 300 : 2000, start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const p = pt(t); setFly({ ...p, t });
      setTrail((tr) => [...tr.slice(-14), p]);
      if (t < 1) raf = requestAnimationFrame(step);
      else window.setTimeout(() => { setFly(null); setTrail([]); flight.onLanded(); }, 250);
    };
    raf = requestAnimationFrame(step);
    // keep the dot in view when zoomed
    return () => cancelAnimationFrame(raf);
  }, [flight, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!zoom || !box.current || !here) return;
    const d = dotOf(here), el = box.current;
    el.scrollTo({ left: (d.x / MAP_W) * el.scrollWidth - el.clientWidth / 2, top: (d.y / VIEW_H) * el.scrollHeight - el.clientHeight / 2, behavior: 'smooth' });
  }, [zoom, here]);

  const tap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode === 'none' || fly) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * MAP_W, y = ((e.clientY - r.top) / r.height) * VIEW_H;
    if (mode === 'continent') onContinent?.(continentAt(x, y));
    else onCountry?.(countryAt(x, y), { x, y });
  };
  const pts = route.map((c) => dotOf(c));
  return (
    <div className={`hh-map-scroll${zoom ? ' zoom' : ''}`} ref={box}>
      <div className="hh-map" onClick={tap} role="application" aria-label="World map. Tap a place to hear its name.">
        <img src="/heist/map/world.png" alt="" className="hh-map-img" draggable={false} />
        <div className="hh-map-ice"><span>Antarctica</span></div>
        <svg viewBox={`0 0 ${MAP_W} ${VIEW_H}`} className="hh-map-svg" aria-hidden="true">
          {grid && Array.from({ length: 11 }, (_, i) => (
            <g key={i}>
              <line x1={(i * MAP_W) / 10} y1="0" x2={(i * MAP_W) / 10} y2={MAP_H} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" />
              <line x1="0" y1={MAP_H - (i * MAP_H) / 10} x2={MAP_W} y2={MAP_H - (i * MAP_H) / 10} stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1" />
              <text x={(i * MAP_W) / 10 + 3} y={MAP_H - 4} className="hh-map-gridn">{i}</text>
              <text x="3" y={MAP_H - (i * MAP_H) / 10 - 3} className="hh-map-gridn">{i}</text>
            </g>
          ))}
          <image href="/heist/deco/decor_11_star.png" x={NORTH_POLE.x - 14} y={NORTH_POLE.y - 12} width="28" height="28" style={{ imageRendering: 'pixelated' }} />
          <text x={NORTH_POLE.x + 18} y={NORTH_POLE.y + 6} className="hh-map-label np">North Pole</text>
          {pts.length > 1 && pts.slice(1).map((p, i) => <line key={i} x1={pts[i].x} y1={pts[i].y} x2={p.x} y2={p.y} stroke={LIGHTS[i % 4]} strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />)}
          {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4" fill={LIGHTS[i % 4]} stroke="#2a0f0f" strokeWidth="1.5" />)}
          {marks.map((c) => { const d = dotOf(c); return <circle key={c} cx={d.x} cy={d.y} r="7" fill="#2e9e4f" stroke="#fff" strokeWidth="2" />; })}
          {labels && [...MAP_LABEL_CODES, 'aq'].map((c) => { const d = c === 'aq' ? ANTARCTICA : dotOf(c); return <text key={c} x={d.x} y={d.y - 8} textAnchor="middle" className="hh-map-label">{COUNTRIES[c]?.name}</text>; })}
          {trail.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={1.5 + i * 0.25} fill="#fff6c2" opacity={(i + 1) / trail.length} />)}
          {here && !fly && (() => { const d = dotOf(here); return <g className="hh-yoga-dot"><circle cx={d.x} cy={d.y} r="11" fill="#e8b04a" opacity="0.5" /><image href={SPR('yoga')} x={d.x - 12} y={d.y - 26} width="24" height="24" style={{ imageRendering: 'pixelated' }} /></g>; })()}
          {fly && <image href={SPR('yoga')} x={fly.x - 14} y={fly.y - 14} width="28" height="28" style={{ imageRendering: 'pixelated' }} />}
        </svg>
        {children}
      </div>
    </div>
  );
}

export function FlagChip({ code }: { code: string }) {
  const c = COUNTRIES[code];
  if (!c) return null;
  return <span className="hh-flagchip"><img src={code === 'np' ? '/heist/deco/decor_11_star.png' : FLAG(code)} alt="" />{c.name}</span>;
}
export const continentName = (c: ContinentId) => CONTINENTS[c];
