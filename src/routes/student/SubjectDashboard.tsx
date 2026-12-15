import { useEffect, useRef, useState } from 'react';
import { MenuItems } from '../../lib/mainMenu';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../../store/store';
import { StartRitual, SubjectCompleteScreen } from './Rituals';
import QuizTask from './QuizTask';
import PlatformerTask from './PlatformerTask';
import LinkTask from './LinkTask';
import OffscreenTask from './OffscreenTask';
import DiaryTask from './DiaryTask';
import PlacementTask from './PlacementTask';
import VideoTask from './VideoTask';
import PassageTask from './PassageTask';
import DrillTask from './DrillTask';
import WordChainTask from './WordChainTask';
import SentenceEditTask from './SentenceEditTask';
import ToolsPanel from '../../components/ToolsPanel';
import { playTaskComplete } from '../../lib/chime';
import HelpOverlay from '../../components/HelpOverlay';
import WhatNowOverlay from '../../components/WhatNowOverlay';
import TaskChecklist from '../../components/TaskChecklist';
import SubjectProgressBar from '../../components/SubjectProgressBar';
import AvatarWithEmote from '../../components/AvatarWithEmote';
import ArticleReader from '../../components/ArticleReader';
import SentenceBuilder from '../../components/SentenceBuilder';
import LinkChoiceTask from './LinkChoiceTask';
import FocusBanner from '../../components/FocusBanner';
import { taskDisplayTitle } from '../../lib/taskOrder';
import { todayISO } from '../../lib/dates';
import { Icon } from '../../components/Icon';
import type { Subject, Task } from '../../types';
import GameDashboard from '../../components/GameDashboard';
import { NATIVE_GAME_CARDS, QUIZ_MODE_CARD } from '../../lib/nativeGames';
import { gameplayTarget } from '../../lib/gameplayAssignment';

export default function SubjectDashboard() {
  const { subject } = useParams<{ subject: string }>();
  const navigate = useNavigate();

  const currentStudentId = useStore((s) => s.currentStudentId);
  const students = useStore((s) => s.students);
  const rotations = useStore((s) => s.rotations);
  const literacyFocusSets = useStore((s) => s.literacyFocusSets);
  const ensureProgress = useStore((s) => s.ensureProgress);
  const markRitualSeen = useStore((s) => s.markRitualSeen);
  const progress = useStore((s) => s.progress);
  const completeTask = useStore((s) => s.completeTask);
  const uncompleteTask = useStore((s) => s.uncompleteTask);
  const skipTask = useStore((s) => s.skipTask);
  const markOffscreenDone = useStore((s) => s.markOffscreenDone);

  const [showHelp, setShowHelp] = useState(false);
  const [showWhatNow, setShowWhatNow] = useState(false);
  // Bawk's "Take me there!" (Town Square work reminders) opens one activity directly.
  const location = useLocation();
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(() => (location.state as { openTaskId?: string } | null)?.openTaskId ?? null);
  const [reviewing, setReviewing] = useState(false);
  const [openedTaskIds, setOpenedTaskIds] = useState<Set<string>>(new Set());
  // "I'm done" from any task view never completes it immediately — it
  // always asks "are you sure?" first, same as the checklist checkbox does.
  const [confirmDone, setConfirmDone] = useState<{ photoUrl?: string } | null>(null);
  // Real bug Claudia's gameplay review caught: this screen's own ✕/📋
  // chrome buttons closed a platformer task instantly, completely
  // bypassing the game's own "Leave this game? Progress won't be saved"
  // confirmation (PlatformerTask.tsx manages that dialog as private local
  // state, so this screen has no way to trigger it directly) — a student
  // could tap either button mid-game with zero warning. Gated here
  // instead of closing immediately for any task type that needs a real
  // "are you sure" before leaving (currently just platformer).
  const [confirmExitGame, setConfirmExitGame] = useState(false);
  const requestClose = (task: Task | null | undefined) => {
    if (task?.type === 'platformer') { setConfirmExitGame(true); return; }
    setConfirmDone(null);
    setSelectedTaskId(null);
  };
  // Bumped on every checklist-row tap, even re-taps of the already-selected
  // row, so a link activity's popup reliably reopens every single time.
  const [openToken, setOpenToken] = useState(0);
  // The actual browser tab a link activity opened, keyed by task id, so it
  // can be closed again from the "are you sure?" dialog instead of piling
  // up abandoned tabs.
  const openedWindowsRef = useRef<Record<string, Window | null>>({});

  const student = students.find((s) => s.id === currentStudentId);
  const subj = subject === 'math' || subject === 'literacy' ? (subject as Subject) : null;

  useEffect(() => {
    if (!currentStudentId) navigate('/student/login');
  }, [currentStudentId, navigate]);

  useEffect(() => {
    if (student && subj) ensureProgress(student.id, subj);
  }, [student?.id, subj, ensureProgress]);

  useEffect(() => {
    setReviewing(false);
    setSelectedTaskId(null);
    setOpenedTaskIds(new Set());
    setConfirmDone(null);
  }, [subj]);

  if (!student || !subj) return null;

  const tasks = rotations[student.id]?.[subj] ?? [];
  const prog = progress[student.id]?.[subj];
  if (!prog) return null;

  if (!prog.sessionRitualSeen) {
    return <StartRitual student={student} subject={subj} tasks={tasks} onStart={() => markRitualSeen(student.id, subj)} />;
  }

  if ((prog.subjectComplete || tasks.length === 0) && !reviewing) {
    return (
      <SubjectCompleteScreen
        student={student}
        subject={subj}
        onHome={() => navigate('/student/home')}
        onReview={tasks.length > 0 ? () => setReviewing(true) : undefined}
      />
    );
  }

  // No activity is ever active by default — only an explicit tap on a
  // checklist row selects one, and finishing (or backing out of) an
  // activity always drops the student back on the checklist rather than
  // auto-advancing into whatever's next.
  const activeTask: Task | null = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) ?? null : null;

  const closeOpenedWindow = (taskId: string) => {
    const win = openedWindowsRef.current[taskId];
    if (win && !win.closed) win.close();
    openedWindowsRef.current[taskId] = null;
  };

  // "Not yet" on a link activity's confirm dialog means "I'm still working
  // on it" — close the old tab (it may be stale/finished) and open a fresh
  // one immediately, since that click is itself the explicit action needed.
  const reopenActivityLink = (task: Task) => {
    closeOpenedWindow(task.id);
    if (task.link?.url) openedWindowsRef.current[task.id] = window.open(task.link.url, '_blank');
    setSelectedTaskId(task.id);
    setOpenToken((n) => n + 1);
    setOpenedTaskIds((prev) => (prev.has(task.id) ? prev : new Set(prev).add(task.id)));
  };

  const checkOff = (task: Task, photoUrl?: string) => {
    playTaskComplete();
    if (task.type === 'link') closeOpenedWindow(task.id);
    if (task.type === 'offscreen') markOffscreenDone(student.id, subj, task, photoUrl);
    else completeTask(student.id, subj, task.id);
    // Confirming a task always drops straight back to the checklist — never
    // chained into another popup, which from a student's seat looked
    // exactly like the confirmation itself failing to close.
    setSelectedTaskId(null);
  };

  // Unchecking a completed row never opens its activity — it only ever
  // toggles the checkbox back off, exactly like tapping "No" was asked to do.
  const uncheckTask = (task: Task) => uncompleteTask(student.id, subj, task.id);

  const handleDone = (photoUrl?: string) => {
    if (!activeTask) return;
    setConfirmDone({ photoUrl });
  };

  const renderTask = (task: Task) => {
    switch (task.type) {
      case 'quiz': {
        // Build Queue 871: a Math Curriculum assignment run by the adaptive engine
        // Build Queue 926 (her words: "they should see the assignement and know that they can play any game to complete
        // the assignements"): it opens on the game picker, every game plus Quiz Mode (just the questions). Whichever they
        // pick asks the assignment's adaptive questions until the number she set is answered.
        if (task.adaptive) {
          const n = Math.max(1, task.adaptive.count);
          return (
            <GameDashboard
              title={`Pick a game: ${taskDisplayTitle(task)}`}
              subtitle={`Play any game you like. Answer ${n} math question${n === 1 ? '' : 's'} in it to finish. Quiz Mode is just the questions.`}
              games={[...NATIVE_GAME_CARDS, QUIZ_MODE_CARD]}
              onClose={() => setSelectedTaskId(null)}
              onPick={(g) => navigate(g.route, { state: { from: 'home', assignment: true } })}
            />
          );
        }
        // A question set assigned to be answered inside games (teacher
        // direction 2026-10-04): the student first sees the Game Dashboard,
        // picks the game they want, and answers the set there. "Any game"
        // shows every game; a specific game shows just that one. The Gas
        // Pump lives in Town Square, so that one sends them there.
        if (task.completionMode === 'anyGame' || task.completionMode === 'specificGame') {
          const only = task.completionMode === 'specificGame' ? NATIVE_GAME_CARDS.filter((g) => g.id === task.nativeGameId) : [...NATIVE_GAME_CARDS, QUIZ_MODE_CARD];
          const need = gameplayTarget(task);
          if (task.completionMode === 'specificGame' && only.length === 0) {
            return (
              <div className="chrome-frame stack" style={{ padding: 24, alignItems: 'center', textAlign: 'center', gap: 12 }}>
                <h2 style={{ margin: 0 }}>Answer these at the Gas Pump</h2>
                <p style={{ margin: 0 }}>Drive a car in Town Square and fill up at the Gas Pump. Answer {need} question{need === 1 ? '' : 's'} there to finish.</p>
                <div className="row" style={{ gap: 10 }}>
                  <button className="btn btn-lg" onClick={() => setSelectedTaskId(null)}>Back</button>
                  <button className="btn btn-lg btn-primary" onClick={() => navigate('/world/town')}>Go to Town Square</button>
                </div>
              </div>
            );
          }
          return (
            <GameDashboard
              title={`Pick a game: ${taskDisplayTitle(task)}`}
              subtitle={`Answer ${need} question${need === 1 ? '' : 's'} right in ${only.length === 1 ? only[0].title : 'any game you pick'} to finish.`}
              games={only}
              onClose={() => setSelectedTaskId(null)}
              onPick={(g) => navigate(g.route, { state: { from: 'home', assignment: true } })}
            />
          );
        }
        return <QuizTask student={student} subject={subj} task={task} onDone={handleDone} onExit={() => setSelectedTaskId(null)} />;
      }
      case 'platformer': return <PlatformerTask student={student} subject={subj} task={task} onDone={handleDone} onExit={() => setSelectedTaskId(null)} />;
      case 'link':
        return (
          <LinkTask
            student={student}
            subject={subj}
            task={task}
            openToken={openToken}
            onWindowOpened={(win) => { openedWindowsRef.current[task.id] = win; }}
          />
        );
      case 'offscreen': return <OffscreenTask student={student} task={task} onDone={handleDone} />;
      case 'diary': return <DiaryTask student={student} task={task} onDone={() => handleDone()} />;
      case 'placement': return <PlacementTask student={student} task={task} onDone={() => handleDone()} onExit={() => setSelectedTaskId(null)} />;
      case 'video': return <VideoTask student={student} task={task} onDone={handleDone} />;
      case 'passage': return <PassageTask student={student} subject={subj} task={task} onDone={handleDone} onExit={() => setSelectedTaskId(null)} />;
      case 'drill': return <DrillTask student={student} task={task} onDone={handleDone} />;
      case 'wordchain': return <WordChainTask student={student} task={task} onDone={handleDone} />;
      case 'sentenceEdit': return <SentenceEditTask student={student} task={task} onDone={handleDone} />;
      case 'article':
        return task.article ? (
          <ArticleReader studentId={student.id} taskId={task.id} content={task.article} ttsSettings={student.ttsSettings} onDone={handleDone} />
        ) : null;
      case 'sentenceBuilder':
        return task.sentenceBuilder ? (
          <SentenceBuilder studentId={student.id} taskId={task.id} content={task.sentenceBuilder} ttsSettings={student.ttsSettings} onDone={handleDone} />
        ) : null;
      case 'linkChoice': return <LinkChoiceTask student={student} subject={subj} task={task} onDone={handleDone} />;
      default: return null;
    }
  };

  return (
    <div className={`container subject-${subj} stack`}>
      {confirmDone && activeTask && (
        <div className="overlay-backdrop" onClick={() => setConfirmDone(null)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 24, maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <h3 style={{ margin: 0 }}>Are you sure you completed this?</h3>
              <p style={{ margin: 0 }}>{activeTask.icon} {taskDisplayTitle(activeTask)}</p>
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    // Closing this dialog must never depend on checkOff
                    // succeeding — a hiccup completing the task shouldn't
                    // leave the student stuck looking at a stale popup.
                    try {
                      checkOff(activeTask, confirmDone.photoUrl);
                    } finally {
                      setConfirmDone(null);
                    }
                  }}
                >
                  <Icon name="check" size={16} fallback="✓" /> Yes, I did it
                </button>
                <button className="btn btn-lg" onClick={() => setConfirmDone(null)}><Icon name="close" size={14} fallback="✕" /> Not yet</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showHelp && <HelpOverlay studentId={student.id} onClose={() => setShowHelp(false)} />}
      {showWhatNow && (
        <WhatNowOverlay
          tasks={tasks}
          completedIds={prog.completedTaskIds}
          activeTaskId={activeTask?.id ?? null}
          onClose={() => setShowWhatNow(false)}
        />
      )}

      <div className="subject-header space-between">
        <div className="row">
          <AvatarWithEmote student={student} size={48} />
          <h2 style={{ margin: 0 }}>{subj === 'math' ? '🔢 Math' : '📚 Literacy'}</h2>
        </div>
        <div className="row-wrap">
          {activeTask && (
            <button
              className="fab-style-btn"
              style={{ background: 'var(--ink)', width: 36, height: 36, fontSize: '1rem' }}
              aria-label="Close and go back to my to-do list"
              title="Close and go back to my to-do list"
              onClick={() => requestClose(activeTask)}
            >
              <Icon name="close" size={16} fallback="✕" />
            </button>
          )}
          <button className="btn btn-sm" onClick={() => navigate('/student/home')}>Computer</button>
          <button className="btn btn-sm" onClick={() => navigate('/world/town')} aria-label="Go to Town Square">Town Square</button>
        </div>
      </div>

      {activeTask && (
        <button
          className="fab-style-btn fab-style-btn-todo"
          // Fixed to the viewport (not the page flow) so it always floats
          // in the same corner no matter what's on screen underneath — a
          // relatively-positioned version of this used to just paint at
          // wherever the header happened to lay out, which could land on
          // top of a full-screen activity (like the platformer) and block
          // the view instead of floating clear of it.
          style={{ position: 'fixed', top: 16, left: 16, zIndex: 200 }}
          aria-label="Back to my to-do list"
          title="Back to my to-do list"
          onClick={() => requestClose(activeTask)}
        >
          📋
        </button>
      )}

      {confirmExitGame && activeTask && (
        <div className="overlay-backdrop" onClick={() => setConfirmExitGame(false)}>
          <div className="overlay-panel chrome-frame" style={{ padding: 24, maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className="content-well stack" style={{ alignItems: 'center', textAlign: 'center' }}>
              <h2 style={{ margin: 0 }}>Leave this game?</h2>
              <p style={{ margin: 0 }}>
                This activity won't be marked done. You'll need to come back and finish every question before you
                can check it off your to-do list.
              </p>
              <p style={{ margin: 0, fontSize: '0.85rem', opacity: 0.75 }}>
                (Any questions you already got right are still saved, so you won't have to redo those.)
              </p>
              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button className="btn btn-primary btn-lg" onClick={() => { setConfirmExitGame(false); setConfirmDone(null); setSelectedTaskId(null); }}>Yes, go to my to-do list</button>
                <button className="btn btn-lg" onClick={() => setConfirmExitGame(false)}>Keep playing</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {subj === 'math' && <FocusBanner subjects={['math']} />}

      {subj === 'literacy' && (() => {
        const today = todayISO();
        const focus = literacyFocusSets.find(
          (f) => f.studentId === student.id && f.startDate <= today && today <= f.endDate,
        );
        if (!focus || (focus.phonicsPatterns.length === 0 && focus.morphemes.length === 0 && focus.practiceWords.length === 0)) return null;
        return (
          <div className="content-well stack" style={{ background: '#f4f2ff', gap: 4 }}>
            <strong style={{ fontSize: '0.85rem' }}>📚 This week's focus</strong>
            <div className="row-wrap" style={{ gap: 8 }}>
              {focus.phonicsPatterns.map((p) => <span key={`p-${p}`} className="tag-pill" style={{ background: 'var(--purple)', color: '#fff' }}>{p}</span>)}
              {focus.morphemes.map((m) => <span key={`m-${m}`} className="tag-pill" style={{ background: 'var(--blue)', color: '#fff' }}>{m}</span>)}
              {focus.practiceWords.map((w) => <span key={`w-${w}`} className="tag-pill">{w}</span>)}
            </div>
          </div>
        );
      })()}

      {reviewing && (
        <div className="content-well space-between" style={{ background: '#fff8e1' }}>
          <strong>📚 Reviewing your completed work. Tap anything to do it again. Nothing here changes your progress.</strong>
          <button className="btn btn-sm" onClick={() => setReviewing(false)}><Icon name="close" size={14} fallback="✕" /> Exit review</button>
        </div>
      )}

      <SubjectProgressBar done={prog.completedTaskIds.length} total={tasks.length} />

      {/* A link task opens in its own overlay, so the checklist stays visible
          underneath. Every other activity type renders right here inline —
          once one of those is active, it's the only thing shown besides the
          progress bar, so there's nothing else competing for attention. */}
      {(!activeTask || activeTask.type === 'link') && (
        <>
          {!activeTask && !reviewing && (
            <p style={{ fontWeight: 800, fontSize: '1.1rem', textAlign: 'center' }}>
              ✨ Pick any activity to start! <span className="point-arrow">👇</span>
            </p>
          )}

          <TaskChecklist
            student={student}
            tasks={tasks}
            completedIds={prog.completedTaskIds}
            openedIds={openedTaskIds}
            onOpen={(taskId) => {
              setSelectedTaskId(taskId);
              setOpenToken((n) => n + 1);
              setOpenedTaskIds((prev) => (prev.has(taskId) ? prev : new Set(prev).add(taskId)));
            }}
            onCheck={checkOff}
            onReopenLink={reopenActivityLink}
            onUncheck={uncheckTask}
            skippedIds={new Set(prog.skippedTaskIds)}
            skipTokens={student.skipTokens}
            onSkip={(task) => skipTask(student.id, subj, task.id)}
          />

          {activeTask && activeTask.referenceLinkUrl && (
            <div className="content-well stack" style={{ alignItems: 'center' }}>
              <a className="btn btn-blue" href={activeTask.referenceLinkUrl} target="_blank" rel="noopener noreferrer">
                🔗 {activeTask.referenceLinkLabel || 'Open reference link'}
              </a>
            </div>
          )}
        </>
      )}

      {/* A video task embeds a real YouTube iframe underneath the "are you
          sure?" dialog. pointer-events alone wasn't reliable enough to stop
          a click meant for the dialog from landing on the iframe instead in
          some browsers, so a video task is unmounted outright while that
          dialog is open — the dialog's own translucent backdrop is all that
          needs to show behind it at that point anyway.
          Caught in Claudia's review: this used to unmount EVERY task type,
          not just video. For a quiz/platformer task that just finished (the
          exact case that opens this dialog), unmounting and then
          remounting on "Not yet" or a backdrop tap re-fires that task's
          mount-time ensureQuizState() — which can't tell a genuine retake
          apart from this remount, and silently reshuffled every
          already-correct answer back into the queue. Keeping the task
          mounted behind the dialog for every non-video type avoids that
          entirely; the dialog's own backdrop is still all that's visible. */}
      {activeTask && (!confirmDone || activeTask.type !== 'video') && renderTask(activeTask)}

      <ToolsPanel student={student} subject={subj} hideCalculator={activeTask?.type === 'quiz'} />

      {/* Build Queue 224: What now? and Help live in the one main menu, not their own floating circles. */}
      <MenuItems items={[
        { id: 'help', icon: '🧘', label: 'Help / Break', bg: '#fb923c', order: 10, onSelect: () => setShowHelp(true) },
        { id: 'whatnow', icon: '❓', label: 'What now?', bg: '#c2953f', order: 11, onSelect: () => setShowWhatNow(true) },
      ]} />
    </div>
  );
}
