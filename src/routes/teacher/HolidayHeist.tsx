import { useMemo, useState } from 'react';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import HeistApp from '../../components/heist/HeistApp';
import { NATIVE_GAME_CARDS } from '../../lib/nativeGames';
import { useMusicTracks } from '../../lib/musicLibrary';
import { WIDGETS } from '../../lib/desktop';
import { CASES, ERRANDS, PUZZLES, STOPS, STOP_ORDER, WEEKS, LETTER_DAYS, COUNTRIES, placeOf } from '../../lib/heist/data';
import {
  ALL_TASKS, caseNoOf, completeTask, dayOf, detailOf, isDone, labelOf, lettersEarned, openTasks, questEnd,
  restoreStreak, streakOf, targetOf, isClosed, isLive,
} from '../../lib/heist/state';
import { PREVIEW_KEY, progressFrom, readProgress, resetProgress, saveConfig, saveProgress, useHeistConfig } from '../../lib/heist/events';
import type { HeistConfig, HeistProgress, StopId, Task } from '../../lib/heist/types';
import './holidayHeist.css';

// Holiday Heist setup (Build Queue 897, her plan: docs/holiday-heist/HOLIDAY_HEIST_PLAN.md). Laptop first, one tab at a
// time: Launch (who plays, when it ends, the reward), Tasks (the targets she sets), Progress (where each student is,
// with fixes) and Preview (play it yourself; nothing is saved to a student).
type Tab = 'launch' | 'tasks' | 'progress' | 'preview';
const TABS: { id: Tab; label: string; tip: string }[] = [
  { id: 'launch', label: 'Launch', tip: 'The quest is on for every student by default. Pick students to limit it, set the last day and the reward, or pause it.' },
  { id: 'tasks', label: 'Tasks', tip: 'Set the targets for the tasks that use other apps, and the weekly errands.' },
  { id: 'progress', label: 'Progress', tip: 'See where each student is and fix anything that went wrong.' },
  { id: 'preview', label: 'Preview', tip: 'Play the quest yourself. Your test run is saved on this laptop only.' },
];

const TEACHER_TASKS: { task: Task; stop: StopId }[] = Object.values(ALL_TASKS).filter((e) => e.task.setByTeacher);
const GAMES = [...new Set(NATIVE_GAME_CARDS.map((g) => g.title))].sort();
const APPS: [string, string][] = ([
  ['/student/alchemy', 'Alchemy'], ['/student/science-lab', 'Science Lab'], ['/student/grammar-gus', 'Grammar Gus'], ['/student/library', 'Library'],
  ['/student/supernature', 'Supernature'], ['/student/world-box', 'World Box'], ['/student/diary', 'Diary'], ['/student/cinema', 'Cinema'],
  ...NATIVE_GAME_CARDS.map((g) => [g.route.split('?')[0], g.title] as [string, string]),
] as [string, string][]).filter((a, i, all) => all.findIndex((b) => b[0] === a[0]) === i);
const KIND_LABEL: Record<string, string> = { questions: 'Questions right', time: 'Time in an app', song: 'Song', video: 'Video', game: 'Game rounds' };

const endDateOf = (cfg: HeistConfig) => dayOf(questEnd(cfg));
const whenText = (iso?: string) => (iso ? new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Never');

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
              {isLive(cfg) ? (isClosed(cfg) ? 'Case closed' : cfg.students.length ? `Live for ${cfg.students.length} student${cfg.students.length === 1 ? '' : 's'}` : 'Live for everyone') : 'Paused'}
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
        {tab === 'tasks' && <TasksTab cfg={cfg} />}
        {tab === 'progress' && <ProgressTab cfg={cfg} />}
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
  return (
    <>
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
            <b>{cfg.launchedAt ? whenText(cfg.launchedAt) : 'Dec 8 (on for everyone by default)'}</b>
          </div>
        </div>
        <label className="hht-check" title="Takes the Holiday Heist widget off every student's Computer. Their progress is kept.">
          <input type="checkbox" checked={!!cfg.hideWidget} onChange={(e) => saveConfig({ hideWidget: e.target.checked })} /> Hide the widget from students
        </label>
      </div>
      <div className="content-well stack">
        <h2 className="hht-h2">The final reward</h2>
        <p className="hht-muted" style={{ margin: 0 }}>Shown on the reward screen after the last case. Leave it empty to show only the certificate and the boots.</p>
        <textarea className="hht-text" rows={2} value={reward} placeholder="For example: a pajama movie day with hot chocolate" onChange={(e) => setReward(e.target.value)} onBlur={() => reward !== cfg.reward && saveConfig({ reward })} />
      </div>
      <div className="content-well row-wrap" style={{ gap: 10, alignItems: 'center' }}>
        {!live
          ? <button type="button" className="btn btn-primary" onClick={launch}>Start the quest again</button>
          : <button type="button" className="btn" onClick={() => saveConfig({ launched: false })} title="Hides the quest from students until you launch again. Progress is kept.">Pause the quest</button>}
        <span className="hht-muted">{live ? 'Students see the widget on their Computer.' : 'Paused: nothing shows to students. Their progress is kept.'}</span>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Tasks
function useNames() {
  const tracks = useMusicTracks();
  const videos = useStore((s) => s.cinemaVideos);
  return {
    tracks, videos,
    names: {
      song: (id: string) => tracks.find((t) => t.id === id)?.title ?? 'the song',
      video: (id: string) => videos.find((v) => v.id === id)?.title ?? 'the video',
      app: (r: string) => APPS.find((a) => a[0] === r)?.[1] ?? r,
      game: (g: string) => g,
    },
  };
}

function TasksTab({ cfg }: { cfg: HeistConfig }) {
  const { tracks, videos, names } = useNames();
  const setTask = (id: string, patch: HeistConfig['tasks'][string]) => saveConfig({ tasks: { ...cfg.tasks, [id]: { ...(cfg.tasks[id] ?? {}), ...patch } } });
  const setErrand = (week: string, patch: HeistConfig['errands'][string]) => saveConfig({ errands: { ...cfg.errands, [week]: { ...(cfg.errands[week] ?? {}), ...patch } } });
  const num = (v: string) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, 500) : undefined; };
  return (
    <>
      <div className="content-well stack">
        <h2 className="hht-h2">Quest tasks that use other apps</h2>
        <table className="hht-table">
          <thead><tr><th>Stop</th><th>Task</th><th>Kind</th><th>Target</th><th>Students see</th></tr></thead>
          <tbody>
            {TEACHER_TASKS.map(({ task: t, stop }) => {
              const o = cfg.tasks[t.id] ?? {};
              return (
                <tr key={t.id}>
                  <td>{STOPS[stop].title}</td>
                  <td><input className="hht-in" value={o.label ?? ''} placeholder={t.label} onChange={(e) => setTask(t.id, { label: e.target.value || undefined })} title="Rename the task (optional)" /></td>
                  <td>{KIND_LABEL[t.kind] ?? t.kind}</td>
                  <td className="hht-target">
                    {(t.kind === 'questions' || t.kind === 'game') && (
                      <>
                        <input className="hht-in num" type="number" min={1} value={targetOf(t, cfg)} onChange={(e) => setTask(t.id, { count: num(e.target.value) })} aria-label="How many" />
                        <select className="hht-in" value={o.game ?? ''} onChange={(e) => setTask(t.id, { game: e.target.value || undefined })} aria-label="Which game">
                          <option value="">Any game</option>
                          {GAMES.map((g) => <option key={g} value={g}>{g}</option>)}
                        </select>
                      </>
                    )}
                    {t.kind === 'time' && (
                      <>
                        <input className="hht-in num" type="number" min={1} value={targetOf(t, cfg) / 60} onChange={(e) => setTask(t.id, { minutes: num(e.target.value) })} aria-label="Minutes" />
                        <span>min in</span>
                        <select className="hht-in" value={o.app ?? t.app ?? ''} onChange={(e) => setTask(t.id, { app: e.target.value || undefined })} aria-label="Which app">
                          {APPS.map(([r, n]) => <option key={r} value={r}>{n}</option>)}
                        </select>
                      </>
                    )}
                    {t.kind === 'song' && (
                      <select className="hht-in" value={o.song ?? ''} onChange={(e) => setTask(t.id, { song: e.target.value || undefined })} aria-label="Which song">
                        <option value="">Any song</option>
                        {tracks.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                      </select>
                    )}
                    {t.kind === 'video' && (
                      <select className="hht-in" value={o.video ?? ''} onChange={(e) => setTask(t.id, { video: e.target.value || undefined })} aria-label="Which video">
                        <option value="">Any video</option>
                        {videos.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
                      </select>
                    )}
                  </td>
                  <td className="hht-muted">{detailOf(t, cfg, names)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="content-well stack">
        <h2 className="hht-h2">Weekly errands <i title="Azalea's errands reset each week. Pick the song, video, game and app for each week. Empty means any one counts.">ⓘ</i></h2>
        <table className="hht-table">
          <thead><tr><th>Week</th><th>New Tunes song</th><th>Movie Night video</th><th>Game Champ game</th><th>Agency Upgrade app</th></tr></thead>
          <tbody>
            {WEEKS.map((w) => {
              const o = cfg.errands[w.id] ?? {};
              return (
                <tr key={w.id}>
                  <td>{w.label}</td>
                  <td><select className="hht-in" value={o.song ?? ''} onChange={(e) => setErrand(w.id, { song: e.target.value || undefined })}><option value="">Any song</option>{tracks.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></td>
                  <td><select className="hht-in" value={o.video ?? ''} onChange={(e) => setErrand(w.id, { video: e.target.value || undefined })}><option value="">Any video</option>{videos.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}</select></td>
                  <td><select className="hht-in" value={o.game ?? ''} onChange={(e) => setErrand(w.id, { game: e.target.value || undefined })}><option value="">Any game</option>{GAMES.map((g) => <option key={g} value={g}>{g}</option>)}</select></td>
                  <td><select className="hht-in" value={o.app ?? ''} onChange={(e) => setErrand(w.id, { app: e.target.value || undefined })}><option value="">Any app</option>{WIDGETS.filter((x) => x.key !== 'heist').map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}</select></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="hht-muted" style={{ margin: 0 }}>Every week: {ERRANDS.map((e) => `${e.title} (${e.detail})`).join(', ')}.</p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Progress
function ProgressTab({ cfg }: { cfg: HeistConfig }) {
  const students = useStore((s) => s.students);
  const looks = useStore((s) => s.styleLooks);
  const [pick, setPick] = useState<string | null>(null);
  const today = dayOf(new Date());
  const rows = useMemo(() => students.filter((s) => !cfg.students.length || cfg.students.includes(s.id)).map((s) => ({ s, p: progressFrom(looks, s.id) })), [students, cfg.students, looks]);
  const picked = rows.find((r) => r.s.id === pick);
  if (rows.length === 0) return <div className="content-well"><p className="hht-muted" style={{ margin: 0 }}>No students yet.</p></div>;
  return (
    <>
      <div className="content-well stack">
        <table className="hht-table hover">
          <thead><tr><th>Student</th><th>Case</th><th>Where</th><th>Tasks here</th><th>Streak</th><th>Letters</th><th>Hint tokens</th><th>Hints used</th><th>Wrong tries</th><th>Last active</th></tr></thead>
          <tbody>
            {rows.map(({ s, p }) => {
              const here = p ? STOPS[p.stop] : null;
              return (
                <tr key={s.id} className={pick === s.id ? 'on' : ''} onClick={() => setPick(s.id)} title="Open this student's fixes">
                  <td><b>{s.name}</b></td>
                  {!p || !p.started ? <td colSpan={9} className="hht-muted">Not started yet</td> : (
                    <>
                      <td>{p.finished ? 'Done' : `${caseNoOf(p)} of 7`}</td>
                      <td>{here?.title}</td>
                      <td>{here!.tasks.filter((t) => isDone(p, t.id)).length} of {here!.tasks.length}</td>
                      <td>{streakOf(p, cfg, today)}</td>
                      <td>{lettersEarned(p)} of {LETTER_DAYS.length}</td>
                      <td>{p.hints}</td>
                      <td>{p.hintsUsed}</td>
                      <td>{Object.values(p.wrong).reduce((a, b) => a + b, 0)}</td>
                      <td>{whenText(p.lastActive)}</td>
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
  const [moveTo, setMoveTo] = useState<StopId>(p?.stop ?? 'np');
  const [puzzle, setPuzzle] = useState('');
  const [sure, setSure] = useState(false);
  const [note, setNote] = useState('');
  const { names } = useNames();
  // Always change the newest saved copy, so a fix never undoes what the student just did.
  const change = (f: (x: HeistProgress) => HeistProgress, msg: string) => { const cur = readProgress(sid); if (!cur) return; saveProgress(sid, f(cur)); setNote(msg); };
  if (!p || !p.started) {
    return <div className="content-well"><h2 className="hht-h2">{name}</h2><p className="hht-muted" style={{ margin: 0 }}>{name} has not opened the quest yet. Fixes show up once they start.</p></div>;
  }
  const open = openTasks(p);
  const puzzles = STOPS[p.stop].tasks.filter((t) => t.kind === 'puzzle' && t.puzzle).map((t) => t.puzzle!);
  const moveStop = (to: StopId) => change((x) => {
    // Everything before the new stop counts as done, so the items later stops need are in the bag.
    let n = x;
    const upTo = STOP_ORDER.indexOf(to);
    for (const id of STOP_ORDER.slice(0, upTo)) for (const t of STOPS[id].tasks) if (!t.optional) n = completeTask(n, t.id, new Date().toISOString(), 'teacher');
    const caseNo = STOPS[to].caseNo;
    const before = CASES.filter((c) => c.no < caseNo).map((c) => c.no);
    return { ...n, stop: to, pending: undefined, route: n.route.includes(to) ? n.route : [...n.route, to], caseEnds: [...new Set([...n.caseEnds, ...before])], openings: [...new Set([...n.openings, ...before, caseNo])] };
  }, `${name} is now at ${STOPS[to].title}.`);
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
        <span className="hht-muted">At {STOPS[p.stop].title}{COUNTRIES[placeOf(p.stop)] ? ` (${COUNTRIES[placeOf(p.stop)].name})` : ''}</span>
      </div>
      {note && <p className="hht-note" role="status">{note}</p>}
      <div className="hht-grid2">
        <div className="stack" style={{ gap: 6 }}>
          <h3 className="hht-h3">Open tasks</h3>
          {open.length === 0 && <p className="hht-muted" style={{ margin: 0 }}>Nothing open. They can pick where to fly next.</p>}
          {open.map((t) => (
            <div key={t.id} className="space-between hht-line">
              <span>{labelOf(t, cfg)} <span className="hht-muted">{detailOf(t, cfg, names)}{p.tasks[t.id]?.prog ? ` (${t.kind === 'time' ? `${Math.floor((p.tasks[t.id].prog ?? 0) / 60)} min` : p.tasks[t.id].prog} so far)` : ''}</span></span>
              <button type="button" className="btn btn-sm" onClick={() => change((x) => completeTask(x, t.id, new Date().toISOString(), 'teacher'), `Marked "${labelOf(t, cfg)}" done.`)}>Mark done</button>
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
            <select className="hht-in" value={moveTo} onChange={(e) => setMoveTo(e.target.value as StopId)} aria-label="Move to stop">
              {STOP_ORDER.map((id) => <option key={id} value={id}>Case {STOPS[id].caseNo}: {STOPS[id].title}</option>)}
            </select>
            <button type="button" className="btn btn-sm" disabled={moveTo === p.stop} onClick={() => moveStop(moveTo)} title="Jumps the student here. Earlier stops count as done so they have the items they need.">Move here</button>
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
        Items: {p.items.length ? p.items.join(', ') : 'none'}. Toys found: {p.toys.length} of 15. Daily challenges solved: {Object.keys(p.dailies).length}.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- Preview
function PreviewTab() {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  const startOver = () => { try { localStorage.removeItem(PREVIEW_KEY); } catch { /* fine */ } setRun((n) => n + 1); };
  return (
    <div className="content-well stack">
      <p style={{ margin: 0 }}>The preview plays the whole quest as if it were launched today. Tasks that use other apps get a <b>Pretend done</b> button so you can move on. Nothing here reaches a student.</p>
      <div className="row-wrap" style={{ gap: 8 }}>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>Open the preview</button>
        <button type="button" className="btn" onClick={startOver}>Start the preview over</button>
      </div>
      {run > 0 && <p className="hht-note" role="status">The preview starts from the beginning next time you open it.</p>}
      {open && <HeistApp key={run} preview onExit={() => setOpen(false)} />}
    </div>
  );
}
