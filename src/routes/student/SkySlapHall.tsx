import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Glove } from '../../games/skySlap/data';

// 958 (2026-12-16): the Glove Hall. A long hall with a carpet path and the student's own gloves on stands down
// both sides. Drag (or swipe) to walk down the hall, tap a glove to put it in your 3-glove loadout, tap a slot at
// the bottom to take one out. Our own hall: white stands, a gold carpet edge, sky windows and a glowing gate.
// 970 (2026-12-16): each glove now floats and turns above its own pedestal, with a sign over it (name, Power, Speed
// and its power), white arches over the hall, and two moving walkways down the middle: ride the left one forward
// through the hall or the right one back (the arrows still step one row at a time).

const GAP = 240; // distance between stands along the hall
const AHEAD = 200; // 966: the row you are on stands this far in front of you, so it is always in full view
const SIDE = 250; // how far a stand is from the middle of the path

export default function GloveHall(props: {
  gloves: Glove[]; picked: string[]; thumb: (g: Glove, cls?: string) => ReactNode; shirt?: string;
  onToggle: (id: string) => void; onGo: () => void; onClose: () => void;
  goIcon: ReactNode; goLabel: string; icons: { back: ReactNode; listen: ReactNode; up: ReactNode; down: ReactNode };
  onListen: () => void; full: number;
}) {
  const { gloves, picked, thumb } = props;
  const rows = Math.ceil(gloves.length / 2);
  const maxZ = Math.max(0, (rows - 1) * GAP); // 966: you can walk right up to the last row
  const [z, setZ] = useState(0);
  const clamp = (v: number) => Math.max(0, Math.min(maxZ, v));
  const drag = useRef<{ id: number; y: number; z: number; moved: boolean } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [shake, setShake] = useState(0);
  // 970: the moving walkways. 1 rides forward, -1 rides back, 0 is standing still
  const [belt, setBelt] = useState<0 | 1 | -1>(0);
  useEffect(() => {
    if (!belt) return;
    let raf = 0, last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      let stop = false;
      setZ((v) => { const n = clamp(v + belt * 450 * dt); if (n === v) stop = true; return n; });
      if (stop) { setBelt(0); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [belt, maxZ]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (props.full) setShake(props.full); }, [props.full]);

  const shown = useMemo(() => gloves.map((g, i) => ({ g, row: Math.floor(i / 2), side: i % 2 ? 1 : -1 })), [gloves]);
  const tap = (el: Element | null) => { const id = el?.closest('[data-gid]')?.getAttribute('data-gid'); if (id) props.onToggle(id); };

  return (
    <div className="ss-hall" role="dialog" aria-label="Glove Hall. Tap 3 of your gloves.">
      <div ref={stage} className="ss-hall-stage"
        onPointerDown={(e) => { setBelt(0); drag.current = { id: e.pointerId, y: e.clientY, z, moved: false }; stage.current?.setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; const dy = e.clientY - d.y; if (Math.abs(dy) > 8) d.moved = true; if (d.moved) setZ(clamp(d.z + dy * 2.2)); }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && !d.moved) tap(document.elementFromPoint(e.clientX, e.clientY)); }}
        onPointerCancel={() => { drag.current = null; }}
        onWheel={(e) => setZ((v) => clamp(v + e.deltaY))}>
        <div className="ss-hall-world" style={{ transform: `translateZ(${z}px)` }}>
          <div className="ss-hall-floor" style={{ height: `${rows * GAP + 1600}px`, transform: `translateZ(${700 - z}px) rotateX(-90deg)`, backgroundPosition: `0 ${-z}px, 0 0` }} />
 <div className={`ss-hall-belt fwd${belt === 1 ? ' on' : ''}`} style={{ height: `${rows * GAP + 1600}px`, transform: `translateZ(${700 - z}px) rotateX(-90deg)` }} />
          <div className={`ss-hall-belt back${belt === -1 ? ' on' : ''}`} style={{ height: `${rows * GAP + 1600}px`, transform: `translateZ(${700 - z}px) rotateX(-90deg)` }} />
          {Array.from({ length: Math.ceil(rows / 2) + 1 }, (_, k) => { const az = k * GAP * 2 + GAP / 2 + AHEAD; const d = az - AHEAD - z; if (d < -AHEAD + 20 || d > 2800) return null; return <div key={`a${k}`} className="ss-hall-arch" style={{ transform: `translate3d(-50%, 0, ${-az}px)` }} />; })}
          <div className="ss-hall-gate" style={{ transform: `translate3d(-50%, 0, ${-(rows * GAP + 300)}px)` }} />
          {shown.map(({ g, row, side }) => {
            const d = row * GAP - z; if (d < -AHEAD + 20 || d > 2800) return null;
            const on = picked.includes(g.id);
            return (
              <button key={g.id} type="button" data-gid={g.id} tabIndex={0} aria-pressed={on}
                aria-label={`${g.name}. ${on ? 'In your 3. Tap to take it out.' : 'Tap to put it in your 3.'}`}
                className={`ss-stand${on ? ' on' : ''}`}
                style={{ transform: `translate3d(calc(-50% + ${side * SIDE}px), 0, ${-row * GAP - AHEAD}px) rotateY(${side * -24}deg)` }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); props.onToggle(g.id); } }}>
                <span className="ss-stand-sign"><b>{g.name}</b><span><i>Power</i> {g.power}</span><span><i>Speed</i> {Math.round(g.speed * 10)}</span><small>{g.about}</small></span>
                <span className="ss-stand-glove" style={{ animationDelay: `${-((row * 2 + (side > 0 ? 1 : 0)) % 7) * 0.5}s` }}>{thumb(g)}</span>
                <span className="ss-stand-base" />
              </button>
            );
          })}
        </div>
        <div className={`ss-hall-kid${belt === 1 ? ' fwd' : belt === -1 ? ' back' : ''}`} aria-hidden><i style={{ background: props.shirt ?? '#2f6fe0' }} /><b /></div>
      </div>
      <header className="ss-hall-top">
        <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Back" onClick={props.onClose}>{props.icons.back}</button>
        <h2>Glove Hall</h2>
        <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Listen" onClick={props.onListen}>{props.icons.listen}</button>
      </header>
      <div className="ss-hall-walk">
        <span className="ss-hall-count" aria-live="polite">{(() => { const a = Math.round(z / GAP) * 2 + 1, b = Math.min(gloves.length, a + 1); return a === b ? `${a} of ${gloves.length}` : `${a}-${b} of ${gloves.length}`; })()}</span>
        <button type="button" className={`btn ss-btn ss-icon-btn ss-ride fwd${belt === 1 ? ' on' : ''}`} aria-pressed={belt === 1} aria-label={belt === 1 ? 'Riding the walkway forward. Tap to step off.' : 'Ride the walkway forward'} disabled={z >= maxZ} onClick={() => setBelt((b) => (b === 1 ? 0 : 1))}>{props.icons.up}{props.icons.up}</button>
        <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Walk forward one row" disabled={z >= maxZ} onClick={() => { setBelt(0); setZ((v) => clamp(Math.round(v / GAP) * GAP + GAP)); }}>{props.icons.up}</button>
        <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Walk back one row" disabled={z <= 0} onClick={() => { setBelt(0); setZ((v) => clamp(Math.round(v / GAP) * GAP - GAP)); }}>{props.icons.down}</button>
        <button type="button" className={`btn ss-btn ss-icon-btn ss-ride back${belt === -1 ? ' on' : ''}`} aria-pressed={belt === -1} aria-label={belt === -1 ? 'Riding the walkway back. Tap to step off.' : 'Ride the walkway back'} disabled={z <= 0} onClick={() => setBelt((b) => (b === -1 ? 0 : -1))}>{props.icons.down}{props.icons.down}</button>
      </div>
      <footer className="ss-hall-bar">
        <div key={shake} className={`ss-hall-slots${shake ? ' shake' : ''}`}>
          {[0, 1, 2].map((i) => {
            const g = gloves.find((x) => x.id === picked[i]);
            return g
              ? <button key={i} type="button" className="ss-slot on" aria-label={`Slot ${i + 1}: ${g.name}. Tap to take it out.`} onClick={() => props.onToggle(g.id)}>{thumb(g)}<span>{i + 1}</span></button>
              : <span key={i} className="ss-slot" aria-label={`Slot ${i + 1} is empty`}><span>{i + 1}</span></span>;
          })}
        </div>
        <button type="button" className="btn btn-primary ss-go ss-hall-go" aria-label={props.goLabel} disabled={!picked.length} onClick={props.onGo}>{props.goIcon}</button>
      </footer>
    </div>
  );
}
