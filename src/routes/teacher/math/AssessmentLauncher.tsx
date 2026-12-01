import { useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../../../lib/supabaseClient';
import { newCode, readCode, writeCode, type AssessmentCode } from '../../../lib/assessmentCodes';
import { DEFAULT_CHECKIN_SETTINGS, SUPPORT_LABELS, type CheckInSettings, type PlacementBank } from '../../../lib/mathPlacement';
import PlacementLive from './PlacementLive';

// Build Queue 785: launch a Math check-in with one student. Make a join code,
// the student types it in the Assessments app on their Computer, the teacher
// sees who joined and presses Start test, and the live view (784) opens.

// Build Queue 802 (her words: "launch the adaptive assessment from a button right in the math curriculum tab that gives me
// the settigns, after i save the settings, i need to see the code"): with `launch`, it opens on the settings with a
// Save settings button, then shows the join code.
export default function AssessmentLauncher({ bank, launch = false, onClose }: { bank: PlacementBank; launch?: boolean; onClose?: () => void }) {
  const [c, setC] = useState<AssessmentCode | null>(null);
  const [making, setMaking] = useState(false);
  const [err, setErr] = useState('');
  const [liveFor, setLiveFor] = useState<string | null>(null);
  // Build Queue 786: test settings, remembered on this computer for next time
  const [settings, setSettingsState] = useState<CheckInSettings>(() => {
    try {
      const v = JSON.parse(localStorage.getItem('mp-checkin-settings') ?? 'null');
      if (v) return { ...DEFAULT_CHECKIN_SETTINGS, ...v, supports: { ...DEFAULT_CHECKIN_SETTINGS.supports, ...v.supports }, breakChoices: { ...DEFAULT_CHECKIN_SETTINGS.breakChoices, ...v.breakChoices } };
    } catch { /* private mode */ }
    return DEFAULT_CHECKIN_SETTINGS;
  });
  const setSettings = (n: CheckInSettings) => { setSettingsState(n); try { localStorage.setItem('mp-checkin-settings', JSON.stringify(n)); } catch { /* private mode */ } };
  const sup = (k: keyof CheckInSettings['supports'], v: boolean) => setSettings({ ...settings, supports: { ...settings.supports, [k]: v } });

  useEffect(() => {
    if (!c || c.status !== 'open') return;
    const t = window.setInterval(async () => {
      const now = await readCode(c.code);
      if (now) setC(now);
    }, 1500);
    return () => window.clearInterval(t);
  }, [c]);

  const make = async () => {
    setMaking(true);
    setErr('');
    try { setC(await newCode(settings)); } catch { setErr('Could not make a code. Check the internet connection and try again.'); }
    setMaking(false);
  };
  const cancel = () => { if (c) writeCode({ ...c, status: 'closed' }); setC(null); };
  const start = async () => {
    if (!c?.joined) return;
    const latest = (await readCode(c.code)) ?? c;
    const started: AssessmentCode = { ...latest, status: 'started', startedAt: new Date().toISOString(), settings };
    writeCode(started);
    setC(started);
    setLiveFor(started.joined!.studentId);
  };

  const settingsBody = (
    <>
        <div className="pl-settings-grid">
          <label title="How long the answers stay locked after each question appears, so the student reads first.">
            Answers locked while reading
            <select value={settings.lockSeconds} onChange={(e) => setSettings({ ...settings, lockSeconds: Number(e.target.value) })}>
              {[0, 2, 3, 5, 8, 10, 15].map((n) => <option key={n} value={n}>{n === 0 ? 'No lock' : `${n} seconds`}</option>)}
            </select>
          </label>
          <label title="Build Queue 788: how many questions the test has.">
            Questions in the test
            <select value={settings.maxItems} onChange={(e) => setSettings({ ...settings, maxItems: Number(e.target.value) })}>
              {Array.from({ length: 41 }, (_, i) => 10 + i).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label title="A break choice board opens every this many questions.">
            Breaks
            <select value={settings.breakEvery} onChange={(e) => setSettings({ ...settings, breakEvery: Number(e.target.value) })}>
              <option value={0}>No breaks</option>
              {Array.from({ length: 13 }, (_, i) => 3 + i).map((n) => <option key={n} value={n}>Every {n} questions</option>)}
            </select>
          </label>
          <label><input type="checkbox" checked={settings.readQuestion} onChange={(e) => setSettings({ ...settings, readQuestion: e.target.checked })} /> Read each question aloud by itself</label>
          <label><input type="checkbox" checked={settings.readChoices} onChange={(e) => setSettings({ ...settings, readChoices: e.target.checked })} /> Read the answer choices aloud too</label>
          <label title="The answers stay locked until the question has been read aloud all the way through (by itself, or when the student taps Listen)."><input type="checkbox" checked={settings.mustListen} onChange={(e) => setSettings({ ...settings, mustListen: e.target.checked })} /> Answers unlock only after the question is read aloud</label>
        </div>
        <div className="pl-settings-sup">
          <span className="mc-meta">Supports (each question shows the ones it needs, and Tools lists them all):</span>
          {(Object.keys(SUPPORT_LABELS) as (keyof CheckInSettings['supports'])[]).map((k) => (
            <label key={k}><input type="checkbox" checked={settings.supports[k]} onChange={(e) => sup(k, e.target.checked)} /> {SUPPORT_LABELS[k]}</label>
          ))}
          <button type="button" className="btn btn-sm" onClick={() => setSettings(DEFAULT_CHECKIN_SETTINGS)}>Back to defaults</button>
        </div>
        <div className="pl-settings-sup">
          <span className="mc-meta">Break choices (Arcade opens every game, in Play mode):</span>
          {([['cinema', 'Cinema'], ['music', 'Music'], ['arcade', 'Arcade']] as const).map(([k, l]) => (
            <label key={k}><input type="checkbox" checked={settings.breakChoices[k]} onChange={(e) => setSettings({ ...settings, breakChoices: { ...settings.breakChoices, [k]: e.target.checked } })} /> {l}</label>
          ))}
        </div>
    </>
  );

  if (liveFor) {
    return <PlacementLive bank={bank} studentId={liveFor} code={c?.code} onClose={() => { setLiveFor(null); setC(null); onClose?.(); }} />;
  }

  if (launch) {
    return (
      <div className="pl-launch pl-launch-flow">
        {!c ? (
          <>
            <h3>Test settings</h3>
            <div className="pl-settings">{settingsBody}</div>
            <div className="pl-launch-actions">
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={make} disabled={making || !isSupabaseConfigured} title={isSupabaseConfigured ? '' : 'Needs the internet connection to the class data'}>
                {making ? 'Saving...' : 'Save settings and get the code'}
              </button>
            </div>
          </>
        ) : (
          <div className="pl-code-step">
            <span className="mc-meta">Give this code to the student. They open Assessments on their Computer and type it in.</span>
            <span className="pl-code pl-code-big">{c.code}</span>
            <div className="pl-join-status">
              {c.joined ? <><strong>{c.joined.name}</strong> joined. Press Start test when they are ready.</> : <>Waiting for a student to type the code...</>}
            </div>
            <div className="pl-launch-actions">
              <button type="button" className="btn" onClick={() => { cancel(); onClose?.(); }}>Cancel test</button>
              <button type="button" className="btn btn-primary" disabled={!c.joined} onClick={start} title={c.joined ? '' : 'A student has to join first'}>Start test</button>
            </div>
          </div>
        )}
        {err && <p className="mc-sub" role="alert">{err}</p>}
      </div>
    );
  }

  return (
    <div className="pl-launch">
      {!c ? (
        <div className="pl-launch-row">
          <div>
            <strong>Give a test</strong>
            <div className="mc-meta">One student at a time. They open Assessments on their Computer and type the code.</div>
          </div>
          <button type="button" className="btn btn-primary" onClick={make} disabled={making || !isSupabaseConfigured}>
            {making ? 'Making a code...' : 'Start a test'}
          </button>
        </div>
      ) : (
        <div className="pl-launch-row">
          <div className="pl-code-box">
            <span className="mc-meta">Join code</span>
            <span className="pl-code">{c.code}</span>
          </div>
          <div className="pl-join-status">
            {c.joined ? <><strong>{c.joined.name}</strong> joined. Press Start test when they are ready.</> : <>Waiting for a student to type the code in Assessments...</>}
          </div>
          <div className="pl-launch-actions">
            <button type="button" className="btn" onClick={cancel}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={!c.joined} onClick={start} title={c.joined ? '' : 'A student has to join first'}>Start test</button>
          </div>
        </div>
      )}
      {!launch && (
        <details className="pl-settings" open={!!c}>
          <summary>Test settings</summary>
          {settingsBody}
        </details>
      )}
      {err && <p className="mc-sub" role="alert">{err}</p>}
    </div>
  );
}
