import { describe, expect, test } from 'vitest';
import { answerAdaptive, loadAdaptiveBank, nextAdaptiveItem, type AdaptState } from '../adaptivePractice';

// Build Queue 846: the adaptive practice engine moves toward the level a student answers at, never repeats a
// question within 25, and keeps 1 word problem to 8 others.
const fresh = (theta: number): AdaptState => ({ theta, step: 0.4, lastDir: 0, run: 0, recent: [], stats: {}, answered: 0, right: 0, topics: {}, since: 0 });
describe('adaptive practice', () => {
  test('finds the level and follows growth', async () => {
    await loadAdaptiveBank();
    for (const truth of [3.4, 4.2, 5.5]) {
      let s = fresh(4.5); let words = 0; const last: number[] = [];
      for (let n = 0; n < 60; n++) {
        const it = nextAdaptiveItem(s)!;
        expect(s.recent.slice(-25)).not.toContain(it.id);
        if (it.isWord) words++;
        const p = 1 / (1 + Math.exp(-(truth - it.diff) * 4));
        s = answerAdaptive(s, it, Math.random() < p);
        if (n >= 40) last.push(s.theta);
      }
      const avg = last.reduce((a, b) => a + b, 0) / last.length;
      expect(Math.abs(avg - truth)).toBeLessThan(0.45);
      expect(words).toBeLessThanOrEqual(Math.ceil(60 / 9));
    }
  });
});

// Build Queue 852: skills
import { adaptiveItems, updateSkill, skills as skillList } from '../adaptivePractice';
describe('adaptive practice skills', () => {
  const item = (topic: string, diff: number) => ({ id: `${topic}-x`, topic, std: '', diff, prompt: '', kind: 'mc' as const, answer: '', source: { c: 'B' as const, label: '', file: '', page: 0 } });
  test('mastery needs 19 of the last 20 on 3 days, and 2 review misses take it back', () => {
    let k = { r: 4, n: 0, h: [] as [0 | 1, string][], miss: 0, seen: 0 } as Parameters<typeof updateSkill>[0];
    for (let i = 0; i < 10; i++) k = updateSkill(k, item('t', 4), true, i, '2026-12-01');
    for (let i = 0; i < 10; i++) k = updateSkill(k, item('t', 4), true, 10 + i, '2026-12-02');
    expect(k.m).toBeUndefined(); // two days only
    k = updateSkill(k, item('t', 4), true, 21, '2026-12-03');
    expect(k.m).toBe('2026-12-03');
    k = updateSkill(k, item('t', 4), false, 22, '2026-12-04');
    k = updateSkill(k, item('t', 4), false, 23, '2026-12-04');
    expect(k.m).toBeUndefined();
    expect(k.nr).toBe(true);
  });
  test('steps back after 2 misses, reviews mastered skills 1 in 5', async () => {
    await loadAdaptiveBank();
    const map = skillList();
    const B = adaptiveItems();
    // a skill whose earlier skill has questions that are not word problems (word problems wait for the 1 in 8 rule)
    const sk = map.find((k) => k.before && B.some((i) => i.topic === k.before && !i.isWord))!;
    let s: AdaptState = { ...fresh(sk.diff), focus: sk.id };
    for (let i = 0; i < 2; i++) { const it = nextAdaptiveItem(s)!; s = answerAdaptive(s, { ...it, topic: sk.id }, false); }
    expect(s.back?.topic).toBe(sk.before);
    expect(nextAdaptiveItem(s)!.topic).toBe(sk.before);
    const m = map.find((k) => B.some((i) => i.topic === k.id && !i.isWord))!.id;
    s = { ...fresh(5), answered: 4, skills: { [m]: { r: 4, n: 10, h: [], miss: 0, seen: 0, m: '2026-12-01' } } };
    expect(nextAdaptiveItem(s)!.topic).toBe(m);
  });
});

// Build Queue 989: a missed question does not come back for HOLD_AFTER_MISS answers
import { HOLD_AFTER_MISS } from '../adaptivePractice';
describe('a missed question rests', () => {
  test('not shown again for a while after a miss', async () => {
    await loadAdaptiveBank();
    let s = fresh(4);
    const first = nextAdaptiveItem(s)!;
    s = answerAdaptive(s, first, false);
    for (let n = 0; n < HOLD_AFTER_MISS - 1; n++) {
      const it = nextAdaptiveItem(s)!;
      expect(it.id).not.toBe(first.id);
      s = answerAdaptive(s, it, true);
    }
  });
});
