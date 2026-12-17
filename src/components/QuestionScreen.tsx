import { playModeOn } from '../lib/learnPlay';
import { useEffect, useMemo, useRef, useState } from 'react';
import { playAnswer } from '../lib/miniSfx';
import { useStore } from '../store/store';
import { findHint } from '../lib/hints';
import HintCard from './HintCard';
import { recordStreakCorrect } from '../lib/streak';
import { countCorrectAnywhere } from '../lib/gameplayAssignment';
import type { MadLibQuestion, SymbolQuestion, TTSSettings } from '../types';
import SymbolSentenceAnswer from './SymbolSentenceAnswer';
import MadLibAnswer from './MadLibAnswer';
import { speak } from './ReadAloud';
import type { NpcVoiceProfile } from '../lib/npcVoices';
import { Calculator, HighlightableText, Scratchpad, TEXT_SIZES } from './QuestionTools';
import ZoomableImage from './ZoomableImage';
import { keyOfQuestion, recordAnswer } from '../lib/questionMastery';
import { openCheckOnPet } from './CheckOnPet';
import HelpOverlay from './HelpOverlay';
import { currentGameName, logQuestion } from '../lib/questionLog';
import { clearPendingQuestion, FAST_AFTER_UNLOCK_MS, logIntegrity, noteAnswer, readLockMs, savePendingQuestion, usePause, usePendingQuestion, type PendingQuestion } from '../lib/questionIntegrity';
import { serverNow } from '../lib/serverClock';

// Shared "question screen" UI — direct teacher instruction: a single visual
// design (approved through several mockup rounds) for every question-set-
// gated interaction in the app, replacing the two bespoke modals that grew
// up separately in the Gas Pump forced-refuel lockout (TownSquare.tsx) and
// Bakery Match's per-round Challenge Screen (BakeryMatch3.tsx). This
// component only owns LOOK and the answer/exit-confirm/TTS/progress
// interaction pattern — every call site keeps its own game logic (streaks,
// coin amounts, round targets, question sourcing) and just feeds this
// component the current question plus a couple of callbacks.
//
// Retry model (direct teacher instruction, 2026-10-01, supersedes the
// earlier "retry the same question" rule this component used to follow):
// the instant a student picks ANY answer, every choice locks — right or
// wrong, no further clicking on what's left. A correct pick calls
// onCorrectAnswer after a short pause so the success state is actually
// visible; a wrong pick stays locked and shows a real "Next Question ▶"
// button (via the required `onSkip` prop) instead of ever letting a
// student keep guessing among the remaining choices on the same question.
// Callers that want a new question after a correct answer (Gas Pump's next
// random question, Bakery's next round) just do that from onCorrectAnswer
// — this component doesn't need to know about it, it just re-renders with
// whatever new `prompt`/`choices`/`correctIndex` the caller passes next,
// and resets its own local answer state whenever `prompt` changes.
//
// Toolbox (🧮 📝 🔤 🖍️): real tools now (direct teacher report, "in
// question set, tool bar tools arent clickable"). Calculator and
// Scratchpad open floating panels (QuestionTools.tsx); Text Size cycles
// the question and answers through 3 sizes (remembered on this device);
// Highlight lets the student tap words in the question to mark them.
export interface QuestionScreenProps {
  prompt: string;
  choices: string[];
  correctIndex: number;
  done: number;
  total: number;
  // Optional question image — this app already carries an optional
  // imageUrl/imageAlt on every question (MCQuestion in types.ts), which is
  // what both existing call sites already pass straight through as these
  // two props. Question Sets have no cover image at all anymore (direct
  // teacher instruction, see QuestionSetsManager.tsx), so this stays a
  // plain per-question image prop.
  imageUrl?: string;
  imageAlt?: string;
  onCorrectAnswer: () => void;
  // Optional: told about each wrong pick (Buff Doge's Gym counts first-try answers for its dice).
  onWrongAnswer?: (given?: string) => void;
  onExit: () => void;
  // Direct teacher report (2026-09-30): a student who genuinely doesn't
  // know a question's answer had no way forward except guessing among the
  // same fixed set of choices forever — this component's retry-the-same-
  // question model (unlike QuizTask/PlatformerTask, which move a student
  // on to a different question after one wrong attempt and requeue the
  // missed one for later) left them stuck with nothing visibly happening.
  // Optional: once the student has gotten this question wrong at least
  // once, a caller that supplies onSkip gets a real "try a different
  // question" escape hatch — swapping in a new question, same "wrong never
  // costs anything, never restarts the count" rule the retry model already
  // followed, just adding real forward motion instead of the caller only
  // being locked into "the exact same question, no matter what."
  onSkip?: () => void;
  ttsSettings?: TTSSettings;
  // Whose question this is, shown as a pill on the question card (two
  // players sharing one iPad, e.g. Slime Chess: "Blueberry's question").
  whoLabel?: string;
  // Card mode (teacher 2026-10-12, Rescue Shelter: "lets make teh question view only the main white
  // box and have it shown on the pet screen where the students can still see the pet"): only the
  // white question card, on the left, over the game; the close and tools buttons move into the card.
  compact?: boolean;
  // Read the question and choices aloud as soon as it appears (her rule: text to speech is the
  // default in storytelling games).
  autoRead?: boolean;
  // A game host's own voice for reading the question (Doc Fishing reads the Fishing Dock).
  voice?: NpcVoiceProfile;
  whoIcon?: string;
  // Build Queue 264: a typed answer question (symbol sentence or Mad Lib) shows its answer boxes instead of choices.
  typed?: SymbolQuestion | MadLibQuestion;
  // Symbol Sentence Writer (Build Queue 611): the highest help level asked here. Game pop-ups ask levels 1 to 3 only;
  // Quiz Mode asks every level.
  writerMaxLevel?: number;
  // Build Queue 288: Plinko asks for no emojis; plain words and a drawn speaker instead.
  plain?: boolean;
  // Build Queue 291 (her words: "in multiplayer game, remove ... label from question. instead, put the name of the player
  // beside the X to close. thats all thats needed"): whose turn it is, shown beside the close button.
  playerName?: string;
  // Build Queue 482: a game's own counter in the top bar instead of "N of M answered correctly" (the Restaurant's cash
  // register multiplier).
  topSlot?: React.ReactNode;
  // V2 (Build Queue 986): a teacher's own preview keeps the close button and is not saved or counted.
  teacherPreview?: boolean;
}

const LETTERS = 'ABCDEFGHIJ';
const CORRECT_PAUSE_MS = 900;
// Build Queue 241: answers wait so the question gets read first. V2 (Build Queue 986): 3 to 9 seconds, longer for longer
// questions (readLockMs in src/lib/questionIntegrity.ts).
// V2: after a miss the right answer shows and is read aloud for 3 seconds, then the next question comes.
const SHOW_RIGHT_MS = 3000;
// Build Queue 527: a question's picture shows full size over the question for 3 seconds first; the reading wait starts after.
const PIC_FIRST_MS = 3000;

function ProgressPips({ done, total }: { done: number; total: number }) {
  const safeTotal = Math.max(total, 1);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        {Array.from({ length: safeTotal }).map((_, i) => (
          <span
            key={i}
            style={{
              width: 26,
              height: 10,
              borderRadius: 5,
              background: i < done ? '#FF8A4C' : '#F2E8D6',
            }}
          />
        ))}
      </div>
      <span style={{ fontSize: 13, color: '#6B6355', fontFamily: "'Lexend', system-ui, sans-serif" }}>
        {done} of {total} answered correctly
      </span>
    </div>
  );
}

// Build Queue 341: a drawn icon for each tool.
const tIco = (d: React.ReactNode) => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const TOOL_ICON = {
  calc: tIco(<><rect x="5" y="3" width="14" height="18" rx="2" /><rect x="8" y="6" width="8" height="3" rx=".5" /><path d="M8.5 13h.01M12 13h.01M15.5 13h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01" strokeWidth="2.6" /></>),
  pad: tIco(<><path d="M5 4h10l4 4v12H5z" /><path d="M15 4v4h4" /><path d="M8 13l3-3 4 4-3 3H8z" /></>),
  size: tIco(<><path d="M3 19l5-13 5 13M4.8 15h6.4" /><path d="M14 19l3.5-8 3.5 8M15.2 16.5h4.6" /></>),
  mark: tIco(<><path d="M14.5 4.5l5 5L10 19H5v-5z" /><path d="M4 21h16" stroke="#f5c400" strokeWidth="3" /></>),
  help: tIco(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5V14" /><path d="M12 17h.01" strokeWidth="2.6" /></>),
  rest: tIco(<><path d="M5 11h12a3 3 0 0 1 0 6h-1a5 5 0 0 1-5 3H9a4 4 0 0 1-4-4z" /><path d="M17 12.5h1a1.5 1.5 0 0 1 0 3" /><path d="M9 4c0 1.5 1.5 1.5 1.5 3M12.5 4c0 1.5 1.5 1.5 1.5 3" /></>),
};

function QuestionScreenInner({
  prompt,
  choices,
  correctIndex,
  done,
  total,
  imageUrl,
  imageAlt,
  onCorrectAnswer,
  onWrongAnswer,
  onExit,
  onSkip,
  ttsSettings,
  whoLabel,
  whoIcon,
  compact = false,
  autoRead = false,
  voice,
  typed,
  writerMaxLevel,
  plain = false,
  playerName,
  topSlot,
  teacherPreview = false,
}: QuestionScreenProps) {
  const sid = useStore((st) => (!teacherPreview && st.role === 'student' ? st.currentStudentId : null));
  const pause = usePause(sid);
  const answered = useRef(false);
  // V2 (Build Queue 986, plan section 4.2): the Skip Question Pass. It shows when the student owns one; the first tap
  // asks, the second uses it. A skipped question counts as skipped, never as right, and a new question comes.
  const skipPasses = useStore((st) => (sid ? st.students.find((x) => x.id === sid)?.skipTokens ?? 0 : 0));
  const [skipArmed, setSkipArmed] = useState(false);
  // V2: with no close button, Help is in the toolbox so a student can always reach their teacher.
  const [showHelp, setShowHelp] = useState(false);
  // Build Queue 291: the speaker reads the symbol sentence too, as the student has it so far.
  const sentenceRef = useRef('');
  const qKey = typed ? typed.id : prompt;
  // Build Queue 524: the teacher's hint for this question (its own, or its set's).
  const sets = useStore((st) => st.questionSets);
  const hint = useMemo(() => findHint(sets, prompt, typed?.id), [sets, prompt, typed?.id]);
  // One try per question, everywhere (Build Queue 209, her words 2026-10-15: "if a student answers a question
  // incorrectly ... they should NOT be allowed to select the correct answer from the options ... all answers should
  // lock if they got it wrong or right ... no money earned and no points collect"). Every pick locks every answer.
  const lockAfterWrong = true;
  const [wrongIndices, setWrongIndices] = useState<Set<number>>(new Set());
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showToolbox, setShowToolbox] = useState(false);
  const [showCalc, setShowCalc] = useState(false);
  const [showPad, setShowPad] = useState(false);
  const [highlightOn, setHighlightOn] = useState(false);
  const [marked, setMarked] = useState<Set<number>>(new Set());
  const [sizeIdx, setSizeIdx] = useState(() => {
    try { const n = Number(localStorage.getItem('question-text-size')); return n >= 0 && n < TEXT_SIZES.length ? n : 0; } catch { return 0; }
  });
  const scale = TEXT_SIZES[sizeIdx];
  const nextSize = () => {
    const n = (sizeIdx + 1) % TEXT_SIZES.length;
    setSizeIdx(n);
    try { localStorage.setItem('question-text-size', String(n)); } catch { /* private mode */ }
  };
  const toggleMark = (i: number) => setMarked((prev) => { const next = new Set(prev); if (next.has(i)) next.delete(i); else next.add(i); return next; });
  const advanceTimer = useRef<number | null>(null);
  const shownAt = useRef(Date.now());
  // Read first (Build Queue 241): for 3 seconds after a question appears the answers show as solid
  // tiles and taps do nothing, so students read before they pick. Report timing starts after it.
  const [reading, setReading] = useState(true);
  const [picFirst, setPicFirst] = useState(false);
  const picTimer = useRef<number | undefined>(undefined);
  const readTimer = useRef<number | null>(null);
  // The question log for the teacher's reports (2026-10-14): every answer tapped, the time taken and
  // how the question ended. A new prompt or leaving the screen closes the open entry.
  const qlog = useRef<{ prompt: string; answer: string; start: number; tries: string[]; done: boolean } | null>(null);
  const closeLog = (outcome: 'right' | 'skipped' | 'left') => {
    const q = qlog.current; if (!q || q.done) return;
    q.done = true;
    logQuestion({ at: new Date(q.start).toISOString(), game: currentGameName(whoLabel), prompt: q.prompt, answer: q.answer, tries: q.tries, ms: Date.now() - q.start, outcome });
  };

  // A fresh random answer order per question — teacher report: the
  // correct choice kept landing in the same authored-order slot (usually
  // the first one typed), so a student could learn "always pick A"
  // instead of reading the question. Keyed on `prompt`, same as the local
  // state reset below, so it doesn't reshuffle out from under the student
  // on a re-render while the same question is still showing (a wrong
  // pick, the toolbox opening, etc).
  const order = useMemo(() => {
    const o = choices.map((_, i) => i);
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [o[i], o[j]] = [o[j], o[i]];
    }
    return o;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qKey]);

  // A new question (different prompt) means fresh local state, even though
  // this is the same mounted component instance across the whole lockout/
  // round-transition flow.
  useEffect(() => {
    setWrongIndices(new Set());
    setFeedback(null);
    setAnsweredCorrectly(false);
    setShowExitConfirm(false);
    setMarked(new Set());
    setSkipArmed(false);
    const lead = imageUrl && typed?.kind !== 'symbol' ? PIC_FIRST_MS : 0;
    // Build Queue 596 (her words: "dont have a time out period before the question appears for the symbolic grammar
    // questions"): a symbol sentence is ready to answer right away.
    const readMs = typed?.kind === 'symbol' ? 0 : readLockMs(prompt, choices);
    // V2: the open question is saved on the student until it is answered, so leaving or reloading cannot drop it.
    answered.current = false;
    if (sid) savePendingQuestion(sid, { prompt, choices, correctIndex, imageUrl, imageAlt, typed, game: currentGameName(whoLabel) });
    shownAt.current = Date.now() + lead + readMs;
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    closeLog('skipped');
    qlog.current = { prompt, answer: choices[correctIndex] ?? '', start: Date.now() + lead + readMs, tries: [], done: false };
    setReading(readMs + lead > 0);
    setPicFirst(!!lead);
    if (picTimer.current) window.clearTimeout(picTimer.current);
    if (lead) picTimer.current = window.setTimeout(() => setPicFirst(false), lead);
    if (readTimer.current) window.clearTimeout(readTimer.current);
    readTimer.current = window.setTimeout(() => { setReading(false); const q = qlog.current; if (q && !q.done) q.start = Date.now(); shownAt.current = Date.now(); }, lead + readMs);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qKey]);

  useEffect(() => () => {
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    if (readTimer.current) window.clearTimeout(readTimer.current);
    if (picTimer.current) window.clearTimeout(picTimer.current);
    if (sid && !answered.current) logIntegrity(sid, 'left', { game: currentGameName(whoLabel), prompt });
    closeLog('left');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChoice = (i: number, said?: string) => {
    // Any answer already given locks the question: a later tap on the right answer never counts.
    if (answeredCorrectly || feedback === 'wrong' || reading || pause) return;
    const right = i === correctIndex;
    // V2: one answer per question; it is no longer open, and too fast or too many misses in a row pause the game.
    answered.current = true;
    if (sid) {
      clearPendingQuestion(sid);
      noteAnswer(sid, right, Date.now() - shownAt.current < FAST_AFTER_UNLOCK_MS, currentGameName(whoLabel), prompt);
    }
    if (qlog.current && !qlog.current.done) qlog.current.tries.push(said ?? choices[i] ?? String(i));
    // Build Queue 505: the answer counts toward how often this question comes back (missed ones come back more).
    recordAnswer(keyOfQuestion({ prompt, typed }), i === correctIndex, choices[i]);
    playAnswer(i === correctIndex);
    if (i === correctIndex) {
      closeLog('right');
      setAnsweredCorrectly(true);
      // Every right answer anywhere counts toward today's Daily Streak.
      recordStreakCorrect();
      // 771: and toward an open "Student picks the game" assignment.
      countCorrectAnywhere(`any:${keyOfQuestion({ prompt, typed })}`);
      setFeedback('correct');
      advanceTimer.current = window.setTimeout(() => onCorrectAnswer(), CORRECT_PAUSE_MS);
    } else {
      setWrongIndices((prev) => new Set(prev).add(i));
      setFeedback('wrong');
      onWrongAnswer?.(choices[i]);
      // V2 (plan section 7, rule 2): the right answer shows and is read aloud for 3 seconds, then the next question
      // comes by itself (this replaces Build Queue 263's "never show the right answer").
      if (!typed && choices[correctIndex]) speak(`The right answer is ${choices[correctIndex]}.`, ttsSettings, undefined, voice);
      if (onSkip) advanceTimer.current = window.setTimeout(() => onSkip(), SHOW_RIGHT_MS);
    }
  };

  const handleListen = () => {
    const optionLines = order
      .map((origIdx, i) => `Option ${LETTERS[i] ?? i + 1}, ${choices[origIdx]}.`)
      .join(' ');
    speak(typed ? `${prompt} ${sentenceRef.current}` : `${prompt} ${optionLines}`, ttsSettings, undefined, voice);
  };
  // Read aloud on its own when the game asks for it (storytelling games read by default).
  useEffect(() => {
    if (!autoRead) return;
    const t = window.setTimeout(handleListen, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRead, qKey]);

  const topBar = (
      <div
        style={compact ? { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 } : {
          height: 76,
          minHeight: 76,
          background: '#fff',
          borderBottom: '2px solid #F2E8D6',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 32px',
        }}
      >
        {teacherPreview ? <button
          type="button"
          aria-label="Close"
          title="Close"
          onClick={() => setShowExitConfirm(true)}
          style={{
            width: 44,
            height: 44,
            borderRadius: '50%',
            border: 'none',
            background: '#F5EFE3',
            color: '#6B6355',
            fontSize: 18,
            fontWeight: 700,
            cursor: 'pointer',
            flex: '0 0 auto',
          }}
        >
          ✕
        </button> : <span style={{ width: 44, flex: '0 0 auto' }} aria-hidden />}
        {playerName && <b style={{ fontSize: 20, fontWeight: 800, color: '#3A342A', marginLeft: 12, marginRight: 'auto', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '30vw' }}>{playerName}</b>}

        {topSlot ?? <ProgressPips done={done} total={total} />}

        <div style={{ position: 'relative', flex: '0 0 auto' }}>
          <button
            type="button"
            aria-label="Tools"
            title="Tools"
            onClick={() => setShowToolbox((v) => !v)}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: 'none',
              background: '#F5EFE3',
              color: '#2E7BB8',
              fontSize: 18,
              cursor: 'pointer',
            }}
          >
            {plain ? <span style={{ fontSize: 13, fontWeight: 800 }}>Tools</span> : '🧰'}
          </button>
          {showToolbox && (
            <div
              style={{
                position: 'absolute',
                top: 54,
                right: 0,
                width: 232,
                background: '#fff',
                borderRadius: 18,
                boxShadow: '0 12px 28px rgba(46,42,36,0.18)',
                padding: 12,
                display: 'grid',
                gridTemplateColumns: '1fr', // Build Queue 339 rule: five tools in one even column, never 2 + 2 + 1
                gap: 6,
                zIndex: 10,
              }}
            >
              {[
                { icon: '🧮', svg: TOOL_ICON.calc, label: 'Calculator', active: showCalc, onClick: () => { setShowCalc((v) => !v); setShowToolbox(false); } },
                { icon: '📝', svg: TOOL_ICON.pad, label: 'Scratchpad', active: showPad, onClick: () => { setShowPad((v) => !v); setShowToolbox(false); } },
                { icon: '🔤', svg: TOOL_ICON.size, label: `Text Size ${['A', 'A+', 'A++'][sizeIdx]}`, active: sizeIdx > 0, onClick: nextSize },
                { icon: '🖍️', svg: TOOL_ICON.mark, label: highlightOn ? 'Highlight: on' : 'Highlight', active: highlightOn, onClick: () => { setHighlightOn((v) => !v); setShowToolbox(false); } },
                // Pets v2 (her spec): "Questions set function needs to have a break in the tools".
                { icon: '🐾', svg: TOOL_ICON.rest, label: 'Take a break', active: false, onClick: () => { setShowToolbox(false); openCheckOnPet('break'); } },
                ...(sid ? [{ icon: '🙋', svg: TOOL_ICON.help, label: 'I need my teacher', active: false, onClick: () => { setShowToolbox(false); setShowHelp(true); } }] : []),
              ].map((tool) => (
                <button
                  key={tool.icon}
                  type="button"
                  onClick={tool.onClick}
                  aria-pressed={tool.active}
                  style={{
                    display: 'flex',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 14px',
                    minHeight: 52,
                    minWidth: 190,
                    borderRadius: 12,
                    border: tool.active ? '2px solid #2E7BB8' : '1px solid #F2E8D6',
                    background: tool.active ? '#E3F0FB' : '#FBF3E3',
                    color: '#3A342A',
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: 'pointer',
                    touchAction: 'manipulation',
                  }}
                >
                  {/* Build Queue 341 (her words: "tools need to have icons for what they are"): drawn icons, so they show in plain games too. */}
                  <span aria-hidden style={{ display: 'grid', placeItems: 'center', width: 30, height: 30, color: '#2E7BB8' }}>{tool.svg}</span>
                  {tool.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
  );

  // Build Queue 494: a symbol sentence puts the question text at the top of its right side, beside the symbol panel.
  const symbolTyped = typed?.kind === 'symbol';
  const promptRow = (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
            <p
              style={{
                margin: 0,
                flexGrow: 1,
                fontFamily: "'Baloo 2', sans-serif",
                fontWeight: 700,
                fontSize: (compact ? 24 : 34) * scale,
                lineHeight: 1.25,
                color: '#3A342A',
              }}
            >
              <HighlightableText text={prompt} active={highlightOn} marked={marked} onToggle={toggleMark} />
            </p>
            <button
              type="button"
              onClick={handleListen}
              style={{
                flex: '0 0 auto',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 18px',
                borderRadius: 999,
                background: '#F2F9FF',
                border: '2px solid #BFDDF5',
                color: '#2E7BB8',
                fontWeight: 700,
                fontSize: 15,
                cursor: 'pointer',
              }}
            >
              {plain ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" /><path d="M16.5 8.5a5 5 0 0 1 0 7" /></svg> : '🔊'} Listen
            </button>
          </div>
  );

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 200,
        background: compact ? 'transparent' : '#FFF6E9',
        pointerEvents: compact ? 'none' : undefined,
        fontFamily: "'Lexend', system-ui, sans-serif",
        display: 'flex',
        flexDirection: 'column',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {!compact && topBar}
      {/* Main content */}
      <div style={compact
        ? { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', padding: 'max(84px, env(safe-area-inset-top)) 16px 96px', overflow: 'auto', pointerEvents: 'none' }
        : { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 'clamp(10px, 2.5vh, 32px) 16px', overflow: 'auto' }}>
        <div
          style={compact ? {
            background: '#fff',
            maxWidth: 470,
            width: 'min(470px, 100%)',
            borderRadius: 24,
            border: '4px solid #F2E8D6',
            boxShadow: '0 16px 40px rgba(46,42,36,0.28)',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            pointerEvents: 'auto',
          } : {
            background: '#fff',
            maxWidth: symbolTyped ? 1240 : 760,
            width: '100%',
            borderRadius: 28,
            boxShadow: '0 20px 44px rgba(46,42,36,0.14)',
            // Build Queue 291: "never have scroll for questions": spacing shrinks with the screen height.
            padding: 'clamp(16px, 3.5vh, 44px) clamp(18px, 4vw, 52px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'clamp(10px, 2.2vh, 24px)',
          }}
        >
          {compact && topBar}
          {whoLabel && (
            <div style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 8, background: '#EFE4FF', border: '2px solid #C9B8FF', borderRadius: 999, padding: '4px 16px 4px 6px', fontWeight: 800, fontSize: 18, color: '#2B1452' }}>
              {whoIcon && <img src={whoIcon} alt="" style={{ width: 36, height: 36 }} />}
              {whoLabel}
            </div>
          )}
          {/* A symbol sentence shows its picture beside the symbol panel instead (Build Queue 502). */}
          {imageUrl && !symbolTyped && (
            <div
              style={{
                background: '#FBF3E3',
                border: '1px solid #F2E8D6',
                borderRadius: 20,
                padding: 16,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <ZoomableImage src={imageUrl} alt={imageAlt} maxHeight={150} />
            </div>
          )}

          {!symbolTyped && promptRow}

          {typed && (
            <div style={{ opacity: reading ? 0.55 : 1, transition: 'opacity 0.35s' }}>
              {typed.kind === 'symbol'
                ? <SymbolSentenceAnswer key={typed.id} q={typed} maxLevel={writerMaxLevel ?? 3} head={promptRow} onSentence={(t) => { sentenceRef.current = t; }} disabled={reading || answeredCorrectly || feedback === 'wrong'} tts={ttsSettings} onResult={(ok, said) => handleChoice(ok ? correctIndex : -2, said)} />
                : <MadLibAnswer key={typed.id} q={typed} disabled={reading || answeredCorrectly || feedback === 'wrong'} tts={ttsSettings} onResult={(ok, said) => handleChoice(ok ? correctIndex : -2, said)} />}
            </div>
          )}
          <div style={{ display: typed ? 'none' : 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
            {order.map((origIdx, i) => {
              const choice = choices[origIdx];
              const isWrong = wrongIndices.has(origIdx);
              const isCorrectPick = answeredCorrectly && origIdx === correctIndex;
              // After a wrong pick the right answer is shown (outlined, locked), so the student still learns it.
              // Build Queue 263: the right answer is never shown after a miss (no outline, no message).
              const showRight = feedback === 'wrong' && !typed && origIdx === correctIndex;
              const bg = reading ? '#F5EFE3' : isCorrectPick ? '#E7F7EE' : isWrong ? '#FDEBEA' : '#fff';
              const border = reading ? '#F5EFE3' : isCorrectPick || showRight ? '#8FD3AE' : isWrong ? '#F3B7B0' : '#F2E8D6';
              return (
                <button
                  key={origIdx}
                  type="button"
                  onClick={() => handleChoice(origIdx)}
                  aria-disabled={reading || undefined}
                  disabled={answeredCorrectly || feedback === 'wrong'}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: compact ? '12px 14px' : '18px 20px',
                    borderRadius: 20,
                    border: `2px solid ${border}`,
                    background: bg,
                    textAlign: 'left',
                    cursor: answeredCorrectly || feedback === 'wrong' || reading ? 'default' : 'pointer',
                    transition: 'background 0.35s, border-color 0.35s',
                    borderStyle: showRight ? 'dashed' : 'solid',
                    minHeight: 68,
                  }}
                >
                  <span
                    style={{
                      flex: '0 0 auto',
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      background: isCorrectPick ? '#1F6B45' : isWrong ? '#9C3A35' : '#F5EFE3',
                      color: isCorrectPick || isWrong ? '#fff' : '#3A342A',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: 17,
                    }}
                  >
                    {LETTERS[i] ?? i + 1}
                  </span>
                  <span style={{ fontSize: (compact ? 18 : 21) * scale, fontWeight: 600, color: '#3A342A' }}>{choice}</span>
                </button>
              );
            })}
          </div>

          {sid && onSkip && skipPasses > 0 && !feedback && !reading && !pause && (
            <button type="button" className="qs-skip-pass"
              onClick={() => {
                if (!skipArmed) { setSkipArmed(true); return; }
                const st = useStore.getState(); const me = st.students.find((x) => x.id === sid);
                if (!me || me.skipTokens <= 0) return;
                st.updateStudent(sid, { skipTokens: me.skipTokens - 1 });
                answered.current = true;
                clearPendingQuestion(sid);
                logIntegrity(sid, 'skipped', { game: currentGameName(whoLabel), prompt });
                closeLog('skipped');
                onSkip();
              }}
              style={{ alignSelf: 'center', minHeight: 48, padding: '0 22px', borderRadius: 999, border: '2px solid #C9B8FF', background: skipArmed ? '#EFE4FF' : '#fff', color: '#2B1452', fontWeight: 700, fontSize: 16, cursor: 'pointer', touchAction: 'manipulation' }}>
              {skipArmed ? `Tap again to use 1 Skip Pass (you have ${skipPasses})` : `Skip this question (${skipPasses} Skip Pass${skipPasses === 1 ? '' : 'es'})`}
            </button>
          )}
          {feedback && (
            <div
              style={{
                borderRadius: 16,
                padding: '14px 18px',
                fontWeight: 700,
                fontSize: 16,
                background: feedback === 'correct' ? '#E7F7EE' : '#FDEBEA',
                color: feedback === 'correct' ? '#1F6B45' : '#9C3A35',
              }}
            >
              {feedback === 'correct' ? `${plain ? '' : '✅ '}Correct! Nice work.` : (!typed && choices[correctIndex] ? `Not quite. The right answer is ${choices[correctIndex]}.` : 'Not quite. On to the next one.')}
            </div>
          )}

          {feedback === 'wrong' && (
            lockAfterWrong ? (
              <button
                type="button"
                onClick={onSkip ?? onExit}
                style={{
                  alignSelf: 'center',
                  minWidth: 220,
                  minHeight: 52,
                  borderRadius: 14,
                  border: 'none',
                  background: '#3E8FD0',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: 16,
                  cursor: 'pointer',
                }}
              >
                {plain ? 'Next question' : 'Next Question ▶'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSkip}
                style={{
                  alignSelf: 'center',
                  background: 'none',
                  border: 'none',
                  color: '#6B6355',
                  fontSize: 14,
                  fontWeight: 700,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: 8,
                  minHeight: 44,
                }}
              >
                🔀 Try a different question instead
              </button>
            )
          )}
        </div>
      </div>

      {showCalc && <Calculator onClose={() => setShowCalc(false)} />}
      {showPad && <Scratchpad onClose={() => setShowPad(false)} />}
      {highlightOn && (
        <div style={{ position: 'fixed', top: 104, left: '50%', transform: 'translateX(-50%)', zIndex: 204, display: 'flex', alignItems: 'center', gap: 8, background: '#FFF8D6', border: '2px solid #FFE14D', borderRadius: 999, padding: '4px 6px 4px 16px', fontWeight: 700, fontSize: 14, color: '#3A342A' }}>
          {plain ? '' : '🖍️ '}Tap words in the question to highlight them
          <button type="button" onClick={() => setHighlightOn(false)} style={{ minHeight: 40, borderRadius: 999, border: 'none', background: '#fff', padding: '0 14px', fontWeight: 700, cursor: 'pointer' }}>Done</button>
        </div>
      )}

      {/* Exit confirmation overlay */}
      {showExitConfirm && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 210,
            background: 'rgba(46,42,36,0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            style={{
              background: '#fff',
              maxWidth: 420,
              width: '100%',
              borderRadius: 24,
              padding: '32px 28px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: '50%',
                background: '#FDEBEA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
              }}
            >
              ⚠️
            </div>
            <h2 style={{ margin: 0, fontFamily: "'Baloo 2', sans-serif", fontSize: 22, color: '#3A342A' }}>Leave this question set?</h2>
            <p style={{ margin: 0, color: '#6B6355', fontSize: 15, lineHeight: 1.5 }}>
              Your progress so far is saved, but you'll exit the game for now.
            </p>
            <button
              type="button"
              onClick={() => setShowExitConfirm(false)}
              style={{
                width: '100%',
                minHeight: 48,
                borderRadius: 14,
                border: 'none',
                background: '#3E8FD0',
                color: '#fff',
                fontWeight: 700,
                fontSize: 16,
                cursor: 'pointer',
              }}
            >
              Keep Going
            </button>
            <button
              type="button"
              onClick={onExit}
              style={{
                background: 'none',
                border: 'none',
                color: '#6B6355',
                fontSize: 14,
                fontWeight: 600,
                textDecoration: 'underline',
                cursor: 'pointer',
                padding: 8,
              }}
            >
              Leave Anyway
            </button>
          </div>
        </div>
      )}
      {showHelp && sid && <HelpOverlay studentId={sid} aboveLock onClose={() => setShowHelp(false)} />}
      {pause && <SlowDown until={pause.until} why={pause.why} tts={ttsSettings} />}
      {hint && <HintCard text={hint} qKey={qKey} />}
      {picFirst && imageUrl && (
        <div className="qs-pic-first" role="img" aria-label={imageAlt || 'The picture for this question'}>
          <img src={imageUrl} alt="" />
        </div>
      )}
    </div>
  );
}

// V2 (Build Queue 986): the 30 second "let's slow down" break. It covers the question and cannot be closed.
function SlowDown({ until, why, tts }: { until: number; why: 'fast' | 'miss'; tts?: TTSSettings }) {
  const left = Math.max(0, Math.ceil((until - serverNow().getTime()) / 1000));
  const line = why === 'fast'
    ? "Let's slow down. Those answers came very fast. Take a breath, and read each question all the way through."
    : "Let's slow down. That was a tricky run. Take a breath. Your teacher knows, and you can keep going in a moment.";
  useEffect(() => { speak(line, tts); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="dialog" aria-modal="true" aria-label="Let's slow down" style={{ position: 'absolute', inset: 0, zIndex: 220, display: 'grid', placeItems: 'center', background: 'rgba(46,42,36,0.6)', padding: 20 }}>
      <div style={{ background: '#fff', borderRadius: 24, padding: '28px 32px', maxWidth: 460, textAlign: 'center', display: 'grid', gap: 14, justifyItems: 'center', fontFamily: "'Lexend', system-ui, sans-serif" }}>
        <h2 style={{ margin: 0, fontFamily: "'Baloo 2', sans-serif", fontSize: 28, color: '#3A342A' }}>Let's slow down</h2>
        <div className="breathe-circle" />
        <p style={{ margin: 0, fontSize: 18, color: '#3A342A', lineHeight: 1.45 }}>{line}</p>
        <b style={{ fontSize: 22, color: '#2E7BB8' }}>{left} seconds</b>
        <button type="button" onClick={() => speak(line, tts)} style={{ minHeight: 48, padding: '0 20px', borderRadius: 999, border: '2px solid #BFDDF5', background: '#F2F9FF', color: '#2E7BB8', fontWeight: 700, fontSize: 16 }}>🔊 Listen</button>
      </div>
    </div>
  );
}

// V2 (Build Queue 986): a question the student left (closed the game, reloaded, switched apps) comes back first, before
// the game's own question. One answer clears it either way.
function WithPending(props: QuestionScreenProps) {
  const sid = useStore((st) => (st.role === 'student' ? st.currentStudentId : null));
  const pending = usePendingQuestion(sid);
  const [first, setFirst] = useState<PendingQuestion | null>(() => {
    if (!pending) return null;
    const key = pending.typed ? pending.typed.id : pending.prompt;
    return key === (props.typed ? props.typed.id : props.prompt) ? null : pending;
  });
  if (!first) return <QuestionScreenInner {...props} />;
  const done = () => setFirst(null);
  return (
    <QuestionScreenInner {...props}
      prompt={first.prompt} choices={first.choices} correctIndex={first.correctIndex} imageUrl={first.imageUrl} imageAlt={first.imageAlt} typed={first.typed}
      whoLabel={first.game ? `Finish this question from ${first.game} first` : 'Finish this question first'}
      onCorrectAnswer={done} onSkip={done} onWrongAnswer={undefined} />
  );
}

// Play mode (Build Queue 645): while a game is open in Play mode, its question breaks do not ask anything; the game
// carries on as if the break were done (and payForAnswers pays nothing, see src/lib/learnPlay.tsx).
export default function QuestionScreen(props: QuestionScreenProps) {
  const [skip] = useState(() => !props.teacherPreview && playModeOn());
  const go = useRef(props.onCorrectAnswer); go.current = props.onCorrectAnswer;
  useEffect(() => { if (!skip) return; const t = window.setTimeout(() => go.current?.(), 300); return () => window.clearTimeout(t); }, [skip]);
  if (skip) return null;
  if (props.teacherPreview) return <QuestionScreenInner {...props} />;
  return <WithPending {...props} />;
}
