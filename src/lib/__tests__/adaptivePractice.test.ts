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
