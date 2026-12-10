import { skillStatus, type AdaptState, type SkillInfo, type SkillStatus } from './adaptivePractice';

// Build Queue 884 (her words: "in accademics, give me a tab in math for just to see all about the kids current adaptive
// scores combining all pracrice and questions fo rhte current level. very detailed list with links on what to practice.
// put their specific personal learning pathway across the top on what is reccomende"): one student's recommended
// pathway, read from the same things the adaptive engine uses (its skill estimates, the step back after a miss, the
// assessments' evidence and the skill order), so what she sees is what practice will give next.

export type StepWhy = 'review' | 'now' | 'gap' | 'learning' | 'next';
export interface PathStep { id: string; why: StepWhy }
export const STEP_LABEL: Record<StepWhy, string> = {
  review: 'Review: was mastered, missed twice since',
  now: 'Working on now',
  gap: 'Gap from the assessments',
  learning: 'Still learning',
  next: 'Next new skill',
};
export const STEP_SHORT: Record<StepWhy, string> = { review: 'Review', now: 'Now', gap: 'Gap', learning: 'Learning', next: 'Next' };

/** Everything known about one skill for one student: practice, assessments and adaptive assignments together. */
export interface SkillScore {
  id: string;
  status: SkillStatus;
  /** the engine's level on this skill (grade scale), when it has practiced it */
  level?: number;
  /** practice answers on it, and right ones, in the last 20 (the mastery window) */
  window: [number, number];
  /** every logged practice answer (games and assignments): [right, missed, ms total, timed count] */
  practice: [number, number, number, number];
  /** every assessment answer on it: [right, missed] */
  assessed: [number, number];
  /** adaptive assignment answers on it: [right, missed] */
  assigned: [number, number];
  /** question ids most recently missed in practice, newest first */
  missedIds: string[];
  set: boolean; skipped: boolean;
}

export function readyFor(s: AdaptState | undefined, k: SkillInfo, byId: Map<string, SkillInfo>): boolean {
  if (!k.before) return true;
  const b = s?.skills?.[k.before];
  const r = b?.r ?? s?.seeds?.[k.before]; // Build Queue 916: an assessment that showed it secure counts too
  return !!b?.m || (r !== undefined && r >= (byId.get(k.before)?.diff ?? 0) + 0.35) || k.diff <= (s?.theta ?? 4.5);
}

/** The recommended order of skills for this student, at most `max` steps. */
export function pathway(map: SkillInfo[], s: AdaptState | undefined, assessed: Record<string, [number, number]>, level: number, max = 8): PathStep[] {
  const byId = new Map(map.map((k) => [k.id, k]));
  const skip = new Set(s?.ctrl?.skip ?? []);
  const only = s?.ctrl?.focus?.length ? new Set(s.ctrl.focus) : null;
  const ok = (id: string) => byId.has(id) && !skip.has(id) && (!only || only.has(id));
  const out: PathStep[] = [];
  const add = (id: string | undefined, why: StepWhy) => { if (id && ok(id) && !out.some((x) => x.id === id)) out.push({ id, why }); };
  const status = (id: string) => skillStatus(s?.skills?.[id]);
  const easy = (a: string, b: string) => (byId.get(a)!.diff - byId.get(b)!.diff);
  // Build Queue 916: inside a main concept, lower Common Core grades first (the Concept directory's progression)
  const byGrade = (a: string, b: string) => ((byId.get(a)!.grade ?? 9) - (byId.get(b)!.grade ?? 9)) || easy(a, b);
  // recent practice outweighs an older assessment miss: 80% or more right over 5 or more practice answers is not a gap
  const practicedWell = (id: string) => { const h = s?.skills?.[id]?.h ?? []; return h.length >= 5 && h.reduce((a, [x]) => a + x, 0) / h.length >= 0.8; };
  for (const id of map.map((k) => k.id).filter((id) => status(id) === 'review').sort(easy)) add(id, 'review');
  add(s?.back?.left ? s.back.topic : undefined, 'now');
  add(s?.focus, 'now');
  // a skill the assessments show missed more than right, at or below the level, not mastered in practice since
  const gaps = Object.entries(assessed).filter(([id, [r, w]]) => byId.has(id) && w > r && byId.get(id)!.diff <= level + 0.3 && status(id) !== 'mastered' && !practicedWell(id)).map(([id]) => id).sort(byGrade);
  for (const id of gaps) {
    // its earlier skill first when that one is not secure either
    const b = byId.get(id)!.before;
    if (b && status(b) !== 'mastered' && (assessed[b]?.[1] ?? 0) > (assessed[b]?.[0] ?? 0)) add(b, 'gap');
    add(id, 'gap');
  }
  // skills being learned, the ones furthest behind their own level first
  const learning = map.filter((k) => status(k.id) === 'learning').sort((a, b) => ((s!.skills![a.id].r - a.diff) - (s!.skills![b.id].r - b.diff)));
  for (const k of learning) add(k.id, 'learning');
  // then the new skills that are ready, nearest the level, easiest first
  const cand = map.filter((k) => status(k.id) === 'new' && readyFor(s, k, byId) && k.diff >= level - 0.6);
  // Build Queue 916: each concept's lowest grade new skill (its frontier) comes before higher grade ones in that concept
  const low = new Map<string, number>();
  for (const k of cand) if (k.concept) low.set(k.concept, Math.min(low.get(k.concept) ?? 99, k.grade ?? 99));
  const frontier = (k: SkillInfo) => (k.concept && (k.grade ?? 99) > (low.get(k.concept) ?? 99) ? 1 : 0);
  const next = cand.sort((a, b) => frontier(a) - frontier(b) || Math.abs(a.diff - level) - Math.abs(b.diff - level) || a.diff - b.diff);
  for (const k of next) { if (out.length >= max) break; add(k.id, 'next'); }
  return out.slice(0, max);
}

/** Every answer this student has given, gathered per skill. */
export function skillScores(
  map: SkillInfo[], s: AdaptState | undefined, assessed: Record<string, [number, number]>,
  topicOf: (itemId: string) => string | undefined,
  runs: { log: { id: string; topic: string; correct: boolean }[] }[],
): Map<string, SkillScore> {
  const out = new Map<string, SkillScore>();
  const get = (id: string): SkillScore => {
    let v = out.get(id);
    if (!v) {
      const k = s?.skills?.[id];
      v = { id, status: skillStatus(k), level: k?.n ? k.r : undefined, window: [k?.h.length ?? 0, k?.h.reduce((a, [x]) => a + x, 0) ?? 0], practice: [0, 0, 0, 0], assessed: assessed[id] ?? [0, 0], assigned: [0, 0], missedIds: [], set: !!s?.ctrl?.focus?.includes(id), skipped: !!s?.ctrl?.skip?.includes(id) };
      out.set(id, v);
    }
    return v;
  };
  for (const k of map) get(k.id);
  for (const e of [...(s?.log ?? [])].reverse()) {
    const t = topicOf(e.id); if (!t) continue;
    const v = get(t);
    if (e.correct) v.practice[0] += 1; else { v.practice[1] += 1; if (v.missedIds.length < 5 && !v.missedIds.includes(e.id)) v.missedIds.push(e.id); }
    if (e.ms != null) { v.practice[2] += e.ms; v.practice[3] += 1; }
  }
  for (const r of runs) for (const e of r.log) { const v = get(e.topic); v.assigned[e.correct ? 0 : 1] += 1; }
  return out;
}

/** What to do with a skill, in a few plain words. */
export function advice(v: SkillScore, diff: number, level: number): string {
  const [pr, pw] = v.practice, [ar, aw] = v.assessed;
  const n = pr + pw;
  if (v.skipped) return 'Skipped: it does not come in practice.';
  if (v.status === 'mastered') return 'Mastered. It comes back now and then for review.';
  if (v.status === 'review') return 'Review it: it was mastered, then missed twice.';
  if (n >= 4 && pr / n < 0.6) return 'Reteach it: under 60% right in practice. Start with the teacher lesson below, then the student book pages.';
  if (aw > ar) return 'Practice it: the assessments show more misses than right answers.';
  if (v.status === 'learning') {
    const left = Math.max(0, 19 - v.window[1]);
    return `Keep practicing: ${v.window[1]} of the last ${v.window[0]} right, mastery needs 19 of 20 on 3 days${left ? ` (${left} more right at least)` : ''}.`;
  }
  if (diff > level + 0.5) return 'Above the level for now.';
  if (diff < level - 0.6 && !n && !(ar + aw)) return 'Probably secure (well below the level, not asked yet).';
  return 'Not started: ready to try.';
}
