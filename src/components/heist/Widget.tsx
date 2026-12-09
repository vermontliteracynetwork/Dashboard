// Holiday Heist on the rest of the dashboard: the one dashboard widget (plan: "The dashboard widget"), the hidden finds
// that only show while their task is open, and the watcher that reports active time and songs to the quest.
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useStore } from '../../store/store';
import { CASES, ITEM_PIC, LETTER_DAYS, SPR, STOPS, TOY_ORDER, WEEKS } from '../../lib/heist/data';
import { addDays, dayOf, dayState, hiddenWanted, isClosed, isPlayer, lettersEarned, questEnd, statusLine, streakOf, canPlayDaily } from '../../lib/heist/state';
import { heistEvent, useHeistConfig, useHeistProgress } from '../../lib/heist/events';
import type { HiddenId } from '../../lib/heist/types';
import { speak } from '../ReadAloud';
import { hs } from '../../lib/heist/sounds';
import { HEIST_BUS } from '../../lib/heist/bus';
import type { HeistEvent } from '../../lib/heist/types';

export function useHeistForStudent(sid: string | null | undefined) {
  const cfg = useHeistConfig();
  const p = useHeistProgress(sid);
  const on = isPlayer(cfg, sid) && !cfg.hideWidget;
  return { cfg, p, on };
}
// The widget stays on the dashboard for a week after the quest closes ("Case closed!").
export function heistWidgetVisible(on: boolean, cfgEnd: Date, now = new Date()) { return on && now.getTime() < cfgEnd.getTime() + 7 * 86400000; }

// The big widget is the quest tracker (her words 2026-12-09: "the widget should be the tracker and a button to the main
// app"): the case, the stop, tasks here, Password Scroll letters, toys found and today's challenge, then OPEN QUEST.
function Tracker({ p, today }: { p: ReturnType<typeof useHeistProgress>; today: string }) {
  const stop = p ? STOPS[p.stop] : STOPS.np;
  const tasks = stop.tasks.filter((t) => !t.optional);
  const done = p ? tasks.filter((t) => p.tasks[t.id]?.done).length : 0;
  const caseNo = p?.finished ? 7 : stop.caseNo;
  const daily = p ? dayState(p, today, today) : 'today';
  const rows: [string, string, number, number][] = [
    ['Case', p?.finished ? 'Solved!' : `${caseNo} of 7: ${CASES[caseNo - 1]?.title ?? ''}`, caseNo - (p?.finished ? 0 : 1), 7],
    ['Here', p?.started ? `${stop.title}: ${done} of ${tasks.length} tasks` : 'Not started yet', done, tasks.length || 1],
    ['Letters', `${p ? lettersEarned(p) : 0} of ${LETTER_DAYS.length}`, p ? lettersEarned(p) : 0, LETTER_DAYS.length],
    ['Toys', `${p?.toys.length ?? 0} of ${TOY_ORDER.length}`, p?.toys.length ?? 0, TOY_ORDER.length],
  ];
  return (
    <div className="hh-tracker">
      {rows.map(([k, v, n, of]) => (
        <div key={k} className="hh-track-row">
          <b>{k}</b><span>{v}</span>
          <i className="hh-track-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.round((n / of) * 100))}%` }} /></i>
        </div>
      ))}
      <div className={`hh-track-daily ${daily}`}>{daily === 'done' || daily === 'free' ? "Today's challenge: done" : daily === 'today' ? "Today's challenge is ready" : 'No challenge today'}</div>
    </div>
  );
}

export function HeistWidget({ sid, size }: { sid: string; size: 's' | 'm' | 'l' }) {
  const navigate = useNavigate();
  const { cfg, p } = useHeistForStudent(sid);
  const now = new Date(), today = dayOf(now);
  const week = WEEKS.find((w) => today >= w.from && today <= w.to) ?? WEEKS[0];
  const days = Array.from({ length: 7 }, (_, i) => addDays(week.from, i));
  const status = p ? statusLine(p, cfg, now) : 'New case! Tap to start.';
  const streak = p ? streakOf(p, cfg, today) : 0;
  const closed = isClosed(cfg, now);
  return (
    <div className={`hh-widget ${size}`} aria-label={`Holiday Heist. ${status}`}>
      <span className="hh-widget-title">HOLIDAY HEIST</span>
      {size === 'l' && <Tracker p={p} today={today} />}
      {size !== 's' && (
        <div className="hh-stockings" aria-label={`Quest streak: ${streak} days`}>
          {days.map((d) => {
            const st = p ? dayState(p, d, today) : d === today ? 'today' : d > today ? 'locked' : 'missed';
            const cls = st === 'done' || st === 'free' ? 'done' : d === today ? 'today' : d > today ? 'ahead' : 'missed';
            return <span key={d} className={`hh-stocking ${cls}`} aria-hidden="true" />;
          })}
          <small>{streak}-day streak</small>
        </div>
      )}
      <span className="hh-widget-status">{status}</span>
      {!closed && (
        <button type="button" className="hh-widget-open" onClick={(e) => { e.stopPropagation(); hs('sleigh-bells', 0.6); navigate('/student/holiday-heist'); }}>OPEN QUEST</button>
      )}
    </div>
  );
}
export function heistGlow(sid: string, p: ReturnType<typeof useHeistProgress>, cfg: ReturnType<typeof useHeistConfig>) {
  if (!p || isClosed(cfg)) return !p && isPlayer(cfg, sid);
  return canPlayDaily(p, dayOf(new Date()), dayOf(new Date()));
}
export const heistStatusText = (p: ReturnType<typeof useHeistProgress>, cfg: ReturnType<typeof useHeistConfig>) => `Holiday Heist. ${p ? statusLine(p, cfg) : 'New case! Tap Open Quest to start.'}`;
export { questEnd };

// ---------------------------------------------------------------- hidden finds (only while their task is open)
const HIDDEN_PIC: Record<HiddenId, string> = { paw: '', croissant: ITEM_PIC('croissant'), elephant: SPR('elephant'), sheep: SPR('sheep') };
export function HiddenFind({ id, className = '' }: { id: HiddenId; className?: string }) {
  const sid = useStore((s) => (s.role === 'student' ? s.currentStudentId : null));
  const { p, on } = useHeistForStudent(sid);
  const [found, setFound] = useState(false);
  if (!on || !p || found || !hiddenWanted(p, id)) return null;
  const tap = (e: React.MouseEvent) => {
    e.stopPropagation(); e.preventDefault();
    hs('gifttada'); setFound(true);
    heistEvent({ type: 'hidden', id });
    speak(id === 'paw' ? 'You found the tiny paw print! The camera room door is open.' : 'You found it! Go back to the Holiday Heist.');
  };
  if (id === 'paw') {
    return (
      <button type="button" className={`hh-paw ${className}`} onClick={tap} aria-label="A tiny paw print">
        <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="#7a1c1c"><ellipse cx="12" cy="16" rx="5" ry="4" /><circle cx="6" cy="10" r="2.2" /><circle cx="10" cy="7" r="2.2" /><circle cx="14" cy="7" r="2.2" /><circle cx="18" cy="10" r="2.2" /></g></svg>
      </button>
    );
  }
  return <button type="button" className={`hh-hidden hh-hidden-${id} ${className}`} onClick={tap} aria-label="Something hidden"><img src={HIDDEN_PIC[id]} alt="" /></button>;
}

// ---------------------------------------------------------------- the watcher (mounted once in App.tsx)
// Active time: only while the student is tapping or moving, paused after 60 seconds idle (plan: "Active time counts
// only while the student is tapping or moving"). Songs: any song started in the app-wide music player.
export function HeistWatcher() {
  const loc = useLocation();
  const path = useRef(loc.pathname);
  path.current = loc.pathname;
  const role = useStore((s) => s.role);
  const sid = useStore((s) => s.currentStudentId);
  const { on, cfg } = useHeistForStudent(role === 'student' ? sid : null);
  const live = on && !isClosed(cfg);
  useEffect(() => {
    if (!live) return;
    let last = Date.now(), banked = 0, bankPath = path.current;
    const poke = () => { last = Date.now(); };
    const evs = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'];
    evs.forEach((e) => window.addEventListener(e, poke, { passive: true }));
    const flush = () => { if (banked >= 1) heistEvent({ type: 'time', app: bankPath, seconds: Math.round(banked) }); banked = 0; };
    const tick = window.setInterval(() => {
      if (path.current !== bankPath) { flush(); bankPath = path.current; }
      if (document.visibilityState === 'visible' && Date.now() - last < 60000) banked += 5;
      if (banked >= 30) flush();
    }, 5000);
    return () => { flush(); clearInterval(tick); evs.forEach((e) => window.removeEventListener(e, poke)); };
  }, [live]);
  useEffect(() => {
    if (!live) return;
    return useStore.subscribe((s, prev) => { if (s.playingTrackId && s.playingTrackId !== prev.playingTrackId) heistEvent({ type: 'song', id: s.playingTrackId }); });
  }, [live]);
  // Questions, finished games and watched videos ring the doorbell in lib/heist/bus.ts.
  useEffect(() => {
    if (!live) return;
    const on = (e: Event) => { const ev = (e as CustomEvent<HeistEvent>).detail; if (ev) heistEvent(ev); };
    window.addEventListener(HEIST_BUS, on);
    return () => window.removeEventListener(HEIST_BUS, on);
  }, [live]);
  return null;
}
