import { describe, it, expect } from 'vitest';
import { adaptiveItems, answerRun, loadAdaptiveBank, newAdaptiveRun, nextRunItem } from '../adaptivePractice';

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
import { isRetired, freshness, nextAdaptiveItem, stateFor } from '../adaptivePractice';
describe('setting aside questions they keep getting right', () => {
  it('retires after 2 right with no miss, or 3 more right than missed, and never right after a miss', () => {
    expect(isRetired([1, 0, 0])).toBe(false);
    expect(isRetired([2, 0, 0])).toBe(true);
    expect(isRetired([3, 1, 0])).toBe(false);
    expect(isRetired([4, 1, 0])).toBe(true);
    expect(isRetired([5, 1, 1])).toBe(false);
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
