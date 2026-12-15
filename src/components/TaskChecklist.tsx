import { useState } from 'react';
import { speak } from './ReadAloud';
import StepGuide from './StepGuide';
import { getTaskSteps } from '../lib/steps';
import { isTaskLocked, nextRequiredTaskId, sortForDisplay, taskDisplayTitle } from '../lib/taskOrder';
import type { Student, Task } from '../types';
import { Icon } from './Icon';

interface Props {
  student: Student;
  tasks: Task[];
  completedIds: string[];
  openedIds: Set<string>; // tasks the student has actually opened — required before the check can be pressed
  onOpen: (taskId: string) => void;
  onCheck: (task: Task) => void;
  onReopenLink: (task: Task) => void; // "Not yet" on a link's confirm dialog: close the old tab, open a fresh one
  onUncheck: (task: Task) => void;
  // Skip Pass (all three optional — omit to hide the feature entirely, e.g.
  // on the teacher's read-only Live View): which tasks were crossed off
  // with a pass rather than actually done, how many the student has left,
  // and what to call when they use one.
  skippedIds?: Set<string>;
  skipTokens?: number;
  onSkip?: (task: Task) => void;
  // Teacher Live View override: every activity (not just links/the
  // platformer) can be checked off directly from the checkbox, and the
  // confirm dialog copy speaks to the teacher instead of the student —
  // used nowhere else, since a student always finishes an activity
  // through its own screen.
  overrideMode?: boolean;
}

export default function TaskChecklist({
  student,
  tasks,
  completedIds,
  openedIds,
  onOpen,
  onCheck,
  onReopenLink,
  onUncheck,
  skippedIds,
  skipTokens,
  onSkip,
  overrideMode,
}: Props) {
  const [stepsForTaskId, setStepsForTaskId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [uncheckingId, setUncheckingId] = useState<string | null>(null);
  const [skipConfirmId, setSkipConfirmId] = useState<string | null>(null);
  const stepsTask = tasks.find((t) => t.id === stepsForTaskId) ?? null;
  const confirmingTask = tasks.find((t) => t.id === confirmingId) ?? null;
  const uncheckingTask = tasks.find((t) => t.id === uncheckingId) ?? null;
  const skipConfirmTask = tasks.find((t) => t.id === skipConfirmId) ?? null;
  const nextRequiredId = nextRequiredTaskId(tasks, completedIds);
  const ordered = sortForDisplay(tasks);

  return (
    <div className="task-checklist">
      {stepsTask && (
        <div className="overlay-backdrop" onClick={() => setStepsForTaskId(null)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 20 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack">
              <StepGuide steps={getTaskSteps(stepsTask)} title={`How to do "${stepsTask.title}"`} />
              <button className="btn btn-primary btn-lg" style={{ alignSelf: 'center' }} onClick={() => setStepsForTaskId(null)}>
                Got it!
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmingTask && (
        <div className="overlay-backdrop" onClick={() => setConfirmingId(null)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 24, maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <h3 style={{ margin: 0 }}>{overrideMode ? `Mark this done for ${student.name}?` : 'Are you sure you completed this?'}</h3>
              <p style={{ margin: 0 }}>{confirmingTask.icon} {confirmingTask.title}</p>
              {overrideMode && (
                <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.75 }}>
                  This counts exactly as if {student.name} finished it themselves, same reward, same streak/badge credit.
                </p>
              )}
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    // Always close, even if completing the task throws —
                    // a stuck popup is worse than a completion that needs
                    // a retry.
                    try {
                      onCheck(confirmingTask);
                    } finally {
                      setConfirmingId(null);
                    }
                  }}
                >
                  {overrideMode ? <><Icon name="check" size={16} fallback="✓" /> Yes, mark it done</> : <><Icon name="check" size={16} fallback="✓" /> Yes, I did it</>}
                </button>
                <button
                  className="btn btn-lg"
                  onClick={() => {
                    setConfirmingId(null);
                    if (!overrideMode) onReopenLink(confirmingTask);
                  }}
                >
                  {overrideMode ? <><Icon name="close" size={14} fallback="✕" /> Cancel</> : <><Icon name="close" size={14} fallback="✕" /> Not yet</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {uncheckingTask && (
        <div className="overlay-backdrop" onClick={() => setUncheckingId(null)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 24, maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <h3 style={{ margin: 0 }}>{overrideMode ? `Keep this marked done for ${student.name}?` : 'Did you do this?'}</h3>
              <p style={{ margin: 0 }}>{uncheckingTask.icon} {uncheckingTask.title}</p>
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button className="btn btn-primary btn-lg" onClick={() => setUncheckingId(null)}>
                  <Icon name="check" size={16} fallback="✓" /> Yes
                </button>
                <button
                  className="btn btn-lg"
                  onClick={() => {
                    // Unchecking never reopens the activity itself — that
                    // only ever happens from an explicit tap on the row,
                    // same as any other selection.
                    try {
                      onUncheck(uncheckingTask);
                    } finally {
                      setUncheckingId(null);
                    }
                  }}
                >
                  <Icon name="close" size={14} fallback="✕" /> No, uncheck it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {skipConfirmTask && (
        <div className="overlay-backdrop" onClick={() => setSkipConfirmId(null)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 24, maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <h3 style={{ margin: 0 }}>Use a Skip Pass?</h3>
              <p style={{ margin: 0 }}>
                🎫 This crosses off "{skipConfirmTask.title}" without doing it. Your teacher can still see it was skipped.
              </p>
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    try {
                      onSkip?.(skipConfirmTask);
                    } finally {
                      setSkipConfirmId(null);
                    }
                  }}
                >
                  🎫 Yes, skip it
                </button>
                <button className="btn btn-lg" onClick={() => setSkipConfirmId(null)}>
                  Never mind
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {ordered.map((t) => {
        const done = completedIds.includes(t.id);
        const skipped = skippedIds?.has(t.id) ?? false;
        const locked = isTaskLocked(t, tasks, completedIds);
        const isCurrent = !locked && !done && t.order != null && t.id === nextRequiredId;
        // Must have actually opened the activity — being "current" pulses the
        // row for attention but does not itself count as opened, or a numbered
        // link/offscreen task could be checked off sight-unseen.
        const opened = openedIds.has(t.id);
        // A plain external link is always a manual, self-reported completion
        // (confirmed via the dialog below). In overrideMode (teacher Live
        // View) every type is direct-complete, since the teacher is
        // deliberately marking it done on the student's behalf, not
        // opening it. Otherwise every other type must be finished through
        // its own activity screen (a quiz mastered, a drill flipped
        // through, a required photo attached), so tapping the checkbox for
        // those opens/reopens the activity instead of silently checking it
        // off. Direct instruction: the platformer used to get the same
        // self-report shortcut as `link` — a real bug Claudia's gameplay
        // review caught (a student could mark it done just by opening it
        // once, with the question set still unfinished and the coin
        // payout never firing) — removed here so a platformer task always
        // routes back into the game to actually finish it, same as quiz/
        // drill/etc. already do.
        const directComplete = overrideMode || t.type === 'link';
        const handleClick = () => {
          // A completed row stays clickable — tapping it double-checks
          // before undoing anything, rather than being locked out entirely.
          if (done) { setUncheckingId(t.id); return; }
          if (locked || !opened) return;
          if (directComplete) setConfirmingId(t.id);
          else onOpen(t.id);
        };
        return (
          <div key={t.id} className={`checklist-row2 ${done ? 'done' : ''} ${isCurrent ? 'current' : ''} ${locked ? 'locked' : ''}`}>
            <button
              className={`checklist-check-btn ${done ? 'checked' : ''}`}
              disabled={locked || (!done && !opened)}
              onClick={handleClick}
              aria-label={
                skipped
                  ? 'Skipped (tap to undo)'
                  : done
                    ? 'Completed (tap to unmark)'
                    : opened
                      ? directComplete
                        ? 'Mark as complete'
                        : 'Finish the activity below'
                      : 'Open this activity first'
              }
              title={
                skipped
                  ? 'Skipped with a Skip Pass (tap to undo)'
                  : done
                    ? 'Completed (tap to unmark)'
                    : locked
                      ? 'Not unlocked yet'
                      : !opened
                        ? 'Open this activity first'
                        : directComplete
                          ? 'Tap when finished'
                          : 'Finish the activity below to check this off'
              }
            >
              {skipped ? '⏭️' : done ? <Icon name="check" size={18} fallback="✓" /> : locked ? <Icon name="lock" size={16} fallback="🔒" /> : ''}
            </button>

            <button
              className="checklist-thumb-btn"
              disabled={locked}
              onClick={() => !locked && onOpen(t.id)}
              aria-label={`Open ${taskDisplayTitle(t)}`}
            >
              <span>{t.icon}</span>
            </button>

            <button className="checklist-title-btn2" disabled={locked} onClick={() => !locked && onOpen(t.id)}>
              {taskDisplayTitle(t) || '(untitled)'}
              {t.isFinalCheck && <span title="Final Check"> 🏁</span>}
              {skipped && <span className="tag-pill" style={{ marginLeft: 6, fontSize: '0.7rem', background: 'var(--orange)' }}>Skipped</span>}
              {(t.adaptive || t.completionMode === 'anyGame') ? (
                // Build Queue 926: say plainly that any game finishes it (older adaptive cards had other words saved)
                <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 500, opacity: 0.7 }}>Play any game to finish this.</span>
              ) : t.studentDescription && (
                <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 500, opacity: 0.7 }}>{t.studentDescription}</span>
              )}
            </button>

            {isCurrent && onSkip && !t.required && t.type !== 'quiz' && !t.isFinalCheck && (skipTokens ?? 0) > 0 && (
              <button
                className="btn btn-sm"
                style={{ minHeight: 44 }}
                onClick={() => setSkipConfirmId(t.id)}
                aria-label={`Use a Skip Pass on ${taskDisplayTitle(t)}`}
                title={`Skip Passes left: ${skipTokens}`}
              >
                🎫 Skip
              </button>
            )}

            <button
              className="checklist-icon-btn"
              onClick={() => speak(taskDisplayTitle(t), student.ttsSettings)}
              aria-label="Read title aloud"
              title="Read aloud"
            >
              <Icon name="sound" size={16} fallback="🔈" />
            </button>
            <button
              className="checklist-icon-btn"
              onClick={() => setStepsForTaskId(t.id)}
              aria-label="How do I do this?"
              title="How do I do this?"
            >
              <Icon name="question" size={16} fallback="❓" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
