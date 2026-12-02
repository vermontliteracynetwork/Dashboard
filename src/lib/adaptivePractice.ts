import { useStore } from '../store/store';
import type { MCQuestion } from '../types';
import type { PlacementBank, PlacementItem, PlacementSession } from './mathPlacement';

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

export interface AdaptState {
  theta: number; step: number; lastDir: 0 | 1 | -1; run: number;
  recent: string[];                          // item ids, newest last (last 25)
  stats: Record<string, [number, number]>;   // item id -> [right, wrong]
  answered: number; right: number;
  topics: Record<string, [number, number]>;  // topic -> [right, wrong]
  since: number;                             // others since the last word problem
  at?: string;
}

const MIN = 3, MAX = 5.95, MIN_STEP = 0.15, MAX_STEP = 0.5;
export const adaptOwner = (id: string) => `adapt:${id}`;

let bank: PlacementBank | null = null;
let loading: Promise<void> | null = null;
export function loadAdaptiveBank(): Promise<void> {
  loading ??= Promise.all([import('./mathCurriculum/placementBank.json'), import('./mathCurriculum/practiceBank.json')]).then(([a, b]) => {
    const A = a.default as unknown as PlacementBank, B = b.default as unknown as PlacementBank;
    const seen = new Set<string>();
    const items = [...A.items, ...B.items].filter((i) => { const k = `${i.prompt}|${i.answer}|${i.image ?? ''}`; if (seen.has(k) || !i.choices?.length) return false; seen.add(k); return true; });
    bank = { ...A, items };
  }).catch(() => { loading = null; });
  return loading;
}
export const adaptiveReady = () => !!bank;

function startLevel(studentId: string): number {
  const look = useStore.getState().styleLooks.find((r) => r.ownerId === `mp:${studentId}`)?.look as { sessions?: PlacementSession[] } | undefined;
  const last = [...(look?.sessions ?? [])].reverse().find((s) => s.finishedAt && s.answers.length);
  if (!last) return 4.5;
  const settled = last.answers.slice(-10).map((a) => a.thetaBefore);
  return settled.length ? settled.reduce((x, y) => x + y, 0) / settled.length : 4.5;
}

export function stateFor(studentId: string): AdaptState {
  const row = useStore.getState().styleLooks.find((r) => r.ownerId === adaptOwner(studentId))?.look as Partial<AdaptState> | undefined;
  if (row && typeof row.theta === 'number') return { step: 0.4, lastDir: 0, run: 0, recent: [], stats: {}, answered: 0, right: 0, topics: {}, since: 0, ...row } as AdaptState;
  return { theta: startLevel(studentId), step: 0.4, lastDir: 0, run: 0, recent: [], stats: {}, answered: 0, right: 0, topics: {}, since: 0 };
}

/** The next question for this student, at their level. */
export function nextAdaptiveItem(s: AdaptState, rand: () => number = Math.random): PlacementItem | null {
  if (!bank) return null;
  const recent = new Set(s.recent.slice(-25));
  const lastTopics = s.recent.slice(-2).map((id) => bank!.items.find((i) => i.id === id)?.topic);
  const wordOk = s.since >= 8;
  let best: PlacementItem | null = null, bestScore = Infinity;
  for (const it of bank.items) {
    if (recent.has(it.id)) continue;
    if (it.isWord && !wordOk) continue;
    const [r] = s.stats[it.id] ?? [0, 0];
    const score = Math.abs(it.diff - s.theta) + (lastTopics.includes(it.topic) ? 0.35 : 0) + (r >= 2 ? 0.6 : 0) + rand() * 0.25;
    if (score < bestScore) { bestScore = score; best = it; }
  }
  return best;
}

export function answerAdaptive(s: AdaptState, item: PlacementItem, correct: boolean): AdaptState {
  const dir: 1 | -1 = correct ? 1 : -1;
  let step = s.step, run = s.lastDir === dir ? s.run + 1 : 1;
  if (s.lastDir !== 0 && dir !== s.lastDir) step = Math.max(MIN_STEP, step * 0.6);
  else if (run >= 3) step = Math.min(MAX_STEP, step * 1.3);
  const [r, w] = s.stats[item.id] ?? [0, 0];
  const [tr, tw] = s.topics[item.topic] ?? [0, 0];
  const stats = { ...s.stats, [item.id]: (correct ? [r + 1, w] : [r, w + 1]) as [number, number] };
  const keys = Object.keys(stats); if (keys.length > 600) keys.slice(0, keys.length - 600).forEach((k) => delete stats[k]);
  return {
    ...s, theta: Math.min(MAX, Math.max(MIN, s.theta + dir * step)), step, lastDir: dir, run,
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
