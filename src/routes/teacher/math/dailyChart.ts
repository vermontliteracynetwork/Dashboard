import type { AdaptLogEntry } from '../../../lib/adaptivePractice';
import { bandOf, expectedAt } from './AssessmentGrowth';

// Build Queue 891 (her words: "then show a chart like image 2 of by day"): the Star 360 style growth chart, but one
// column per day: the practice level at the end of each day as a line, each assessment as a big dot colored by its
// benchmark, the grade 5 expected line and the four benchmark bands behind, and the questions answered that day as
// bars along the bottom (darker part = right on the first try).

const DAY = 864e5;
const dayKey = (t: number | string) => new Date(t).toLocaleDateString('en-CA');
const BAND_FILLS = ['#e3f4ea', '#e4edfb', '#fdf3d9', '#fbe3df'];
const EDGES = [3, -0.1, -0.5, -1.0, -9];

export interface DayRow { day: string; t: number; n: number; right: number; level?: number; assessments: { level: number; label: string }[] }

export function dailyRows(log: AdaptLogEntry[], currentLevel: number | undefined, assessments: { at: string; level: number; label: string }[]): DayRow[] {
  const m = new Map<string, DayRow>();
  const get = (day: string) => { let r = m.get(day); if (!r) { r = { day, t: Date.parse(`${day}T12:00:00`), n: 0, right: 0, assessments: [] }; m.set(day, r); } return r; };
  for (const e of log) { const r = get(dayKey(e.at)); r.n += 1; r.right += e.correct ? 1 : 0; r.level = e.level; }
  const rows = [...m.values()].sort((a, b) => a.t - b.t);
  // the last practice day ends where the engine has them now
  if (rows.length && currentLevel != null) rows[rows.length - 1].level = currentLevel;
  for (const a of assessments) get(dayKey(a.at)).assessments.push({ level: a.level, label: a.label });
  return [...m.values()].sort((a, b) => a.t - b.t);
}

export function dailySvg(rows: DayRow[], width = 900, height = 380): string {
  const today = Date.parse(`${dayKey(Date.now())}T12:00:00`);
  const first = rows[0]?.t ?? today;
  const x0 = Math.min(first, today - 13 * DAY) - DAY / 2, x1 = Math.max(today, rows[rows.length - 1]?.t ?? today) + DAY / 2;
  const levels = rows.flatMap((r) => [r.level, ...r.assessments.map((a) => a.level)]).filter((v): v is number => v != null);
  const yMin = Math.floor(Math.min(3, ...levels.map((v) => v - 0.25)) * 2) / 2;
  const yMax = Math.ceil(Math.max(6, ...levels.map((v) => v + 0.25)) * 2) / 2;
  const L = 46, R = 12, T = 14, BARS = 54, GAP = 26, B = 22;
  const W = width - L - R, H = height - T - BARS - GAP - B;
  const X = (t: number) => L + ((t - x0) / (x1 - x0)) * W;
  const Y = (v: number) => T + (1 - (Math.min(Math.max(v, yMin), yMax) - yMin) / (yMax - yMin)) * H;
  const steps = 30, ts = Array.from({ length: steps + 1 }, (_, i) => x0 + ((x1 - x0) * i) / steps);
  const line = (off: number) => ts.map((t) => `${X(t).toFixed(1)},${Y(expectedAt(t) + off).toFixed(1)}`);
  let out = `<defs><clipPath id="dc-clip"><rect x="${L}" y="${T}" width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#dc-clip)">`;
  for (let i = 0; i < 4; i++) out += `<polygon points="${[...line(EDGES[i]), ...line(EDGES[i + 1]).reverse()].join(' ')}" fill="${BAND_FILLS[i]}"/>`;
  out += '</g>';
  for (let v = yMin; v <= yMax + 1e-9; v += 0.5) out += `<line x1="${L}" x2="${L + W}" y1="${Y(v)}" y2="${Y(v)}" stroke="#d8d4e8"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#55507a">${v.toFixed(1)}</text>`;
  // date labels: about 10 across, on whole days
  const span = Math.round((x1 - x0) / DAY), every = Math.max(1, Math.ceil(span / 10));
  const barTop = T + H + GAP, barH = BARS;
  for (let i = 0, t = today; t >= x0; i++, t -= DAY) {
    if (i % every) continue;
    out += `<line x1="${X(t)}" x2="${X(t)}" y1="${T}" y2="${T + H}" stroke="#ece9f5"/><text x="${X(t)}" y="${barTop + barH + 16}" font-size="11" fill="#55507a" text-anchor="middle">${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>`;
  }
  out += `<polyline points="${line(0).join(' ')}" fill="none" stroke="#1f1a3a" stroke-width="2" stroke-dasharray="6 4"/>`;
  const prac = rows.filter((r) => r.level != null);
  if (prac.length > 1) out += `<polyline points="${prac.map((r) => `${X(r.t).toFixed(1)},${Y(r.level!).toFixed(1)}`).join(' ')}" fill="none" stroke="#6d5bd0" stroke-width="3" stroke-linejoin="round"/>`;
  for (const r of prac) out += `<circle cx="${X(r.t)}" cy="${Y(r.level!)}" r="4" fill="#6d5bd0" stroke="#fff" stroke-width="1.5"><title>${new Date(r.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: practice level ${r.level!.toFixed(2)}, ${r.right} of ${r.n} right</title></circle>`;
  for (const r of rows) for (const a of r.assessments) out += `<circle cx="${X(r.t)}" cy="${Y(a.level)}" r="8" fill="${bandOf(a.level, r.t).color}" stroke="#fff" stroke-width="2.5"><title>${new Date(r.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: assessment ${a.level.toFixed(2)}, ${a.label}</title></circle>`;
  // questions per day
  const maxN = Math.max(10, ...rows.map((r) => r.n));
  const bw = Math.max(3, Math.min(22, (W / Math.max(1, span)) * 0.7));
  out += `<text x="${L - 6}" y="${barTop + 10}" text-anchor="end" font-size="10" fill="#55507a">${maxN}</text><text x="${L - 6}" y="${barTop + barH}" text-anchor="end" font-size="10" fill="#55507a">0</text><line x1="${L}" x2="${L + W}" y1="${barTop + barH}" y2="${barTop + barH}" stroke="#d8d4e8"/>`;
  for (const r of rows) {
    if (!r.n) continue;
    const h = (r.n / maxN) * barH, hr = (r.right / maxN) * barH, x = X(r.t) - bw / 2;
    out += `<g><title>${new Date(r.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${r.n} questions, ${r.right} right first try</title><rect x="${x}" y="${barTop + barH - h}" width="${bw}" height="${h}" fill="#d6d0f5" rx="2"/><rect x="${x}" y="${barTop + barH - hr}" width="${bw}" height="${hr}" fill="#6d5bd0" rx="2"/></g>`;
  }
  out += `<text x="12" y="${T + H / 2}" font-size="11" fill="#55507a" transform="rotate(-90 12 ${T + H / 2})" text-anchor="middle">Grade equivalent</text>`;
  out += `<text x="12" y="${barTop + barH / 2}" font-size="10" fill="#55507a" transform="rotate(-90 12 ${barTop + barH / 2})" text-anchor="middle">Questions</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Growth by day">${out}</svg>`;
}
