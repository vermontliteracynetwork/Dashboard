import { useState } from 'react';
import { LEVEL_HELP, levelLabel } from '../../../lib/mathPlacement';
import { MASTERY_RULE, itemById, setAdaptControls, setSkillByHand, skills, type AdaptState, type SkillStatus } from '../../../lib/adaptivePractice';
import { STEP_LABEL, STEP_SHORT, advice, type PathStep, type SkillScore } from '../../../lib/adaptivePathway';
import { driveUrl, fileLabel, pagesLabel, type McData, type McLesson } from './mathCurriculumTypes';
import './adaptiveScores.css';

// Academics > Math > Adaptive scores (Build Queue 884). One student at a time: their recommended learning pathway across
// the top, then every skill near their current level with everything known about it (everyday practice, adaptive
// assignments and every assessment together), what to do next, and the Bridges and IM lessons to practice it with.

export const SKILL_LABEL: Record<SkillStatus, string> = { new: 'Not started', learning: 'Learning', mastered: 'Mastered', review: 'Needs review' };
export type Show = 'near' | 'data' | 'all';
export const pct = (r: number, w: number) => (r + w ? `${r} of ${r + w} (${Math.round((r / (r + w)) * 100)}%)` : 'none');
export const secs = (ms: number) => (ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s`);

export function Lessons({ data, lessons }: { data: McData; lessons: McLesson[] }) {
  const [all, setAll] = useState(false);
  if (!lessons.length) return <p className="mc-meta">No Bridges or IM lesson is linked to this skill yet.</p>;
  const shown = all ? lessons : lessons.slice(0, 3);
  return (
    <div>
      <ul className="ar-lessons">
        {shown.map((l) => (
          <li key={l.code} className="ar-lesson">
            <span className={`mc-badge ${l.c === 'B' ? 'mc-badge-b' : 'mc-badge-im'}`}>{l.c}</span> <strong>{l.title}</strong> <span className="mc-code">{l.code}</span>
            <ul className="ar-link-list">
              {l.links.map((k, i) => { const u = driveUrl(data, k.f); const p = pagesLabel(k); return <li key={i}>{u ? <a href={u} target="_blank" rel="noreferrer"><strong>{k.k}</strong> <span className="mc-pages">· {fileLabel(k.f)}{p && `, ${p}`}</span></a> : k.k}</li>; })}
            </ul>
          </li>
        ))}
      </ul>
      {lessons.length > 3 && <button type="button" className="btn btn-sm" onClick={() => setAll((v) => !v)}>{all ? 'Show fewer lessons' : `Show all ${lessons.length} lessons`}</button>}
    </div>
  );
}

export function SkillCard({ data, v, info, level, step, lessons, studentId, ctrl }: {
  data: McData; v: SkillScore; info: { title: string; header: string; diff: number; before?: string }; level: number; step?: PathStep; lessons: McLesson[]; studentId: string; ctrl?: AdaptState['ctrl'];
}) {
  const before = info.before ? skills().find((k) => k.id === info.before)?.title : undefined;
  const flip = (key: 'focus' | 'skip') => {
    const c = ctrl ?? {}; const other = key === 'focus' ? 'skip' : 'focus'; const has = !!c[key]?.includes(v.id);
    setAdaptControls(studentId, { ...c, [key]: has ? c[key]!.filter((x) => x !== v.id) : [...(c[key] ?? []), v.id], [other]: (c[other] ?? []).filter((x) => x !== v.id) });
  };
  const [pr, pw, ms, timed] = v.practice;
  return (
    <div className={`ar-skillcard as-${v.status}`} id={`as-${v.id}`}>
      <div className="ar-skillcard-head">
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

