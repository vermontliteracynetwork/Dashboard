import { describe, expect, test } from 'vitest';
import A from '../mathCurriculum/placementBank.json';
import B from '../mathCurriculum/practiceBank.json';
import { answer, conceptEvidence, conceptNeeds, earlierQuestions, isFinished, newSession, nextItem, result, withReserve, type PlacementBank, type PlacementSession } from '../mathPlacement';

// Build Queue 860: a student at about 4.6 who has not got equivalent fractions: after a few assessments the concept
// list names those concepts as needs, and the overall level is still about right.
describe('assessments narrow down concepts', () => {
  test('finds the weak concepts', () => {
    const bank = withReserve(A as unknown as PlacementBank, B as unknown as PlacementBank);
    const weak = new Set(['frac-equiv', 'frac-compare', 'frac-equiv-3']);
    const done: PlacementSession[] = [];
    let hits = 0;
    for (let t = 0; t < 3; t++) {
      let s: PlacementSession = { ...newSession(`t${t}`, 30, t ? result(bank, done[t - 1]).level : undefined), ...earlierQuestions(done), prior: conceptEvidence(bank, done) };
      while (!isFinished(bank, s)) {
        const it = nextItem(bank, s)!;
        const p = weak.has(it.topic) ? 0.1 : 1 / (1 + Math.exp(-(4.6 - it.diff) * 5));
        if (weak.has(it.topic)) hits++;
        s = answer(s, it, Math.random() < p ? it.answer : 'x', 5000);
      }
      done.push({ ...s, finishedAt: new Date().toISOString() });
    }
    const needs = conceptNeeds(bank, done, result(bank, done[2]).level).filter((c) => c.call === 'need' || c.call === 'maybe' || c.call === 'shaky').map((c) => c.id);
    expect(hits).toBeGreaterThanOrEqual(4);
    expect([...weak].filter((w) => needs.includes(w)).length).toBeGreaterThanOrEqual(2);
    expect(Math.abs(result(bank, done[2]).level - 4.6)).toBeLessThan(0.6);
  });
});
