import { describe, expect, test } from 'vitest';
import { loadAdaptiveBank, skills, stateFor, adaptOwner, type AdaptState } from '../adaptivePractice';
import { pathway } from '../adaptivePathway';
import { MAIN_CONCEPTS, SKILL_CONCEPT } from '../mathConcepts';
import { useStore } from '../../store/store';
import data from '../mathCurriculum/data.json';
import bank from '../mathCurriculum/placementBank.json';

// Build Queue 916: every skill sits in one of the 10 main concepts with a Common Core grade, and a student's pathway
// changes with newer assessments and fills lower grade gaps in a concept first.
describe('main concepts and the evolving pathway', () => {
  test('every directory topic and every engine skill has a main concept and grade', async () => {
    await loadAdaptiveBank();
    const ids = new Set(MAIN_CONCEPTS.map((c) => c.id));
    for (const h of (data as { directory: { topics: { id: string }[] }[] }).directory) for (const t of h.topics) {
      expect(SKILL_CONCEPT[t.id], t.id).toBeTruthy();
      expect(ids.has(SKILL_CONCEPT[t.id][0])).toBe(true);
    }
    for (const k of skills()) { expect(k.concept, k.id).toBeTruthy(); expect(k.grade).toBeGreaterThanOrEqual(2); }
  });

  test('an assessment after practice moves the skill and sends a mastered skill to review', async () => {
    await loadAdaptiveBank();
    const items = (bank as { items: { id: string; topic: string }[] }).items;
    const topic = items[0].topic;
    const asked = items.filter((i) => i.topic === topic).slice(0, 3);
    const k = { r: 4.9, n: 20, h: [[1, '2026-12-01']] as [0 | 1, string][], miss: 0, seen: 5, m: '2026-12-01', t: '2026-12-01T15:00:00Z' };
    const row: Partial<AdaptState> = { theta: 4.5, answered: 20, skills: { [topic]: k } };
    useStore.setState({ styleLooks: [
      { ownerId: adaptOwner('s1'), look: row },
      { ownerId: 'mp:s1', look: { sessions: [{ id: 'x', startedAt: '2026-12-05T10:00:00Z', finishedAt: '2026-12-05T10:20:00Z', theta: 3.5, answers: asked.map((a) => ({ id: a.id, given: '', correct: false, ms: 1000, thetaBefore: 3.5 })) }] } },
    ] } as never);
    const s = stateFor('s1');
    expect(s.skills![topic].r).toBeLessThan(k.r);
    expect(s.skills![topic].m).toBeUndefined();
    expect(s.skills![topic].nr).toBe(true);
    // folded in once: the same assessment does not move it again
    useStore.setState({ styleLooks: [{ ownerId: adaptOwner('s1'), look: { ...row, skills: s.skills } }, useStore.getState().styleLooks[1]] } as never);
    expect(stateFor('s1').skills![topic].r).toBe(s.skills![topic].r);
  });

  test('assessment gaps come lowest Common Core grade first', async () => {
    await loadAdaptiveBank();
    const map = skills();
    const fr = map.filter((k) => k.concept === 'fractions');
    const hi = fr[fr.length - 1], lo = fr[0];
    const s: AdaptState = { theta: 6, step: 0.4, lastDir: 0, run: 0, recent: [], stats: {}, answered: 100, right: 50, topics: {}, since: 0 };
    const p = pathway(map, s, { [hi.id]: [0, 3], [lo.id]: [0, 3] }, 6.2, 20).filter((x) => x.why === 'gap').map((x) => x.id);
    expect(p.indexOf(lo.id)).toBeLessThan(p.indexOf(hi.id));
  });
});
