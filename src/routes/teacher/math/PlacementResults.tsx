import { useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import { useStore } from '../../../store/store';
import { PlacementRunner, usePlacementBank, type SavedPlacement } from '../../student/PlacementTask';
import { CONCEPT_CALL_LABEL, SUPPORT_LABELS, conceptNeeds, minutesText, levelLabel, placementOwner, sessionTiming, result, startLevelFor, type PlacementBank, type PlacementSession, type TopicStatus } from '../../../lib/mathPlacement';
import type { McData } from './mathCurriculumTypes';
import { loadAdaptiveBank, setSkillByHand, skillStatus, type AdaptState, type AdaptiveRun, type SkillStatus } from '../../../lib/adaptivePractice';
import { driveUrl } from './mathCurriculumTypes';
import AssessmentLauncher from './AssessmentLauncher';
import ReportsShelf from './AssessmentReports';
import { GrowthChart, openLog } from './AssessmentGrowth';
import { PersonalPlanSection, ReportCardSection, ReviewsSection, SkillsReportButton } from './PlacementReports';

// Academics > Math Curriculum > Placement (Build Queue 780). Each student's
// math assessment: the level it settled on, every question with their answer,
// which topics look mastered, ready to learn now, or not yet, and whether
// the rest of her Math At A Glance fits that student.

const STATUS_LABEL: Record<TopicStatus, string> = { mastered: 'Looks mastered', learning: 'Learn now', notYet: 'Not yet' };
const SCHOOL_MONTHS = ['September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May', 'June'];

function fmtDate(iso?: string) {
  return iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}

// Build Queue 852: the games' practice, skill by skill: not started, learning, mastered, needs review. A click moves a
// skill by hand.
const SKILL_LABEL: Record<SkillStatus, string> = { new: 'Not started', learning: 'Learning', mastered: 'Mastered', review: 'Needs review' };
function PracticeSkillGrid({ bank, studentId, name }: { bank: PlacementBank; studentId: string; name: string }) {
  const look = useStore((s) => s.styleLooks.find((r) => r.ownerId === `adapt:${studentId}`)?.look) as AdaptState | undefined;
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { void loadAdaptiveBank(); }, []);
  const groups = useMemo(() => {
    const g = new Map<string, PlacementBank['topics']>();
    for (const t of [...bank.topics].sort((a, b) => a.diff - b.diff)) g.set(t.header, [...(g.get(t.header) ?? []), t]);
    return [...g.entries()];
  }, [bank]);
  const counts = { new: 0, learning: 0, mastered: 0, review: 0 } as Record<SkillStatus, number>;
  for (const t of bank.topics) counts[skillStatus(look?.skills?.[t.id])] += 1;
  const focus = look?.back?.topic ?? look?.focus;
  return (
    <div className="mp-over-time">
      <h3 title="From the questions in the games while no question set is starred. Each skill has its own level. A skill is mastered at 9 of its last 10 right on 2 or more days, and a mastered skill comes back for review about 1 question in 5.">Practice skills in the games</h3>
      <p className="mc-meta">
        {look?.answered ? `${look.answered} answered, overall about ${Number(look.theta).toFixed(1)}. ` : `${name} has not practiced in the games yet. `}
        {counts.mastered} mastered, {counts.learning} learning, {counts.review} need review, {counts.new} not started.
        {focus ? ` Working on now: ${bank.topics.find((t) => t.id === focus)?.title ?? focus}.` : ''} Click a skill to move it by hand.
      </p>
      <div className="sk-grid">
        {groups.map(([header, ts]) => (
          <div key={header} className="sk-row">
            <span className="sk-head">{header}</span>
            <div className="sk-cells">
              {ts.map((t) => {
                const k = look?.skills?.[t.id], st = skillStatus(k);
                const right = k?.h.reduce((a, [x]) => a + x, 0) ?? 0;
                return (
                  <span key={t.id} className="sk-wrap">
                    <button type="button" className={`sk-cell sk-${st}${focus === t.id ? ' sk-now' : ''}`} onClick={() => setOpen(open === t.id ? null : t.id)}
                      title={`${t.title}: ${SKILL_LABEL[st]}${k?.n ? `, ${right} of the last ${k.h.length} right, level ${k.r.toFixed(1)}` : ''}${k?.by ? ' (set by hand)' : ''}`}>
                      {t.title}
                    </button>
                    {open === t.id && (
                      <span className="sk-menu" role="menu">
                        <button type="button" className="btn btn-sm" onClick={() => { setSkillByHand(studentId, t.id, 'mastered'); setOpen(null); }}>Mark mastered</button>
                        <button type="button" className="btn btn-sm" onClick={() => { setSkillByHand(studentId, t.id, 'learning'); setOpen(null); }}>Practice this next</button>
                        <button type="button" className="btn btn-sm" onClick={() => { setSkillByHand(studentId, t.id, 'new'); setOpen(null); }}>Clear</button>
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="mc-meta"><span className="sk-key sk-new" /> Not started <span className="sk-key sk-learning" /> Learning <span className="sk-key sk-mastered" /> Mastered <span className="sk-key sk-review" /> Needs review</p>
    </div>
  );
}

// Build Queue 860: what all the assessments together say about each concept, clearest needs first.
// Build Queue 871: the adaptive Math Curriculum assignments this student has done, with where each started and ended.
function AdaptiveRuns({ studentId, name }: { studentId: string; name: string }) {
  const looks = useStore((s) => s.styleLooks);
  const runs = looks.filter((r) => r.ownerId.startsWith(`adaptrun:${studentId}:`)).map((r) => r.look as unknown as AdaptiveRun)
    .filter((r) => r && r.log).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  if (!runs.length) return null;
  return (
    <div className="mp-over-time">
      <h3 title="Assignments made with Adaptive Math Curriculum in Assignments. Each one starts at the level shown and moves with every first answer.">Adaptive assignments for {name}</h3>
      <table className="mp-table">
        <thead><tr><th>Date</th><th>Assignment</th><th>Started at</th><th>Ended at</th><th>Questions</th><th>Right first try</th></tr></thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.startedAt}>
              <td>{fmtDate(r.startedAt)}{r.finishedAt ? '' : ' (in progress)'}</td>
              <td>{r.title ?? 'Adaptive math'}</td>
              <td>{r.startLevel.toFixed(1)}, {levelLabel(r.startLevel)}</td>
              <td>{r.answered ? `${r.s.theta.toFixed(1)}, ${levelLabel(r.s.theta)}` : ''}</td>
              <td>{r.answered}{r.count ? ` of ${r.count}` : ''}</td>
              <td>{r.answered ? `${r.right} (${Math.round((r.right / r.answered) * 100)}%)` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConceptNeedsPanel({ bank, sessions, name }: { bank: PlacementBank; sessions: PlacementSession[]; name: string }) {
  const [showAll, setShowAll] = useState(false);
  const withAnswers = sessions.filter((x) => x.answers.length > 0);
  const last = [...withAnswers].reverse()[0];
  const level = last ? result(bank, last).level : 5;
  const list = useMemo(() => conceptNeeds(bank, withAnswers, level), [bank, withAnswers, level]);
  if (!withAnswers.length) return null;
  const focus = list.filter((c) => c.call === 'need' || c.call === 'shaky' || c.call === 'maybe');
  const checking = list.filter((c) => c.call === 'unclear');
  const rest = list.filter((c) => !focus.includes(c) && !checking.includes(c));
  const row = (c: (typeof list)[number]) => (
    <tr key={c.id}><td>{c.title}<div className="mc-meta">{c.header}</div></td><td><strong>{CONCEPT_CALL_LABEL[c.call]}</strong></td><td>{c.why}</td></tr>
  );
  return (
    <div className="mp-over-time">
      <h3 title="Every assessment adds to this. After the first few questions, each assessment leans toward the concepts that are still unclear, so the picture gets sharper each time.">Concepts {name} needs</h3>
      <p className="mc-meta">From {withAnswers.length} assessment{withAnswers.length === 1 ? '' : 's'}, at about {level.toFixed(1)}. Each new assessment checks the concepts that are still unclear first.</p>
      {focus.length ? (
        <table className="mp-table"><thead><tr><th>Concept</th><th>What it shows</th><th>Why</th></tr></thead><tbody>{focus.map(row)}</tbody></table>
      ) : <p className="mc-meta">No concept shows a clear need yet.</p>}
      {checking.length > 0 && <p className="mc-meta">Still checking near the level: {checking.map((c) => c.title).join('; ')}.</p>}
      <button type="button" className="btn btn-sm" onClick={() => setShowAll((v) => !v)}>{showAll ? 'Hide the other concepts' : `Show the other ${rest.length} concepts`}</button>
      {showAll && <table className="mp-table" style={{ marginTop: 8 }}><tbody>{rest.map(row)}</tbody></table>}
    </div>
  );
}

function SessionDetail({ data, bank, s, name, all }: { data: McData; bank: PlacementBank; s: PlacementSession; name: string; all: PlacementSession[] }) {
  const r = useMemo(() => result(bank, s), [bank, s]);
  const byItem = useMemo(() => new Map(bank.items.map((i) => [i.id, i])), [bank]);
  const status = useMemo(() => new Map(r.topics.map((t) => [t.id, t])), [r]);
  const topicTitle = useMemo(() => new Map(bank.topics.map((t) => [t.id, t])), [bank]);
  const learnNow = bank.topics.filter((t) => status.get(t.id)?.status === 'learning');
  const nowIdx = SCHOOL_MONTHS.indexOf(new Date().toLocaleString('en-US', { month: 'long' }));
  const months = data.glance.filter((m) => SCHOOL_MONTHS.indexOf(m.month) >= Math.max(0, nowIdx));

  const fit = (topicIds: string[]) => {
    const st = topicIds.map((t) => status.get(t.split('/')[0])?.status).filter(Boolean) as TopicStatus[];
    if (!st.length) return { label: 'Not checked', cls: 'none' };
    if (st.every((x) => x === 'mastered')) return { label: 'Looks mastered', cls: 'mastered' };
    if (st.every((x) => x !== 'notYet')) return { label: 'Ready', cls: 'ready' };
    if (st.some((x) => x !== 'notYet')) return { label: 'Stretch', cls: 'stretch' };
    return { label: 'Not ready yet', cls: 'notyet' };
  };
  const fits = months.flatMap((m) => m.items.map((it) => fit(it.topics).cls));
  const behind = fits.filter((c) => c === 'notyet').length;

  return (
    <div className="mp-detail">
      <div className="mp-summary">
        <div>
          <div className="mc-meta">Level</div>
          <div className="mp-level">{r.levelLabel}</div>
          <div className="mc-meta">{r.level.toFixed(2)} on the grade scale, where 5.0 is the start of grade 5</div>
        </div>
        <div>
          <div className="mc-meta">Questions</div>
          <div className="mp-level">{r.correct} of {r.total} right</div>
          <div className="mc-meta">{s.finishedAt ? `Finished ${fmtDate(s.finishedAt)}` : `Started ${fmtDate(s.startedAt)}, not finished`}</div>
          {/* Build Queue 863: start time and total minutes */}
          <div className="mc-meta">Started at {sessionTiming(s).startClock}, {minutesText(sessionTiming(s).minutes)} in all</div>
        </div>
      </div>

      <div className="mp-report-actions">
        <SkillsReportButton bank={bank} data={data} s={s} name={name} />
      </div>

      <h3>Does the rest of your Math At A Glance fit?</h3>
      <p className="mc-sub">
        {behind > 0
          ? `${behind} of the remaining concepts look out of reach right now. A personal plan for this student may fit better.`
          : 'The remaining concepts look within reach for this student.'}
      </p>
      <table className="mp-table">
        <thead><tr><th>Month</th><th>Concept</th><th>Fit</th></tr></thead>
        <tbody>
          {months.flatMap((m) => m.items.map((it) => {
            const f = fit(it.topics);
            return (
              <tr key={m.month + it.title}>
                <td>{m.month}</td>
                <td>{it.title}</td>
                <td><span className={`mp-chip ${f.cls}`}>{f.label}</span></td>
              </tr>
            );
          }))}
        </tbody>
      </table>

      <h3>Learn now</h3>
      <p className="mc-sub">Topics right at this student's level, easiest first.</p>
      {learnNow.length ? (
        <ul className="mp-learn">{learnNow.map((t) => <li key={t.id}><strong>{t.title}</strong> <span className="mc-meta">{t.header}</span></li>)}</ul>
      ) : <p className="mc-sub">None found.</p>}

      <h3>Every question</h3>
      <table className="mp-table">
        <thead><tr><th>#</th><th>Question</th><th>From</th><th>Their answer</th><th>Answer</th><th></th><th>Time</th><th>Tools used</th></tr></thead>
        <tbody>
          {s.answers.map((a, i) => {
            const it = byItem.get(a.id);
            if (!it) return null;
            const url = driveUrl(data, it.source.file);
            return (
              <tr key={a.id + i}>
                <td>{i + 1}</td>
                <td className="mp-q" title={it.prompt}>{it.prompt}<div className="mc-meta">{topicTitle.get(it.topic)?.title}</div></td>
                <td>{url ? <a href={url} target="_blank" rel="noreferrer">{it.source.label}</a> : it.source.label}{it.source.c === 'B' ? '' : `, PDF page ${it.source.page}`}</td>
                <td>{a.skipped ? <em>I don't know yet</em> : a.given}</td>
                <td>{it.answer}</td>
                <td><span className={`mp-chip ${a.correct ? 'mastered' : 'notyet'}`}>{a.correct ? 'Right' : a.skipped ? 'Skipped' : 'Not yet'}</span></td>
                <td>{Math.round(a.ms / 1000)}s</td>
              <td>{a.tools === undefined ? <span className="mc-meta">not recorded</span> : a.tools.length ? a.tools.map((t) => SUPPORT_LABELS[t as keyof typeof SUPPORT_LABELS] ?? t).join(', ') : 'none'}</td></tr>
            );
          })}
        </tbody>
      </table>

      <ReviewsSection bank={bank} s={s} />
      {s.finishedAt && <PersonalPlanSection bank={bank} data={data} s={s} name={name} />}
      <ReportCardSection bank={bank} sessions={all} name={name} />

      <h3>All topics</h3>
      <div className="mp-topic-grid">
        {bank.topics.map((t) => {
          const st = status.get(t.id)!;
          return (
            <div key={t.id} className={`mp-topic ${st.status}`} title={`${t.header}. ${st.asked ? `${st.right} of ${st.asked} right.` : 'Not asked; read from the level.'}`}>
              <span>{t.title}</span>
              <span className="mc-meta">{STATUS_LABEL[st.status]}{st.asked ? ` (${st.right}/${st.asked})` : ''}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PlacementResults({ data }: { data: McData }) {
  const students = useStore((s) => s.students);
  const styleLooks = useStore((s) => s.styleLooks);
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  const { bank, failed } = usePlacementBank();
  const [pick, setPick] = useState<string | null>(null);
  const [sessionIdx, setSessionIdx] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  // Build Queue 840: the student's iPad saves after every answer; read those rows straight from the class data every
  // few seconds, so a test given from Launch assessment or Start a test shows here right away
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
  if (failed) return <section className="mc-card"><p>The assessment questions did not load. Refresh the page to try again.</p></section>;
  if (!bank) return <section className="mc-card"><p className="mc-sub">Loading...</p></section>;
  const savedFor = (id: string) => (fresh[placementOwner(id)] ?? styleLooks.find((r) => r.ownerId === placementOwner(id))?.look ?? {}) as SavedPlacement;
  const st = students.find((x) => x.id === pick) ?? null;
  const saved = st ? savedFor(st.id) : null;
  const sessions = saved ? [...(saved.sessions ?? []), ...(saved.current ? [saved.current] : [])] : [];
  const shown = sessions[sessionIdx ?? sessions.length - 1];

  return (
    <section className="mc-card">
      <div className="mc-card-head mp-head">
        <div>
          <h2>Assessments</h2>
          <p className="mc-sub">
            {bank.items.length} real Bridges and IM questions across {bank.topics.length} topics. Each assessment is about 30 questions, and none is one the student was asked in an earlier assessment. The first one starts near the beginning of grade 5; every later one starts at the level the last one ended on,
            easier after a miss and harder after a right answer. Give it here with a join code (students open Assessments on their Computer), or assign the "Math assessment" activity.
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setPreview(true)} title="Take the assessment yourself. Nothing is saved.">Try it yourself</button>
      </div>

      <AssessmentLauncher bank={bank} />

      <div className="mc-grade-cards">
        {students.map((x) => {
          const sv = savedFor(x.id);
          const last = [...(sv.sessions ?? [])].reverse().find((x) => x.finishedAt);
          const label = sv.current ? `In progress, ${sv.current.answers.length} answered` : last ? result(bank, last).levelLabel : 'Not taken yet';
          // Build Queue 846: where the adaptive practice in the games has them working now
          const ad = styleLooks.find((r) => r.ownerId === `adapt:${x.id}`)?.look as { theta?: number; answered?: number; right?: number } | undefined;
          return (
            <button key={x.id} type="button" className={`mc-grade-card ${pick === x.id ? 'active im' : ''}`} onClick={() => { setPick(x.id); setSessionIdx(null); }}>
              <strong>{x.name}</strong>
              <span className="mc-meta">{label}</span>
              {last && <span className="mc-meta">{fmtDate(last.finishedAt)}</span>}
              {ad?.answered ? <span className="mc-meta" title="Where the games' adaptive Bridges and IM practice has them working now, from their answers">Practice level {Number(ad.theta).toFixed(1)}, {ad.answered} answered, {Math.round(((ad.right ?? 0) / ad.answered) * 100)}% right</span> : null}
            </button>
          );
        })}
      </div>

      {st && !shown && <p className="mc-sub" style={{ marginTop: 14 }}>{st.name} has not started the assessment. Assign "Math assessment" from Assignments.</p>}
      {st && shown && (
        <>
          {sessions.length > 1 && (
            <div className="mc-book-links">
              <span className="mc-meta">Assessments:</span>
              {sessions.map((x, i) => (
                <button key={x.id} type="button" className={`mc-chip ${shown === x ? 'active' : ''}`} onClick={() => setSessionIdx(i)}>{fmtDate(x.finishedAt ?? x.startedAt)}{x.finishedAt ? '' : x.stoppedAt ? ' (stopped early)' : ' (in progress)'}</button>
              ))}
            </div>
          )}
          {/* Build Queue 824: every assessment over time, with where it started and where it ended */}
          <div className="mp-over-time">
            <h3>Over time</h3>
            {/* Build Queue 839: Star 360 style growth chart */}
            <GrowthChart bank={bank} sessions={sessions} name={st.name} />
            <table className="mp-table">
              <thead><tr><th>Date</th><th title="The clock time the assessment started">Start time</th><th title="From the start to the last answer, breaks included">Minutes</th><th>Started at</th><th>Ended at</th><th>Change</th><th>Questions</th><th>Accuracy</th><th>Log</th></tr></thead>
              <tbody>
                {sessions.map((x, i) => {
                  const r = x.answers.length ? result(bank, x) : null;
                  const from = x.startTheta ?? 5;
                  const ch = r ? r.level - from : 0;
                  return (
                    <tr key={x.id} className={shown === x ? 'pl-latest' : ''} onClick={() => setSessionIdx(i)} style={{ cursor: 'pointer' }} title="Show this assessment below">
                      <td>{fmtDate(x.finishedAt ?? x.startedAt)}{x.finishedAt ? '' : x.stoppedAt ? ' (stopped early)' : ' (in progress)'}</td>
                      <td>{sessionTiming(x).startClock}</td>
                      <td>{minutesText(sessionTiming(x).minutes)}</td>
                      <td>{from.toFixed(1)}</td>
                      <td>{r ? `${r.level.toFixed(1)}, ${r.levelLabel}` : 'no answers yet'}</td>
                      <td>{r ? `${ch >= 0 ? '+' : ''}${ch.toFixed(1)}` : ''}</td>
                      <td>{x.answers.length}</td>
                      <td>{x.answers.length ? `${Math.round((x.answers.filter((a) => a.correct).length / x.answers.length) * 100)}%` : ''}</td>
                    <td><button type="button" className="btn btn-sm" onClick={(e) => { e.stopPropagation(); openLog(bank, x, st.name); }} title="Open the full log in a new window to print, save as PDF or download">Open log</button></td></tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mc-meta">The next assessment starts at {(startLevelFor(bank, saved?.sessions) ?? 5).toFixed(1)}.</p>
          </div>
          <ConceptNeedsPanel bank={bank} sessions={sessions} name={st.name} />
          <PracticeSkillGrid bank={bank} studentId={st.id} name={st.name} />
          <AdaptiveRuns studentId={st.id} name={st.name} />
          <ReportsShelf bank={bank} data={data} sessions={sessions} shown={shown} name={st.name} studentId={st.id} />
          <SessionDetail data={data} bank={bank} s={shown} name={st.name} all={sessions} />
          {saved?.current && (
            <button type="button" className="btn btn-sm" style={{ marginTop: 12 }} onClick={() => { if (window.confirm(`Mark ${st.name}'s unfinished assessment as stopped? Every answer is kept, and the next one starts fresh.`) && saved?.current) mergeStyleRow(placementOwner(st.id), { current: null, sessions: [...(saved.sessions ?? []), { ...saved.current, stoppedAt: new Date().toISOString(), currentId: undefined }] }); }}>
              Mark the unfinished assessment as stopped
            </button>
          )}
        </>
      )}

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
