import type { MCQuestion, QuestionSet, QuizQuestion } from '../types';
import { drawAdaptiveQuestion } from './adaptivePractice';

// How games draw a question from the teacher's question sets (see drawQuestion).

// Build Queue 264 (her words: "make sure the text input sets are presented to students in the same way multiple
// choice question sets are"): Mad Lib questions play everywhere multiple choice does. They
// travel as a play copy with no choices and the real question in `typed`; QuestionScreen shows its answer boxes.
export function playableOf(qs: QuizQuestion[]): MCQuestion[] {
  return qs.flatMap((q): MCQuestion[] => {
    if (q.kind === 'mc') return [q];
    // Build Queue 988 (her words: "remove symbol setnences entirely"): an old symbol sentence question never plays.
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
  // Build Queue 1003 (2026-12-17, her words: "We're going to remove the starred focus question sets entirely"): no set
  // is ever starred. Every question comes from the adaptive engine (Build Queue 846); with no student (tests,
  // previews) or nothing the engine can give, any quiz set is used, each equally likely.
  if (!adaptiveOff) { const a = drawAdaptiveQuestion(avoidId); if (a) return a; }
  const sets = questionSets.filter((qs) => qs.kind === 'quiz').map(mcOf).filter((qs) => qs.length > 0);
  if (!sets.length) return null;
  for (let tries = 0; tries < 6; tries++) {
    const set = sets[Math.floor(rand() * sets.length)];
    const choices = set.length > 1 && avoidId ? set.filter((q) => q.id !== avoidId) : set;
    // Build Queue 505: inside the set, questions this student misses come up more often (questionMastery.ts).
    const q = pickWeighted(choices, rand);
    if (q.id !== avoidId || tries === 5) return q;
  }
  return null;
}
