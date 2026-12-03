// Build Queue 858c: the Clock opens as an app. Students drag the hands and see how far that time is from now,
// in the past or the future (her words: "They should be able to move and play with the hands, show elapsed time
// from current time (past and future)").
import { useRef, useState } from 'react';
import { clockText, elapsedWords } from '../../lib/desktop';
import { speak } from '../ReadAloud';
import { sfx } from '../../lib/miniSfx';
import type { TTSSettings } from '../../types';

export function ClockFace({ min, sec, className, onHand, svgRef, svgProps }: { min: number; sec?: number; className?: string; onHand?: (hand: 'h' | 'm', e: React.PointerEvent) => void; svgRef?: React.Ref<SVGSVGElement>; svgProps?: React.SVGProps<SVGSVGElement> }) {
  const m = (((min % 60) + 60) % 60) * 6, h = ((((min / 60) % 12) + 12) % 12) * 30;
  return (
    <svg ref={svgRef} viewBox="0 0 100 100" className={className} aria-hidden="true" {...svgProps}>
      <circle cx="50" cy="50" r="46" fill="#ffffff" stroke="#3b3f8f" strokeWidth="3" />
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        return <text key={i} x={50 + Math.sin(a) * 36} y={50 - Math.cos(a) * 36 + 3.6} textAnchor="middle" fontSize="10" fontWeight="800" fill="#2a2d6b">{i === 0 ? 12 : i}</text>;
      })}
      <g transform={`rotate(${h} 50 50)`} onPointerDown={onHand ? (e) => onHand('h', e) : undefined} style={onHand ? { cursor: 'grab' } : undefined}>
        <line x1="50" y1="50" x2="50" y2="27" stroke="#2a2d6b" strokeWidth="5" strokeLinecap="round" />
        {onHand && <line x1="50" y1="50" x2="50" y2="25" stroke="transparent" strokeWidth="16" />}
      </g>
      <g transform={`rotate(${m} 50 50)`} onPointerDown={onHand ? (e) => onHand('m', e) : undefined} style={onHand ? { cursor: 'grab' } : undefined}>
        <line x1="50" y1="50" x2="50" y2="15" stroke="#4b6cff" strokeWidth="3.5" strokeLinecap="round" />
        {onHand && <><line x1="50" y1="50" x2="50" y2="12" stroke="transparent" strokeWidth="14" /><circle cx="50" cy="15" r="4" fill="#4b6cff" /></>}
      </g>
      {sec !== undefined && <line x1="50" y1="54" x2="50" y2="14" stroke="#ff5a8a" strokeWidth="1.2" strokeLinecap="round" transform={`rotate(${sec * 6} 50 50)`} />}
      <circle cx="50" cy="50" r="3.2" fill="#2a2d6b" />
    </svg>
  );
}

export default function ClockApp({ tts, onClose }: { tts?: TTSSettings; onClose: () => void }) {
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const [setMin, setSetMin] = useState(nowMin);
  const box = useRef<SVGSVGElement | null>(null);
  const drag = useRef<{ hand: 'h' | 'm'; last: number } | null>(null);
  const lastTick = useRef(0);

  const angleAt = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    const a = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
    return (a + 360) % 360;
  };
  const onHand = (hand: 'h' | 'm', e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    box.current?.setPointerCapture?.(e.pointerId);
    drag.current = { hand, last: angleAt(e) };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const a = angleAt(e);
    let delta = a - d.last; if (delta > 180) delta -= 360; if (delta < -180) delta += 360;
    d.last = a;
    // Minute hand: one turn is 60 minutes; hour hand: one turn is 12 hours. The other hand follows, like a real clock.
    const add = d.hand === 'm' ? delta / 6 : delta * 2;
    setSetMin((v) => {
      const n = v + add;
      if (Math.floor(n / 5) !== Math.floor(lastTick.current / 5)) { lastTick.current = n; sfx.tick(); }
      return n;
    });
  };
  const end = () => { drag.current = null; setSetMin((v) => Math.round(v)); };

  const words = elapsedWords(setMin, nowMin);
  const say = () => speak(`The clock says ${clockText(setMin)}. ${words}`, tts);
  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="dk-app" role="dialog" aria-label="Clock" onClick={(e) => e.stopPropagation()}>
        <div className="dk-app-head">
          <h2>Clock</h2>
          <button type="button" className="dk-round" onClick={say} aria-label="Listen">🔊</button>
          <button type="button" className="dk-done" onClick={onClose}>Done</button>
        </div>
        <div className="dk-clock-body">
          <ClockFace min={setMin} onHand={onHand} className="dk-clock-big" svgRef={box} svgProps={{ onPointerMove: onMove, onPointerUp: end, onPointerCancel: end }} />
          <div className="dk-clock-side">
            <span className="dk-clock-time">{clockText(setMin)}</span>
            <span className={`dk-clock-words ${setMin > nowMin ? 'future' : setMin < nowMin ? 'past' : ''}`}>{words}</span>
            <span className="dk-clock-now">The time now is {clockText(nowMin)}.</span>
            <div className="dk-clock-btns">
              <button type="button" className="dk-chip" onClick={() => setSetMin((v) => Math.round(v) - 60)}>1 hour in the past</button>
              <button type="button" className="dk-chip" onClick={() => setSetMin((v) => Math.round(v) + 60)}>1 hour in the future</button>
              <button type="button" className="dk-chip" onClick={() => setSetMin((v) => Math.round(v) - 15)}>15 minutes in the past</button>
              <button type="button" className="dk-chip" onClick={() => setSetMin((v) => Math.round(v) + 15)}>15 minutes in the future</button>
            </div>
            <button type="button" className="dk-primary" onClick={() => setSetMin(nowMin)}>Back to now</button>
            <small className="dk-hint">Drag the blue hand for minutes and the dark hand for hours.</small>
          </div>
        </div>
      </div>
    </div>
  );
}
