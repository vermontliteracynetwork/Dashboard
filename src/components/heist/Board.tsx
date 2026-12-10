// Holiday Heist, version 2 (Build Queue 909): the Suspect Board and the Clue Notebook. Her answers: "a Suspect Board
// for process of elimination", clues "in a list in the Notebook" that get "pinned to suspects", interviews on the
// Snow Globe Phone, and an accusation of one suspect with 3 reasons before January 4. Nobody crosses a suspect out
// for the student: they do it themselves, and can change their mind.
import { useEffect, useRef, useState } from 'react';
import { CHARS, CLUES, CLUE_COUNT, ITEMS, SUSPECTS, SUSPECT_CARD } from '../../lib/heist/data';
import { cluesFor, grinchGated, isAutoPin, phoneNew, pinsOf } from '../../lib/heist/state';
import type { ClueId, HeistProgress, SuspectId } from '../../lib/heist/types';
import { sayPlain, stopLine } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { Listen, Modal, Px } from './ui';

// ---------------------------------------------------------------- the Suspect Board (the string board)
// Build Queue 912 (her words: "actual string ... a motion to string the string from pin to pin ... drag and drop ...
// click each suspect picture to make it big and see the about them card pop up in full screen with a back button ...
// cork background, red string, red pins"). Every suspect photo and every found clue is a card on a cork board with a
// red pin. Drag a card to move it. Drag from one pin to another to tie a red string. A string from a clue to a suspect
// is the same as pinning that clue to them (the Notebook shows it too). Tap a string to cut it. Tap a photo for the
// full-screen card.
const W = 1200, H = 800;
const SUS_W = 150, SUS_H = 182, CLUE_W = 112, CLUE_H = 72;
type ItemKey = string; // 's:<suspect>' or 'c:<clue>'
const isSus = (k: ItemKey) => k.startsWith('s:');
const idOf = (k: ItemKey) => k.slice(2);
const sizeOf = (k: ItemKey) => (isSus(k) ? [SUS_W, SUS_H] : [CLUE_W, CLUE_H]);
const SUS_HOME: [number, number][] = [[165, 200], [405, 200], [645, 200], [885, 200], [165, 450], [405, 450], [645, 450], [885, 450]];
function clueHome(i: number): [number, number] {
  const cols = 10, step = 117.5;
  if (i < 20) return [12 + (i % cols) * step, i < 10 ? 12 : 100];
  if (i < 40) { const j = i - 20; return [12 + (j % cols) * step, j < 10 ? 640 : 725]; }
  const j = i - 40; return [j % 2 === 0 ? 14 : 1072, 205 + Math.floor(j / 2) * 85];
}
const strKey = (a: ItemKey, b: ItemKey) => [a, b].sort().join('|');

function sagPath(a: [number, number], b: [number, number], wobble = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const dist = Math.hypot(dx, dy);
  const sag = (18 + dist * 0.1) * (1 + wobble);
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + sag;
  return { d: `M${a[0]} ${a[1]} Q${mx} ${my} ${b[0]} ${b[1]}`, mid: [mx * 0.5 + (a[0] + b[0]) / 4, my * 0.5 + (a[1] + b[1]) / 4] as [number, number] };
}

export function SuspectBoard({ p, onPhone, onCross, onNote, onAccuse, canAccuse, closed, onPin, onBoard }: {
  p: HeistProgress; onPhone: (sid: SuspectId) => void; onCross: (sid: SuspectId) => void; onNote: (sid: SuspectId, text: string) => void;
  onAccuse: () => void; canAccuse: boolean; closed: boolean;
  onPin: (clue: ClueId, sid: SuspectId) => void; onBoard: (board: NonNullable<HeistProgress['board']>) => void;
}) {
  const [open, setOpen] = useState<SuspectId | null>(null);
  const [clueOpen, setClueOpen] = useState<ClueId | null>(null);
  const [cut, setCut] = useState<string | null>(null);
  const [live, setLive] = useState<{ pos: Record<string, [number, number]>; tip?: { from: ItemKey; at: [number, number] } } | null>(null);
  const [twang, setTwang] = useState<{ key: string; t0: number } | null>(null);
  const [, setFrame] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: 'move' | 'string'; key: ItemKey; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const phone = p.items.includes('globe');
  const left = SUSPECTS.filter((s) => !p.crossed.includes(s));

  const items: ItemKey[] = [...SUSPECTS.map((s) => `s:${s}`), ...p.clues.filter((c) => CLUES[c]).map((c) => `c:${c}`)];
  const saved = p.board?.pos ?? {};
  const posOf = (k: ItemKey): [number, number] => live?.pos[k] ?? saved[k] ?? (isSus(k) ? SUS_HOME[SUSPECTS.indexOf(idOf(k) as SuspectId)] : clueHome(p.clues.indexOf(idOf(k))));
  const pinOf = (k: ItemKey): [number, number] => { const [x, y] = posOf(k); return [x + sizeOf(k)[0] / 2, y + 9]; };
  const free = (p.board?.strings ?? []).filter(([a, b]) => items.includes(a) && items.includes(b));
  const pinStrings: [ItemKey, ItemKey][] = p.clues.filter((c) => CLUES[c]).flatMap((c) => pinsOf(p, c).map((s) => [`c:${c}`, `s:${s}`] as [ItemKey, ItemKey]));
  const strings = [...pinStrings, ...free];

  // the string bounces a little when it is tied
  useEffect(() => {
    if (!twang) return;
    let raf = 0;
    const step = () => { if (performance.now() - twang.t0 > 900) { setTwang(null); return; } setFrame((f) => f + 1); raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [twang]);
  const wobbleOf = (key: string) => {
    if (!twang || twang.key !== key) return 0;
    const t = (performance.now() - twang.t0) / 1000;
    return Math.sin(t * 22) * Math.exp(-t * 4) * 0.9;
  };

  const toBoard = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = boardRef.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };
  const pinAt = (pt: [number, number], not?: ItemKey) => {
    let best: ItemKey | null = null, bd = 34;
    for (const k of items) { if (k === not) continue; const [x, y] = pinOf(k); const d = Math.hypot(pt[0] - x, pt[1] - y); if (d < bd) { bd = d; best = k; } }
    return best;
  };
  const cardAt = (pt: [number, number]) => {
    for (const k of [...items].reverse()) { const [x, y] = posOf(k); const [w, h] = sizeOf(k); if (pt[0] >= x && pt[0] <= x + w && pt[1] >= y && pt[1] <= y + h) return k; }
    return null;
  };

  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const pt = toBoard(e);
    const pin = pinAt(pt);
    // A tap on a string (and not on a pin, where strings end) picks that string to cut.
    const onString = (e.target as Element).closest?.('.hh-sb-hit')?.getAttribute('data-key');
    if (!pin && onString) { hs('festive-click', 0.4); setCut(onString); return; }
    const card = pin ?? cardAt(pt);
    if (!card) { setCut(null); return; }
    e.preventDefault();
    boardRef.current?.setPointerCapture(e.pointerId);
    const [x, y] = posOf(card);
    drag.current = { mode: pin ? 'string' : 'move', key: card, sx: pt[0], sy: pt[1], ox: pt[0] - x, oy: pt[1] - y, moved: false };
    setCut(null);
    if (pin) { hs('festive-click', 0.5); setLive({ pos: {}, tip: { from: card, at: pt } }); }
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const pt = toBoard(e);
    if (!d.moved && Math.hypot(pt[0] - d.sx, pt[1] - d.sy) > 8) d.moved = true;
    if (!d.moved) return;
    if (d.mode === 'string') setLive({ pos: {}, tip: { from: d.key, at: pt } });
    else {
      const [w, h] = sizeOf(d.key);
      const nx = Math.max(0, Math.min(W - w, pt[0] - d.ox)), ny = Math.max(0, Math.min(H - h, pt[1] - d.oy));
      setLive({ pos: { [d.key]: [nx, ny] } });
    }
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    const pt = toBoard(e);
    if (d.mode === 'move') {
      if (d.moved && live?.pos[d.key]) { onBoard({ ...p.board, pos: { ...saved, [d.key]: live.pos[d.key] } }); hs('step-snow', 0.4); }
      else if (!d.moved) {
        hs('paper-crinkle', 0.5);
        if (isSus(d.key)) setOpen(idOf(d.key) as SuspectId); else setClueOpen(idOf(d.key));
      }
    } else if (d.moved) {
      const to = pinAt(pt, d.key);
      if (to) tie(d.key, to);
    } else if (isSus(d.key)) { hs('paper-crinkle', 0.5); setOpen(idOf(d.key) as SuspectId); }
    else setClueOpen(idOf(d.key));
    setLive(null);
  };
  const tie = (a: ItemKey, b: ItemKey) => {
    const key = strKey(a, b);
    if (strings.some(([x, y]) => strKey(x, y) === key)) return;
    const clue = isSus(a) !== isSus(b) ? (isSus(a) ? b : a) : null;
    if (clue) { const sus = clue === a ? b : a; onPin(idOf(clue), idOf(sus) as SuspectId); }
    else onBoard({ ...p.board, strings: [...free, [a, b]] });
    hs('tinsel-shimmer', 0.6);
    setTwang({ key, t0: performance.now() });
  };
  const snip = (a: ItemKey, b: ItemKey) => {
    const key = strKey(a, b);
    if (isSus(a) !== isSus(b)) { const clue = isSus(a) ? b : a; const sus = clue === a ? b : a; onPin(idOf(clue), idOf(sus) as SuspectId); }
    else onBoard({ ...p.board, strings: free.filter(([x, y]) => strKey(x, y) !== key) });
    hs('paper-crinkle', 0.6);
    setCut(null);
  };
  const tidy = () => { onBoard({ pos: {}, strings: free }); hs('step-snow', 0.5); };

  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <div className="hh-boardtab">
      <div
        ref={boardRef}
        className="hh-stringboard"
        role="application"
        aria-label="The Suspect Board. Drag a card to move it. Drag from one red pin to another to tie a string. Tap a photo to open it."
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; setLive(null); }}
      >
        {items.map((k) => {
          const [x, y] = posOf(k);
          const [w, h] = sizeOf(k);
          const style = { left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) };
          const lifted = live?.pos[k] ? ' lifted' : '';
          if (isSus(k)) {
            const s = idOf(k) as SuspectId;
            const x2 = p.crossed.includes(s);
            return (
              <div key={k} className={`hh-sb-photo${x2 ? ' crossed' : ''}${lifted}`} style={style}>
                <Px src={CHARS[s].pic} className="hh-sb-pic" />
                {x2 && <span className="hh-sus-x" aria-hidden="true">X</span>}
                <b>{CHARS[s].name}</b>
                {phone && !closed && (
                  <button type="button" className={`hh-sb-call${phoneNew(p, s) ? ' new' : ''}`} onClick={() => onPhone(s)}>{phoneNew(p, s) ? 'Call (new!)' : 'Call'}</button>
                )}
              </div>
            );
          }
          const c = CLUES[idOf(k)];
          return (
            <div key={k} className={`hh-sb-note${p.newClues.includes(c.id) ? ' new' : ''}${lifted}`} style={style}>
              <b>{c.title}</b>
            </div>
          );
        })}
        <svg className="hh-sb-strings" viewBox={`0 0 ${W} ${H}`} aria-hidden="false">
          {strings.map(([a, b]) => {
            const key = strKey(a, b);
            const { d, mid } = sagPath(pinOf(a), pinOf(b), wobbleOf(key));
            return (
              <g key={key}>
                <path d={d} className="hh-sb-shadow" />
                <path d={d} className="hh-sb-string" />
                <path d={d} className="hh-sb-hit" data-key={key} aria-label="A red string. Tap to cut it." />
                {cut === key && (isSus(a) !== isSus(b) && isAutoPin(idOf(isSus(a) ? b : a), idOf(isSus(a) ? a : b) as SuspectId)
                  ? <foreignObject x={mid[0] - 90} y={mid[1] - 26} width="180" height="52"><span className="hh-sb-cut stays">This clue is about them, so it stays.</span></foreignObject>
                  : cut === key && (
                  <foreignObject x={mid[0] - 50} y={mid[1] - 22} width="100" height="44">
                    <button type="button" className="hh-sb-cut" onClick={() => snip(a, b)}>Cut string</button>
                  </foreignObject>
                ))}
              </g>
            );
          })}
          {live?.tip && (() => { const { d } = sagPath(pinOf(live.tip.from), live.tip.at, -0.4); return <path d={d} className="hh-sb-string live" />; })()}
          {items.map((k) => { const [x, y] = pinOf(k); return <g key={k} className="hh-sb-pin" transform={`translate(${x} ${y})`}><circle r="11" className="pin" /><circle r="4" cx="-3" cy="-3" className="shine" /></g>; })}
        </svg>
      </div>
      <div className="hh-row">
        <span className="hh-pill">Still a suspect: {left.length} of {SUSPECTS.length}</span>
        <button type="button" className="hh-btn small" onClick={tidy} title="Puts every card back in its first spot. Your strings stay.">Tidy the board</button>
        {!phone && <span className="hh-soft">Find the Snow Globe Phone in the Prologue to call suspects.</span>}
        {canAccuse && <button type="button" className="hh-btn go" onClick={onAccuse}>{p.accusation ? 'Change my accusation' : 'Send my accusation'}</button>}
      </div>
      <p className="hh-azalea-tip"><Px src={CHARS.azalea.pic} size={30} /> Drag from one red pin to another to tie a string. A string from a clue to a suspect pins the clue on them. Every clue you find is pinned to the suspect it is about by itself. Tap a string you tied to cut it. Tap a photo to see the whole card.<Listen text="Drag from one red pin to another to tie a string. A string from a clue to a suspect pins the clue on them. Every clue you find is pinned to the suspect it is about by itself. Tap a string you tied to cut it. Tap a photo to see the whole card." /></p>
      {open && <SuspectCard p={p} sid={open} onClose={() => setOpen(null)} onCross={() => onCross(open)} onNote={(t) => onNote(open, t)} onPhone={phone && !closed ? () => { setOpen(null); onPhone(open); } : undefined} />}
      {clueOpen && CLUES[clueOpen] && (
        <Modal title={CLUES[clueOpen].title} onClose={() => setClueOpen(null)} listen={CLUES[clueOpen].text}>
          <p className="hh-big-say">{CLUES[clueOpen].text}</p>
          <p className="hh-soft">Found: {CLUES[clueOpen].from}</p>
        </Modal>
      )}
    </div>
  );
}

// The full-screen "about them" card, with Back to the string board.
function SuspectCard({ p, sid, onClose, onCross, onNote, onPhone }: { p: HeistProgress; sid: SuspectId; onClose: () => void; onCross: () => void; onNote: (t: string) => void; onPhone?: () => void }) {
  const c = SUSPECT_CARD[sid];
  const pinned = cluesFor(p, sid);
  const x = p.crossed.includes(sid);
  const [note, setNote] = useState(p.notes?.[sid] ?? '');
  const say = `${CHARS[sid].name}. Their story: ${c.story} Why they look suspicious: ${c.why}`;
  useEffect(() => { const t = window.setTimeout(() => sayPlain(say), 250); return () => window.clearTimeout(t); }, [say]);
  const back = () => { onNote(note); stopLine(); hs('festive-click', 0.6); onClose(); };
  return (
    <div className="hh-fullcard" role="dialog" aria-modal="true" aria-label={CHARS[sid].name}>
      <div className="hh-fullcard-bar">
        <button type="button" className="hh-btn go" onClick={back}>Back to the board</button>
        <Listen text={say} />
      </div>
      <div className="hh-fullcard-body">
        <div className={`hh-fullcard-photo${x ? ' crossed' : ''}`}>
          <span className="hh-fullcard-pin" aria-hidden="true" />
          <Px src={CHARS[sid].pic} className="hh-fullcard-pic" />
          {x && <span className="hh-sus-x" aria-hidden="true">X</span>}
          <h2>{CHARS[sid].name}</h2>
        </div>
        <div className="hh-fullcard-info">
          <p><b>Their story:</b> {c.story}</p>
          <p><b>Why they look suspicious:</b> {c.why}</p>
          <h3 className="hh-sub">Clues pinned here ({pinned.length})</h3>
          {pinned.length ? (
            <ul className="hh-pinned">{pinned.map((id) => <li key={id}><b>{CLUES[id].title}</b> {CLUES[id].text}<Listen text={`${CLUES[id].title}. ${CLUES[id].text}`} /></li>)}</ul>
          ) : <p className="hh-soft">No clues pinned yet. Tie a string from a clue to this photo.</p>}
          <label className="hh-note-field">My notes
            <textarea value={note} maxLength={300} rows={3} onChange={(e) => setNote(e.target.value)} onBlur={() => onNote(note)} placeholder="What do you think?" />
          </label>
          {grinchGated(p, sid) && <p className="hh-soft">He won't pick up the phone right now. Maybe a card would help.</p>}
          <div className="hh-row">
            <button type="button" className={`hh-btn${x ? ' go' : ''}`} onClick={() => { hs(x ? 'festive-click' : 'paper-crinkle'); onCross(); sayPlain(x ? `${CHARS[sid].name} is back on the board.` : `${CHARS[sid].name} is crossed out.`); }}>
              {x ? 'Put them back on the board' : 'Cross them out'}
            </button>
            {onPhone && <button type="button" className="hh-btn" onClick={() => { onNote(note); onPhone(); }}>Call on the Snow Globe Phone</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the Clue Notebook (and the evidence bag)
export function NotebookTab({ p, onPin, onItem }: { p: HeistProgress; onPin: (clue: ClueId, sid: SuspectId) => void; onItem: (i: (typeof p.items)[number]) => void }) {
  const [open, setOpen] = useState<ClueId | null>(null);
  return (
    <div className="hh-notebook">
      <section className="hh-panel">
        <div className="hh-gate-head"><h3>Clue Notebook</h3><span>{p.clues.length} of {CLUE_COUNT} clues</span></div>
        {p.clues.length === 0 ? <p className="hh-soft">No clues yet. Search the closet in the Prologue.</p> : (
          <ol className="hh-cluelist">
            {p.clues.map((id) => {
              const c = CLUES[id]; if (!c) return null;
              const pins = pinsOf(p, id);
              return (
                <li key={id} className={p.newClues.includes(id) ? 'new' : ''}>
                  <button type="button" className="hh-clue-open" onClick={() => { hs('paper-crinkle', 0.5); setOpen(id); }}>
                    <b>{c.title}</b><small>{c.from}</small>
                  </button>
                  <span className="hh-clue-pins">{pins.map((s) => <Px key={s} src={CHARS[s].pic} size={22} alt={CHARS[s].name} />)}</span>
                  <Listen text={`${c.title}. ${c.text}`} />
                </li>
              );
            })}
          </ol>
        )}
      </section>
      <section className="hh-panel">
        <h3>Evidence bag</h3>
        <div className="hh-inv-grid">
          {p.items.map((i) => <button key={i} type="button" className={`hh-inv-slot${p.newItems.includes(i) ? ' new' : ''}`} onClick={() => onItem(i)} aria-label={ITEMS[i].name}><Px src={ITEMS[i].pic} size={44} /><small>{ITEMS[i].name}</small></button>)}
          {p.items.length === 0 && <span className="hh-soft">Nothing yet.</span>}
        </div>
      </section>
      {open && CLUES[open] && (
        <Modal title={CLUES[open].title} onClose={() => setOpen(null)} listen={CLUES[open].text}>
          <p className="hh-big-say">{CLUES[open].text}</p>
          <p className="hh-soft">Found: {CLUES[open].from}</p>
          <h3 className="hh-sub">Pin it under a suspect</h3>
          <div className="hh-pinrow">
            {SUSPECTS.map((s) => { const on = pinsOf(p, open).includes(s); const auto = isAutoPin(open, s); return (
              <button key={s} type="button" className={`hh-pinbtn${on ? ' on' : ''}`} aria-pressed={on} disabled={auto} title={auto ? 'This clue is about them, so it is always pinned here.' : undefined} onClick={() => { hs('festive-click', 0.5); onPin(open, s); }}>
                <Px src={CHARS[s].pic} size={32} /><small>{CHARS[s].name}</small>
              </button>
            ); })}
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the accusation: one suspect, 3 clue cards, your words
export function Accuse({ p, onSend, onClose }: { p: HeistProgress; onSend: (who: SuspectId, clues: ClueId[], why: string) => void; onClose: () => void }) {
  const [who, setWho] = useState<SuspectId | null>(p.accusation?.who ?? null);
  const [picked, setPicked] = useState<ClueId[]>(p.accusation?.clues ?? []);
  const [why, setWhy] = useState(p.accusation?.why ?? '');
  const toggle = (id: ClueId) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length >= 3 ? l : [...l, id]));
  const ready = !!who && picked.length === 3;
  return (
    <Modal title="Your accusation" onClose={onClose} wide listen="Who borrowed Santa's boots? Pick one suspect, then your 3 best clue cards. You can add your own explanation too.">
      <h3 className="hh-sub">1. Who borrowed Santa's boots?</h3>
      <div className="hh-pinrow">
        {SUSPECTS.map((s) => (
          <button key={s} type="button" className={`hh-pinbtn${who === s ? ' on' : ''}`} aria-pressed={who === s} onClick={() => { hs('festive-click', 0.5); setWho(s); sayPlain(CHARS[s].name); }}>
            <Px src={CHARS[s].pic} size={40} /><small>{CHARS[s].name}</small>
          </button>
        ))}
      </div>
      <h3 className="hh-sub">2. Your 3 reasons: pick 3 clue cards ({picked.length} of 3)</h3>
      <div className="hh-nb-cards">
        {p.clues.map((id) => CLUES[id] && (
          <button key={id} type="button" className={`hh-cluecard${picked.includes(id) ? ' on' : ''}`} aria-pressed={picked.includes(id)} onClick={() => toggle(id)}>
            <b>{CLUES[id].title}</b><small>{CLUES[id].from}</small>
          </button>
        ))}
      </div>
      <label className="hh-note-field">3. Explain it in your own words (you can skip this)
        <textarea value={why} maxLength={600} rows={3} onChange={(e) => setWhy(e.target.value)} />
      </label>
      <div className="hh-row center">
        <button type="button" className="hh-btn go big" disabled={!ready} onClick={() => { hs('hand-bell'); onSend(who!, picked, why); }}>{p.accusation ? 'Send my new accusation' : 'Send it to my teacher'}</button>
      </div>
      <p className="hh-soft">You can change it until your teacher starts the Grand Reveal.</p>
    </Modal>
  );
}
