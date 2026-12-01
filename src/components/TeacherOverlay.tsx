import { useEffect, useRef, useState } from 'react';
import { strokePath, type LiveControl } from '../lib/liveControl';
import './TeacherOverlay.css';

// Build Queue 806: what the teacher's live view does on the student's screen during a Math check-in:
// her drawing on top of everything, a freeze (the screen stops taking taps and says the teacher paused it),
// and her taps on the picture of the screen played back here as real taps (a ring shows where).
export default function TeacherOverlay({ ctl }: { ctl: LiveControl | null }) {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [ring, setRing] = useState<{ x: number; y: number; id: string } | null>(null);
  const played = useRef<string | undefined>(undefined);
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  useEffect(() => {
    const t = ctl?.tap;
    if (!t || t.id === played.current) return;
    if (played.current === undefined && Date.now() - Number(t.id.split('-')[0]) > 4000) { played.current = t.id; return; }
    played.current = t.id;
    const x = t.x * window.innerWidth, y = t.y * window.innerHeight;
    const el = document.elementsFromPoint(x, y).find((e) => !(e as HTMLElement).closest('[data-teacher-overlay]')) as HTMLElement | undefined;
    const target = el?.closest('button, a, [role="button"], label, input, select, summary') as HTMLElement | null;
    (target ?? el)?.click();
    setRing({ x, y, id: t.id });
    const tm = window.setTimeout(() => setRing(null), 900);
    return () => window.clearTimeout(tm);
  }, [ctl?.tap]);
  const strokes = ctl?.strokes ?? [];
  return (
    <>
      {ctl?.frozen && (
        <div className="to-freeze" data-teacher-overlay role="status" aria-live="polite">
          <div className="to-freeze-card">Your teacher paused your screen. Look up at your teacher.</div>
        </div>
      )}
      {strokes.length > 0 && (
        <svg className="to-ink" data-teacher-overlay width={size.w} height={size.h} aria-hidden>
          {strokes.map((s, i) => <path key={i} d={strokePath(s, size.w, size.h)} stroke={s.c} strokeWidth={s.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
        </svg>
      )}
      {ring && <span key={ring.id} className="to-ring" data-teacher-overlay style={{ left: ring.x, top: ring.y }} aria-hidden />}
    </>
  );
}
