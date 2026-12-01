import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/store';
import MusicPicker from './MusicPicker';
import { breakMsLeft, endBreak, useActiveBreak } from '../lib/assessmentBreak';
import './BreakTimerRing.css';

// Build Queue 789 (her words): "a small circle icon that is movable anywhere. it should be a ring starting full with
// just the number of mins remaining (until its seconds then do seconds starting at 60) inside just a digit ... when its
// complete, the little circle icon should ring like an alarm and have a movement animation like an old alarm clock bell
// (wiggle ringing) and return the student back to the test mode ... give a little beep warning at 1 min remaining".
// Mounted once for the whole app so it stays on screen in the Cinema, Music and the Arcade.

let ctx: AudioContext | null = null;
function tone(freq: number, ms: number, at = 0, vol = 0.18) {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    const t = ctx.currentTime + at / 1000;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.linearRampToValueAtTime(0, t + ms / 1000);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
  } catch { /* no audio */ }
}
const beep = () => tone(880, 180);
const alarm = () => { for (let i = 0; i < 16; i++) tone(i % 2 ? 1180 : 1320, 90, i * 120, 0.2); };

export default function BreakTimerRing() {
  const b = useActiveBreak();
  const navigate = useNavigate();
  const setPlayingTrackId = useStore((s) => s.setPlayingTrackId);
  const [now, setNow] = useState(Date.now());
  const [ringing, setRinging] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [musicOpen, setMusicOpen] = useState(false);
  const beeped = useRef(false);
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    if (!b) return;
    beeped.current = breakMsLeft(b) <= 60000;
    setRinging(false);
    setMusicOpen(b.choice === 'music');
    const t = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(t);
  }, [b]);

  const left = b ? breakMsLeft(b, now) : 0;
  useEffect(() => {
    if (!b || ringing) return;
    if (!beeped.current && left <= 60000 && left > 0) { beeped.current = true; beep(); }
    if (left <= 0) {
      setRinging(true);
      alarm();
      window.setTimeout(() => {
        setPlayingTrackId(null);
        setMusicOpen(false);
        endBreak();
        navigate('/student/assessments');
      }, 2200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, b, ringing]);

  if (!b) return null;
  const total = b.minutes * 60000;
  const frac = Math.max(0, Math.min(1, left / total));
  const digit = left >= 60000 ? Math.ceil(left / 60000) : Math.ceil(left / 1000);
  const R = 30, C = 2 * Math.PI * R;
  return (
    <>
      {musicOpen && <MusicPicker onClose={() => setMusicOpen(false)} />}
      <div
        className={`btr ${ringing ? 'ringing' : ''}`}
        style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
        role="timer"
        aria-label={left >= 60000 ? `${digit} minutes left in your break` : `${digit} seconds left in your break`}
        onPointerDown={(e) => { drag.current = { px: e.clientX, py: e.clientY, ox: pos.x, oy: pos.y }; try { (e.currentTarget as Element).setPointerCapture(e.pointerId); } catch { /* fine */ } }}
        onPointerMove={(e) => { if (drag.current) setPos({ x: drag.current.ox + e.clientX - drag.current.px, y: drag.current.oy + e.clientY - drag.current.py }); }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        <svg viewBox="0 0 76 76" width="76" height="76" aria-hidden>
          <circle cx="38" cy="38" r={R} fill="#fff" stroke="#F2E8D6" strokeWidth="8" />
          <circle cx="38" cy="38" r={R} fill="none" stroke={left <= 60000 ? '#FF8A4C' : '#3E8FD0'} strokeWidth="8" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 38 38)" />
        </svg>
        <span className="btr-digit">{ringing ? '' : digit}</span>
        {ringing && <span className="btr-bell" aria-hidden>⏰</span>}
      </div>
    </>
  );
}
