import { useEffect, useRef, useState } from 'react';

// Build Queue 896 (her words 2026-12-09: "allow students to change the locations of the left/right/move/action control
// buttons on their game"). The on-screen game buttons can be dragged anywhere over the game. Where they go is saved
// with the game (design.controls, as parts of the screen), so the play test, the live game and the teacher's Play all
// use the student's spots. With nothing saved the buttons stay in their usual row under the game.

export type Spot = { x: number; y: number };
export type Spots = Record<string, Spot>;
/** [key the game listens for, label on the button, name read by a screen reader] */
export type GameKey = [string, string, string];

const clamp = (v: number) => Math.max(0.04, Math.min(0.96, v));

/** Where the buttons start when a student first moves them: the move buttons in a row at the bottom left, Jump at the bottom right. */
export function defaultSpots(keys: GameKey[]): Spots {
  const out: Spots = {}; let i = 0;
  for (const [k] of keys) {
    if (k === 'jump') out[k] = { x: 0.9, y: 0.86 };
    else { out[k] = { x: 0.07 + 0.12 * i, y: 0.86 }; i++; }
  }
  return out;
}

/** True when the student has moved the buttons for this game. */
export const hasSpots = (saved: Spots | undefined, keys: GameKey[]) => !!saved && keys.some(([k]) => saved[k]);

/**
 * The game buttons over the game, where the student put them. Goes inside the game stage (position: relative).
 * arranging: the buttons do not play; a drag moves one and a drop saves it.
 */
export function ButtonLayer({ keys, saved, arranging, hold, onSave, onDone, big }: {
  keys: GameKey[]; saved?: Spots; arranging: boolean; big?: boolean;
  hold: (k: string) => Record<string, (e: React.PointerEvent) => void>;
  onSave: (s: Spots | undefined) => void; onDone: () => void;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const base = () => ({ ...defaultSpots(keys), ...(saved ?? {}) });
  const [pos, setPosState] = useState<Spots>(base);
  const posRef = useRef(pos);
  const setPos = (f: (s: Spots) => Spots) => { const n = f(posRef.current); posRef.current = n; setPosState(n); };
  const drag = useRef<{ k: string; dx: number; dy: number } | null>(null);
  const sig = JSON.stringify(saved ?? null);
  useEffect(() => { if (!drag.current) setPos(base); }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  const at = (e: React.PointerEvent) => { const b = layer.current!.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] as const; };
  const mover = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault(); e.stopPropagation(); const [x, y] = at(e); const p = posRef.current[k];
      drag.current = { k, dx: x - p.x, dy: y - p.y }; (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current; if (!d || d.k !== k) return; const [x, y] = at(e);
      setPos((s) => ({ ...s, [k]: { x: clamp(x - d.dx), y: clamp(y - d.dy) } }));
    },
    onPointerUp: () => {
      if (!drag.current) return; drag.current = null;
      const s = posRef.current; const all: Spots = {}; for (const [key] of keys) if (s[key]) all[key] = s[key]; onSave(all);
    },
    onPointerCancel: () => { drag.current = null; setPos(base); },
  });
  return (
    <div className={`gbc-layer ${arranging ? 'arranging' : ''} ${big ? 'big' : ''}`} ref={layer}>
      {arranging && (
        <div className="gbc-note" role="status">
          <span>Drag the buttons where you want them.</span>
          <button type="button" className="gbc-text" onClick={() => { onSave(undefined); onDone(); }}>Put them back</button>
          <button type="button" className="gbc-done" onClick={onDone}>Done</button>
        </div>
      )}
      {keys.map(([k, label, name]) => { const p = pos[k]; if (!p) return null; return (
        <button key={k} type="button" className={`gbc-key ${k === 'jump' ? 'jump' : ''}`} aria-label={arranging ? `Move the ${name} button` : name}
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} {...(arranging ? mover(k) : hold(k))}>{label}</button>
      ); })}
    </div>
  );
}
