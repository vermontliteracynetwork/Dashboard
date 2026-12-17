import { Fragment, useMemo, useState } from 'react';
import { useStore } from '../../store/store';
import TeacherNav from '../../components/TeacherNav';
import { integrityOwner, type IntegrityEvent, type IntegrityKind } from '../../lib/questionIntegrity';

// V2 Phase 2 (Build Queue 986, plan section 7 rule 11): her per-student question integrity panel. Every question a
// student left without answering, every Skip Pass used, every answer tapped the moment the answers unlocked, and every
// slow-down pause, from the `integrity:<studentId>` rows the question screen writes.
const KINDS: { kind: IntegrityKind[]; label: string; tip: string }[] = [
  { kind: ['left'], label: 'Left a question', tip: 'Closed the game, reloaded or switched apps with a question open. The question comes back first next time.' },
  { kind: ['skipped'], label: 'Skip Passes used', tip: 'Questions skipped with a Skip Question Pass. A skipped question never counts as right.' },
  { kind: ['fast'], label: 'Too fast', tip: 'Answers tapped within a moment of the answers unlocking, before the question could be read.' },
  { kind: ['pause-fast'], label: 'Paused: too fast', tip: '3 too-fast answers in a row started a 30 second slow-down break.' },
  { kind: ['pause-miss'], label: 'Paused: misses', tip: '5 misses in a row started a 30 second slow-down break (you also get an Inbox note).' },
];
const RANGES = [{ id: 'today', label: 'Today', days: 1 }, { id: 'week', label: 'Last 7 days', days: 7 }, { id: 'month', label: 'Last 30 days', days: 30 }] as const;
const KIND_WORDS: Record<IntegrityKind, string> = { left: 'Left a question', skipped: 'Used a Skip Pass', fast: 'Answered too fast', 'pause-fast': 'Slow-down break (too fast)', 'pause-miss': 'Slow-down break (5 misses)' };

export default function IntegrityReport() {
  const students = useStore((s) => s.students);
  const styleLooks = useStore((s) => s.styleLooks);
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('week');
  const [open, setOpen] = useState<string | null>(null);
  const since = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)!.days;
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (days - 1));
    return d.toISOString();
  }, [range]);
  const rows = useMemo(() => students.map((st) => {
    const events = ((styleLooks.find((r) => r.ownerId === integrityOwner(st.id))?.look as { events?: IntegrityEvent[] } | undefined)?.events ?? [])
      .filter((e) => e.at >= since);
    return { st, events, counts: KINDS.map((k) => events.filter((e) => k.kind.includes(e.kind)).length) };
  }).sort((a, b) => b.events.length - a.events.length || a.st.name.localeCompare(b.st.name)), [students, styleLooks, since]);

  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <div className="row space-between" style={{ alignItems: 'center' }}>
          <h1 style={{ margin: 0 }}>Question integrity</h1>
          <div className="row" style={{ gap: 6 }} role="radiogroup" aria-label="Time range">
            {RANGES.map((r) => <button key={r.id} type="button" role="radio" aria-checked={range === r.id} className={`btn btn-sm${range === r.id ? ' btn-primary' : ''}`} onClick={() => setRange(r.id)}>{r.label}</button>)}
          </div>
        </div>
        <p style={{ margin: 0, opacity: 0.75 }} title="Counts come from each student's question screen. Click a student to see each event.">Leaves, skips, too-fast answers and slow-down breaks for each student. Click a row for the details.</p>
        <table className="table" style={{ width: '100%' }}>
          <thead>
            <tr><th style={{ textAlign: 'left' }}>Student</th>{KINDS.map((k) => <th key={k.label} title={k.tip}>{k.label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(({ st, events, counts }) => (
              <Fragment key={st.id}>
                <tr onClick={() => setOpen(open === st.id ? null : st.id)} style={{ cursor: 'pointer' }}>
                  <td>{st.name}</td>
                  {counts.map((n, i) => <td key={i} style={{ textAlign: 'center', fontWeight: n ? 700 : 400, opacity: n ? 1 : 0.45 }}>{n}</td>)}
                </tr>
                {open === st.id && (
                  <tr>
                    <td colSpan={KINDS.length + 1}>
                      {events.length === 0 ? <em>Nothing in this time range.</em> : (
                        <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 280, overflow: 'auto' }}>
                          {[...events].reverse().map((e, i) => (
                            <li key={i}>{new Date(e.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}: {KIND_WORDS[e.kind]}{e.game ? ` in ${e.game}` : ''}{e.prompt ? `: "${e.prompt.slice(0, 90)}"` : ''}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
