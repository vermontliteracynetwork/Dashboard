// Build Queue 804 and 806 (her words: "i need to be able to change/edit all settings from the live view that is
// responsive to the student screen" and "my live view also needs to be able to freeze and control the student
// screen, draw on it, etc."): the teacher's live view sends the student's device what to do over a realtime
// channel. The whole state goes out on every change and again every 2 seconds, so a device that reloads or
// joins late catches up by itself. Nothing here is saved to the database (the settings also go on the join
// code row, so a reload of the test keeps them).
import { useEffect, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import type { CheckInSettings } from './mathPlacement';

/** One pen line, points as fractions of the student's screen (0 to 1), x then y. */
export interface Stroke { c: string; w: number; p: number[] }
export interface LiveControl {
  frozen: boolean;
  /** Build Queue 892 (her words: "add so when i freeze, i can add a custom note"): shown on their frozen screen */
  note?: string;
  /** Build Queue 893: she lets the student leave the assessment before it is finished */
  allowLeave?: boolean;
  strokes: Stroke[];
  settings?: CheckInSettings;
  /** a tap the teacher made on the picture of the screen, played back on the device */
  tap?: { id: string; x: number; y: number };
  at: string;
}

const channelName = (studentId: string) => `mp-ctl-${studentId}`;
const BEAT_MS = 2000;

/** Teacher side: keep sending the latest control state. */
export function useControlSender(studentId: string | null, state: LiveControl) {
  const ch = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const latest = useRef(state);
  latest.current = state;
  useEffect(() => {
    if (!studentId || !isSupabaseConfigured) return;
    const c = supabase.channel(channelName(studentId), { config: { broadcast: { self: false, ack: false } } });
    c.subscribe();
    ch.current = c;
    const beat = window.setInterval(() => { c.send({ type: 'broadcast', event: 'ctl', payload: { ...latest.current, tap: undefined } }); }, BEAT_MS);
    return () => {
      window.clearInterval(beat);
      // the live view closed: let the student go (no freeze, no drawing left behind)
      c.send({ type: 'broadcast', event: 'ctl', payload: { ...latest.current, frozen: false, strokes: [], tap: undefined } }).finally(() => supabase.removeChannel(c));
      ch.current = null;
    };
  }, [studentId]);
  useEffect(() => {
    ch.current?.send({ type: 'broadcast', event: 'ctl', payload: state });
  }, [state]);
}

/** Student side: the latest control state from the teacher (null until the first one arrives). */
export function useControlReceiver(studentId: string | null): LiveControl | null {
  const [ctl, setCtl] = useState<LiveControl | null>(null);
  useEffect(() => {
    if (!studentId || !isSupabaseConfigured) return;
    let last = Date.now();
    // never stuck frozen: if the teacher's view goes quiet for 10 seconds, the freeze and drawing lift
    const watch = window.setInterval(() => {
      if (Date.now() - last > 10000) setCtl((prev) => (prev && (prev.frozen || prev.strokes.length) ? { ...prev, frozen: false, strokes: [] } : prev));
    }, 3000);
    const c = supabase.channel(channelName(studentId), { config: { broadcast: { self: false } } });
    c.on('broadcast', { event: 'ctl' }, ({ payload }) => setCtl((prev) => {
      last = Date.now();
      const next = payload as LiveControl;
      // a heartbeat carries no tap: keep the last tap id so it is not played twice
      return prev && !next.tap ? { ...next, tap: prev.tap } : next;
    })).subscribe();
    return () => { window.clearInterval(watch); supabase.removeChannel(c); };
  }, [studentId]);
  return ctl;
}

/** Points of a stroke as an SVG path in a box of the given size. */
export function strokePath(s: Stroke, w: number, h: number): string {
  let d = '';
  for (let i = 0; i + 1 < s.p.length; i += 2) d += `${i ? 'L' : 'M'}${(s.p[i] * w).toFixed(1)} ${(s.p[i + 1] * h).toFixed(1)}`;
  return d;
}
