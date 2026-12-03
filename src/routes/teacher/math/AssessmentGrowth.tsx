import { SUPPORT_LABELS, result, sessionTiming, type PlacementBank, type PlacementSession } from '../../../lib/mathPlacement';
import { esc, printPage } from './PlacementReports';

// Build Queue 839 (her words: "show prior logs so i can open them in a new view and also download and print. when we
// are looking at the asessments over time, i want to have a growth chart. model heavily against star360 reports"):
// a Star 360 style growth report. Every finished assessment is a dot on the grade equivalent scale across the school
// year, colored by its benchmark category, with the grade 5 expected line, a trend line once there are two, and the
// four benchmark bands behind it (At/Above Benchmark, On Watch, Intervention, Urgent Intervention), measured from
// where a grade 5 student is expected to be on that date. Each assessment's full log opens in its own window to
// print or save as PDF, or downloads as a spreadsheet (CSV).

const DAY = 864e5;
const BANDS = [
  { key: 'at', label: 'At/Above Benchmark', from: -0.1, color: '#2e9e5b', fill: '#e3f4ea' },
  { key: 'watch', label: 'On Watch', from: -0.5, color: '#2f6fd0', fill: '#e4edfb' },
  { key: 'int', label: 'Intervention', from: -1.0, color: '#c98a00', fill: '#fdf3d9' },
  { key: 'urgent', label: 'Urgent Intervention', from: -Infinity, color: '#c63d2f', fill: '#fbe3df' },
] as const;

const yearStart = (d: Date) => new Date(d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1, 8, 1); // Sep 1
/** Where a grade 5 student is expected to be: 5.0 on Sep 1, 5.9 by the end of June. */
export function expectedAt(t: number): number {
  const y0 = yearStart(new Date(t)).getTime();
  return 5 + Math.min(0.9, Math.max(0, ((t - y0) / DAY / 30.4) * 0.09));
}
export function bandOf(level: number, t: number) {
  const gap = level - expectedAt(t);
  return BANDS.find((b) => gap >= b.from)!;
}

interface Point { s: PlacementSession; t: number; level: number }
export function growthPoints(bank: PlacementBank, sessions: PlacementSession[]): Point[] {
  return sessions.filter((s) => s.finishedAt && s.answers.length).map((s) => ({ s, t: Date.parse(s.finishedAt!), level: result(bank, s).level })).sort((a, b) => a.t - b.t);
}

/** The chart as an SVG string, used on the page and in the printed report. */
export function growthSvg(points: Point[], width = 760, height = 320): string {
  const now = points.length ? points[points.length - 1].t : Date.now();
  const x0 = yearStart(new Date(points[0]?.t ?? now)).getTime();
  const x1 = new Date(new Date(x0).getFullYear() + 1, 5, 30).getTime(); // Jun 30
  const L = 46, R = 12, T = 14, B = 34, W = width - L - R, H = height - T - B;
  const yMin = 3, yMax = 6;
  const X = (t: number) => L + ((Math.min(Math.max(t, x0), x1) - x0) / (x1 - x0)) * W;
  const Y = (v: number) => T + (1 - (Math.min(Math.max(v, yMin), yMax) - yMin) / (yMax - yMin)) * H;
  const steps = 40;
  const ts = Array.from({ length: steps + 1 }, (_, i) => x0 + ((x1 - x0) * i) / steps);
  const line = (off: number) => ts.map((t) => `${X(t).toFixed(1)},${Y(expectedAt(t) + off).toFixed(1)}`);
  // benchmark bands, top to bottom
  const edges = [3, -0.1, -0.5, -1.0, -9];
  let bands = '';
  for (let i = 0; i < 4; i++) {
    const top = line(edges[i]), bot = line(edges[i + 1]).reverse();
    bands += `<polygon points="${[...top, ...bot].join(' ')}" fill="${BANDS[i].fill}" />`;
  }
  let grid = '';
  for (let v = yMin; v <= yMax + 1e-9; v += 0.5) grid += `<line x1="${L}" x2="${L + W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#d8d4e8" stroke-width="1"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#55507a">${v.toFixed(1)}</text>`;
  const months = ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
  months.forEach((m, i) => {
    const t = new Date(new Date(x0).getFullYear(), 8 + i, 1).getTime();
    grid += `<line x1="${X(t)}" x2="${X(t)}" y1="${T}" y2="${T + H}" stroke="#ece9f5"/><text x="${X(t) + 2}" y="${T + H + 16}" font-size="11" fill="#55507a">${m}</text>`;
  });
  const expected = `<polyline points="${line(0).join(' ')}" fill="none" stroke="#1f1a3a" stroke-width="2" stroke-dasharray="6 4"/>`;
  let trend = '';
  if (points.length >= 2) {
    const n = points.length, mx = points.reduce((a, p) => a + p.t, 0) / n, my = points.reduce((a, p) => a + p.level, 0) / n;
    const sxx = points.reduce((a, p) => a + (p.t - mx) ** 2, 0) || 1;
    const k = points.reduce((a, p) => a + (p.t - mx) * (p.level - my), 0) / sxx;
    const a = points[0].t, b = points[n - 1].t;
    trend = `<line x1="${X(a)}" y1="${Y(my + k * (a - mx))}" x2="${X(b)}" y2="${Y(my + k * (b - mx))}" stroke="#6d5bd0" stroke-width="3"/>`;
  }
  const dots = points.map((p) => `<circle cx="${X(p.t)}" cy="${Y(p.level)}" r="7" fill="${bandOf(p.level, p.t).color}" stroke="#fff" stroke-width="2"><title>${new Date(p.t).toLocaleDateString('en-US')}: ${p.level.toFixed(2)}</title></circle>`).join('');
  const axis = `<text x="12" y="${T + H / 2}" font-size="11" fill="#55507a" transform="rotate(-90 12 ${T + H / 2})" text-anchor="middle">Grade equivalent</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Growth chart">${bands}${grid}${expected}${trend}${dots}${axis}</svg>`;
}

/** Growth per month along the trend (grade equivalent per month), or null with fewer than 2 assessments. */
export function growthRate(points: Point[]): number | null {
  if (points.length < 2) return null;
  const a = points[0], b = points[points.length - 1];
  const months = (b.t - a.t) / DAY / 30.4;
  return months > 0.2 ? (b.level - a.level) / months : null;
}

const legend = () => BANDS.map((b) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><span style="width:12px;height:12px;border-radius:50%;background:${b.color};display:inline-block"></span>${b.label}</span>`).join('') +
  '<span style="margin-right:12px">- - - Expected for grade 5</span><span style="color:#6d5bd0;font-weight:bold">&mdash; Trend</span>';

export function GrowthChart({ bank, sessions, name }: { bank: PlacementBank; sessions: PlacementSession[]; name: string }) {
  const pts = growthPoints(bank, sessions);
  if (!pts.length) return <p className="mc-meta">The growth chart starts when {name} finishes an assessment.</p>;
  const last = pts[pts.length - 1], rate = growthRate(pts), band = bandOf(last.level, last.t);
  return (
    <div className="mp-growth">
      <div className="mp-growth-head">
        <div><span className="mc-meta">Latest grade equivalent</span><strong>{last.level.toFixed(1)}</strong></div>
        <div><span className="mc-meta">Benchmark</span><strong style={{ color: band.color }}>{band.label}</strong></div>
        <div><span className="mc-meta">Change since first</span><strong>{pts.length > 1 ? `${last.level - pts[0].level >= 0 ? '+' : ''}${(last.level - pts[0].level).toFixed(1)}` : 'first one'}</strong></div>
        <div title="Grade equivalent gained per month, from the first to the latest assessment. A grade 5 student is expected to gain about 0.09 a month."><span className="mc-meta">Growth per month ⓘ</span><strong>{rate === null ? 'needs 2' : `${rate >= 0 ? '+' : ''}${rate.toFixed(2)}`}</strong></div>
        <button type="button" className="btn btn-sm" onClick={() => printGrowth(bank, sessions, name)}>Growth report (print or PDF)</button>
      </div>
      <div className="mp-growth-chart" dangerouslySetInnerHTML={{ __html: growthSvg(pts) }} />
      <div className="mc-meta mp-growth-legend" dangerouslySetInnerHTML={{ __html: legend() }} />
    </div>
  );
}

function rowsHtml(bank: PlacementBank, sessions: PlacementSession[]) {
  return sessions.map((s) => {
    const r = s.answers.length ? result(bank, s) : null;
    const t = Date.parse(s.finishedAt ?? s.stoppedAt ?? s.startedAt);
    const right = s.answers.filter((a) => a.correct).length;
    const tm = sessionTiming(s); // Build Queue 863
    return `<tr><td>${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td><td class="c">${tm.startClock}</td><td>${s.finishedAt ? 'Finished' : s.stoppedAt ? 'Stopped early' : 'In progress'}</td><td class="c">${(s.startTheta ?? 5).toFixed(1)}</td><td class="c">${r ? r.level.toFixed(1) : ''}</td><td>${r && s.finishedAt ? bandOf(r.level, t).label : ''}</td><td class="c">${s.answers.length}</td><td class="c">${s.answers.length ? Math.round((right / s.answers.length) * 100) + '%' : ''}</td><td class="c">${tm.minutes} min</td></tr>`;
  }).join('');
}

export function printGrowth(bank: PlacementBank, sessions: PlacementSession[], name: string) {
  const pts = growthPoints(bank, sessions);
  const rate = growthRate(pts);
  printPage(`${name} Math Growth Report`, `
    <h1>${esc(name)}: Math Growth Report</h1>
    <p class="small">Printed ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Adaptive math assessment on the grade equivalent scale (5.0 = the start of grade 5).</p>
    ${pts.length ? growthSvg(pts, 900, 360) : '<p>No finished assessments yet.</p>'}
    <p class="small">${legend()}</p>
    <p><b>Latest grade equivalent:</b> ${pts.length ? pts[pts.length - 1].level.toFixed(1) : 'none'} &nbsp; <b>Growth per month:</b> ${rate === null ? 'needs two assessments' : (rate >= 0 ? '+' : '') + rate.toFixed(2)} (a grade 5 student is expected to gain about 0.09 a month)</p>
    <h2>Assessment history</h2>
    <table><thead><tr><th>Date</th><th class="c">Start time</th><th>Status</th><th class="c">Started at</th><th class="c">Grade equivalent</th><th>Benchmark</th><th class="c">Questions</th><th class="c">Accuracy</th><th class="c">Minutes</th></tr></thead><tbody>${rowsHtml(bank, sessions)}</tbody></table>
    <p class="small">Benchmark categories compare the result with where a grade 5 student is expected to be on that date: At/Above Benchmark (within 0.1 of a grade below or higher), On Watch (0.1 to 0.5 below), Intervention (0.5 to 1.0 below), Urgent Intervention (more than 1.0 below).</p>`, true);
}

const tools = (t?: string[]) => (t === undefined ? 'not recorded' : t.length ? t.map((k) => SUPPORT_LABELS[k as keyof typeof SUPPORT_LABELS] ?? k).join(', ') : 'none');

/** One assessment's full log in its own window, with Print and Download buttons. */
export function openLog(bank: PlacementBank, s: PlacementSession, name: string) {
  const byId = new Map(bank.items.map((i) => [i.id, i]));
  const topics = new Map(bank.topics.map((t) => [t.id, t.title]));
  const r = s.answers.length ? result(bank, s) : null;
  const day = new Date(s.finishedAt ?? s.stoppedAt ?? s.startedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const rows = s.answers.map((a, i) => {
    const it = byId.get(a.id);
    return `<tr><td class="c">${i + 1}</td><td>${esc(it?.prompt ?? a.id)}<div class="small">${esc(topics.get(it?.topic ?? '') ?? '')}, ${esc(it?.std ?? '')}</div></td><td>${a.skipped ? "I don't know yet" : esc(a.given)}</td><td>${esc(it?.answer ?? '')}</td><td class="c">${a.correct ? 'Right' : a.skipped ? 'Skipped' : 'Not yet'}</td><td class="c">${Math.round(a.ms / 1000)}s</td><td>${esc(tools(a.tools))}</td></tr>`;
  }).join('');
  const csv = [['#', 'Question', 'Topic', 'Standard', 'Their answer', 'Correct answer', 'Result', 'Seconds', 'Tools used', 'Answered at'],
    ...s.answers.map((a, i) => { const it = byId.get(a.id); return [i + 1, it?.prompt ?? a.id, topics.get(it?.topic ?? '') ?? '', it?.std ?? '', a.skipped ? "I don't know yet" : a.given, it?.answer ?? '', a.correct ? 'Right' : a.skipped ? 'Skipped' : 'Not yet', Math.round(a.ms / 1000), tools(a.tools), a.at ?? '']; })]
    .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const file = `${name}-math-assessment-${(s.finishedAt ?? s.stoppedAt ?? s.startedAt).slice(0, 10)}.csv`.replace(/\s+/g, '-');
  printPage(`${name} Math Assessment ${day}`, `
    <div class="noprint" style="display:flex;gap:8px;margin-bottom:10px">
      <button onclick="window.print()" style="font:bold 11pt Arial;padding:6px 14px">Print or save as PDF</button>
      <a download="${esc(file)}" href="data:text/csv;charset=utf-8,${encodeURIComponent(csv)}" style="font:bold 11pt Arial;padding:6px 14px;border:1px solid #888;border-radius:4px;text-decoration:none;color:#111">Download (spreadsheet)</a>
    </div>
    <style>@media print { .noprint { display: none } }</style>
    <h1>${esc(name)}: Math Assessment, ${day}</h1>
    <p><b>Status:</b> ${s.finishedAt ? 'Finished' : s.stoppedAt ? 'Stopped early' : 'In progress'} &nbsp; <b>Started at:</b> ${(s.startTheta ?? 5).toFixed(1)} &nbsp; <b>Grade equivalent:</b> ${r ? `${r.level.toFixed(1)} (${r.levelLabel})` : 'no answers'} &nbsp; <b>Right:</b> ${s.answers.filter((a) => a.correct).length} of ${s.answers.length} &nbsp; <b>Start time:</b> ${sessionTiming(s).startClock} &nbsp; <b>Total:</b> ${sessionTiming(s).minutes} min</p>
    <table><thead><tr><th class="c">#</th><th>Question</th><th>Their answer</th><th>Correct answer</th><th class="c">Result</th><th class="c">Time</th><th>Tools used</th></tr></thead><tbody>${rows}</tbody></table>`, true, false);
}
