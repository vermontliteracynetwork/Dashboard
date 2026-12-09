// Holiday Heist, version 2 (Build Queue 909): the Suspect Board and the Clue Notebook. Her answers: "a Suspect Board
// for process of elimination", clues "in a list in the Notebook" that get "pinned to suspects", interviews on the
// Snow Globe Phone, and an accusation of one suspect with 3 reasons before January 4. Nobody crosses a suspect out
// for the student: they do it themselves, and can change their mind.
import { useState } from 'react';
import { CHARS, CLUES, CLUE_COUNT, ITEMS, SUSPECTS, SUSPECT_CARD } from '../../lib/heist/data';
import { cluesFor, grinchGated, phoneNew, pinsOf } from '../../lib/heist/state';
import type { ClueId, HeistProgress, SuspectId } from '../../lib/heist/types';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { Listen, Modal, Px } from './ui';

// ---------------------------------------------------------------- the Suspect Board
export function SuspectBoard({ p, onPhone, onCross, onNote, onAccuse, canAccuse, closed }: {
  p: HeistProgress; onPhone: (sid: SuspectId) => void; onCross: (sid: SuspectId) => void; onNote: (sid: SuspectId, text: string) => void;
  onAccuse: () => void; canAccuse: boolean; closed: boolean;
}) {
  const [open, setOpen] = useState<SuspectId | null>(null);
  const phone = p.items.includes('globe');
  const left = SUSPECTS.filter((s) => !p.crossed.includes(s));
  return (
    <div className="hh-boardtab">
      <section className="hh-corkboard" aria-label="The Suspect Board">
        {SUSPECTS.map((s) => {
          const pinned = cluesFor(p, s);
          const x = p.crossed.includes(s);
          return (
            <article key={s} className={`hh-sus${x ? ' crossed' : ''}`}>
              <span className="hh-pin" aria-hidden="true" />
              <button type="button" className="hh-sus-face" onClick={() => { hs('paper-crinkle', 0.5); setOpen(s); }} aria-label={`${CHARS[s].name}. Open the card.`}>
                <Px src={CHARS[s].pic} size={64} />
                {x && <span className="hh-sus-x" aria-hidden="true">X</span>}
              </button>
              <b>{CHARS[s].name}</b>
              <small>{pinned.length} clue{pinned.length === 1 ? '' : 's'} pinned</small>
              {phone && !closed && (
                <button type="button" className={`hh-btn small phone${phoneNew(p, s) ? ' new' : ''}`} onClick={() => onPhone(s)}>
                  {phoneNew(p, s) ? 'Call (new!)' : 'Call'}
                </button>
              )}
            </article>
          );
        })}
        <svg className="hh-strings" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M8 18 Q30 40 52 20 T96 22" /><path d="M10 70 Q40 52 60 74 T94 68" />
        </svg>
      </section>
      <div className="hh-row">
        <span className="hh-pill">Still a suspect: {left.length} of {SUSPECTS.length}</span>
        {!phone && <span className="hh-soft">Find the Snow Globe Phone in the Prologue to call suspects.</span>}
        {canAccuse && <button type="button" className="hh-btn go" onClick={onAccuse}>{p.accusation ? 'Change my accusation' : 'Send my accusation'}</button>}
      </div>
      <p className="hh-azalea-tip"><Px src={CHARS.azalea.pic} size={30} /> Tap a card to read it. Cross a suspect out when a clue proves they could not have done it. You can always put them back.<Listen text="Tap a card to read it. Cross a suspect out when a clue proves they could not have done it. You can always put them back." /></p>
      {open && <SuspectCard p={p} sid={open} onClose={() => setOpen(null)} onCross={() => onCross(open)} onNote={(t) => onNote(open, t)} onPhone={phone && !closed ? () => { setOpen(null); onPhone(open); } : undefined} />}
    </div>
  );
}

function SuspectCard({ p, sid, onClose, onCross, onNote, onPhone }: { p: HeistProgress; sid: SuspectId; onClose: () => void; onCross: () => void; onNote: (t: string) => void; onPhone?: () => void }) {
  const c = SUSPECT_CARD[sid];
  const pinned = cluesFor(p, sid);
  const x = p.crossed.includes(sid);
  const [note, setNote] = useState(p.notes?.[sid] ?? '');
  const say = `${CHARS[sid].name}. Their story: ${c.story} Why they look suspicious: ${c.why}`;
  return (
    <Modal title={CHARS[sid].name} onClose={() => { onNote(note); onClose(); }} listen={say}>
      <div className="hh-suscard">
        <Px src={CHARS[sid].pic} size={96} />
        <div>
          <p><b>Their story:</b> {c.story}</p>
          <p><b>Why they look suspicious:</b> {c.why}</p>
        </div>
      </div>
      <h3 className="hh-sub">Clues pinned here ({pinned.length})</h3>
      {pinned.length ? (
        <ul className="hh-pinned">{pinned.map((id) => <li key={id}><b>{CLUES[id].title}</b> {CLUES[id].text}<Listen text={`${CLUES[id].title}. ${CLUES[id].text}`} /></li>)}</ul>
      ) : <p className="hh-soft">No clues pinned yet. Pin clues from the Notebook.</p>}
      <label className="hh-note-field">My notes
        <textarea value={note} maxLength={300} rows={2} onChange={(e) => setNote(e.target.value)} onBlur={() => onNote(note)} placeholder="What do you think?" />
      </label>
      {grinchGated(p, sid) && <p className="hh-soft">He won't pick up the phone right now. Maybe a card would help.</p>}
      <div className="hh-row">
        <button type="button" className={`hh-btn${x ? ' go' : ''}`} onClick={() => { hs(x ? 'festive-click' : 'paper-crinkle'); onCross(); sayPlain(x ? `${CHARS[sid].name} is back on the board.` : `${CHARS[sid].name} is crossed out.`); }}>
          {x ? 'Put them back on the board' : 'Cross them out'}
        </button>
        {onPhone && <button type="button" className="hh-btn" onClick={onPhone}>Call on the Snow Globe Phone</button>}
      </div>
    </Modal>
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
            {SUSPECTS.map((s) => { const on = pinsOf(p, open).includes(s); return (
              <button key={s} type="button" className={`hh-pinbtn${on ? ' on' : ''}`} aria-pressed={on} onClick={() => { hs('festive-click', 0.5); onPin(open, s); }}>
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
