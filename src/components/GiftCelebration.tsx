import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store/store';
import { speak } from './ReadAloud';
import { playCheer } from '../lib/petSounds';
import { GIFT_INFO, giftName, giveWelcomeFreeze, markGiftSeen, usePendingGifts, type Gift } from '../lib/gifts';

// Build Queue 996 (her words: "a full animation thing that pops up on their dashboard like a celebration achievement if
// i "gift" them something ... have a celebration sound, confetti shooter, spin the object i gave to them and add
// sparkles. after the animation, show the object flying to the marketplace app on their dashboard and disappearing;
// acknowledging to the students that they can clicke the marketplace to view their invenotry"). Shown on the Computer
// (StudentHome) for each waiting gift, one at a time. Reduce motion keeps it calm: no confetti, no spin, a fade instead
// of the flight.
const SOUND = '/sounds/cupcake/achievement.mp3';
const COLORS = ['#ff5d8f', '#ffd23f', '#3bceac', '#5b8cff', '#c58bff', '#ff8a3d'];

function ConfettiShooter({ still }: { still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (still) return;
    const cv = ref.current; if (!cv) return;
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const W = (cv.width = window.innerWidth), H = (cv.height = window.innerHeight);
    type P = { x: number; y: number; vx: number; vy: number; r: number; spin: number; a: number; c: string; w: number; h: number };
    const parts: P[] = [];
    const shoot = (fromLeft: boolean) => {
      for (let i = 0; i < 70; i++) {
        const ang = (fromLeft ? -60 : -120) * (Math.PI / 180) + (Math.random() - 0.5) * 0.7;
        const sp = 11 + Math.random() * 9;
        parts.push({ x: fromLeft ? 0 : W, y: H, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: Math.random() * 6, spin: (Math.random() - 0.5) * 0.4, a: 1, c: COLORS[i % COLORS.length], w: 7 + Math.random() * 6, h: 4 + Math.random() * 5 });
      }
    };
    shoot(true); shoot(false);
    const again = window.setTimeout(() => { shoot(true); shoot(false); }, 700);
    let raf = 0;
    const step = () => {
      ctx.clearRect(0, 0, W, H);
      for (const p of parts) {
        p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.spin;
        if (p.y > H * 0.6 && p.vy > 0) p.a = Math.max(0, p.a - 0.012);
        ctx.save(); ctx.globalAlpha = p.a; ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      }
      if (parts.some((p) => p.a > 0 && p.y < H + 20)) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(again); };
  }, [still]);
  return <canvas ref={ref} className="gift-confetti" aria-hidden="true" />;
}

function OneGift({ gift, studentId, still, tts, onDone }: { gift: Gift; studentId: string; still: boolean; tts: Parameters<typeof speak>[1]; onDone: () => void }) {
  const [phase, setPhase] = useState<'show' | 'fly' | 'bubble'>('show');
  const item = useRef<HTMLDivElement>(null);
  const [fly, setFly] = useState<{ x: number; y: number } | null>(null);
  const info = GIFT_INFO[gift.kind];
  const title = `Your teacher gave you ${giftName(gift)}!`;
  useEffect(() => {
    try { const a = new Audio(SOUND); a.volume = 0.8; void a.play().catch(() => {}); } catch { /* no audio */ }
    if (!still) playCheer();
    speak(`${title} ${info.what}`, tts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const putAway = () => {
    if (phase !== 'show') return;
    const target = document.querySelector('[data-dk-card="market"]') as HTMLElement | null;
    const from = item.current?.getBoundingClientRect();
    if (target && from) {
      const to = target.getBoundingClientRect();
      setFly({ x: to.left + to.width / 2 - (from.left + from.width / 2), y: to.top + to.height / 2 - (from.top + from.height / 2) });
    } else setFly({ x: 0, y: -window.innerHeight / 2 });
    setPhase('fly');
    markGiftSeen(studentId, gift.id);
    window.setTimeout(() => {
      target?.classList.add('gift-glow');
      window.setTimeout(() => target?.classList.remove('gift-glow'), 4000);
      setPhase('bubble');
      speak('It is in your Inventory. Tap the Marketplace to see it.', tts);
    }, still ? 300 : 1100);
  };
  // the celebration moves on by itself after a while, so it never blocks the Computer
  useEffect(() => { const t = window.setTimeout(putAway, 9000); return () => window.clearTimeout(t); }); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase !== 'bubble') return; const t = window.setTimeout(onDone, 3600); return () => window.clearTimeout(t); }, [phase, onDone]);

  if (phase === 'bubble') {
    return (
      <div className="gift-bubble" role="status">
        <b>{info.img} In your Inventory!</b>
        <span>Tap the Marketplace to see it.</span>
        <button type="button" className="btn btn-primary" onClick={onDone}>OK</button>
      </div>
    );
  }
  return (
    <div className={`gift-overlay${phase === 'fly' ? ' leaving' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={putAway}>
      <ConfettiShooter still={still} />
      <div className="gift-card" onClick={(e) => e.stopPropagation()}>
        <p className="gift-kicker">A gift for you!</p>
        <div className={`gift-stage${still ? ' still' : ''}`}>
          {!still && <span className="gift-rays" aria-hidden="true" />}
          {!still && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => <span key={i} className={`gift-spark s${i}`} aria-hidden="true">✦</span>)}
          <div ref={item} className={`gift-item${phase === 'fly' ? ' flying' : ''}`}
            style={fly ? { transform: `translate(${fly.x}px, ${fly.y}px) scale(0.15)`, opacity: 0 } : undefined}>
            <span className="gift-emoji" aria-hidden="true">{info.img}</span>
          </div>
        </div>
        <h2>{title}</h2>
        <p>{info.what}</p>
        {gift.note && <p className="gift-note">{gift.note}</p>}
        <div className="gift-actions">
          <button type="button" className="btn btn-lg" onClick={() => speak(`${title} ${info.what}`, tts)} aria-label="Listen">🔊 Listen</button>
          <button type="button" className="btn btn-primary btn-lg" onClick={putAway}>Put it in my Inventory</button>
        </div>
      </div>
    </div>
  );
}

export default function GiftCelebration() {
  const student = useStore((s) => s.students.find((st) => st.id === s.currentStudentId));
  const role = useStore((s) => s.role);
  const hydrated = useStore((s) => s.hydrated);
  const hydrationError = useStore((s) => s.hydrationError);
  const sid = role === 'student' ? student?.id : undefined;
  const gifts = usePendingGifts(sid);
  // the gift on screen stays until its celebration ends, even after it leaves the waiting list
  const [current, setCurrent] = useState<Gift | null>(null);
  // Her one time gift: one Streak Freeze for every student (only once the saved rows are in, so it is never given twice)
  useEffect(() => { if (sid && hydrated && !hydrationError) giveWelcomeFreeze(sid); }, [sid, hydrated, hydrationError]);
  // Waits its turn: no gift while another pop up (welcome, What's New, streak, daily spin) is on screen.
  const [clear, setClear] = useState(false);
  useEffect(() => {
    if (current || !gifts[0]) return;
    const check = () => setClear(!document.querySelector('[role="dialog"], .overlay-backdrop, .streak-card-screen, .overlay-panel'));
    check();
    const t = window.setInterval(check, 1000);
    return () => window.clearInterval(t);
  }, [current, gifts]);
  useEffect(() => { if (!current && clear && gifts[0]) setCurrent(gifts[0]); }, [current, clear, gifts]);
  const gift = current;
  if (!student || !sid || !gift) return null;
  const still = !!student.worldReduceMotion || (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  return <OneGift key={gift.id} gift={gift} studentId={sid} still={still} tts={student.ttsSettings} onDone={() => setCurrent(null)} />;
}
