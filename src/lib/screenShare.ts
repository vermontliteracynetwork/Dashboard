// Build Queue 791 (her words: "i want thier screen view to be a literal image exactly as they are seeing the screen. no
// adjustments. it will likely be horizontal ipad size"): while a Math check-in runs, the student's device takes a
// picture of its whole screen every 2.5 seconds and sends it straight to the teacher's live view over a realtime
// channel (nothing is saved to the database). The picture is the page exactly as drawn, pen drawing and tools included.
import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const EVERY_MS = 1500; // Build Queue 806: quicker, so the teacher's taps and drawing line up with what is on screen
const WIDTH = 1024; // a landscape iPad is 1024 points wide
const channelName = (studentId: string) => `mp-screen-${studentId}`;

export interface ScreenFrame { img: string; at: string; w: number; h: number }

/** Start sending this device's screen. Returns a stop function. */
export function startScreenShare(studentId: string): () => void {
  if (!isSupabaseConfigured || typeof window === 'undefined') return () => {};
  let stopped = false;
  let busy = false;
  let fontCss: string | undefined;
  const ch = supabase.channel(channelName(studentId), { config: { broadcast: { self: false, ack: false } } });
  ch.subscribe();
  const shoot = async () => {
    if (stopped || busy || document.hidden) return;
    busy = true;
    try {
      const { toJpeg, getFontEmbedCSS } = await import('html-to-image');
      fontCss ??= await getFontEmbedCSS(document.body).catch(() => '');
      const w = window.innerWidth, h = window.innerHeight;
      const scale = Math.min(1, WIDTH / w);
      const img = await toJpeg(document.body, {
        quality: 0.55, width: w, height: h, canvasWidth: Math.round(w * scale), canvasHeight: Math.round(h * scale), pixelRatio: 1,
        fontEmbedCSS: fontCss, backgroundColor: '#FFF6E9', cacheBust: false,
        style: { transform: `translate(${-window.scrollX}px, ${-window.scrollY}px)` },
      });
      if (!stopped) await ch.send({ type: 'broadcast', event: 'frame', payload: { img, at: new Date().toISOString(), w, h } satisfies ScreenFrame });
    } catch { /* a missed picture is fine; the next one comes in 2.5 seconds */ }
    busy = false;
  };
  const t = window.setInterval(shoot, EVERY_MS);
  window.setTimeout(shoot, 600);
  return () => { stopped = true; window.clearInterval(t); supabase.removeChannel(ch); };
}

/** The latest picture of a student's screen, for the teacher. */
export function useScreenFrames(studentId: string | null): ScreenFrame | null {
  const [frame, setFrame] = useState<ScreenFrame | null>(null);
  useEffect(() => {
    if (!studentId || !isSupabaseConfigured) return;
    const ch = supabase.channel(channelName(studentId), { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'frame' }, ({ payload }) => setFrame(payload as ScreenFrame)).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [studentId]);
  return frame;
}
