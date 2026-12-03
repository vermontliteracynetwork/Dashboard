import { useState } from 'react';
import TeacherNav from '../../components/TeacherNav';
import TeacherIcon from '../../components/TeacherIcon';
import { checkPin, lockSettings, setPin } from '../../lib/settingsLock';

// Build Queue 849: Settings > Access. Change her Settings PIN, or lock Settings now.
export default function SettingsAccess() {
  const [oldPin, setOld] = useState('');
  const [pin, setP] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const change = async () => {
    if (!(await checkPin(oldPin))) { setMsg({ ok: false, text: 'Your current PIN is not right.' }); return; }
    if (pin.trim().length < 4) { setMsg({ ok: false, text: 'Use at least 4 numbers.' }); return; }
    if (pin.trim() !== again.trim()) { setMsg({ ok: false, text: 'The two new PINs do not match.' }); return; }
    await setPin(pin);
    setOld(''); setP(''); setAgain('');
    setMsg({ ok: true, text: 'Your new PIN is saved. It works on every computer and iPad.' });
  };

  return (
    <div className="app-shell">
      <TeacherNav />
      <div className="container stack">
        <h1>Access</h1>
        <section className="t-card stack">
          <h2><TeacherIcon name="users" /> Who sees what</h2>
          <p className="t-muted" style={{ margin: 0 }}>Everyone who signs in to the teacher area (you, aides and specialists) sees Home, Students, Academics, Reports and Inbox. Only someone with your PIN can open Settings. The old Service Provider reports are now in Reports, Provider reports.</p>
        </section>
        <form className="t-card stack" style={{ maxWidth: 460 }} onSubmit={(e) => { e.preventDefault(); void change(); }}>
          <h2><TeacherIcon name="key" /> Change your Settings PIN</h2>
          <label>Current PIN<input type="password" inputMode="numeric" autoComplete="off" value={oldPin} onChange={(e) => { setOld(e.target.value); setMsg(null); }} /></label>
          <label>New PIN<input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => { setP(e.target.value); setMsg(null); }} /></label>
          <label>Type the new PIN again<input type="password" inputMode="numeric" autoComplete="off" value={again} onChange={(e) => { setAgain(e.target.value); setMsg(null); }} /></label>
          {msg && <p role="status" style={{ margin: 0, fontWeight: 700, color: msg.ok ? 'var(--teal, #0f766e)' : 'var(--danger)' }}>{msg.text}</p>}
          <div className="row" style={{ gap: 10 }}>
            <button className="btn btn-primary" type="submit" disabled={!oldPin || !pin || !again}>Save new PIN</button>
            <button className="btn" type="button" onClick={lockSettings}><TeacherIcon name="lock" /> Lock Settings now</button>
          </div>
        </form>
      </div>
    </div>
  );
}
