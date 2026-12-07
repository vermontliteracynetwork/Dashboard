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
