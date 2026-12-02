import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../../store/store';
import { makeId } from '../../../lib/id';
import type { MCQuestion, QuestionSet } from '../../../types';
import type { PlacementBank } from '../../../lib/mathPlacement';
import type { McData } from './mathCurriculumTypes';

// Build Queue 843 (her words: "allow me to select concepts from the main list to create an assignemnt ... choose
// concepts that will then take questions from the bridges and im curricula for those concepts i selected. this should
// be like im adding a question set"): in the assignment builder, tick concepts (or single topics) from the Math
// Curriculum concept list, easiest to hardest. Their Bridges and IM questions become a question set (saved in
// Question sets too, so it can be used again) and are added to the assignment like any question set.

export function bankToQuestions(bank: PlacementBank, topicIds: Set<string>): MCQuestion[] {
  return bank.items.filter((i) => topicIds.has(i.topic) && i.choices?.length).map((i) => ({
    id: makeId(), kind: 'mc', prompt: i.prompt, choices: [...(i.choices ?? [])], correctIndex: Math.max(0, (i.choices ?? []).indexOf(i.answer)),
    ...(i.image ? { imageUrl: i.image, imageAlt: i.imageAlt ?? '' } : {}),
  }));
}

export default function ConceptAssignmentPicker({ onAdd }: { onAdd: (set: QuestionSet) => void }) {
  const addQuestionSet = useStore((s) => s.addQuestionSet);
  const [data, setData] = useState<McData | null>(null);
  const [bank, setBank] = useState<PlacementBank | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [done, setDone] = useState('');
  useEffect(() => {
    import('../../../lib/mathCurriculum/data.json').then((m) => setData(m.default as unknown as McData));
    // Build Queue 845: the assessment questions plus the practice questions pulled from the books for each concept
    Promise.all([import('../../../lib/mathCurriculum/placementBank.json'), import('../../../lib/mathCurriculum/practiceBank.json')]).then(([a, b]) => {
      const A = a.default as unknown as PlacementBank, B = b.default as unknown as PlacementBank;
      const seen = new Set<string>();
      const items = [...A.items, ...B.items].filter((i) => { const k = `${i.prompt}|${i.answer}|${i.image ?? ''}`; if (seen.has(k)) return false; seen.add(k); return true; });
      setBank({ ...A, items });
    });
  }, []);
  const perTopic = useMemo(() => {
    const c: Record<string, number> = {};
    for (const i of bank?.items ?? []) c[i.topic] = (c[i.topic] ?? 0) + 1;
    return c;
  }, [bank]);
  if (!data || !bank) return <p style={{ opacity: 0.7 }}>Loading the concept list...</p>;
  const heads = data.directory.map((h) => ({ ...h, topics: h.topics.filter((t) => perTopic[t.id]) })).filter((h) => h.topics.length);
  const toggle = (ids: string[], on: boolean) => setPicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const count = [...picked].reduce((n, id) => n + (perTopic[id] ?? 0), 0);
  const titles = heads.flatMap((h) => h.topics).filter((t) => picked.has(t.id)).map((t) => t.title);
  const make = () => {
    const questions = bankToQuestions(bank, picked);
    if (!questions.length) return;
    const set = { name: name.trim() || `Math: ${titles.slice(0, 3).join(', ')}${titles.length > 3 ? ` and ${titles.length - 3} more` : ''}`, description: `Bridges and IM questions for: ${titles.join(', ')}`, subject: 'math' as const, kind: 'quiz' as const, questions, cards: [], tags: ['Math Curriculum', 'Bridges', 'IM'] };
    const id = addQuestionSet(set);
    onAdd({ ...set, id, createdAt: new Date().toISOString() });
    setDone(`Added "${set.name}" (${questions.length} questions). It is saved in Question sets too.`);
    setPicked(new Set()); setName('');
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p style={{ fontSize: '0.8rem', opacity: 0.75, margin: 0 }}>Tick concepts, or open one and tick single topics. Their Bridges and IM questions become one question set for this assignment.</p>
      <div className="stack" style={{ gap: 4, maxHeight: 360, overflow: 'auto', border: '1px solid var(--content-border)', borderRadius: 10, padding: 6 }}>
        {heads.map((h, hi) => {
          const ids = h.topics.map((t) => t.id); const all = ids.every((id) => picked.has(id)); const some = ids.some((id) => picked.has(id));
          const n = ids.reduce((k, id) => k + (perTopic[id] ?? 0), 0);
          return (
            <div key={h.id}>
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = some && !all; }} onChange={(e) => toggle(ids, e.target.checked)} aria-label={h.title} />
                <button type="button" className="btn btn-sm" style={{ flex: 1, textAlign: 'left', justifyContent: 'flex-start' }} onClick={() => setOpen(open === h.id ? null : h.id)} aria-expanded={open === h.id} title="Show its topics">
                  {hi + 1}. {h.title} <span style={{ opacity: 0.6, fontWeight: 400 }}>({n} questions)</span>
                </button>
              </div>
              {open === h.id && (
                <div className="stack" style={{ gap: 2, padding: '4px 0 6px 34px' }}>
                  {h.topics.map((t) => (
                    <label key={t.id} className="row" style={{ gap: 6, fontSize: '0.85rem' }}>
                      <input type="checkbox" checked={picked.has(t.id)} onChange={(e) => toggle([t.id], e.target.checked)} /> {t.title} <span style={{ opacity: 0.6 }}>({perTopic[t.id]})</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input placeholder="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
        <button className="btn btn-sm btn-success" disabled={!count} onClick={make}>{count ? `Add ${count} questions` : 'Tick a concept first'}</button>
      </div>
      {done && <p role="status" style={{ fontSize: '0.8rem', margin: 0 }}>{done}</p>}
    </div>
  );
}
