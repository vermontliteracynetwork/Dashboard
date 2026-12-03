import { useMemo, useState } from 'react';
import type { McData } from './mathCurriculumTypes';
import { driveUrl, fileLabel, pagesLabel } from './mathCurriculumTypes';
import { levelLabel, result, sessionTiming, type PlacementBank, type PlacementSession } from '../../../lib/mathPlacement';
import { GRADE5_STANDARDS, PERIODS, periodOf, personalPlan, rateGrade5, schoolYearStart, skillsByTopic, classify, type Rating } from '../../../lib/placementAnalysis';

// Build Queue 781 and 794: what she gets from a finished assessment. A grade 5 report card by standard in last year's
// format, a full skills report, the reviews made at each break, and a personal learning plan for the rest of the
// year shaped like her Math At A Glance. Each report opens as a page made for printing; "Save as PDF" in the print
// window makes the PDF.

export const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function printPage(title: string, body: string, landscape = false, autoPrint = true) {
  const w = window.open('', '_blank');
  if (!w) { alert('Allow pop ups for this site to open the report.'); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @page { size: ${landscape ? 'letter landscape' : 'letter'}; margin: 0.5in; }
    body { font: 10.5pt/1.35 Arial, Helvetica, sans-serif; color: #111; margin: 0; }
    h1 { font-size: 15pt; margin: 0 0 4pt; } h2 { font-size: 12pt; margin: 14pt 0 4pt; } h3 { font-size: 11pt; margin: 10pt 0 2pt; }
    p { margin: 2pt 0 6pt; } .note { font-style: italic; font-size: 9.5pt; } .key { font-weight: bold; font-size: 9.5pt; }
    table { border-collapse: collapse; width: 100%; margin: 6pt 0; } th, td { border: 1px solid #c8c8c8; padding: 3pt 5pt; vertical-align: top; text-align: left; }
    th { background: #e8e8e8; font-weight: bold; } td.c, th.c { text-align: center; } .band { background: #d9d9d9; text-align: center; font-weight: bold; font-size: 11pt; }
    .small { font-size: 8.5pt; color: #444; } ul { margin: 2pt 0 6pt 16pt; padding: 0; } li { margin: 1pt 0; }
    .month { page-break-inside: avoid; border: 1px solid #ccc; border-radius: 6pt; padding: 6pt 8pt; margin: 6pt 0; }
  </style></head><body>${body}${autoPrint ? "<script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script>" : ""}</body></html>`);
  w.document.close();
}

function ratingCell(r?: { rating: Rating; inferred: boolean }) {
  if (!r) return '';
  return r.rating === 'X' ? '--- X ---' : `${r.rating}${r.inferred ? '*' : ''}`;
}

export function ReportCardSection({ bank, sessions, name }: { bank: PlacementBank; sessions: PlacementSession[]; name: string }) {
  const y = schoolYearStart();
  const [note, setNote] = useState(`NOTE: Although ${name} is officially in 5th grade, this report reflects the Math assessment (an adaptive placement from Bridges and Illustrative Mathematics questions) given in a 1:2 setting, with Tier 2 and Tier 3 supports in math, provided in conjunction with the IEP.`);
  // each column: the latest finished assessment in that report period
  const cols = useMemo(() => PERIODS.map((p) => {
    const inP = sessions.filter((s) => s.finishedAt && periodOf(s.finishedAt) === p.key && schoolYearStart(new Date(s.finishedAt)) === y);
    const last = inP[inP.length - 1];
    return { p, rows: last ? new Map(rateGrade5(bank, last).map((r) => [r.code, r])) : null };
  }), [bank, sessions, y]);
  const anyInferred = cols.some((c) => c.rows && [...c.rows.values()].some((r) => r.inferred));
  const print = () => {
    const rows = GRADE5_STANDARDS.map((g) => `<tr><td>${g.code}</td><td>${esc(g.desc)}</td>${cols.map((c) => `<td class="c">${ratingCell(c.rows?.get(g.code)) || (c.rows ? '' : '')}</td>`).join('')}</tr>`).join('');
    printPage(`${name} Report Card by Standard`, `
      <h1>${esc(name)} Report Card by Standard ${y}-${y + 1}</h1>
      <p class="note">${esc(note)}</p>
      <p class="key">E = Exceeds Standard Proficiency, M = Meets Standard Proficiency, A = Approaching Standard Proficiency, B = Below Standard Proficiency, X = Standard Not Yet Introduced</p>
      <table><tr><th class="band" colspan="5">MATH</th></tr>
      <tr><th>Code</th><th>Brief Description</th>${cols.map((c) => `<th class="c">${c.p.label(y)}</th>`).join('')}</tr>${rows}</table>
      ${anyInferred ? '<p class="small">* Read from the student\'s placement level: this standard was not asked directly in the assessment.</p>' : ''}
      <p class="small">From the Math assessment. A rating covers the questions asked for that standard and the level the assessment settled on.</p>`, true);
  };
  return (
    <div className="mp-report">
      <div className="mp-report-head">
        <h3>Grade 5 report card</h3>
        <button type="button" className="btn btn-primary btn-sm" onClick={print}>Print or save as PDF</button>
      </div>
      <label className="mc-meta" htmlFor="rc-note">Note line at the top (edit before printing)</label>
      <textarea id="rc-note" className="mp-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      <p className="mc-meta">E = Exceeds, M = Meets, A = Approaching, B = Below, X = Not yet introduced. * = read from the placement level, not asked directly. Each column uses the latest finished assessment in that period.</p>
      <table className="mp-table mp-rc">
        <thead><tr><th>Code</th><th>Brief description</th>{cols.map((c) => <th key={c.p.key}>{c.p.label(y)}</th>)}</tr></thead>
        <tbody>
          {GRADE5_STANDARDS.map((g) => (
            <tr key={g.code}><td>{g.code}</td><td>{g.desc}</td>{cols.map((c) => { const r = c.rows?.get(g.code); return <td key={c.p.key} className={`rc-${r?.rating ?? ''}`} title={r ? (r.inferred ? 'From the placement level' : `${r.right} of ${r.asked} right`) : 'No assessment in this period'}>{ratingCell(r)}</td>; })}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SkillsReportButton({ bank, data, s, name }: { bank: PlacementBank; data: McData; s: PlacementSession; name: string }) {
  const print = () => {
    const r = result(bank, s);
    const byId = new Map(bank.items.map((i) => [i.id, i]));
    const acc = s.answers.length ? Math.round((r.correct / s.answers.length) * 100) : 0;
    const skills = skillsByTopic(bank, s);
    const dirTopic = new Map(data.directory.flatMap((h) => h.topics.map((t) => [t.id, t] as const)));
    const lessonsFor = (tid: string, c: 'B' | 'IM') => {
      const t = dirTopic.get(tid);
      const ids = t ? [...t.strategies.flatMap((x) => x.lessons), ...t.lessons] : [];
      return ids.map((i) => data.lessons[i]).filter((l) => l && l.c === c);
    };
    const headers = [...new Set(skills.map((k) => k.topic.header))];
    const topicRows = headers.map((h) => `<tr><th colspan="6">${esc(h)}</th></tr>` + skills.filter((k) => k.topic.header === h).map((k) => {
      const b = lessonsFor(k.topic.id, 'B'), im = lessonsFor(k.topic.id, 'IM');
      return `<tr><td>${esc(k.topic.title)}<div class="small">${k.topic.std.slice(0, 4).join(', ')} &middot; about ${levelLabel(k.topic.diff)}</div></td>
        <td class="c">${k.asked ? `${k.right}/${k.asked}` : '-'}</td><td class="c">${k.acc === null ? '-' : Math.round(k.acc * 100) + '%'}</td><td>${k.status}${k.asked ? '' : ' <span class="small">(from the level)</span>'}</td>
        <td class="small">${b.length} lessons${b.length ? ': ' + b.slice(0, 3).map((l) => esc(l.code)).join(', ') + (b.length > 3 ? ', ...' : '') : ''}</td>
        <td class="small">${im.length} lessons${im.length ? ': ' + im.slice(0, 3).map((l) => esc(l.code)).join(', ') + (im.length > 3 ? ', ...' : '') : ''}</td></tr>`;
    }).join('')).join('');
    const qRows = s.answers.map((a, i) => {
      const it = byId.get(a.id);
      if (!it) return '';
      const c = classify(it, a.given, a.correct, a.skipped, a.ms);
      return `<tr><td class="c">${i + 1}</td><td>${esc(it.prompt)}<div class="small">${esc(it.source.label)}</div></td><td>${a.skipped ? "I don't know yet" : esc(a.given)}</td><td>${esc(it.answer)}</td><td class="c">${a.correct ? '&#10003;' : '&#10007;'}</td><td class="c">${Math.round(a.ms / 1000)}s</td><td class="small">${esc(c.text)}</td></tr>`;
    }).join('');
    const reviews = (s.reviews ?? []).map((v, i) => `<div class="month"><b>Set ${i + 1} (questions ${v.from + 1} to ${v.to})</b>: ${v.right} of ${v.to - v.from} right, about ${v.avgSec} seconds each.<ul>${v.planWhy.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>`).join('');
    printPage(`${name} Math Skills Report`, `
      <h1>${esc(name)}: Math Skills Report</h1>
      <p>Math assessment ${s.finishedAt ? 'finished ' + new Date(s.finishedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : s.stoppedAt ? 'stopped early' : 'in progress'}. <b>Start time:</b> ${sessionTiming(s).startClock}. <b>Total time:</b> ${sessionTiming(s).minutes} minutes.
      <b>Placement:</b> ${r.level.toFixed(2)} on the grade scale (${r.levelLabel}). <b>Accuracy:</b> ${acc}% (${r.correct} of ${s.answers.length}).</p>
      <p class="small">The grade scale: 3.0 is the start of grade 3, 5.0 the start of grade 5. Every question is a real Bridges or Illustrative Mathematics problem. Topics follow the concept order of the Math Curriculum directory, with the Bridges (B) and IM lessons for each.</p>
      <h2>Every concept, against the Bridges and IM concept list</h2>
      <table><tr><th>Concept</th><th class="c">Right</th><th class="c">Accuracy</th><th>Status</th><th>Bridges lessons</th><th>IM lessons</th></tr>${topicRows}</table>
      <h2>What each set showed (reviewed at each break)</h2>${reviews || '<p>No set reviews.</p>'}
      <h2>Every question</h2>
      <table><tr><th>#</th><th>Question</th><th>Their answer</th><th>Answer</th><th></th><th>Time</th><th>What it shows</th></tr>${qRows}</table>`);
  };
  return <button type="button" className="btn btn-sm" onClick={print}>Skills report (PDF)</button>;
}

export function ReviewsSection({ bank, s }: { bank: PlacementBank; s: PlacementSession }) {
  const topicTitle = new Map(bank.topics.map((t) => [t.id, t.title]));
  if (!s.reviews?.length) return null;
  return (
    <div className="mp-report">
      <h3>What each set showed</h3>
      <p className="mc-sub">Made at each break: the answers, the times and the likely small errors, checked against the grade 5 standards and the topics not asked yet. The plan only leans the next questions; each next question still follows the answers.</p>
      {s.reviews.map((v, i) => (
        <div key={i} className="mp-review">
          <strong>Set {i + 1}, questions {v.from + 1} to {v.to}:</strong> {v.right} of {v.to - v.from} right, about {v.avgSec} seconds each.
          <ul>{v.notes.filter((n) => n.kind !== 'right').map((n) => <li key={n.id}>{n.text}</li>)}</ul>
          {v.planTopics.length > 0 && <div className="mc-meta">Next set leaned toward: {v.planTopics.map((t) => topicTitle.get(t) ?? t).join('; ')}</div>}
          <ul className="mp-why">{v.planWhy.map((w, k) => <li key={k}>{w}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}

export function PersonalPlanSection({ bank, data, s, name }: { bank: PlacementBank; data: McData; s: PlacementSession; name: string }) {
  const plan = useMemo(() => personalPlan(bank, s), [bank, s]);
  const [open, setOpen] = useState<string | null>(null);
  const dirTopic = useMemo(() => new Map(data.directory.flatMap((h) => h.topics.map((t) => [t.id, t] as const))), [data]);
  const lessonsOf = (tid: string) => { const t = dirTopic.get(tid); return t ? [...t.strategies.flatMap((x) => x.lessons), ...t.lessons].map((i) => data.lessons[i]).filter(Boolean) : []; };
  const title = (tid: string) => bank.topics.find((t) => t.id === tid)?.title ?? tid;
  const print = () => {
    printPage(`${name} Personal Math Plan`, `<h1>${esc(name)}: Personal Math Plan</h1>
      <p>From the Math assessment (${result(bank, s).levelLabel}). Gaps come first, then the topics right at this level, then the next ones up.</p>
      ${plan.map((m) => `<div class="month"><b>${m.month}</b><ul>${m.topics.map((t) => `<li><b>${esc(title(t))}</b><div class="small">${lessonsOf(t).slice(0, 6).map((l) => esc(l.code + ' ' + l.title)).join('; ')}${lessonsOf(t).length > 6 ? '; ...' : ''}</div></li>`).join('')}</ul></div>`).join('')}`);
  };
  const m = plan.find((x) => x.month === open);
  return (
    <div className="mp-report">
      <div className="mp-report-head">
        <h3>Personal learning plan for the rest of the year</h3>
        <button type="button" className="btn btn-sm" onClick={print}>Print or save as PDF</button>
      </div>
      <p className="mc-sub">Like your Math At A Glance, made from this assessment: gaps first, then the topics right at this level, then the next ones up. Click a month for its Bridges and IM lessons.</p>
      <div className="mc-bar" style={{ gridTemplateColumns: `repeat(${plan.length}, minmax(0, 1fr))` }}>
        <div className="mc-bar-track" aria-hidden />
        {plan.map((x) => (
          <div key={x.month} className="mc-tick">
            <button type="button" className="mc-tick-circle" style={{ borderColor: '#6d5bd0' }} onClick={() => setOpen(x.month)} aria-label={`${x.month}: open lessons`} />
            <div className="mc-tick-month">{x.month}</div>
            <ul className="mc-tick-items">{x.topics.map((t) => <li key={t}>{title(t)}</li>)}</ul>
          </div>
        ))}
      </div>
      {m && (
        <div className="mc-modal-back" onClick={() => setOpen(null)}>
          <div className="mc-modal" role="dialog" aria-modal="true" aria-label={`${m.month} plan`} onClick={(e) => e.stopPropagation()}>
            <div className="mc-modal-head" style={{ borderColor: '#6d5bd0' }}><h2>{m.month}</h2><button className="mc-close" onClick={() => setOpen(null)} aria-label="Close" title="Close">×</button></div>
            <div className="mc-modal-body">
              {m.topics.map((t) => (
                <div key={t} className="mc-glance-concept">
                  <h3>{title(t)}</h3>
                  <ul className="mc-bullets">
                    {lessonsOf(t).map((l) => (
                      <li key={l.code}><span className={`mc-badge ${l.c === 'B' ? 'mc-badge-b' : 'mc-badge-im'}`}>{l.c}</span> <strong>{l.title}</strong> <span className="mc-code">{l.code}</span>
                        <ul className="mc-links">{l.links.map((k, i) => { const u = driveUrl(data, k.f); const p = pagesLabel(k); return <li key={i}>{u ? <a href={u} target="_blank" rel="noreferrer"><strong>{k.k}</strong> <span className="mc-pages">· {fileLabel(k.f)}{p && `, ${p}`}</span></a> : k.k}</li>; })}</ul>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
