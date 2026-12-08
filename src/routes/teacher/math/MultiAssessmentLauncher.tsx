import { useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured } from '../../../lib/supabaseClient';
import { newCode, readCode, writeCode, type AssessmentCode } from '../../../lib/assessmentCodes';
import { type CheckInSettings, type PlacementBank } from '../../../lib/mathPlacement';
import { useStore } from '../../../store/store';
import { CheckInSettingsForm, fullSettings, rememberSettings, rememberedSettings } from './CheckInSettingsForm';
import PlacementLive, { type LiveStatus } from './PlacementLive';

// Build Queue 884 (her words: "on math tab, allow me to administer assessments to more than one student at once. i
// want live views of both that i can toggle between. allow me to customize settings for each student specifically"):
// Launch assessment now holds any number of students. Each one is a "seat" with its own settings and its own join code
// (kept for that student when she picks who it is for). Start them one at a time or all at once; each started student
// gets a tab with their full live view (784 to 840), and she flips between the tabs. Every live view stays running
// behind its tab, so freeze, drawing, break timers and settings changes keep working for everyone.

interface Seat {
  key: string;
  studentId: string; // '' = anyone with the code
  settings: CheckInSettings;
  code: AssessmentCode | null;
  live: boolean;
}

const SEATS_STORE = 'mp-launch-seats-v1'; // survives a refresh or going back to Math Curriculum, for today's tests

const newSeat = (settings: CheckInSettings, studentId = ''): Seat => ({ key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, studentId, settings, code: null, live: false });

function loadSeats(): Seat[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(SEATS_STORE) ?? 'null') as Seat[] | null;
    if (Array.isArray(v) && v.length) return v.map((s) => ({ ...s, settings: fullSettings(s.settings) }));
  } catch { /* private mode */ }
  return [newSeat(rememberedSettings())];
}

export default function MultiAssessmentLauncher({ bank, onClose }: { bank: PlacementBank; onClose?: () => void }) {
  const students = useStore((s) => s.students);
  const [seats, setSeats] = useState<Seat[]>(loadSeats);
  const [tab, setTab] = useState<string>('setup');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState<Record<string, LiveStatus>>({});
  const seatsRef = useRef(seats);
  seatsRef.current = seats;

  useEffect(() => { try { sessionStorage.setItem(SEATS_STORE, JSON.stringify(seats)); } catch { /* private mode */ } }, [seats]);

  const patch = (key: string, p: Partial<Seat>) => setSeats((all) => all.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const nameOf = (id?: string) => students.find((x) => x.id === id)?.name;
  const seatName = (s: Seat, i: number) => s.code?.joined?.name ?? nameOf(s.studentId) ?? `Student ${i + 1}`;

  // who joined each open code (the student's iPad writes it)
  const openCodes = seats.filter((s) => s.code?.status === 'open').map((s) => s.code!.code).join(',');
  useEffect(() => {
    if (!openCodes) return;
    const t = window.setInterval(async () => {
      for (const s of seatsRef.current) {
        if (s.code?.status !== 'open') continue;
        const now = await readCode(s.code.code);
        if (now && (now.joined?.studentId !== s.code.joined?.studentId || now.status !== s.code.status)) patch(s.key, { code: now });
      }
    }, 1500);
    return () => window.clearInterval(t);
  }, [openCodes]);

  const makeCode = async (s: Seat) => {
    setBusy(s.key);
    setErr('');
    try { patch(s.key, { code: await newCode(s.settings, s.studentId || undefined) }); } catch { setErr('Could not make a code. Check the internet connection and try again.'); }
    setBusy(null);
  };
  const makeAll = async () => { for (const s of seatsRef.current) if (!s.code) await makeCode(s); };

  const setSeatSettings = (s: Seat, n: CheckInSettings) => {
    patch(s.key, { settings: n });
    rememberSettings(n);
    if (s.code && s.code.status === 'open') writeCode({ ...s.code, settings: n });
  };
  const sameForAll = (from: Seat) => setSeats((all) => all.map((s) => {
    if (s.live || s.key === from.key) return s;
    if (s.code?.status === 'open') writeCode({ ...s.code, settings: from.settings });
    return { ...s, settings: from.settings, code: s.code ? { ...s.code, settings: from.settings } : null };
  }));

  const start = async (s: Seat) => {
    if (!s.code?.joined) return;
    const latest = (await readCode(s.code.code)) ?? s.code;
    const started: AssessmentCode = { ...latest, status: 'started', startedAt: new Date().toISOString(), settings: s.settings };
    writeCode(started);
    patch(s.key, { code: started, live: true });
    setTab(s.key);
  };
  const startAllJoined = async () => {
    const ready = seatsRef.current.filter((s) => s.code?.status === 'open' && s.code.joined);
    for (const s of ready) await start(s);
    if (ready.length) setTab(ready[0].key);
  };

  const remove = (s: Seat) => {
    if (s.code && s.code.status === 'open') writeCode({ ...s.code, status: 'closed' });
    setSeats((all) => all.filter((x) => x.key !== s.key));
    if (tab === s.key) setTab('setup');
  };
  const closeLive = (s: Seat) => { remove(s); };
  const closeAll = () => {
    for (const s of seatsRef.current) if (s.code?.status === 'open') writeCode({ ...s.code, status: 'closed' });
    try { sessionStorage.removeItem(SEATS_STORE); } catch { /* private mode */ }
    onClose?.();
  };

  const add = () => {
    const last = seatsRef.current[seatsRef.current.length - 1];
    setSeats((all) => [...all, newSeat(last?.settings ?? rememberedSettings())]);
  };

  const live = seats.filter((s) => s.live);
  const joinedWaiting = seats.filter((s) => s.code?.status === 'open' && s.code.joined).length;
  const noCode = seats.filter((s) => !s.code).length;
  const takenIds = new Set(seats.map((s) => s.studentId || s.code?.joined?.studentId).filter(Boolean));

  const tabLabel = (s: Seat, i: number) => {
    const st = status[s.key];
    const what = !st ? 'starting' : st.state === 'finished' ? 'finished' : st.state === 'waiting' ? 'waiting' : `${st.answered}/${st.max}`;
    return (
      <>
        <span className={`pl-dot ${st?.state === 'live' ? 'on' : ''}`} aria-hidden />
        <strong>{seatName(s, i)}</strong>
        <span className="mal-tab-sub">{what}{st?.answered ? `, ${Math.round((st.right / st.answered) * 100)}%` : ''}</span>
        {st?.away && <span className="mal-flag" title="Not in the assessment right now">away</span>}
        {st?.onBreak && !st.away && <span className="mal-flag brk" title="Choosing or on a break">break</span>}
      </>
    );
  };

  return (
    <div className="mal">
      <div className="mal-tabs" role="tablist" aria-label="Students being assessed">
        <button type="button" role="tab" aria-selected={tab === 'setup'} className={`mal-tab ${tab === 'setup' ? 'on' : ''}`} onClick={() => setTab('setup')}>
          <strong>Students and settings</strong>
          <span className="mal-tab-sub">{seats.length} {seats.length === 1 ? 'student' : 'students'}{joinedWaiting ? `, ${joinedWaiting} ready to start` : ''}</span>
        </button>
        {seats.map((s, i) => s.live && (
          <button key={s.key} type="button" role="tab" aria-selected={tab === s.key} className={`mal-tab ${tab === s.key ? 'on' : ''}`} onClick={() => setTab(s.key)} title="Open this student's live view">
            {tabLabel(s, i)}
          </button>
        ))}
        <span className="mal-tabs-end">
          {live.length > 1 && <span className="mc-meta">Live views keep running behind their tabs.</span>}
          <button type="button" className="btn btn-sm" onClick={closeAll} title="Leave the launcher. Started tests keep going on the students' iPads, and their logs are in the Assessments tab.">Done</button>
        </span>
      </div>

      {seats.map((s) => s.live && s.code?.joined && (
        <div key={s.key} hidden={tab !== s.key} className="mal-live">
          <PlacementLive
            bank={bank}
            studentId={s.code.joined.studentId}
            code={s.code.code}
            startSettings={s.settings}
            onSettings={(n) => patch(s.key, { settings: n })}
            onStatus={(st) => setStatus((all) => ({ ...all, [s.key]: st }))}
            closeLabel="Close this live view"
            onClose={() => closeLive(s)}
          />
        </div>
      ))}

      {tab === 'setup' && (
        <div className="pl-launch pl-launch-flow mal-setup">
          <div className="mal-setup-head">
            <div>
              <h3>Students and settings</h3>
              <p className="mc-meta">Add one card per student. Each student gets their own code and their own settings. Pick who a card is for to keep the code for that student only.</p>
            </div>
            <div className="pl-launch-actions">
              {noCode > 1 && <button type="button" className="btn" onClick={makeAll} disabled={!!busy || !isSupabaseConfigured}>Get codes for everyone</button>}
              <button type="button" className="btn btn-primary" onClick={startAllJoined} disabled={!joinedWaiting} title={joinedWaiting ? '' : 'A student has to type their code first'}>
                Start every student who joined{joinedWaiting ? ` (${joinedWaiting})` : ''}
              </button>
            </div>
          </div>

          <div className="mal-seats">
            {seats.map((s, i) => (
              <section key={s.key} className={`mal-seat ${s.live ? 'is-live' : ''}`}>
                <div className="mal-seat-head">
                  <span className="mal-seat-n">{i + 1}</span>
                  {s.live || s.code?.joined ? (
                    <strong className="mal-seat-name">{seatName(s, i)}</strong>
                  ) : (
                    <label className="mal-who">
                      <span className="mc-meta">For</span>
                      <select value={s.studentId} disabled={!!s.code} onChange={(e) => patch(s.key, { studentId: e.target.value })} title={s.code ? 'Remove this card and add a new one to change who it is for' : 'Only this student can use the code'}>
                        <option value="">Anyone with the code</option>
                        {students.map((x) => <option key={x.id} value={x.id} disabled={takenIds.has(x.id) && x.id !== s.studentId}>{x.name}</option>)}
                      </select>
                    </label>
                  )}
                  <span className="mal-seat-state">
                    {s.live ? <button type="button" className="btn btn-sm btn-primary" onClick={() => setTab(s.key)}>Open live view</button>
                      : !s.code ? <span className="mc-meta">No code yet</span>
                      : s.code.joined ? <span className="mal-ready">Joined, ready to start</span>
                      : <span className="mc-meta">Waiting for them to type the code</span>}
                  </span>
                </div>

                {s.code && !s.live && (
                  <div className="mal-code-row">
                    <span className="mc-meta">Code</span>
                    <span className="pl-code">{s.code.code}</span>
                    <button type="button" className="btn btn-primary" disabled={!s.code.joined} onClick={() => start(s)} title={s.code.joined ? '' : 'They have to type the code first'}>Start test</button>
                  </div>
                )}

                {!s.live && (
                  <details className="pl-settings mal-seat-settings" open={!s.code}>
                    <summary>Settings for {seatName(s, i)} <span className="mc-meta">(you can change these during the test too)</span></summary>
                    <CheckInSettingsForm settings={s.settings} onChange={(n) => setSeatSettings(s, n)} beforeStart />
                    {seats.length > 1 && <button type="button" className="btn btn-sm" onClick={() => sameForAll(s)} title="Copy these settings to every student who has not started">Use these settings for everyone</button>}
                  </details>
                )}
                {s.live && <p className="mc-meta">Testing now. Change their settings, freeze or draw from their live view.</p>}

                <div className="pl-launch-actions mal-seat-actions">
                  {!s.code && <button type="button" className="btn btn-primary" onClick={() => makeCode(s)} disabled={busy === s.key || !isSupabaseConfigured} title={isSupabaseConfigured ? '' : 'Needs the internet connection to the class data'}>{busy === s.key ? 'Saving...' : 'Save settings and get the code'}</button>}
                  {!s.live && <button type="button" className="btn" onClick={() => remove(s)}>{s.code ? 'Cancel this test' : 'Remove'}</button>}
                </div>
              </section>
            ))}
            <button type="button" className="mal-add" onClick={add}>+ Add another student</button>
          </div>
          {err && <p className="mc-sub" role="alert">{err}</p>}
        </div>
      )}
    </div>
  );
}
