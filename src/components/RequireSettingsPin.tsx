import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useStore } from '../store/store';
import TeacherNav from './TeacherNav';
import TeacherIcon from './TeacherIcon';
import { checkPin, openSettings, setPin, usePinIsSet, useSettingsOpen } from '../lib/settingsLock';

// Build Queue 849: every Settings page (game play, Marketplace, Style, the world, student settings) sits behind her PIN.
export default function RequireSettingsPin() {
  const open = useSettingsOpen();
  const hydrated = useStore((s) => s.hydrated);
  if (!hydrated) return <div className="app-shell"><TeacherNav /><div className="container"><p>Loading…</p></div></div>;
  if (open) return <Outlet />;
  return <SettingsGate />;
}

function SettingsGate() {
  const navigate = useNavigate();
  const isSet = usePinIsSet();
  const [pin, setPinText] = useState('');
  const [again, setAgain] = useState('');
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      if (!isSet) {
        if (pin.trim().length < 4) { setBad('Use at least 4 numbers.'); return; }
        if (pin.trim() !== again.trim()) { setBad('The two PINs do not match.'); return; }
        await setPin(pin);
        openSettings();
        return;
      }
      if (await checkPin(pin)) { openSettings(); return; }
      setBad('That PIN is not right.');
      setPinText('');
    } finally { setBusy(false); }
  };

  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container">
        <form className="t-card settings-gate" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <div className="settings-gate-icon"><TeacherIcon name="lock" size={28} /></div>
          <h1>Settings</h1>
          {isSet ? (
            <p className="t-muted">These pages change the game for the students. Type your Settings PIN to open them.</p>
          ) : (
            <p className="t-muted">Make your Settings PIN. Only someone who knows it can open the pages that change the game (prices, the Marketplace, Style, the world and student settings). Keep it to yourself.</p>
          )}
          <label className="settings-gate-label">{isSet ? 'PIN' : 'New PIN'}
            <input type="password" inputMode="numeric" autoFocus autoComplete="off" value={pin} onChange={(e) => { setPinText(e.target.value); setBad(''); }} aria-invalid={!!bad} />
          </label>
          {!isSet && (
            <label className="settings-gate-label">Type it again
              <input type="password" inputMode="numeric" autoComplete="off" value={again} onChange={(e) => { setAgain(e.target.value); setBad(''); }} />
            </label>
          )}
          {bad && <p className="settings-gate-bad" role="alert">{bad}</p>}
          <div className="row" style={{ gap: 10 }}>
            <button type="submit" className="btn btn-primary" disabled={!pin || busy}>{isSet ? 'Open Settings' : 'Save PIN and open'}</button>
            <button type="button" className="btn" onClick={() => navigate('/teacher')}>Back to Home</button>
          </div>
          <p className="t-muted" style={{ fontSize: '0.8rem', margin: 0 }}>Settings stays open on this computer until you tap Lock or Exit, or after 30 minutes without use.</p>
        </form>
      </div>
    </div>
  );
}
