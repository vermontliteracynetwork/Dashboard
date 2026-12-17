import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useStore } from '../store/store';
import { todayISO } from '../lib/dates';
import { isWeekend } from '../lib/weekend';
import { speak } from './ReadAloud';

// Build Queue 772: a weekend note once a day. Build Queue 995 replaced the 2x money with the weekend answer rate.
import { formatMoney } from '../lib/money';
import { getEconomy } from '../lib/economy';
const text = () => `It is the weekend! Your streak is safe today. Every right answer in Learn mode earns ${formatMoney(getEconomy().weekendPerCorrectCents)}. Assignments are optional on the weekend.`;

export default function WeekendAlert() {
  const { pathname } = useLocation();
  const role = useStore((s) => s.role);
  const sid = useStore((s) => s.currentStudentId);
  const tts = useStore((s) => s.students.find((st) => st.id === s.currentStudentId)?.ttsSettings);
  const key = `weekend-2x:${sid}:${todayISO()}`;
  const [closed, setClosed] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });
  const seen = (() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } })();
  if (role !== 'student' || !sid || !isWeekend() || closed || seen || pathname === '/student/login' || !pathname.startsWith('/student') && !pathname.startsWith('/world')) return null;
  const close = () => { try { localStorage.setItem(key, '1'); } catch { /* fine */ } setClosed(true); };
  return (
    <div className="asg-overlay" role="dialog" aria-modal="true" aria-label="Weekend">
      <div className="asg-card wk-card">
                <h2>Happy weekend!</h2>
        <p>{text()} <button type="button" className="btn" onClick={() => speak(text(), tts)} aria-label="Listen">🔊</button></p>
        <button type="button" className="btn btn-primary btn-lg" onClick={close}>Let's go!</button>
      </div>
    </div>
  );
}
