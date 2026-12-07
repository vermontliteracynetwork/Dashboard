import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store/store';
import QuestionScreen from '../../components/QuestionScreen';
import ReadAloud from '../../components/ReadAloud';
import type { Student, Subject, Task } from '../../types';
import {
  adaptiveReady, adaptiveRunOwner, answerRun, itemById, loadAdaptiveBank, newAdaptiveRun, nextRunItem,
  type AdaptiveRun,
} from '../../lib/adaptivePractice';
import type { PlacementItem } from '../../lib/mathPlacement';

// Build Queue 871: a Math Curriculum assignment run by the adaptive engine. It starts where the student's latest
// assessment put them, gets easier after a miss and harder after a right answer, and is done after the number of
// questions the teacher set. Only the first answer to each question counts, like every game; after a miss the
// question locks, the answer is not shown, and the next question comes (Build Queue 882: an easier one in that skill). Progress saves after every answer, so a closed
// iPad picks up at the same question.

export default function AdaptiveTask({ student, subject, task, onDone, onExit }: { student: Student; subject: Subject; task: Task; onDone: () => void; onExit: () => void }) {
  const cfg = task.adaptive!;
  const owner = adaptiveRunOwner(student.id, task.id);
  const saved = useStore((s) => s.styleLooks.find((r) => r.ownerId === owner)?.look as AdaptiveRun | undefined);
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  const finishAdaptiveTask = useStore((s) => s.finishAdaptiveTask);
  const [ready, setReady] = useState(adaptiveReady());
  const [run, setRun] = useState<AdaptiveRun | null>(saved && saved.log ? saved : null);
  const [item, setItem] = useState<PlacementItem | null>(null);
  const missed = useRef(false);
  const shown = useRef(Date.now());
  const total = Math.max(1, cfg.count);

  useEffect(() => { if (!ready) void loadAdaptiveBank().then(() => setReady(adaptiveReady())); }, [ready]);

  const save = (r: AdaptiveRun) => { setRun(r); mergeStyleRow(owner, r as unknown as Record<string, unknown>); };
  const pick = (r: AdaptiveRun) => {
    const it = nextRunItem(r, cfg.topics);
    missed.current = false; shown.current = Date.now(); setItem(it);
    if (it) save({ ...r, current: it.id });
  };

  // start (or pick up) the run once the questions are loaded
  useEffect(() => {
    if (!ready || item) return;
    const r = run && !run.finishedAt ? run : run?.finishedAt ? run : { ...newAdaptiveRun(student.id, cfg.from, cfg.start), title: task.title, count: total };
    if (r.finishedAt || r.answered >= total) { setRun(r); return; }
    const cur = r.current ? itemById(r.current) : null;
    if (cur) { setRun(r); shown.current = Date.now(); setItem(cur); } else pick(r);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const firstAnswer = (correct: boolean, given?: string) => {
    if (!run || !item || missed.current) return run;
    const r = answerRun(student.id, run, item, correct, { given: given ?? (correct ? item.answer : undefined), ms: Date.now() - shown.current });
    if (r.answered >= total) {
      const done = { ...r, finishedAt: new Date().toISOString() };
      save(done);
      finishAdaptiveTask(student.id, subject, task, done.right, done.answered, done.startedAt);
      return done;
    }
    save(r);
    return r;
  };

  if (!ready) return <div className="quiz-fullview"><div className="quiz-fullview-card content-well"><p>Getting your math questions ready...</p></div></div>;

  if (run && (run.finishedAt || run.answered >= total)) {
    const line = `You answered all ${run.answered} questions. You got ${run.right} right on the first try.`;
    return (
      <div className="quiz-fullview">
        <div className="quiz-fullview-card content-well stack" style={{ alignItems: 'center', textAlign: 'center', gap: 12 }}>
          <h2 style={{ margin: 0 }}>All done!</h2>
          <p style={{ margin: 0, fontSize: '1.2rem' }}>{line} <ReadAloud text={line} /></p>
          <button className="btn btn-primary btn-lg" onClick={onDone}>Back to my to-do list</button>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="quiz-fullview">
        <div className="quiz-fullview-card content-well stack" style={{ alignItems: 'center', textAlign: 'center', gap: 12 }}>
          <p style={{ margin: 0 }}>There are no more questions here right now. Ask your teacher!</p>
          <button className="btn btn-primary btn-lg" onClick={onExit}>Back to my to-do list</button>
        </div>
      </div>
    );
  }

  return (
    <QuestionScreen
      key={item.id}
      prompt={item.prompt}
      choices={item.choices ?? []}
      correctIndex={Math.max(0, (item.choices ?? []).indexOf(item.answer))}
      done={run?.answered ?? 0}
      total={total}
      imageUrl={item.image}
      imageAlt={item.imageAlt}
      ttsSettings={student.ttsSettings}
      topSlot={<span style={{ fontWeight: 700 }}>Question {Math.min(total, (run?.answered ?? 0) + 1)} of {total}</span>}
      onWrongAnswer={(given) => { if (!missed.current) { firstAnswer(false, given); missed.current = true; } }}
      onCorrectAnswer={() => {
        const r = missed.current ? run : firstAnswer(true);
        if (r && !r.finishedAt) pick(r);
      }}
      onSkip={() => { if (run) pick(run); }}
      onExit={onExit}
    />
  );
}
