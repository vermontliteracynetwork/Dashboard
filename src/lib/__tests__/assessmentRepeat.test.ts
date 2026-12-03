import { describe, expect, test } from 'vitest';
import A from '../mathCurriculum/placementBank.json';
import B from '../mathCurriculum/practiceBank.json';
import { answer, earlierQuestions, isFinished, newSession, nextItem, withReserve, type PlacementBank, type PlacementSession } from '../mathPlacement';

// Build Queue 859: a student never sees a question from an earlier assessment, even after several in a row.
describe('assessments do not repeat', () => {
  test('five assessments in a row share no question', () => {
    const bank = withReserve(A as unknown as PlacementBank, B as unknown as PlacementBank);
    const done: PlacementSession[] = [];
    const seen = new Set<string>(), words = new Set<string>();
    for (let t = 0; t < 5; t++) {
      let s: PlacementSession = { ...newSession(`t${t}`, 30, 3.4), ...earlierQuestions(done) };
      while (!isFinished(bank, s)) {
        const it = nextItem(bank, s)!;
        expect(seen.has(it.id)).toBe(false);
        expect(words.has(it.prompt.trim().toLowerCase())).toBe(false);
        s = answer(s, it, Math.random() < 0.5 ? it.answer : 'x', 5000);
      }
      s.answers.forEach((a) => { seen.add(a.id); words.add(bank.items.find((i) => i.id === a.id)!.prompt.trim().toLowerCase()); });
      done.push({ ...s, finishedAt: new Date().toISOString() });
    }
  });
});
