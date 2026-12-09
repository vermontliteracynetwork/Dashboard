import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import { speak } from '../../components/ReadAloud';
import { heistPing } from '../../lib/heist/bus';
import {
  CARD, EFFECTS, INTROS, OCCASIONS, STICKERS, VIDEO_SECONDS, drawCard, newDesign, occasionOf, stickerAt, videoType,
  type CardDesign,
} from '../../lib/ecards';
import './ecards.css';

// E-Card Maker (Build Queue 900, her words: "create and download ecards (mp4 video and photo ecards) ... to create and
// send to family and friends ... keep the ecard maker as an app permently so it isnt just chrismtas"). One screen: the
// card on the left, five steps on the right (Occasion, Words, Stickers, Motion, Save). iPad first: big buttons, tap to
// place a sticker, drag to move it. Downloads count for the Holiday Heist's card task.
type Step = 'occasion' | 'words' | 'stickers' | 'motion' | 'save';
const STEPS: { id: Step; label: string; say: string }[] = [
  { id: 'occasion', label: '1 Occasion', say: 'Pick what your card is for.' },
  { id: 'words', label: '2 Words', say: 'Write who it is for, your message, and your name.' },
  { id: 'stickers', label: '3 Stickers', say: 'Tap a sticker, then tap the card to put it there. Drag a sticker to move it.' },
  { id: 'motion', label: '4 Motion', say: 'Pick the moving effect and how the words come in.' },
  { id: 'save', label: '5 Save', say: 'Save your card as a photo or a video, then send it to your family and friends.' },
];

const images = new Map<string, HTMLImageElement>();
function getImg(src: string, onLoad: () => void): HTMLImageElement | undefined {
  if (!src) return undefined;
  let im = images.get(src);
  if (!im) { im = new Image(); im.onload = onLoad; im.src = src; images.set(src, im); }
  return im.complete && im.naturalWidth ? im : undefined;
}
const fileName = (d: CardDesign, ext: string) => `${(d.title || 'ecard').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'ecard'}.${ext}`;

export default function ECards() {
  const navigate = useNavigate();
  const sid = useStore((s) => s.currentStudentId) ?? 'guest';
  const name = useStore((s) => s.students.find((x) => x.id === s.currentStudentId)?.name ?? '');
  const draftKey = `ecard-draft-${sid}`;
  const [d, setD] = useState<CardDesign>(() => {
    try { const raw = localStorage.getItem(draftKey); if (raw) return { ...newDesign('christmas', name), ...JSON.parse(raw) }; } catch { /* new card */ }
    return newDesign('christmas', name);
  });
  const [step, setStep] = useState<Step>('occasion');
  const [armed, setArmed] = useState<string | null>(null); // sticker waiting to be placed
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState<'' | 'video'>('');
  const [count, setCount] = useState(0);
  const [made, setMade] = useState<{ blob: Blob; name: string } | null>(null);
  const [note, setNote] = useState('');
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const start = useRef(performance.now());
  const dRef = useRef(d); dRef.current = d;
  const selRef = useRef(sel); selRef.current = sel;
  const [, redraw] = useState(0);
  const img = useMemo(() => (src: string) => getImg(src, () => redraw((n) => n + 1)), []);
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => { try { localStorage.setItem(draftKey, JSON.stringify(d)); } catch { /* full */ } }, [d, draftKey]);
  useEffect(() => { document.fonts?.load("600 40px Fredoka").then(() => redraw((n) => n + 1)).catch(() => undefined); }, []);
  // The live preview: plays the card's animation, then keeps the effect moving.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const c = canvas.current, ctx = c?.getContext('2d');
      if (ctx) drawCard(ctx, dRef.current, (performance.now() - start.current) / 1000, img, { still: !!reduced, selected: selRef.current ?? undefined });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [img, reduced]);

  const set = (patch: Partial<CardDesign>) => { setD((x) => ({ ...x, ...patch })); setMade(null); };
  const replay = () => { start.current = performance.now(); };
  const pickOccasion = (id: string) => {
    const o = occasionOf(id), prev = occasionOf(d.occasion);
    // Keep anything the student wrote; swap only the words that were still the old occasion's.
    set({ occasion: id, title: d.title === prev.title ? o.title : d.title, message: d.message === prev.message ? o.message : d.message, effect: d.effect === prev.effect ? o.effect : d.effect });
    replay();
  };

  // ---------------------------------------------------------------- stickers on the card
  const drag = useRef<{ k: string; dx: number; dy: number } | null>(null);
  const toCard = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * CARD, y: ((e.clientY - r.top) / r.height) * CARD };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = toCard(e);
    if (armed) {
      if (d.stickers.length >= 12) { setNote('A card can hold 12 stickers.'); setArmed(null); return; }
      const k = `s${Date.now().toString(36)}`;
      set({ stickers: [...d.stickers, { k, id: armed, x, y, s: 180 }] });
      setSel(k); setArmed(null); return;
    }
    const hit = stickerAt(d, x, y, img);
    setSel(hit?.k ?? null);
    if (hit) { drag.current = { k: hit.k, dx: x - hit.x, dy: y - hit.y }; e.currentTarget.setPointerCapture(e.pointerId); }
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = drag.current; if (!g) return;
    const { x, y } = toCard(e);
    const cx = Math.max(0, Math.min(CARD, x - g.dx)), cy = Math.max(0, Math.min(CARD, y - g.dy));
    setD((v) => ({ ...v, stickers: v.stickers.map((s) => (s.k === g.k ? { ...s, x: cx, y: cy } : s)) }));
  };
  const up = () => { if (drag.current) setMade(null); drag.current = null; };
  const selected = d.stickers.find((s) => s.k === sel);
  const resize = (f: number) => selected && set({ stickers: d.stickers.map((s) => (s.k === sel ? { ...s, s: Math.max(70, Math.min(520, s.s * f)) } : s)) });
  const remove = () => { if (!selected) return; set({ stickers: d.stickers.filter((s) => s.k !== sel) }); setSel(null); };

  // ---------------------------------------------------------------- saving
  const saveBlob = (blob: Blob, nm: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = nm; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    setMade({ blob, name: nm });
    heistPing({ type: 'ecard' });
  };
  const photo = () => {
    setSel(null);
    const c = document.createElement('canvas'); c.width = CARD; c.height = CARD;
    const ctx = c.getContext('2d'); if (!ctx) return;
    drawCard(ctx, d, 3.2, img, { still: true });
    c.toBlob((b) => { if (b) { saveBlob(b, fileName(d, 'png')); setNote('Your photo card is saved.'); speak('Your photo card is saved.'); } }, 'image/png');
  };
  const video = () => {
    const kind = videoType();
    if (!kind) { setNote('This device cannot make videos. Save a photo card instead.'); return; }
    setSel(null); setBusy('video'); setCount(VIDEO_SECONDS);
    const c = document.createElement('canvas'); c.width = CARD; c.height = CARD;
    const ctx = c.getContext('2d'); if (!ctx) { setBusy(''); return; }
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: kind.mime, videoBitsPerSecond: 6_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const t0 = performance.now();
    let raf = 0;
    const frame = () => {
      const t = (performance.now() - t0) / 1000;
      drawCard(ctx, d, t, img);
      setCount(Math.max(0, Math.ceil(VIDEO_SECONDS - t)));
      if (t < VIDEO_SECONDS) raf = requestAnimationFrame(frame); else rec.stop();
    };
    rec.onstop = () => {
      cancelAnimationFrame(raf); stream.getTracks().forEach((tr) => tr.stop()); setBusy('');
      const blob = new Blob(chunks, { type: kind.mime.split(';')[0] });
      saveBlob(blob, fileName(d, kind.ext));
      const msg = kind.ext === 'mp4' ? 'Your video card is saved.' : 'Your video card is saved. This browser saves it as a WebM video.';
      setNote(msg); speak(msg);
    };
    rec.start(250); drawCard(ctx, d, 0, img); raf = requestAnimationFrame(frame);
  };
  const share = async () => {
    if (!made) return;
    const file = new File([made.blob], made.name, { type: made.blob.type });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: d.title, text: d.title });
      else setNote('Sharing is not on this device. Your card is in your Downloads.');
    } catch { /* closed the share sheet */ }
  };
  const startOver = () => { setD(newDesign(d.occasion, name)); setSel(null); setMade(null); setNote(''); replay(); };

  const o = occasionOf(d.occasion);
  const here = STEPS.find((s) => s.id === step)!;
  return (
    <div className="ec-root">
      <header className="ec-top">
        <button type="button" className="ec-btn ghost" onClick={() => navigate('/student/home')} aria-label="Back to the dashboard">‹ Back</button>
        <h1>E-Card Maker</h1>
        <button type="button" className="ec-btn ghost" onClick={() => speak(`${here.say} Your card says: ${d.title}. ${d.to ? `Dear ${d.to}.` : ''} ${d.message} ${d.from ? `Love, ${d.from}.` : ''}`)} aria-label="Read aloud">🔊</button>
      </header>
      <main className="ec-main">
        <section className="ec-stage">
          <canvas
            ref={canvas} width={CARD} height={CARD} className={`ec-card${armed ? ' armed' : ''}`}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
            aria-label={`Your card: ${d.title}. ${d.message}`}
          />
          <div className="ec-under">
            {armed ? <span className="ec-hint">Tap the card to put your sticker there.</span>
              : selected ? (
                <div className="ec-row">
                  <button type="button" className="ec-btn" onClick={() => resize(0.8)}>Smaller</button>
                  <button type="button" className="ec-btn" onClick={() => resize(1.25)}>Bigger</button>
                  <button type="button" className="ec-btn" onClick={remove}>Remove</button>
                  <button type="button" className="ec-btn ghost" onClick={() => setSel(null)}>Done</button>
                </div>
              ) : <button type="button" className="ec-btn ghost" onClick={replay}>Play the card again</button>}
          </div>
        </section>
        <section className="ec-panel">
          <nav className="ec-steps" aria-label="Steps">
            {STEPS.map((s) => <button key={s.id} type="button" className={`ec-step${step === s.id ? ' on' : ''}`} onClick={() => { setStep(s.id); setArmed(null); }}>{s.label}</button>)}
          </nav>
          <p className="ec-say">{here.say}</p>
          {step === 'occasion' && (
            <div className="ec-grid occ">
              {OCCASIONS.map((x) => (
                <button key={x.id} type="button" className={`ec-occ${d.occasion === x.id ? ' on' : ''}`} style={{ background: `linear-gradient(${x.bg[0]}, ${x.bg[1]})` }} onClick={() => pickOccasion(x.id)}>{x.name}</button>
              ))}
            </div>
          )}
          {step === 'words' && (
            <div className="ec-form">
              <label>Title<input value={d.title} maxLength={32} onChange={(e) => set({ title: e.target.value })} /></label>
              <label>To<input value={d.to} maxLength={24} placeholder="Grandma" onChange={(e) => set({ to: e.target.value })} /></label>
              <label>Message<textarea value={d.message} maxLength={160} rows={4} onChange={(e) => set({ message: e.target.value })} /></label>
              <label>From<input value={d.from} maxLength={24} placeholder="Your name" onChange={(e) => set({ from: e.target.value })} /></label>
              <span className="ec-count">{160 - d.message.length} letters left in your message</span>
            </div>
          )}
          {step === 'stickers' && (
            <div className="ec-stickers">
              {STICKERS.map((g) => (
                <div key={g.group}>
                  <h3>{g.group}</h3>
                  <div className="ec-grid">
                    {g.items.map((s) => (
                      <button key={s.id} type="button" className={`ec-stk${armed === s.id ? ' on' : ''}`} onClick={() => { setArmed(armed === s.id ? null : s.id); setSel(null); }} aria-label={s.name}>
                        <img src={s.src} alt="" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          {step === 'motion' && (
            <div className="ec-form">
              <h3>Moving effect</h3>
              <div className="ec-row wrap">{EFFECTS.map((x) => <button key={x.id} type="button" className={`ec-chip${d.effect === x.id ? ' on' : ''}`} onClick={() => set({ effect: x.id })}>{x.name}</button>)}</div>
              <h3>How the words come in</h3>
              <div className="ec-row wrap">{INTROS.map((x) => <button key={x.id} type="button" className={`ec-chip${d.intro === x.id ? ' on' : ''}`} onClick={() => { set({ intro: x.id }); replay(); }}>{x.name}</button>)}</div>
            </div>
          )}
          {step === 'save' && (
            <div className="ec-form">
              <button type="button" className="ec-btn big" disabled={!!busy} onClick={photo}>Save as a photo</button>
              <button type="button" className="ec-btn big" disabled={!!busy} onClick={video}>{busy === 'video' ? `Making your video... ${count}` : `Save as a video (${VIDEO_SECONDS} seconds)`}</button>
              {made && typeof navigator.share === 'function' && <button type="button" className="ec-btn big alt" onClick={share}>Send it</button>}
              <p className="ec-say small">Ask a grown-up to help you send your card in an email or a message.</p>
              <button type="button" className="ec-btn ghost" onClick={startOver}>Start a new {o.name} card</button>
            </div>
          )}
          {note && <p className="ec-note" role="status">{note}</p>}
        </section>
      </main>
    </div>
  );
}
