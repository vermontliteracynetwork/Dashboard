// Build Queue 781 and 794: reading a Math check-in.
//
// 794, during each break: look back at the set just answered (each answer, how long it took, and what kind of small
// error could have led to it), compare it with the grade 5 standards the report card needs and the topics not yet
// checked, and plan the next set. The plan only nudges the next questions; each next question is still chosen from
// the answers so far, so the student is never locked into a set. A question already asked is never asked again.
//
// 781, after the test: a grade 5 report card by standard (her format: E, M, A, B, X), a full skills report for every
// topic, and a personal learning plan for the rest of the year, shaped like her Math At A Glance.
import type { ErrorKind, PlacementBank, PlacementItem, PlacementSession, SetReview, PlacementTopicInfo } from './mathPlacement';
import { result } from './mathPlacement';

const num = (raw: string): number | null => {
  const t = raw.trim().replace(/,/g, '').replace(/\s+/g, ' ');
  let m = t.match(/^(-?\d+) (\d+)\/(\d+)$/);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = t.match(/^(-?\d*\.?\d+)\/(\d*\.?\d+)$/);
  if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
  return /^-?\d*\.?\d+$/.test(t) ? Number(t) : null;
};
const digitsOf = (s: string) => s.replace(/\D/g, '').split('').sort().join('');

/** What kind of answer this was, in plain words, for the teacher. */
export function classify(item: PlacementItem, given: string, correct: boolean, skipped: boolean | undefined, ms: number): { kind: ErrorKind; text: string } {
  const sec = Math.round(ms / 1000);
  if (correct) return sec > 75 ? { kind: 'slowRight', text: `Right, but it took ${sec} seconds: understood, not yet quick.` } : { kind: 'right', text: 'Right.' };
  if (skipped) return { kind: 'skipped', text: 'Said "I don\'t know yet".' };
  if (sec < 6) return { kind: 'rushed', text: `Answered in ${sec} seconds: may have guessed or rushed.` };
  if (item.kind === 'mc') return { kind: 'other', text: `Picked "${given}" instead of "${item.answer}".` };
  const g = num(given), a = num(item.answer);
  if (g !== null && a !== null) {
    const ag = given.trim(), aa = item.answer.trim();
    const fg = ag.match(/^(\d+)\/(\d+)$/), fa = aa.match(/^(\d+)\/(\d+)$/);
    if (fg && fa && fg[1] === fa[2] && fg[2] === fa[1]) return { kind: 'flipped', text: 'Top and bottom numbers of the fraction were switched.' };
    if (a !== 0 && [10, 100, 1000, 0.1, 0.01, 0.001].some((k) => Math.abs(g - a * k) < 1e-9)) return { kind: 'tenTimes', text: 'Off by a factor of 10, 100 or 1,000: a place value or decimal point slip.' };
    if (digitsOf(ag) === digitsOf(aa) && digitsOf(aa).length > 1) return { kind: 'digits', text: 'The right digits in the wrong order: a place value or copying slip.' };
    const diff = Math.abs(g - a);
    if (diff <= 2 || (a !== 0 && diff / Math.abs(a) <= 0.1)) return { kind: 'close', text: `Close (${given} for ${item.answer}): likely a small counting or fact slip, not the whole idea.` };
  }
  return { kind: 'other', text: `Answered ${given} (the answer is ${item.answer}).` };
}

/** The grade 5 standards on the report card, in her report card's order, with brief descriptions. */
export const GRADE5_STANDARDS: { code: string; short: string; desc: string }[] = [
  { code: '5.OA.A.1', short: '5.OA.1', desc: 'Use parentheses and brackets in expressions' },
  { code: '5.OA.A.2', short: '5.OA.2', desc: 'Write and interpret simple expressions' },
  { code: '5.OA.B.3', short: '5.OA.3', desc: 'Generate and analyze two number patterns' },
  { code: '5.NBT.A.1', short: '5.NBT.1', desc: 'Place value: a digit is 10 times or 1/10 of the next place' },
  { code: '5.NBT.A.2', short: '5.NBT.2', desc: 'Patterns when multiplying or dividing by powers of 10' },
  { code: '5.NBT.A.3', short: '5.NBT.3', desc: 'Read, write, and compare decimals to thousandths' },
  { code: '5.NBT.A.4', short: '5.NBT.4', desc: 'Round decimals' },
  { code: '5.NBT.B.5', short: '5.NBT.5', desc: 'Multiply multi-digit whole numbers' },
  { code: '5.NBT.B.6', short: '5.NBT.6', desc: 'Divide with 2 digit divisors' },
  { code: '5.NBT.B.7', short: '5.NBT.7', desc: 'Add, subtract, multiply, and divide decimals' },
  { code: '5.NF.A.1', short: '5.NF.1', desc: 'Add and subtract fractions with unlike denominators' },
  { code: '5.NF.A.2', short: '5.NF.2', desc: 'Solve fraction addition and subtraction word problems' },
  { code: '5.NF.B.3', short: '5.NF.3', desc: 'Interpret a fraction as division' },
  { code: '5.NF.B.4', short: '5.NF.4', desc: 'Multiply a fraction by a whole number or a fraction' },
  { code: '5.NF.B.5', short: '5.NF.5', desc: 'Multiplication as scaling (resizing)' },
  { code: '5.NF.B.6', short: '5.NF.6', desc: 'Solve word problems multiplying fractions' },
  { code: '5.NF.B.7', short: '5.NF.7', desc: 'Divide unit fractions and whole numbers' },
  { code: '5.MD.A.1', short: '5.MD.1', desc: 'Convert measurement units' },
  { code: '5.MD.B.2', short: '5.MD.2', desc: 'Make line plots with fractions' },
  { code: '5.MD.C.3', short: '5.MD.3', desc: 'Understand volume concepts' },
  { code: '5.MD.C.4', short: '5.MD.4', desc: 'Measure volume by counting unit cubes' },
  { code: '5.MD.C.5', short: '5.MD.5', desc: 'Find volume with formulas' },
  { code: '5.G.A.1', short: '5.G.1', desc: 'Graph points on the coordinate plane' },
  { code: '5.G.A.2', short: '5.G.2', desc: 'Solve problems by graphing points' },
  { code: '5.G.B.3', short: '5.G.3', desc: 'Understand categories of 2D shapes' },
  { code: '5.G.B.4', short: '5.G.4', desc: 'Classify 2D shapes in a hierarchy' },
];

const baseStd = (c: string) => c.replace(/[a-e]$/, '');
/** The placement topic that holds a standard (for its difficulty on the grade scale). */
export function topicForStd(bank: PlacementBank, short: string): PlacementTopicInfo | undefined {
  return bank.topics.find((t) => t.std.some((c) => baseStd(c) === short));
}

/** The review of answers[from..to) and the plan for the next set (made at each break). */
export function reviewSet(bank: PlacementBank, s: PlacementSession, from: number, to: number): SetReview {
  const byId = new Map(bank.items.map((i) => [i.id, i]));
  const slice = s.answers.slice(from, to);
  const notes = slice.map((a) => { const it = byId.get(a.id)!; return { id: a.id, ...classify(it, a.given, a.correct, a.skipped, a.ms) }; });
  const r = result(bank, s);
  const level = r.level;
  const asked = new Set(s.answers.map((a) => byId.get(a.id)?.topic));
  const why: string[] = [];
  const plan: string[] = [];
  // 1. a likely small slip: check the same skill again with a different question
  for (const n of notes) {
    if (['close', 'digits', 'tenTimes', 'flipped', 'rushed'].includes(n.kind)) {
      const t = byId.get(n.id)!.topic;
      if (!plan.includes(t) && bank.items.some((i) => i.topic === t && !s.answers.some((a) => a.id === i.id))) {
        plan.push(t);
        why.push(`Re-check ${bank.topics.find((x) => x.id === t)?.title}: the miss looked like a small slip (${n.kind === 'rushed' ? 'a very quick answer' : 'a near miss'}), so a different question on the same skill will show whether it is known.`);
      }
    }
  }
  // 2. grade 5 report card standards not checked yet, near the student's level
  const g5 = GRADE5_STANDARDS.map((g) => ({ g, t: topicForStd(bank, g.short) })).filter((x) => x.t && !asked.has(x.t.id) && Math.abs(x.t.diff - level) <= 0.9);
  for (const x of g5.slice(0, 3)) {
    if (!plan.includes(x.t!.id)) { plan.push(x.t!.id); why.push(`Not checked yet for the report card: ${x.g.code} (${x.g.desc}), close to the current level.`); }
  }
  // 3. topics right at the level that have not been asked
  for (const t of bank.topics.filter((t) => !asked.has(t.id) && Math.abs(t.diff - level) <= 0.35).slice(0, 2)) {
    if (!plan.includes(t.id)) { plan.push(t.id); why.push(`Right at the current level (${r.levelLabel}) and not asked yet: ${t.title}.`); }
  }
  const right = slice.filter((a) => a.correct).length;
  return {
    at: new Date().toISOString(), from, to, right,
    avgSec: slice.length ? Math.round(slice.reduce((n, a) => n + a.ms, 0) / slice.length / 1000) : 0,
    notes, planTopics: plan.slice(0, 5), planWhy: why.slice(0, 5),
  };
}

export type Rating = 'E' | 'M' | 'A' | 'B' | 'X';
export interface StandardRating { code: string; desc: string; rating: Rating; inferred: boolean; asked: number; right: number }

/** Each grade 5 standard rated from one check-in (E, M, A, B; X when the bank has nothing to read it from). */
export function rateGrade5(bank: PlacementBank, s: PlacementSession): StandardRating[] {
  const byId = new Map(bank.items.map((i) => [i.id, i]));
  const level = result(bank, s).level;
  return GRADE5_STANDARDS.map((g) => {
    const t = topicForStd(bank, g.short);
    const answers = s.answers.filter((a) => baseStd(byId.get(a.id)?.std ?? '') === g.short);
    const n = answers.length, r = answers.filter((a) => a.correct).length;
    if (!t) return { code: g.code, desc: g.desc, rating: 'X' as Rating, inferred: false, asked: n, right: r };
    if (n > 0) {
      const acc = r / n;
      const rating: Rating = acc === 1 ? (level >= t.diff + 0.5 ? 'E' : 'M') : acc >= 0.5 ? 'A' : 'B';
      return { code: g.code, desc: g.desc, rating, inferred: false, asked: n, right: r };
    }
    const rating: Rating = level >= t.diff + 0.5 ? 'M' : level >= t.diff - 0.2 ? 'A' : 'B';
    return { code: g.code, desc: g.desc, rating, inferred: true, asked: 0, right: 0 };
  });
}

/** Report card periods (her columns): the window of dates each one covers. */
export const PERIODS = [
  { key: 'nov', label: (y: number) => `November ${y}`, months: [8, 9, 10] },
  { key: 'feb', label: (y: number) => `February ${y + 1}`, months: [11, 0, 1] },
  { key: 'may', label: (y: number) => `May ${y + 1}`, months: [2, 3, 4, 5] },
];
export const schoolYearStart = (d = new Date()) => (d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1);
export function periodOf(iso: string): string {
  const m = new Date(iso).getMonth();
  return PERIODS.find((p) => p.months.includes(m))?.key ?? 'may';
}

export interface TopicSkill { topic: PlacementTopicInfo; asked: number; right: number; acc: number | null; status: string; avgSec: number | null }

/** Every topic: how it went, for the skills report. */
export function skillsByTopic(bank: PlacementBank, s: PlacementSession): TopicSkill[] {
  const byId = new Map(bank.items.map((i) => [i.id, i]));
  const r = result(bank, s);
  const st = new Map(r.topics.map((t) => [t.id, t.status]));
  return bank.topics.map((t) => {
    const ans = s.answers.filter((a) => byId.get(a.id)?.topic === t.id);
    const right = ans.filter((a) => a.correct).length;
    const status = st.get(t.id) === 'mastered' ? 'Looks mastered' : st.get(t.id) === 'learning' ? 'Learn now' : 'Not yet';
    return { topic: t, asked: ans.length, right, acc: ans.length ? right / ans.length : null, status, avgSec: ans.length ? Math.round(ans.reduce((n, a) => n + a.ms, 0) / ans.length / 1000) : null };
  });
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * A personal learning plan for the rest of the school year, shaped like her Math At A Glance: gaps first (topics
 * missed at or below the level), then the topics right at the level, then the next ones up, in the concept order,
 * spread over the months left (through June), about 2 or 3 topics a month.
 */
export function personalPlan(bank: PlacementBank, s: PlacementSession, from = new Date()): { month: string; topics: string[] }[] {
  const skills = skillsByTopic(bank, s);
  const level = result(bank, s).level;
  const gaps = skills.filter((k) => k.status === 'Learn now' && k.topic.diff < level - 0.1).map((k) => k.topic);
  const now = skills.filter((k) => k.status === 'Learn now' && k.topic.diff >= level - 0.1).map((k) => k.topic);
  const next = skills.filter((k) => k.status === 'Not yet').map((k) => k.topic).sort((a, b) => a.diff - b.diff);
  const order = [...gaps.sort((a, b) => a.diff - b.diff), ...now.sort((a, b) => a.diff - b.diff), ...next];
  const months: string[] = [];
  for (let m = from.getMonth(); ; m = (m + 1) % 12) { months.push(MONTHS[m]); if (m === 5 || months.length >= 10) break; }
  const per = Math.max(2, Math.min(3, Math.ceil(order.length / months.length)));
  return months.map((month, i) => ({ month, topics: order.slice(i * per, i * per + per).map((t) => t.id) })).filter((m) => m.topics.length);
}
