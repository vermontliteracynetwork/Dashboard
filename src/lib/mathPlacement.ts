// Math placement assessment engine (Build Queue 780).
//
// About 30 real questions from her Bridges and Illustrative Mathematics
// pages, adaptive like IXL's diagnostic and Renaissance Star: each item has
// a difficulty on a grade scale (3.0 is the start of grade 3, 5.0 the start
// of grade 5), built from the concept order (scripts/math-curriculum). The
// estimate starts at 5.0 (her rule: "start roughly at beginning of 5th
// grade"), moves up after a right answer and down after a wrong one, and the
// steps shrink each time the direction changes (a staircase that settles on
// the student's level). Items are spread across topics and domains so one
// shaky area does not decide the whole score. Ends at 30 questions, or
// earlier (never before 26) once the estimate has settled, or (after at
// least 12) on five misses in a row at the bottom of the scale, so a student
// is never left failing question after question.

export interface PlacementItem {
  id: string;
  topic: string;
  std: string;
  /** difficulty on the grade scale, e.g. 4.35 */
  diff: number;
  prompt: string;
  kind: 'mc' | 'number' | 'text';
  /** Build Queue 801: a story (word) problem; the test keeps 1 word problem to every 8 others */
  isWord?: boolean;
  choices?: string[];
  answer: string;
  /** other answers that are also right, e.g. "1 1/2" for "3/2" */
  accept?: string[];
  /** a picture of the problem from her page, when it needs one */
  image?: string;
  imageAlt?: string;
  source: { c: 'B' | 'IM'; label: string; file: string; page: number };
  /** Build Queue 859: a question from the practice bank, used in an assessment once the assessment bank's own
   *  questions near the student's level have all been asked before */
  reserve?: boolean;
}

export interface PlacementTopicInfo {
  id: string;
  title: string;
  header: string;
  grade: number;
  diff: number;
  std: string[];
}

export interface PlacementBank {
  items: PlacementItem[];
  topics: PlacementTopicInfo[];
}

export interface PlacementAnswer {
  id: string;
  given: string;
  correct: boolean;
  /** "I don't know yet" */
  skipped?: boolean;
  ms: number;
  thetaBefore: number;
  /** when it was answered (Build Queue 784: the live view's time column) */
  at?: string;
  /** Build Queue 835: the tools the student opened or had open while on this question */
  tools?: string[];
}

export interface PlacementSession {
  id: string;
  /** Build Queue 827: the join code this assessment was given with; it only comes back with that code */
  code?: string;
  /** Build Queue 834: other questions per word problem for this test (8 when not set); 0 = none */
  wordEvery?: number;
  /** Build Queue 838: an unfinished assessment that was set aside (kept with every answer, never deleted) */
  stoppedAt?: string;
  startedAt: string;
  /** Build Queue 824: the level this assessment started at (the last one's result, or 5.0) */
  startTheta?: number;
  finishedAt?: string;
  theta: number;
  step: number;
  lastDir: 0 | 1 | -1;
  answers: PlacementAnswer[];
  /** the question on the student's screen now, so a resume and the teacher's live view show the same one */
  currentId?: string;
  /** Build Queue 788: how many questions this test has (default 30) */
  maxItems?: number;
  /** Build Queue 789: how many questions had been answered at the last break */
  lastBreakAt?: number;
  /** Build Queue 794: the review of each set, made at each break, with the plan for the next set */
  reviews?: SetReview[];
  /** Build Queue 859: every question asked in this student's earlier assessments (never asked again) */
  avoid?: string[];
  /** Build Queue 859: the questions of the assessment just before this one (never repeated, even when all others are used) */
  avoidLast?: string[];
  /** Build Queue 860: what earlier assessments showed for each concept, topic -> [right, missed] */
  prior?: Record<string, [number, number]>;
}

// ---------- Build Queue 860: narrowing down the concepts a student needs ----------
// Her words: "narrow down the main concepts they need to improve within the adaptive engine, so that as the
// assessments are running we are getting clearer and clear data about their needs in subject/concept and not just in
// grade equavelency". The level still moves the same way (it keeps the grade equivalent honest), but once it is
// roughly found the next question leans to the concept that tells the most: a concept missed once (is it a real
// need?), one answered both ways (shaky), the earlier skill of a missed one (how deep does the gap go?), or one near the
// level not yet asked. A concept already clear (right twice, or missed twice) gets fewer questions. Evidence adds up
// across assessments, so each one starts where the last left the picture.

/** The concept that comes before each one: the books' order inside a directory heading, linked across headings by hand. */
const ACROSS: Record<string, string> = {
  'two-step': 'addsub-1000', 'area-meaning': 'mult-meaning', 'pv-million': 'addsub-1000', 'mult-compare': 'md-story-100',
  'mult-multi': 'md-story-100', 'frac-equiv': 'frac-compare-3', 'frac-addsub-like': 'frac-equiv', 'frac-tenths': 'frac-equiv',
  'convert-units': 'mass-volume', 'volume-meaning': 'area-mult', 'order-ops': 'mult-multi', 'coord-1': 'graphs',
  'frac-as-division': 'frac-addsub-unlike',
};
const beforeCache = new WeakMap<PlacementBank, Record<string, string | undefined>>();
export function conceptBefore(bank: PlacementBank): Record<string, string | undefined> {
  const hit = beforeCache.get(bank); if (hit) return hit;
  const lastIn: Record<string, string> = {}, out: Record<string, string | undefined> = {};
  for (const t of [...bank.topics].sort((x, y) => x.diff - y.diff)) { out[t.id] = lastIn[t.header] ?? ACROSS[t.id]; lastIn[t.header] = t.id; }
  beforeCache.set(bank, out);
  return out;
}

/** Right and missed for each concept, over the given assessments ("I don't know yet" counts as missed). */
export function conceptEvidence(bank: PlacementBank, sessions: PlacementSession[]): Record<string, [number, number]> {
  const byId = new Map(bank.items.map((i) => [i.id, i]));
  const out: Record<string, [number, number]> = {};
  for (const x of sessions) for (const a of x.answers) {
    const it = byId.get(a.id); if (!it) continue;
    const [r, w] = out[it.topic] ?? [0, 0];
    out[it.topic] = a.correct ? [r + 1, w] : [r, w + 1];
  }
  return out;
}

export type ConceptCall = 'need' | 'maybe' | 'shaky' | 'secure' | 'likelySecure' | 'unclear' | 'notYet';
export const CONCEPT_CALL_LABEL: Record<ConceptCall, string> = {
  need: 'Needs work', maybe: 'Maybe a need (checking)', shaky: 'Shaky', secure: 'Secure', likelySecure: 'Probably secure', unclear: 'Not checked yet', notYet: 'Above the level',
};
/** What the answers so far say about one concept. */
export function conceptCall(e: [number, number] | undefined, diff: number, level: number): ConceptCall {
  const [r, w] = e ?? [0, 0];
  if (!r && !w) return diff < level - 0.6 ? 'likelySecure' : diff > level + 0.5 ? 'notYet' : 'unclear';
  if (w >= 2 && w > r) return 'need';
  if (w >= 1 && r === 0) return 'maybe';
  if (r >= 2 && w === 0) return 'secure';
  if (w === 0) return diff <= level ? 'secure' : 'likelySecure';
  return r >= w * 2 + 1 ? 'likelySecure' : 'shaky';
}

export interface ConceptNeed { id: string; title: string; header: string; call: ConceptCall; right: number; missed: number; before?: string; why: string }
/** Build Queue 860: every concept with what the assessments say, the clearest needs first. */
export function conceptNeeds(bank: PlacementBank, sessions: PlacementSession[], level: number): ConceptNeed[] {
  const ev = conceptEvidence(bank, sessions), before = conceptBefore(bank);
  const order: ConceptCall[] = ['need', 'shaky', 'maybe', 'unclear', 'likelySecure', 'secure', 'notYet'];
  const title = new Map(bank.topics.map((t) => [t.id, t.title]));
  return bank.topics.map((t) => {
    const [r, w] = ev[t.id] ?? [0, 0];
    const call = conceptCall(ev[t.id], t.diff, level);
    const b = before[t.id], bCall = b ? conceptCall(ev[b], bank.topics.find((x) => x.id === b)?.diff ?? 0, level) : null;
    const why = r + w === 0 ? (call === 'notYet' ? 'Not asked: above the current level' : call === 'likelySecure' ? 'Not asked: well below the current level' : 'Not asked yet; a coming assessment will check it')
      : `${r} right, ${w} missed${sessions.length > 1 ? ' across assessments' : ''}${(call === 'need' || call === 'shaky') && b && (bCall === 'need' || bCall === 'maybe' || bCall === 'shaky') ? `. The skill before it (${title.get(b)}) is also not secure, so start there` : ''}`;
    return { id: t.id, title: t.title, header: t.header, call, right: r, missed: w, before: b, why };
  }).sort((a, b) => order.indexOf(a.call) - order.indexOf(b.call) || (b.missed - b.right) - (a.missed - a.right));
}

/** Build Queue 863 (her words: "always log time of test start and total compution in mins to reporsts"): when the
 *  assessment started (clock time) and how many minutes it took from the start to the last answer (breaks included). */
export function sessionTiming(s: PlacementSession): { startClock: string; minutes: number; endISO: string } {
  const lastAt = [...s.answers].reverse().find((a) => a.at)?.at;
  const endISO = s.finishedAt ?? lastAt ?? s.stoppedAt ?? s.startedAt;
  const start = new Date(s.startedAt);
  // a test picked up again on another day does not count the days in between: a gap over 20 minutes between two
  // answers counts as that answer's own time only
  const times = [start.getTime(), ...s.answers.map((a) => (a.at ? Date.parse(a.at) : NaN)).filter(Number.isFinite)];
  let ms = 0;
  for (let i = 1; i < times.length; i++) { const gap = times[i] - times[i - 1]; ms += gap > 20 * 60000 ? (s.answers[i - 1]?.ms ?? 0) : Math.max(0, gap); }
  if (times.length === 1) ms = s.answers.reduce((a, x) => a + x.ms, 0);
  const minutes = Math.max(0, Math.round(ms / 60000));
  return { startClock: start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), minutes, endISO };
}
export const minutesText = (m: number) => `${m} min`;

/** Build Queue 859 (her words: "students should never see the same questions in assessments when adminstered as they
 *  did in the preiovus time they took the test"): the questions an earlier assessment already asked. */
export function earlierQuestions(sessions: PlacementSession[] | undefined): { avoid: string[]; avoidLast: string[] } {
  const done = (sessions ?? []).filter((x) => x.answers.length > 0);
  const avoid = [...new Set(done.flatMap((x) => x.answers.map((a) => a.id)))];
  return { avoid, avoidLast: done[done.length - 1]?.answers.map((a) => a.id) ?? [] };
}

/** Build Queue 859: the assessment bank plus the practice bank's questions as a reserve (each question once). */
export function withReserve(a: PlacementBank, b: PlacementBank): PlacementBank {
  const key = (i: PlacementItem) => `${i.prompt.trim().toLowerCase()}|${i.answer}|${i.image ?? ''}`;
  const seen = new Set(a.items.map(key));
  const extra = b.items.filter((i) => i.choices?.length && !seen.has(key(i)) && (seen.add(key(i)), true)).map((i) => ({ ...i, reserve: true }));
  return { ...a, items: [...a.items, ...extra] };
}

/** Build Queue 794: what one set of answers showed, and what the next set should look at. */
export interface SetReview {
  at: string;
  /** answers[from..to) */
  from: number;
  to: number;
  right: number;
  avgSec: number;
  notes: { id: string; kind: ErrorKind; text: string }[];
  /** topics the next set leans toward (the next question is still chosen from the answers, never a fixed list) */
  planTopics: string[];
  planWhy: string[];
}
export type ErrorKind = 'right' | 'slowRight' | 'skipped' | 'rushed' | 'close' | 'digits' | 'tenTimes' | 'flipped' | 'other';

export const START_THETA = 5.0;
const PRIOR_STEP = 0.4;
export const MIN_THETA = 3.0;
export const MAX_THETA = 5.95;
const FIRST_STEP = 0.6;
const MIN_STEP = 0.15;
export const MAX_ITEMS = 30;
const MIN_ITEMS = 26;

export function newSession(id: string, maxItems = MAX_ITEMS, startTheta?: number): PlacementSession {
  // Build Queue 824: a new assessment starts at the level the last one ended on, with a smaller first step
  // (the level is already roughly known), and works adaptively from there
  const from = startTheta === undefined ? START_THETA : Math.min(MAX_THETA, Math.max(MIN_THETA, Math.round(startTheta * 100) / 100));
  return { id, startedAt: new Date().toISOString(), theta: from, startTheta: from, step: startTheta === undefined ? FIRST_STEP : PRIOR_STEP, lastDir: 0, answers: [], maxItems, lastBreakAt: 0 };
}

/** Build Queue 824: where the next assessment starts: the level of the last finished one, or the start of grade 5. */
export function startLevelFor(bank: PlacementBank, sessions: PlacementSession[] | undefined): number | undefined {
  const last = [...(sessions ?? [])].reverse().find((x) => x.finishedAt && x.answers.length > 0);
  return last ? result(bank, last).level : undefined;
}
export const maxOf = (s: PlacementSession) => s.maxItems ?? MAX_ITEMS;

const domainOf = (std: string) => std.split('.')[1] ?? '';

/** The next question: closest to the current estimate, spread across topics and domains. */
export function nextItem(bank: PlacementBank, s: PlacementSession, rand: () => number = Math.random): PlacementItem | null {
  const asked = new Set(s.answers.map((a) => a.id));
  const byId = new Map(bank.items.map((i) => [i.id, i]));
  const topicCount: Record<string, number> = {};
  for (const a of s.answers) {
    const it = byId.get(a.id);
    if (it) topicCount[it.topic] = (topicCount[it.topic] ?? 0) + 1;
  }
  const recent = s.answers.slice(-2).map((a) => byId.get(a.id)).filter(Boolean).map((i) => domainOf(i!.std));
  const plan = new Set(s.reviews?.[s.reviews.length - 1]?.planTopics ?? []);
  // Build Queue 860: once the level is roughly found, lean to the concept that tells the most
  const probe = s.answers.length >= 6 ? conceptProbe(bank, s) : null;
  // a question already asked, right or wrong, is never asked again (her rule, Build Queue 798)
  // Build Queue 801: 1 word problem to every 8 equation or model questions. A word problem
  // may come only once 8 others have been asked for each word problem so far (plus this one).
  const words = s.answers.filter((a) => byId.get(a.id)?.isWord).length;
  const every = s.wordEvery ?? 8; // Build Queue 834: her setting
  const wordOk = every > 0 && s.answers.length - words >= every * (words + 1);
  // Build Queue 859: never a question from an earlier assessment, matched by id and by its words (the same question
  // can sit in both banks). Only when every question near enough is used up does an older one come back, and never
  // one from the assessment just before.
  const prompts = new Map(bank.items.map((i) => [i.id, i.prompt.trim().toLowerCase()]));
  const before = new Set(s.avoid ?? []), last = new Set(s.avoidLast ?? []);
  const beforeWords = new Set([...before].map((id) => prompts.get(id)).filter(Boolean) as string[]);
  const lastWords = new Set([...last].map((id) => prompts.get(id)).filter(Boolean) as string[]);
  const askedWords = new Set(s.answers.map((a) => prompts.get(a.id)).filter(Boolean) as string[]);
  const notAsked = bank.items.filter((i) => !asked.has(i.id) && !askedWords.has(i.prompt.trim().toLowerCase()));
  const fresh = notAsked.filter((i) => !before.has(i.id) && !beforeWords.has(i.prompt.trim().toLowerCase()));
  const near = fresh.some((i) => Math.abs(i.diff - s.theta) <= 0.6);
  const open = near || !s.avoid?.length ? fresh : notAsked.filter((i) => !last.has(i.id) && !lastWords.has(i.prompt.trim().toLowerCase()));
  const pool = wordOk || !open.some((i) => !i.isWord) ? open : open.filter((i) => !i.isWord);
  const scored = pool
    .map((i) => ({
      i,
      score:
        Math.abs(i.diff - s.theta) +
        0.45 * (topicCount[i.topic] ?? 0) +
        (recent.includes(domainOf(i.std)) ? 0.12 * recent.filter((d) => d === domainOf(i.std)).length : 0) -
        // Build Queue 794: lean toward the topics the last break's review planned (a nudge, not a lock)
        (plan.has(i.topic) ? 0.22 : 0) +
        (probe ? probe(i.topic) : 0) +
        // Build Queue 859: the assessment bank's own questions first, the practice bank's as the reserve
        (i.reserve ? 0.15 : 0) +
        // only reached when fresh ones ran out: the ones asked longest ago come back first
        (before.has(i.id) ? 1 : 0) +
        rand() * 0.05,
    }))
    .sort((a, b) => a.score - b.score);
  return scored[0]?.i ?? null;
}

/** Build Queue 860: how much a question on each concept would add, as a score change (lower = asked sooner). */
function conceptProbe(bank: PlacementBank, s: PlacementSession): (topic: string) => number {
  const now = conceptEvidence(bank, [s]);
  const ev: Record<string, [number, number]> = { ...(s.prior ?? {}) };
  for (const [k, [r, w]] of Object.entries(now)) { const [pr, pw] = ev[k] ?? [0, 0]; ev[k] = [pr + r, pw + w]; }
  const before = conceptBefore(bank), diff = new Map(bank.topics.map((t) => [t.id, t.diff]));
  const gaps = new Set(Object.keys(ev).filter((k) => { const c = conceptCall(ev[k], diff.get(k) ?? 0, s.theta); return c === 'need' || c === 'maybe' || c === 'shaky'; }));
  const underGaps = new Set([...gaps].map((k) => before[k]).filter(Boolean) as string[]);
  return (topic) => {
    const d = diff.get(topic) ?? 0;
    if (d < s.theta - 0.9 && !underGaps.has(topic)) return 0; // far below and not under a gap: leave it to the level
    const c = conceptCall(ev[topic], d, s.theta);
    const asked = now[topic] ? now[topic][0] + now[topic][1] : 0;
    if (asked >= 3) return 0.4; // enough on it today
    let v = c === 'maybe' ? -0.4 : c === 'shaky' ? -0.3 : c === 'unclear' ? -0.15 : c === 'need' || c === 'secure' ? 0.25 : 0;
    if (underGaps.has(topic) && c !== 'secure') v -= 0.3;
    return v;
  };
}

function parseNumber(raw: string): number | null {
  // "$24", "45°", "12 cubes" and "1,300 mL" all read as their number (Build Queue 798)
  const t = raw.trim().replace(/,/g, '').replace(/^\$/, '').replace(/°/g, '').replace(/\s*[a-zA-Z][a-zA-Z.\s\d]*$/, '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  let m = t.match(/^(-?\d+) (\d+)\/(\d+)$/); // mixed number
  if (m) return Number(m[1]) + (Number(m[1]) < 0 ? -1 : 1) * (Number(m[2]) / Number(m[3]));
  m = t.match(/^(-?\d*\.?\d+)\/(\d*\.?\d+)$/);
  if (m) return Number(m[2]) === 0 ? null : Number(m[1]) / Number(m[2]);
  if (/^-?\d*\.?\d+$/.test(t)) return Number(t);
  return null;
}

// typed answers: ignore spaces, capitals and punctuation; × and * both count as x (times)
const normText = (s: string) => s.toLowerCase().replace(/[×*]/g, 'x').replace(/[−–]/g, '-').replace(/\bremainder\b|\brem\b/g, 'r').replace(/[^a-z0-9/.<>=()+\-]+/g, '');

export function isCorrect(item: PlacementItem, given: string): boolean {
  const answers = [item.answer, ...(item.accept ?? [])];
  if (item.kind === 'mc') return answers.some((a) => a.trim() === given.trim());
  if (item.kind === 'number' && /\d:\d/.test(item.answer)) {
    // a clock time: 4:55 (am or pm ignored)
    const t = (x: string) => (x.match(/(\d{1,2}):(\d{2})/) ?? []).slice(1).map(Number).join(':');
    return answers.some((a) => t(a) !== '' && t(a) === t(given));
  }
  if (item.kind === 'number') {
    const g = parseNumber(given);
    if (g === null) return false;
    return answers.some((a) => {
      const v = parseNumber(a);
      return v !== null && Math.abs(v - g) < 1e-6;
    });
  }
  return answers.some((a) => normText(a) === normText(given));
}

/** Record an answer and move the estimate. */
export function answer(s: PlacementSession, item: PlacementItem, given: string, ms: number, skipped = false): PlacementSession {
  const correct = !skipped && isCorrect(item, given);
  const dir: 1 | -1 = correct ? 1 : -1;
  let step = s.step;
  if (s.lastDir !== 0 && dir !== s.lastDir) step = Math.max(MIN_STEP, step * 0.6);
  const theta = Math.min(MAX_THETA, Math.max(MIN_THETA, s.theta + dir * step));
  return {
    ...s,
    theta,
    step,
    lastDir: dir,
    answers: [...s.answers, { id: item.id, given, correct, skipped: skipped || undefined, ms, thetaBefore: s.theta, at: new Date().toISOString() }],
  };
}

export function isFinished(bank: PlacementBank, s: PlacementSession): boolean {
  const n = s.answers.length;
  const max = maxOf(s);
  if (n >= max) return true;
  if (!nextItem(bank, s, () => 0)) return true;
  const last5 = s.answers.slice(-5);
  if (n >= Math.min(12, max) && last5.every((a) => !a.correct) && s.theta <= MIN_THETA + 0.01) return true;
  // settles early only near the end: never before max minus 4 (26 of 30)
  if (n >= Math.max(MIN_ITEMS - MAX_ITEMS + max, Math.ceil(max * 0.85)) && s.step <= MIN_STEP + 1e-9) {
    const trail = [...s.answers.slice(-6).map((a) => a.thetaBefore), s.theta];
    if (Math.max(...trail) - Math.min(...trail) < 0.4) return true;
  }
  return false;
}

export type TopicStatus = 'mastered' | 'learning' | 'notYet';

export interface PlacementResult {
  /** the settled estimate on the grade scale */
  level: number;
  /** "early grade 4", "middle of grade 4"... */
  levelLabel: string;
  correct: number;
  total: number;
  topics: { id: string; status: TopicStatus; asked: number; right: number }[];
}

// Build Queue 877 (her words: "does 3.5 mean ... their score kind of understanding skills between 3rd and 4th grade? If
// that's the case, keep it as is. And then if it goes below 3rd grade, just say below 3rd grade, and then above 5th
// grade, say above"): the number is a grade equivalent. 3.5 means halfway through 3rd grade skills (between the start of
// 3rd grade and the start of 4th). Under 3 reads "below 3rd grade"; grade 6 reads as 6th grade (the IM grade 6 skills);
// past that, "above 6th grade".
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
export function levelLabel(level: number): string {
  if (level < 3) return 'below 3rd grade';
  if (level >= 7) return 'above 6th grade';
  const g = Math.floor(level);
  const f = level - g;
  const part = f < 0.34 ? 'early' : f < 0.67 ? 'middle of' : 'late';
  return `${part} ${ORD[g]} grade`;
}
/** What the grade numbers mean, for an i button. */
export const LEVEL_HELP = 'The number is a grade equivalent. 3.0 is the start of 3rd grade skills, 3.5 is halfway through 3rd grade, and 4.0 is the start of 4th grade. Below 3.0 reads as below 3rd grade.';

/**
 * Each topic's status from the estimate and the answers. Learn now: a topic
 * near the level, a topic missed at or below the level (a gap), or one got
 * right above the level. Mastered: got right, or not asked and well below
 * the level. Not yet: well above the level.
 */
export function result(bank: PlacementBank, s: PlacementSession): PlacementResult {
  // The level is the average of the estimate over the later questions
  // (the usual way to read a staircase), not just where it stopped.
  const trail = [...s.answers.map((a) => a.thetaBefore), s.theta];
  const settled = trail.length > 8 ? trail.slice(-10) : trail;
  const level = s.answers.length ? settled.reduce((a, b) => a + b, 0) / settled.length : START_THETA;
  const byId = new Map(bank.items.map((i) => [i.id, i]));
  const asked: Record<string, { n: number; r: number }> = {};
  for (const a of s.answers) {
    const it = byId.get(a.id);
    if (!it) continue;
    asked[it.topic] ??= { n: 0, r: 0 };
    asked[it.topic].n += 1;
    if (a.correct) asked[it.topic].r += 1;
  }
  const topics = bank.topics.map((t) => {
    const a = asked[t.id];
    let status: TopicStatus;
    if (a && a.r === a.n) status = t.diff <= level + 0.4 ? 'mastered' : 'learning';
    else if (a && a.r === 0) status = t.diff <= level + 0.6 ? 'learning' : 'notYet';
    else if (a) status = 'learning';
    else status = t.diff < level - 0.3 ? 'mastered' : t.diff <= level + 0.4 ? 'learning' : 'notYet';
    return { id: t.id, status, asked: a?.n ?? 0, right: a?.r ?? 0 };
  });
  return { level, levelLabel: levelLabel(level), correct: s.answers.filter((a) => a.correct).length, total: s.answers.length, topics };
}

/** Where a student's saved placement sessions live (a style_looks row, like World Box). */
export const placementOwner = (studentId: string) => `mp:${studentId}`;

/** The topic nearest a level, for "working at" in the live view. */
export function topicAt(bank: PlacementBank, level: number): PlacementTopicInfo | null {
  let best: PlacementTopicInfo | null = null;
  for (const t of bank.topics) if (!best || Math.abs(t.diff - level) < Math.abs(best.diff - level)) best = t;
  return best;
}

/** Build Queue 786: how a check-in runs, set by the teacher when she starts a test. */
export interface CheckInSettings {
  /** seconds the answers stay locked after a question appears, so the student reads first */
  lockSeconds: number;
  /** read each question aloud by itself */
  readQuestion: boolean;
  /** read the answer choices aloud too */
  readChoices: boolean;
  /** answers stay locked until the question has been read aloud all the way through */
  mustListen: boolean;
  supports: { multTable: boolean; numberLine: boolean; hundredsChart: boolean; calculator: boolean; graph: boolean; pen: boolean };
  /** Build Queue 788: questions in the test, 10 to 50 */
  /** Build Queue 828: the grade equivalent to start at; left out = where the last assessment ended (5.0 the first time) */
  startAt?: number | null;
  /** Build Queue 880 (her words: "Setting 1 ... a combination of the two. 2, set just based on prior assessment to start. And 3,
   *  set at like a current level"): combined (default), the latest assessment only, or the level in startAt */
  startFrom?: 'combined' | 'assessment' | 'set';
  /** Build Queue 834: other questions per word problem (8 = her 1 to 8); 0 = no word problems */
  wordEvery?: number;
  maxItems: number;
  /** Build Queue 789: a break every this many questions (3 to 15); 0 means no breaks */
  breakEvery: number;
  /** which breaks the choice board offers */
  breakChoices: { cinema: boolean; music: boolean; arcade: boolean; gameBuilder: boolean };
  /** Build Queue 861 (her words: "break time should be determined in initial settings rather than before each
   *  break"): how long each break is, in minutes */
  breakMinutes?: number;
  /** Build Queue 861: the student picks one of three lengths around breakMinutes ("2 min, 3 min, 4 min") */
  breakChoose?: boolean;
}
/** Build Queue 861: the break lengths a student is offered (one when the teacher set a fixed time). */
export function breakLengths(s: CheckInSettings): number[] {
  const m = Math.max(1, Math.round(s.breakMinutes ?? 3));
  return s.breakChoose ?? false ? [Math.max(1, m - 1), m, m + 1].filter((x, i, a) => a.indexOf(x) === i) : [m];
}

export const DEFAULT_CHECKIN_SETTINGS: CheckInSettings = {
  maxItems: 30,
  breakEvery: 0,
  breakMinutes: 3,
  breakChoose: false, // Build Queue 885: a fixed 3 minutes by default; the break starts by itself, nobody has to approve it
  breakChoices: { cinema: true, music: true, arcade: true, gameBuilder: true }, // Build Queue 826: Game Builder too
  // Build Queue 805 (her words: "tts should be automatic but dont lock asnwers without that specific setting on"):
  // every question reads aloud by itself; answers lock only when she turns a lock on
  lockSeconds: 0,
  readQuestion: true,
  readChoices: true,
  mustListen: false,
  supports: { multTable: true, numberLine: true, hundredsChart: true, calculator: true, graph: true, pen: true },
};

export const SUPPORT_LABELS: Record<keyof CheckInSettings['supports'], string> = {
  multTable: 'Multiplication table',
  numberLine: 'Number line',
  hundredsChart: 'Hundreds chart',
  calculator: 'Calculator',
  graph: 'Graph (x, y)',
  pen: 'Pen (scratchpad)',
};

/** Build Queue 787: what is on the student's screen right now, for the teacher's live view. */
export interface LiveScreen {
  currentId?: string;
  value: string;
  locked: boolean;
  tools: string[];
  ink?: string;
  paused?: boolean;
  /** Build Queue 789: the break the student picked, waiting for the teacher's timer */
  breakChoice?: string;
  /** a break is running (the student is away from the check-in) */
  onBreak?: { choice: string; endsAt: string };
  at: string;
}

type SupportKey = keyof CheckInSettings['supports'];
/**
 * Build Queue 790: the supports each kind of question needs, offered as round
 * icons beside the question (her example: the volume question shows the
 * calculator and the hundreds chart). Chosen to scaffold the skill, not to
 * give the answer away: the pen is offered on every question.
 */
const TOPIC_SUPPORTS: Record<string, SupportKey[]> = {
  'addsub-1000': ['hundredsChart', 'numberLine'], round: ['numberLine', 'hundredsChart'], 'two-step': ['hundredsChart', 'multTable'],
  time: ['numberLine'], 'mult-meaning': ['multTable', 'hundredsChart'], 'div-meaning': ['multTable', 'hundredsChart'],
  'md-story-100': ['multTable', 'hundredsChart'], 'unit-fractions': ['numberLine'], 'frac-numberline': ['numberLine'],
  'frac-equiv-3': ['numberLine'], 'frac-compare-3': ['numberLine'], graphs: ['calculator', 'hundredsChart'], 'mass-volume': ['numberLine'],
  'area-meaning': ['multTable', 'hundredsChart'], 'area-mult': ['multTable', 'hundredsChart'], perimeter: ['calculator', 'hundredsChart'],
  'addsub-million': ['calculator'], 'pv-million': ['numberLine'], 'pv-ten-times': ['multTable'], 'round-big': ['numberLine'],
  'mult-compare': ['multTable'], 'md-story': ['multTable', 'calculator'], factors: ['multTable', 'hundredsChart'], patterns: ['hundredsChart', 'multTable'],
  'mult-multi': ['multTable'], 'div-multi': ['multTable'], 'frac-equiv': ['numberLine', 'multTable'], 'frac-compare': ['numberLine', 'multTable'],
  'frac-addsub-like': ['numberLine'], 'frac-times-whole': ['multTable', 'numberLine'], 'lines-angles': [], symmetry: [], 'angle-measure': ['calculator'],
  'frac-tenths': ['numberLine', 'hundredsChart'], 'dec-notation': ['numberLine', 'hundredsChart'], 'convert-units': ['multTable', 'calculator'],
  'measure-story': ['calculator', 'numberLine'], 'area-perim-formulas': ['multTable', 'calculator'], 'line-plots-frac': ['numberLine'],
  'volume-meaning': ['calculator', 'hundredsChart'], 'volume-formulas': ['calculator', 'hundredsChart'], 'mult-standard': ['multTable'],
  'div-2digit': ['multTable'], 'order-ops': ['multTable'], 'write-expr': ['multTable'], 'patterns-5': ['graph', 'hundredsChart'],
  'frac-addsub-unlike': ['numberLine', 'multTable'], 'frac-story': ['numberLine', 'multTable'], 'classify-shapes': [], 'coord-1': ['graph'],
  'dec-powers': ['multTable'], 'dec-pv': ['numberLine'], 'dec-ops': ['numberLine', 'hundredsChart'], 'frac-as-division': ['numberLine', 'multTable'],
  'frac-mult': ['multTable', 'numberLine'], 'frac-scaling': ['numberLine'], 'frac-div-unit': ['numberLine', 'multTable'],
};
/** The supports offered on one question: what it needs, plus the pen, that the teacher left on. */
export function supportsFor(item: PlacementItem, s: CheckInSettings): SupportKey[] {
  const want = new Set<SupportKey>([...(TOPIC_SUPPORTS[item.topic] ?? ['numberLine', 'multTable']), 'pen']);
  return (['calculator', 'multTable', 'hundredsChart', 'numberLine', 'graph', 'pen'] as SupportKey[]).filter((k) => want.has(k) && s.supports[k]);
}
