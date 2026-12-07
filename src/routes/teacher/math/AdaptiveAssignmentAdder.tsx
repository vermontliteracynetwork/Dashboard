import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../../store/store';
import type { Task } from '../../../types';
import { makeAdaptiveTask } from '../../../lib/adaptiveAssignment';
import { adaptiveItems, assignmentStartLevel, levelFromSetting, loadAdaptiveBank } from '../../../lib/adaptivePractice';
import { LEVEL_HELP, MAX_THETA, MIN_THETA, levelLabel } from '../../../lib/mathPlacement';
import type { McData } from './mathCurriculumTypes';

// Build Queue 871 (her words: "i can have the math curriculum be as assignments and it should be the adaptive enging
// of the math curriulum we are using, start at the base point/score/standing/grade equivelnce where there assessments
// scorese where. i want to be able to do things like set an assignment for 20 questions on the adaptive engine starting
// point"): one assignment card, run by the adaptive engine. She sets how many questions, where it starts (the latest
// assessment, or where everyday practice has them now) and, if she wants, which concepts it stays inside.

export default function AdaptiveAssignmentAdder({ onAdd }: { onAdd: (task: Task) => void }) {
  const students = useStore((s) => s.students);
  useStore((s) => s.styleLooks); // the start levels below follow new assessments
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<McData | null>(null);
  const [count, setCount] = useState(20);
  // Build Queue 883: the same start choices as the assessments, plus where everyday practice has them now
  const [from, setFrom] = useState<'combined' | 'assessment' | 'current' | 'set'>('combined');
  const [setLv, setSetLv] = useState(3);
  const [limit, setLimit] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [name, setName] = useState('');
  const [done, setDone] = useState('');
  useEffect(() => {
    void loadAdaptiveBank().then(() => setReady(true));
    import('../../../lib/mathCurriculum/data.json').then((m) => setData(m.default as unknown as McData));
  }, []);
  const perTopic = useMemo(() => {
    const c: Record<string, number> = {};
    if (ready) for (const i of adaptiveItems()) c[i.topic] = (c[i.topic] ?? 0) + 1;
    return c;
  }, [ready]);
  if (!ready || !data) return <p style={{ opacity: 0.7 }}>Loading the Math Curriculum...</p>;
  const heads = data.directory.map((h) => ({ ...h, topics: h.topics.filter((t) => perTopic[t.id]) })).filter((h) => h.topics.length);
  const toggle = (ids: string[], on: boolean) => setPicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const titles = heads.flatMap((h) => h.topics).filter((t) => picked.has(t.id)).map((t) => t.title);
  const n = Math.max(1, Math.min(100, Math.round(count) || 20));
  const canAdd = !limit || picked.size > 0;
  const add = () => {
    const topics = limit ? [...picked] : [];
    const task = from === 'current' ? makeAdaptiveTask(n, 'current', topics, titles, name)
      : makeAdaptiveTask(n, 'assessment', topics, titles, name, from === 'set' ? { mode: 'set', level: setLv } : { mode: from });
    const title = task.title;
    onAdd(task);
    setDone(`Added "${title}".`); setName('');
  };
  const fmt = (lv: number) => `${lv.toFixed(1)} (${levelLabel(lv)})`;
  return (
    <div className="stack" style={{ gap: 8, fontSize: '0.85rem' }}>
      <p style={{ fontSize: '0.8rem', opacity: 0.75, margin: 0 }}>
        Bridges and IM questions picked one at a time by the adaptive engine: easier after a miss, harder after a right answer.{' '}
        <span title="Each student gets their own questions. Only the first answer to a question counts. Every answer also moves their everyday practice level in games." style={{ cursor: 'help' }}>ⓘ</span>
      </p>
      <label className="row" style={{ gap: 8, alignItems: 'center' }}>
        Questions <input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Number(e.target.value))} style={{ width: 72 }} />
      </label>
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <label title={`Combined: halfway between the latest assessment and the adaptive practice (with 20 or more practice answers). ${LEVEL_HELP}`}>Start at{' '}
          <select value={from} onChange={(e) => setFrom(e.target.value as typeof from)}>
            <option value="combined">Their current level: assessments and practice combined</option>
            <option value="assessment">Their latest assessment only</option>
            <option value="current">Where everyday practice has them now</option>
            <option value="set">A level I pick</option>
          </select>
        </label>
        {from === 'set' && (
          <select aria-label="Level" value={setLv} onChange={(e) => setSetLv(Number(e.target.value))}>
            {Array.from({ length: Math.floor((MAX_THETA - MIN_THETA) / 0.1 + 1e-9) + 1 }, (_, i) => Math.round((MIN_THETA + i * 0.1) * 10) / 10).map((g) => <option key={g} value={g}>{g.toFixed(1)}, {levelLabel(g)}</option>)}
          </select>
        )}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
        <thead><tr><th style={{ textAlign: 'left' }}>Student</th><th style={{ textAlign: 'left' }} title={LEVEL_HELP}>Starts at (grade) ⓘ</th></tr></thead>
        <tbody>
          {students.map((s) => {
            const st = from === 'current' ? assignmentStartLevel(s.id, 'current')
              : { level: levelFromSetting(s.id, from === 'set' ? { mode: 'set', level: setLv } : { mode: from }), source: from === 'set' ? 'assessment' : assignmentStartLevel(s.id, 'assessment').source };
            return (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{st.source === 'none' ? <span title="No finished assessment yet, so the engine starts in the middle and finds the level as they go.">{fmt(st.level)}, no assessment yet</span> : fmt(st.level)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={limit} onChange={(e) => setLimit(e.target.checked)} /> Keep to some concepts (off: the whole curriculum)</label>
      {limit && (
        <div className="stack" style={{ gap: 4, maxHeight: 260, overflow: 'auto', border: '1px solid var(--content-border)', borderRadius: 10, padding: 6 }}>
          {heads.map((h, hi) => {
            const ids = h.topics.map((t) => t.id); const all = ids.every((id) => picked.has(id)); const some = ids.some((id) => picked.has(id));
            return (
              <label key={h.id} className="row" style={{ gap: 8, alignItems: 'center' }}>
                <input type="checkbox" checked={all} ref={(el) => { if (el) el.indeterminate = some && !all; }} onChange={(e) => toggle(ids, e.target.checked)} />
                {hi + 1}. {h.title}
              </label>
            );
          })}
        </div>
      )}
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <input placeholder="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
        <button className="btn btn-sm btn-success" disabled={!canAdd} onClick={add}>{canAdd ? `Add ${n} adaptive questions` : 'Tick a concept first'}</button>
      </div>
      {done && <p role="status" style={{ fontSize: '0.8rem', margin: 0 }}>{done}</p>}
    </div>
  );
}
