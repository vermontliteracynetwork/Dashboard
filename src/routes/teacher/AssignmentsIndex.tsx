import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import { ActivityLibraryBrowse, activityToTaskSnapshot, CreateActivityForm } from './ActivityLibrary';
import QuestionSetsManager from './QuestionSetsManager';
import { useSearchParams } from 'react-router-dom';

import GusBoardsPanel from './GusBoardsPanel';
const ConceptAssignmentPicker = lazy(() => import('./math/ConceptAssignmentPicker'));
import NewDailyPlanBuilder from './NewDailyPlanBuilder';
import { StudentPlanTabs } from './LessonPlanBuilder';
import { StylePortrait } from '../../style/StylePortrait';
import type { EditingPlan } from './NewDailyPlanBuilder';
import { formatDateLong, todayISO } from '../../lib/dates';
import { sortForDisplay } from '../../lib/taskOrder';
import { makeId } from '../../lib/id';
import { DEFAULT_TASK_REWARD_CENTS } from '../../lib/money';
import { TASK_TYPE_ICONS } from '../../types';
import type { Assignment, PlanTemplate, QuestionSet, Student, Subject, Task } from '../../types';

// Teacher only (Build Queue 779): loaded when the tab opens, so the big lesson list never ships with the rest of Academics.
const MathCurriculum = lazy(() => import('./math/MathCurriculum'));
type Section = 'assignments' | 'question-sets' | 'math';

interface AssignmentGroup {
  key: string;
  templateId: string;
  subject: Subject;
  startDate: string;
  endDate: string;
  mode: 'repeat' | 'span';
  rows: Assignment[]; // one row per assigned student
}

// One "Publish Plan" click creates one Assignment row per student — group
// those back together here so a plan shared with 5 students reads as one
// card, the way a real classroom LMS shows one assignment card per plan.
function groupAssignments(assignments: Assignment[]): AssignmentGroup[] {
  const map = new Map<string, AssignmentGroup>();
  for (const a of assignments) {
    const key = `${a.templateId}:${a.subject}:${a.startDate}:${a.endDate}:${a.mode}`;
    const existing = map.get(key);
    if (existing) existing.rows.push(a);
    else map.set(key, { key, templateId: a.templateId, subject: a.subject, startDate: a.startDate, endDate: a.endDate, mode: a.mode, rows: [a] });
  }
  return [...map.values()].sort((a, b) => (a.startDate < b.startDate ? 1 : a.startDate > b.startDate ? -1 : 0));
}

// A student should only ever have one row in a given group — this is a
// display-time safety net (the write path is idempotent, but this also
// protects against any duplicate rows already sitting in the database).
function uniqueRowsByStudent(rows: Assignment[]): Assignment[] {
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.studentId) ? false : (seen.add(r.studentId), true)));
}

type Filter = 'active' | 'upcoming' | 'past' | 'drafts' | 'all' | 'by-student' | 'deleted';

// What the full builder needs to reopen editing an existing draft or
// upcoming assignment, pre-filled exactly as it was.
interface EditRequest {
  editing: EditingPlan;
  name: string;
  startDate: string;
  endDate: string;
  mode: 'repeat' | 'span';
  selectedIds: string[];
}

function DraftCard({
  template,
  onEdit,
}: {
  template: PlanTemplate;
  onEdit: () => void;
}) {
  const students = useStore((s) => s.students);
  const duplicateTemplate = useStore((s) => s.duplicateTemplate);
  const deleteTemplate = useStore((s) => s.deleteTemplate);
  const addStudentToAssignment = useStore((s) => s.addStudentToAssignment);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [published, setPublished] = useState(false);

  // One-click publish with sensible defaults (today, every student,
  // repeats daily) — reuses this same template rather than duplicating
  // it. For anything more specific (a date range, only some students),
  // use Edit instead.
  const quickPublish = () => {
    const today = todayISO();
    students.forEach((st) => addStudentToAssignment(st.id, template.subject, template.id, today, today, 'repeat'));
    setPublished(true);
  };

  return (
    <div className="assignment-card" style={{ cursor: 'default' }}>
      <div className={`assignment-card-banner ${template.subject === 'math' ? 'banner-math' : 'banner-literacy'}`}>
        <span>{template.subject === 'math' ? '🔢 Math' : '📚 Literacy'}</span>
        <span className="tag-pill">📝 Draft</span>
      </div>
      <div className="assignment-card-body">
        <strong className="assignment-card-title">{template.name}</strong>
        <div className="assignment-card-meta">{template.activities.length} activities</div>
        <div className="row-wrap" style={{ marginTop: 8 }}>
          <button className="btn btn-sm" onClick={onEdit}>✏️ Edit</button>
          <button className="btn btn-sm btn-primary" disabled={students.length === 0} onClick={quickPublish}>🚀 Publish</button>
          <button className="btn btn-sm" onClick={() => duplicateTemplate(template.id)}>⧉ Duplicate</button>
          {confirmDelete ? (
            <>
              <button className="btn btn-sm btn-danger" onClick={() => deleteTemplate(template.id)}>Confirm delete</button>
              <button className="btn btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </>
          ) : (
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>🗑️</button>
          )}
        </div>
        {published && (
          <p style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 700, margin: '6px 0 0' }}>
            ✅ Published to {students.length} student{students.length === 1 ? '' : 's'} today.
          </p>
        )}
      </div>
    </div>
  );
}

function AssignmentCard({
  group,
  onOpen,
  onDelete,
}: {
  group: AssignmentGroup;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const planTemplates = useStore((s) => s.planTemplates);
  const students = useStore((s) => s.students);
  const progress = useStore((s) => s.progress);
  const duplicateTemplate = useStore((s) => s.duplicateTemplate);
  const template = planTemplates.find((t) => t.id === group.templateId);
  const today = todayISO();
  const isActiveToday = group.startDate <= today && today <= group.endDate;
  const isUpcoming = group.startDate > today;
  const isPast = group.endDate < today;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [duplicated, setDuplicated] = useState(false);

  const studentList = uniqueRowsByStudent(group.rows)
    .map((r) => students.find((s) => s.id === r.studentId))
    .filter((s): s is Student => !!s);

  const doneToday = studentList.filter((st) => {
    const p = progress[st.id]?.[group.subject];
    return p?.date === today && p.subjectComplete;
  }).length;

  return (
    <div className="assignment-card" style={{ cursor: 'default' }}>
      <div className={`assignment-card-banner ${group.subject === 'math' ? 'banner-math' : 'banner-literacy'}`}>
        <span>{group.subject === 'math' ? '🔢 Math' : '📚 Literacy'}</span>
        {isPast && <span className="tag-pill">Past</span>}
        {isUpcoming && <span className="tag-pill">✏️ Upcoming</span>}
      </div>
      <div className="assignment-card-body">
        <button className="assignment-card-title" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', font: 'inherit', cursor: 'pointer' }} onClick={onOpen}>
          <strong>{template?.name ?? '(deleted plan)'}</strong>
        </button>
        <div className="assignment-card-meta">
          {template?.activities.length ?? 0} activities · {group.mode === 'repeat' ? '🔁 Repeats daily' : '📌 One span'}
        </div>
        <div className="assignment-card-meta">
          {group.startDate === group.endDate
            ? formatDateLong(group.startDate)
            : `${formatDateLong(group.startDate)} → ${formatDateLong(group.endDate)}`}
        </div>
        <div className="assignment-card-students">
          {studentList.map((st) => (
            <span key={st.id} title={st.name}><StylePortrait studentId={st.id} size={28} /></span>
          ))}
          <span className="assignment-card-count">
            {studentList.length} student{studentList.length === 1 ? '' : 's'}
          </span>
        </div>
        {isActiveToday && studentList.length > 0 && (
          <div className="assignment-card-progress">
            <div className="assignment-card-progress-bar">
              <div style={{ width: `${(doneToday / studentList.length) * 100}%` }} />
            </div>
            <span>{doneToday}/{studentList.length} done today</span>
          </div>
        )}

        <div className="row-wrap" style={{ marginTop: 8 }}>
          <button className="btn btn-sm" onClick={onOpen}>{isPast ? '👁️ View' : '✏️ Edit'}</button>
          <button
            className="btn btn-sm"
            onClick={() => {
              if (template) duplicateTemplate(template.id);
              setDuplicated(true);
            }}
          >
            ⧉ Duplicate
          </button>
          {confirmDelete ? (
            <>
              <button className="btn btn-sm btn-danger" onClick={onDelete}>Confirm delete</button>
              <button className="btn btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </>
          ) : (
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmDelete(true)}>🗑️ Delete</button>
          )}
        </div>
        {duplicated && (
          <p style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 700, margin: '6px 0 0' }}>
            ✅ Duplicated to Drafts. Find it under the Drafts tab to customize and publish.
          </p>
        )}
      </div>
    </div>
  );
}

function DeletedAssignmentCard({ group, onRestore, onDeleteForever }: { group: AssignmentGroup; onRestore: () => void; onDeleteForever: () => void }) {
  const planTemplates = useStore((s) => s.planTemplates);
  const students = useStore((s) => s.students);
  const template = planTemplates.find((t) => t.id === group.templateId);
  const [confirmForever, setConfirmForever] = useState(false);

  const studentList = uniqueRowsByStudent(group.rows)
    .map((r) => students.find((s) => s.id === r.studentId))
    .filter((s): s is Student => !!s);

  return (
    <div className="assignment-card" style={{ cursor: 'default', opacity: 0.8 }}>
      <div className={`assignment-card-banner ${group.subject === 'math' ? 'banner-math' : 'banner-literacy'}`}>
        <span>{group.subject === 'math' ? '🔢 Math' : '📚 Literacy'}</span>
        <span className="tag-pill">🗑️ Deleted</span>
      </div>
      <div className="assignment-card-body">
        <strong className="assignment-card-title">{template?.name ?? '(deleted plan)'}</strong>
        <div className="assignment-card-meta">
          {group.startDate === group.endDate
            ? formatDateLong(group.startDate)
            : `${formatDateLong(group.startDate)} → ${formatDateLong(group.endDate)}`}
        </div>
        <div className="assignment-card-students">
          {studentList.map((st) => (
            <span key={st.id} title={st.name}><StylePortrait studentId={st.id} size={28} /></span>
          ))}
          <span className="assignment-card-count">
            {studentList.length} student{studentList.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="row-wrap" style={{ marginTop: 8 }}>
          <button className="btn btn-sm btn-primary" onClick={onRestore}>↩️ Restore</button>
          {confirmForever ? (
            <>
              <button className="btn btn-sm btn-danger" onClick={onDeleteForever}>Confirm: delete forever</button>
              <button className="btn btn-sm" onClick={() => setConfirmForever(false)}>Cancel</button>
            </>
          ) : (
            <button className="btn btn-sm btn-danger" onClick={() => setConfirmForever(true)}>🗑️ Delete forever</button>
          )}
        </div>
      </div>
    </div>
  );
}

function AssignmentDetailModal({
  group,
  onClose,
  onDelete,
}: {
  group: AssignmentGroup;
  onClose: () => void;
  onDelete: () => void;
}) {
  const planTemplates = useStore((s) => s.planTemplates);
  const students = useStore((s) => s.students);
  const addStudentToAssignment = useStore((s) => s.addStudentToAssignment);
  const template = planTemplates.find((t) => t.id === group.templateId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [republished, setRepublished] = useState(false);
  const today = todayISO();
  const isPast = group.endDate < today;

  const studentList = uniqueRowsByStudent(group.rows)
    .map((r) => students.find((s) => s.id === r.studentId))
    .filter((s): s is Student => !!s);
  const ordered = template ? sortForDisplay(template.activities) : [];

  // Reuses this same plan for today — the "run it again" path for a
  // completed assignment now that a past-published plan no longer falls
  // back into the Drafts tab to do this from.
  const republishForToday = () => {
    const targets = studentList.length > 0 ? studentList : students;
    targets.forEach((st) => addStudentToAssignment(st.id, group.subject, group.templateId, today, today, 'repeat'));
    setRepublished(true);
  };

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="overlay-panel chrome-frame" style={{ padding: 20, maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="space-between" style={{ marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>{group.subject === 'math' ? '🔢' : '📚'} {template?.name ?? '(deleted plan)'}</h3>
          <button className="btn btn-sm" onClick={onClose}>✕</button>
        </div>
        <div className="stack">
          <div className="content-well">
            📅{' '}
            {group.startDate === group.endDate
              ? formatDateLong(group.startDate)
              : `${formatDateLong(group.startDate)} → ${formatDateLong(group.endDate)}`}
            {' · '}
            {group.mode === 'repeat' ? '🔁 Repeats every day in this range' : '📌 One assignment, progress carries forward'}
          </div>

          <strong>Activities ({ordered.length})</strong>
          <div className="stack" style={{ gap: 4 }}>
            {ordered.length === 0 && <p style={{ opacity: 0.7, fontSize: '0.85rem' }}>No activities.</p>}
            {ordered.map((t) => (
              <div key={t.id} className="row" style={{ gap: 6, fontSize: '0.9rem' }}>
                <span className="tag-pill" style={{ fontSize: '0.65rem', minWidth: 22, textAlign: 'center' }}>
                  {t.order != null ? `#${t.order}` : '⇄'}
                </span>
                <span>{t.icon}</span>
                <span>{t.title || '(untitled)'}</span>
              </div>
            ))}
          </div>

          <strong>Assigned to</strong>
          <div className="row-wrap">
            {studentList.map((st) => (
              <span key={st.id} className="tag-pill"><StylePortrait studentId={st.id} size={24} /> {st.name}</span>
            ))}
          </div>

          {isPast && (
            <>
              <hr className="divider" />
              <div className="row-wrap" style={{ alignItems: 'center' }}>
                <button className="btn btn-sm btn-primary" onClick={republishForToday}>
                  🚀 Publish again for today
                </button>
                {republished && (
                  <span style={{ fontSize: '0.8rem', color: 'var(--success)', fontWeight: 700 }}>
                    ✅ Published to {studentList.length > 0 ? studentList.length : students.length} student
                    {(studentList.length > 0 ? studentList.length : students.length) === 1 ? '' : 's'} today.
                  </span>
                )}
              </div>
            </>
          )}

          <hr className="divider" />
          {confirmDelete ? (
            <div className="row-wrap">
              <span style={{ fontSize: '0.85rem' }}>Remove this assignment for everyone? (You can restore it later from the Deleted tab.)</span>
              <button className="btn btn-sm btn-danger" onClick={onDelete}>Yes, remove it</button>
              <button className="btn btn-sm" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </div>
          ) : (
            <button className="btn btn-sm btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setConfirmDelete(true)}>
              🗑️ Delete this assignment
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Reusable collapse/expand wrapper, same visual pattern ActivitiesPanel
// already uses (space-between header button, ▾/▸ caret) — direct teacher
// instruction: "activity library should be collapsable. in the same
// collapsable format, add a question set option" for the assignment
// builder's side panel.
function CollapsibleZone({
  title,
  count,
  defaultOpen = true,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="chrome-frame stack" style={{ padding: 14 }}>
      <button
        className="space-between"
        style={{ width: '100%', background: 'none', border: 'none', padding: 0, cursor: 'pointer', minHeight: 44 }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span style={{ fontWeight: 800, fontSize: '1rem' }}>
          {title}{typeof count === 'number' && count > 0 ? ` (${count})` : ''}
        </span>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="stack" style={{ marginTop: 10 }}>{children}</div>}
    </div>
  );
}

// Turns a saved Question Set directly into a plan Task — the fast path
// for assigning a set without going through full Activity authoring
// first. Quiz-kind sets become a 'quiz' task (so the existing
// GameplayModePicker in NewDailyPlanBuilder immediately offers the
// 3-mode completion logic below); drill-kind sets become a 'drill' task,
// which has no gameplay-mode concept.
function questionSetToTaskSnapshot(set: QuestionSet): Task {
  return {
    id: makeId(),
    title: set.name,
    icon: TASK_TYPE_ICONS[set.kind],
    type: set.kind,
    quiz: set.kind === 'quiz' ? { questions: set.questions } : undefined,
    drill: set.kind === 'drill' ? { cards: set.cards } : undefined,
    rewardCents: DEFAULT_TASK_REWARD_CENTS,
  };
}

// Build Queue 844 (her words: "let me add external links to assignments"): paste any website and add it to the plan
// as a link task. Sites that allow it can open inside the dashboard; the rest open in a new tab.
function LinkAdder({ onAdd }: { onAdd: (task: Task) => void }) {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [embed, setEmbed] = useState(false);
  const [msg, setMsg] = useState('');
  const clean = (() => { const u = url.trim(); if (!u) return ''; const full = /^https?:\/\//i.test(u) ? u : `https://${u}`; try { return new URL(full).toString(); } catch { return ''; } })();
  const add = () => {
    if (!clean) return;
    const name = title.trim() || new URL(clean).hostname.replace(/^www\./, '');
    onAdd({ id: makeId(), title: name, icon: TASK_TYPE_ICONS.link, type: 'link', link: { url: clean, ...(embed ? { embed: true } : {}) }, rewardCents: DEFAULT_TASK_REWARD_CENTS });
    setMsg(`Added "${name}".`); setUrl(''); setTitle(''); setEmbed(false);
  };
  return (
    <div className="stack" style={{ gap: 6 }}>
      <input placeholder="Paste a website address, like https://www.example.com" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} style={{ width: '100%' }} />
      <input placeholder="Name the students see (optional)" value={title} onChange={(e) => setTitle(e.target.value)} style={{ width: '100%' }} />
      <label className="row" style={{ gap: 6, fontSize: '0.85rem' }} title="Only some sites allow this. If the page shows blank for students, turn this off so it opens in a new tab.">
        <input type="checkbox" checked={embed} onChange={(e) => setEmbed(e.target.checked)} /> Open inside the dashboard (if the site allows it)
      </label>
      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        <button className="btn btn-sm btn-success" disabled={!clean} onClick={add}>Add link</button>
        {url.trim() && !clean && <span style={{ fontSize: '0.8rem', color: '#b3261e' }}>That does not look like a website address.</span>}
        {msg && <span role="status" style={{ fontSize: '0.8rem' }}>{msg}</span>}
      </div>
    </div>
  );
}

// The assignment builder's "insert a saved Question Set as an activity"
// panel — direct teacher instruction, same request that asked for the
// Activity Library panel next to it to be collapsible. Reuses the
// library-card visual language (compact grid, type-icon thumb, Add
// button) so the two panels read as one family rather than two designs.
//
// Question-set completion logic (direct teacher spec, "question sets can
// act as activities that are being assigned in three ways," saved here so
// it isn't only living in a commit message):
//   1. Specific native game (completionMode: 'specificGame' + nativeGameId)
//      — the set's questions surface only inside that one named game
//      (e.g. Bakery Match, Gas Pump), counting toward completion there.
//   2. Any gameplay (completionMode: 'anyGame') — the set's questions are
//      pooled across every question-consuming native game/asset in the
//      world; any correct answer toward this set counts, wherever the
//      student happens to answer it.
//   3. Quiz/Practice mode (completionMode: 'quizAll', the default/unset
//      value — today's ordinary behavior) — the student answers every
//      question in the set consecutively in the dedicated Quiz/Practice
//      screen, no native game involved.
// In every mode, a target question count can be set lower than the full
// set (completes after N questions) or higher (repeats through the set
// once exhausted) — see CompletionMode/targetQuestionCount in types.ts
// and gameplayAssignment.ts for the runtime mechanics. Picking the mode
// happens on the task itself once it's added to the plan (Gameplay Mode
// picker, shown under any quiz-type task that has real questions) — this
// panel's job is only to get the set onto the plan as a task in the
// first place.
function QuestionSetPicker({ subject, onAdd }: { subject: Subject; onAdd: (task: Task) => void }) {
  const questionSets = useStore((s) => s.questionSets);
  const [search, setSearch] = useState('');
  const searchLower = search.trim().toLowerCase();
  const sets = questionSets.filter((s) => {
    if (s.subject !== subject) return false;
    if (!searchLower) return true;
    return s.name.toLowerCase().includes(searchLower) || (s.description ?? '').toLowerCase().includes(searchLower);
  });

  return (
    <div className="stack">
      <input
        placeholder="🔍 Search question sets…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={{ width: '100%' }}
      />
      {sets.length === 0 ? (
        <p style={{ opacity: 0.7 }}>{search ? 'No question sets match your search.' : 'No saved question sets for this subject yet.'}</p>
      ) : (
        <div className="stack" style={{ gap: 6 }}>
          {sets.map((set) => (
            <div key={set.id} className="row" style={{ gap: 8, alignItems: 'center', border: '2px solid var(--content-border)', borderRadius: 10, padding: '6px 8px' }}>
              <span aria-hidden="true" style={{ fontSize: '1.1rem', flexShrink: 0 }}>{set.kind === 'quiz' ? '🧠' : '🗂️'}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="set-card-title" style={{ fontSize: '0.85rem' }}>{set.name}</div>
                <div className="set-card-meta">
                  {set.kind === 'quiz' ? `${set.questions.length} question(s)` : `${set.cards.length} card(s)`}
                </div>
              </div>
              <button className="btn btn-sm btn-success" style={{ flexShrink: 0 }} onClick={() => onAdd(questionSetToTaskSnapshot(set))}>
                Add
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Direct teacher instruction (2026-09-29): "activities and assignments...
// should be in one singular tab, not two of them, in a dashboard view" —
// Create Activity and the Activity Library (previously their own
// /teacher/activities screen) live here now, collapsed by default like
// Question Sets above, so the whole academic surface is genuinely one
// screen without dumping everything open at once.
function ActivitiesPanel() {
  const activityLibrary = useStore((s) => s.activityLibrary);
  const [open, setOpen] = useState(false);

  return (
    <div className="chrome-frame stack" style={{ padding: 14 }}>
      <button
        className="space-between"
        style={{ width: '100%', background: 'none', border: 'none', padding: 0, cursor: 'pointer', minHeight: 44 }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span style={{ fontWeight: 800, fontSize: '1rem' }}>
          Activities{activityLibrary.length > 0 ? ` (${activityLibrary.length})` : ''}
        </span>
        <span aria-hidden="true">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <div className="stack" style={{ marginTop: 10 }}>
          <p style={{ fontSize: '0.8rem', opacity: 0.7, margin: 0 }}>
            The activity shell around a Question Set — a game, video, or task type. Create one, or browse what's
            already built.
          </p>
          <CreateActivityForm />
          <ActivityLibraryBrowse />
        </div>
      )}
    </div>
  );
}

export default function AssignmentsIndex() {
  const assignments = useStore((s) => s.assignments);
  const activityLibrary = useStore((s) => s.activityLibrary);
  const questionSets = useStore((s) => s.questionSets);
  const planTemplates = useStore((s) => s.planTemplates);
  const students = useStore((s) => s.students);
  const deleteAssignment = useStore((s) => s.deleteAssignment);
  const softDeleteAssignment = useStore((s) => s.softDeleteAssignment);
  const restoreAssignment = useStore((s) => s.restoreAssignment);

  const [subject, setSubject] = useState<Subject>('math');
  const [creating, setCreating] = useState(false);
  const [planTasks, setPlanTasks] = useState<Task[]>([]);
  const [editRequest, setEditRequest] = useState<EditRequest | null>(null);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('active');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  // Tabs right under the title (her answer to 778, item 2): Assignments, Question sets, Math Curriculum.
  const [params, setParams] = useSearchParams();
  const section: Section = params.get('tab') === 'math' ? 'math' : params.get('tab') === 'question-sets' ? 'question-sets' : 'assignments';
  const setSection = (s: Section) => {
    const next = new URLSearchParams(params);
    if (s === 'assignments') next.delete('tab'); else next.set('tab', s);
    setParams(next, { replace: true });
  };

  const groups = useMemo(() => groupAssignments(assignments.filter((a) => !a.deletedAt)), [assignments]);
  const deletedGroups = useMemo(() => groupAssignments(assignments.filter((a) => !!a.deletedAt)), [assignments]);
  const detailGroup = groups.find((g) => g.key === detailKey) ?? null;
  const today = todayISO();
  const filteredGroups = groups.filter((g) => {
    if (filter === 'all' || filter === 'drafts' || filter === 'by-student' || filter === 'deleted') return filter === 'all';
    if (filter === 'active') return g.startDate <= today && today <= g.endDate;
    if (filter === 'upcoming') return g.startDate > today;
    return g.endDate < today;
  });
  const selectedStudent = students.find((st) => st.id === selectedStudentId) ?? null;

  // A template only counts as a "Draft" until the first time it's actually
  // published. Once it has any assignment record at all — active, upcoming,
  // or already past — it belongs in that tab, not back in Drafts, even
  // after its date window ends; "Draft" always means "never sent to a
  // student," the same as every other tool that has drafts. A published
  // plan is still reusable (see "🚀 Publish again" on a past assignment),
  // which covers the old "recycle it back to Drafts" use case without the
  // confusing double-listing.
  const everPublishedTemplateIds = new Set(groups.map((g) => g.templateId));
  const draftTemplates = planTemplates.filter((t) => !everPublishedTemplateIds.has(t.id));

  const closeBuilder = () => {
    setCreating(false);
    setEditRequest(null);
    setPlanTasks([]);
  };

  const startCreateNew = () => {
    setEditRequest(null);
    setPlanTasks([]);
    setCreating(true);
  };

  const startEditDraft = (template: PlanTemplate) => {
    setSubject(template.subject);
    setPlanTasks(template.activities.map((a) => ({ ...a, id: makeId() })));
    setEditRequest({
      editing: { templateId: template.id, rows: [] },
      name: template.name,
      startDate: today,
      endDate: today,
      mode: 'repeat',
      selectedIds: students.map((st) => st.id),
    });
    setCreating(true);
  };

  const startEditGroup = (group: AssignmentGroup) => {
    const template = planTemplates.find((t) => t.id === group.templateId);
    // Self-heals any duplicate rows for the same student found on this
    // group (e.g. from before addStudentToAssignment was made idempotent)
    // by deleting the extras now, so editing never re-creates them.
    const uniqueRows = uniqueRowsByStudent(group.rows);
    if (uniqueRows.length !== group.rows.length) {
      const keepIds = new Set(uniqueRows.map((r) => r.id));
      group.rows.filter((r) => !keepIds.has(r.id)).forEach((r) => deleteAssignment(r.id));
    }
    setSubject(group.subject);
    setPlanTasks((template?.activities ?? []).map((a) => ({ ...a, id: makeId() })));
    setEditRequest({
      editing: { templateId: group.templateId, rows: uniqueRows },
      name: template?.name ?? '',
      startDate: group.startDate,
      endDate: group.endDate,
      mode: group.mode,
      selectedIds: uniqueRows.map((r) => r.studentId),
    });
    setCreating(true);
  };

  if (creating) {
    return (
      <div className="app-shell">
        <TeacherNav />
        <div className="container stack">
          <div className="space-between">
            <h1>{editRequest ? 'Edit Assignment' : 'Create an Assignment'}</h1>
            <button className="btn btn-sm" onClick={closeBuilder}>← Back to Assignments</button>
          </div>

          <div className="subject-tabs">
            <button
              className={`subject-tab-btn tab-math ${subject === 'math' ? 'active' : ''}`}
              disabled={!!editRequest}
              onClick={() => setSubject('math')}
            >
              🔢 Math
            </button>
            <button
              className={`subject-tab-btn tab-literacy ${subject === 'literacy' ? 'active' : ''}`}
              disabled={!!editRequest}
              onClick={() => setSubject('literacy')}
            >
              📚 Literacy
            </button>
          </div>

          <div className="assignments-split">
            <div className="assignments-split-main">
              <NewDailyPlanBuilder
                key={editRequest?.editing.templateId ?? 'new'}
                subject={subject}
                tasks={planTasks}
                onTasksChange={setPlanTasks}
                editing={editRequest?.editing}
                initialName={editRequest?.name}
                initialStartDate={editRequest?.startDate}
                initialEndDate={editRequest?.endDate}
                initialMode={editRequest?.mode}
                initialSelectedIds={editRequest?.selectedIds}
                onSaved={closeBuilder}
              />
            </div>
            <div className="assignments-split-side stack">
              <CollapsibleZone title="Activity Library" count={activityLibrary.filter((a) => a.subject === subject).length} defaultOpen={false}>
                <ActivityLibraryBrowse
                  subject={subject}
                  compact
                  onAddActivity={(activityId) => {
                    const lib = activityLibrary.find((a) => a.id === activityId);
                    if (lib) setPlanTasks((prev) => [...prev, activityToTaskSnapshot(lib)]);
                  }}
                />
              </CollapsibleZone>
              <CollapsibleZone title="Question Sets" count={questionSets.filter((s) => s.subject === subject).length} defaultOpen={false}>
                <QuestionSetPicker subject={subject} onAdd={(task) => setPlanTasks((prev) => [...prev, task])} />
              </CollapsibleZone>
              <CollapsibleZone title="External link" defaultOpen={false}>
                <LinkAdder onAdd={(task) => setPlanTasks((prev) => [...prev, task])} />
              </CollapsibleZone>
              {subject === 'math' && (
                <CollapsibleZone title="From Math Curriculum concepts" defaultOpen={false}>
                  <Suspense fallback={<p style={{ opacity: 0.7 }}>Loading...</p>}>
                    <ConceptAssignmentPicker onAdd={(set) => setPlanTasks((prev) => [...prev, questionSetToTaskSnapshot(set)])} />
                  </Suspense>
                </CollapsibleZone>
              )}
            </div>
          </div>

          <details className="task-editor-more">
            <summary>Create a brand-new activity from scratch (most days you'll pick an existing one above)</summary>
            <div style={{ paddingTop: 12 }}>
              <CreateActivityForm subject={subject} />
            </div>
          </details>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <h1>Academics</h1>
        <div className="lp-tabs academics-section-tabs" role="tablist" aria-label="Academics sections">
          {([['assignments', 'Assignments'], ['question-sets', 'Question sets'], ['math', 'Math Curriculum']] as [Section, string][]).map(([s, label]) => (
            <button key={s} role="tab" aria-selected={section === s} className={`lp-tab-btn ${section === s ? 'active' : ''}`} onClick={() => setSection(s)}>
              {label}
            </button>
          ))}
        </div>

        {section === 'question-sets' && <QuestionSetsManager />}
        {section === 'math' && (
          <Suspense fallback={<p style={{ opacity: 0.7 }}>Loading the curriculum...</p>}>
            <MathCurriculum />
          </Suspense>
        )}

        {section === 'assignments' && (<>

        {/* Two different kinds of control living in one row read as one
            group otherwise: the first five filter this same grid, the
            last two swap the whole view for a different layout — split
            them so that difference is visible, not something a teacher
            discovers by clicking. */}
        <div className="space-between assignments-filter-row">
          <div className="lp-tabs">
            {(['active', 'upcoming', 'past', 'drafts', 'all'] as Filter[]).map((f) => (
              <button key={f} className={`lp-tab-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
                {f === 'active'
                  ? 'Active'
                  : f === 'upcoming'
                    ? 'Upcoming'
                    : f === 'past'
                      ? 'Past / Completed'
                      : f === 'drafts'
                        ? `Drafts (${draftTemplates.length})`
                        : 'All'}
              </button>
            ))}
          </div>
          <div className="lp-tabs">
            {(['by-student', 'deleted'] as Filter[]).map((f) => (
              <button key={f} className={`lp-tab-btn ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
                {f === 'by-student' ? 'By Student' : `Deleted (${deletedGroups.length})`}
              </button>
            ))}
          </div>
        </div>

        {filter === 'deleted' ? (
          <div className="assignment-card-grid">
            {deletedGroups.length === 0 ? (
              <p style={{ opacity: 0.7 }}>Nothing deleted right now.</p>
            ) : (
              deletedGroups.map((g) => (
                <DeletedAssignmentCard
                  key={g.key}
                  group={g}
                  onRestore={() => g.rows.forEach((r) => restoreAssignment(r.id))}
                  onDeleteForever={() => g.rows.forEach((r) => deleteAssignment(r.id))}
                />
              ))
            )}
          </div>
        ) : filter === 'by-student' ? (
          <>
            {students.length === 0 ? (
              <p style={{ opacity: 0.7 }}>No students yet. Add one from the Students page first.</p>
            ) : (
              <div className="row-wrap">
                {students.map((st) => (
                  <button
                    key={st.id}
                    className={`btn btn-sm ${selectedStudentId === st.id ? 'btn-primary' : ''}`}
                    onClick={() => setSelectedStudentId(st.id)}
                  >
                    <StylePortrait studentId={st.id} size={24} /> {st.name}
                  </button>
                ))}
              </div>
            )}
            {selectedStudent ? (
              <StudentPlanTabs studentId={selectedStudent.id} studentName={selectedStudent.name} />
            ) : (
              students.length > 0 && <p style={{ opacity: 0.7 }}>Pick a student above to see their plan.</p>
            )}
          </>
        ) : (
          <>
            <div className="assignment-card-grid">
              <button className="assignment-card assignment-card-create" onClick={startCreateNew}>
                <span style={{ fontSize: '2rem' }}>➕</span>
                <strong>Create Assignment</strong>
              </button>
              {filter === 'drafts'
                ? draftTemplates.map((t) => <DraftCard key={t.id} template={t} onEdit={() => startEditDraft(t)} />)
                : filteredGroups.map((g) => (
                    <AssignmentCard
                      key={g.key}
                      group={g}
                      onOpen={() => (g.endDate >= today ? startEditGroup(g) : setDetailKey(g.key))}
                      onDelete={() => g.rows.forEach((r) => softDeleteAssignment(r.id))}
                    />
                  ))}
            </div>

            {filter === 'drafts' && planTemplates.length === 0 && (
              <p style={{ opacity: 0.7 }}>
                No drafts yet. Save a plan as a draft from any student's Assignments page ("📜 History &amp; Drafts"),
                or build one here and use "💾 Save as Draft only" instead of publishing.
              </p>
            )}
            {filter !== 'drafts' && filteredGroups.length === 0 && (
              <p style={{ opacity: 0.7 }}>
                No {filter === 'all' ? '' : filter} assignments yet. Tap "➕ Create Assignment" to build one.
              </p>
            )}
          </>
        )}

        <ActivitiesPanel />
        <GusBoardsPanel />
        </>)}
      </div>

      {detailGroup && (
        <AssignmentDetailModal
          group={detailGroup}
          onClose={() => setDetailKey(null)}
          onDelete={() => {
            detailGroup.rows.forEach((r) => softDeleteAssignment(r.id));
            setDetailKey(null);
          }}
        />
      )}
    </div>
  );
}
