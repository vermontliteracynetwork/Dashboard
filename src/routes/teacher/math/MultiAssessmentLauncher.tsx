import { useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured } from '../../../lib/supabaseClient';
import { newCode, readCode, writeCode, type AssessmentCode } from '../../../lib/assessmentCodes';
import { type CheckInSettings, type PlacementBank } from '../../../lib/mathPlacement';
import { useStore } from '../../../store/store';
import { CheckInSettingsForm, fullSettings, rememberSettings, rememberedSettings } from './CheckInSettingsForm';
import PlacementLive, { type LiveStatus } from './PlacementLive';

// Build Queue 886 (her words: "on math tab, allow me to administer assessments to more than one student at once. i
// want live views of both that i can toggle between. allow me to customize settings for each student specifically"):
// Launch assessment holds any number of students, each with their own settings, and each started student gets a tab
// with their full live view (784 to 840). Every live view keeps running behind its tab.
// Build Queue 888 (her words: "make this where i can add multiple students and i want this full menu to open (make sure
// i can collapse this menu for each stuent in a list view). i want to be able to give both students one code, then they
// should click a buton that has their name so then they see the setting for themselves"): the students are a list, each
// with the full settings open (collapsible). One code is for everyone: the student types it, taps their name, and joins
// their own hidden code, which carries their settings.

interface Seat {
  key: string;
  studentId: string;
  settings: CheckInSettings;
  code: AssessmentCode | null; // this student's own code (made with the shared code)
  live: boolean;
  open: boolean; // settings shown in the list
}

const SEATS_STORE = 'mp-launch-seats-v2'; // survives a refresh or going back to Math Curriculum, for today's tests
const GROUP_STORE = 'mp-launch-group-v1';

const newSeat = (settings: CheckInSettings, studentId = ''): Seat => ({ key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, studentId, settings, code: null, live: false, open: true });

function loadSeats(): Seat[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(SEATS_STORE) ?? 'null') as Seat[] | null;
    if (Array.isArray(v) && v.length) return v.map((s) => ({ ...s, open: s.open ?? true, settings: fullSettings(s.settings) }));
  } catch { /* private mode */ }
  return [newSeat(rememberedSettings())];
}
function loadGroup(): AssessmentCode | null {
  try { return JSON.parse(sessionStorage.getItem(GROUP_STORE) ?? 'null'); } catch { return null; }
}

export default function MultiAssessmentLauncher({ bank, onClose }: { bank: PlacementBank; onClose?: () => void }) {
  const students = useStore((s) => s.students);
  const [seats, setSeats] = useState<Seat[]>(loadSeats);
  const [group, setGroup] = useState<AssessmentCode | null>(loadGroup);
  const [tab, setTab] = useState<string>('setup');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState<Record<string, LiveStatus>>({});
  const seatsRef = useRef(seats);
  seatsRef.current = seats;
  const groupRef = useRef(group);
  groupRef.current = group;

  useEffect(() => { try { sessionStorage.setItem(SEATS_STORE, JSON.stringify(seats)); } catch { /* private mode */ } }, [seats]);
  useEffect(() => { try { sessionStorage.setItem(GROUP_STORE, JSON.stringify(group)); } catch { /* private mode */ } }, [group]);

  const patch = (key: string, p: Partial<Seat>) => setSeats((all) => all.map((s) => (s.key === key ? { ...s, ...p } : s)));
  const nameOf = (id?: string) => students.find((x) => x.id === id)?.name;
  const seatName = (s: Seat, i: number) => s.code?.joined?.name ?? nameOf(s.studentId) ?? `Student ${i + 1}`;

  // who joined each student's code (their iPad writes it after they tap their name)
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

  // the shared code lists a name button for every student on it. Build Queue 904 (her words: "if they leave the tab, they
  // should be able to enter the same code to pick up exactly where they left off"): students who started stay on it, so
  // the same code and their name take them back to their next question
  const writeGroup = (g: AssessmentCode, all: Seat[]) => {
    const list = all.filter((s) => s.code && s.code.status !== 'closed').map((s, i) => ({ studentId: s.studentId, name: nameOf(s.studentId) ?? `Student ${i + 1}`, code: s.code!.code }));
    const next: AssessmentCode = { ...g, group: list };
    writeCode(next);
    setGroup(next);
  };

  /** Make a code for every listed student who has none yet, and the shared code (or update its name buttons). */
  const getCodes = async () => {
    if (seatsRef.current.some((s) => !s.studentId)) { setErr('Pick a student on every card first (or remove the empty card).'); return; }
    setBusy(true);
    setErr('');
    try {
      let all = seatsRef.current;
      for (const s of all) {
        if (s.code) continue;
        const c = await newCode(s.settings, s.studentId);
        all = all.map((x) => (x.key === s.key ? { ...x, code: c } : x));
      }
      seatsRef.current = all;
      setSeats(all);
      const g = groupRef.current && groupRef.current.status !== 'closed' ? groupRef.current : await newCode();
      writeGroup(g, all);
    } catch { setErr('Could not make a code. Check the internet connection and try again.'); }
    setBusy(false);
  };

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
    const all = seatsRef.current.map((x) => (x.key === s.key ? { ...x, code: started, live: true } : x));
    seatsRef.current = all;
    setSeats(all);
    // Build Queue 904: once anyone is testing, the shared code lasts like a started test (30 days), so it always takes them back
    if (groupRef.current && groupRef.current.status !== 'closed') writeGroup({ ...groupRef.current, status: 'started' }, all);
    setTab(s.key);
  };
  const startAllJoined = async () => {
    const ready = seatsRef.current.filter((s) => s.code?.status === 'open' && s.code.joined && !s.live);
    for (const s of ready) await start(s);
    if (ready.length) setTab(ready[0].key);
  };

  const remove = (s: Seat) => {
    if (s.code && s.code.status === 'open') writeCode({ ...s.code, status: 'closed' });
    const all = seatsRef.current.filter((x) => x.key !== s.key);
    seatsRef.current = all;
    setSeats(all.length ? all : [newSeat(s.settings)]);
    if (groupRef.current && groupRef.current.status !== 'closed') writeGroup(groupRef.current, all);
    if (tab === s.key) setTab('setup');
  };
  const closeAll = () => {
    for (const s of seatsRef.current) if (s.code?.status === 'open') writeCode({ ...s.code, status: 'closed' });
    // Build Queue 904: a student still testing can always come back with the same code, so the shared code stays on
    // for them (with only their names) until the end of the day
    const testing = seatsRef.current.filter((s) => s.live && s.code?.status === 'started');
    if (groupRef.current) {
      if (testing.length) writeGroup(groupRef.current, testing);
      else writeCode({ ...groupRef.current, status: 'closed' });
    }
    try { sessionStorage.removeItem(SEATS_STORE); sessionStorage.removeItem(GROUP_STORE); } catch { /* private mode */ }
    onClose?.();
  };

  const add = () => {
    const last = seatsRef.current[seatsRef.current.length - 1];
    setSeats((all) => [...all, newSeat(last?.settings ?? rememberedSettings())]);
  };
  const setAllOpen = (open: boolean) => setSeats((all) => all.map((s) => ({ ...s, open })));

  const live = seats.filter((s) => s.live);
  const joinedWaiting = seats.filter((s) => s.code?.status === 'open' && s.code.joined && !s.live).length;
  const needCode = seats.filter((s) => !s.code).length;
  const takenIds = new Set(seats.map((s) => s.studentId).filter(Boolean));
  const groupOpen = !!group && group.status !== 'closed';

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

  const stateOf = (s: Seat) => s.live ? <button type="button" className="btn btn-sm btn-primary" onClick={(e) => { e.preventDefault(); setTab(s.key); }}>Open live view</button>
    : !s.code ? <span className="mc-meta">Not on the code yet</span>
    : s.code.joined ? <><span className="mal-ready">Joined</span> <button type="button" className="btn btn-primary mal-start" onClick={(e) => { e.preventDefault(); start(s); }} title="Start just this student; the others keep waiting">Start {nameOf(s.studentId) ?? 'test'}</button></>
    : <span className="mc-meta">Waiting for them to tap their name</span>;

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
          <button type="button" className="btn btn-sm" onClick={closeAll} title="Close the code and leave. Started tests keep going on the students' iPads, and their logs are in the Assessments tab.">Done</button>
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
            onClose={() => remove(s)}
          />
        </div>
      ))}

      {tab === 'setup' && (
        <div className="pl-launch pl-launch-flow mal-setup">
          <div className="mal-setup-head">
            <div className="mal-group">
              {groupOpen ? (
                <>
                  <span className="mc-meta">One code for everyone</span>
                  <span className="pl-code pl-code-big">{group!.code}</span>
                  <span className="mc-meta">They open Assessments on their Computer, type this code, and tap their name.</span>
                </>
              ) : (
                <>
                  <h3>Students and settings</h3>
                  <p className="mc-meta">Add each student and set their own settings. Then get one code for everyone: each student types it and taps their name.</p>
                </>
              )}
            </div>
            <div className="pl-launch-actions">
              {(needCode > 0 || !groupOpen) && (
                <button type="button" className="btn btn-primary" onClick={getCodes} disabled={busy || !isSupabaseConfigured} title={isSupabaseConfigured ? '' : 'Needs the internet connection to the class data'}>
                  {busy ? 'Saving...' : groupOpen ? `Add ${needCode === 1 ? 'the new student' : `the ${needCode} new students`} to the code` : 'Save settings and get the code'}
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={startAllJoined} disabled={!joinedWaiting} title={joinedWaiting ? '' : 'A student has to tap their name first'}>
                Start everyone who joined{joinedWaiting ? ` (${joinedWaiting})` : ''}
              </button>
            </div>
          </div>

          {/* Build Queue 890 (her words: "allow me to push start for students individually if some log in quicker"): everyone
              who has joined, each with their own Start, so a quick student starts while the others are still typing */}
          {joinedWaiting > 0 && (
            <div className="mal-ready-bar" role="status">
              <strong>Ready to start:</strong>
              {seats.filter((s) => s.code?.status === 'open' && s.code.joined && !s.live).map((s) => (
                <button key={s.key} type="button" className="btn btn-primary mal-start" onClick={() => start(s)} title="Start just this student; the others keep waiting">Start {nameOf(s.studentId) ?? s.code?.joined?.name}</button>
              ))}
              <span className="mc-meta">Each one starts on their own. The others keep waiting until you start them.</span>
            </div>
          )}

          <div className="mal-list-tools">
            <button type="button" className="btn btn-sm" onClick={() => setAllOpen(true)}>Open all settings</button>
            <button type="button" className="btn btn-sm" onClick={() => setAllOpen(false)}>Collapse all</button>
          </div>

          <div className="mal-seats">
            {seats.map((s, i) => (
              <details key={s.key} className={`mal-seat ${s.live ? 'is-live' : s.code?.joined ? 'is-ready' : ''}`} open={s.open} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; if (o !== s.open) patch(s.key, { open: o }); }}>
                <summary className="mal-seat-head">
                  <span className="mal-caret" aria-hidden>▸</span>
                  <span className="mal-seat-n">{i + 1}</span>
                  {s.code ? (
                    <strong className="mal-seat-name">{seatName(s, i)}</strong>
                  ) : (
                    <select value={s.studentId} onClick={(e) => e.preventDefault()} onChange={(e) => patch(s.key, { studentId: e.target.value })} aria-label="Student">
                      <option value="">Pick a student</option>
                      {students.map((x) => <option key={x.id} value={x.id} disabled={takenIds.has(x.id) && x.id !== s.studentId}>{x.name}</option>)}
                    </select>
                  )}
                  <span className="mal-seat-sum mc-meta">{s.settings.maxItems} questions, {s.settings.breakEvery >= 3 ? `breaks every ${s.settings.breakEvery}` : 'no breaks'}</span>
                  <span className="mal-seat-state">{stateOf(s)}</span>
                </summary>
                <div className="mal-seat-body">
                  {s.live ? (
                    <p className="mc-meta">Testing now. Change their settings, freeze or draw from their live view.</p>
                  ) : (
                    <div className="pl-settings mal-seat-settings">
                      <CheckInSettingsForm settings={s.settings} onChange={(n) => setSeatSettings(s, n)} beforeStart />
                    </div>
                  )}
                  <div className="pl-launch-actions mal-seat-actions">
                    {seats.length > 1 && !s.live && <button type="button" className="btn btn-sm" onClick={() => sameForAll(s)} title="Copy these settings to every student who has not started">Use these settings for everyone</button>}
                    {!s.live && <button type="button" className="btn btn-sm" onClick={() => remove(s)}>{s.code ? 'Take off the code' : 'Remove'}</button>}
                  </div>
                </div>
              </details>
            ))}
            <button type="button" className="mal-add" onClick={add}>+ Add another student</button>
          </div>
          {err && <p className="mc-sub" role="alert">{err}</p>}
        </div>
      )}
    </div>
  );
}
