import { describe, expect, test } from 'vitest';
import { loadAdaptiveBank, skills, type AdaptState } from '../adaptivePractice';
import { pathway, skillScores } from '../adaptivePathway';

// Build Queue 884: the recommended pathway puts reviews and the current skill first, then assessment gaps, and
// never a skipped skill.
describe('adaptive pathway', () => {
  test('orders review, now, gaps, then next skills', async () => {
    await loadAdaptiveBank();
    const map = skills();
    const [a, b, c, d] = map.filter((k) => k.diff > 4 && k.diff < 5.5);
    const s: AdaptState = {
      theta: 4.6, step: 0.4, lastDir: 0, run: 0, recent: [], stats: {}, answered: 30, right: 20, topics: {}, since: 0,
      skills: { [a.id]: { r: 4.5, n: 20, h: [], miss: 2, seen: 1, nr: true }, [b.id]: { r: 4.4, n: 5, h: [[1, '2026-12-01']], miss: 0, seen: 3 } },
      focus: b.id, ctrl: { skip: [d.id] },
    };
    const p = pathway(map, s, { [c.id]: [0, 3] }, 4.6);
    expect(p[0]).toEqual({ id: a.id, why: 'review' });
    expect(p[1]).toEqual({ id: b.id, why: 'now' });
    expect(p.some((x) => x.id === c.id && x.why === 'gap')).toBe(true);
    expect(p.some((x) => x.id === d.id)).toBe(false);
    expect(p.length).toBeLessThanOrEqual(8);
    const sc = skillScores(map, s, { [c.id]: [0, 3] }, () => undefined, [{ log: [{ id: 'x', topic: b.id, correct: true }] }]);
    expect(sc.get(c.id)!.assessed).toEqual([0, 3]);
    expect(sc.get(b.id)!.assigned).toEqual([1, 0]);
  });
});
