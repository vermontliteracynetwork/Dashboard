import { useMemo, useState } from 'react';
import { useStore } from '../../../store/store';
import { CONCEPT_CALL_LABEL, conceptNeeds, levelLabel, placementOwner, result, sessionTiming, type ConceptCall, type PlacementBank, type PlacementSession } from '../../../lib/mathPlacement';
import { classify } from '../../../lib/placementAnalysis';
import type { McData } from './mathCurriculumTypes';
import type { SavedPlacement } from '../../student/PlacementTask';
import { bandOf, expectedAt, growthPoints, growthRate, growthSvg } from './AssessmentGrowth';
import { esc, printPage } from './PlacementReports';

// Build Queue 864 (her words: "use these as inspiration for the reports ... for assessments", with the Renaissance
// Star Assessments Reports guide). That guide lists each report with what it shows and the one question it answers.
// The same layout here: a shelf of printable reports for one student, each naming the question it answers. New ones,
// modeled on the Star reports: Diagnostic (one test: scores, time, did they rush?), Progress Monitoring (growth toward
// a goal she sets), Concept Mastery (every concept by domain, colored), Instructional Planning (what to teach next, with
// her Bridges and IM lessons), Test Record (every assessment in a date range) and a Family Letter (English and
// Spanish). Our own design and words; nothing is copied from Renaissance.

const CALL_COLOR: Record<ConceptCall, string> = { need: '#f6c7c1', shaky: '#fde6b3', maybe: '#fdf1d0', unclear: '#eeeeee', likelySecure: '#d6efdd', secure: '#b9e4c6', notYet: '#ffffff' };
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const QUESTION_STYLE = '<p class="note">';

export default function ReportsShelf({ bank, data, sessions, shown, name, studentId }: { bank: PlacementBank; data: McData; sessions: PlacementSession[]; shown: PlacementSession; name: string; studentId: string }) {
  const saved = useStore((s) => s.styleLooks.find((r) => r.ownerId === placementOwner(studentId))?.look) as SavedPlacement | undefined;
  const mergeStyleRow = useStore((s) => s.mergeStyleRow);
  const done = useMemo(() => sessions.filter((x) => x.answers.length > 0), [sessions]);
  const pts = useMemo(() => growthPoints(bank, sessions), [bank, sessions]);
  const latest = pts[pts.length - 1];
  const level = latest?.level ?? (done.length ? result(bank, done[done.length - 1]).level : 5);
  const needs = useMemo(() => conceptNeeds(bank, done, level), [bank, done, level]);
  const year = new Date().getMonth() >= 7 ? new Date().getFullYear() + 1 : new Date().getFullYear();
  const goal = saved?.goal ?? null;
  const [goalLevel, setGoalLevel] = useState(String(goal?.level ?? Math.min(5.9, Math.round((level + 0.8) * 10) / 10)));
  const [goalBy, setGoalBy] = useState(goal?.by ?? `${year}-06-15`);
  const [from, setFrom] = useState(`${year - 1}-08-01`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const dirTopic = useMemo(() => new Map(data.directory.flatMap((h) => h.topics.map((t) => [t.id, t] as const))), [data]);
  const lessonsOf = (tid: string) => { const t = dirTopic.get(tid); return t ? [...t.strategies.flatMap((x) => x.lessons), ...t.lessons].map((i) => data.lessons[i]).filter(Boolean) : []; };
  const head = (title: string, question: string) => `<h1>${esc(name)}: ${esc(title)}</h1>${QUESTION_STYLE}The question this report answers: ${esc(question)}</p>`;

  const diagnostic = () => {
    const s = shown, r = result(bank, s), tm = sessionTiming(s), byId = new Map(bank.items.map((i) => [i.id, i]));
    const notes = s.answers.map((a) => { const it = byId.get(a.id); return it ? classify(it, a.given, a.correct, a.skipped, a.ms) : null; });
    const rushed = notes.filter((n) => n?.kind === 'rushed').length;
    const avg = s.answers.length ? Math.round(s.answers.reduce((x, a) => x + a.ms, 0) / s.answers.length / 1000) : 0;
    const t = Date.parse(s.finishedAt ?? tm.endISO), band = bandOf(r.level, t);
    const verdict = rushed >= Math.max(3, s.answers.length * 0.2) ? `Possibly rushed: ${rushed} answers came in under 6 seconds. Consider giving it again on another day.` : rushed ? `${rushed} answer${rushed === 1 ? '' : 's'} came very fast; the rest look thought through.` : 'No sign of rushing.';
    printPage(`${name} Diagnostic Report`, `${head('Diagnostic Report', 'How did this student do on this one assessment, and did they rush?')}
      <table><tr><th>Date</th><th>Start time</th><th>Total time</th><th>Questions</th><th>Right</th><th>Seconds per question</th></tr>
      <tr><td>${fmt(s.finishedAt ?? s.startedAt)}</td><td>${tm.startClock}</td><td>${tm.minutes} min</td><td class="c">${s.answers.length}</td><td class="c">${r.correct} (${pct(r.correct, s.answers.length)}%)</td><td class="c">${avg}</td></tr></table>
      <h2>Score</h2><p><b>Grade equivalent:</b> ${r.level.toFixed(2)} (${r.levelLabel}). <b>Benchmark:</b> ${band.label} (expected about ${expectedAt(t).toFixed(1)} on this date). <b>Started at:</b> ${(s.startTheta ?? 5).toFixed(1)}.</p>
      <h2>Did they rush?</h2><p>${verdict}</p>
      <h2>Concepts on this assessment</h2><table><tr><th>Concept</th><th class="c">Right</th></tr>${[...new Set(s.answers.map((a) => byId.get(a.id)?.topic).filter(Boolean) as string[])].map((tid) => { const as = s.answers.filter((a) => byId.get(a.id)?.topic === tid); return `<tr><td>${esc(bank.topics.find((x) => x.id === tid)?.title ?? tid)}</td><td class="c">${as.filter((a) => a.correct).length} of ${as.length}</td></tr>`; }).join('')}</table>`);
  };

  const progress = () => {
    const g = goal; const rate = growthRate(pts);
    let onTrack = 'Set a goal to see if the student is on track.';
    if (g && latest) {
      const months = Math.max(0.1, (Date.parse(g.by) - latest.t) / 864e5 / 30.4), need = (g.level - latest.level) / months;
      onTrack = latest.level >= g.level ? 'The goal is already reached.' : rate === null ? `Needs ${need.toFixed(2)} a month to reach the goal. A second assessment will show the growth rate.` : rate >= need ? `On track: growing ${rate.toFixed(2)} a month, and the goal needs ${need.toFixed(2)} a month.` : `Not on track yet: growing ${rate.toFixed(2)} a month, and the goal needs ${need.toFixed(2)} a month. Consider changing the support.`;
    }
    const goalLine = g && pts.length ? `<p><b>Goal:</b> ${g.level.toFixed(1)} (${levelLabel(g.level)}) by ${fmt(g.by)}.</p>` : '';
    printPage(`${name} Progress Monitoring Report`, `${head('Progress Monitoring Report', 'Is this student on the right path to reach their goal, and how well are they responding to the support?')}
      ${goalLine}<p><b>${esc(onTrack)}</b></p>${pts.length ? growthSvg(pts) : '<p>No finished assessments yet.</p>'}
      <table><tr><th>Date</th><th>Grade equivalent</th><th>Benchmark</th></tr>${pts.map((p) => `<tr><td>${fmt(p.s.finishedAt!)}</td><td class="c">${p.level.toFixed(2)}</td><td>${bandOf(p.level, p.t).label}</td></tr>`).join('')}</table>`, true);
  };

  const mastery = () => {
    const heads = [...new Set(needs.map((c) => c.header))];
    const order = new Map(bank.topics.map((t, i) => [t.id, i]));
    printPage(`${name} Concept Mastery Report`, `${head('Concept Mastery Report', 'Is this student ready to move on to harder concepts, and which ones are not secure yet?')}
      <p class="small">From every assessment together. ${(Object.keys(CALL_COLOR) as ConceptCall[]).map((k) => `<span style="background:${CALL_COLOR[k]};border:1px solid #bbb;padding:0 6px">${CONCEPT_CALL_LABEL[k]}</span>`).join(' ')}</p>
      <table><tr><th style="width:28%">Domain</th><th>Concepts</th></tr>${heads.map((h) => `<tr><td><b>${esc(h)}</b></td><td>${needs.filter((c) => c.header === h).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)).map((c) => `<span style="display:inline-block;margin:2px;padding:2px 6px;border:1px solid #bbb;background:${CALL_COLOR[c.call]}">${esc(c.title)}${c.right + c.missed ? ` (${c.right}/${c.right + c.missed})` : ''}</span>`).join('')}</td></tr>`).join('')}</table>`, true);
  };

  const planning = () => {
    const focus = needs.filter((c) => c.call === 'need' || c.call === 'shaky' || c.call === 'maybe').slice(0, 8);
    const next = needs.filter((c) => c.call === 'unclear').slice(0, 4);
    const row = (c: (typeof needs)[number]) => { const ls = lessonsOf(c.id); return `<tr><td><b>${esc(c.title)}</b><div class="small">${esc(c.why)}</div></td><td>${CONCEPT_CALL_LABEL[c.call]}</td><td class="small">${ls.slice(0, 5).map((l) => esc(`${l.code} ${l.title}`)).join('; ')}${ls.length > 5 ? '; ...' : ''}</td></tr>`; };
    printPage(`${name} Instructional Planning Report`, `${head('Instructional Planning Report', 'Which concepts is this student ready to work on now?')}
      <p>At about ${level.toFixed(1)} (${levelLabel(level)}), from ${done.length} assessment${done.length === 1 ? '' : 's'}.</p>
      <h2>Work on now</h2>${focus.length ? `<table><tr><th>Concept</th><th>What it shows</th><th>Bridges and IM lessons</th></tr>${focus.map(row).join('')}</table>` : '<p>No clear needs yet.</p>'}
      <h2>Check next (near the level, not asked yet)</h2>${next.length ? `<table><tr><th>Concept</th><th>What it shows</th><th>Bridges and IM lessons</th></tr>${next.map(row).join('')}</table>` : '<p>Every concept near the level has been checked.</p>'}`);
  };

  const record = () => {
    const a = Date.parse(from), b = Date.parse(to) + 864e5;
    const inRange = done.filter((x) => { const t = Date.parse(x.finishedAt ?? x.stoppedAt ?? x.startedAt); return t >= a && t < b; });
    printPage(`${name} Test Record`, `${head('Test Record Report', `What were the results of every assessment from ${fmt(from)} to ${fmt(to)}?`)}
      <table><tr><th>Date</th><th>Start time</th><th>Minutes</th><th>Status</th><th>Questions</th><th>Right</th><th>Grade equivalent</th><th>Benchmark</th></tr>
      ${inRange.map((x) => { const r = result(bank, x), tm = sessionTiming(x), t = Date.parse(x.finishedAt ?? tm.endISO); return `<tr><td>${fmt(x.finishedAt ?? x.startedAt)}</td><td>${tm.startClock}</td><td class="c">${tm.minutes}</td><td>${x.finishedAt ? 'Finished' : x.stoppedAt ? 'Stopped early' : 'In progress'}</td><td class="c">${x.answers.length}</td><td class="c">${pct(r.correct, x.answers.length)}%</td><td class="c">${r.level.toFixed(2)}</td><td>${x.finishedAt ? bandOf(r.level, t).label : ''}</td></tr>`; }).join('') || '<tr><td colspan="8">No assessments in these dates.</td></tr>'}</table>`, true);
  };

  const family = () => {
    if (!latest) return;
    const focus = needs.filter((c) => c.call === 'need' || c.call === 'shaky').slice(0, 3);
    const strong = needs.filter((c) => c.call === 'secure').slice(-3);
    const g = Math.floor(latest.level), part = latest.level - g < 0.34 ? 0 : latest.level - g < 0.67 ? 1 : 2;
    const es = ['al principio de', 'a mediados de', 'al final de'][part];
    printPage(`${name} Family Letter`, `
      <h1>${esc(name)}'s math check-in</h1>
      <p>Dear family,</p>
      <p>${esc(name)} took a math check-in on ${fmt(latest.s.finishedAt!)}. It adjusts to each answer, getting easier or harder, to find where ${esc(name)} is working now. Right now that is about <b>${levelLabel(latest.level)}</b> math.</p>
      ${strong.length ? `<p><b>Going well:</b> ${strong.map((c) => esc(c.title.toLowerCase())).join('; ')}.</p>` : ''}
      ${focus.length ? `<p><b>What we are working on:</b> ${focus.map((c) => esc(c.title.toLowerCase())).join('; ')}.</p>` : ''}
      <p><b>Ideas for home:</b> count money at the store, tell time on a clock with hands, cook with measuring cups, and play card or dice games that add and multiply. Ask ${esc(name)} to explain how they got an answer. Short and fun is best.</p>
      <p>Thank you for your support. Please reach out with any questions.</p>
      <hr style="margin:18pt 0">
      <h1>Revisión de matemáticas de ${esc(name)}</h1>
      <p>Querida familia:</p>
      <p>${esc(name)} hizo una revisión de matemáticas el ${new Date(latest.s.finishedAt!).toLocaleDateString('es-US', { day: 'numeric', month: 'long', year: 'numeric' })}. La revisión se ajusta con cada respuesta, más fácil o más difícil, para saber en qué nivel está trabajando ${esc(name)}. Ahora está trabajando más o menos ${es} <b>${g}.º grado</b> en matemáticas.</p>
      <p><b>Ideas para la casa:</b> contar dinero en la tienda, leer la hora en un reloj con manecillas, cocinar con tazas de medir y jugar con cartas o dados para sumar y multiplicar. Pídale a ${esc(name)} que le explique cómo encontró la respuesta. Lo mejor es poco tiempo y que sea divertido.</p>
      <p>Gracias por su apoyo. No dude en comunicarse con nosotros si tiene preguntas.</p>`);
  };

  const rows: { title: string; shows: string; question: string; open: () => void; extra?: React.ReactNode; off?: boolean }[] = [
    { title: 'Diagnostic', shows: 'The assessment picked above: score, benchmark, start time, minutes, seconds per question, and a check for rushing.', question: 'How did they do on this assessment? Did they rush?', open: diagnostic },
    { title: 'Progress Monitoring', shows: 'Growth toward a goal you set, with the growth chart.', question: 'Are they on the right path to their goal? Is the support working?', open: progress, off: !pts.length,
      extra: <span className="row" style={{ gap: 6, alignItems: 'center' }}>Goal <input type="number" step={0.1} min={3} max={6} value={goalLevel} onChange={(e) => setGoalLevel(e.target.value)} style={{ width: 70 }} /> by <input type="date" value={goalBy} onChange={(e) => setGoalBy(e.target.value)} /><button type="button" className="btn btn-sm" onClick={() => mergeStyleRow(placementOwner(studentId), { goal: { level: Number(goalLevel), by: goalBy } })}>{goal ? 'Update goal' : 'Save goal'}</button></span> },
    { title: 'Concept Mastery', shows: 'Every concept by domain, colored from needs work to secure, from all assessments.', question: 'Are they ready for harder concepts? Which are not secure?', open: mastery },
    { title: 'Instructional Planning', shows: 'The concepts to teach now and next, with your Bridges and IM lessons.', question: 'Which concepts are they ready to work on now?', open: planning },
    { title: 'Test Record', shows: 'Every assessment in a date range.', question: 'What were all the results in these dates?', open: record,
      extra: <span className="row" style={{ gap: 6, alignItems: 'center' }}><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /> to <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></span> },
    { title: 'Family Letter', shows: 'A short printable letter in English and Spanish, with ideas for home.', question: 'How did my child do, and how can I help at home?', open: family, off: !pts.length },
  ];
  return (
    <div className="mp-over-time">
      <h3>Reports</h3>
      <table className="mp-table">
        <thead><tr><th>Report</th><th>What it shows</th><th>The question it answers</th><th /></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.title}>
              <td><strong>{r.title}</strong></td>
              <td>{r.shows}{r.extra && <div style={{ marginTop: 6 }}>{r.extra}</div>}</td>
              <td>{r.question}</td>
              <td><button type="button" className="btn btn-sm" disabled={r.off} onClick={r.open} title={r.off ? 'Needs a finished assessment' : 'Opens in a new window to print or save as PDF'}>Open</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mc-meta">The Growth report is on the chart above. The Skills report, Personal plan and Report card by standard are below.</p>
    </div>
  );
}
