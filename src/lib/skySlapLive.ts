// Build Queue 930 (2026-12-15): Sky Slap Live. Two students on two iPads play in the same arena.
// A host's game is listed for everyone on the Live screen (Supabase realtime presence, nothing saved), and the
// game itself runs over one broadcast channel per room: join, go, ready, count, then positions, slaps and Oofs.
import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import type { ArenaId } from '../games/skySlap/data';

// On a computer with no class server (development only), two tabs of the same browser can still play Live.
const local = !isSupabaseConfigured && import.meta.env.DEV && typeof BroadcastChannel !== 'undefined';
export const liveReady = isSupabaseConfigured || local;

export interface LiveGame { room: string; host: string; hostId: string; arena: ArenaId; team: boolean; byOofs: boolean; goal: number; secs: number; at: number }

const LOBBY = 'skyslap-live-lobby';

/** Everyone on the Live screen sees the hosted games; a host also lists its own game while `mine` is set. */
export function useLiveLobby(on: boolean, mine: LiveGame | null, myId: string): LiveGame[] {
  const [games, setGames] = useState<LiveGame[]>([]);
  useEffect(() => {
    if (!on || !liveReady) { setGames([]); return; }
    if (local) {
      const bc = new BroadcastChannel(LOBBY); const seen = new Map<string, { g: LiveGame; t: number }>();
      bc.onmessage = (e) => { const g = (e.data as { game?: LiveGame }).game; if (g && g.hostId !== myId) seen.set(g.room, { g, t: Date.now() }); };
      const beat = window.setInterval(() => {
        if (mine) bc.postMessage({ game: mine });
        for (const [k, v] of seen) if (Date.now() - v.t > 2500) seen.delete(k);
        setGames([...seen.values()].map((v) => v.g).sort((a, b) => a.at - b.at));
      }, 700);
      return () => { window.clearInterval(beat); bc.close(); };
    }
    const c = supabase.channel(LOBBY, { config: { presence: { key: `${myId}-${Math.random().toString(36).slice(2, 7)}` } } });
    const read = () => {
      const st = c.presenceState<{ game?: LiveGame }>();
      const list: LiveGame[] = [];
      for (const k of Object.keys(st)) for (const m of st[k]) if (m.game && m.game.hostId !== myId) list.push(m.game);
      setGames(list.sort((a, b) => a.at - b.at));
    };
    c.on('presence', { event: 'sync' }, read).subscribe((s) => { if (s === 'SUBSCRIBED' && mine) void c.track({ game: mine }); });
    return () => { void c.untrack(); supabase.removeChannel(c); };
  }, [on, mine, myId]);
  return games;
}

export interface Room { send: (ev: string, p: Record<string, unknown>) => void; close: () => void }

/** Open a game room. Every message from the other iPad comes to `onMsg`. */
export function openRoom(room: string, onMsg: (ev: string, p: Record<string, unknown>) => void, onOpen?: () => void): Room {
  if (local) {
    const bc = new BroadcastChannel(`skyslap-room-${room}`);
    bc.onmessage = (e) => { const p = e.data as { ev: string; p: Record<string, unknown> }; if (p?.ev) onMsg(p.ev, p.p ?? {}); };
    window.setTimeout(() => onOpen?.(), 0);
    return { send: (ev, p) => bc.postMessage({ ev, p }), close: () => bc.close() };
  }
  const c = supabase.channel(`skyslap-room-${room}`, { config: { broadcast: { self: false, ack: false } } });
  let open = false; const queue: [string, Record<string, unknown>][] = [];
  c.on('broadcast', { event: 'm' }, ({ payload }) => { const p = payload as { ev: string; p: Record<string, unknown> }; if (p?.ev) onMsg(p.ev, p.p ?? {}); })
    .subscribe((s) => { if (s === 'SUBSCRIBED') { open = true; for (const [e, p] of queue.splice(0)) void c.send({ type: 'broadcast', event: 'm', payload: { ev: e, p } }); onOpen?.(); } });
  return {
    send: (ev, p) => { if (!open) { if (ev !== 'st') queue.push([ev, p]); return; } void c.send({ type: 'broadcast', event: 'm', payload: { ev, p } }); },
    close: () => { supabase.removeChannel(c); },
  };
}
