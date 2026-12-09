import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import AvatarWithEmote from '../../components/AvatarWithEmote';
import TaskChecklist from '../../components/TaskChecklist';
import SubjectProgressBar from '../../components/SubjectProgressBar';
import ChatPanel from '../../components/ChatPanel';
import { nextRequiredTaskId } from '../../lib/taskOrder';
import { formatMoney, DEFAULT_TASK_REWARD_CENTS } from '../../lib/money';
import type { Subject, Task } from '../../types';
import { useScreenFrames } from '../../lib/screenShare';
import { useControlSender, type LiveControl, type Stroke } from '../../lib/liveControl';
import { useWatchBeacon } from '../../lib/liveWatch';
import { ScreenControl } from './math/PlacementLive';

// Build Queue 855 (her words: "live mode should always be an actual view of what the student is seeing"): the real
// picture of the student's screen, every 1.5 seconds, wherever they are in the app, with Freeze, Draw and Control
// (the same tools as the Math assessment live view). Their checklist sits beside it, and ticking a box there still
// marks the task done for them.
export default function StudentLiveView() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const students = useStore((s) => s.students);
  const rotations = useStore((s) => s.rotations);
  const progress = useStore((s) => s.progress);
  const studentStatus = useStore((s) => s.studentStatus);
  const marketplaceItems = useStore((s) => s.marketplaceItems);
  const completeTask = useStore((s) => s.completeTask);
  const uncompleteTask = useStore((s) => s.uncompleteTask);
  const [subject, setSubject] = useState<Subject>('math');
  const [showChat, setShowChat] = useState(false);
  const [overrideNotice, setOverrideNotice] = useState<string | null>(null);

  const student = students.find((s) => s.id === studentId);
  useWatchBeacon(student ? student.id : null);
  const frame = useScreenFrames(student ? student.id : null);
  const [frozen, setFrozen] = useState(false);
  const [note, setNote] = useState(''); // Build Queue 892
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [tap, setTap] = useState<LiveControl['tap']>();
  const [draft, setDraft] = useState<Stroke | null>(null);
  const ctl = useMemo<LiveControl>(() => ({ frozen, note: note.trim() || undefined, strokes: draft ? [...strokes, draft] : strokes, tap, at: new Date().toISOString() }), [frozen, note, strokes, draft, tap]);
  useControlSender(student ? student.id : null, ctl);

  if (!student) {
    return (
      <div className="app-shell">
        <TeacherNav />
        <div className="container">
          <p>Student not found.</p>
          <button className="btn" onClick={() => navigate('/teacher')}>← Back to Overview</button>
        </div>
      </div>
    );
  }

  const tasks = rotations[student.id]?.[subject] ?? [];
  const prog = progress[student.id]?.[subject];
  const status = studentStatus(student.id);
  const requiredId = prog ? nextRequiredTaskId(tasks, prog.completedTaskIds) : null;
  const activeTask = requiredId ? tasks.find((t) => t.id === requiredId) : null;

  // What completing this task actually hands the student — computed the
  // same way store.ts's completeTask grants it, so the confirmation below
  // tells the truth about what the student was just given.
  const describeReward = (task: Task): string => {
    const reward = task.reward ?? { type: 'money' as const };
    if (reward.type === 'marketplaceItem' && reward.itemId) {
      const item = marketplaceItems.find((it) => it.id === reward.itemId);
      return item ? `the "${item.name}" item` : 'a Marketplace item (it looks like it was since removed)';
    }
    if (reward.type === 'customItem') return `"${reward.customName || 'a special prize'}"`;
    if (reward.type === 'spin') return 'a bonus wheel spin';
    return formatMoney(task.rewardCents ?? DEFAULT_TASK_REWARD_CENTS);
  };

  // Overriding from here calls the exact same store action a student's own
  // "I did it" confirmation calls — same reward, same streak/badge credit,
  // same sync to the student's own to-do list. Nothing here is a special
  // teacher-only path; it's the identical completion, just triggered by
  // the teacher instead of the student.
  const overrideCheck = (task: Task) => {
    const rewardDesc = describeReward(task);
    completeTask(student.id, subject, task.id);
    setOverrideNotice(`Marked "${task.title}" done for ${student.name}. They were awarded ${rewardDesc}, same as if they'd finished it themselves.`);
    window.setTimeout(() => setOverrideNotice(null), 7000);
  };
  const overrideUncheck = (task: Task) => {
    uncompleteTask(student.id, subject, task.id);
    setOverrideNotice(null);
  };

  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <div className="space-between">
          <div className="row">
            <AvatarWithEmote student={student} size={48} readOnly />
            <h1 style={{ margin: 0 }}>{student.name}: Live View</h1>
          </div>
          <div className="row-wrap">
            <button className="btn btn-sm" onClick={() => setShowChat(true)}>Chat</button>
            <button className="btn btn-sm" onClick={() => navigate('/teacher')}>← Overview</button>
          </div>
        </div>
        {showChat && <ChatPanel studentId={student.id} role="teacher" onClose={() => setShowChat(false)} />}
        <div className="lv-screen">
          <ScreenControl
            frame={frame}
            frozen={frozen}
            note={note}
            setNote={setNote}
            setFrozen={setFrozen}
            strokes={strokes}
            setStrokes={setStrokes}
            setDraft={setDraft}
            onTap={(x, y) => setTap({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, x, y })}
            fallback={<p className="t-muted" style={{ margin: 0, padding: 24 }}>Waiting for {student.name}'s screen. It shows here when their iPad is open on the dashboard and signed in as {student.name}.</p>}
          />
        </div>

        <div className="chrome-frame row-wrap" style={{ padding: 14 }}>
          <strong>Status:</strong> {status.replace(/-/g, ' ')}
        </div>

        <div className="subject-tabs">
          <button className={`subject-tab-btn tab-math ${subject === 'math' ? 'active' : ''}`} onClick={() => setSubject('math')}>Math</button>
          <button className={`subject-tab-btn tab-literacy ${subject === 'literacy' ? 'active' : ''}`} onClick={() => setSubject('literacy')}>Literacy</button>
        </div>

        {!prog ? (
          <p style={{ opacity: 0.7 }}>{student.name} hasn't started this subject today.</p>
        ) : (
          <>
            <SubjectProgressBar done={prog.completedTaskIds.length} total={tasks.length} />
            {activeTask && (
              <p style={{ fontWeight: 700, textAlign: 'center' }}>Currently on: {activeTask.icon} {activeTask.title}</p>
            )}
            <p style={{ fontSize: '0.8rem', opacity: 0.75, margin: 0 }}>
              Tap any checkbox below to mark that activity done for {student.name} yourself. It counts exactly
              as if they'd finished it, reward and all, and shows up on their own to-do list right away.
            </p>
            {overrideNotice && (
              <div className="content-well" style={{ background: '#e8fff0', textAlign: 'center', fontWeight: 700, color: 'var(--success)' }}>
                {overrideNotice}
              </div>
            )}
            <TaskChecklist
              student={student}
              tasks={tasks}
              completedIds={prog.completedTaskIds}
              openedIds={new Set(tasks.map((t) => t.id))}
              onOpen={() => {}}
              onCheck={overrideCheck}
              onReopenLink={() => {}}
              onUncheck={overrideUncheck}
              skippedIds={new Set(prog.skippedTaskIds)}
              overrideMode
            />
          </>
        )}
      </div>
    </div>
  );
}
