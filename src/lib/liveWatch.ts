// Build Queue 855 (her words: "live mode should always be an actual view of what the student is seeing"): while the
// teacher has a student's Live View open, her page sends a small "watching" beat every 2 seconds. The student's
// device sends pictures of its screen (src/lib/screenShare.ts) only while those beats keep coming, so iPads are not
// busy taking pictures when nobody is looking. Nothing is saved.
import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const channelName = (studentId: string) => `mp-watch-${studentId}`;
const BEAT_MS = 2000;
const QUIET_MS = 7000;

/** Teacher side: say "I am watching" while this page is open. */
export function useWatchBeacon(studentId: string | null) {
  useEffect(() => {
    if (!studentId || !isSupabaseConfigured) return;
    const c = supabase.channel(channelName(studentId), { config: { broadcast: { self: false, ack: false } } });
    c.subscribe();
    const beat = () => { void c.send({ type: 'broadcast', event: 'watch', payload: { at: Date.now() } }); };
    const t = window.setInterval(beat, BEAT_MS);
    window.setTimeout(beat, 300);
    return () => { window.clearInterval(t); supabase.removeChannel(c); };
  }, [studentId]);
}

/** Student side: true while a teacher's Live View of this student is open. */
export function useBeingWatched(studentId: string | null): boolean {
  const [watched, setWatched] = useState(false);
  useEffect(() => {
    if (!studentId || !isSupabaseConfigured) return;
    let last = 0;
    const c = supabase.channel(channelName(studentId), { config: { broadcast: { self: false } } });
    c.on('broadcast', { event: 'watch' }, () => { last = Date.now(); setWatched(true); }).subscribe();
    const t = window.setInterval(() => { if (last && Date.now() - last > QUIET_MS) setWatched(false); }, 2000);
    return () => { window.clearInterval(t); supabase.removeChannel(c); setWatched(false); };
  }, [studentId]);
  return watched;
}
