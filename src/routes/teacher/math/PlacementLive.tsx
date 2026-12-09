import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../../../lib/supabaseClient';
import { readCode, writeCode } from '../../../lib/assessmentCodes';
import { useScreenFrames, type ScreenFrame } from '../../../lib/screenShare';
import { usePresence } from '../../../lib/assessmentPresence';
import { strokePath, useControlSender, type LiveControl, type Stroke } from '../../../lib/liveControl';
import { CheckInSettingsForm, fullSettings } from './CheckInSettingsForm';
import './mathCurriculum.css';
import { useStore } from '../../../store/store';
import type { SavedPlacement } from '../../student/PlacementTask';
import { breakLengths, MAX_ITEMS, MAX_THETA, MIN_THETA, SUPPORT_LABELS, levelLabel, placementOwner, result, topicAt, type CheckInSettings, type LiveScreen, type PlacementBank, type PlacementItem, type PlacementSession } from '../../../lib/mathPlacement';

// Build Queue 784: the teacher's live view while one student takes the Math
// assessment. Top: a bar with the student's name, questions answered, accuracy
// so far, and the grade equivalent the answers point to (on the curriculum's
// grade scale, with the Common Core standard at that level). Under it, a log
// of every answer, newest first (flip to oldest first), with the question,
// the right answer, a check or an X, the time, and what the assessment did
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

// Build Queue 806 (her words: "my live view also needs to be able to freeze and control the student screen, draw on
// it, etc."): the live picture of their screen, with Freeze, Draw (her lines show on their screen right away) and
// Control (her click on the picture is a tap on their screen).
type Mode = 'watch' | 'draw' | 'control';
const INKS = ['#6d5bd0', '#e0442e', '#1d6fe0', '#1f8a4c'];

export function ScreenControl({ frame, frozen, setFrozen, strokes, setStrokes, setDraft, onTap, fallback, note = '', setNote }: {
  frame: ScreenFrame | null; frozen: boolean; setFrozen: (v: boolean) => void; strokes: Stroke[]; setStrokes: (s: Stroke[]) => void; setDraft: (s: Stroke | null) => void;
  note?: string; setNote?: (v: string) => void;
  onTap: (x: number, y: number) => void; fallback: React.ReactNode;
}) {
  const [mode, setMode] = useState<Mode>('watch');
  const [ink, setInk] = useState(INKS[0]);
  const [big, setBig] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const drawing = useRef<Stroke | null>(null);
  const [live, setLive] = useState<Stroke | null>(null);
  const fresh = frame && Date.now() - Date.parse(frame.at) < 12000;
  const w = frame?.w ?? 1024, h = frame?.h ?? 768;
  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const down = (e: React.PointerEvent) => {
    if (mode === 'control') { const [x, y] = at(e); onTap(x, y); return; }
    if (mode !== 'draw') return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drawing.current = { c: ink, w: 5, p: at(e) };
    setLive(drawing.current);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    drawing.current = { ...drawing.current, p: [...drawing.current.p, ...at(e)] };
    setLive(drawing.current);
  };
  const up = () => {
    if (!drawing.current) return;
    const s = drawing.current;
    drawing.current = null;
    setLive(null);
    setStrokes([...strokes, s.p.length === 2 ? { ...s, p: [...s.p, s.p[0] + 0.001, s.p[1]] } : s]);
  };
  // a long line goes out while it is drawn too, every few points
  useEffect(() => {
    if (live && live.p.length % 8 === 0) setDraft(live);
    if (!live) setDraft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.p.length]);
  const shown = live ? [...strokes, live] : strokes;
  return (
    <aside className={`pl-control ${big ? 'big' : ''}`} aria-label="The student's screen">
      <div className="pl-mini-head">
        <strong>Their screen</strong>
        <span className="mc-meta">{fresh ? `live picture, ${new Date(frame!.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })}` : 'waiting for a picture'}</span>
      </div>
      <div className="pl-control-bar" role="toolbar" aria-label="Screen controls">
        <button type="button" className={`btn btn-sm ${frozen ? 'btn-primary' : ''}`} onClick={() => setFrozen(!frozen)} title="Stops their screen from taking taps and tells them to look up at you">
          {frozen ? 'Unfreeze' : 'Freeze screen'}
        </button>
        <span className="pl-seg" role="group" aria-label="What a click on the picture does">
          {([['watch', 'Watch'], ['draw', 'Draw'], ['control', 'Control']] as [Mode, string][]).map(([m, l]) => (
            <button key={m} type="button" className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}
              title={m === 'draw' ? 'Draw on the picture; it shows on their screen' : m === 'control' ? 'Click the picture to tap that spot on their screen' : 'Just watch'}>{l}</button>
          ))}
        </span>
        {mode === 'draw' && INKS.map((c) => <button key={c} type="button" className={`pl-ink ${ink === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setInk(c)} aria-label="Pen color" title="Pen color" />)}
        <button type="button" className="btn btn-sm" disabled={!strokes.length} onClick={() => setStrokes(strokes.slice(0, -1))} title="Take back the last line">Undo</button>
        <button type="button" className="btn btn-sm" disabled={!strokes.length} onClick={() => setStrokes([])} title="Clear your drawing from their screen">Clear</button>
        <button type="button" className="btn btn-sm" onClick={() => setBig(!big)}>{big ? 'Smaller' : 'Bigger'}</button>
      </div>
      {/* Build Queue 892: a note of her own on their frozen screen (it changes there as she types, and is read aloud) */}
      {setNote && (
        <div className="pl-freeze-note">
          <input type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)}
            placeholder={frozen ? 'Note on their frozen screen (optional)' : 'Note to show when you freeze (optional)'}
            aria-label="Note on their frozen screen" title="Shows on their screen under 'Your teacher paused your screen' while it is frozen, and is read aloud" />
          {note && <button type="button" className="btn btn-sm" onClick={() => setNote('')} title="Take the note off">Clear note</button>}
          {!frozen && note && <button type="button" className="btn btn-sm btn-primary" onClick={() => setFrozen(true)}>Freeze with this note</button>}
        </div>
      )}
      {fresh ? (
        <div className={`pl-shot-box mode-${mode}`} ref={box} style={{ aspectRatio: `${w} / ${h}` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <img src={frame!.img} alt="A live picture of the student's screen" draggable={false} />
          <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
            {shown.map((s, i) => <path key={i} d={strokePath(s, w, h)} stroke={s.c} strokeWidth={s.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
          </svg>
          {frozen && <span className="pl-frozen-tag">Frozen</span>}
        </div>
      ) : fallback}
    </aside>
  );
}

/** Build Queue 884: what a tab in the several-students launcher shows for this student */
export interface LiveStatus { answered: number; max: number; right: number; state: 'waiting' | 'live' | 'finished'; away: boolean; onBreak: boolean }

export default function PlacementLive({ bank, studentId, code, onClose, startSettings, onSettings, onStatus, closeLabel = 'Close live view' }: { bank: PlacementBank; studentId: string; code?: string; onClose: () => void; startSettings?: CheckInSettings; onSettings?: (s: CheckInSettings) => void; onStatus?: (s: LiveStatus) => void; closeLabel?: string }) {
  const student = useStore((s) => s.students.find((x) => x.id === studentId));
  const owner = placementOwner(studentId);
  const storeLook = useStore((s) => s.styleLooks.find((r) => r.ownerId === owner)?.look) as SavedPlacement | undefined;
  const [polled, setPolled] = useState<SavedPlacement | null>(null);
  const [newestFirst, setNewestFirst] = useState(true);
  const [lastSeen, setLastSeen] = useState<Date | null>(null);
  const [launchedAt] = useState(() => new Date().toISOString());
  const frame = useScreenFrames(studentId);
  // Build Queue 804 and 806: settings, freeze, drawing and taps go to their screen as soon as they change
  const [settings, setSettingsState] = useState<CheckInSettings>(() => fullSettings(startSettings));
  const [frozen, setFrozen] = useState(false);
  const [note, setNote] = useState('');
  const [allowLeave, setAllowLeave] = useState(false); // Build Queue 893
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [tap, setTap] = useState<LiveControl['tap']>();
  const [draft, setDraft] = useState<Stroke | null>(null);
  useEffect(() => {
    if (startSettings || !code) return;
    readCode(code).then((c) => { if (c?.settings) setSettingsState(fullSettings(c.settings)); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  const ctl = useMemo<LiveControl>(() => ({ frozen, note: note.trim() || undefined, allowLeave, strokes: draft ? [...strokes, draft] : strokes, settings, tap, at: new Date().toISOString() }), [frozen, note, allowLeave, strokes, draft, settings, tap]);
  useControlSender(studentId, ctl);
  const changeSettings = async (n: CheckInSettings) => {
    setSettingsState(n);
    onSettings?.(n);
    if (!code) return;
    const latest = await readCode(code);
    if (latest) writeCode({ ...latest, settings: n }); // a reload of their test keeps the new settings
  };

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
  const [, setTick] = useState(0);
  const breakEnds = look.live?.onBreak ? Date.parse(look.live.onBreak.endsAt) : 0;
  useEffect(() => {
    if (!breakEnds) return;
    const t = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(t);
  }, [breakEnds]);
  // Build Queue 830: where the student is, when it is not the assessment
  const here = usePresence(studentId);
  const hereAge = here ? Date.now() - Date.parse(here.at) : Infinity;
  const away: string | null = !look.current ? null
    : here && hereAge < 12000 && !here.visible ? `Left the dashboard: they are in another app or website (since ${clock(here.at)}).`
    : here && hereAge >= 12000 ? `Not on the dashboard: nothing from their iPad since ${clock(here.at)}. They may have left the site, closed it, or lost the internet.`
    : here && here.route !== '/student/assessments' ? (look.live?.onBreak ? `On break on the dashboard: ${here.place}.` : `On the dashboard but not in the assessment: ${here.place}.`)
    : null;
  const breakLeft = breakEnds && breakEnds > Date.now() ? Math.ceil((breakEnds - Date.now()) / 1000) : null;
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

  const liveState: LiveStatus['state'] = session?.finishedAt ? 'finished' : session ? 'live' : 'waiting';
  const maxItems = session?.maxItems ?? MAX_ITEMS;
  const onBreak = !!look.live?.onBreak || !!look.live?.breakChoice;
  useEffect(() => {
    onStatus?.({ answered: n, max: maxItems, right, state: liveState, away: !!away, onBreak });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, maxItems, right, liveState, !!away, onBreak]);

  // what the assessment did after each answer
  const nextNote = (i: number): string => {
    const a = answers[i];
    const nextId = i + 1 < n ? answers[i + 1].id : session?.currentId;
    const nextItem = nextId ? byId.get(nextId) : null;
    const lead = a.skipped ? 'Said "I don\'t know yet", so the next question is easier' : a.correct ? 'Correct, so the next question is harder' : 'Not yet, so the next question is easier';
    if (!nextItem) return session?.finishedAt && i === n - 1 ? `${a.correct ? 'Correct' : 'Not yet'}. That was the last question, so the assessment ended.` : `${lead}.`;
    const t = topicById.get(nextItem.topic);
    const thetaAfter = i + 1 < n ? answers[i + 1].thetaBefore : session!.theta;
    const edge = thetaAfter >= MAX_THETA - 0.001 ? ' (at the top of the scale)' : thetaAfter <= MIN_THETA + 0.001 ? ' (at the bottom of the scale)' : '';
    const prevStep = i > 0 ? Math.abs(a.thetaBefore - answers[i - 1].thetaBefore) : 0.6;
    const narrowing = edge || (Math.abs(thetaAfter - a.thetaBefore) < prevStep - 0.01 ? ' (a smaller step: the level is narrowing in)' : '');
    if (edge && (a.correct ? thetaAfter >= MAX_THETA - 0.001 : thetaAfter <= MIN_THETA + 0.001)) {
      const where = a.correct ? 'the top' : 'the bottom';
      return `${a.correct ? 'Correct' : a.skipped ? 'Said "I don\'t know yet"' : 'Not yet'}. The assessment is already at ${where} of its scale, so it checks another topic there: ${t?.title ?? nextItem.topic} (${nextItem.std}), about ${levelLabel(nextItem.diff)}.`;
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
          <strong>{r ? `${r.level.toFixed(1)}, ${r.levelLabel}` : `starts at ${(session?.startTheta ?? 5).toFixed(1)}`}</strong>
          {at && <span className="pl-sub">Working near {at.std.slice(0, 2).join(', ')}: {at.title}</span>}
        </div>
        <div className="pl-status">
          <span className={`pl-dot ${session && !session.finishedAt ? 'on' : ''}`} aria-hidden />
          {session?.finishedAt ? 'Finished' : session ? 'Live' : 'Waiting for the student to start'}
          {/* Build Queue 829: the break countdown, beside Live */}
          {breakLeft !== null && <span className="pl-break-clock" aria-live="off" title="Break time left">Break {Math.floor(breakLeft / 60)}:{String(breakLeft % 60).padStart(2, '0')}</span>}
          {lastSeen && <span className="pl-sub">Updated {clock(lastSeen.toISOString())}</span>}
          {session && !session.finishedAt && (
            <button type="button" className={`btn btn-sm ${allowLeave ? 'btn-primary' : ''}`} onClick={() => setAllowLeave((v) => !v)}
              title={allowLeave ? 'They can leave now (main menu and Leave for now are back). Click to keep them in the test again.' : 'Students can not leave until they answer every question. Click to let this student leave early.'}>
              {allowLeave ? 'Leaving allowed' : 'Let them leave'}
            </button>
          )}
          <button type="button" className="btn btn-sm" onClick={onClose}>{closeLabel}</button>
        </div>
      </div>

      {away && <p className={`pl-away ${look.live?.onBreak && here?.visible && hereAge < 12000 ? 'brk' : ''}`} role="status">{away}</p>}
      <div className="pl-body">
      <div className="pl-main">
      {(() => {
        // Build Queue 789: the break the student picked, and the timer she sets for it
        const live = look.live;
        if (live?.onBreak) {
          const left = Math.max(0, Date.parse(live.onBreak.endsAt) - Date.now());
          return <p className="pl-break on">On a break: <strong>{live.onBreak.choice}</strong>, {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, '0')} left. The test picks up at the next question when the timer rings.</p>;
        }
        if (!live?.breakChoice) return null;
        // Build Queue 885 (her words: "breaks are default 3 mins and start on launch without me clicking"): the break
        // length is set before the test, so the break starts by itself; nothing for her to approve here
        const lens = breakLengths(settings);
        const howLong = lens.length > 1 ? `they pick ${lens.slice(0, -1).join(', ')} or ${lens[lens.length - 1]} minutes` : `${lens[0]} ${lens[0] === 1 ? 'minute' : 'minutes'}`;
        if (live.breakChoice === 'choosing') return <p className="pl-break">Break time: {student?.name ?? 'The student'} is choosing a break ({howLong}, it starts by itself)...</p>;
        return <p className="pl-break">{student?.name ?? 'The student'} picked <strong>{live.breakChoice}</strong> for a break ({howLong}). It starts by itself.</p>;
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
                    {/* Build Queue 835 */}
                    <div className="mc-meta">Tools used: {a.tools === undefined ? 'not recorded' : a.tools.length ? a.tools.map((t) => SUPPORT_LABELS[t as keyof typeof SUPPORT_LABELS] ?? t).join(', ') : 'none'}</div>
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
      <div className="pl-side">
        <ScreenControl
          frame={session?.finishedAt ? null : frame}
          frozen={frozen}
          setFrozen={setFrozen}
          note={note}
          setNote={setNote}
          strokes={strokes}
          setStrokes={setStrokes}
          setDraft={setDraft}
          onTap={(x, y) => setTap({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, x, y })}
          fallback={<MiniScreen live={look.live} item={byId.get(look.live?.currentId ?? '') ?? current} finished={!!session?.finishedAt} frame={null} />}
        />
        <details className="pl-settings pl-live-settings" open>
          <summary>Test settings <span className="mc-meta">(changes reach their screen right away)</span></summary>
          <CheckInSettingsForm settings={settings} onChange={changeSettings} answered={n} />
        </details>
      </div>
      </div>
    </div>
  );
}
