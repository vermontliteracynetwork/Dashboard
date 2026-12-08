import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../../store/store';
import { usePlacementBank, type SavedPlacement } from '../../student/PlacementTask';
import { LEVEL_HELP, conceptEvidence, levelLabel, placementOwner, result } from '../../../lib/mathPlacement';
import { MASTERY_RULE, combinedLevel, itemById, loadAdaptiveBank, setAdaptControls, setSkillByHand, skills, type AdaptState, type AdaptiveRun, type SkillStatus } from '../../../lib/adaptivePractice';
import { STEP_LABEL, STEP_SHORT, advice, pathway, skillScores, type PathStep, type SkillScore } from '../../../lib/adaptivePathway';
import { driveUrl, fileLabel, pagesLabel, type McData, type McLesson } from './mathCurriculumTypes';
import './adaptiveScores.css';

// Academics > Math > Adaptive scores (Build Queue 884). One student at a time: their recommended learning pathway across
// the top, then every skill near their current level with everything known about it (everyday practice, adaptive
// assignments and every assessment together), what to do next, and the Bridges and IM lessons to practice it with.

const SKILL_LABEL: Record<SkillStatus, string> = { new: 'Not started', learning: 'Learning', mastered: 'Mastered', review: 'Needs review' };
type Show = 'near' | 'data' | 'all';
const pct = (r: number, w: number) => (r + w ? `${r} of ${r + w} (${Math.round((r / (r + w)) * 100)}%)` : 'none');
const secs = (ms: number) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`);

function Lessons({ data, lessons }: { data: McData; lessons: McLesson[] }) {
  const [all, setAll] = useState(false);
  if (!lessons.length) return <p className="mc-meta">No Bridges or IM lesson is linked to this skill yet.</p>;
  const shown = all ? lessons : lessons.slice(0, 3);
  return (
    <div>
      <ul className="as-lessons">
        {shown.map((l) => (
          <li key={l.code}>
            <span className={`mc-badge ${l.c === 'B' ? 'mc-badge-b' : 'mc-badge-im'}`}>{l.c}</span> <strong>{l.title}</strong> <span className="mc-code">{l.code}</span>
            <ul className="mc-links">
              {l.links.map((k, i) => { const u = driveUrl(data, k.f); const p = pagesLabel(k); return <li key={i}>{u ? <a href={u} target="_blank" rel="noreferrer"><strong>{k.k}</strong> <span className="mc-pages">· {fileLabel(k.f)}{p && `, ${p}`}</span></a> : k.k}</li>; })}
            </ul>
          </li>
        ))}
      </ul>
      {lessons.length > 3 && <button type="button" className="btn btn-sm" onClick={() => setAll((v) => !v)}>{all ? 'Show fewer lessons' : `Show all ${lessons.length} lessons`}</button>}
    </div>
  );
}

function SkillCard({ data, v, info, level, step, lessons, studentId, ctrl }: {
  data: McData; v: SkillScore; info: { title: string; header: string; diff: number; before?: string }; level: number; step?: PathStep; lessons: McLesson[]; studentId: string; ctrl?: AdaptState['ctrl'];
}) {
  const before = info.before ? skills().find((k) => k.id === info.before)?.title : undefined;
  const flip = (key: 'focus' | 'skip') => {
    const c = ctrl ?? {}; const other = key === 'focus' ? 'skip' : 'focus'; const has = !!c[key]?.includes(v.id);
    setAdaptControls(studentId, { ...c, [key]: has ? c[key]!.filter((x) => x !== v.id) : [...(c[key] ?? []), v.id], [other]: (c[other] ?? []).filter((x) => x !== v.id) });
  };
  const [pr, pw, ms, timed] = v.practice;
  return (
    <div className={`as-card as-${v.status}`} id={`as-${v.id}`}>
      <div className="as-card-head">
        <div>
          <h4>{info.title}</h4>
          <div className="mc-meta">{info.header} · skill level {info.diff.toFixed(1)} ({levelLabel(info.diff)}){before ? ` · comes after ${before}` : ''}</div>
        </div>
        <div className="as-tags">
          {step && <span className={`as-tag as-why-${step.why}`} title={STEP_LABEL[step.why]}>Pathway: {STEP_SHORT[step.why]}</span>}
          <span className={`as-tag as-st-${v.status}`}>{SKILL_LABEL[v.status]}</span>
          {v.set && <span className="as-tag">Set skill</span>}
          {v.skipped && <span className="as-tag">Skipped</span>}
        </div>
      </div>
      <p className="as-advice"><strong>{advice(v, info.diff, level)}</strong></p>
      <table className="mp-table as-stats">
        <thead><tr>
          <th title={LEVEL_HELP}>Their level on it</th><th title={MASTERY_RULE}>Last 20 in practice</th><th>All practice</th><th>Average time</th><th>Adaptive assignments</th><th>Assessments</th>
        </tr></thead>
        <tbody><tr>
          <td>{v.level != null ? `${v.level.toFixed(1)}, ${levelLabel(v.level)}` : 'not practiced'}</td>
          <td>{v.window[0] ? `${v.window[1]} of ${v.window[0]}` : 'none'}</td>
          <td>{pct(pr, pw)}</td>
          <td>{timed ? secs(ms / timed) : ''}</td>
          <td>{pct(...v.assigned)}</td>
          <td>{pct(...v.assessed)}</td>
        </tr></tbody>
      </table>
      {v.missedIds.length > 0 && (
        <details className="as-missed">
          <summary>Recently missed in practice ({v.missedIds.length})</summary>
          <ul>{v.missedIds.map((id) => { const it = itemById(id); return it ? <li key={id}>{it.prompt} <span className="mc-meta">(answer: {it.answer}; {it.source.label})</span></li> : null; })}</ul>
        </details>
      )}
      <div className="as-what"><strong>What to practice</strong></div>
      <Lessons data={data} lessons={lessons} />
      <div className="as-actions">
        <button type="button" className="btn btn-sm" onClick={() => setSkillByHand(studentId, v.id, 'learning')} title="Practice gives this skill next">Practice this next</button>
        <button type="button" className="btn btn-sm" onClick={() => flip('focus')} title="Set skills: practice stays inside the set skills">{v.set ? 'Remove from set skills' : 'Add to set skills'}</button>
        <button type="button" className="btn btn-sm" onClick={() => flip('skip')}>{v.skipped ? 'Stop skipping' : 'Skip this skill'}</button>
        {v.status !== 'mastered' && <button type="button" className="btn btn-sm" onClick={() => setSkillByHand(studentId, v.id, 'mastered')}>Mark mastered</button>}
      </div>
    </div>
  );
}

function StudentScores({ data, bank, studentId, name, saved }: { data: McData; bank: NonNullable<ReturnType<typeof usePlacementBank>['bank']>; studentId: string; name: string; saved: SavedPlacement }) {
  const look = useStore((s) => s.styleLooks.find((r) => r.ownerId === `adapt:${studentId}`)?.look) as AdaptState | undefined;
  const looks = useStore((s) => s.styleLooks);
  const [show, setShow] = useState<Show>('near');
  const map = skills();
  const sessions = useMemo(() => [...(saved.sessions ?? []), ...(saved.current ? [saved.current] : [])].filter((x) => x.answers.length), [saved]);
  const assessed = useMemo(() => conceptEvidence(bank, sessions), [bank, sessions]);
  const lastDone = [...(saved.sessions ?? [])].reverse().find((x) => x.finishedAt && x.answers.length);
  const aLevel = lastDone ? result(bank, lastDone).level : undefined;
  const level = combinedLevel(studentId, aLevel) ?? look?.theta ?? 4.5;
  const runs = useMemo(() => looks.filter((r) => r.ownerId.startsWith(`adaptrun:${studentId}:`)).map((r) => r.look as unknown as AdaptiveRun).filter((r) => r && r.log), [looks, studentId]);
  const scores = useMemo(() => skillScores(map, look, assessed, (id) => itemById(id)?.topic, runs), [map, look, assessed, runs]);
  const path = useMemo(() => pathway(map, look, assessed, level), [map, look, assessed, level]);
  const stepOf = new Map(path.map((p) => [p.id, p]));
  const dirTopic = useMemo(() => new Map(data.directory.flatMap((h) => h.topics.map((t) => [t.id, t] as const))), [data]);
  const lessonsOf = (tid: string) => { const t = dirTopic.get(tid); return t ? [...new Set([...t.strategies.flatMap((x) => x.lessons), ...t.lessons])].map((i) => data.lessons[i]).filter(Boolean) : []; };
  const info = new Map(map.map((k) => [k.id, k]));
  const hasData = (v: SkillScore) => v.practice[0] + v.practice[1] + v.assessed[0] + v.assessed[1] + v.assigned[0] + v.assigned[1] > 0 || v.status !== 'new';
  const list = map.filter((k) => {
    const v = scores.get(k.id)!;
    if (show === 'all') return true;
    if (show === 'data') return hasData(v);
    return stepOf.has(k.id) || v.status === 'learning' || v.status === 'review' || (Math.abs(k.diff - level) <= 0.75);
  }).sort((a, b) => {
    const pa = path.findIndex((p) => p.id === a.id), pb = path.findIndex((p) => p.id === b.id);
    if (pa !== pb) return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
    return a.diff - b.diff;
  });
  const counts = { new: 0, learning: 0, mastered: 0, review: 0 } as Record<SkillStatus, number>;
  for (const v of scores.values()) counts[v.status] += 1;
  const logN = look?.log?.length ?? 0, logR = look?.log?.filter((e) => e.correct).length ?? 0;
  const runN = runs.reduce((a, r) => a + r.answered, 0), runR = runs.reduce((a, r) => a + r.right, 0);
  const aN = sessions.reduce((a, x) => a + x.answers.length, 0), aR = sessions.reduce((a, x) => a + x.answers.filter((y) => y.correct).length, 0);
  const jump = (id: string) => document.getElementById(`as-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="as-student">
      <div className="mp-report">
        <div className="mp-report-head"><h3>{name}'s recommended learning pathway</h3></div>
        <p className="mc-sub">In the order practice will work on them: reviews first, the skill they are on now, gaps the assessments found, skills still being learned, then the next new skills near their level. Click a step for its details and lessons.</p>
        {path.length ? (
          <ol className="as-path">
            {path.map((p, i) => (
              <li key={p.id}>
                <button type="button" className={`as-step as-why-${p.why}`} onClick={() => jump(p.id)} title={STEP_LABEL[p.why]}>
                  <span className="as-step-n">{i + 1}</span>
                  <span className="as-step-why">{STEP_SHORT[p.why]}</span>
                  <span className="as-step-title">{info.get(p.id)?.title ?? p.id}</span>
                  <span className="mc-meta">{info.get(p.id)?.diff.toFixed(1)}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : <p className="mc-meta">No steps yet: every skill near the level is mastered, set aside or skipped.</p>}
      </div>

      <div className="as-summary">
        <div title={LEVEL_HELP}><span className="mc-meta">Current level</span><strong>{level.toFixed(1)}</strong><span className="mc-meta">{levelLabel(level)}</span></div>
        <div><span className="mc-meta">Practice level</span><strong>{look?.answered ? Number(look.theta).toFixed(1) : 'none'}</strong><span className="mc-meta">{look?.answered ?? 0} answered, {look?.answered ? Math.round(((look.right ?? 0) / look.answered) * 100) : 0}% right</span></div>
        <div><span className="mc-meta">Latest assessment</span><strong>{aLevel != null ? aLevel.toFixed(1) : 'none'}</strong><span className="mc-meta">{sessions.length} assessment{sessions.length === 1 ? '' : 's'}, {pct(aR, aN - aR)}</span></div>
        <div><span className="mc-meta">Adaptive assignments</span><strong>{runs.length}</strong><span className="mc-meta">{pct(runR, runN - runR)}</span></div>
        <div><span className="mc-meta">Logged practice</span><strong>{logN}</strong><span className="mc-meta">{pct(logR, logN - logR)}</span></div>
        <div><span className="mc-meta">Skills</span><strong>{counts.mastered} mastered</strong><span className="mc-meta">{counts.learning} learning, {counts.review} review, {counts.new} not started</span></div>
      </div>
      <p className="mc-meta">Current level: the latest assessment and everyday practice combined (halfway between them once there are 20 or more practice answers). {MASTERY_RULE}</p>

      <div className="as-filter" role="tablist">
        <span className="mc-meta">Show:</span>
        {([['near', 'Near their level'], ['data', 'Every skill with answers'], ['all', `All ${map.length} skills`]] as [Show, string][]).map(([k, l]) => (
          <button key={k} type="button" className={`mc-chip ${show === k ? 'active' : ''}`} onClick={() => setShow(k)}>{l}</button>
        ))}
        <span className="mc-meta">{list.length} shown</span>
      </div>
      <div className="as-list">
        {list.map((k) => <SkillCard key={k.id} data={data} v={scores.get(k.id)!} info={k} level={level} step={stepOf.get(k.id)} lessons={lessonsOf(k.id)} studentId={studentId} ctrl={look?.ctrl} />)}
      </div>
    </div>
  );
}

export default function AdaptiveScores({ data }: { data: McData }) {
  const students = useStore((s) => s.students);
  const styleLooks = useStore((s) => s.styleLooks);
  const { bank, failed } = usePlacementBank();
  const [ready, setReady] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { void loadAdaptiveBank().then(() => setReady(skills().length > 0)); }, []);
  if (failed) return <section className="mc-card"><p>The math questions did not load. Refresh the page to try again.</p></section>;
  if (!bank || !ready) return <section className="mc-card"><p className="mc-sub">Loading...</p></section>;
  const savedFor = (id: string) => (styleLooks.find((r) => r.ownerId === placementOwner(id))?.look ?? {}) as SavedPlacement;
  const st = students.find((x) => x.id === pick) ?? null;
  return (
    <section className="mc-card">
      <div className="mc-card-head">
        <div>
          <h2>Adaptive scores <span title={LEVEL_HELP} style={{ cursor: 'help', fontSize: '0.8em' }}>ⓘ</span></h2>
          <p className="mc-sub">Everything the adaptive engine knows about each student, from everyday practice in the games, adaptive assignments and every assessment together. Pick a student.</p>
        </div>
      </div>
      <div className="mc-grade-cards">
        {students.map((x) => {
          const ad = styleLooks.find((r) => r.ownerId === `adapt:${x.id}`)?.look as AdaptState | undefined;
          return (
            <button key={x.id} type="button" className={`mc-grade-card ${pick === x.id ? 'active im' : ''}`} onClick={() => setPick(x.id)}>
              <strong>{x.name}</strong>
              <span className="mc-meta">{ad?.answered ? `Practice level ${Number(ad.theta).toFixed(1)}, ${ad.answered} answered` : 'No practice yet'}</span>
            </button>
          );
        })}
      </div>
      {st && <StudentScores key={st.id} data={data} bank={bank} studentId={st.id} name={st.name} saved={savedFor(st.id)} />}
    </section>
  );
}
