import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import HeistApp from '../../components/heist/HeistApp';
import { CHARS, CLUES, CLUE_COUNT, PUZZLES, STOPS, STOP_ORDER, SUSPECTS, TOY_ORDER } from '../../lib/heist/data';
import {
  completeTask, dailiesDone, dayOf, isDone, moveTo, openTasks, questEnd, restoreStreak, streakOf, isClosed, isLive, isInitiated,
} from '../../lib/heist/state';
import { PREVIEW_KEY, progressFrom, readProgress, resetProgress, saveConfig, saveProgress, useHeistConfig } from '../../lib/heist/events';
import type { HeistConfig, HeistProgress, StopId, SuspectId } from '../../lib/heist/types';
import './holidayHeist.css';

// Holiday Heist setup, version 2 (Build Queue 909). Laptop first, one tab at a time: Launch (who plays, when it ends,
// the reward, opening every chapter now), Progress (where each student is, with fixes), Accusations (who each student
// accused and their 3 clue cards, then the Grand Reveal) and Preview (play it yourself; nothing is saved to a student).
type Tab = 'launch' | 'progress' | 'accuse' | 'preview';
const TABS: { id: Tab; label: string; tip: string }[] = [
  { id: 'launch', label: 'Launch', tip: 'Nothing shows to students until you press Initiate Quest at the end of the launch show. Pick students to limit it, set the last day and the reward, or pause it.' },
  { id: 'progress', label: 'Progress', tip: 'See where each student is and fix anything that went wrong.' },
  { id: 'accuse', label: 'Accusations', tip: 'Read each accusation (one suspect and 3 clue cards), then start the Grand Reveal for everyone.' },
  { id: 'preview', label: 'Preview', tip: 'Play the quest yourself, with every chapter and daily open. Your test run is saved on this laptop only.' },
];

const endDateOf = (cfg: HeistConfig) => dayOf(questEnd(cfg));
const whenText = (iso?: string) => (iso ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Never');
const chapterName = (id: StopId) => STOPS[id].title.split(':')[0];

export default function HolidayHeist() {
  const [tab, setTab] = useState<Tab>('launch');
  const cfg = useHeistConfig();
  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack hht">
        <div className="content-well stack" style={{ gap: 6 }}>
          <div className="space-between">
            <h1 style={{ margin: 0 }}>Holiday Heist</h1>
            <span className={`hht-status ${isLive(cfg) ? (isClosed(cfg) ? 'closed' : 'on') : ''}`}>
              {isLive(cfg) ? (isClosed(cfg) ? 'Case closed' : cfg.students.length ? `Live for ${cfg.students.length} student${cfg.students.length === 1 ? '' : 's'}` : 'Live for everyone') : isInitiated(cfg) ? 'Paused' : 'Not started yet'}
            </span>
          </div>
          <div className="hht-tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} title={t.tip} className={`hht-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>
          <p className="hht-tip">{TABS.find((t) => t.id === tab)?.tip}</p>
        </div>
        {tab === 'launch' && <LaunchTab cfg={cfg} />}
        {tab === 'progress' && <ProgressTab cfg={cfg} />}
        {tab === 'accuse' && <AccuseTab cfg={cfg} />}
        {tab === 'preview' && <PreviewTab />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Launch
function LaunchTab({ cfg }: { cfg: HeistConfig }) {
  const students = useStore((s) => s.students);
  const [reward, setReward] = useState(cfg.reward);
  const toggle = (id: string) => saveConfig({ students: cfg.students.includes(id) ? cfg.students.filter((x) => x !== id) : [...cfg.students, id] });
  const launch = () => saveConfig({ launched: true, launchedAt: cfg.launchedAt ?? new Date().toISOString() });
  const live = isLive(cfg);
  const started = isInitiated(cfg);
  const [sure, setSure] = useState(false);
  const initiate = () => { const now = new Date().toISOString(); saveConfig({ initiatedAt: now, launchedAt: now, launched: true, hideWidget: false }); setSure(false); };
  return (
    <>
      {!started && (
        <div className="content-well stack hht-start">
          <h2 className="hht-h2">Not started yet</h2>
          <p className="hht-muted" style={{ margin: 0 }}>Students see nothing until you start it. Present the launch show to the class, then press Initiate Quest on its last slide. The widget then appears on every student's dashboard by itself (open dashboards within half a minute).</p>
          <div className="row-wrap" style={{ gap: 10, alignItems: 'center' }}>
            <Link to="/teacher/holiday-heist/show" className="btn btn-primary">Present the launch show</Link>
            {!sure
              ? <button type="button" className="btn" onClick={() => setSure(true)} title="Starts the quest without the slide show">Start without the show</button>
              : <><button type="button" className="btn btn-primary" onClick={initiate}>Yes, start the quest now</button><button type="button" className="btn" onClick={() => setSure(false)}>Cancel</button></>}
          </div>
        </div>
      )}
      <div className="content-well stack">
        <h2 className="hht-h2">Who plays</h2>
        <p className="hht-muted" style={{ margin: 0 }}>{cfg.students.length ? 'Only the checked students play.' : 'Everyone plays. Check students to limit it to them.'}</p>
        <div className="row-wrap" style={{ gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={() => saveConfig({ students: students.map((s) => s.id) })}>Everyone</button>
          <button type="button" className="btn btn-sm" onClick={() => saveConfig({ students: [] })} title="An empty list means everyone plays">Clear (everyone plays)</button>
        </div>
        <div className="hht-students">
          {students.map((s) => (
            <label key={s.id} className={`hht-check ${cfg.students.includes(s.id) ? 'on' : ''}`}>
              <input type="checkbox" checked={cfg.students.includes(s.id)} onChange={() => toggle(s.id)} /> {s.name}
            </label>
          ))}
          {students.length === 0 && <p className="hht-muted">No students yet.</p>}
        </div>
      </div>
      <div className="content-well stack">
        <h2 className="hht-h2">When</h2>
        <div className="hht-grid2">
          <label className="hht-field">
            <span>Last day <i title="The quest closes at 11:59 p.m. on this day. The widget stays on the Computer one more week so students can see their reward.">ⓘ</i></span>
            <input type="date" value={endDateOf(cfg)} min="2026-12-08" onChange={(e) => e.target.value && saveConfig({ endsAt: new Date(`${e.target.value}T23:59:00`).toISOString() })} />
          </label>
          <div className="hht-field">
            <span>Started</span>
            <b>{started ? whenText(cfg.initiatedAt) : 'Not yet (press Initiate Quest)'}</b>
          </div>
        </div>
        <label className="hht-check" title="Every chapter unlocks today instead of on its own day. Daily challenges still open one a day.">
          <input type="checkbox" checked={!!cfg.openAll} onChange={(e) => saveConfig({ openAll: e.target.checked })} /> Open every chapter now (chapters normally open on their own days, Dec 8 to Jan 2)
        </label>
        <label className="hht-check" title="Takes the Holiday Heist widget off every student's Computer. Their progress is kept.">
          <input type="checkbox" checked={!!cfg.hideWidget} onChange={(e) => saveConfig({ hideWidget: e.target.checked })} /> Hide the widget from students
        </label>
      </div>
      <div className="content-well stack">
        <h2 className="hht-h2">The final reward</h2>
        <p className="hht-muted" style={{ margin: 0 }}>Shown on the result screen after the Grand Reveal and in the 27 dailies chest. Leave it empty to say "Your teacher will tell you your reward!"</p>
        <textarea className="hht-text" rows={2} value={reward} placeholder="For example: a pajama movie day with hot chocolate" onChange={(e) => setReward(e.target.value)} onBlur={() => reward !== cfg.reward && saveConfig({ reward })} />
      </div>
      {started && <div className="content-well row-wrap" style={{ gap: 10, alignItems: 'center' }}>
        {!live
          ? <button type="button" className="btn btn-primary" onClick={launch}>Start the quest again</button>
          : <button type="button" className="btn" onClick={() => saveConfig({ launched: false })} title="Hides the quest from students until you launch again. Progress is kept.">Pause the quest</button>}
        <span className="hht-muted">{live ? 'Students see the widget on their Computer.' : 'Paused: nothing shows to students. Their progress is kept.'}</span>
        <Link to="/teacher/holiday-heist/show" className="btn">Present the launch show again</Link>
      </div>}
    </>
  );
}

// ---------------------------------------------------------------- Progress
function useRows(cfg: HeistConfig) {
  const students = useStore((s) => s.students);
  const looks = useStore((s) => s.styleLooks);
  return useMemo(() => students.filter((s) => !cfg.students.length || cfg.students.includes(s.id)).map((s) => ({ s, p: progressFrom(looks, s.id) })), [students, cfg.students, looks]);
}
function ProgressTab({ cfg }: { cfg: HeistConfig }) {
  const rows = useRows(cfg);
  const [pick, setPick] = useState<string | null>(null);
  const today = dayOf(new Date());
  const picked = rows.find((r) => r.s.id === pick);
  if (rows.length === 0) return <div className="content-well"><p className="hht-muted" style={{ margin: 0 }}>No students yet.</p></div>;
  return (
    <>
      <div className="content-well stack">
        <table className="hht-table hover">
          <thead><tr><th>Student</th><th>Chapter</th><th>Steps here</th><th>Clues</th><th>Dailies</th><th>Streak</th><th>Hint tokens</th><th>Hints used</th><th>Wrong tries</th><th>Accused</th><th>Last active</th></tr></thead>
          <tbody>
            {rows.map(({ s, p }) => {
              const here = p ? STOPS[p.stop] : null;
              return (
                <tr key={s.id} className={pick === s.id ? 'on' : ''} onClick={() => setPick(s.id)} title="Open this student's fixes">
                  <td><b>{s.name}</b></td>
                  {!p || !p.started ? <td colSpan={10} className="hht-muted">Not started yet</td> : (
                    <>
                      <td>{here!.title}</td>
                      <td>{here!.tasks.filter((t) => isDone(p, t.id)).length} of {here!.tasks.length}</td>
                      <td>{p.clues.length} of {CLUE_COUNT}</td>
                      <td>{dailiesDone(p)} of 27</td>
                      <td>{streakOf(p, cfg, today)}</td>
                      <td>{p.hints}</td>
                      <td>{p.hintsUsed}</td>
                      <td>{Object.values(p.wrong).reduce((a, b) => a + b, 0) + Object.values(p.nextWrong).reduce((a, b) => a + b, 0)}</td>
                      <td>{p.accusation ? CHARS[p.accusation.who].name : 'Not yet'}</td>
                      <td>{whenText(p.lastActive ?? p.started)}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {picked && <Fixes key={picked.s.id} sid={picked.s.id} name={picked.s.name} p={picked.p} cfg={cfg} />}
    </>
  );
}

function Fixes({ sid, name, p, cfg }: { sid: string; name: string; p: HeistProgress | null; cfg: HeistConfig }) {
  const [target, setTarget] = useState<StopId>(p?.stop ?? 'np');
  const [puzzle, setPuzzle] = useState('');
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState('');
  // Always change the newest saved copy, so a fix never undoes what the student just did.
  const change = (f: (x: HeistProgress) => HeistProgress, msg: string) => { const cur = readProgress(sid); if (!cur) return; saveProgress(sid, f(cur)); setNote(msg); };
  if (!p || !p.started) {
    return <div className="content-well"><h2 className="hht-h2">{name}</h2><p className="hht-muted" style={{ margin: 0 }}>{name} has not opened the quest yet. Fixes show up once they start.</p></div>;
  }
  const open = openTasks(p);
  const puzzles = STOPS[p.stop].tasks.filter((t) => t.kind === 'puzzle' && t.puzzle).map((t) => t.puzzle!);
  const resetPuzzle = (pid: string) => change((x) => {
    const n: HeistProgress = JSON.parse(JSON.stringify(x));
    delete n.solved[pid]; delete n.wrong[pid]; delete n.hintsSeen[pid];
    for (const t of STOPS[n.stop].tasks) if (t.puzzle === pid) delete n.tasks[t.id];
    return n;
  }, `${PUZZLES[pid]?.title ?? 'The puzzle'} is ready to play again.`);
  return (
    <div className="content-well stack">
      <div className="space-between">
        <h2 className="hht-h2">{name}: fixes</h2>
        <span className="hht-muted">At {STOPS[p.stop].title}</span>
      </div>
      {note && <p className="hht-note" role="status">{note}</p>}
      <div className="hht-grid2">
        <div className="stack" style={{ gap: 6 }}>
          <h3 className="hht-h3">Open steps</h3>
          {open.length === 0 && <p className="hht-muted" style={{ margin: 0 }}>Nothing open. They are on the "Where next?" riddle, or waiting for the next chapter's day.</p>}
          {open.map((t) => (
            <div key={t.id} className="space-between hht-line">
              <span>{t.label} <span className="hht-muted">{t.detail}</span></span>
              <button type="button" className="btn btn-sm" onClick={() => change((x) => completeTask(x, t.id, new Date().toISOString(), 'teacher'), `Marked "${t.label}" done.`)}>Mark done</button>
            </div>
          ))}
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <h3 className="hht-h3">Help</h3>
          <div className="row-wrap" style={{ gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => change((x) => ({ ...x, hints: x.hints + 1 }), 'Gave 1 hint token.')}>Give 1 hint token</button>
            <button type="button" className="btn btn-sm" onClick={() => change((x) => ({ ...x, hints: x.hints + 3 }), 'Gave 3 hint tokens.')}>Give 3</button>
            <button type="button" className="btn btn-sm" onClick={() => change((x) => ({ ...x, freezes: x.freezes + 1 }), 'Gave a streak freeze.')} title="Covers one missed day">Give a streak freeze</button>
            <button type="button" className="btn btn-sm" onClick={() => change((x) => restoreStreak(x, cfg, dayOf(new Date())), 'Streak restored.')} title="Covers the missed days since their last daily challenge">Restore streak</button>
          </div>
          <div className="row-wrap" style={{ gap: 6, alignItems: 'center' }}>
            <select className="hht-in" value={puzzle} onChange={(e) => setPuzzle(e.target.value)} aria-label="Puzzle to reset">
              <option value="">Reset a puzzle here...</option>
              {puzzles.map((pid) => <option key={pid} value={pid}>{PUZZLES[pid]?.title ?? pid}</option>)}
            </select>
            <button type="button" className="btn btn-sm" disabled={!puzzle} onClick={() => { resetPuzzle(puzzle); setPuzzle(''); }}>Reset puzzle</button>
          </div>
          <div className="row-wrap" style={{ gap: 6, alignItems: 'center' }}>
            <select className="hht-in" value={target} onChange={(e) => setTarget(e.target.value as StopId)} aria-label="Move to chapter">
              {STOP_ORDER.map((id) => <option key={id} value={id}>{STOPS[id].title}</option>)}
            </select>
            <button type="button" className="btn btn-sm" disabled={target === p.stop || STOP_ORDER.indexOf(target) < STOP_ORDER.indexOf(p.stop)} onClick={() => change((x) => moveTo(x, target), `${name} is now at ${STOPS[target].title}.`)} title="Jumps the student forward. Earlier chapters count as done, so their clues and items are in the notebook.">Move here</button>
          </div>
          <div className="row-wrap" style={{ gap: 6, alignItems: 'center' }}>
            {!sure
              ? <button type="button" className="btn btn-sm hht-danger" onClick={() => setSure(true)}>Start {name} over</button>
              : (
                <>
                  <span>Erase all of {name}'s quest progress?</span>
                  <button type="button" className="btn btn-sm hht-danger" onClick={() => { resetProgress(sid); setSure(false); setNote(`${name} starts over from the beginning.`); }}>Yes, start over</button>
                  <button type="button" className="btn btn-sm" onClick={() => setSure(false)}>Keep it</button>
                </>
              )}
          </div>
        </div>
      </div>
      <p className="hht-muted" style={{ margin: 0 }}>
        Crossed out: {p.crossed.length ? p.crossed.map((c) => CHARS[c].name).join(', ') : 'nobody yet'}. Toys found: {p.toys.length} of {TOY_ORDER.length}. Phone calls: {SUSPECTS.filter((x) => (p.heard[`phone:${x}`] ?? []).length).length} of 8 suspects.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- Accusations and the Grand Reveal
function AccuseTab({ cfg }: { cfg: HeistConfig }) {
  const rows = useRows(cfg);
  const [step, setStep] = useState(0);
  const sent = rows.filter((r) => r.p?.accusation);
  const solved = sent.filter((r) => r.p!.accusation!.who === 'rudolph').length;
  const tally = SUSPECTS.map((x) => [x, sent.filter((r) => r.p!.accusation!.who === x).length] as [SuspectId, number]).filter(([, n]) => n > 0);
  const start = () => { saveConfig({ reveal: { at: new Date().toISOString(), solved, total: sent.length } }); setStep(0); };
  return (
    <>
      <div className="content-well stack">
        <div className="space-between">
          <h2 className="hht-h2">Accusations ({sent.length} of {rows.length})</h2>
          <span className="hht-muted">{tally.map(([x, n]) => `${CHARS[x].name}: ${n}`).join('. ') || 'None yet'}</span>
        </div>
        <table className="hht-table">
          <thead><tr><th>Student</th><th>Accused</th><th>Their 3 clue cards</th><th>In their words</th><th>Sent</th></tr></thead>
          <tbody>
            {rows.map(({ s, p }) => {
              const a = p?.accusation;
              return (
                <tr key={s.id}>
                  <td><b>{s.name}</b></td>
                  {!a ? <td colSpan={4} className="hht-muted">{p?.started ? `Not yet (at ${chapterName(p.stop)})` : 'Not started yet'}</td> : (
                    <>
                      <td><b className={a.who === 'rudolph' ? 'hht-right' : ''}>{CHARS[a.who].name}</b></td>
                      <td>{a.clues.map((c) => CLUES[c]?.title).filter(Boolean).join('; ')}</td>
                      <td>{a.why || <span className="hht-muted">(none)</span>}</td>
                      <td>{whenText(a.at)}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="content-well stack">
        <h2 className="hht-h2">The Grand Reveal</h2>
        {cfg.reveal ? (
          <>
            <p className="hht-note" style={{ margin: 0 }}>Started {whenText(cfg.reveal.at)}. {cfg.reveal.solved} of {cfg.reveal.total} detectives solved it. Every student now sees "Watch the Grand Reveal" on their Story tab, and accusations are locked.</p>
            <div className="row-wrap" style={{ gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={() => saveConfig({ reveal: { at: cfg.reveal!.at, solved, total: sent.length } })} title="Counts the accusations again">Update the count</button>
              <button type="button" className="btn btn-sm" onClick={() => saveConfig({ reveal: undefined })} title="Hides the reveal again and unlocks accusations">Undo the reveal</button>
            </div>
          </>
        ) : step === 0 ? (
          <div className="row-wrap" style={{ gap: 10, alignItems: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={() => setStep(1)}>Start the Grand Reveal</button>
            <span className="hht-muted">Shows every student who borrowed the boots, and locks accusations. You can undo it.</span>
          </div>
        ) : (
          <div className="row-wrap" style={{ gap: 10, alignItems: 'center' }}>
            <span><b>Reveal it to everyone now?</b> {rows.length - sent.length} student{rows.length - sent.length === 1 ? ' has' : 's have'} not sent an accusation yet.</span>
            <button type="button" className="btn btn-primary" onClick={start}>Yes, reveal it</button>
            <button type="button" className="btn" onClick={() => setStep(0)}>Not yet</button>
          </div>
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Preview
function PreviewTab() {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  const startOver = () => { try { localStorage.removeItem(PREVIEW_KEY); } catch { /* fine */ } setRun((n) => n + 1); };
  return (
    <div className="content-well stack">
      <p style={{ margin: 0 }}>The preview plays the whole quest with every chapter and every daily open, so you can play it start to finish today. The e-card step gets a <b>Pretend I sent it</b> button. Nothing here reaches a student.</p>
      <div className="row-wrap" style={{ gap: 8 }}>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Open the preview</button>
        <button type="button" className="btn" onClick={startOver}>Start the preview over</button>
      </div>
      {run > 0 && <p className="hht-note" role="status">The preview starts from the beginning next time you open it.</p>}
      {open && <HeistApp key={run} preview onExit={() => setOpen(false)} />}
    </div>
  );
}
