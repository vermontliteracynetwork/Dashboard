import { useState } from 'react';
import { useStore } from '../../store/store';
import { addBreak, removeBreak, useBreaks, breakAt } from '../../lib/schoolBreaks';
import { giveGift, GIFT_INFO, type GiftKind } from '../../lib/gifts';

// Build Queue 992 (her words: "allow me to set break periods where the default should be play mode and students can
// turn to learn mode to earn money", "set dates for all students"): her break periods for the whole class.
const fmt = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// a date and time typed on her laptop, read in the school's time zone offset of that moment (Eastern)
const toIso = (local: string) => new Date(local).toISOString();

export function BreaksPanel() {
  const breaks = useBreaks();
  const now = breakAt(new Date(), breaks);
  const [label, setLabel] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const ok = label.trim() && start && end && Date.parse(end) > Date.parse(start);
  return (
    <section className="content-well stack" aria-labelledby="breaks-h">
      <div className="row space-between" style={{ alignItems: 'baseline' }}>
        <h2 id="breaks-h" style={{ margin: 0 }}>Break periods</h2>
        <small title="School time is Monday to Friday, 9am to 3pm: Learn mode is required unless a student reaches the Daily Goal (30 right answers) or you turn on Play. During a break, games start in Play mode for the whole class and students can switch to Learn mode to earn. Play mode never earns money.">
          {now ? `On break now: ${now.label}` : 'No break right now'} ⓘ
        </small>
      </div>
      {breaks.length ? (
        <table className="t-table">
          <thead><tr><th>Break</th><th>Starts</th><th>Ends</th><th /></tr></thead>
          <tbody>
            {breaks.map((b) => (
              <tr key={b.id}>
                <td>{b.label}</td><td>{fmt(b.start)}</td><td>{fmt(b.end)}</td>
                <td><button type="button" className="btn btn-sm" onClick={() => { if (window.confirm(`Remove ${b.label}?`)) removeBreak(b.id); }}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted" style={{ margin: 0 }}>No breaks set.</p>}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
        <label className="stack" style={{ gap: 2 }}>Name<input className="input" value={label} placeholder="Spring break" onChange={(e) => setLabel(e.target.value)} /></label>
        <label className="stack" style={{ gap: 2 }}>Starts<input className="input" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="stack" style={{ gap: 2 }}>Ends<input className="input" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <button type="button" className="btn btn-primary" disabled={!ok} title={ok ? undefined : 'Give the break a name, a start and an end after the start.'}
          onClick={() => { addBreak({ label: label.trim(), start: toIso(start), end: toIso(end) }); setLabel(''); setStart(''); setEnd(''); }}>Add break</button>
      </div>
    </section>
  );
}

// Build Queue 996 (her words: "if i "gift" them something like i am doing with the streak freezes"): give a Streak Freeze
// or a Skip Pass to one student or everyone. The student's Computer plays a celebration and the gift goes to the
// Inventory in the Marketplace.
export function GiftPanel() {
  const students = useStore((s) => s.students);
  const [kind, setKind] = useState<GiftKind>('freeze');
  const [who, setWho] = useState<string>('all');
  const [n, setN] = useState(1);
  const [done, setDone] = useState<string | null>(null);
  const send = () => {
    const list = who === 'all' ? students : students.filter((s) => s.id === who);
    list.forEach((s) => giveGift(s.id, kind, n));
    setDone(`Sent ${n} ${n === 1 ? GIFT_INFO[kind].one : GIFT_INFO[kind].many} to ${who === 'all' ? 'every student' : list[0]?.name ?? 'the student'}.`);
  };
  return (
    <section className="content-well stack" aria-labelledby="gifts-h">
      <div className="row space-between" style={{ alignItems: 'baseline' }}>
        <h2 id="gifts-h" style={{ margin: 0 }}>Send a gift</h2>
        <small title="The gift is added right away. The next time the student opens their Computer it pops up with a celebration, then flies into the Marketplace, where they can see it in their Inventory.">How gifts work ⓘ</small>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
        <label className="stack" style={{ gap: 2 }}>Gift
          <select className="input" value={kind} onChange={(e) => setKind(e.target.value as GiftKind)}>
            <option value="freeze">Streak Freeze</option>
            <option value="skip">Skip Pass</option>
          </select>
        </label>
        <label className="stack" style={{ gap: 2 }}>How many
          <input className="input" type="number" min={1} max={10} value={n} onChange={(e) => setN(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} style={{ width: 80 }} />
        </label>
        <label className="stack" style={{ gap: 2 }}>To
          <select className="input" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all">Every student</option>
            {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn btn-primary" onClick={send}>Send gift</button>
      </div>
      {done && <p role="status" style={{ margin: 0 }}>{done}</p>}
    </section>
  );
}
