import { describe, expect, it } from 'vitest';
import { drawQuestion } from '../questionPick';
import type { QuestionSet } from '../../types';

const set = (id: string, isFocus: boolean, n = 3) => ({
  id, kind: 'quiz', isFocus, title: id,
  questions: Array.from({ length: n }, (_, i) => ({ id: `${id}-${i}`, kind: 'mc', prompt: 'q', choices: ['a', 'b'], answerIndex: 0 })),
}) as unknown as QuestionSet;

let seed = 7;
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// Build Queue 1003: there are no starred focus sets; every quiz set is used, each equally likely.
describe('drawQuestion sets', () => {
  it('uses every quiz set about equally, and nothing when there are no sets', () => {
    const sets = [set('a', false, 1), set('b', false, 9)];
    let a = 0; const N = 20000;
    for (let i = 0; i < N; i++) if (drawQuestion(sets, undefined, rand)!.id.startsWith('a')) a++;
    expect(Math.abs(a / N - 0.5)).toBeLessThan(0.02);
    expect(drawQuestion([], undefined, rand)).toBeNull();
  });
});

// Build Queue 505: questions a student misses come up more often than ones they always get right.
describe('drawQuestion weighting by past answers', () => {
  it('draws a missed question several times as often as a mastered one', async () => {
    const { setQuestionWeight } = await import('../questionPick');
    const { weightOf } = await import('../questionMastery');
    const stats = { missed: [1, 3, 0, 1], known: [6, 0, 6, 0] } as Record<string, [number, number, number, number]>;
    setQuestionWeight((q) => weightOf(q.id.endsWith('-0') ? 'missed' : 'known', stats));
    const sets = [set('f', true, 2)];
    let missed = 0; const N = 20000;
    for (let i = 0; i < N; i++) if (drawQuestion(sets, undefined, rand)!.id === 'f-0') missed++;
    expect(missed / N).toBeGreaterThan(0.85);
    setQuestionWeight(() => 1);
  });
});
