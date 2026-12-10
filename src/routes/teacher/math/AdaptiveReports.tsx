import { useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import { useStore } from '../../../store/store';
import { PlacementRunner, usePlacementBank, type SavedPlacement } from '../../student/PlacementTask';
import { LEVEL_HELP, conceptEvidence, levelLabel, minutesText, placementOwner, result, sessionTiming, startLevelFor, type PlacementBank, type PlacementSession } from '../../../lib/mathPlacement';
import { MASTERY_RULE, combinedLevel, loadAdaptiveBank, skills, itemById, stateFor, type AdaptState, type AdaptiveRun, type SkillInfo } from '../../../lib/adaptivePractice';
import { STEP_LABEL, STEP_SHORT, pathway, skillScores, type PathStep, type SkillScore } from '../../../lib/adaptivePathway';
import { driveUrl, fileLabel, pagesLabel, type McData, type McLesson } from './mathCurriculumTypes';
import { SKILL_LABEL, SkillCard, pct, type Show } from './AdaptiveScores';
import { AdaptiveRuns, ConceptNeedsPanel, PracticeControls, PracticeReport, SessionDetail, fmtDate } from './PlacementResults';
import { GrowthChart, bandOf, openLog } from './AssessmentGrowth';
import ReportsShelf from './AssessmentReports';
import { dailyRows, dailySvg } from './dailyChart';
import './mathCurriculum.css';
import './adaptiveScores.css';

// Build Queue 891 (her words: "for adaptive tab, for each student start with a path way like image 1, then show a chart
// like image 2 of by day. ... lets start with the assessment/adaptive score pages so they are desgined better, have no
// weird cut offs in text. add subtabs so its actually easy to see what to offer next, what skills, what lessons, links
// to curriculum pages. adaptive and assesmsnet shoukld become one tab called "Adaptive Reports" and it should have ways
// for me to cick into each assessment to see specifci but also see based on all their data. this is a vERy improtant
// feature for me and it needs to be designed well"). Academics > Math Curriculum > Adaptive Reports: one tab for the
// assessments and the everyday adaptive practice. Pick a student: their learning pathway by month across the top, the
// growth chart by day, then subtabs: Offer next, Skills, Lessons, Assessments (all of them together, or click into one),
// and Practice log.

type Sub = 'next' | 'skills' | 'lessons' | 'assess' | 'log';
const SUBS: [Sub, string, string][] = [
  ['next', 'Offer next', 'The next skills on the pathway, with what to do and the lessons for each'],
  ['skills', 'Skills', 'Every skill with its practice, assignment and assessment results'],
  ['lessons', 'Lessons', 'The Bridges and IM lessons for the pathway, month by month, with links to the curriculum pages'],
  ['assess', 'Assessments', 'Every assessment together, or click into one'],
  ['log', 'Practice log', 'Every practice question and adaptive assignment'],
];
const SCHOOL_MONTHS = ['September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May', 'June'];
const PER_MONTH = 3;

/** The months left in the school year, from this month (or September in the summer). */
function monthsLeft(): string[] {
  const i = SCHOOL_MONTHS.indexOf(new Date().toLocaleString('en-US', { month: 'long' }));
  return SCHOOL_MONTHS.slice(Math.max(0, i));
}

interface Ctx {
  data: McData; bank: PlacementBank; studentId: string; name: string; saved: SavedPlacement;
  look?: AdaptState; map: SkillInfo[]; info: Map<string, SkillInfo>; sessions: PlacementSession[];
  level: number; aLevel?: number; runs: AdaptiveRun[]; scores: Map<string, SkillScore>; path: PathStep[];
  months: { month: string; steps: PathStep[] }[]; lessonsOf: (id: string) => McLesson[];
}

function useCtx(data: McData, bank: PlacementBank, studentId: string, name: string, saved: SavedPlacement): Ctx {
  const look = useStore((s) => s.styleLooks.find((r) => r.ownerId === `adapt:${studentId}`)?.look) as AdaptState | undefined;
  const looks = useStore((s) => s.styleLooks);
  const map = skills();
  const info = useMemo(() => new Map(map.map((k) => [k.id, k])), [map]);
  const sessions = useMemo(() => [...(saved.sessions ?? []), ...(saved.current ? [saved.current] : [])], [saved]);
  const assessed = useMemo(() => conceptEvidence(bank, sessions.filter((x) => x.answers.length)), [bank, sessions]);
  const lastDone = [...(saved.sessions ?? [])].reverse().find((x) => x.finishedAt && x.answers.length);
  const aLevel = lastDone ? result(bank, lastDone).level : undefined;
  const level = combinedLevel(studentId, aLevel) ?? (look?.answered ? look.theta : aLevel) ?? 4.5;
  const runs = useMemo(() => looks.filter((r) => r.ownerId.startsWith(`adaptrun:${studentId}:`)).map((r) => r.look as unknown as AdaptiveRun).filter((r) => r && r.log), [looks, studentId]);
  const scores = useMemo(() => skillScores(map, look, assessed, (id) => itemById(id)?.topic, runs), [map, look, assessed, runs]);
  const ml = monthsLeft();
  // Build Queue 916: the pathway reads the engine's live state (newer assessments folded in, assessment seeds), the same as practice
  const live = useMemo(() => stateFor(studentId), [studentId, looks]);
  const path = useMemo(() => pathway(map, live, assessed, level, ml.length * PER_MONTH), [map, live, assessed, level, ml.length]);
  const months = ml.map((month, i) => ({ month, steps: path.slice(i * PER_MONTH, (i + 1) * PER_MONTH) })).filter((m) => m.steps.length);
  const dirTopic = useMemo(() => new Map(data.directory.flatMap((h) => h.topics.map((t) => [t.id, t] as const))), [data]);
  const lessonsOf = (tid: string) => { const t = dirTopic.get(tid); return t ? [...new Set([...t.strategies.flatMap((x) => x.lessons), ...t.lessons])].map((i) => data.lessons[i]).filter(Boolean) : []; };
  return { data, bank, studentId, name, saved, look, map, info, sessions, level, aLevel, runs, scores, path, months, lessonsOf };
}

// ---------- the top: pathway by month (her image 1) ----------
function PathwayBar({ c, onPick }: { c: Ctx; onPick: (id: string) => void }) {
  return (
    <div className="ar-panel">
      <div className="ar-panel-head">
        <h3>{c.name}'s learning pathway</h3>
        <span className="ar-legend">
          {(['review', 'now', 'gap', 'learning', 'next'] as const).map((w) => <span key={w} className={`ar-key as-why-${w}`} title={STEP_LABEL[w]}>{STEP_SHORT[w]}</span>)}
        </span>
      </div>
      <p className="ar-sub">What is recommended, in the order practice will work on it: reviews first, then the skill they are on now, gaps the assessments found, skills still being learned, then the next new skills near their level. Click a skill for its details and lessons.</p>
      {c.months.length ? (
        <div className="mc-bar ar-bar" style={{ gridTemplateColumns: `repeat(${c.months.length}, minmax(0, 1fr))` }}>
          <div className="mc-bar-track" aria-hidden />
          {c.months.map((m, i) => (
            <div key={m.month} className={`mc-tick ${i === 0 ? 'now' : ''}`}>
              <span className="mc-tick-circle ar-circle" style={{ borderColor: '#6d5bd0' }} aria-hidden />
              <div className="mc-tick-month">{m.month}{i === 0 && <span className="mc-now">Now</span>}</div>
              <ul className="ar-tick-items">
                {m.steps.map((p) => (
                  <li key={p.id}>
                    <button type="button" className={`ar-step as-why-${p.why}`} onClick={() => onPick(p.id)} title={`${STEP_LABEL[p.why]}. Click for details.`}>
                      {c.info.get(p.id)?.title ?? p.id}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : <p className="ar-sub">No steps yet: every skill near the level is mastered, set aside or skipped.</p>}
    </div>
  );
}

// ---------- the chart by day (her image 2) ----------
function DailyGrowth({ c }: { c: Ctx }) {
  const [table, setTable] = useState(false);
  const asm = c.sessions.filter((x) => x.finishedAt && x.answers.length).map((x) => { const r = result(c.bank, x); return { at: x.finishedAt!, level: r.level, label: r.levelLabel }; });
  const rows = dailyRows(c.look?.log ?? [], c.look?.answered ? c.look.theta : undefined, asm);
  const band = bandOf(c.level, Date.now());
  const week = rows.filter((r) => r.t >= Date.now() - 7 * 864e5);
  const weekN = week.reduce((a, r) => a + r.n, 0), weekR = week.reduce((a, r) => a + r.right, 0);
  const firstLevel = rows.find((r) => r.level != null)?.level;
  return (
    <div className="ar-panel">
      <div className="mp-growth-head ar-growth-head">
        <div title={LEVEL_HELP}><span className="ar-label">Current level</span><strong>{c.level.toFixed(1)}</strong><span className="ar-label">{levelLabel(c.level)}</span></div>
        <div><span className="ar-label">Benchmark</span><strong style={{ color: band.color }}>{band.label}</strong></div>
        <div><span className="ar-label">Practice level</span><strong>{c.look?.answered ? Number(c.look.theta).toFixed(1) : 'none yet'}</strong>{firstLevel != null && c.look?.answered ? <span className="ar-label">{c.look.theta - firstLevel >= 0 ? '+' : ''}{(c.look.theta - firstLevel).toFixed(1)} since the first day</span> : null}</div>
        <div><span className="ar-label">Latest assessment</span><strong>{c.aLevel != null ? c.aLevel.toFixed(1) : 'none yet'}</strong></div>
        <div><span className="ar-label">Last 7 days</span><strong>{weekN} questions</strong><span className="ar-label">{weekN ? `${Math.round((weekR / weekN) * 100)}% right first try` : 'no practice'}</span></div>
      </div>
      <div className="mp-growth-chart" dangerouslySetInnerHTML={{ __html: dailySvg(rows, 1160, 420) }} />
      <div className="ar-chart-legend">
        <span><i className="ar-dot" style={{ background: '#6d5bd0' }} /> Practice level at the end of each day</span>
        <span><i className="ar-dot ar-dot-big" style={{ background: '#c63d2f' }} /> Assessment (colored by benchmark)</span>
        <span>- - - Expected for grade 5</span>
        <span><i className="ar-sq" style={{ background: '#6d5bd0' }} /><i className="ar-sq" style={{ background: '#d6d0f5' }} /> Questions that day (dark part right first try)</span>
        <span className="ar-bands"><i style={{ background: '#e3f4ea' }} />At/Above <i style={{ background: '#e4edfb' }} />On Watch <i style={{ background: '#fdf3d9' }} />Intervention <i style={{ background: '#fbe3df' }} />Urgent</span>
      </div>
      <p className="ar-sub">Current level: the latest assessment and everyday practice combined (halfway between them once there are 20 or more practice answers).</p>
      {rows.length > 0 && <button type="button" className="btn btn-sm" onClick={() => setTable((v) => !v)}>{table ? 'Hide the days' : `Show each day (${rows.length})`}</button>}
      {table && (
        <table className="mp-table ar-table">
          <thead><tr><th>Day</th><th>Questions</th><th>Right first try</th><th>Practice level</th><th>Assessment</th></tr></thead>
          <tbody>{[...rows].reverse().map((r) => (
            <tr key={r.day}><td>{new Date(r.t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</td><td>{r.n || ''}</td><td>{r.n ? `${r.right} (${Math.round((r.right / r.n) * 100)}%)` : ''}</td><td>{r.level != null && r.n ? r.level.toFixed(2) : ''}</td><td>{r.assessments.map((a) => `${a.level.toFixed(1)}, ${a.label}`).join('; ')}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

// ---------- subtabs ----------
function OfferNext({ c, focus }: { c: Ctx; focus: string | null }) {
  const first = c.path.slice(0, 6);
  const extra = focus && !first.some((p) => p.id === focus) ? [focus] : [];
  return (
    <div className="ar-sub-body">
      <p className="ar-sub">The next {first.length} skills on {c.name}'s pathway, in order. Each one says what to do and links the Bridges and IM pages to teach and practice it.</p>
      {[...extra.map((id) => ({ id, why: undefined as PathStep['why'] | undefined })), ...first].map((p, i) => {
        const k = c.info.get(p.id); if (!k) return null;
        return (
          <div key={p.id} className="ar-numbered">
            <span className="ar-num">{extra.length && i === 0 ? '' : i + 1 - extra.length}</span>
            <SkillCard data={c.data} v={c.scores.get(p.id)!} info={k} level={c.level} step={c.path.find((x) => x.id === p.id)} lessons={c.lessonsOf(p.id)} studentId={c.studentId} ctrl={c.look?.ctrl} />
          </div>
        );
      })}
      {!first.length && <p className="ar-sub">Nothing to offer next: every skill near the level is mastered, set aside or skipped.</p>}
    </div>
  );
}

function SkillsTab({ c, focus, setFocus }: { c: Ctx; focus: string | null; setFocus: (id: string | null) => void }) {
  const [show, setShow] = useState<Show>('near');
  const stepOf = new Map(c.path.map((p) => [p.id, p]));
  const hasData = (v: SkillScore) => v.practice[0] + v.practice[1] + v.assessed[0] + v.assessed[1] + v.assigned[0] + v.assigned[1] > 0 || v.status !== 'new';
  const list = c.map.filter((k) => {
    const v = c.scores.get(k.id)!;
    if (k.id === focus) return true;
    if (show === 'all') return true;
    if (show === 'data') return hasData(v);
    return stepOf.has(k.id) || v.status === 'learning' || v.status === 'review' || Math.abs(k.diff - c.level) <= 0.75;
  });
  const groups = new Map<string, SkillInfo[]>();
  for (const k of list) groups.set(k.header, [...(groups.get(k.header) ?? []), k]);
  const counts = { new: 0, learning: 0, mastered: 0, review: 0 };
  for (const v of c.scores.values()) counts[v.status] += 1;
  return (
    <div className="ar-sub-body">
      <PracticeControls studentId={c.studentId} ctrl={c.look?.ctrl} />
      <p className="ar-sub">{counts.mastered} mastered, {counts.learning} learning, {counts.review} need review, {counts.new} not started. {MASTERY_RULE} Click a skill to open it.</p>
      <div className="as-filter">
        <span className="ar-label">Show:</span>
        {([['near', 'Near their level'], ['data', 'Every skill with answers'], ['all', `All ${c.map.length} skills`]] as [Show, string][]).map(([k, l]) => (
          <button key={k} type="button" className={`mc-chip ${show === k ? 'active' : ''}`} onClick={() => setShow(k)}>{l}</button>
        ))}
        <span className="ar-label">{list.length} shown</span>
      </div>
      <table className="mp-table ar-table ar-skill-table">
        <thead><tr><th>Skill</th><th>Status</th><th title={LEVEL_HELP}>Their level</th><th title={MASTERY_RULE}>Last 20</th><th>Practice</th><th>Assignments</th><th>Assessments</th><th>Pathway</th></tr></thead>
        <tbody>
          {[...groups.entries()].map(([h, ks]) => [
            <tr key={`h-${h}`} className="ar-group"><td colSpan={8}>{h}</td></tr>,
            ...ks.map((k) => {
              const v = c.scores.get(k.id)!, step = stepOf.get(k.id), open = focus === k.id;
              return [
                <tr key={k.id} className={`ar-row ${open ? 'open' : ''}`} onClick={() => setFocus(open ? null : k.id)} title={open ? 'Close' : 'Open this skill'}>
                  <td><span className={`ar-caret ${open ? 'open' : ''}`} aria-hidden />{k.title}<div className="ar-label">skill level {k.diff.toFixed(1)}</div></td>
                  <td><span className={`as-tag as-st-${v.status}`}>{SKILL_LABEL[v.status]}</span>{v.set && <span className="as-tag">Set</span>}{v.skipped && <span className="as-tag">Skipped</span>}</td>
                  <td>{v.level != null ? v.level.toFixed(1) : ''}</td>
                  <td>{v.window[0] ? `${v.window[1]} of ${v.window[0]}` : ''}</td>
                  <td>{v.practice[0] + v.practice[1] ? pct(v.practice[0], v.practice[1]) : ''}</td>
                  <td>{v.assigned[0] + v.assigned[1] ? pct(...v.assigned) : ''}</td>
                  <td>{v.assessed[0] + v.assessed[1] ? pct(...v.assessed) : ''}</td>
                  <td>{step ? <span className={`as-tag as-why-${step.why}`}>{c.path.indexOf(step) + 1}. {STEP_SHORT[step.why]}</span> : ''}</td>
                </tr>,
                open ? <tr key={`${k.id}-o`} className="ar-open"><td colSpan={8}><SkillCard data={c.data} v={v} info={k} level={c.level} step={step} lessons={c.lessonsOf(k.id)} studentId={c.studentId} ctrl={c.look?.ctrl} /></td></tr> : null,
              ];
            }),
          ])}
        </tbody>
      </table>
    </div>
  );
}

function LessonLinks({ data, l }: { data: McData; l: McLesson }) {
  return (
    <li className="ar-lesson">
      <div><span className={`mc-badge ${l.c === 'B' ? 'mc-badge-b' : 'mc-badge-im'}`}>{l.c}</span> <strong>{l.title}</strong> <span className="ar-label">{l.code}{l.std.length ? `, ${l.std.join(', ')}` : ''}</span></div>
      <ul className="ar-link-list">
        {l.links.map((k, i) => { const u = driveUrl(data, k.f); const p = pagesLabel(k); return <li key={i}>{u ? <a href={u} target="_blank" rel="noreferrer">{k.k}<span className="mc-pages"> · {fileLabel(k.f)}{p && `, ${p}`}</span></a> : k.k}</li>; })}
      </ul>
    </li>
  );
}

function LessonsTab({ c }: { c: Ctx }) {
  return (
    <div className="ar-sub-body">
      <p className="ar-sub">Every Bridges and IM lesson for the skills on {c.name}'s pathway, month by month. Each link opens the curriculum page in Drive.</p>
      {c.months.map((m) => (
        <div key={m.month} className="ar-month">
          <h4>{m.month}</h4>
          {m.steps.map((p) => {
            const ls = c.lessonsOf(p.id);
            return (
              <details key={p.id} className="ar-lesson-skill" open={m === c.months[0]}>
                <summary><span className={`as-tag as-why-${p.why}`}>{STEP_SHORT[p.why]}</span> <strong>{c.info.get(p.id)?.title}</strong> <span className="ar-label">{ls.length} lesson{ls.length === 1 ? '' : 's'}</span></summary>
                {ls.length ? <ul className="ar-lessons">{ls.map((l) => <LessonLinks key={l.code} data={c.data} l={l} />)}</ul> : <p className="ar-sub">No Bridges or IM lesson is linked to this skill yet.</p>}
              </details>
            );
          })}
        </div>
      ))}
      {!c.months.length && <p className="ar-sub">The pathway is empty, so there are no lessons to show.</p>}
    </div>
  );
}

function AssessmentsTab({ c }: { c: Ctx }) {
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  const [pick, setPick] = useState<number | 'all'>('all');
  const { sessions, bank, name, saved } = c;
  const shown = pick === 'all' ? null : sessions[pick];
  if (!sessions.length) return <div className="ar-sub-body"><p className="ar-sub">{name} has not taken an assessment yet. Give one with Launch assessment at the top.</p></div>;
  return (
    <div className="ar-sub-body">
      <div className="ar-pills" role="tablist">
        <button type="button" className={`mc-chip ${pick === 'all' ? 'active' : ''}`} onClick={() => setPick('all')}>All assessments together</button>
        {sessions.map((x, i) => (
          <button key={x.id} type="button" className={`mc-chip ${pick === i ? 'active' : ''}`} onClick={() => setPick(i)}>{fmtDate(x.finishedAt ?? x.startedAt)}{x.finishedAt ? '' : x.stoppedAt ? ' (stopped early)' : ' (in progress)'}</button>
        ))}
      </div>
      {pick === 'all' && (
        <>
          <div className="ar-panel">
            <h3>Over time</h3>
            <GrowthChart bank={bank} sessions={sessions} name={name} />
            <table className="mp-table ar-table">
              <thead><tr><th>Date</th><th>Start time</th><th>Minutes</th><th>Started at</th><th>Ended at</th><th>Change</th><th>Questions</th><th>Accuracy</th><th></th></tr></thead>
              <tbody>
                {sessions.map((x, i) => {
                  const r = x.answers.length ? result(bank, x) : null; const from = x.startTheta ?? 5; const ch = r ? r.level - from : 0;
                  return (
                    <tr key={x.id} className="ar-row" onClick={() => setPick(i)} title="Open this assessment">
                      <td>{fmtDate(x.finishedAt ?? x.startedAt)}{x.finishedAt ? '' : x.stoppedAt ? ' (stopped early)' : ' (in progress)'}</td>
                      <td>{sessionTiming(x).startClock}</td>
                      <td>{minutesText(sessionTiming(x).minutes)}</td>
                      <td>{from.toFixed(1)}</td>
                      <td>{r ? `${r.level.toFixed(1)}, ${r.levelLabel}` : 'no answers yet'}</td>
                      <td>{r ? `${ch >= 0 ? '+' : ''}${ch.toFixed(1)}` : ''}</td>
                      <td>{x.answers.length}</td>
                      <td>{x.answers.length ? `${Math.round((x.answers.filter((a) => a.correct).length / x.answers.length) * 100)}%` : ''}</td>
                      <td className="ar-nowrap"><button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setPick(i); }}>Open</button> <button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); openLog(bank, x, name); }} title="The full log in a new window to print, save as PDF or download">Log</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="ar-sub">The next assessment starts at {(startLevelFor(bank, saved.sessions) ?? 5).toFixed(1)}.</p>
          </div>
          <ConceptNeedsPanel bank={bank} sessions={sessions} name={name} />
          <ReportsShelf bank={bank} data={c.data} sessions={sessions} shown={sessions[sessions.length - 1]} name={name} studentId={c.studentId} />
        </>
      )}
      {shown && (
        <>
          <div className="ar-panel-head">
            <h3>Assessment on {fmtDate(shown.finishedAt ?? shown.startedAt)}</h3>
            <button type="button" className="btn btn-sm" onClick={() => openLog(bank, shown, name)}>Open the full log</button>
          </div>
          <ReportsShelf bank={bank} data={c.data} sessions={sessions} shown={shown} name={name} studentId={c.studentId} />
          <SessionDetail data={c.data} bank={bank} s={shown} name={name} all={sessions} />
        </>
      )}
      {saved.current && (
        <button type="button" className="btn btn-sm" style={{ marginTop: 12 }} onClick={() => { if (window.confirm(`Mark ${name}'s unfinished assessment as stopped? Every answer is kept, and the next one starts fresh.`) && saved.current) mergeStyleRow(placementOwner(c.studentId), { current: null, sessions: [...(saved.sessions ?? []), { ...saved.current, stoppedAt: new Date().toISOString(), currentId: undefined }] }); }}>
          Mark the unfinished assessment as stopped
        </button>
      )}
    </div>
  );
}

function LogTab({ c }: { c: Ctx }) {
  return (
    <div className="ar-sub-body">
      {c.look?.log?.length ? <PracticeReport bank={c.bank} look={c.look} name={c.name} defaultOpen /> : <p className="ar-sub">{c.name} has not practiced in the games or adaptive assignments yet.</p>}
      <AdaptiveRuns studentId={c.studentId} name={c.name} />
    </div>
  );
}

function StudentReport({ data, bank, studentId, name, saved }: { data: McData; bank: PlacementBank; studentId: string; name: string; saved: SavedPlacement }) {
  const c = useCtx(data, bank, studentId, name, saved);
  const [sub, setSub] = useState<Sub>('next');
  const [focus, setFocus] = useState<string | null>(null);
  const pick = (id: string) => {
    setFocus(id); setSub('skills');
    window.setTimeout(() => document.getElementById(`as-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };
  return (
    <div className="ar-student">
      <PathwayBar c={c} onPick={pick} />
      <DailyGrowth c={c} />
      <div className="ar-subtabs" role="tablist">
        {SUBS.map(([k, l, tip]) => (
          <button key={k} type="button" role="tab" aria-selected={sub === k} className={`ar-subtab ${sub === k ? 'active' : ''}`} onClick={() => setSub(k)} title={tip}>{l}</button>
        ))}
      </div>
      {sub === 'next' && <OfferNext c={c} focus={null} />}
      {sub === 'skills' && <SkillsTab c={c} focus={focus} setFocus={setFocus} />}
      {sub === 'lessons' && <LessonsTab c={c} />}
      {sub === 'assess' && <AssessmentsTab c={c} />}
      {sub === 'log' && <LogTab c={c} />}
    </div>
  );
}

export default function AdaptiveReports({ data }: { data: McData }) {
  const students = useStore((s) => s.students);
  const styleLooks = useStore((s) => s.styleLooks);
  const { bank, failed } = usePlacementBank();
  const [ready, setReady] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  useEffect(() => { void loadAdaptiveBank().then(() => setReady(skills().length > 0)); }, []);
  // Build Queue 840: the iPads save after every answer; read those rows every few seconds so a test shows here at once
  const [fresh, setFresh] = useState<Record<string, SavedPlacement>>({});
  const owners = students.map((x) => placementOwner(x.id)).join(',');
  useEffect(() => {
    if (!isSupabaseConfigured || !owners) return;
    let alive = true;
    const read = async () => {
      const { data } = await supabase.from('style_looks').select('owner_id, look').in('owner_id', owners.split(','));
      if (alive && data) setFresh(Object.fromEntries(data.map((r: { owner_id: string; look: unknown }) => [r.owner_id, r.look as SavedPlacement])));
    };
    read();
    const t = window.setInterval(read, 4000);
    return () => { alive = false; window.clearInterval(t); };
  }, [owners]);
  if (failed) return <section className="mc-card"><p>The math questions did not load. Refresh the page to try again.</p></section>;
  if (!bank || !ready) return <section className="mc-card"><p className="mc-sub">Loading...</p></section>;
  const savedFor = (id: string) => (fresh[placementOwner(id)] ?? styleLooks.find((r) => r.ownerId === placementOwner(id))?.look ?? {}) as SavedPlacement;
  const st = students.find((x) => x.id === pick) ?? null;
  return (
    <section className="mc-card ar-root">
      <div className="mc-card-head mp-head">
        <div>
          <h2>Adaptive Reports <span title={LEVEL_HELP} style={{ cursor: 'help', fontSize: '0.8em' }}>ⓘ</span></h2>
          <p className="ar-sub">Each student's assessments and everyday adaptive practice together: their learning pathway, growth by day, what to offer next, every skill, the lessons to teach it, and every assessment. Give an assessment with Launch assessment at the top.</p>
        </div>
        <button type="button" className="btn" onClick={() => setPreview(true)} title="Take the assessment yourself. Nothing is saved.">Try it yourself</button>
      </div>
      <div className="ar-students">
        {students.map((x) => {
          const sv = savedFor(x.id);
          const last = [...(sv.sessions ?? [])].reverse().find((y) => y.finishedAt && y.answers.length);
          const ad = styleLooks.find((r) => r.ownerId === `adapt:${x.id}`)?.look as AdaptState | undefined;
          return (
            <button key={x.id} type="button" className={`ar-student-card ${pick === x.id ? 'active' : ''}`} onClick={() => setPick(x.id)}>
              <strong>{x.name}</strong>
              <span>{sv.current ? `Assessment in progress, ${sv.current.answers.length} answered` : last ? `Assessment ${result(bank, last).level.toFixed(1)}, ${fmtDate(last.finishedAt)}` : 'No assessment yet'}</span>
              <span>{ad?.answered ? `Practice ${Number(ad.theta).toFixed(1)}, ${ad.answered} answered, ${Math.round(((ad.right ?? 0) / ad.answered) * 100)}% right` : 'No practice yet'}</span>
            </button>
          );
        })}
      </div>
      {!st && <p className="ar-sub" style={{ marginTop: 12 }}>Pick a student to see their report.</p>}
      {st && <StudentReport key={st.id} data={data} bank={bank} studentId={st.id} name={st.name} saved={savedFor(st.id)} />}
      {preview && (
        <div className="mc-modal-back" onClick={() => setPreview(false)}>
          <div className="mc-modal mp-preview" role="dialog" aria-modal="true" aria-label="Try the assessment" onClick={(e) => e.stopPropagation()}>
            <div className="mc-modal-head" style={{ borderColor: '#6d5bd0' }}>
              <h2>Try the assessment</h2>
              <button className="mc-close" onClick={() => setPreview(false)} aria-label="Close" title="Close">×</button>
            </div>
            <div className="mc-modal-body">
              <PlacementRunner student={null} bank={bank} saved={{}} onSave={() => {}} onFinish={() => setPreview(false)} onExit={() => setPreview(false)} preview />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
