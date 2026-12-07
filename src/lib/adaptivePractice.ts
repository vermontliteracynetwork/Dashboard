import { useStore } from '../store/store';
import type { MCQuestion } from '../types';
import { conceptBefore, conceptEvidence, withReserve, type PlacementBank, type PlacementItem, type PlacementSession } from './mathPlacement';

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
  stats: Record<string, [number, number] | [number, number, 0 | 1]>;   // item id -> [right, wrong, last answer wrong (872)]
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
}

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
}
export type SkillStatus = 'new' | 'learning' | 'mastered' | 'review';
export const skillStatus = (k?: Skill): SkillStatus => !k || (!k.n && !k.m) ? 'new' : k.m ? 'mastered' : k.nr ? 'review' : 'learning';

const MIN = 3, MAX = 5.95, MIN_STEP = 0.15, MAX_STEP = 0.5;
// Build Queue 852 (the 847 report, 6.1 and 6.2): aim for about 80% right (on the Elo curve below, a question about 0.35
// under the skill's level), review a mastered skill 1 question in 5, step back after 2 misses in a row, and call a
// skill mastered at about 85% right over its last 10 answers on at least 2 different days.
const ELO = 4, AIM = 0.35, REVIEW_EVERY = 5, BACK_FOR = 3, MASTER_N = 10, MASTER_RIGHT = 9, MASTER_DAYS = 2;
const today = () => new Date().toLocaleDateString('en-CA');
export const adaptOwner = (id: string) => `adapt:${id}`;

let bank: PlacementBank | null = null;
let assessBank: PlacementBank | null = null; // the assessments' questions (both banks), to read their answers
let loading: Promise<void> | null = null;
export function loadAdaptiveBank(): Promise<void> {
  loading ??= Promise.all([import('./mathCurriculum/placementBank.json'), import('./mathCurriculum/practiceBank.json')]).then(([a, b]) => {
    const A = a.default as unknown as PlacementBank, B = b.default as unknown as PlacementBank;
    // Build Queue 859/852: games practice from the practice bank only, so the assessment's own questions stay fresh
    // for the assessment (and never one with the same words as an assessment question)
    const seen = new Set<string>(A.items.map((i) => `${i.prompt}|${i.answer}|${i.image ?? ''}`));
    const items = B.items.filter((i) => { const k = `${i.prompt}|${i.answer}|${i.image ?? ''}`; if (seen.has(k) || !i.choices?.length) return false; seen.add(k); return true; });
    bank = { ...A, items };
    assessBank = withReserve(A, B);
    buildSkillMap(A);
  }).catch(() => { loading = null; });
  return loading;
}
export const adaptiveReady = () => !!bank;
export const adaptiveItems = () => bank?.items ?? [];

// ---------- Build Queue 852: the skill map ----------
// The skills are the bank's topics, which follow her Bridges and IM concept directory. Inside one directory heading the
// skills come in the books' order (easiest first), and each one's earlier skill is the one before it. The first skill
// under a heading is linked across headings by hand (`conceptBefore` in mathPlacement.ts, shared with the assessments).
export interface SkillInfo { id: string; title: string; header: string; diff: number; before?: string }
let skillMap: SkillInfo[] = [];
function buildSkillMap(b: PlacementBank) {
  const before = conceptBefore(b); // the same map the assessments use (Build Queue 860)
  skillMap = [...b.topics].sort((x, y) => x.diff - y.diff).map((t) => ({ id: t.id, title: t.title, header: t.header, diff: t.diff, before: before[t.id] }));
}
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
const skillOf = (s: AdaptState, topic: string): Skill => s.skills?.[topic] ?? { r: s.seeds?.[topic] ?? Math.min(s.theta, (info(topic)?.diff ?? s.theta) + 0.2), n: 0, h: [], miss: 0, seen: 0 };
const ready = (s: AdaptState, k: SkillInfo) => {
  if (!k.before) return true;
  const b = s.skills?.[k.before];
  return !!b?.m || (!!b && b.r >= (info(k.before)?.diff ?? 0) + AIM) || k.diff <= s.theta;
};

/** The skills to practice, best first: the current one while it is still being learned, then the ready ones nearest the level. */
function skillOrder(s: AdaptState): string[] {
  const open = skillMap.filter((k) => !s.skills?.[k.id]?.m && ready(s, k));
  open.sort((a, b) => {
    const pa = (s.skills?.[a.id]?.nr ? -0.5 : 0) + Math.abs(a.diff - s.theta), pb = (s.skills?.[b.id]?.nr ? -0.5 : 0) + Math.abs(b.diff - s.theta);
    return pa - pb;
  });
  const ids = open.map((k) => k.id);
  if (s.focus && ids.includes(s.focus)) return [s.focus, ...ids.filter((x) => x !== s.focus)];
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
  if (assessBank) base.seeds = seedsFrom(studentId); // fresh each time, so a new assessment counts at once
  return base;
}

/** The next question for this student: review, a step back, or the skill they are on, at about 80% right. */
export function nextAdaptiveItem(s: AdaptState, rand: () => number = Math.random, only?: Set<string>): PlacementItem | null {
  if (!bank) return null;
  // Build Queue 871: an assignment can keep the engine inside the concepts the teacher picked
  const inScope = (topic: string) => !only || !only.size || only.has(topic);
  const recent = new Set(s.recent.slice(-25));
  const wordOk = s.since >= 8;
  const pickIn = (topic: string, allowRetired = false): PlacementItem | null => {
    const target = skillOf(s, topic).r - AIM;
    let best: PlacementItem | null = null, bestScore = Infinity;
    for (const it of bank!.items) {
      if (it.topic !== topic || !inScope(topic) || recent.has(it.id) || (it.isWord && !wordOk)) continue;
      // Build Queue 872: a question they keep getting right is set aside; missed and new ones come first
      if (!allowRetired && isRetired(s.stats[it.id])) continue;
      const score = Math.abs(it.diff - target) + freshness(s.stats[it.id]) + rand() * 0.15;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    return best;
  };
  if (skillMap.length) {
    // 1 in 5: a mastered skill, the one practiced longest ago
    if (s.answered % REVIEW_EVERY === REVIEW_EVERY - 1) {
      const done = Object.entries(s.skills ?? {}).filter(([, k]) => k.m).sort((a, b) => a[1].seen - b[1].seen);
      for (const [t] of done) { const it = pickIn(t) ?? pickIn(t, true); if (it) return it; }
    }
    if (s.back && s.back.left > 0) { const it = pickIn(s.back.topic); if (it) return it; }
    for (const t of skillOrder(s)) { const it = pickIn(t); if (it) return it; }
  }
  // Nothing fits (the map is still loading, or every skill's questions were just seen): the nearest question overall,
  // still skipping the ones they keep getting right; only when every question is set aside do those come back.
  const lastTopics = s.recent.slice(-2).map((id) => bank!.items.find((i) => i.id === id)?.topic);
  for (const allowRetired of [false, true]) {
    let best: PlacementItem | null = null, bestScore = Infinity;
    for (const it of bank.items) {
      if (recent.has(it.id) || !inScope(it.topic)) continue;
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
/** Set aside: right twice and never missed, or right 3 more times than missed, with the last answer right. */
export function isRetired(st: [number, number] | [number, number, 0 | 1] | undefined): boolean {
  if (!st) return false;
  const [r, w, lastWrong] = st;
  if (lastWrong) return false;
  return w === 0 ? r >= 2 : r >= w + 3;
}
/** Lower is picked sooner: a question missed before (and not yet made up) first, then one never seen, then the rest. */
export function freshness(st: [number, number] | [number, number, 0 | 1] | undefined): number {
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
  const next: Skill = { ...k, r: Math.min(MAX + 0.5, Math.max(MIN - 0.5, k.r + K * ((correct ? 1 : 0) - expect))), n: k.n + 1, h, miss, seen: answered };
  const rightN = h.reduce((a, [x]) => a + x, 0), days = new Set(h.map(([, d]) => d)).size;
  if (!next.m && h.length >= MASTER_N && rightN >= MASTER_RIGHT && days >= MASTER_DAYS) { next.m = day; delete next.nr; delete next.by; }
  if (next.m && miss >= 2) { delete next.m; next.nr = true; delete next.by; }
  return next;
}

export function answerAdaptive(s: AdaptState, item: PlacementItem, correct: boolean): AdaptState {
  const dir: 1 | -1 = correct ? 1 : -1;
  let step = s.step, run = s.lastDir === dir ? s.run + 1 : 1;
  if (s.lastDir !== 0 && dir !== s.lastDir) step = Math.max(MIN_STEP, step * 0.6);
  else if (run >= 3) step = Math.min(MAX_STEP, step * 1.3);
  const [r, w] = s.stats[item.id] ?? [0, 0];
  const [tr, tw] = s.topics[item.topic] ?? [0, 0];
  const stats = { ...s.stats };
  delete stats[item.id]; // newest last, so the oldest are the ones dropped when the list is full
  stats[item.id] = correct ? [r + 1, w, 0] : [r, w + 1, 1];
  const keys = Object.keys(stats); if (keys.length > 3000) keys.slice(0, keys.length - 3000).forEach((k) => delete stats[k]);
  // Build Queue 852: the skill's own estimate, and where to go next
  const k = updateSkill(skillOf(s, item.topic), item, correct, s.answered + 1);
  const skillsNext = { ...(s.skills ?? {}), [item.topic]: k };
  let back = s.back && s.back.topic === item.topic ? { ...s.back, left: s.back.left - 1 } : s.back;
  if (back && back.left <= 0) back = undefined;
  const before = info(item.topic)?.before;
  if (!correct && k.miss >= 2 && before && !(back && back.topic === before)) back = { topic: before, left: BACK_FOR };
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
  };
}

// ---------- the game side: hand out questions, hear the answers ----------
const issued = new Map<string, PlacementItem>(); // question key -> item, for the answers that come back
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
  issued.set(keyOf(it.prompt), it);
  if (issued.size > 200) issued.delete(issued.keys().next().value as string);
  return { id: `adapt:${it.id}`, kind: 'mc', prompt: it.prompt, choices: [...it.choices], correctIndex: Math.max(0, it.choices.indexOf(it.answer)), ...(it.image ? { imageUrl: it.image, imageAlt: it.imageAlt ?? '' } : {}) };
}

/** Called with every first answer a student gives in a game (questionMastery.recordAnswer). */
export function hearAdaptiveAnswer(key: string, correct: boolean) {
  const it = issued.get(key); if (!it) return;
  issued.delete(key);
  const st = useStore.getState(); const id = st.currentStudentId;
  if (!id || st.role !== 'student') return;
  st.mergeStyleRow(adaptOwner(id), { ...answerAdaptive(stateFor(id), it, correct) });
}
export { keyOf as adaptiveKeyOf };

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
  log: { id: string; topic: string; diff: number; correct: boolean; at: string }[];
  finishedAt?: string;
  title?: string; count?: number;            // the assignment's name and question count, for the teacher's table
}
export const adaptiveRunOwner = (studentId: string, taskId: string) => `adaptrun:${studentId}:${taskId}`;
export const itemById = (id: string) => bank?.items.find((i) => i.id === id) ?? null;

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

export function newAdaptiveRun(studentId: string, from: 'assessment' | 'current' = 'assessment'): AdaptiveRun {
  const everyday = stateFor(studentId);
  const { level } = assignmentStartLevel(studentId, from);
  const s: AdaptState = from === 'current'
    ? { ...everyday }
    // from the assessment: the level and the skill estimates the assessments give, with the everyday question history
    // so recently seen questions are not repeated
    : { theta: level, step: 0.4, lastDir: 0, run: 0, recent: everyday.recent, stats: everyday.stats, answered: 0, right: 0, topics: {}, since: 0, seeds: everyday.seeds };
  return { s, startLevel: level, startedAt: new Date().toISOString(), answered: 0, right: 0, log: [] };
}

/** The next question for an assignment run, inside its concepts when it has some. */
export function nextRunItem(run: AdaptiveRun, topics?: string[]): PlacementItem | null {
  const only = topics?.length ? new Set(topics) : undefined;
  // a small concept can run out of questions not seen lately: then questions come round again
  return nextAdaptiveItem(run.s, Math.random, only) ?? nextAdaptiveItem({ ...run.s, recent: run.s.recent.slice(-1), since: 99 }, Math.random, only);
}

/** One first answer in an assignment run; the student's everyday engine hears it too. */
export function answerRun(studentId: string, run: AdaptiveRun, item: PlacementItem, correct: boolean): AdaptiveRun {
  const st = useStore.getState();
  st.mergeStyleRow(adaptOwner(studentId), { ...answerAdaptive(stateFor(studentId), item, correct) });
  return {
    ...run, s: answerAdaptive(run.s, item, correct), answered: run.answered + 1, right: run.right + (correct ? 1 : 0), current: undefined,
    log: [...run.log, { id: item.id, topic: item.topic, diff: item.diff, correct, at: new Date().toISOString() }],
  };
}
