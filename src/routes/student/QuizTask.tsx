import { useEffect, useMemo, useRef, useState } from 'react';
import { answerText, useQLog } from '../../lib/questionLog';
import { useStore } from '../../store/store';
import { readLockMs } from '../../lib/questionIntegrity';
import ReadAloud, { speak } from '../../components/ReadAloud';
import { isCloseEnoughAnswer } from '../../lib/answerMatch';
import SubjectProgressBar from '../../components/SubjectProgressBar';
import QuizThemePicker from '../../components/QuizThemePicker';
import SpeakAnswer from '../../components/SpeakAnswer';
import MadLibAnswer from '../../components/MadLibAnswer';
import SymbolSentenceAnswer from '../../components/SymbolSentenceAnswer';
import type { Student, Subject, Task, MatchingQuestion } from '../../types';
import ZoomableImage from '../../components/ZoomableImage';

interface Props {
  student: Student;
  subject: Subject;
  task: Task;
  onDone: () => void;
  onExit: () => void;
}

export function MatchingBoard({ q, onSolved }: { q: MatchingQuestion; onSolved: () => void }) {
  const [matched, setMatched] = useState<string[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const rightShuffled = useMemo(() => [...q.pairs].sort(() => Math.random() - 0.5), [q]);

  useEffect(() => {
    if (matched.length === q.pairs.length) onSolved();
  }, [matched, q.pairs.length, onSolved]);

  const tryMatch = (left: string, right: string) => {
    const correctRight = q.pairs.find((p) => p.left === left)?.right;
    if (correctRight === right) {
      setMatched((m) => [...m, left]);
      setSelectedLeft(null);
    } else {
      setShake(left);
      setTimeout(() => setShake(null), 500);
      setSelectedLeft(null);
    }
  };

  return (
    <div className="row-wrap" style={{ justifyContent: 'center', gap: 24 }}>
      <div className="stack">
        {q.pairs.map((p) => (
          <button
            key={p.left}
            className={`btn btn-sm ${matched.includes(p.left) ? 'btn-success' : selectedLeft === p.left ? 'btn-primary' : ''}`}
            disabled={matched.includes(p.left)}
            onClick={() => setSelectedLeft(p.left)}
            style={{ minWidth: 140, ...(shake === p.left ? { animation: 'none' } : {}) }}
          >
            {p.left}
          </button>
        ))}
      </div>
      <div className="stack">
        {rightShuffled.map((p) => (
          <button
            key={p.right}
            className="btn btn-sm btn-ghost"
            disabled={!selectedLeft || matched.some((m) => q.pairs.find((pp) => pp.left === m)?.right === p.right)}
            onClick={() => selectedLeft && tryMatch(selectedLeft, p.right)}
            style={{ minWidth: 140 }}
          >
            {p.right}
          </button>
        ))}
      </div>
    </div>
  );
}

// Full-screen, one-question-at-a-time quiz player. Picking an answer never
// silently jumps to the next question — it freezes on the current one,
// shows a clear right/wrong result, and waits for the student to tap the
// arrow. Only then is the answer actually recorded (a wrong one gets
// reinserted later in the queue so it comes back around to try again).
export default function QuizTask({ student, subject, task, onDone, onExit }: Props) {
  const ensureQuizState = useStore((s) => s.ensureQuizState);
  const submitQuizAnswer = useStore((s) => s.submitQuizAnswer);
  const progress = useStore((s) => s.progress);

  const [picked, setPicked] = useState<number | null>(null);
  const [fillValue, setFillValue] = useState('');
  const [usedWords, setUsedWords] = useState<string[]>([]);
  const [pendingCorrect, setPendingCorrect] = useState<boolean | null>(null); // null = this question not yet answered
  const [confirmExit, setConfirmExit] = useState(false);
  // Claudia's review: a double-tap/key-repeat on "Next Question" before
  // React commits the pendingCorrect reset could fire submitQuizAnswer
  // twice for the same question — harmless most of the time, but on the
  // LAST question it could hit the exact same finished-quiz reset path
  // the SubjectDashboard fix above addresses, this time with no dialog
  // involved at all. A simple reentrancy guard closes that off too.
  const submittingRef = useRef(false);

  useEffect(() => {
    ensureQuizState(student.id, subject, task);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  const state = progress[student.id]?.[subject]?.quizState?.[task.id];
  const questions = task.quiz?.questions ?? [];
  const total = questions.length;
  // V2 (Build Queue 986, plan section 7 rules 2 and 4): an answer is saved the moment it is tapped (leaving before Next
  // can no longer erase a miss). The answered question stays on screen until Next, and answers wait for the question
  // to be read first.
  const [frozenId, setFrozenId] = useState<string | null>(null);
  const activeId = frozenId ?? state?.remainingIds[0];
  const activeQ = questions.find((q) => q.id === activeId);
  const [reading, setReading] = useState(true);
  useEffect(() => {
    if (!activeQ) return;
    const words = [activeQ.prompt, ...(activeQ.kind === 'mc' ? activeQ.choices : [])].join(' ');
    const ms = activeQ.kind === 'symbol' ? 0 : readLockMs(words, []);
    setReading(ms > 0);
    const t = window.setTimeout(() => setReading(false), ms);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQ?.id]);
  // Every question for the teacher's Question reports (2026-10-14).
  const qlog = useQLog(`${task.title}`);
  useEffect(() => { if (activeQ) qlog.show(activeQ.prompt, answerText(activeQ as Parameters<typeof answerText>[0])); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQ?.id]);

  // A fresh random answer order each time a new question comes up —
  // default on (same as shuffleQuestions below), since without it the
  // correct choice tends to sit in the same authored-order slot (usually
  // the first one typed) every time, and a student learns "always pick A"
  // instead of reading the question. Memoized so it doesn't reshuffle out
  // from under the student mid-question.
  const shuffleAnswers = task.quiz?.shuffleAnswers ?? true;
  const mcOrder = useMemo(() => {
    if (!activeQ || activeQ.kind !== 'mc') return null;
    // Blank answer slots (an unused "(Optional)" tile left empty) should
    // never render as an empty, tappable button — new saves already strip
    // these, but this also protects any quiz saved before that existed.
    const order = activeQ.choices.map((_, i) => i).filter((i) => activeQ.choices[i].trim());
    if (!shuffleAnswers) return order;
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQ?.id, shuffleAnswers]);

  // A "Say it" answer the student confirmed (see SpeakAnswer). Declared up
  // here with the other hooks, before any early return.
  const overrideRef = useRef(false);

  if (!state) return null;

  if (!activeQ) {
    // Either there are truly no questions configured, or the queue points
    // at a question the teacher has since removed — either way, the
    // student must never be left staring at a dead end with no way out.
    const stuckOnStaleQuestion = state.remainingIds.length > 0;
    return (
      <div className="quiz-fullview">
        <div className="quiz-fullview-card content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          <p>
            {stuckOnStaleQuestion
              ? "This question isn't available anymore. Let's skip it."
              : 'This quiz has no questions yet. Ask your teacher!'}
          </p>
          {stuckOnStaleQuestion ? (
            <button
              className="btn btn-primary btn-lg"
              onClick={() => {
                try {
                  submitQuizAnswer(student.id, subject, task, state.remainingIds[0], true);
                } catch (err) {
                  console.error('submitQuizAnswer failed', err);
                }
              }}
            >
              ➡️ Skip and continue
            </button>
          ) : (
            <button className="btn btn-primary btn-lg" onClick={onDone}>I'm done!</button>
          )}
        </div>
      </div>
    );
  }

  const submitAnswer = (correct: boolean, overrideConfirmed = false, said?: string) => {
    if (pendingCorrect !== null || submittingRef.current) return;
    submittingRef.current = true;
    qlog.tap(said ?? (correct ? answerText(activeQ as Parameters<typeof answerText>[0]) || 'right' : 'wrong'), correct);
    setFrozenId(activeQ.id);
    setPendingCorrect(correct);
    try {
      submitQuizAnswer(student.id, subject, task, activeQ.id, correct, overrideConfirmed);
    } catch (err) {
      console.error('submitQuizAnswer failed', err);
    }
    submittingRef.current = false;
  };

  // Claudia's quiz-mode audit: the prompt was read-aloud-able but the
  // answer choices themselves never were — for a non/emerging-reader
  // student that means hearing the question but having no way to
  // independently pick a correct answer they can't decode. Reads every
  // choice/word-bank option in one pass (labeled A/B/C… so "pick A" makes
  // sense after hearing it) rather than adding a separate read-aloud
  // button on every single choice, which risked cramming/overflowing the
  // existing answer-grid layout.
  const readChoices = () => {
    if (activeQ.kind === 'mc' && mcOrder) {
      speak(mcOrder.map((idx, i) => `${String.fromCharCode(65 + i)}: ${activeQ.choices[idx]}`).join('. '), student.ttsSettings);
    } else if (activeQ.kind === 'fill' && activeQ.wordBank && activeQ.wordBank.length > 0) {
      speak(activeQ.wordBank.join('. '), student.ttsSettings);
    }
  };

  const goNext = () => {
    if (pendingCorrect === null) return;
    // The answer was already saved when it was tapped; Next only moves on.
    overrideRef.current = false;
    setFrozenId(null);
    setPendingCorrect(null);
    setPicked(null);
    setFillValue('');
    setUsedWords([]);
    const remaining = useStore.getState().progress[student.id]?.[subject]?.quizState?.[task.id]?.remainingIds;
    if (remaining && remaining.length === 0) onDone();
  };

  const remainingCount = state.remainingIds.length;
  const answered = pendingCorrect !== null;
  const doneCount = state.masteredIds.length;
  const quizTheme = student.quizTheme ?? 'standard';

  return (
    <div className={`quiz-fullview quiz-theme-${quizTheme}`}>
      {confirmExit && (
        <div className="overlay-backdrop" onClick={() => setConfirmExit(false)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 24, maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <h2 style={{ margin: 0 }}>Leave this quiz?</h2>
              <p style={{ margin: 0 }}>Your progress is saved. You can pick up right where you left off.</p>
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button className="btn btn-primary btn-lg" onClick={onExit}>Yes, go to my to-do list</button>
                <button className="btn btn-lg" onClick={() => setConfirmExit(false)}>Keep going</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="quiz-fullview-card stack">
        <div className="row space-between" style={{ alignItems: 'center' }}>
          <QuizThemePicker studentId={student.id} current={quizTheme} />
          <button className="btn btn-sm" style={{ minHeight: 44 }} aria-label="Exit quiz" onClick={() => setConfirmExit(true)}>
            ✕ Exit
          </button>
        </div>
        <SubjectProgressBar done={doneCount} total={total} />
        <div className="content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          <div className="row" style={{ justifyContent: 'center' }}>
            <h2 style={{ margin: 0 }}>{activeQ.prompt}</h2>
            <ReadAloud text={activeQ.prompt} settings={student.ttsSettings} />
          </div>
          {((activeQ.kind === 'mc' && mcOrder) || (activeQ.kind === 'fill' && activeQ.wordBank && activeQ.wordBank.length > 0)) && (
            <button type="button" className="btn btn-sm btn-blue" onClick={readChoices}>
              🔈 Read the choices
            </button>
          )}
          {activeQ.imageUrl && (
            <ZoomableImage src={activeQ.imageUrl} alt={activeQ.imageAlt} maxHeight={150} radius={10} />
          )}

          {/* Claudia's quiz-mode audit: white text on --success/--orange
              computes to ~2.3:1 contrast, well under WCAG AA's 4.5:1 — on
              exactly the two states a student needs to read instantly.
              Switched to --ink text (keeps the color-as-signal + icon
              pairing, only the text color changes) rather than touching
              the shared --success/--orange tokens or .btn-success, which
              are used for real buttons elsewhere in the app too. */}
          {pendingCorrect === true && (
            <div className="tag-pill" style={{ background: 'var(--success)', color: 'var(--ink)', fontSize: '1rem' }}>✅ Correct!</div>
          )}
          {pendingCorrect === false && (
            <div className="tag-pill" style={{ background: 'var(--orange)', color: 'var(--ink)', fontSize: '1rem' }}>
              💛 {(state.log.filter((l) => l.questionId === activeQ.id && !l.correct).length >= 1)
                ? "Not quite, that's okay, let's keep going!"
                : "Not quite, you'll see this one again"}
            </div>
          )}

          {activeQ.kind === 'mc' && mcOrder && (
            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              {mcOrder.map((origIdx) => (
                <button
                  key={origIdx}
                  className={`btn btn-lg ${picked === origIdx ? (origIdx === activeQ.correctIndex ? 'btn-success' : 'btn-danger') : ''}`}
                  disabled={answered || reading}
                  onClick={() => {
                    setPicked(origIdx);
                    submitAnswer(origIdx === activeQ.correctIndex, false, activeQ.choices[origIdx]);
                  }}
                >
                  {activeQ.choices[origIdx]}
                </button>
              ))}
            </div>
          )}

          {activeQ.kind === 'matching' && !answered && (
            // Keyed on the question id so a fresh matching question always
            // gets fresh local state — without this, moving from one
            // matching question to the next reused the same component
            // instance and could carry over an already-"solved" state,
            // silently skipping the new question.
            <MatchingBoard key={activeQ.id} q={activeQ} onSolved={() => submitAnswer(true)} />
          )}

          {activeQ.kind === 'speak' && (
            <SpeakAnswer key={activeQ.id} q={activeQ} disabled={answered || reading} onResult={(c, o) => submitAnswer(c, o)} />
          )}

          {activeQ.kind === 'symbol' && (
            <SymbolSentenceAnswer key={activeQ.id} q={activeQ} disabled={answered} tts={student.ttsSettings} onResult={(c, said) => submitAnswer(c, false, said)} />
          )}
          {activeQ.kind === 'madlib' && (
            <MadLibAnswer key={activeQ.id} q={activeQ} disabled={answered || reading} tts={student.ttsSettings} onResult={(c, said) => submitAnswer(c, false, said)} />
          )}

          {activeQ.kind === 'fill' && (
            <div className="stack" style={{ alignItems: 'center' }}>
              {activeQ.wordBank && activeQ.wordBank.length > 0 ? (
                <div className="row-wrap" style={{ justifyContent: 'center' }}>
                  {activeQ.wordBank.map((w) => (
                    <button
                      key={w}
                      className={`btn btn-lg ${usedWords.includes(w) ? (w.trim().toLowerCase() === activeQ.answer.trim().toLowerCase() ? 'btn-success' : 'btn-danger') : ''}`}
                      disabled={answered || reading}
                      onClick={() => {
                        setUsedWords([w]);
                        setFillValue(w);
                        submitAnswer(w.trim().toLowerCase() === activeQ.answer.trim().toLowerCase(), false, w);
                      }}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="stack" style={{ alignItems: 'center', gap: 4 }}>
                  {/* Claudia's quiz-mode audit: a placeholder alone is not
                      a label (it disappears once typing starts — WCAG
                      3.3.2) — a persistent visible label fixes it. */}
                  <label htmlFor="quiz-fill-answer" style={{ fontSize: '0.8rem', fontWeight: 700, opacity: 0.75 }}>Your answer</label>
                  <div className="row">
                  <input
                    id="quiz-fill-answer"
                    value={fillValue}
                    onChange={(e) => setFillValue(e.target.value)}
                    placeholder="Type your answer"
                    disabled={answered || reading}
                  />
                  <button
                    className="btn btn-primary"
                    disabled={answered || reading || !fillValue.trim()}
                    onClick={() => submitAnswer(isCloseEnoughAnswer(fillValue, activeQ.answer), false, fillValue)}
                  >
                    Check
                  </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {answered && (
            <button className="btn btn-primary btn-lg pulse-cta" onClick={goNext} style={{ marginTop: 8 }}>
              {/* V2: the answer is already saved, so the count here is what is left after it. */}
              {remainingCount === 0 ? 'Finish' : 'Next Question'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
