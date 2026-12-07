import { useState } from 'react';
import { useStore } from '../../store/store';
import { TaskEditor, activityToTaskSnapshot } from './ActivityLibrary';
import { todayISO, formatDateLong } from '../../lib/dates';
import { enforceFinalCheckLast } from '../../lib/taskOrder';
import { gameplayQuestionPool } from '../../lib/gameplayAssignment';
import { DEFAULT_TASK_REWARD_CENTS } from '../../lib/money';
import { makeAdaptiveTask } from '../../lib/adaptiveAssignment';
import { StylePortrait } from '../../style/StylePortrait';
import type { Assignment, CompletionMode, NativeGameId, Subject, Task, TaskRewardType } from '../../types';
import { NATIVE_GAME_LABELS } from '../../types';

// Direct teacher spec: a question-set-backed activity (Quiz or Native Game
// type) is completed one of three ways, decided here — at assignment time,
// not when the activity itself was created — never at authoring time:
// (1) inside one specific native game (the whole set, or a target count
// that repeats through the set once exhausted), (2) pooled across every
// native game/question-consuming asset in the world, or (3) the ordinary
// Quiz/Practice flow, answer every question consecutively. Only shown for
// a task that actually carries real questions — nothing to complete any
// other way for an empty or non-quiz activity.
function GameplayModePicker({ task, onChange }: { task: Task; onChange: (patch: Partial<Task>) => void }) {
  const pool = gameplayQuestionPool(task);
  const mode: CompletionMode = task.completionMode ?? 'quizAll';

  return (
    <div className="content-well stack" style={{ gap: 6, background: '#faf9ff' }}>
      <strong style={{ fontSize: '0.8rem' }}>How does completing this activity work?</strong>
      <label className="row" style={{ gap: 6, fontSize: '0.82rem' }}>
        <input type="radio" checked={mode === 'quizAll'} onChange={() => onChange({ completionMode: 'quizAll', nativeGameId: undefined, targetQuestionCount: undefined })} />
        Quiz / Practice mode — answer all {pool.length} question{pool.length === 1 ? '' : 's'} consecutively
      </label>
      <label className="row" style={{ gap: 6, fontSize: '0.82rem' }}>
        <input type="radio" checked={mode === 'specificGame'} onChange={() => onChange({ completionMode: 'specificGame' })} />
        Inside one specific native game
      </label>
      {mode === 'specificGame' && (
        <div className="row-wrap" style={{ gap: 8, marginLeft: 24 }}>
          <select value={task.nativeGameId ?? ''} onChange={(e) => onChange({ nativeGameId: (e.target.value || undefined) as NativeGameId | undefined })}>
            <option value="">Choose a game…</option>
            {(Object.keys(NATIVE_GAME_LABELS) as NativeGameId[]).map((id) => (
              <option key={id} value={id}>{NATIVE_GAME_LABELS[id]}</option>
            ))}
          </select>
          <label className="row" style={{ gap: 4, fontSize: '0.8rem' }}>
            Questions needed:
            <input
              type="number"
              min={1}
              style={{ width: 150 }}
              placeholder={`whole set (${pool.length})`}
              value={task.targetQuestionCount ?? ''}
              onChange={(e) => onChange({ targetQuestionCount: e.target.value ? Math.max(1, Number(e.target.value)) : undefined })}
            />
          </label>
        </div>
      )}
      <label className="row" style={{ gap: 6, fontSize: '0.82rem' }}>
        <input type="radio" checked={mode === 'anyGame'} onChange={() => onChange({ completionMode: 'anyGame', nativeGameId: undefined })} />
        Student picks the game: they see the Arcade and choose any game (every game keeps the same count going)
      </label>
      {mode === 'anyGame' && (
        <label className="row" style={{ gap: 4, fontSize: '0.8rem', marginLeft: 24 }}>
          Questions needed:
          <input
            type="number"
            min={1}
            style={{ width: 150 }}
            placeholder={`whole set (${pool.length})`}
            value={task.targetQuestionCount ?? ''}
            onChange={(e) => onChange({ targetQuestionCount: e.target.value ? Math.max(1, Number(e.target.value)) : undefined })}
          />
        </label>
      )}
      {(mode === 'specificGame' || mode === 'anyGame') && (
        <div className="row-wrap" style={{ gap: 8, marginLeft: 24, fontSize: '0.8rem', alignItems: 'center' }}>
          <span>Game settings for this assignment (students cannot change them):</span>
          <label className="row" style={{ gap: 4 }}>
            Rounds
            <input type="number" min={1} max={20} style={{ width: 120 }} placeholder="game's own" value={task.gameRounds ?? ''}
              onChange={(e) => onChange({ gameRounds: e.target.value ? Math.min(20, Math.max(1, Number(e.target.value))) : undefined })} />
          </label>
          <label className="row" style={{ gap: 4 }}>
            Questions per round
            <input type="number" min={1} max={10} style={{ width: 120 }} placeholder="game's own" value={task.gameQuestionsPerRound ?? ''}
              onChange={(e) => onChange({ gameQuestionsPerRound: e.target.value ? Math.min(10, Math.max(1, Number(e.target.value))) : undefined })} />
          </label>
          <label className="row" style={{ gap: 4 }}>
            Shape Dash: seconds between question breaks
            <input type="number" min={15} max={120} step={5} style={{ width: 70 }} placeholder="30" value={task.gameQuestionEverySeconds ?? ''}
              onChange={(e) => onChange({ gameQuestionEverySeconds: e.target.value ? Math.min(120, Math.max(15, Number(e.target.value))) : undefined })} />
          </label>
          <span style={{ opacity: 0.7 }}>Chess has no rounds; Shape Dash and Alchemy use questions per round only.</span>
        </div>
      )}
      {(mode === 'specificGame' || mode === 'anyGame') && (task.targetQuestionCount ?? pool.length) > pool.length && (
        <p style={{ fontSize: '0.75rem', opacity: 0.7, margin: 0 }}>
          That's more than the set has — questions will repeat until the target is reached.
        </p>
      )}
    </div>
  );
}

// Direct teacher instruction: "rewards should never be assigned during the
// creation of activities, but rather only when an assignment is being
// created" — this replaces the Reward section that used to live in
// ActivityLibrary.tsx's TaskEditor (Create Activity form). Same 4 reward
// types, same fields, just moved here so the decision happens at the
// moment an activity actually becomes part of a plan, not when the
// reusable library activity is authored.
function RewardPicker({ task, onChange }: { task: Task; onChange: (patch: Partial<Task>) => void }) {
  const marketplaceItems = useStore((s) => s.marketplaceItems);
  const rewardType: TaskRewardType = task.reward?.type ?? 'money';

  return (
    <div className="content-well row-wrap" style={{ gap: 12, alignItems: 'flex-end', background: '#faf9ff' }}>
      <div>
        <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Reward</label>
        <select
          value={rewardType}
          onChange={(e) => {
            const type = e.target.value as TaskRewardType;
            onChange({ reward: type === 'money' ? undefined : { type } });
          }}
        >
          <option value="money">Money</option>
          <option value="marketplaceItem">Marketplace item</option>
          <option value="customItem">Special item (not in Marketplace)</option>
          <option value="spin">Bonus wheel spin</option>
        </select>
      </div>

      {rewardType === 'money' && (
        <div>
          <label style={{ fontSize: '0.8rem' }}>Amount</label>
          <div className="row" style={{ gap: 4 }}>
            <span>$</span>
            <input
              type="number"
              min={0}
              step={0.25}
              style={{ width: 72 }}
              value={((task.rewardCents ?? DEFAULT_TASK_REWARD_CENTS) / 100).toFixed(2)}
              onChange={(e) => onChange({ rewardCents: Math.round(Math.max(0, parseFloat(e.target.value) || 0) * 100) })}
            />
          </div>
        </div>
      )}

      {rewardType === 'marketplaceItem' && (
        <div style={{ minWidth: 200 }}>
          <label style={{ fontSize: '0.8rem' }}>Which item</label>
          <select
            value={task.reward?.itemId ?? ''}
            onChange={(e) => onChange({ reward: { type: 'marketplaceItem', itemId: e.target.value } })}
          >
            <option value="">Choose an item…</option>
            {marketplaceItems.map((it) => (
              <option key={it.id} value={it.id}>{it.icon.startsWith('http') ? '' : it.icon} {it.name}</option>
            ))}
          </select>
        </div>
      )}

      {rewardType === 'customItem' && (
        <>
          <div>
            <label style={{ fontSize: '0.8rem' }}>Icon</label>
            <input
              style={{ width: 56 }}
              value={task.reward?.customIcon ?? '🎁'}
              onChange={(e) => onChange({ reward: { type: 'customItem', customName: task.reward?.customName, customIcon: e.target.value } })}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.8rem' }}>Prize name</label>
            <input
              style={{ width: 180 }}
              value={task.reward?.customName ?? ''}
              onChange={(e) => onChange({ reward: { type: 'customItem', customIcon: task.reward?.customIcon, customName: e.target.value } })}
              placeholder="e.g. Sit by the window"
            />
          </div>
        </>
      )}

      {rewardType === 'spin' && (
        <p style={{ fontSize: '0.78rem', opacity: 0.7, alignSelf: 'flex-end', margin: 0 }}>
          Finishing this activity unlocks a bonus spin on the daily wheel.
        </p>
      )}
    </div>
  );
}

function defaultPlanName(tasks: Task[]): string {
  const date = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const preview = tasks.slice(0, 2).map((t) => t.title || '(untitled)').join(', ');
  return preview ? `${date}: ${preview}${tasks.length > 2 ? '…' : ''}` : date;
}

// Passed in when this builder is editing an existing plan (a draft, or a
// not-yet-started assignment) instead of starting fresh — `rows` is that
// plan's current published Assignment rows (empty for a still-unpublished
// draft), used to reconcile the student roster and dates on save rather
// than always creating new ones.
export interface EditingPlan {
  templateId: string;
  rows: Assignment[];
}

interface Props {
  subject: Subject;
  tasks: Task[];
  onTasksChange: (tasks: Task[]) => void;
  editing?: EditingPlan;
  initialName?: string;
  initialStartDate?: string;
  initialEndDate?: string;
  initialMode?: 'repeat' | 'span';
  initialSelectedIds?: string[];
  onSaved?: () => void;
}

// Build a whole daily plan from scratch (not tied to any one student's
// existing plan) and assign the finished result to as many students as
// needed in one action — saves as a draft either way. The scratch `tasks`
// list is owned by the parent so the Activity Library's "Add to plan" flow
// can drop activities straight in here too. When `editing` is set, this is
// the SAME view used to edit an existing draft or upcoming assignment in
// place (full search/drag-drop/ordering/dates/audience), instead of a
// stripped-down editor — saving reconciles the existing plan/rows rather
// than creating duplicates.
export default function NewDailyPlanBuilder({
  subject,
  tasks,
  onTasksChange,
  editing,
  initialName,
  initialStartDate,
  initialEndDate,
  initialMode,
  initialSelectedIds,
  onSaved,
}: Props) {
  const students = useStore((s) => s.students);
  const [adaptiveN, setAdaptiveN] = useState(20);
  const activityLibrary = useStore((s) => s.activityLibrary);
  const addTemplate = useStore((s) => s.addTemplate);
  const updateTemplate = useStore((s) => s.updateTemplate);
  const publishAssignment = useStore((s) => s.publishAssignment);
  const updateAssignment = useStore((s) => s.updateAssignment);
  const addStudentToAssignment = useStore((s) => s.addStudentToAssignment);
  const deleteAssignment = useStore((s) => s.deleteAssignment);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  // Sharing a plan with everyone is the standard case; a teacher un-checks
  // a student here only when adding something differentiated for the rest.
  const [selectedIds, setSelectedIds] = useState<string[]>(() => initialSelectedIds ?? students.map((st) => st.id));
  const [name, setName] = useState(() => initialName ?? '');
  const [saved, setSaved] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState(() => initialStartDate ?? todayISO());
  const [endDate, setEndDate] = useState(() => initialEndDate ?? todayISO());
  const [mode] = useState<'repeat' | 'span'>(() => (initialMode === 'span' ? 'repeat' : initialMode ?? 'repeat'));

  const toggleStudent = (id: string) =>
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  // A Final Check must stay the last thing in the plan — enforced on every
  // change so a teacher never has to place it last by hand.
  const setTasks = (next: Task[]) => onTasksChange(enforceFinalCheckLast(next));

  const addFromLibrary = (activityId: string) => {
    const lib = activityLibrary.find((a) => a.id === activityId && a.subject === subject);
    if (lib) setTasks([...tasks, activityToTaskSnapshot(lib)]);
  };

  const searchMatches = search.trim()
    ? activityLibrary.filter((a) => a.subject === subject && a.title.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 8)
    : [];

  const resetForm = () => {
    onTasksChange([]);
    setName('');
    setSelectedIds(students.map((st) => st.id));
    setEditingTaskId(null);
    setStartDate(todayISO());
    setEndDate(todayISO());
  };

  const saveToBacklogOnly = () => {
    if (tasks.length === 0) return;
    const finalName = name.trim() || defaultPlanName(tasks);
    if (editing) {
      updateTemplate(editing.templateId, { name: finalName, subject, activities: tasks });
      setSaved(`Saved changes to "${finalName}".`);
      onSaved?.();
      return;
    }
    addTemplate(finalName, subject, tasks);
    setSaved(`Saved "${finalName}" as a draft.`);
    resetForm();
  };

  const publish = () => {
    if (tasks.length === 0 || selectedIds.length === 0) return;
    const finalName = name.trim() || defaultPlanName(tasks);
    const today = todayISO();
    const activeNow = startDate <= today && today <= endDate;
    const range = startDate === endDate ? `on ${formatDateLong(startDate)}` : `from ${formatDateLong(startDate)} to ${formatDateLong(endDate)}`;

    if (editing) {
      updateTemplate(editing.templateId, { name: finalName, subject, activities: tasks });
      const remaining = new Map(editing.rows.map((r) => [r.studentId, r]));
      selectedIds.forEach((studentId) => {
        const existingRow = remaining.get(studentId);
        if (existingRow) {
          updateAssignment(existingRow.id, { startDate, endDate, mode });
          remaining.delete(studentId);
        } else {
          addStudentToAssignment(studentId, subject, editing.templateId, startDate, endDate, mode);
        }
      });
      remaining.forEach((row) => deleteAssignment(row.id));
      setSaved(
        `Saved changes to "${finalName}", assigned to ${selectedIds.length} student${selectedIds.length === 1 ? '' : 's'} ${range}` +
          (activeNow ? '. It\'s live now.' : '. It will load automatically when the window opens.'),
      );
      onSaved?.();
      return;
    }

    publishAssignment(selectedIds, subject, tasks, finalName, startDate, endDate, mode);
    setSaved(
      `Published "${finalName}" to ${selectedIds.length} student${selectedIds.length === 1 ? '' : 's'} ${range}` +
        (activeNow ? '. It\'s live now.' : '. It will load automatically when the window opens.'),
    );
    resetForm();
  };

  return (
    <div className="zone zone-newplan stack">
      <div className="zone-header-bar">{editing ? 'Edit Assignment' : 'Build a New Daily Plan'}</div>
      <div style={{ padding: 14 }} className="stack">
        <p style={{ fontSize: '0.8rem', opacity: 0.75, margin: 0 }}>
          Search and add {subject === 'math' ? 'Math' : 'Literacy'} activities below, or drag them in from the
          Library on the right, then assign the finished plan to any student(s) at once.
        </p>

        <div style={{ position: 'relative' }}>
          <input
            placeholder={`Search ${subject === 'math' ? 'Math' : 'Literacy'} activities to add…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%' }}
          />
          {searchMatches.length > 0 && (
            <div className="search-add-dropdown">
              {searchMatches.map((a) => (
                <button
                  key={a.id}
                  className="search-add-row"
                  onClick={() => {
                    addFromLibrary(a.id);
                    setSearch('');
                  }}
                >
                  <span>{a.icon}</span>
                  <span style={{ flex: 1, textAlign: 'left' }}>{a.title || '(untitled)'}</span>
                  <span className="tag-pill" style={{ fontSize: '0.65rem' }}>Add</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {subject === 'math' && (
          // Build Queue 874 (her words: "update the create an assignment so its eaasy for me to add the adaptive engine
          // assignment component"): one click adds an adaptive Math Curriculum card, starting at each student's latest
          // assessment level. The Adaptive Math Curriculum box on the right has the rest (concepts, start).
          <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '8px 0', padding: '8px 10px', border: '1px solid var(--content-border)', borderRadius: 10 }}>
            <strong style={{ fontSize: '0.85rem' }}>Adaptive math</strong>
            <label className="row" style={{ gap: 6, alignItems: 'center', fontSize: '0.85rem' }}>
              <input type="number" min={1} max={100} value={adaptiveN} onChange={(e) => setAdaptiveN(Number(e.target.value))} style={{ width: 64 }} aria-label="Number of questions" /> questions
            </label>
            <button type="button" className="btn btn-sm btn-success" onClick={() => setTasks([...tasks, makeAdaptiveTask(adaptiveN)])}
              title="Bridges and IM questions picked one at a time by the adaptive engine, starting at each student's latest assessment level. Change the start or keep to some concepts in the Adaptive Math Curriculum box on the right.">
              Add adaptive math
            </button>
            <span style={{ fontSize: '0.75rem', opacity: 0.7 }}>Starts at each student's latest assessment level</span>
          </div>
        )}

        <div
          className={`plan-list ${dragOver ? 'plan-list-drag-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const activityId = e.dataTransfer.getData('text/plain');
            addFromLibrary(activityId);
          }}
        >
          {tasks.length === 0 ? (
            <p className="plan-list-empty">
              No activities yet. Search above, or drag a {subject === 'math' ? 'Math' : 'Literacy'} card in from the Library.
            </p>
          ) : (
            tasks.map((t, i) => (
              <div key={t.id} className="plan-list-item">
                <div className="plan-list-row">
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={t.order ?? ''}
                    placeholder="-"
                    title="Order (blank = free choice)"
                    className="plan-order-input"
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^0-9]/g, '');
                      const order = digits ? parseInt(digits, 10) : undefined;
                      setTasks(tasks.map((x) => (x.id === t.id ? { ...x, order } : x)));
                    }}
                  />
                  <span className="plan-list-icon">{t.icon}</span>
                  <span className="plan-list-title">{t.title || '(untitled)'}</span>
                  <div className="row-wrap" style={{ gap: 4 }}>
                    <button
                      className={`btn btn-sm ${t.required ? 'btn-danger' : ''}`}
                      title={t.required ? 'Required, cannot be skipped with a Skip Pass' : 'Mark required (cannot be skipped)'}
                      onClick={() => setTasks(tasks.map((x) => (x.id === t.id ? { ...x, required: !x.required } : x)))}
                    >
                      {t.required ? 'Required' : 'Optional'}
                    </button>
                    <button className="btn btn-sm" disabled={i === 0} onClick={() => {
                      const next = [...tasks];
                      [next[i - 1], next[i]] = [next[i], next[i - 1]];
                      setTasks(next);
                    }}>
                      
                    </button>
                    <button className="btn btn-sm" disabled={i === tasks.length - 1} onClick={() => {
                      const next = [...tasks];
                      [next[i + 1], next[i]] = [next[i], next[i + 1]];
                      setTasks(next);
                    }}>
                      
                    </button>
                    {!t.adaptive && (
                      <button className="btn btn-sm" onClick={() => setEditingTaskId(editingTaskId === t.id ? null : t.id)}>
                        {editingTaskId === t.id ? '✕' : 'Edit'}
                      </button>
                    )}
                    <button className="btn btn-sm btn-danger" onClick={() => setTasks(tasks.filter((x) => x.id !== t.id))}>
                      
                    </button>
                  </div>
                </div>
                {editingTaskId === t.id && (
                  <div style={{ padding: '0 12px 12px' }}>
                    <TaskEditor
                      initial={t}
                      subject={subject}
                      onSave={(nt) => {
                        setTasks(tasks.map((x) => (x.id === t.id ? nt : x)));
                        setEditingTaskId(null);
                      }}
                      onCancel={() => setEditingTaskId(null)}
                    />
                  </div>
                )}
                {t.adaptive && (
                  // Build Queue 871: an adaptive Math Curriculum assignment
                  <div className="row" style={{ padding: '0 12px 12px', gap: 10, alignItems: 'center', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                    <span title="The adaptive engine picks each question: easier after a miss, harder after a right answer.">Adaptive Math Curriculum ⓘ</span>
                    <label className="row" style={{ gap: 6, alignItems: 'center' }}>Questions
                      <input type="number" min={1} max={100} style={{ width: 64 }} value={t.adaptive.count}
                        onChange={(e) => { const count = Math.max(1, Math.min(100, Number(e.target.value) || 1)); setTasks(tasks.map((x) => (x.id === t.id && x.adaptive ? { ...x, adaptive: { ...x.adaptive, count } } : x))); }} />
                    </label>
                    <select value={t.adaptive.from} onChange={(e) => { const from = e.target.value as 'assessment' | 'current'; setTasks(tasks.map((x) => (x.id === t.id && x.adaptive ? { ...x, adaptive: { ...x.adaptive, from } } : x))); }}>
                      <option value="assessment">Start at the latest assessment level</option>
                      <option value="current">Start where everyday practice has them</option>
                    </select>
                    {t.adaptive.topics?.length ? <span style={{ opacity: 0.7 }}>{t.adaptive.topics.length} topics</span> : <span style={{ opacity: 0.7 }}>Whole curriculum</span>}
                  </div>
                )}
                {(t.type === 'quiz' || t.type === 'platformer') && gameplayQuestionPool(t).length > 0 && (
                  <div style={{ padding: '0 12px 12px' }}>
                    <GameplayModePicker
                      task={t}
                      onChange={(patch) => setTasks(tasks.map((x) => (x.id === t.id ? { ...x, ...patch } : x)))}
                    />
                  </div>
                )}
                <div style={{ padding: '0 12px 12px' }}>
                  <RewardPicker
                    task={t}
                    onChange={(patch) => setTasks(tasks.map((x) => (x.id === t.id ? { ...x, ...patch } : x)))}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <div className="content-well stack" style={{ background: '#faf9ff' }}>
            <div>
              <label>Plan name (optional, auto-named if left blank)</label>
              <input style={{ width: '100%' }} value={name} onChange={(e) => setName(e.target.value)} placeholder={defaultPlanName(tasks)} />
            </div>

            <div className="content-well" style={{ background: 'var(--yellow)', textAlign: 'center', fontWeight: 800 }}>
              Planning for: {startDate === endDate ? formatDateLong(startDate) : `${formatDateLong(startDate)} → ${formatDateLong(endDate)}`}
              {startDate === todayISO() && endDate === todayISO() && ' (today)'}
            </div>

            <div className="row-wrap" style={{ alignItems: 'flex-end' }}>
              <div>
                <label>Start date (first day this plan is active)</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (e.target.value > endDate) setEndDate(e.target.value);
                  }}
                />
              </div>
              <div>
                <label>End date (last day, same as start for a single day)</label>
                <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
              {(startDate !== todayISO() || endDate !== todayISO()) && (
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setStartDate(todayISO());
                    setEndDate(todayISO());
                  }}
                >
                  ↺ Reset to today ({formatDateLong(todayISO())})
                </button>
              )}
            </div>

            {/* Build Queue 841 (her words: "they shouldnt roll over unless they restart each day"): one kind only */}
            {endDate > startDate && (
              <p style={{ fontSize: '0.85rem', margin: 0 }}>Over this range it starts fresh every day. Unfinished work never carries over to the next day.</p>
            )}

            <strong style={{ fontSize: '0.85rem' }}>Assign to:</strong>
            {students.length === 0 ? (
              <p style={{ fontSize: '0.85rem', opacity: 0.7 }}>No students yet. You can still save this as a draft.</p>
            ) : (
              <div className="row-wrap">
                {students.map((st) => (
                  <label key={st.id} className="row" style={{ gap: 4, fontWeight: 700 }}>
                    <input type="checkbox" checked={selectedIds.includes(st.id)} onChange={() => toggleStudent(st.id)} />
                    <StylePortrait studentId={st.id} size={24} /> {st.name}
                  </label>
                ))}
              </div>
            )}

            <div className="row-wrap" style={{ alignItems: 'center' }}>
              <button className="btn" disabled={tasks.length === 0} onClick={saveToBacklogOnly}>
                Save
              </button>
              <button className="btn btn-primary btn-lg" disabled={tasks.length === 0 || selectedIds.length === 0} onClick={publish}>
                Publish
              </button>
              {tasks.length === 0 && (
                <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Add at least one activity above to publish</span>
              )}
              {tasks.length > 0 && selectedIds.length === 0 && (
                <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>Pick at least one student above to publish</span>
              )}
            </div>
        </div>

        {saved && <p style={{ fontSize: '0.85rem', color: 'var(--success)', fontWeight: 700 }}>{saved}</p>}
      </div>
    </div>
  );
}
