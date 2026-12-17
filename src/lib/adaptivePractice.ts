import { useStore } from '../store/store';
import type { MCQuestion, Subject, Task } from '../types';
import { conceptBefore, conceptEvidence, withReserve, type PlacementBank, type PlacementItem, type PlacementSession } from './mathPlacement';
import { EXTRA_BEFORE, EXTRA_TOPICS, generatedItems } from './mathGenerated';
import { ccGradeOf, conceptOf, progressions, type ConceptId } from './mathConcepts';
import { recordEngineRight } from './dailyGoal';
import { recordStreakCorrect } from './streak';

// Build Queue 846 (her words: "create an engine for an adaptive learning program based on the referencing curriculum
// that runs similarly to test mode: adding easier questions when quesitons arent correctly answered and adding more
// challenging questions when they are. if there is no focus set, these are the questions that students should see
// exclusively"): every game question, while no question set is starred, comes from the real Bridges and IM questions
// (the assessment bank plus the practice bank pulled from the books), at the level this student is working at.
//
// How it works, like test mode but for every day practice:
// - Each student has a working level on the same grade scale as the assessment (3.0 to 5.95). It starts at the level
//   of their latest finished assessment (or 4.5 when there is none).
// - A right answer moves the level up, a miss moves it down. The step gets smaller when the answers go back and forth
//   (the level is found) and bigger again after three the same way in a row (they grew, or it is too hard).
// - The next question is the one closest to that level, spread across topics (not the same topic twice in a row),
//   never one seen in the last 25 questions, with fewer questions they already got right twice, and 1 word problem
//   for every 8 others (her 801 ratio).
// - Everything is saved on the student's row (adapt:<id>), so it carries on across games, days and devices, and the
//   teacher can see the level.
// Build Queue 852 adds skills: each topic gets its own estimate, the engine works on one skill whose earlier skill is
// ready, steps back after 2 misses in a row, reviews a mastered skill 1 question in 5, and marks a skill mastered at
// 9 of the last 10 right on 2 or more days. The overall level above still moves the same way and picks which skill
// comes next. A starred question set still wins (Build Queue 262), and the 1 word problem in 8 rule stays.

export interface AdaptState {
  theta: number; step: number; lastDir: 0 | 1 | -1; run: number;
  recent: string[];                          // item ids, newest last (last 25)
  stats: Record<string, Stat>;   // item id -> [right, wrong, last answer wrong (872), right in a row (878)]
  answered: number; right: number;
  topics: Record<string, [number, number]>;  // topic -> [right, wrong]
  since: number;                             // others since the last word problem
  at?: string;
  /** Build Queue 852: one estimate per skill (a bank topic), so a student can be strong in one and still learning another */
  skills?: Record<string, Skill>;
  /** the skill being practiced now */
  focus?: string;
  /** after 2 misses in a row: a few questions on the skill that comes before it */
  back?: { topic: string; left: number };
  /** starting estimates from the latest assessment, topic -> level */
  seeds?: Record<string, number>;
  /** Build Queue 882: the last miss in a skill, so the next question in that skill is easier */
  lastMiss?: { topic: string; diff: number };
  /** Build Queue 989: a missed question, id -> the answer count it may come back at (not the same one for a while) */
  held?: Record<string, number>;
  /** Build Queue 883: the teacher's settings for this student */
  ctrl?: AdaptControls;
  /** Build Queue 883: every answer, newest last (the last 600), for her report */
  log?: AdaptLogEntry[];
}
export type Stat = [number, number] | [number, number, 0 | 1] | [number, number, 0 | 1, number];
/** Build Queue 883: what she sets per student. focus: only these skills; skip: never these skills; start: where practice starts. */
export interface AdaptControls { focus?: string[]; skip?: string[]; start?: StartSetting }
/** Build Queue 880 and 883: where an assessment or practice starts: combined (assessments and practice), the latest assessment, or a level she sets. */
export interface StartSetting { mode: 'combined' | 'assessment' | 'set'; level?: number }
/** One answer (the question's words, skill and answer come from the bank by id, so the saved row stays small). */
export interface AdaptLogEntry { id: string; correct: boolean; given?: string; ms?: number; at: string; level: number; where?: 'game' | 'assignment' }

/** Build Queue 852: a student's estimate on one skill. */
export interface Skill {
  r: number;                 // level on this skill (grade scale), updated Elo style
  n: number;                 // answers on it
  h: [0 | 1, string][];      // last 10 answers: right or not, and the day
  miss: number;              // misses in a row
  seen: number;              // the answered count when last practiced (oldest mastered skill is reviewed first)
  m?: string;                // the day it was mastered
  nr?: boolean;              // was mastered, then missed twice in review: needs review
  by?: 'teacher';            // the teacher marked it by hand
  t?: string;                // Build Queue 918: when it was last practiced (ISO time)
  a?: string;                // Build Queue 918: the newest assessment (finishedAt) already folded into it
}
export type SkillStatus = 'new' | 'learning' | 'mastered' | 'review';
export const skillStatus = (k?: Skill): SkillStatus => !k || (!k.n && !k.m) ? 'new' : k.m ? 'mastered' : k.nr ? 'review' : 'learning';

// Build Queue 875: the practice engine reaches down to 2nd grade skills and up to 6th grade ones
const MIN = 2.2, MAX = 6.95, MIN_STEP = 0.15, MAX_STEP = 0.5;
// Build Queue 852 (the 847 report, 6.1 and 6.2): aim for about 80% right (on the Elo curve below, a question about 0.35
// under the skill's level), review a mastered skill 1 question in 5, step back after 2 misses in a row, and call a
// skill mastered at about 85% right over its last 10 answers on at least 2 different days.
// Build Queue 879 (her words: "Mastery should definitely be more than 9 out of 10 questions" and "need a lot of
// repetition"): mastered is 19 of the last 20 right on 3 or more days. Build Queue 881: 1 word problem in 15.
const ELO = 4, AIM = 0.35, REVIEW_EVERY = 5, BACK_FOR = 3, MASTER_N = 20, MASTER_RIGHT = 19, MASTER_DAYS = 3, WORD_EVERY = 15;
const today = () => new Date().toLocaleDateString('en-CA');
export const adaptOwner = (id: string) => `adapt:${id}`;

let bank: PlacementBank | null = null;
let assessBank: PlacementBank | null = null;
let assessOnly: PlacementItem[] = []; // Build Queue 875: her assessment questions, only when a skill's practice questions run out // the assessments' questions (both banks), to read their answers
let loading: Promise<void> | null = null;
export function loadAdaptiveBank(): Promise<void> {
  loading ??= Promise.all([import('./mathCurriculum/placementBank.json'), import('./mathCurriculum/practiceBank.json')]).then(([a, b]) => {
    const A = a.default as unknown as PlacementBank, B = b.default as unknown as PlacementBank;
    // Build Queue 859/852: games practice from the practice bank only, so the assessment's own questions stay fresh
    // for the assessment (and never one with the same words as an assessment question)
    const seen = new Set<string>(A.items.map((i) => `${i.prompt}|${i.answer}|${i.image ?? ''}`));
    const items = B.items.filter((i) => { const k = `${i.prompt}|${i.answer}|${i.image ?? ''}`; if (seen.has(k) || !i.choices?.length) return false; seen.add(k); return true; });
    // Build Queue 875: many more questions per skill, made from the skills themselves at three steps of difficulty, and
    // 2nd and 6th grade skills past the books' ends. Her assessment questions come only when a skill runs out (asked).
    const topics = [...A.topics, ...EXTRA_TOPICS.map(({ before: _b, ...t }) => t)];
    const made = generatedItems(topics).filter((i) => { const k = `${i.prompt}|${i.answer}|`; if (seen.has(k)) return false; seen.add(k); return true; });
    bank = { ...A, topics, items: [...items, ...made] };
    assessOnly = A.items.filter((i) => i.choices?.length);
    assessBank = withReserve(A, B);
    buildSkillMap({ ...A, topics });
  }).catch(() => { loading = null; });
  return loading;
}
export const adaptiveReady = () => !!bank;
export const adaptiveItems = () => bank?.items ?? [];

// ---------- Build Queue 852: the skill map ----------
// The skills are the bank's topics, which follow her Bridges and IM concept directory. Inside one directory heading the
// skills come in the books' order (easiest first), and each one's earlier skill is the one before it. The first skill
// under a heading is linked across headings by hand (`conceptBefore` in mathPlacement.ts, shared with the assessments).
export interface SkillInfo { id: string; title: string; header: string; diff: number; before?: string; concept?: ConceptId; grade?: number }
let skillMap: SkillInfo[] = [];
let progression = new Map<ConceptId, SkillInfo[]>();
function buildSkillMap(b: PlacementBank) {
  const before = conceptBefore(b); // the same map the assessments use (Build Queue 860)
  const extra = Object.fromEntries(EXTRA_TOPICS.filter((t) => t.before).map((t) => [t.id, t.before!]));
  skillMap = [...b.topics].sort((x, y) => x.diff - y.diff).map((t) => ({ id: t.id, title: t.title, header: t.header, diff: t.diff, before: extra[t.id] ?? before[t.id] ?? EXTRA_BEFORE[t.id], concept: conceptOf(t.id), grade: ccGradeOf(t.id) }));
  progression = progressions(skillMap);
}
/** Build Queue 918: one main concept's skills, lowest Common Core grade first (the directory's order). */
export const conceptProgression = (c: ConceptId) => progression.get(c) ?? [];
export const skills = () => skillMap;
const info = (id: string) => skillMap.find((k) => k.id === id);

/** Starting estimates from every assessment (Build Queue 860's concept evidence): each concept asked about starts at
 *  its level, raised or lowered by how those answers went. */
function seedsFrom(studentId: string): Record<string, number> {
  if (!assessBank) return {};
  const look = useStore.getState().styleLooks.find((r) => r.ownerId === `mp:${studentId}`)?.look as { sessions?: PlacementSession[] } | undefined;
  const ev = conceptEvidence(assessBank, (look?.sessions ?? []).filter((x) => x.answers.length));
  return Object.fromEntries(Object.entries(ev).map(([k, [r, w]]) => [k, (info(k)?.diff ?? 4.5) + 0.5 * ((r - w) / (r + w))]));
}
/** Build Queue 918 (her words: "students individual learning pathway should change evlove based on the data collected in
 *  practice questions and assessments"): an assessment finished after a skill was last practiced moves that skill's
 *  estimate toward what the assessment showed (a fifth of the way per answer, at most 60%), and a mastered skill
 *  missed more than right on it goes back to review. Each assessment is folded in once (`a`), so nothing counts twice. */
function withNewAssessments(studentId: string, skillsIn: Record<string, Skill> | undefined): Record<string, Skill> | undefined {
  if (!assessBank || !skillsIn) return skillsIn;
  const look = useStore.getState().styleLooks.find((r) => r.ownerId === `mp:${studentId}`)?.look as { sessions?: PlacementSession[] } | undefined;
  const done = (look?.sessions ?? []).filter((x) => x.finishedAt && x.answers.length);
  if (!done.length) return skillsIn;
  const byId = new Map(assessBank.items.map((i) => [i.id, i.topic]));
  let out: Record<string, Skill> | undefined;
  for (const [topic, k] of Object.entries(skillsIn)) {
    if (!k.n) continue;
    const lastDay = k.h[k.h.length - 1]?.[1];
    const cut = [k.t ?? (lastDay ? `${lastDay}T23:59:59Z` : ''), k.a ?? ''].sort().pop()!;
    let r = 0, w = 0, newest = '';
    for (const x of done) {
      if (x.finishedAt! <= cut) continue;
      for (const a of x.answers) if (byId.get(a.id) === topic) { if (a.correct) r++; else w++; newest = newest > x.finishedAt! ? newest : x.finishedAt!; }
    }
    if (!r && !w) continue;
    const seed = (info(topic)?.diff ?? k.r) + 0.5 * ((r - w) / (r + w));
    const next: Skill = { ...k, r: k.r + Math.min(0.6, 0.2 * (r + w)) * (seed - k.r), a: newest };
    if (next.m && w >= 2 && w > r) { delete next.m; delete next.by; next.nr = true; }
    (out ??= { ...skillsIn })[topic] = next;
  }
  return out ?? skillsIn;
}
/** Build Queue 918: right and missed per skill across every finished or running assessment, for the directory's pathway view. */
export function assessmentEvidence(studentId: string): Record<string, [number, number]> {
  if (!assessBank) return {};
  const look = useStore.getState().styleLooks.find((r) => r.ownerId === `mp:${studentId}`)?.look as { sessions?: PlacementSession[] } | undefined;
  return conceptEvidence(assessBank, [...(look?.sessions ?? [])].filter((x) => x.answers.length));
}
const skillOf = (s: AdaptState, topic: string): Skill => s.skills?.[topic] ?? { r: s.seeds?.[topic] ?? Math.min(s.theta, (info(topic)?.diff ?? s.theta) + 0.2), n: 0, h: [], miss: 0, seen: 0 };
const ready = (s: AdaptState, k: SkillInfo) => {
  if (!k.before) return true;
  const b = s.skills?.[k.before];
  // Build Queue 918: an assessment that showed the earlier skill secure counts too, not only practice
  const r = b?.r ?? s.seeds?.[k.before];
  return !!b?.m || (r !== undefined && r >= (info(k.before)?.diff ?? 0) + AIM) || k.diff <= s.theta;
};
/** Build Queue 918: a lower grade skill in the same main concept that is still weak (practice or assessment below its
 *  level, or back in review). The pathway fills those first, so a 3rd grade fraction gap comes before 4th grade fractions. */
function weakBelow(s: AdaptState, k: SkillInfo): boolean {
  if (!k.concept || k.grade === undefined) return false;
  const skip = new Set(s.ctrl?.skip ?? []);
  return conceptProgression(k.concept).some((j) => {
    if (j.grade === undefined || j.grade >= k.grade! || skip.has(j.id)) return false;
    const p = s.skills?.[j.id];
    if (p?.m) return false;
    if (p?.nr) return true;
    const r = p?.n ? p.r : s.seeds?.[j.id];
    return r !== undefined && r < j.diff - 0.1;
  });
}

/** The skills to practice, best first: the current one while it is still being learned, then the ready ones nearest the level. */
// Build Queue 876 (her words: "they're going to be exposed to a lot of different things, especially at first while we
// are defining what their learning plans are going to be", and "the student is not going to be on one unit, for
// example, fractions, for the entirety of the time"): for a student's first EXPLORE answers the engine samples widely,
// trying skills near their level it knows least about, never the same unit twice in a row. After that it works the
// learning plan (the skills it found they need), and still changes unit after 4 questions in a row in one unit.
// Inside a unit, misses step back to the skill before it (the scope and sequence's own order, Bridges, Bridges
// Intervention and IM as one program), so a student struggling with fractions gets the easier fraction skills first.
const EXPLORE = 80, SAME_UNIT_MAX = 4;
const headerOf = (topic?: string) => (topic ? info(topic)?.header : undefined);
function recentHeaders(s: AdaptState): (string | undefined)[] {
  if (!bank) return [];
  const byId = new Map(bank.items.map((i) => [i.id, i.topic]));
  return s.recent.slice(-SAME_UNIT_MAX).map((id) => headerOf(byId.get(id)));
}
export const exploring = (s: AdaptState) => s.answered < EXPLORE;

/** The skills to practice, best first. */
function skillOrder(s: AdaptState): string[] {
  const open = skillMap.filter((k) => !s.skills?.[k.id]?.m && ready(s, k));
  const heads = recentHeaders(s);
  const last = heads[heads.length - 1];
  const stuck = heads.length >= SAME_UNIT_MAX && heads.every((h) => h && h === last);
  const explore = exploring(s);
  const cost = (k: SkillInfo) => {
    const known = s.skills?.[k.id]?.n ?? 0;
    let c = Math.abs(k.diff - s.theta) + (s.skills?.[k.id]?.nr ? -0.5 : 0);
    if (explore) c = c * 0.6 + Math.min(known, 6) * 0.15 + (k.header === last ? 0.8 : 0);
    if (stuck && k.header === last) c += 1.5;
    if (!explore && weakBelow(s, k)) c += 0.6;
    return c;
  };
  open.sort((a, b) => cost(a) - cost(b));
  const ids = open.map((k) => k.id);
  if (!explore && !stuck && s.focus && ids.includes(s.focus)) return [s.focus, ...ids.filter((x) => x !== s.focus)];
  return ids;
}

export function startLevel(studentId: string): number {
  const look = useStore.getState().styleLooks.find((r) => r.ownerId === `mp:${studentId}`)?.look as { sessions?: PlacementSession[] } | undefined;
  const last = [...(look?.sessions ?? [])].reverse().find((s) => s.finishedAt && s.answers.length);
  if (!last) return 4.5;
  const settled = last.answers.slice(-10).map((a) => a.thetaBefore);
  return settled.length ? settled.reduce((x, y) => x + y, 0) / settled.length : 4.5;
}

export function stateFor(studentId: string): AdaptState {
  const row = useStore.getState().styleLooks.find((r) => r.ownerId === adaptOwner(studentId))?.look as Partial<AdaptState> | undefined;
  const base = row && typeof row.theta === 'number'
    ? { step: 0.4, lastDir: 0, run: 0, recent: [], stats: {}, answered: 0, right: 0, topics: {}, since: 0, ...row } as AdaptState
    : { theta: startLevel(studentId), step: 0.4, lastDir: 0 as const, run: 0, recent: [], stats: {}, answered: 0, right: 0, topics: {}, since: 0 };
  // Build Queue 852: skill estimates start from the latest assessment, so practice begins where the test left off
  if (assessBank) { base.seeds = seedsFrom(studentId); base.skills = withNewAssessments(studentId, base.skills); } // fresh each time, so a new assessment counts at once
  return base;
}

/** The next question for this student: review, a step back, or the skill they are on, at about 80% right. */
export function nextAdaptiveItem(s: AdaptState, rand: () => number = Math.random, only?: Set<string>): PlacementItem | null {
  if (!bank) return null;
  // Build Queue 871: an assignment can keep the engine inside the concepts the teacher picked
  const inScope = (topic: string) => !only || !only.size || only.has(topic);
  // Build Queue 989 (her words: "show correct answer always, but then dont show that exact question for a while. show
  // similar"): a missed question waits HOLD_AFTER_MISS answers; the next one is a similar, easier one (Build Queue 882)
  const recent = new Set([...s.recent.slice(-25), ...Object.entries(s.held ?? {}).filter(([, at]) => at > s.answered).map(([id]) => id)]);
  const wordOk = s.since >= WORD_EVERY - 1;
  const skip = new Set(s.ctrl?.skip ?? []);
  const focusOnly = s.ctrl?.focus?.length ? new Set(s.ctrl.focus) : null;
  const allowed = (topic: string) => inScope(topic) && !skip.has(topic) && (!focusOnly || focusOnly.has(topic));
  const pickIn = (topic: string, allowRetired = false): PlacementItem | null => {
    const target = skillOf(s, topic).r - AIM;
    let best: PlacementItem | null = null, bestScore = Infinity;
    // Build Queue 875 (her words: "using assessment questions if there aren't enough practice questions"): her
    // assessment's own questions for this skill come only when its practice questions have all been used up
    for (const list of [bank!.items, assessOnly]) {
    if (best) break;
    for (const it of list) {
      if (it.topic !== topic || !allowed(topic) || recent.has(it.id) || (it.isWord && !wordOk)) continue;
      // Build Queue 872: a question they keep getting right is set aside; missed and new ones come first
      if (!allowRetired && isRetired(s.stats[it.id])) continue;
      // Build Queue 882: after a miss in this skill, the next one is easier than the one missed
      const harder = s.lastMiss?.topic === topic && it.diff >= s.lastMiss.diff ? 1 : 0;
      const score = Math.abs(it.diff - target) + freshness(s.stats[it.id]) + harder + rand() * 0.15;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    }
    return best;
  };
  if (skillMap.length) {
    // 1 in 5: review. A mastered skill (the one practiced longest ago), or else a question set aside after 2 right in a
    // row, the one set aside longest ago (Build Queue 878: set aside questions come back only as review, at this pace)
    if (s.answered % REVIEW_EVERY === REVIEW_EVERY - 1) {
      const done = Object.entries(s.skills ?? {}).filter(([t, k]) => k.m && allowed(t)).sort((a, b) => a[1].seen - b[1].seen);
      for (const [t] of done) { const it = pickIn(t) ?? pickIn(t, true); if (it) return it; }
      const byId = new Map(bank.items.map((i) => [i.id, i]));
      for (const id of Object.keys(s.stats)) {
        const it = byId.get(id);
        if (it && isRetired(s.stats[id]) && allowed(it.topic) && !recent.has(id) && (!it.isWord || wordOk)) return it;
      }
    }
    if (s.back && s.back.left > 0 && allowed(s.back.topic)) { const it = pickIn(s.back.topic); if (it) return it; }
    for (const t of skillOrder(s)) { const it = pickIn(t); if (it) return it; }
  }
  // Nothing fits (the map is still loading, or every skill's questions were just seen): the nearest question overall,
  // still skipping the ones they keep getting right; only when every question is set aside do those come back.
  const lastTopics = s.recent.slice(-2).map((id) => bank!.items.find((i) => i.id === id)?.topic);
  for (const allowRetired of [false, true]) {
    let best: PlacementItem | null = null, bestScore = Infinity;
    for (const it of bank.items) {
      if (recent.has(it.id) || !allowed(it.topic)) continue;
      if (it.isWord && !wordOk) continue;
      if (!allowRetired && isRetired(s.stats[it.id])) continue;
      const score = Math.abs(it.diff - s.theta) + (lastTopics.includes(it.topic) ? 0.35 : 0) + freshness(s.stats[it.id]) + rand() * 0.25;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    if (best) return best;
  }
  return null;
}

// ---------- Build Queue 872 (her words: "frequently correct questions stop presenting to students. if they are completing
// them correctly over and over, that could instead be an opportunity for them to try questions theyve gotten wrong in the
// past or questions they have yet to see") ----------
/** Build Queue 878 (her words: "it should be twice right in a row. So if they answer it right one time in a row and
 * then get it wrong, the count starts again"): set aside after 2 right in a row. */
export function isRetired(st: Stat | undefined): boolean {
  return rightInARow(st) >= 2;
}
/** Right answers in a row (older saves without the count: none after a miss, every right one if never missed, else 1). */
export function rightInARow(st: Stat | undefined): number {
  if (!st) return 0;
  if (st.length >= 4) return st[3] as number;
  const [r, w, lastWrong] = st;
  if (lastWrong) return 0;
  return w === 0 ? r : Math.min(1, r);
}
/** Lower is picked sooner: a question missed before (and not yet made up) first, then one never seen, then the rest. */
export function freshness(st: Stat | undefined): number {
  if (!st) return -0.25;
  const [r, w, lastWrong] = st;
  if (lastWrong || w > r) return -0.45;
  return r > 0 ? 0.3 : 0;
}

/** Build Queue 852: one answer's effect on its skill (Elo update, the last 10, mastery and review). */
export function updateSkill(k: Skill, item: PlacementItem, correct: boolean, answered: number, day = today()): Skill {
  const expect = 1 / (1 + Math.exp(-ELO * (k.r - item.diff)));
  const K = Math.max(0.12, 0.5 / (1 + k.n * 0.15));
  const h = [...k.h, [correct ? 1 : 0, day] as [0 | 1, string]].slice(-MASTER_N);
  const miss = correct ? 0 : k.miss + 1;
  const next: Skill = { ...k, r: Math.min(MAX + 0.5, Math.max(MIN - 0.5, k.r + K * ((correct ? 1 : 0) - expect))), n: k.n + 1, h, miss, seen: answered, t: new Date().toISOString() };
  const rightN = h.reduce((a, [x]) => a + x, 0), days = new Set(h.map(([, d]) => d)).size;
  if (!next.m && h.length >= MASTER_N && rightN >= MASTER_RIGHT && days >= MASTER_DAYS) { next.m = day; delete next.nr; delete next.by; }
  if (next.m && miss >= 2) { delete next.m; next.nr = true; delete next.by; }
  return next;
}

export const HOLD_AFTER_MISS = 40;
export function answerAdaptive(s: AdaptState, item: PlacementItem, correct: boolean, extra?: { given?: string; ms?: number; where?: 'game' | 'assignment' }): AdaptState {
  const dir: 1 | -1 = correct ? 1 : -1;
  let step = s.step, run = s.lastDir === dir ? s.run + 1 : 1;
  if (s.lastDir !== 0 && dir !== s.lastDir) step = Math.max(MIN_STEP, step * 0.6);
  else if (run >= 3) step = Math.min(MAX_STEP, step * 1.3);
  const [r, w] = s.stats[item.id] ?? [0, 0];
  const [tr, tw] = s.topics[item.topic] ?? [0, 0];
  const stats = { ...s.stats };
  delete stats[item.id]; // newest last, so the oldest are the ones dropped when the list is full
  stats[item.id] = correct ? [r + 1, w, 0, rightInARow(s.stats[item.id]) + 1] : [r, w + 1, 1, 0];
  const keys = Object.keys(stats); if (keys.length > 3000) keys.slice(0, keys.length - 3000).forEach((k) => delete stats[k]);
  // Build Queue 852: the skill's own estimate, and where to go next
  const k = updateSkill(skillOf(s, item.topic), item, correct, s.answered + 1);
  const skillsNext = { ...(s.skills ?? {}), [item.topic]: k };
  let back = s.back && s.back.topic === item.topic ? { ...s.back, left: s.back.left - 1 } : s.back;
  if (back && back.left <= 0) back = undefined;
  const before = info(item.topic)?.before;
  // Build Queue 882 (her words: "if they answered a fraction question wrong within the concept of fractions, they should
  // be given an easier question the next time"): one miss steps back to the skill before it in that strand for the next
  // question; two misses in a row stay there for a few
  if (!correct && before && !(back && back.topic === before)) back = { topic: before, left: k.miss >= 2 ? BACK_FOR : 1 };
  const wasReview = !!s.skills?.[item.topic]?.m;
  const focus = wasReview || back?.topic === item.topic ? s.focus : (k.m ? undefined : item.topic);
  return {
    // Build Queue 852: questions are now picked for a skill (about 80% right), not right at the level, so the level
    // moves by how surprising the answer was for that question (Elo), with the same growing and shrinking step.
    ...s, skills: skillsNext, back, focus, theta: Math.min(MAX, Math.max(MIN, s.theta + 2.5 * step * ((correct ? 1 : 0) - 1 / (1 + Math.exp(-ELO * (s.theta - item.diff)))))), step, lastDir: dir, run,
    recent: [...s.recent, item.id].slice(-25), stats,
    topics: { ...s.topics, [item.topic]: correct ? [tr + 1, tw] : [tr, tw + 1] },
    answered: s.answered + 1, right: s.right + (correct ? 1 : 0),
    since: item.isWord ? 0 : s.since + 1, at: new Date().toISOString(),
    lastMiss: !correct ? { topic: item.topic, diff: item.diff } : s.lastMiss?.topic === item.topic ? undefined : s.lastMiss,
    held: holdAfter(s, item.id, correct),
    log: extra ? [...(s.log ?? []), { id: item.id, correct, at: new Date().toISOString(), level: Math.round(s.theta * 100) / 100, ...extra }].slice(-600) : s.log,
  };
}

function holdAfter(s: AdaptState, id: string, correct: boolean): Record<string, number> | undefined {
  const next = Object.fromEntries(Object.entries(s.held ?? {}).filter(([k, at]) => at > s.answered + 1 && k !== id));
  if (!correct) next[id] = s.answered + 1 + HOLD_AFTER_MISS;
  return Object.keys(next).length ? next : undefined;
}

// ---------- the game side: hand out questions, hear the answers ----------
const issued = new Map<string, PlacementItem>(); // question key -> item, for the answers that come back
const issuedAt = new Map<string, number>(); // question key -> when it was handed out (883: time on each question)
const keyOf = (prompt: string) => `p:${prompt.trim().toLowerCase()}`;

/** A game question from the adaptive engine, or null when it is not ready (no student, or the bank still loading). */
export function drawAdaptiveQuestion(avoidId?: string): MCQuestion | null {
  const st = useStore.getState(); const id = st.currentStudentId;
  if (!id || st.role !== 'student') return null;
  if (!bank) { void loadAdaptiveBank(); return null; }
  const s = stateFor(id);
  let it = nextAdaptiveItem(s);
  if (it && `adapt:${it.id}` === avoidId) it = nextAdaptiveItem({ ...s, recent: [...s.recent, it.id] });
  if (!it || !it.choices?.length) return null;
  issued.set(keyOf(it.prompt), it); issuedAt.set(keyOf(it.prompt), Date.now());
  if (issued.size > 200) issued.delete(issued.keys().next().value as string);
  return { id: `adapt:${it.id}`, kind: 'mc', prompt: it.prompt, choices: [...it.choices], correctIndex: Math.max(0, it.choices.indexOf(it.answer)), ...(it.image ? { imageUrl: it.image, imageAlt: it.imageAlt ?? '' } : {}) };
}

/** Called with every first answer a student gives in a game (questionMastery.recordAnswer). */
export function hearAdaptiveAnswer(key: string, correct: boolean, given?: string) {
  if (hearRunAnswer(key, correct, given)) return;
  const it = issued.get(key); if (!it) return;
  const ms = Date.now() - (issuedAt.get(key) ?? Date.now());
  issued.delete(key); issuedAt.delete(key);
  const st = useStore.getState(); const id = st.currentStudentId;
  if (!id || st.role !== 'student') return;
  st.mergeStyleRow(adaptOwner(id), { ...answerAdaptive(stateFor(id), it, correct, { given, ms: Math.min(ms, 30 * 60000), where: 'game' }) });
  if (correct) engineRight(id);
}
export { keyOf as adaptiveKeyOf };
/** Build Queues 994 and 995: a right engine answer counts toward the Daily Goal (30) and the Daily Streak (10). */
function engineRight(studentId: string) { recordEngineRight(studentId); recordStreakCorrect(studentId); }

/** Build Queue 883 (her words: "settings like setting skills, skipping skills, and selecting starting level ... same
 *  settings as the assessments"): the teacher's controls for one student's everyday adaptive practice. Set skills keeps
 *  practice inside them; skipped skills never come; a new start setting moves the student's level now. */
export function setAdaptControls(studentId: string, ctrl: AdaptControls, applyStart = false) {
  const st = useStore.getState(); const s = stateFor(studentId);
  const clean: AdaptControls = { focus: ctrl.focus?.length ? ctrl.focus : undefined, skip: ctrl.skip?.length ? ctrl.skip : undefined, start: ctrl.start };
  const next: AdaptState = { ...s, ctrl: clean };
  if (applyStart && ctrl.start) { next.theta = levelFromSetting(studentId, ctrl.start); next.step = 0.4; next.lastDir = 0; next.run = 0; next.back = undefined; }
  if (next.focus && clean.skip?.includes(next.focus)) next.focus = undefined;
  st.mergeStyleRow(adaptOwner(studentId), { ...next });
}
export const MASTERY_RULE = `A skill is mastered at ${MASTER_RIGHT} of its last ${MASTER_N} right on ${MASTER_DAYS} or more different days. A question answered right 2 times in a row is set aside and only comes back as review.`;

/** Build Queue 852: the teacher moves a skill by hand (Math > Assessments skill grid). */
export function setSkillByHand(studentId: string, topic: string, to: 'mastered' | 'learning' | 'new') {
  const st = useStore.getState(); const s = stateFor(studentId);
  const k = skillOf(s, topic); const skillsNext = { ...(s.skills ?? {}) };
  if (to === 'new') delete skillsNext[topic];
  else if (to === 'mastered') skillsNext[topic] = { ...k, m: today(), by: 'teacher', miss: 0, r: Math.max(k.r, (info(topic)?.diff ?? k.r) + AIM), nr: undefined };
  else skillsNext[topic] = { ...k, m: undefined, nr: undefined, by: 'teacher', h: [], miss: 0, r: Math.min(k.r, (info(topic)?.diff ?? k.r)) };
  st.mergeStyleRow(adaptOwner(studentId), { ...s, skills: skillsNext, focus: to === 'learning' ? topic : s.focus === topic ? undefined : s.focus, back: undefined });
}

// ---------- Build Queue 871: adaptive Math Curriculum assignments ----------
// Her words: "i can have the math curriculum be as assignments and it should be the adaptive enging of the math
// curriulum we are using, start at the base point/score/standing/grade equivelnce where there assessments scorese
// where. i want to be able to do things like set an assignment for 20 questions on the adaptive engine starting point".
// An assignment runs its own copy of the engine: it starts at the student's latest assessment level (or, if the
// teacher picks it, where everyday practice has them now), moves with every first answer like everyday practice,
// can stay inside concepts the teacher picked, and ends after the number of questions she set. Every answer also
// reaches the student's everyday engine, so practice in games carries on from it.

export interface AdaptiveRun {
  s: AdaptState;
  startLevel: number;
  startedAt: string;
  answered: number; right: number;
  current?: string;                         // the question on screen (an item id), so a closed iPad gets it back
  log: { id: string; topic: string; diff: number; correct: boolean; at: string; given?: string; ms?: number }[];
  finishedAt?: string;
  title?: string; count?: number;            // the assignment's name and question count, for the teacher's table
}
export const adaptiveRunOwner = (studentId: string, taskId: string) => `adaptrun:${studentId}:${taskId}`;
export const itemById = (id: string) => bank?.items.find((i) => i.id === id) ?? assessOnly.find((i) => i.id === id) ?? null;

/** Where an assignment starts this student: their latest assessment level, or the everyday engine's level now. */
export function assignmentStartLevel(studentId: string, from: 'assessment' | 'current' = 'assessment'): { level: number; source: 'assessment' | 'practice' | 'none' } {
  if (from === 'current') {
    const row = useStore.getState().styleLooks.find((r) => r.ownerId === adaptOwner(studentId))?.look as Partial<AdaptState> | undefined;
    if (row && typeof row.theta === 'number') return { level: row.theta, source: 'practice' };
  }
  const look = useStore.getState().styleLooks.find((r) => r.ownerId === `mp:${studentId}`)?.look as { sessions?: PlacementSession[] } | undefined;
  const has = (look?.sessions ?? []).some((x) => x.finishedAt && x.answers.length);
  return { level: startLevel(studentId), source: has ? 'assessment' : 'none' };
}

/** Build Queue 880: a combined level from the latest assessment and the everyday adaptive practice since. With 20 or more
 *  practice answers it is halfway between the two; with fewer, the assessment level; with no assessment, the practice level. */
export function combinedLevel(studentId: string, assessmentLevel: number | undefined): number | undefined {
  const row = useStore.getState().styleLooks.find((r) => r.ownerId === adaptOwner(studentId))?.look as Partial<AdaptState> | undefined;
  const p = row && typeof row.theta === 'number' && (row.answered ?? 0) >= 20 ? row.theta : undefined;
  if (assessmentLevel === undefined) return p;
  return p === undefined ? assessmentLevel : (assessmentLevel + p) / 2;
}

/** Build Queue 880 and 883: where to start from a start setting. */
export function levelFromSetting(studentId: string, st: StartSetting | undefined): number {
  const a = assignmentStartLevel(studentId, 'assessment');
  const aLevel = a.source === 'assessment' ? a.level : undefined;
  if (st?.mode === 'set' && typeof st.level === 'number') return Math.min(MAX, Math.max(MIN, st.level));
  if (st?.mode === 'assessment') return aLevel ?? 4.5;
  return combinedLevel(studentId, aLevel) ?? 4.5;
}

export function newAdaptiveRun(studentId: string, from: 'assessment' | 'current' = 'assessment', start?: StartSetting): AdaptiveRun {
  const everyday = stateFor(studentId);
  // Build Queue 883: an assignment can use the same three start choices as the assessments
  const level = start && from !== 'current' ? levelFromSetting(studentId, start) : assignmentStartLevel(studentId, from).level;
  const s: AdaptState = from === 'current'
    ? { ...everyday }
    // from the assessment: the level and the skill estimates the assessments give, with the everyday question history
    // so recently seen questions are not repeated
    : { theta: level, step: 0.4, lastDir: 0, run: 0, recent: everyday.recent, stats: everyday.stats, answered: 0, right: 0, topics: {}, since: 0, seeds: everyday.seeds, ctrl: everyday.ctrl };
  return { s, startLevel: level, startedAt: new Date().toISOString(), answered: 0, right: 0, log: [] };
}

/** The next question for an assignment run, inside its concepts when it has some. */
export function nextRunItem(run: AdaptiveRun, topics?: string[]): PlacementItem | null {
  const only = topics?.length ? new Set(topics) : undefined;
  // a small concept can run out of questions not seen lately: then questions come round again
  return nextAdaptiveItem(run.s, Math.random, only) ?? nextAdaptiveItem({ ...run.s, recent: run.s.recent.slice(-1), since: 99 }, Math.random, only);
}

/** One first answer in an assignment run; the student's everyday engine hears it too. */
export function answerRun(studentId: string, run: AdaptiveRun, item: PlacementItem, correct: boolean, extra?: { given?: string; ms?: number }): AdaptiveRun {
  const st = useStore.getState();
  st.mergeStyleRow(adaptOwner(studentId), { ...answerAdaptive(stateFor(studentId), item, correct, { ...extra, where: 'assignment' }) });
  return {
    ...run, s: answerAdaptive(run.s, item, correct), answered: run.answered + 1, right: run.right + (correct ? 1 : 0), current: undefined,
    log: [...run.log, { id: item.id, topic: item.topic, diff: item.diff, correct, at: new Date().toISOString(), given: extra?.given, ms: extra?.ms }],
  };
}

// ---------- Build Queue 926: an adaptive assignment played inside any game ----------
// Her words: "for assignments, students should be allowed to go into arcade and play games for all assignments when
// adaptive questions or any game are given. they can choose any game and answer the questions for them. adaptive
// questions should be prompted in game as the focuses are". While an adaptive assignment is open, every game (and
// Quiz Mode) asks its questions the way a starred set's questions come up: from the assignment's own run, at its
// level and inside its concepts. Every first answer, right or wrong, moves the run on; after the set number of
// questions the assignment is checked off. The run is the same saved one the plain question screen used, so a student
// can switch games, or close the iPad, and carry on.
const runIssued = new Map<string, { studentId: string; subject: Subject; task: Task; item: PlacementItem; at: number }>();
let finishedInGame: string | null = null;
/** The name of an adaptive assignment a game answer just finished (read once). */
export function takeFinishedRun(): string | null { const f = finishedInGame; finishedInGame = null; return f; }

const savedRun = (studentId: string, taskId: string) => useStore.getState().styleLooks.find((r) => r.ownerId === adaptiveRunOwner(studentId, taskId))?.look as AdaptiveRun | undefined;
const subjectOf = (studentId: string, taskId: string): Subject | null => {
  const rot = useStore.getState().rotations[studentId];
  return rot?.math?.some((t) => t.id === taskId) ? 'math' : rot?.literacy?.some((t) => t.id === taskId) ? 'literacy' : null;
};

/** How many questions of an adaptive assignment this student has answered right (V2: right answers are what count). */
export function adaptiveRunAnswered(studentId: string, taskId: string): number { return savedRun(studentId, taskId)?.right ?? 0; }

/** A game question from an open adaptive assignment, or null (bank loading, run finished, no student). */
export function drawRunQuestion(task: Task, avoidId?: string): MCQuestion | null {
  const st = useStore.getState(); const id = st.currentStudentId; const cfg = task.adaptive;
  if (!id || st.role !== 'student' || !cfg) return null;
  if (!bank) { void loadAdaptiveBank(); return null; }
  const subject = subjectOf(id, task.id); if (!subject) return null;
  const total = Math.max(1, cfg.count);
  const saved = savedRun(id, task.id);
  const run: AdaptiveRun = saved && saved.log ? saved : { ...newAdaptiveRun(id, cfg.from, cfg.start), title: task.title, count: total };
  if (run.finishedAt || run.right >= total) return null;
  const usable = (it: PlacementItem | null) => !!it && !!it.choices?.length && `arun:${it.id}` !== avoidId;
  let it = run.current ? itemById(run.current) : null;
  for (let tries = 0; !usable(it) && tries < 6; tries++) it = nextRunItem({ ...run, s: { ...run.s, recent: it ? [...run.s.recent, it.id] : run.s.recent } }, cfg.topics);
  if (!it || !it.choices?.length) return null;
  if (run.current !== it.id || !saved) st.mergeStyleRow(adaptiveRunOwner(id, task.id), { ...run, current: it.id } as unknown as Record<string, unknown>);
  runIssued.set(keyOf(it.prompt), { studentId: id, subject, task, item: it, at: Date.now() });
  if (runIssued.size > 50) runIssued.delete(runIssued.keys().next().value as string);
  return { id: `arun:${it.id}`, kind: 'mc', prompt: it.prompt, choices: [...it.choices], correctIndex: Math.max(0, it.choices.indexOf(it.answer)), ...(it.image ? { imageUrl: it.image, imageAlt: it.imageAlt ?? '' } : {}) };
}

function hearRunAnswer(key: string, correct: boolean, given?: string): boolean {
  const got = runIssued.get(key); if (!got) return false;
  runIssued.delete(key);
  const st = useStore.getState();
  if (st.currentStudentId !== got.studentId) return true;
  const total = Math.max(1, got.task.adaptive?.count ?? 1);
  const run = savedRun(got.studentId, got.task.id);
  if (!run?.log || run.finishedAt || run.right >= total) return true;
  const ms = Math.min(Date.now() - got.at, 30 * 60000);
  if (correct) engineRight(got.studentId);
  const r = answerRun(got.studentId, run, got.item, correct, { given: given ?? (correct ? got.item.answer : undefined), ms });
  // V2 (Build Queue 986, plan section 7 rule 6): an adaptive assignment counts right answers, not just answers, so
  // tapping at random no longer finishes it.
  const done = r.right >= total;
  const next = done ? { ...r, finishedAt: new Date().toISOString() } : r;
  st.mergeStyleRow(adaptiveRunOwner(got.studentId, got.task.id), next as unknown as Record<string, unknown>);
  if (done) {
    st.finishAdaptiveTask(got.studentId, got.subject, got.task, next.right, next.answered, next.startedAt);
    if (!(st.progress[got.studentId]?.[got.subject]?.completedTaskIds ?? []).includes(got.task.id)) st.completeTask(got.studentId, got.subject, got.task.id);
    finishedInGame = got.task.studentTitle || got.task.title;
  }
  return true;
}
