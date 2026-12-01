import { useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../../../lib/supabaseClient';
import { newCode, readCode, writeCode, type AssessmentCode } from '../../../lib/assessmentCodes';
import { DEFAULT_CHECKIN_SETTINGS, type CheckInSettings, type PlacementBank } from '../../../lib/mathPlacement';
import { CheckInSettingsForm, STORE, fullSettings, rememberSettings } from './CheckInSettingsForm';
import PlacementLive from './PlacementLive';

// Build Queue 785: launch a Math assessment with one student. Make a join code,
// the student types it in the Assessments app on their Computer, the teacher
// sees who joined and presses Start test, and the live view (784) opens.
// Build Queue 802: with `launch`, it opens on the settings with a Save settings button, then shows the join code.

export default function AssessmentLauncher({ bank, launch = false, onClose }: { bank: PlacementBank; launch?: boolean; onClose?: () => void }) {
  const [c, setC] = useState<AssessmentCode | null>(null);
  const [making, setMaking] = useState(false);
  const [err, setErr] = useState('');
  const [liveFor, setLiveFor] = useState<string | null>(null);
  // Build Queue 786: test settings, remembered on this computer for next time
  const [settings, setSettingsState] = useState<CheckInSettings>(() => {
    try { const v = JSON.parse(localStorage.getItem(STORE) ?? 'null'); if (v) return fullSettings(v); } catch { /* private mode */ }
    return DEFAULT_CHECKIN_SETTINGS;
  });
  const setSettings = (n: CheckInSettings) => { setSettingsState(n); rememberSettings(n); };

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

  if (liveFor) {
    return <PlacementLive bank={bank} studentId={liveFor} code={c?.code} startSettings={settings} onSettings={setSettings} onClose={() => { setLiveFor(null); setC(null); onClose?.(); }} />;
  }

  if (launch) {
    return (
      <div className="pl-launch pl-launch-flow">
        {!c ? (
          <>
            <h3>Test settings</h3>
            <div className="pl-settings">
              <CheckInSettingsForm settings={settings} onChange={setSettings} beforeStart />
            </div>
            <p className="mc-meta">You can change any of these during the test, from the live view.</p>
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
      <details className="pl-settings" open={!!c}>
        <summary>Test settings</summary>
        <CheckInSettingsForm settings={settings} onChange={setSettings} beforeStart />
      </details>
      {err && <p className="mc-sub" role="alert">{err}</p>}
    </div>
  );
}
