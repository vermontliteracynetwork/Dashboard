import type { MCQuestion, QuestionSet, QuizQuestion } from '../types';
import { focusFor } from './questionFocus';
import { drawAdaptiveQuestion } from './adaptivePractice';

// How games draw a question from the teacher's question sets. Teacher 2026-10-08: "star/focus question sets
// must occur at 5x the frequency than other question sets, distributed at an even rate amung alls focus items".
// Replaced 2026-10-15 (Build Queue 210, her words: "make sure students are priotixzed with focus question sets
// by 95% of quetions presented to them"): while any starred (focus) set has questions, 95 of every 100 questions
// come from the focus sets (each focus set equally likely) and 5 from the rest (each equally likely), however
// many sets there are. With no focus sets, every set is equally likely.

export const FOCUS_SHARE = 1; // was 0.95 (Build Queue 210); 1 since Build Queue 262: starred sets only
// Build Queue 264 (her words: "make sure the text input sets are presented to students in the same way multiple
// choice question sets are"): symbol sentence and Mad Lib questions play everywhere multiple choice does. They
// travel as a play copy with no choices and the real question in `typed`; QuestionScreen shows its answer boxes.
export function playableOf(qs: QuizQuestion[]): MCQuestion[] {
  return qs.flatMap((q): MCQuestion[] => {
    if (q.kind === 'mc') return [q];
    if (q.kind === 'symbol' && q.slots.some((s) => !s.given || s.pick)) return [{ id: q.id, kind: 'mc', prompt: q.prompt || 'Finish the sentence.', imageUrl: q.imageUrl, imageAlt: q.imageAlt, choices: [], correctIndex: -1, typed: q }];
    if (q.kind === 'madlib' && q.text.trim()) return [{ id: q.id, kind: 'mc', prompt: q.prompt || 'Fill in the blanks.', imageUrl: q.imageUrl, imageAlt: q.imageAlt, choices: [], correctIndex: -1, typed: q }];
    return [];
  });
}
export const hasPlayable = (qs: QuestionSet) => qs.kind === 'quiz' && playableOf(qs.questions).length > 0;
const mcOf = (qs: QuestionSet) => playableOf(qs.questions);

// How likely each question is to come up for the current student; questionMastery.ts sets this (1 for everyone until then).
let weigh: (q: MCQuestion) => number = () => 1;
export function setQuestionWeight(fn: (q: MCQuestion) => number) { weigh = fn; }
// One question from a list, by those weights.
export function pickWeighted(list: MCQuestion[], rand: () => number = Math.random): MCQuestion {
  const weights = list.map((q) => weigh(q));
  let pick = rand() * weights.reduce((a, b) => a + b, 0), k = 0;
  while (k < list.length - 1 && pick >= weights[k]) { pick -= weights[k]; k++; }
  return list[k];
}

let adaptiveOff = false;
/** Tests turn the adaptive engine off to check the set picking by itself. */
export function setAdaptiveOff(v: boolean) { adaptiveOff = v; }

export function drawQuestion(questionSets: QuestionSet[], avoidId?: string, rand: () => number = Math.random): MCQuestion | null {
  // with no student set (tests, previews) the engine returns null and the sets are used
  const sets = questionSets.filter((qs) => qs.kind === 'quiz').map((qs) => ({ focus: focusFor(qs), qs: mcOf(qs) })).filter((s) => s.qs.length > 0);
  if (!sets.length) return null;
  const focus = sets.filter((s) => s.focus), rest = sets.filter((s) => !s.focus);
  // Build Queue 846 (her words: "if there is no focus set, these are the questions that students should see
  // exclusively"): with nothing starred, every question comes from the adaptive Bridges and IM engine
  if (!focus.length && !adaptiveOff) { const a = drawAdaptiveQuestion(avoidId); if (a) return a; }
  for (let tries = 0; tries < 6; tries++) {
    // Build Queue 262 (2026-10-20, her words: "only show students the stared question focus sets. dont shwo the others"):
    // while any starred set has questions, every question comes from the starred sets.
    const pool = focus.length ? focus : rest;
    const set = pool[Math.floor(rand() * pool.length)];
    const choices = set.qs.length > 1 && avoidId ? set.qs.filter((q) => q.id !== avoidId) : set.qs;
    // Build Queue 505: inside the set, questions this student misses come up more often (questionMastery.ts).
    const q = pickWeighted(choices, rand);
    if (q.id !== avoidId || tries === 5) return q;
  }
  return null;
}

// The sets a student may pick one of: only the starred ones while any are starred.
export function pickableSets(questionSets: QuestionSet[]): QuestionSet[] {
  const focus = questionSets.filter((qs) => focusFor(qs));
  return focus.length ? focus : questionSets;
}
