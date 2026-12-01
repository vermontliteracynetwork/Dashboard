// Build Queue 830 (her words: "show a notice if the student has left the site and is not on the view any more (show if
// they are in a game with like "On break on dashboard" but if they leave the site and are on a different site or app put
// a note"): while a student has an assessment going, their device says where it is every 3 seconds (which dashboard
// screen, and whether the dashboard is the app on screen). Over a realtime channel; nothing is saved.
import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabaseClient';

export interface Presence { route: string; place: string; visible: boolean; at: string }
const channelName = (studentId: string) => `mp-here-${studentId}`;

/** Student side: send where this device is. Returns a stop function. */
export function startPresence(studentId: string, where: () => { route: string; place: string }): () => void {
  if (!isSupabaseConfigured) return () => {};
  const ch = supabase.channel(channelName(studentId), { config: { broadcast: { self: false, ack: false } } });
  ch.subscribe();
  const send = () => ch.send({ type: 'broadcast', event: 'here', payload: { ...where(), visible: document.visibilityState === 'visible', at: new Date().toISOString() } satisfies Presence });
  const t = window.setInterval(send, 3000);
  const onVis = () => send();
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', onVis);
  window.setTimeout(send, 500);
  return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onVis); supabase.removeChannel(ch); };
}

/** Teacher side: the latest word from the student's device. */
export function usePresence(studentId: string | null): Presence | null {
  const [p, setP] = useState<Presence | null>(null);
  useEffect(() => {
    if (!studentId || !isSupabaseConfigured) return;
    const ch = supabase.channel(channelName(studentId), { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'here' }, ({ payload }) => setP(payload as Presence)).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [studentId]);
  return p;
}
