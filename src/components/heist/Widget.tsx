// Holiday Heist on the rest of the dashboard: the one dashboard widget (plan: "The dashboard widget") and the watcher
// that hears the E-Cards app (the Germany chapter's card to the Grinch). Version 2 has no hidden finds on the dashboard
// and no app or assessment tasks (her rule, Build Queue 909: "remove adding assessments app from task in general").
import { useEffect } from 'react';
import { useStore } from '../../store/store';
import { CLUE_COUNT, STOPS, TOY_ORDER } from '../../lib/heist/data';
import { canPlayDaily, dayOf, dayState, isClosed, isPlayer, questEnd, statusLine } from '../../lib/heist/state';
import { heistEvent, useHeistConfig, useHeistProgress } from '../../lib/heist/events';
import type { HiddenId } from '../../lib/heist/types';
import { HEIST_BUS } from '../../lib/heist/bus';
import { CONFIG_OWNER } from '../../lib/heist/events';
import { fetchStyleLook } from '../../lib/sync';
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
// app"): the chapter, the tasks here, clues found, toys found and today's clue, then the status line.
function Tracker({ p, today }: { p: ReturnType<typeof useHeistProgress>; today: string }) {
  const stop = p ? STOPS[p.stop] : STOPS.np;
  const done = p ? stop.tasks.filter((t) => p.tasks[t.id]?.done).length : 0;
  const daily = p ? dayState(p, today, today) : 'today';
  const rows: [string, string, number, number][] = [
    ['Chapter', p?.started ? stop.title.split(':')[0] : 'Not started yet', stop.chapter + (p?.started ? 1 : 0), 12],
    ['Here', `${done} of ${stop.tasks.length} steps`, done, stop.tasks.length || 1],
    ['Clues', `${p?.clues.length ?? 0} of ${CLUE_COUNT}`, p?.clues.length ?? 0, CLUE_COUNT],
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
      <div className={`hh-track-daily ${daily}`}>{daily === 'done' || daily === 'free' ? "Today's clue: found" : daily === 'today' ? "Today's clue is waiting" : 'No clue today'}</div>
    </div>
  );
}

export function HeistWidget({ sid, size }: { sid: string; size: 's' | 'm' | 'l' }) {
  const { cfg, p } = useHeistForStudent(sid);
  const now = new Date(), today = dayOf(now);
  const status = p ? statusLine(p, cfg, now) : 'New case! Tap to start.';
  return (
    <div className={`hh-widget ${size}`} aria-label={`Holiday Heist. ${status}`}>
      <span className="hh-widget-title">HOLIDAY HEIST</span>
      {size === 'l' && <Tracker p={p} today={today} />}
      <span className="hh-widget-status">{status}</span>
    </div>
  );
}
export function heistGlow(sid: string, p: ReturnType<typeof useHeistProgress>, cfg: ReturnType<typeof useHeistConfig>) {
  if (!p || isClosed(cfg)) return !p && isPlayer(cfg, sid);
  return canPlayDaily(p, dayOf(new Date()), dayOf(new Date()));
}
export const heistStatusText = (p: ReturnType<typeof useHeistProgress>, cfg: ReturnType<typeof useHeistConfig>) => `Holiday Heist. ${p ? statusLine(p, cfg) : 'New case! Tap to start.'}`;
export { questEnd };

// Version 2 hides nothing on the dashboard (the lost toys hide in the story scenes), so this shows nothing.
export function HiddenFind(_props: { id: HiddenId; className?: string }) { return null; }

// ---------------------------------------------------------------- the watcher (mounted once in App.tsx)
// Apps ring the doorbell in lib/heist/bus.ts; only a sent e-card counts for the quest now.
export function HeistWatcher() {
  const role = useStore((s) => s.role);
  const sid = useStore((s) => s.currentStudentId);
  const { on, cfg } = useHeistForStudent(role === 'student' ? sid : null);
  const live = on && !isClosed(cfg);
  useEffect(() => {
    if (!live) return;
    const hear = (e: Event) => { const ev = (e as CustomEvent<HeistEvent>).detail; if (ev?.type === 'ecard') heistEvent(ev); };
    window.addEventListener(HEIST_BUS, hear);
    return () => window.removeEventListener(HEIST_BUS, hear);
  }, [live]);
  // Build Queue 910: a signed-in student checks the teacher's quest setup every 30 seconds, so the widget lands on an
  // open dashboard soon after she presses Initiate Quest (and leaves it if she pauses or hides it).
  useEffect(() => {
    if (role !== 'student') return;
    let stop = false;
    const pull = async () => {
      const row = await fetchStyleLook(CONFIG_OWNER).catch(() => null);
      if (stop || !row) return;
      const cur = useStore.getState().styleLooks.find((r) => r.ownerId === CONFIG_OWNER);
      if (cur && JSON.stringify(cur.look) === JSON.stringify(row.look)) return;
      useStore.setState((s) => ({ styleLooks: [row, ...s.styleLooks.filter((r) => r.ownerId !== CONFIG_OWNER)] }));
    };
    void pull();
    const t = window.setInterval(() => { void pull(); }, 30000);
    return () => { stop = true; window.clearInterval(t); };
  }, [role]);
  return null;
}
