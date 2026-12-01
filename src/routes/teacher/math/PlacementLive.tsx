import { useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import { readCode, writeCode } from '../../../lib/assessmentCodes';
import { useScreenFrames, type ScreenFrame } from '../../../lib/screenShare';
import './mathCurriculum.css';
import { useStore } from '../../../store/store';
import type { SavedPlacement } from '../../student/PlacementTask';
import { MAX_ITEMS, MAX_THETA, MIN_THETA, SUPPORT_LABELS, levelLabel, placementOwner, result, topicAt, type LiveScreen, type PlacementBank, type PlacementItem, type PlacementSession } from '../../../lib/mathPlacement';

// Build Queue 784: the teacher's live view while one student takes the Math
// check-in. Top: a bar with the student's name, questions answered, accuracy
// so far, and the grade equivalent the answers point to (on the curriculum's
// grade scale, with the Common Core standard at that level). Under it, a log
// of every answer, newest first (flip to oldest first), with the question,
// the right answer, a check or an X, the time, and what the check-in did
// next (harder, easier, which skill). The student's device saves after every
// answer; this view reads that row every 2 seconds.

const POLL_MS = 2000;

function clock(iso?: string) {
  return iso ? new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '';
}

// Build Queue 787: a small copy of the student's screen, top right: the
// question as they see it, what they picked or typed, whether the answers are
// still locked, which tools are open, and their pen drawing.
function MiniScreen({ live, item, finished, frame }: { live?: LiveScreen; item?: PlacementItem | null; finished: boolean; frame: ScreenFrame | null }) {
  const stale = live ? Date.now() - Date.parse(live.at) > 20000 : true;
  const [big, setBig] = useState(false);
  // Build Queue 791: a real picture of their screen when it is coming in; the rebuilt copy below only while it is not
  const fresh = frame && Date.now() - Date.parse(frame.at) < 12000;
  if (fresh && !finished) {
    return (
      <aside className="pl-mini pl-mini-shot" aria-label="The student's screen">
        <div className="pl-mini-head"><strong>Their screen</strong><span className="mc-meta">live picture, {new Date(frame.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}</span></div>
        <button type="button" className="pl-shot-btn" onClick={() => setBig(true)} title="Make it bigger"><img src={frame.img} alt="A live picture of the student's screen" /></button>
        <div className="pl-mini-tools"><span className="mc-meta">Tools open:</span> {live?.tools?.length ? live.tools.map((t) => <span key={t} className="mc-chip">{SUPPORT_LABELS[t as keyof typeof SUPPORT_LABELS] ?? t}</span>) : <span className="mc-meta">none</span>}</div>
        {big && (
          <div className="mc-modal-back" onClick={() => setBig(false)}>
            <img src={frame.img} alt="A live picture of the student's screen" className="pl-shot-big" />
          </div>
        )}
      </aside>
    );
  }
  return (
    <aside className="pl-mini" aria-label="The student's screen">
      <div className="pl-mini-head">
        <strong>Their screen</strong>
        <span className="mc-meta">{finished ? 'finished' : !live ? 'waiting' : stale ? `last seen ${new Date(live.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : 'live'}</span>
      </div>
      <div className="pl-mini-screen">
        {finished ? <p className="pl-mini-q">All done!</p> : !item ? <p className="pl-mini-q mc-meta">Nothing on screen yet.</p> : (
          <>
            {live?.paused && <div className="pl-mini-flag">On a break</div>}
            {item.image && <img src={item.image} alt="" className="pl-mini-img" />}
            <p className="pl-mini-q">{item.prompt}</p>
            {item.kind === 'mc' && item.choices ? (
              <div className="pl-mini-choices">
                {item.choices.map((c) => <span key={c} className={live?.value === c ? 'picked' : ''}>{c}</span>)}
              </div>
            ) : (
              <div className="pl-mini-typed">{live?.value || <span className="mc-meta">no answer typed yet</span>}</div>
            )}
            {live?.locked && <div className="pl-mini-flag lock">Answers locked while reading</div>}
          </>
        )}
      </div>
      <div className="pl-mini-tools">
        <span className="mc-meta">Tools open:</span> {live?.tools?.length ? live.tools.map((t) => <span key={t} className="mc-chip">{SUPPORT_LABELS[t as keyof typeof SUPPORT_LABELS] ?? t}</span>) : <span className="mc-meta">none</span>}
      </div>
      {live?.ink && <img src={live.ink} alt="Their pen drawing" className="pl-mini-ink" />}
    </aside>
  );
}

export default function PlacementLive({ bank, studentId, code, onClose }: { bank: PlacementBank; studentId: string; code?: string; onClose: () => void }) {
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const owner = placementOwner(studentId);
  const storeLook = useStore((s) => s.styleLooks.find((r) => r.ownerId === owner)?.look) as SavedPlacement | undefined;
  const [polled, setPolled] = useState<SavedPlacement | null>(null);
  const [newestFirst, setNewestFirst] = useState(true);
  const [lastSeen, setLastSeen] = useState<Date | null>(null);
  const [launchedAt] = useState(() => new Date().toISOString());
  const frame = useScreenFrames(studentId);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let alive = true;
    const read = async () => {
      const { data } = await supabase.from('style_looks').select('look').eq('owner_id', owner).maybeSingle();
      if (!alive) return;
      if (data) setPolled(data.look as SavedPlacement);
      setLastSeen(new Date());
    };
    read();
    const t = window.setInterval(read, POLL_MS);
    return () => { alive = false; window.clearInterval(t); };
  }, [owner]);

  const look = (polled ?? storeLook ?? {}) as SavedPlacement & { live?: LiveScreen };
  // The session to show: the one in progress, or the one finished since this view opened.
  const session: PlacementSession | null = useMemo(() => {
    if (look.current) return look.current;
    const last = look.sessions?.[look.sessions.length - 1];
    return last && (last.finishedAt ?? '') >= launchedAt ? last : null;
  }, [look, launchedAt]);

  const byId = useMemo(() => new Map(bank.items.map((i) => [i.id, i])), [bank]);
  const topicById = useMemo(() => new Map(bank.topics.map((t) => [t.id, t])), [bank]);
  const answers = session?.answers ?? [];
  const n = answers.length;
  const right = answers.filter((a) => a.correct).length;
  const r = session && n ? result(bank, session) : null;
  const at = r ? topicAt(bank, r.level) : null;
  const current = session?.currentId ? byId.get(session.currentId) : null;

  // what the check-in did after each answer
  const nextNote = (i: number): string => {
    const a = answers[i];
    const nextId = i + 1 < n ? answers[i + 1].id : session?.currentId;
    const nextItem = nextId ? byId.get(nextId) : null;
    const lead = a.skipped ? 'Said "I don\'t know yet", so the next question is easier' : a.correct ? 'Correct, so the next question is harder' : 'Not yet, so the next question is easier';
    if (!nextItem) return session?.finishedAt && i === n - 1 ? `${a.correct ? 'Correct' : 'Not yet'}. The check-in has settled and ended here.` : `${lead}.`;
    const t = topicById.get(nextItem.topic);
    const thetaAfter = i + 1 < n ? answers[i + 1].thetaBefore : session!.theta;
    const edge = thetaAfter >= MAX_THETA - 0.001 ? ' (at the top of the scale)' : thetaAfter <= MIN_THETA + 0.001 ? ' (at the bottom of the scale)' : '';
    const prevStep = i > 0 ? Math.abs(a.thetaBefore - answers[i - 1].thetaBefore) : 0.6;
    const narrowing = edge || (Math.abs(thetaAfter - a.thetaBefore) < prevStep - 0.01 ? ' (a smaller step: the level is narrowing in)' : '');
    if (edge && (a.correct ? thetaAfter >= MAX_THETA - 0.001 : thetaAfter <= MIN_THETA + 0.001)) {
      const where = a.correct ? 'the top' : 'the bottom';
      return `${a.correct ? 'Correct' : a.skipped ? 'Said "I don\'t know yet"' : 'Not yet'}. The check-in is already at ${where} of its scale, so it checks another topic there: ${t?.title ?? nextItem.topic} (${nextItem.std}), about ${levelLabel(nextItem.diff)}.`;
    }
    return `${lead}: ${t?.title ?? nextItem.topic} (${nextItem.std}), about ${levelLabel(nextItem.diff)}${narrowing}.`;
  };

  const rows = answers.map((a, i) => ({ a, i })).filter(({ a }) => byId.has(a.id));
  if (newestFirst) rows.reverse();

  return (
    <div className="pl-live">
      <div className="pl-bar">
        <div className="pl-stat pl-name"><span className="pl-k">Student</span><strong>{student?.name ?? 'Student'}</strong></div>
        <div className="pl-stat"><span className="pl-k">Questions answered</span><strong>{n}/{session?.maxItems ?? MAX_ITEMS}</strong></div>
        <div className="pl-stat"><span className="pl-k">Accuracy</span><strong>{n ? `${Math.round((right / n) * 100)}%` : 'none yet'}</strong></div>
        <div className="pl-stat pl-grade">
          <span className="pl-k">Grade equivalent</span>
          <strong>{r ? `${r.level.toFixed(1)}, ${r.levelLabel}` : 'starts at 5.0'}</strong>
          {at && <span className="pl-sub">Working near {at.std.slice(0, 2).join(', ')}: {at.title}</span>}
        </div>
        <div className="pl-status">
          <span className={`pl-dot ${session && !session.finishedAt ? 'on' : ''}`} aria-hidden />
          {session?.finishedAt ? 'Finished' : session ? 'Live' : 'Waiting for the student to start'}
          {lastSeen && <span className="pl-sub">Updated {clock(lastSeen.toISOString())}</span>}
          <button type="button" className="btn btn-sm" onClick={onClose}>Close live view</button>
        </div>
      </div>

      <div className="pl-body">
      <div className="pl-main">
      {(() => {
        // Build Queue 789: the break the student picked, and the timer she sets for it
        const live = look.live;
        if (live?.onBreak) {
          const left = Math.max(0, Date.parse(live.onBreak.endsAt) - Date.now());
          return <p className="pl-break on">On a break: <strong>{live.onBreak.choice}</strong>, about {Math.ceil(left / 60000)} min left. The test picks up at the next question when the timer rings.</p>;
        }
        if (!live?.breakChoice) return null;
        if (live.breakChoice === 'choosing') return <p className="pl-break">Break time: {student?.name ?? 'The student'} is choosing a break...</p>;
        const setTimer = async (minutes: number) => {
          if (!code) return;
          const latest = await readCode(code);
          if (latest) writeCode({ ...latest, break: { title: live.breakChoice!, minutes, setAt: new Date().toISOString() } });
        };
        return (
          <div className="pl-break ask">
            <span><strong>{student?.name ?? 'The student'}</strong> picked <strong>{live.breakChoice}</strong> for a break. How long?</span>
            <div className="pl-break-btns">
              {[3, 4, 5, 6, 7, 8, 9, 10].map((m) => <button key={m} type="button" className="btn btn-sm" onClick={() => setTimer(m)}>{m} min</button>)}
              <button type="button" className="btn btn-sm" onClick={() => setTimer(0)} title="Close the break board and keep going">No break now</button>
            </div>
          </div>
        );
      })()}
      {current && !session?.finishedAt && (
        <p className="pl-now"><strong>On screen now:</strong> {current.prompt} <span className="mc-meta">({topicById.get(current.topic)?.title}, {current.std})</span></p>
      )}

      <div className="pl-log-head">
        <h3>Answer log</h3>
        <button type="button" className="btn btn-sm" onClick={() => setNewestFirst((v) => !v)} title="Flip the order of the questions">
          {newestFirst ? 'Newest first' : 'Oldest first'} (flip)
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="mc-sub">No answers yet. Rows appear here as the student answers.</p>
      ) : (
        <table className="mp-table pl-table">
          <thead>
            <tr><th>#</th><th>Question</th><th>Correct answer</th><th></th><th>Time</th><th>What happens next</th></tr>
          </thead>
          <tbody>
            {rows.map(({ a, i }) => {
              const it = byId.get(a.id)!;
              return (
                <tr key={a.id + i} className={i === n - 1 ? 'pl-latest' : ''}>
                  <td>{i + 1}</td>
                  <td className="mp-q">
                    {it.prompt}
                    <div className="mc-meta">{topicById.get(it.topic)?.title}, {it.std}. {it.source.label}</div>
                    <div className="mc-meta">Their answer: {a.skipped ? "I don't know yet" : a.given}</div>
                  </td>
                  <td>{it.answer}</td>
                  <td><span className={`pl-mark ${a.correct ? 'ok' : 'no'}`} aria-label={a.correct ? 'Correct' : 'Incorrect'}>{a.correct ? '✓' : '✗'}</span></td>
                  <td>{clock(a.at)}<div className="mc-meta">{Math.round(a.ms / 1000)}s</div></td>
                  <td className="pl-next">{nextNote(i)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      </div>
      <MiniScreen live={look.live} item={byId.get(look.live?.currentId ?? '') ?? current} finished={!!session?.finishedAt} frame={frame} />
      </div>
    </div>
  );
}
