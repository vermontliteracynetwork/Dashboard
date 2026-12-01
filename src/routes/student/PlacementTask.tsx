import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store/store';
import { speak } from '../../components/ReadAloud';
import type { Student, Task } from '../../types';
import {
  answer as recordAnswer,
  isFinished,
  newSession,
  nextItem,
  placementOwner,
  MAX_ITEMS,
  DEFAULT_CHECKIN_SETTINGS,
  SUPPORT_LABELS,
  type CheckInSettings,
  type LiveScreen,
  type PlacementBank,
  type PlacementItem,
  type PlacementSession,
} from '../../lib/mathPlacement';
import { makeId } from '../../lib/id';
import { Calculator, Scratchpad } from '../../components/QuestionTools';
import { CoordinateGraph, HundredsChart, MultiplicationTable, NumberLine } from '../../components/MathSupports';
import './PlacementTask.css';

// Build Queue 780: the math placement check, an assignment task. About 30
// real questions from her Bridges and IM pages that get easier or harder as
// the student goes. No right or wrong is shown while they work (it is a
// check-in, not a quiz), every question can be read aloud, and "I don't know
// yet" is always there so nobody has to guess. Progress saves after every
// answer, so a break or a closed iPad picks up at the same question.

export interface SavedPlacement {
  current?: PlacementSession;
  sessions?: PlacementSession[];
}

const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '/'];

function NumberPad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="mp-pad" role="group" aria-label="Number pad">
      {KEYS.map((k) => (
        <button key={k} type="button" className="mp-key" onClick={() => onChange((value + k).slice(0, 14))} aria-label={k === '/' ? 'fraction bar' : k === '.' ? 'decimal point' : k}>
          {k}
        </button>
      ))}
      <button type="button" className="mp-key mp-key-wide" onClick={() => onChange((value.endsWith(' ') || !value ? value : value + ' ').slice(0, 14))} aria-label="space, for a mixed number like 2 1/4">
        space
      </button>
      <button type="button" className="mp-key mp-key-wide" onClick={() => onChange(value.slice(0, -1))} aria-label="erase one">
        erase
      </button>
    </div>
  );
}

export function PlacementRunner({ student, bank, saved, onSave, onFinish, onExit, preview = false, autoStart = false, settings = DEFAULT_CHECKIN_SETTINGS, onLive }: {
  student: Student | null;
  bank: PlacementBank;
  saved: SavedPlacement;
  onSave: (next: SavedPlacement) => void;
  onFinish: () => void;
  /** leave without finishing (progress is already saved) */
  onExit?: () => void;
  /** Build Queue 785: the teacher pressed Start test, so a fresh check-in begins at question 1 with no intro screen */
  autoStart?: boolean;
  preview?: boolean;
  /** Build Queue 786: the teacher's test settings */
  settings?: CheckInSettings;
  /** Build Queue 787: what is on screen, for the teacher's live view */
  onLive?: (l: LiveScreen) => void;
}) {
  const [session, setSession] = useState<PlacementSession | null>(autoStart ? null : saved.current ?? null);
  const [item, setItem] = useState<PlacementItem | null>(() => {
    const cur = autoStart ? null : saved.current;
    if (!cur) return null;
    return bank.items.find((i) => i.id === cur.currentId && !cur.answers.some((a) => a.id === i.id)) ?? nextItem(bank, cur);
  });
  const [value, setValue] = useState('');
  const [paused, setPaused] = useState(false);
  const [zoom, setZoom] = useState(false);
  // Build Queue 786: answers stay locked while the student reads (and, if set, until the question is read aloud)
  const [locked, setLocked] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [open, setOpen] = useState<Set<keyof CheckInSettings['supports']>>(new Set());
  const [ink, setInk] = useState('');
  const toggleTool = (k: keyof CheckInSettings['supports']) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const shownAt = useRef(Date.now());
  const heardRef = useRef<() => void>(() => {});
  const done = !!session && isFinished(bank, session);
  const tts = student?.ttsSettings;
  function readTextFor(it: PlacementItem) {
    const choices = settings.readChoices && it.kind === 'mc' && it.choices ? ` The choices are: ${it.choices.join(', ')}.` : '';
    return it.prompt.replace(/(\d+)\/(\d+)/g, '$1 over $2') + choices;
  }

  useEffect(() => {
    shownAt.current = Date.now();
    if (!item) return;
    const timeOk = { v: settings.lockSeconds <= 0 };
    const heardOk = { v: !settings.mustListen };
    const check = () => { if (timeOk.v && heardOk.v) { setLocked(false); shownAt.current = Date.now(); } };
    setLocked(!(timeOk.v && heardOk.v));
    const timers: number[] = [];
    if (!timeOk.v) timers.push(window.setTimeout(() => { timeOk.v = true; check(); }, settings.lockSeconds * 1000));
    // never stuck: if the voice cannot play, the answers unlock after 40 seconds
    if (!heardOk.v) timers.push(window.setTimeout(() => { heardOk.v = true; check(); }, 40000));
    heardRef.current = () => { heardOk.v = true; check(); };
    if (settings.readQuestion) {
      const u = speak(readTextFor(item), tts);
      if (u) u.onend = () => heardRef.current();
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  // a physical keyboard works too (laptops, iPad keyboards)
  useEffect(() => {
    if (!item || item.kind !== 'number' || paused) return;
    const onKey = (e: KeyboardEvent) => {
      if (locked) return;
      if (/^[0-9./ ]$/.test(e.key)) setValue((v) => (v + e.key).slice(0, 14));
      else if (e.key === 'Backspace') setValue((v) => v.slice(0, -1));
      else if (e.key === 'Enter') submit(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Build Queue 787: tell the teacher's live view what is on screen (at most once a second)
  const liveSent = useRef(0);
  const liveTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!onLive || preview) return;
    const send = () => { liveSent.current = Date.now(); onLive({ currentId: item?.id, value, locked, tools: [...open], ink: open.has('pen') ? ink : '', paused, at: new Date().toISOString() }); };
    window.clearTimeout(liveTimer.current);
    const wait = Math.max(0, 1000 - (Date.now() - liveSent.current));
    liveTimer.current = window.setTimeout(send, wait);
    return () => window.clearTimeout(liveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, value, locked, open, ink, paused]);

  const started = useRef(false);
  useEffect(() => {
    if (autoStart && !started.current) { started.current = true; start(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  function start() {
    const first = nextItem(bank, newSession(''));
    const s = { ...newSession(makeId()), currentId: first?.id };
    setSession(s);
    setItem(first);
    if (!preview) onSave({ ...saved, current: s });
  }

  function submit(skipped: boolean) {
    if (!session || !item || locked) return;
    if (!skipped && !value.trim()) return;
    const next = recordAnswer(session, item, skipped ? '' : value, Date.now() - shownAt.current, skipped);
    const finished = isFinished(bank, next);
    const upcoming = finished ? null : nextItem(bank, next);
    const final = finished ? { ...next, finishedAt: new Date().toISOString(), currentId: undefined } : { ...next, currentId: upcoming?.id };
    setSession(final);
    setValue('');
    setItem(upcoming);
    if (!preview) onSave(finished ? { current: undefined, sessions: [...(saved.sessions ?? []), final] } : { ...saved, current: final });
  }

  const n = session?.answers.length ?? 0;
  const readText = useMemo(() => (item ? readTextFor(item) : ''), [item]);

  // Build Queue 783: the same look as Quiz Mode in the Arcade (full screen,
  // cream background, white top bar with a close button and progress pips,
  // one big white card, lettered answer cards, the blue Listen pill).
  const listen = (text: string, question = false) => {
    const u = speak(text, tts);
    if (question && u) u.onend = () => heardRef.current();
  };
  const Listen = ({ text, question = false }: { text: string; question?: boolean }) => (
    <button type="button" className="mp-listen" onClick={() => listen(text, question)}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" /><path d="M16.5 8.5a5 5 0 0 1 0 7" /></svg>
      Listen
    </button>
  );
  const enabledTools = (Object.keys(SUPPORT_LABELS) as (keyof CheckInSettings['supports'])[]).filter((k) => settings.supports[k]);
  const tools = session && !done && enabledTools.length > 0 ? (
    <div className="mp-tools-wrap">
      <button type="button" className={`mp-tools-btn ${showTools ? 'on' : ''}`} aria-expanded={showTools} onClick={() => setShowTools((v) => !v)}>Tools</button>
      {showTools && (
        <div className="mp-tools-menu" role="menu">
          {enabledTools.map((k) => (
            <button key={k} type="button" role="menuitemcheckbox" aria-checked={open.has(k)} className={open.has(k) ? 'on' : ''} onClick={() => { toggleTool(k); setShowTools(false); }}>
              {SUPPORT_LABELS[k]}
            </button>
          ))}
        </div>
      )}
    </div>
  ) : null;
  const shell = (body: React.ReactNode, top?: React.ReactNode) => (
    <div className="mp-screen" onClick={(e) => e.stopPropagation()}>
      <div className="mp-topbar">
        <button type="button" className="mp-close" aria-label={session && !done ? 'Take a break' : 'Close'} title={session && !done ? 'Take a break' : 'Close'}
          onClick={() => (session && !done ? setPaused(true) : (onExit ?? onFinish)())}>✕</button>
        {top}
        {tools}
        <span className="mp-who">Math check-in</span>
      </div>
      <div className="mp-main"><div className="mp-card">{body}</div></div>
      {session && !done && (
        <>
          {open.has('calculator') && <Calculator onClose={() => toggleTool('calculator')} />}
          {open.has('pen') && <Scratchpad onClose={() => toggleTool('pen')} onInk={setInk} />}
          {open.has('multTable') && <MultiplicationTable onClose={() => toggleTool('multTable')} />}
          {open.has('numberLine') && <NumberLine onClose={() => toggleTool('numberLine')} />}
          {open.has('hundredsChart') && <HundredsChart onClose={() => toggleTool('hundredsChart')} />}
          {open.has('graph') && <CoordinateGraph onClose={() => toggleTool('graph')} />}
        </>
      )}
    </div>
  );

  if (!session) {
    if (autoStart) return null;
    const intro = 'Math check-in. You will see about 30 questions. Some will feel easy and some will feel tricky. That is how it finds the right math for you. Do your best. If you do not know one yet, tap I do not know yet. Nothing is graded.';
    return shell(
      <>
        <div className="mp-prompt-row"><h2 className="mp-title">Math check-in</h2><Listen text={intro} /></div>
        <p className="mp-text-lg">You will see about 30 questions. Some will feel easy and some will feel tricky. That is how it finds the right math for you.</p>
        <p className="mp-text-lg">Do your best. If you do not know one yet, tap <strong>I don't know yet</strong>. Nothing is graded.</p>
        <button type="button" className="mp-go" onClick={start}>Start</button>
      </>,
    );
  }

  if (done) {
    const msg = 'You finished the math check-in. Thank you for trying your best!';
    return shell(
      <>
        <div className="mp-prompt-row"><h2 className="mp-title">All done!</h2><Listen text={msg} /></div>
        <p className="mp-text-lg">{msg}</p>
        <button type="button" className="mp-go pulse-cta" onClick={onFinish}>{preview ? 'Close' : 'I did it!'}</button>
      </>,
    );
  }

  if (!item) return null;
  const pips = (
    <div className="mp-pips" aria-label={`Question ${n + 1} of about ${MAX_ITEMS}`}>
      <div className="mp-pip-row">{Array.from({ length: MAX_ITEMS }).map((_, i) => <span key={i} className={i < n ? 'on' : ''} />)}</div>
      <span className="mp-pip-label">Question {n + 1} of about {MAX_ITEMS}</span>
    </div>
  );
  return (
    <>
      {shell(
        <>
          {item.image && (
            <button type="button" className="mp-image" onClick={() => setZoom(true)} aria-label="Make the picture bigger">
              <img src={item.image} alt={item.imageAlt ?? ''} />
            </button>
          )}
          <div className="mp-prompt-row">
            <p className="mp-prompt">{item.prompt}</p>
            <Listen text={readText} question />
          </div>

          {item.kind === 'mc' && item.choices && (
            <div className="mp-choices">
              {item.choices.map((c, i) => (
                <button key={c} type="button" className={`mp-choice ${value === c ? 'picked' : ''} ${locked ? 'locked' : ''}`} aria-pressed={value === c} disabled={locked} onClick={() => { setValue(c); listen(c); }}>
                  {!/^[A-H]$/.test(c.trim()) && <span className="mp-letter">{'ABCDEFGH'[i]}</span>}
                  <span className="mp-choice-text">{c}</span>
                </button>
              ))}
            </div>
          )}
          {item.kind === 'number' && (
            <div className={`mp-answer ${locked ? 'locked' : ''}`}>
              <div className="mp-display" aria-live="polite" aria-label="Your answer">{value || <span className="mp-placeholder">Your answer</span>}</div>
              <NumberPad value={value} onChange={(v) => { if (!locked) setValue(v); }} />
            </div>
          )}
          {item.kind === 'text' && (
            <input className="mp-typed" value={value} disabled={locked} onChange={(e) => setValue(e.target.value)} placeholder="Your answer" aria-label="Your answer" />
          )}

          {locked && <p className="mp-lock-note" aria-live="polite">{settings.mustListen ? 'Listen to the question first. The answers open when it is done.' : 'Read the question first. The answers open in a moment.'}</p>}
          <div className="mp-actions">
            <button type="button" className="mp-idk" disabled={locked} onClick={() => submit(true)}>I don't know yet</button>
            <button type="button" className="mp-next" disabled={locked || !value.trim()} onClick={() => submit(false)}>Next</button>
          </div>
          <p className="mp-source">{item.source.c === 'IM' ? 'Question from Illustrative Mathematics (CC BY-NC 4.0)' : 'Question from Bridges in Mathematics'}</p>
        </>,
        pips,
      )}

      {paused && (
        <div className="mp-overlay">
          <div className="mp-card mp-break-card">
            <div className="mp-prompt-row"><h2 className="mp-title">Break time</h2><Listen text="Break time. Your spot is saved. Come back when you are ready." /></div>
            <p className="mp-text-lg">Your spot is saved. Come back when you are ready.</p>
            <div className="mp-actions">
              {onExit && <button type="button" className="mp-idk" onClick={onExit}>Leave for now</button>}
              <button type="button" className="mp-next" onClick={() => setPaused(false)}>I'm ready</button>
            </div>
          </div>
        </div>
      )}
      {zoom && item.image && (
        <div className="mp-overlay" onClick={() => setZoom(false)}>
          <img className="mp-zoom" src={item.image} alt={item.imageAlt ?? ''} />
          <button type="button" className="mp-next" onClick={() => setZoom(false)}>Close picture</button>
        </div>
      )}
    </>
  );
}

export function usePlacementBank() {
  const [bank, setBank] = useState<PlacementBank | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    import('../../lib/mathCurriculum/placementBank.json')
      .then((m) => setBank(m.default as unknown as PlacementBank))
      .catch(() => setFailed(true));
  }, []);
  return { bank, failed };
}

export default function PlacementTask({ student, task, onDone, onExit }: { student: Student; task: Task; onDone: () => void; onExit?: () => void }) {
  void task;
  const owner = placementOwner(student.id);
  const row = useStore((s) => s.styleLooks.find((r) => r.ownerId === owner));
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  const saved = (row?.look ?? {}) as SavedPlacement;
  const { bank, failed } = usePlacementBank();
  if (failed) return <div className="content-well"><p>The math check-in did not load. Ask your teacher to refresh.</p></div>;
  if (!bank) return <div className="content-well"><p>Getting the math check-in ready...</p></div>;
  return (
    <PlacementRunner
      student={student}
      bank={bank}
      saved={saved}
      onSave={(next) => mergeStyleRow(owner, { current: next.current ?? null, sessions: next.sessions ?? saved.sessions ?? [] })}
      onFinish={onDone}
      onExit={onExit}
    />
  );
}
