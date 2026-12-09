import { useEffect, useMemo, useRef, useState } from 'react';
import { settingsOf, type GameProject } from '../../lib/gameBuilder/model';
import { PopCard } from './GameBuilderThing';
import { runGame, type RunHandle } from '../../games/gameBuilder/runtime';
import { startMusic } from '../../games/gameBuilder/music';
import { speak } from '../../components/ReadAloud';
import { ButtonLayer, hasSpots, type GameKey, type Spots } from './GameBuilderControls';
import './GameBuilder.css';

// Plays a Game Builder project full screen (Build Queue 658): the student's play test, and the teacher's Play button
// in the Inbox (666). Kept apart from the editor so the teacher's page does not load the blocks library.
// ---------- Play ----------
// How to play, for each kind (Claudia's review, Build Queue 668).
const HOW: Record<string, string> = {
  platformer: 'Hold the arrow buttons to run. Tap Jump to jump. Keyboard: arrow keys and the space bar.',
  match3: 'Tap a tile, then tap the tile next to it to swap them. Line up 3 of the same color.',
  clicker: 'Tap the big button to earn points. Tap an upgrade when you have enough points.',
  maze: 'Use the arrow buttons or swipe to steer. Eat the dots and stay away from the ghosts.',
  custom: 'Play the game Azalea built with you.',
  sandbox: 'Move with the arrow buttons, the arrow keys, or tap where to go. Tap things to use them.',
};

// The game buttons each kind shows (Build Queue 896: students can move them).
const PLAT_KEYS: GameKey[] = [['left', '◀', 'Left'], ['right', '▶', 'Right'], ['jump', 'Jump', 'Jump']];
const DPAD_KEYS: GameKey[] = [['left', '◀', 'Left'], ['up', '▲', 'Up'], ['down', '▼', 'Down'], ['right', '▶', 'Right']];
const PLAT_WORDS: GameKey[] = [['left', 'Left', 'Left'], ['right', 'Right', 'Right'], ['jump', 'Jump', 'Jump']];
const DPAD_WORDS: GameKey[] = [['left', 'Left', 'Left'], ['up', 'Up', 'Up'], ['down', 'Down', 'Down'], ['right', 'Right', 'Right']];
const padKind = (p: GameProject): 'plat' | 'dpad' | null =>
  p.kind === 'platformer' ? 'plat' : (p.kind === 'maze' || (p.kind === 'sandbox' && (p.design.scene ?? []).some((t) => t.move === 'player'))) ? 'dpad' : null;
const saveSpots = (update: (f: (q: GameProject) => GameProject) => void) => (c: Spots | undefined) =>
  update((q) => { const d = { ...q.design }; if (c) d.controls = c; else delete d.controls; return { ...q, design: d }; });

export function Player({ p, onClose, update }: { p: GameProject; onClose: (r: 'win' | 'lose' | null) => void; update?: (f: (q: GameProject) => GameProject) => void }) {
  const [arranging, setArranging] = useState(false);
  const pad = padKind(p);
  const keys = pad === 'plat' ? PLAT_KEYS : DPAD_KEYS;
  const moved = !!pad && hasSpots(p.design.controls, keys);
  const cv = useRef<HTMLCanvasElement>(null);
  const h = useRef<RunHandle | null>(null);
  const [end, setEnd] = useState<{ r: 'win' | 'lose'; score: number } | null>(null);
  const [round, setRound] = useState(0);
  const [sound, setSound] = useState(true);
  useEffect(() => {
    if (p.kind === 'custom' || !cv.current) return;
    setEnd(null);
    const stopMusic = sound ? startMusic(p.design.music) : () => {};
    const handle = runGame(cv.current, p, { sound, onEnd: (r, score) => { stopMusic(); setEnd({ r, score: Math.floor(score) }); } }); h.current = handle;
    const keyMap: Record<string, string> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: p.kind === 'platformer' ? 'jump' : 'up', ArrowDown: 'down', ' ': 'jump', a: 'left', d: 'right', w: 'up', s: 'down' };
    const kd = (e: KeyboardEvent) => { const k = keyMap[e.key]; if (k) { e.preventDefault(); handle.press(k, true); } };
    const ku = (e: KeyboardEvent) => { const k = keyMap[e.key]; if (k) handle.press(k, false); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    return () => { stopMusic(); handle.stop(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, sound]);
  const tap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = cv.current; if (!c || !h.current) return; const b = c.getBoundingClientRect();
    h.current.tap((e.clientX - b.left) * (c.width / b.width), (e.clientY - b.top) * (c.height / b.height));
  };
  // Swipes steer the maze.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const hold = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); h.current?.press(k, true); },
    onPointerUp: () => h.current?.press(k, false), onPointerLeave: () => h.current?.press(k, false), onPointerCancel: () => h.current?.press(k, false),
  });
  const customDoc = useMemo(() => p.code ?? '', [p.code]);
  return (
    <div className="gb-player" role="dialog" aria-label={`Playing ${p.name}`}>
      <div className="gb-player-top">
        <b>{p.name}</b>
        {p.kind !== 'custom' && <button type="button" className="gb-btn" onClick={() => setSound((s) => !s)}>{sound ? 'Sound on' : 'Sound off'}</button>}
        {pad && update && <button type="button" className={`gb-btn ${arranging ? 'gb-primary' : ''}`} aria-pressed={arranging} onClick={() => setArranging((a) => !a)}>Move buttons</button>}
        <button type="button" className="gb-btn" onClick={() => setRound((r) => r + 1)}>Start over</button>
        <button type="button" className="gb-btn gb-primary" onClick={() => onClose(end?.r ?? null)}>Back to building</button>
      </div>
      <div className="gb-how"><button type="button" className="gb-btn gb-icon" onClick={() => speak(HOW[p.kind])} aria-label="Read how to play">Listen</button><span>{HOW[p.kind]}</span></div>
      <div className="gb-stage">
        {p.kind === 'custom'
          ? (customDoc ? <iframe key={round} title={p.name} sandbox="allow-scripts" srcDoc={customDoc} className="gb-frame" /> : <p className="gb-empty">There is no game yet. Tell Azalea your idea and ask her to build it.</p>)
          : <canvas ref={cv} width={960} height={540} onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; tap(e); }}
              onPointerUp={(e) => { const s = swipe.current; swipe.current = null; if (!s || p.kind !== 'maze') return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (Math.hypot(dx, dy) < 24) return; h.current?.press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), true); }} />}
        {pad && (moved || arranging) && (!end || arranging) && <ButtonLayer big keys={keys} saved={p.design.controls} arranging={arranging} hold={hold} onSave={update ? saveSpots(update) : () => {}} onDone={() => setArranging(false)} />}
        {end && !arranging && (
          <div className="gb-end">
            <h2>{end.r === 'win' ? 'You won!' : 'Game over'}</h2>
            <p>Score: {end.score}</p>
            <button type="button" className="gb-btn gb-primary" onClick={() => setRound((r) => r + 1)}>Play again</button>
            <button type="button" className="gb-btn" onClick={() => onClose(end.r)}>Back to building</button>
          </div>
        )}
      </div>
      {pad === 'plat' && !moved && !arranging && (
        <div className="gb-pad">
          <div><button type="button" {...hold('left')} aria-label="Left">◀</button><button type="button" {...hold('right')} aria-label="Right">▶</button></div>
          <button type="button" className="gb-jump" {...hold('jump')}>Jump</button>
        </div>
      )}
      {pad === 'dpad' && !moved && !arranging && (
        <div className="gb-pad gb-dpad">
          <button type="button" {...hold('up')} aria-label="Up">▲</button>
          <div><button type="button" {...hold('left')} aria-label="Left">◀</button><button type="button" {...hold('down')} aria-label="Down">▼</button><button type="button" {...hold('right')} aria-label="Right">▶</button></div>
        </div>
      )}
    </div>
  );
}

// The live game preview (Build Queue 688, her words 2026-11-18: "have the main screen be a game preview of what they
// currently have created so it is always most updated on what they can see and interact with"). It always shows the
// newest version of the game, but (693, Claudia's review: no autoplay, low stimulation) it waits on a still picture
// until the student taps Test it. After a change it goes back to the still picture with "Changed". A game that ends
// counts as a play test.
// Build Queue 842: "pointing" turns a tap on the live game into a spot (as parts of the screen) for the Scene tool or
// for Azalea ("Where do you want that? Tap the spot.").
export function LivePreview({ p, onPlayed, bare, pointing, onPoint, update }: { p: GameProject; onPlayed?: (r: 'win' | 'lose') => void; bare?: boolean; pointing?: string; onPoint?: (x: number, y: number) => void; update?: (f: (q: GameProject) => GameProject) => void }) {
  // Build Queue 867 (her answers 9 and 10: "pop up card when tapped", "make changes for edits in live view for sight,
  // test, and play immediately"): a sandbox game has Play and Edit. In Edit the game stands still at its start, a tap
  // on a thing opens its card, a drag moves it, and a tap on empty space opens the whole game's settings.
  const [mode, setMode] = useState<'play' | 'edit'>('play');
  const [arranging, setArranging] = useState(false);
  const [card, setCard] = useState<{ id: string; x: number; y: number } | null>(null);
  const hooksSel = useRef<{ selected?: string | null }>({});
  const camRef = useRef(0);
  const dragRef = useRef<{ id: string | null; sx: number; sy: number; moved: boolean } | null>(null);
  const editable = p.kind === 'sandbox' && !!update;
  const cv = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const h = useRef<RunHandle | null>(null);
  const [end, setEnd] = useState<'win' | 'lose' | null>(null);
  // 695 (her words: "preview should always be most up to date with exactly what the student has added"): it runs
  // and restarts with every change, so students always see what their inputs did.
  const [running, setRunning] = useState(true);
  const [round, setRound] = useState(0);
  const [sound, setSound] = useState(false);
  const [changed, setChanged] = useState(false);
  const [pp, setPp] = useState(p);
  // 717: what Azalea just changed is shown on the live game for a few seconds, so the student sees their request in it.
  const [note, setNote] = useState('');
  useEffect(() => {
    const n = p.azNote; if (!n || Date.now() - n.at > 8000) return;
    setNote(n.text); const t = window.setTimeout(() => setNote(''), 6000); return () => window.clearTimeout(t);
  }, [p.azNote?.at]); // eslint-disable-line react-hooks/exhaustive-deps
  const played = useRef(onPlayed); played.current = onPlayed;
  // 896: moving a game button does not restart the game.
  const sig = JSON.stringify([p.rules, p.settings, { ...p.design, controls: undefined }, p.code]);
  const first = useRef(true);
  useEffect(() => {
    const t = window.setTimeout(() => { setPp(p); if (first.current) { first.current = false; return; } setChanged(true); window.setTimeout(() => setChanged(false), 1500); }, 400);
    return () => window.clearTimeout(t);
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (pp.kind === 'custom' || !cv.current) return;
    setEnd(null);
    const editing = editable && mode === 'edit';
    const hooks = { sound: running && sound && !editing, edit: editing, selected: hooksSel.current.selected ?? null, camStart: camRef.current, onEnd: (r: 'win' | 'lose') => { setEnd(r); played.current?.(r); } };
    hooksSel.current = hooks;
    const handle = runGame(cv.current, pp, hooks); h.current = handle;
    if (!running) { const t = window.setTimeout(() => handle.stop(), 120); return () => { window.clearTimeout(t); handle.stop(); }; }
    return () => handle.stop();
  }, [pp, round, sound, running, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { hooksSel.current.selected = card?.id ?? null; }, [card]);
  const start = () => { setChanged(false); setEnd(null); setRunning(true); setRound((r) => r + 1); window.setTimeout(() => box.current?.focus(), 0); };
  const editing = editable && mode === 'edit';
  const pad = padKind(pp);
  const keys = pad === 'plat' ? PLAT_WORDS : DPAD_WORDS;
  const moved = !!pad && hasSpots(p.design.controls, keys);
  const showKeys = !!pad && running && !editing && !arranging;
  const ww = p.kind === 'sandbox' ? Math.max(1, settingsOf(p).worldWidth || 1) : 1;
  const at = (e: React.PointerEvent) => { const c = cv.current!; const b = c.getBoundingClientRect(); const k = Math.min(b.width / c.width, b.height / c.height); const ox = (b.width - c.width * k) / 2, oy = (b.height - c.height * k) / 2; return [(e.clientX - b.left - ox) / k, (e.clientY - b.top - oy) / k] as [number, number]; };
  const keyMap: Record<string, string> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: pp.kind === 'platformer' ? 'jump' : 'up', ArrowDown: 'down', ' ': 'jump' };
  const hold = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); box.current?.focus(); h.current?.press(k, true); },
    onPointerUp: () => h.current?.press(k, false), onPointerLeave: () => h.current?.press(k, false), onPointerCancel: () => h.current?.press(k, false),
  });
  return (
    <div className={`gbp ${bare ? 'gbp-bare' : ''}`} ref={box} tabIndex={0} aria-label="Live game"
      onKeyDown={(e) => { const k = keyMap[e.key]; if (k && running) { e.preventDefault(); h.current?.press(k, true); } }}
      onKeyUp={(e) => { const k = keyMap[e.key]; if (k) h.current?.press(k, false); }}>
      <div className="gbp-head">
        {!bare && <b>Live game</b>}
        {editable && (
          <span className="gbp-mode" role="group" aria-label="Play or edit">
            <button type="button" className={mode === 'play' ? 'on' : ''} aria-pressed={mode === 'play'} onClick={() => { setMode('play'); setCard(null); setRunning(true); }}>Play</button>
            <button type="button" className={mode === 'edit' ? 'on' : ''} aria-pressed={mode === 'edit'} onClick={() => { setMode('edit'); setArranging(false); setRunning(true); }}>Edit</button>
          </span>
        )}
        <span className="gbp-grow" />
        {running && pp.kind !== 'custom' && <button type="button" className="gbx-link" onClick={() => setSound((s) => !s)}>{sound ? 'Sound on' : 'Sound off'}</button>}
        {changed && running && <span className="gbp-updated">Updated</span>}
        {pad && update && !editing && <button type="button" className="gbx-link" aria-pressed={arranging} onClick={() => setArranging((a) => !a)}>{arranging ? 'Done moving' : 'Move buttons'}</button>}
        {running ? <button type="button" className="gbx-link" onClick={() => { setRunning(false); }}>Pause</button> : null}
        <button type="button" className="gbx-link" onClick={start}>Restart</button>
      </div>
      <div className="gbp-stage">
        {note && <div className="gbp-aznote" role="status"><b>Azalea changed:</b> {note}</div>}
        {pp.kind === 'custom'
          ? (pp.code ? (running ? <iframe key={round} title="Live game" sandbox="allow-scripts" srcDoc={pp.code} className="gbp-frame" /> : null) : <p className="gbp-empty">Your game shows up here after Azalea builds it.</p>)
          : <canvas ref={cv} width={960} height={540} className={pointing ? 'gbp-pointing' : ''}
              onPointerDown={(e) => {
                const c = cv.current; if (!c) return; const [x, y] = at(e);
                const cam = h.current?.cam?.() ?? 0; camRef.current = cam;
                if (pointing && onPoint) { onPoint(Math.max(0, Math.min(ww, (x + cam) / c.width)), Math.max(0, Math.min(1, y / c.height))); return; }
                if (editing) { dragRef.current = { id: h.current?.pick?.(x, y) ?? null, sx: x, sy: y, moved: false }; c.setPointerCapture?.(e.pointerId); return; }
                if (!running || !h.current) return; box.current?.focus(); h.current.tap(x, y);
              }}
              onPointerMove={(e) => {
                const d = dragRef.current; if (!d || !d.id) return; const [x, y] = at(e);
                if (!d.moved && Math.hypot(x - d.sx, y - d.sy) < 10) return;
                d.moved = true; h.current?.drag?.(d.id, x, y);
              }}
              onPointerUp={(e) => {
                const d = dragRef.current; dragRef.current = null; const c = cv.current; if (!d || !c || !update) return; const [x, y] = at(e);
                const cam = h.current?.cam?.() ?? 0;
                if (d.moved && d.id) {
                  const id = d.id, nx = Math.max(0, Math.min(ww, (x + cam) / c.width)), ny = Math.max(0, Math.min(1, y / c.height));
                  update((q) => ({ ...q, design: { ...q.design, scene: (q.design.scene ?? []).map((t) => (t.id === id ? { ...t, x: nx, y: ny } : t)), powers: (q.design.powers ?? []).map((w) => (w.id === id ? { ...w, x: nx, y: ny } : w)) } }));
                  return;
                }
                setCard({ id: d.id ?? '', x: x / c.width, y: y / c.height });
              }} />}
        {editing && !card && <div className="gbp-editnote">Edit: tap a thing to change it, drag to move it, tap empty space for the whole game</div>}
        {editing && ww > 1 && <><button type="button" className="gbp-pan l" aria-label="Slide the world left" onClick={() => { h.current?.pan?.(-480); camRef.current = h.current?.cam?.() ?? 0; }}>◀</button><button type="button" className="gbp-pan r" aria-label="Slide the world right" onClick={() => { h.current?.pan?.(480); window.setTimeout(() => { camRef.current = h.current?.cam?.() ?? 0; }, 50); }}>▶</button></>}
        {editing && card && update && <PopCard p={p} id={card.id} update={update} x={card.x} y={card.y} onClose={() => setCard(null)} />}
        {pointing && <div className="gbp-point-note" role="status">{pointing}</div>}
        {pad && !editing && (arranging || (moved && showKeys && !end)) && <ButtonLayer keys={keys} saved={p.design.controls} arranging={arranging} hold={hold} onSave={update ? saveSpots(update) : () => {}} onDone={() => setArranging(false)} />}
        {!running && (pp.kind !== 'custom' || pp.code) && <div className="gbp-end"><b>Paused</b><button type="button" className="gbx-btn gbx-primary gbx-big" onClick={start}>Keep playing</button></div>}
        {running && end && <div className="gbp-end"><b>{end === 'win' ? 'You won!' : 'Game over'}</b><button type="button" className="gbx-btn gbx-primary" onClick={start}>Test it again</button></div>}
      </div>
      {showKeys && !moved && pad === 'plat' && <div className="gbp-pad"><button type="button" {...hold('left')} aria-label="Left">Left</button><button type="button" {...hold('right')} aria-label="Right">Right</button><span className="gbp-grow" /><button type="button" {...hold('jump')}>Jump</button></div>}
      {showKeys && !moved && pad === 'dpad' && <div className="gbp-pad"><button type="button" {...hold('left')}>Left</button><button type="button" {...hold('up')}>Up</button><button type="button" {...hold('down')}>Down</button><button type="button" {...hold('right')}>Right</button></div>}
    </div>
  );
}
