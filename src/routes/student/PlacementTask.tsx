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

  supportsFor,
  DEFAULT_CHECKIN_SETTINGS,
  SUPPORT_LABELS,
  type CheckInSettings,
  type LiveScreen,
  type PlacementBank,
  type PlacementItem,
  type PlacementSession,
  startLevelFor,
  earlierQuestions,
  conceptEvidence,
  withReserve,
  breakLengths,
} from '../../lib/mathPlacement';
import { makeId } from '../../lib/id';
import { combinedLevel } from '../../lib/adaptivePractice';
import { type BreakOption } from '../../lib/assessmentBreak';
import { reviewSet } from '../../lib/placementAnalysis';
import { Calculator, Scratchpad } from '../../components/QuestionTools';
import { CoordinateGraph, HundredsChart, MultiplicationTable, NumberLine } from '../../components/MathSupports';
import { setAssessmentLocked } from '../../lib/assessmentLock';
import './PlacementTask.css';

// Build Queue 780: the math placement check, an assignment task. About 30
// real questions from her Bridges and IM pages that get easier or harder as
// the student goes. No right or wrong is shown while they work (it is a
// assessment, not a quiz), every question can be read aloud, and "I don't know
// yet" is always there so nobody has to guess. Progress saves after every
// answer, so a break or a closed iPad picks up at the same question.

export interface SavedPlacement {
  current?: PlacementSession;
  sessions?: PlacementSession[];
  /** Build Queue 864: the progress monitoring goal she sets (a grade equivalent by a date) */
  goal?: { level: number; by: string } | null;
}

// Build Queue 801 (her words: "questions should always be multiple choice (even if its just two opens) never an input field"):
// every question shows answer choices to tap. There is no number pad or typing box.

const ic = (d: React.ReactNode) => <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const TOOL_SVG: Record<keyof CheckInSettings['supports'], React.ReactNode> = {
  calculator: ic(<><rect x="5" y="2.5" width="14" height="19" rx="2.5" /><rect x="8" y="5.5" width="8" height="4" rx="1" /><path d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01" strokeWidth="3" /></>),
  multTable: ic(<><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M3 15h18M9 3v18M15 3v18" /></>),
  hundredsChart: ic(<><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 7.5h18M3 12h18M3 16.5h18M7.5 3v18M12 3v18M16.5 3v18" strokeWidth="1.3" /></>),
  numberLine: ic(<><path d="M2 12h20M5 9v6M10 9v6M15 9v6M20 9v6" /></>),
  graph: ic(<><path d="M4 3v17h17" /><path d="M8 15l4-5 3 3 5-6" /></>),
  pen: ic(<><path d="M16.5 3.5l4 4L8 20l-5 1 1-5z" /><path d="M14 6l4 4" /></>),
};
const SHORT_LABEL: Record<keyof CheckInSettings['supports'], string> = { calculator: 'Calculator', multTable: 'Times table', hundredsChart: '100 chart', numberLine: 'Number line', graph: 'Graph', pen: 'Pen' };

/** Build Queue 795 (her words: "on the choice board, it should just say arcade"): Cinema, Music and Arcade (the ones
 * she left on), in a new order each break. Arcade opens the whole Arcade; games are in Play mode during the break. */
function pickBreakOptions(settings: CheckInSettings, last: string[]): BreakOption[] {
  const pool: BreakOption[] = [];
  if (settings.breakChoices.cinema) pool.push({ id: 'cinema', kind: 'cinema', title: 'Cinema', route: '/student/cinema', icon: '🎬' });
  if (settings.breakChoices.music) pool.push({ id: 'music', kind: 'music', title: 'Music', route: '/student/home', icon: '🎵' });
  if (settings.breakChoices.arcade) pool.push({ id: 'arcade', kind: 'arcade', title: 'Arcade', route: '/student/arcade', icon: '🕹️' });
  if (settings.breakChoices.gameBuilder) pool.push({ id: 'gameBuilder', kind: 'gameBuilder', title: 'Game Builder', route: '/student/game-builder', icon: '🛠️' });
  for (let k = 0; k < 6; k++) {
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    if (pool.length < 2 || pool.map((o) => o.id).join() !== last.join()) break;
  }
  return pool;
}

export function PlacementRunner({ student, bank, saved, onSave, onFinish, onExit, preview = false, autoStart = false, settings = DEFAULT_CHECKIN_SETTINGS, onLive, onBreakChoice, closeBoardSignal = 0, code, allowLeave = false }: {
  student: Student | null;
  bank: PlacementBank;
  saved: SavedPlacement;
  onSave: (next: SavedPlacement) => void;
  onFinish: () => void;
  /** leave without finishing (progress is already saved) */
  onExit?: () => void;
  /** Build Queue 893: the teacher let them leave before the last question */
  allowLeave?: boolean;
  /** Build Queue 785: the teacher pressed Start test, so a fresh assessment begins at question 1 with no intro screen */
  autoStart?: boolean;
  preview?: boolean;
  /** Build Queue 786: the teacher's test settings */
  settings?: CheckInSettings;
  /** Build Queue 787: what is on screen, for the teacher's live view */
  onLive?: (l: LiveScreen) => void;
  /** Build Queue 789: the student picked a break on the choice board (the Assessments app waits for the teacher's timer) */
  /** Build Queue 861: with the break length from the settings (fixed, or the one the student picked) */
  onBreakChoice?: (c: BreakOption | null, minutes?: number) => void;
  /** changes when the teacher answers "no break now": close the choice board */
  closeBoardSignal?: number;
  /** Build Queue 827: the join code this test runs under */
  code?: string;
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
  const [open, setOpen] = useState<Set<keyof CheckInSettings['supports']>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [ink, setInk] = useState('');
  // Build Queue 789: the break choice board, and the break picked while the teacher sets the time
  const [breakBoard, setBreakBoard] = useState(false);
  const [breakPicked, setBreakPicked] = useState<BreakOption | null>(null);
  // Build Queue 861: the break picked, waiting for the student to pick how long
  const [breakAct, setBreakAct] = useState<BreakOption | null>(null);
  const lengths = breakLengths(settings);
  const [boardOptions, setBoardOptions] = useState<BreakOption[]>([]);
  const lastOffered = useRef<string[]>([]);
  useEffect(() => { if (closeBoardSignal) { setBreakBoard(false); setBreakPicked(null); setBreakAct(null); } }, [closeBoardSignal]);
  const takeBreak = (o: BreakOption, minutes: number) => { setBreakAct(null); setBreakPicked(o); onBreakChoice?.(o, minutes); };
  const breaksOn = !!onBreakChoice && settings.breakEvery >= 3;
  // Build Queue 835: every tool open at any point during a question is recorded with its answer
  const usedTools = useRef<Set<string>>(new Set());
  const toggleTool = (k: keyof CheckInSettings['supports']) => setOpen((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else { n.add(k); usedTools.current.add(k); } return n; });
  const shownAt = useRef(Date.now());
  const heardRef = useRef<() => void>(() => {});
  const done = !!session && isFinished(bank, session);
  const tts = student?.ttsSettings;
  function readTextFor(it: PlacementItem, withChoices = true) {
    const choices = withChoices && settings.readChoices && it.choices ? ` The choices are: ${it.choices.join(', ')}.` : '';
    return it.prompt.replace(/(\d+)\/(\d+)/g, '$1 over $2') + choices;
  }

  useEffect(() => {
    shownAt.current = Date.now();
    // the next question waits behind the break board: read it and start its lock once the board closes
    if (!item || breakBoard) return;
    const timeOk = { v: settings.lockSeconds <= 0 };
    const heardOk = { v: !settings.mustListen };
    // Build Queue 894 (her words: "lock ends starts the timer to that logs how long it took"): the answer time starts
    // when the answers open. Build Queue 895: with a lock, only the question is read first; the choices are read once
    // they open (they stay blank A, B, C, D blocks until then)
    const lockOn = !(timeOk.v && heardOk.v);
    let opened = false;
    let promptDone = !settings.readQuestion;
    let choicesWaiting = false;
    const readChoices = () => { if (item.choices) speak(`The choices are: ${item.choices.join(', ')}.`, tts); };
    const check = () => {
      if (opened || !(timeOk.v && heardOk.v)) return;
      opened = true;
      setLocked(false);
      shownAt.current = Date.now();
      if (lockOn && settings.readQuestion && settings.readChoices && item.choices) { if (promptDone) readChoices(); else choicesWaiting = true; }
    };
    setLocked(lockOn);
    const timers: number[] = [];
    if (!timeOk.v) timers.push(window.setTimeout(() => { timeOk.v = true; check(); }, settings.lockSeconds * 1000));
    // never stuck: if the voice cannot play, the answers unlock after 40 seconds
    if (!heardOk.v) timers.push(window.setTimeout(() => { heardOk.v = true; check(); }, 40000));
    heardRef.current = () => { heardOk.v = true; check(); };
    if (settings.readQuestion) {
      const u = speak(readTextFor(item, !lockOn), tts);
      if (u) u.onend = () => { promptDone = true; if (choicesWaiting) { choicesWaiting = false; readChoices(); } heardRef.current(); };
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, breakBoard]);

  // Build Queue 804: the teacher can change the settings while the test runs. A lock she turns off opens the
  // answers now; a new question count applies to this test (never below the questions already answered).
  useEffect(() => {
    if (settings.lockSeconds <= 0 && !settings.mustListen && locked) { setLocked(false); shownAt.current = Date.now(); } // 894
  }, [settings.lockSeconds, settings.mustListen]);
  useEffect(() => {
    if (!session || session.finishedAt) return;
    const want = Math.max(settings.maxItems, session.answers.length + 1);
    if ((session.maxItems ?? want) === want) return;
    const next = { ...session, maxItems: want };
    setSession(next);
    if (!preview) onSave({ ...saved, current: next });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.maxItems]);
  useEffect(() => {
    if (!session || session.finishedAt || (session.wordEvery ?? 8) === (settings.wordEvery ?? 8)) return;
    const next = { ...session, wordEvery: settings.wordEvery ?? 8 };
    setSession(next);
    if (!preview) onSave({ ...saved, current: next });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.wordEvery]);

  // a physical keyboard works too (laptops, iPad keyboards): A, B, C... picks a choice, Enter goes on
  useEffect(() => {
    if (!item?.choices || paused || breakBoard) return;
    const onKey = (e: KeyboardEvent) => {
      if (locked || (e.target as HTMLElement)?.closest?.('input, textarea')) return;
      const n = 'abcdefgh'.indexOf(e.key.toLowerCase());
      if (n >= 0 && n < item.choices!.length) pick(item.choices![n]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Build Queue 787: tell the teacher's live view what is on screen (at most once a second)
  const liveSent = useRef(0);
  const liveTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!onLive || preview) return;
    const send = () => { liveSent.current = Date.now(); onLive({ currentId: item?.id, value, locked, tools: [...open], ink: open.has('pen') ? ink : '', paused, breakChoice: breakBoard ? breakPicked?.title ?? 'choosing' : undefined, at: new Date().toISOString() }); };
    window.clearTimeout(liveTimer.current);
    const wait = Math.max(0, 1000 - (Date.now() - liveSent.current));
    liveTimer.current = window.setTimeout(send, wait);
    return () => window.clearTimeout(liveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, value, locked, open, ink, paused, breakBoard, breakPicked]);

  const started = useRef(false);
  useEffect(() => {
    if (autoStart && !started.current) { started.current = true; start(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  function start() {
    // Build Queue 808 (her words: "always save student progress for each question just in case it gets closed or
    // locked out"): a test that was closed partway through (in the last 7 days) picks up where it stopped
    // Build Queue 827: only with the same join code (she gives that code again); never by itself
    const left = saved.current;
    if (left && code && left.code === code && !left.finishedAt && left.answers.length > 0) {
      const s = { ...left, maxItems: Math.max(settings.maxItems, left.answers.length + 1) };
      setSession(s);
      setItem(bank.items.find((i) => i.id === s.currentId && !s.answers.some((a) => a.id === i.id)) ?? nextItem(bank, s));
      if (!preview) onSave({ ...saved, current: s });
      return;
    }
    // Build Queue 880: combined (assessments and practice), the latest assessment, or the level she set
    const lastLevel = startLevelFor(bank, saved.sessions);
    const from = settings.startFrom === 'set' ? (settings.startAt ?? lastLevel)
      : settings.startFrom === 'assessment' ? (settings.startAt ?? lastLevel)
      : settings.startAt ?? (student ? combinedLevel(student.id, lastLevel) : lastLevel);
    // Build Queue 859: no question from an earlier assessment (the one set aside here counts too)
    const before = [...(saved.sessions ?? []), ...(left && !left.finishedAt ? [left] : [])];
    // Build Queue 860: and it starts from what the earlier ones showed about each concept
    const earlier = preview ? {} : { ...earlierQuestions(before), prior: conceptEvidence(bank, before) };
    const first = nextItem(bank, { ...newSession('', settings.maxItems, from), wordEvery: settings.wordEvery ?? 8, ...earlier });
    const s = { ...newSession(makeId(), settings.maxItems, from), currentId: first?.id, code, wordEvery: settings.wordEvery ?? 8, ...earlier };
    setSession(s);
    setItem(first);
    // Build Queue 838 (her words: "keep all logs of prior assessment"): an unfinished one is kept as stopped early
    const keep = left && !left.finishedAt && left.answers.length > 0 ? [{ ...left, stoppedAt: new Date().toISOString(), currentId: undefined }] : [];
    if (!preview) onSave({ ...saved, sessions: [...(saved.sessions ?? []), ...keep], current: s });
  }

  // Build Queue 833, a standing RULE (her words: "in assessment mode, do not EVER allow students to click on answer and
  // if they got it incorrect, be able to click other answers. They have ONE option to select an answer"): the first
  // tap on a choice is the answer. It is saved at once and the next question comes; no other choice can be tapped,
  // and there is no Next button to change it first.
  const answeredFor = useRef<string | null>(null);
  function pick(c: string) {
    if (!item || locked || answeredFor.current === item.id) return;
    answeredFor.current = item.id;
    setValue(c);
    window.setTimeout(() => submit(false, c), 350);
  }
  function skip() {
    if (!item || locked || answeredFor.current === item.id) return;
    answeredFor.current = item.id;
    submit(true);
  }

  function submit(skipped: boolean, given?: string) {
    const answerText = given ?? value;
    if (!session || !item || locked) return;
    if (!skipped && !answerText.trim()) return;
    const tools = [...new Set([...usedTools.current, ...open])];
    usedTools.current = new Set(open); // tools left open carry on into the next question
    const recorded = recordAnswer(session, item, skipped ? '' : answerText, Date.now() - shownAt.current, skipped);
    const next = { ...recorded, answers: recorded.answers.map((a, i) => (i === recorded.answers.length - 1 ? { ...a, tools } : a)) };
    const finished = isFinished(bank, next);
    const upcoming = finished ? null : nextItem(bank, next);
    let final: PlacementSession = finished ? { ...next, finishedAt: new Date().toISOString(), currentId: undefined } : { ...next, currentId: upcoming?.id };
    // Build Queue 794: at each break (every 8 questions when breaks are off, and at the end) review the set just
    // answered and plan the next one; the plan nudges the next questions without fixing them
    const lastReviewTo = final.reviews?.[final.reviews.length - 1]?.to ?? 0;
    const breakNow = !finished && breaksOn && final.answers.length - (final.lastBreakAt ?? 0) >= settings.breakEvery;
    if (breakNow || finished || (!breaksOn && final.answers.length - lastReviewTo >= 8)) {
      final = { ...final, reviews: [...(final.reviews ?? []), reviewSet(bank, final, lastReviewTo, final.answers.length)] };
      if (!finished) final = { ...final, currentId: nextItem(bank, final)?.id };
    }
    const upcomingAfterPlan = finished ? null : bank.items.find((i) => i.id === final.currentId) ?? null;
    if (breakNow) {
      final = { ...final, lastBreakAt: final.answers.length };
      const opts = pickBreakOptions(settings, lastOffered.current);
      lastOffered.current = opts.map((o) => o.id);
      setBoardOptions(opts);
      setBreakBoard(true);
      setBreakPicked(null);
      setBreakAct(null);
    }
    setSession(final);
    setValue('');
    setItem(upcomingAfterPlan ?? upcoming);
    if (!preview) onSave(finished ? { current: undefined, sessions: [...(saved.sessions ?? []), final] } : { ...saved, current: final });
  }

  const readText = useMemo(() => (item ? readTextFor(item, !locked) : ''), [item, locked]); // 895: no choices read while they are blank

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
  // Build Queue 790: the supports this question needs, as round icons in one column to the right of the card
  const toolKeys = item && session && !done ? supportsFor(item, settings) : [];
  // Build Queue 796: the main Tools button (every support she left on) always shows at the top of the column
  const allTools = (Object.keys(SUPPORT_LABELS) as (keyof CheckInSettings['supports'])[]).filter((k) => settings.supports[k]);
  const toolColumn = item && session && !done && allTools.length > 0 ? (
    <div className="mp-tool-col" role="toolbar" aria-label="Tools">
      <div className="mp-tools-wrap">
        <button type="button" className={`mp-tool-icon mp-tool-all ${showAll ? 'on' : ''}`} aria-expanded={showAll} aria-label="All tools" title="All tools" onClick={() => setShowAll((v) => !v)}>
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12h18" /></svg>
          <span className="mp-tool-name">Tools</span>
        </button>
        {showAll && (
          <div className="mp-tools-menu mp-tools-menu-left" role="menu">
            {allTools.map((k) => (
              <button key={k} type="button" role="menuitemcheckbox" aria-checked={open.has(k)} className={open.has(k) ? 'on' : ''} onClick={() => { toggleTool(k); setShowAll(false); }}>
                {SUPPORT_LABELS[k]}
              </button>
            ))}
          </div>
        )}
      </div>
      {toolKeys.map((k) => (
        <button key={k} type="button" className={`mp-tool-icon ${open.has(k) ? 'on' : ''}`} aria-pressed={open.has(k)} aria-label={SUPPORT_LABELS[k]} title={SUPPORT_LABELS[k]} onClick={() => toggleTool(k)}>
          {TOOL_SVG[k]}
          <span className="mp-tool-name">{SHORT_LABEL[k]}</span>
        </button>
      ))}
    </div>
  ) : null;
  // Build Queue 789: the break meter fills with the questions before the next break
  const sinceBreak = session ? session.answers.length - (session.lastBreakAt ?? 0) : 0;
  const breakMeter = breaksOn && session && !done ? (
    <div className="mp-break-meter" aria-label={`Break after ${Math.max(0, settings.breakEvery - sinceBreak)} more questions`}>
      <div className="mp-break-cells">{Array.from({ length: settings.breakEvery }).map((_, i) => <span key={i} className={i < sinceBreak ? 'on' : ''} />)}</div>
      <span className="mp-pip-label">{settings.breakEvery - sinceBreak === 1 ? '1 more question until your break' : `${settings.breakEvery - sinceBreak} more questions until your break`}</span>
    </div>
  ) : null;
  // Build Queue 893: no leaving in the middle of a real assessment (the teacher's try-it-yourself preview can leave)
  const mustStay = !preview && !allowLeave && !!session && !done;
  useEffect(() => {
    setAssessmentLocked(mustStay);
    return () => setAssessmentLocked(false);
  }, [mustStay]);
  const shell = (body: React.ReactNode, top?: React.ReactNode) => (
    <div className="mp-screen" onClick={(e) => e.stopPropagation()}>
      <div className="mp-topbar">
        {/* Build Queue 904 (her words: "under no circomstances should students be able to end their assessment independently
            (no exit, leave, close, end, etc.)"): no ✕ at all while a real test is going; it comes back when it is finished */}
        {!mustStay && (
          <button type="button" className="mp-close" aria-label={session && !done ? 'Take a break' : 'Close'} title={session && !done ? 'Take a break' : 'Close'}
            onClick={() => (session && !done ? setPaused(true) : (onExit ?? onFinish)())}>✕</button>
        )}
        {top}
        {breakMeter}
        <span className="mp-who">Math assessment</span>
      </div>
      <div className="mp-main"><div className="mp-card-wrap"><div className="mp-card">{body}</div>{toolColumn}</div></div>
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
    const intro = 'Math assessment. You will see about 30 questions. Some will feel easy and some will feel tricky. That is how it finds the right math for you. Do your best. If you do not know one yet, tap I do not know yet. Nothing is graded.';
    return shell(
      <>
        <div className="mp-prompt-row"><h2 className="mp-title">Math assessment</h2><Listen text={intro} /></div>
        <p className="mp-text-lg">You will see about 30 questions. Some will feel easy and some will feel tricky. That is how it finds the right math for you.</p>
        <p className="mp-text-lg">Do your best. If you do not know one yet, tap <strong>I don't know yet</strong>. Nothing is graded.</p>
        <button type="button" className="mp-go" onClick={start}>Start</button>
      </>,
    );
  }

  if (done) {
    const msg = 'You finished the math assessment. Thank you for trying your best!';
    return shell(
      <>
        <div className="mp-prompt-row"><h2 className="mp-title">All done!</h2><Listen text={msg} /></div>
        <p className="mp-text-lg">{msg}</p>
        <button type="button" className="mp-go pulse-cta" onClick={onFinish}>{preview ? 'Close' : 'I did it!'}</button>
      </>,
    );
  }

  if (!item) return null;
  // Build Queue 793 (her words: "the top meter for students should only ever show the number of questions before a
  // break"): no count of the whole test on the student's screen, only the break meter (and nothing when breaks are off).
  const pips = <span aria-hidden />;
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
            <p className={`mp-prompt ${item.prompt.length > 170 ? 'long' : ''}`}>{item.prompt}</p>
            <Listen text={readText} question />
          </div>

          {item.choices && (
            <div className="mp-choices">
              {item.choices.map((c, i) => (
                <button key={c} type="button" className={`mp-choice ${value === c ? 'picked' : ''} ${locked ? 'locked blank' : ''}`} aria-pressed={value === c} disabled={locked || answeredFor.current === item.id} onClick={() => pick(c)}
                  aria-label={locked ? `Answer ${'ABCDEFGH'[i]}, opens soon` : undefined}>
                  {(locked || !/^[A-H]$/.test(c.trim())) && <span className="mp-letter">{'ABCDEFGH'[i]}</span>}
                  {/* Build Queue 895 (her words: "just the answer a, b, c, d blocks without the text"): no answer text while locked */}
                  {!locked && <span className="mp-choice-text">{c}</span>}
                </button>
              ))}
            </div>
          )}

          {locked && <p className="mp-lock-note" aria-live="polite">{settings.mustListen ? 'Listen to the question first. The answers open when it is done.' : 'Read the question first. The answers open in a moment.'}</p>}
          <div className="mp-actions">
            <button type="button" className="mp-idk" disabled={locked || answeredFor.current === item.id} onClick={skip}>I don't know yet</button>
          </div>
          <p className="mp-source">{item.source.c === 'IM' ? 'Question from Illustrative Mathematics (CC BY-NC 4.0)' : 'Question from Bridges in Mathematics'}</p>
        </>,
        pips,
      )}

      {breakBoard && (
        <div className="mp-overlay">
          <div className="mp-card mp-break-card">
            {breakAct && !breakPicked ? (
              <>
                <div className="mp-prompt-row"><h2 className="mp-title">{breakAct.title}</h2><Listen text="How long do you need a break?" /></div>
                <p className="mp-text-lg">How long do you need a break?</p>
                <div className="mp-board">
                  {lengths.map((m) => (
                    <button key={m} type="button" className="mp-board-choice" onClick={() => { listen(`${m} minutes`); takeBreak(breakAct, m); }}>{m} min</button>
                  ))}
                </div>
                <button type="button" className="mp-idk" onClick={() => setBreakAct(null)}>Pick a different break</button>
              </>
            ) : !breakPicked ? (
              <>
                <div className="mp-prompt-row"><h2 className="mp-title">Break time!</h2><Listen text="Break time! Pick your break." /></div>
                <p className="mp-text-lg">You filled your meter. Pick your break.</p>
                <div className="mp-board">
                  {boardOptions.map((o) => (
                    <button key={o.id} type="button" className="mp-board-choice" onClick={() => { listen(o.title); if (lengths.length > 1) setBreakAct(o); else takeBreak(o, lengths[0]); }}>
                      {o.cover ? <img src={o.cover} alt="" className="mp-board-cover" /> : <span className="mp-board-icon" aria-hidden>{o.icon}</span>}
                      {o.title}
                    </button>
                  ))}
                </div>
                <button type="button" className="mp-idk" onClick={() => { setBreakBoard(false); onBreakChoice?.(null); }}>No break, keep going</button>
              </>
            ) : (
              <>
                <div className="mp-prompt-row"><h2 className="mp-title">{breakPicked.title}</h2><Listen text="Your break is starting. Your spot is saved." /></div>
                <p className="mp-text-lg">Your break is starting. Your spot is saved.</p>
                <div className="as-wait" aria-hidden><span /><span /><span /></div>
                <button type="button" className="mp-idk" onClick={() => setBreakPicked(null)}>Pick a different break</button>
              </>
            )}
          </div>
        </div>
      )}
      {paused && (
        <div className="mp-overlay">
          <div className="mp-card mp-break-card">
            <div className="mp-prompt-row"><h2 className="mp-title">Break time</h2><Listen text="Break time. Your spot is saved. Come back when you are ready." /></div>
            <p className="mp-text-lg">Your spot is saved. Come back when you are ready.</p>
            <div className="mp-actions">
              {onExit && !mustStay && <button type="button" className="mp-idk" onClick={onExit}>Leave for now</button>}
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
    // Build Queue 859: the practice bank rides along as a reserve, so a student who has taken many assessments still
    // gets questions they have never seen in one
    Promise.all([import('../../lib/mathCurriculum/placementBank.json'), import('../../lib/mathCurriculum/practiceBank.json')])
      .then(([a, b]) => setBank(withReserve(a.default as unknown as PlacementBank, b.default as unknown as PlacementBank)))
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
  if (failed) return <div className="content-well"><p>The math assessment did not load. Ask your teacher to refresh.</p></div>;
  if (!bank) return <div className="content-well"><p>Getting the math assessment ready...</p></div>;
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
