// Holiday Heist: small shared pieces (pixel sprites, read-aloud buttons, the drag-and-drop item tray, effects).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ITEMS, MEMES } from '../../lib/heist/data';
import type { ItemId } from '../../lib/heist/types';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export function Px({ src, size, alt = '', className = '', style }: { src: string; size?: number; alt?: string; className?: string; style?: React.CSSProperties }) {
  if (!src) return null;
  return <img src={src} alt={alt} draggable={false} className={`hh-px ${className}`} style={{ ...(size ? { height: size } : {}), ...style }} />;
}

// The 🔊 button that reads a piece of text (the plan: cards, checklist items and hints are read aloud on tap).
export function Listen({ text, label = 'Listen', className = '' }: { text: string; label?: string; className?: string }) {
  return <button type="button" className={`hh-listen ${className}`} aria-label={label} onClick={(e) => { e.stopPropagation(); hs('festive-click', 0.6); sayPlain(text); }}>🔊</button>;
}

export function Modal({ title, onClose, children, wide, className = '', listen }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean; className?: string; listen?: string }) {
  // Build Queue 907: read-aloud is on by default for the whole quest, so a window with words to hear reads them as it opens.
  useEffect(() => { if (!listen) return; const t = window.setTimeout(() => sayPlain(listen), 250); return () => window.clearTimeout(t); }, [listen]);
  return (
    <div className="hh-modal-back" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`hh-modal${wide ? ' wide' : ''} ${className}`}>
        <header className="hh-modal-head">
          <h2 className="hh-knit-title">{title}</h2>
          {listen && <Listen text={listen} />}
          {onClose && <button type="button" className="hh-x" aria-label="Close" onClick={() => { hs('festive-click', 0.6); onClose(); }}>X</button>}
        </header>
        <div className="hh-modal-body">{children}</div>
      </div>
    </div>
  );
}

// The candy-cane progress bar.
export function CandyBar({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="hh-candy" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-label={label}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

// One-shot pixel effects from the Christmas Pixel Effects pack (20 frames of 64 px, 20 fps).
export type FxName = 'cane' | 'snowball' | 'fireworks';
const FX: Record<FxName, string> = { cane: '/heist/fx/cane-candy-64.png', snowball: '/heist/fx/snowball-snow-64.png', fireworks: '/heist/fx/fireworks-festive-64.png' };
export function Fx({ name, size = 128, onDone, style }: { name: FxName; size?: number; onDone?: () => void; style?: React.CSSProperties }) {
  useEffect(() => { const t = window.setTimeout(() => onDone?.(), reducedMotion() ? 300 : 1000); return () => clearTimeout(t); }, [onDone]);
  if (reducedMotion()) return null;
  return <span className="hh-fx" aria-hidden="true" style={{ width: size, height: size, backgroundImage: `url(${FX[name]})`, backgroundSize: `${size * 20}px ${size}px`, ['--hh-end' as string]: `-${size * 20}px`, ...style } as React.CSSProperties} />;
}

let memeTurn = 0;
export const pickMeme = (kind: keyof typeof MEMES) => { const l = MEMES[kind]; memeTurn += 1; return l[(memeTurn * 7 + Math.floor(Math.random() * l.length)) % l.length]; };
export function Meme({ kind, caption }: { kind: 'win' | 'wrong' | 'detour' | 'streak'; caption: string }) {
  const [src] = useState(() => pickMeme(kind));
  return <figure className={`hh-meme hh-meme-${kind}`}><img src={src} alt="" /><figcaption>{caption}</figcaption></figure>;
}

// ---------------------------------------------------------------- the item tray: drag an item, or tap it then tap the target
export function useItemPick() { return useState<ItemId | null>(null); }
export function ItemTray({ items, picked, setPicked, onDrop, hint }: {
  items: ItemId[]; picked: ItemId | null; setPicked: (i: ItemId | null) => void; onDrop: (item: ItemId, target: string) => void; hint?: string;
}) {
  const drag = useRef<{ item: ItemId; x: number; y: number; moved: boolean } | null>(null);
  const [ghost, setGhost] = useState<{ item: ItemId; x: number; y: number } | null>(null);
  const down = (item: ItemId, e: React.PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); drag.current = { item, x: e.clientX, y: e.clientY, moved: false }; };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return;
    if (!d.moved) { d.moved = true; hs('paper-crinkle', 0.5); }
    setGhost({ item: d.item, x: e.clientX, y: e.clientY });
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null; setGhost(null);
    if (!d) return;
    if (!d.moved) { hs('festive-click', 0.6); const next = picked === d.item ? null : d.item; setPicked(next); if (next) sayPlain(`${ITEMS[next].name}. Now tap where to use it.`); return; }
    const el = document.elementsFromPoint(e.clientX, e.clientY).map((x) => (x as HTMLElement).closest?.('[data-hh-drop]') as HTMLElement | null).find(Boolean);
    if (el?.dataset.hhDrop) onDrop(d.item, el.dataset.hhDrop);
  };
  return (
    <div className="hh-tray" aria-label="Your items">
      <span className="hh-tray-tip">{hint ?? 'Drag an item onto someone, or tap it and then tap them.'}</span>
      <div className="hh-tray-row">
        {items.length === 0 && <span className="hh-soft">No items yet.</span>}
        {items.map((it) => (
          <button key={it} type="button" className={`hh-tray-item${picked === it ? ' on' : ''}`} aria-pressed={picked === it} aria-label={ITEMS[it].name}
            onPointerDown={(e) => down(it, e)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setGhost(null); }}>
            <Px src={ITEMS[it].pic} size={40} />
            <small>{ITEMS[it].name}</small>
          </button>
        ))}
      </div>
      {ghost && <span className="hh-ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden="true"><Px src={ITEMS[ghost.item].pic} size={56} /></span>}
    </div>
  );
}

// Big on-screen keys for codes (plan: "no typing beyond entering codes, which use big on-screen buttons").
export function Keypad({ keys, onKey, wide }: { keys: string[]; onKey: (k: string) => void; wide?: boolean }) {
  return (
    <div className={`hh-keypad${wide ? ' wide' : ''}`}>
      {keys.map((k) => <button key={k} type="button" className="hh-key" onClick={() => { hs('festive-click', 0.5); onKey(k); }}>{k}</button>)}
    </div>
  );
}
