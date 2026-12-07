import { describe, it, test, expect } from 'vitest';
import { adaptiveItems, answerAdaptive, answerRun, loadAdaptiveBank, newAdaptiveRun, nextAdaptiveItem, nextRunItem, skills as skillList, type AdaptState } from '../adaptivePractice';
const fresh = (theta: number): AdaptState => ({ theta, step: 0.4, lastDir: 0, run: 0, recent: [], stats: {}, answered: 0, right: 0, topics: {}, since: 0 });

// Build Queue 871: an adaptive Math Curriculum assignment.
describe('adaptive assignment run', () => {
  it('starts in the middle with no assessment, stays in its concepts, and counts every first answer', async () => {
    await loadAdaptiveBank();
    let run = newAdaptiveRun('nobody', 'assessment');
    expect(run.startLevel).toBe(4.5);
    const topic = adaptiveItems()[0].topic;
    for (let i = 0; i < 20; i++) {
      const it = nextRunItem(run, [topic]);
      expect(it?.topic).toBe(topic);
      run = answerRun('nobody', run, it!, i % 2 === 0);
    }
    expect(run.answered).toBe(20);
    expect(run.right).toBe(10);
    expect(run.log).toHaveLength(20);
  });
  it('moves up after right answers', async () => {
    await loadAdaptiveBank();
    let run = newAdaptiveRun('nobody2', 'assessment');
    for (let i = 0; i < 12; i++) { const it = nextRunItem(run)!; run = answerRun('nobody2', run, it, true); }
    expect(run.s.theta).toBeGreaterThan(run.startLevel);
  });
});

// Build Queue 872: questions a student keeps getting right are set aside; missed and new ones come first.
import { isRetired, freshness, stateFor, updateSkill, type Skill } from '../adaptivePractice';
describe('setting aside questions they keep getting right', () => {
  it('sets a question aside after 2 right in a row (878)', () => {
    expect(isRetired([1, 0, 0, 1])).toBe(false);
    expect(isRetired([2, 0, 0, 2])).toBe(true);
    expect(isRetired([3, 1, 0, 1])).toBe(false); // right, miss, right: the count started over
    expect(isRetired([4, 1, 0, 2])).toBe(true);
    expect(isRetired([5, 1, 1, 0])).toBe(false);
    expect(isRetired([2, 0, 0])).toBe(true); // older saves: never missed
    expect(freshness([0, 1, 1])).toBeLessThan(freshness(undefined));
    expect(freshness(undefined)).toBeLessThan(freshness([1, 0, 0]));
  });
  it('never picks a retired question while others are left, and brings a missed one back', async () => {
    await loadAdaptiveBank();
    const s = stateFor('nobody3');
    const items = adaptiveItems().filter((i) => i.topic === adaptiveItems()[0].topic);
    const only = new Set([items[0].topic]);
    const stats: typeof s.stats = {};
    items.forEach((it, k) => { stats[it.id] = k === 1 ? [0, 1, 1] : [2, 0, 0]; });
    for (let i = 0; i < 10; i++) expect(nextAdaptiveItem({ ...s, stats, since: 99 }, Math.random, only)?.id).toBe(items[1].id);
    // every question set aside: they come back rather than nothing
    items.forEach((it) => { stats[it.id] = [2, 0, 0]; });
    expect(nextAdaptiveItem({ ...s, stats, since: 99 }, Math.random, only)).not.toBeNull();
  });
});

describe('878 to 882 engine rules', () => {
  it('counts right in a row, and a miss starts it over', async () => {
    await loadAdaptiveBank();
    const it = adaptiveItems()[0];
    let s = stateFor('n4');
    s = answerAdaptive(s, it, true); s = answerAdaptive(s, it, false); s = answerAdaptive(s, it, true);
    expect(isRetired(s.stats[it.id])).toBe(false);
    s = answerAdaptive(s, it, true);
    expect(isRetired(s.stats[it.id])).toBe(true);
  });
  it('after a miss the next question in that skill is easier (882)', async () => {
    await loadAdaptiveBank();
    const it = adaptiveItems().find((i) => i.diff > 4.5)!;
    let s = stateFor('n5'); s = { ...s, since: 99 };
    s = { ...answerAdaptive(s, it, false), since: 99 };
    expect(s.back?.left).toBe(1);
    expect(nextAdaptiveItem(s)!.diff).toBeLessThan(it.diff);
  });
  it('word problems are 1 in 15 (881) and skipped skills never come (883)', async () => {
    await loadAdaptiveBank();
    let s = stateFor('n6'); const skip = adaptiveItems()[0].topic;
    s = { ...s, ctrl: { skip: [skip] } };
    let words = 0;
    for (let k = 0; k < 60; k++) { const it = nextAdaptiveItem(s)!; expect(it.topic).not.toBe(skip); if (it.isWord) words++; s = answerAdaptive(s, it, k % 3 !== 0); }
    expect(words).toBeLessThanOrEqual(4);
  });
  it('mastery needs 19 of the last 20 right on 3 days (879)', () => {
    const item = { id: 'x', topic: 't', diff: 4, prompt: '', kind: 'mc', answer: '', std: '', source: { c: 'B', label: '', file: '', page: 0 } } as never;
    let k = { r: 4, n: 0, h: [], miss: 0, seen: 0 } as Skill;
    for (let i = 0; i < 20; i++) k = updateSkill(k, item, true, i, i < 10 ? '2026-01-01' : '2026-01-02');
    expect(k.m).toBeUndefined();
    k = updateSkill(k, item, true, 21, '2026-01-03');
    expect(k.m).toBe('2026-01-03');
  });
});

describe('Build Queue 875: a bigger question base', () => {
  test('every skill has made questions, 2nd and 6th grade skills are in the map, and a run of misses reaches 2nd grade', async () => {
    await loadAdaptiveBank();
    const B = adaptiveItems();
    expect(B.length).toBeGreaterThan(1500);
    const ids = skillList().map((k) => k.id);
    expect(ids).toContain('g2-addsub-100');
    expect(ids).toContain('g6-ratio');
    let s: AdaptState = fresh(3.1);
    for (let i = 0; i < 40; i++) { const it = nextAdaptiveItem(s)!; s = answerAdaptive(s, it, false); }
    expect(s.theta).toBeLessThan(3);
    expect(B.filter((i) => i.topic === 'addsub-1000').map((i) => i.diff).some((d, _, a) => d !== a[0])).toBe(true);
  });
});
