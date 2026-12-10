// Human voices for read-aloud (teacher 2026-10-12: "tts voices need to be completely human, no more
// robot sounds"). When the app's voice service is set up (api/tts.ts, OPENAI_API_KEY in Vercel), every
// read-aloud plays a real neural voice; otherwise callers fall back to the most human device voice.
//
// Build Queue 911 (her words: "the sound is not working. make it work on click and also auto"): iPads only let a
// page play sound that a tap started. A new Audio() for every line was blocked whenever the line started on its
// own (the Holiday Heist story, a new chapter), and the device voice was blocked too, so nothing played. Now one
// audio player is unlocked by the student's first tap anywhere and reused for every line, so later lines can start
// by themselves; and a line that was still blocked plays on the very next tap instead of being lost.
let ready: boolean | null = null;
if (typeof window !== 'undefined') {
  fetch('/api/tts?probe=1').then((r) => { ready = r.ok; }).catch(() => { ready = false; });
}

const SILENT = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
let player: HTMLAudioElement | null = null;
const el = () => (player ??= new Audio());
let unlocked = false;
let busy = false; // a line is loading or playing on the shared player
let token = 0;
let pending: (() => void) | null = null;

// Runs `fn` on the student's next tap or key press (a line the browser would not let start by itself).
export function deferUntilTap(fn: () => void) { pending = fn; }

function onGesture() {
  if (!unlocked) {
    if (busy) unlocked = true; // already playing, so this page is allowed to play sound
    else {
      const a = el();
      try { a.src = SILENT; a.volume = 0; void a.play().then(() => { unlocked = true; a.volume = 1; }).catch(() => { a.volume = 1; }); } catch { /* no audio */ }
    }
    try {
      const sy = window.speechSynthesis;
      if (sy && !sy.speaking && !sy.pending) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; sy.speak(u); }
    } catch { /* no device voice */ }
  }
  const run = pending; pending = null;
  if (run) { if (player) player.volume = 1; run(); }
}
if (typeof window !== 'undefined') {
  for (const t of ['pointerdown', 'touchend', 'click', 'keydown']) window.addEventListener(t, onGesture, { capture: true, passive: true });
}

export function stopCloudVoice() {
  token += 1; busy = false; pending = null;
  if (player) { try { player.pause(); } catch { /* fine */ } }
}
// Anything that stops speech with speechSynthesis.cancel() stops a human voice too.
if (typeof window !== 'undefined' && window.speechSynthesis) {
  const sy = window.speechSynthesis, cancel = sy.cancel.bind(sy);
  try { sy.cancel = () => { stopCloudVoice(); cancel(); }; } catch { /* read-only on this browser */ }
}
export interface VoiceEvents { onstart: (() => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
// Plays `text` in a human voice. Returns null when the service is not set up (use the device voice);
// `fallback` runs if the audio cannot load.
export function playCloudVoice(text: string, voice: string, rate = 1, fallback?: () => void): VoiceEvents | null {
  if (!ready || !text.trim()) return null;
  stopCloudVoice();
  window.speechSynthesis?.cancel();
  const my = ++token;
  const a = el();
  const ev: VoiceEvents = { onstart: null, onend: null, onerror: null };
  let failed = false, started = false;
  const mine = () => my === token;
  const fail = () => { if (!mine() || failed) return; failed = true; busy = false; ev.onerror?.(); fallback?.(); };
  a.onplaying = () => { if (!mine() || started) return; started = true; ev.onstart?.(); };
  a.onended = () => { if (!mine()) return; busy = false; ev.onend?.(); };
  a.onerror = () => fail();
  a.volume = 1;
  a.src = `/api/tts?v=${encodeURIComponent(voice)}&text=${encodeURIComponent(text.trim().slice(0, 900))}`;
  const r = Math.min(1.4, Math.max(0.7, rate));
  a.defaultPlaybackRate = r; a.playbackRate = r;
  busy = true;
  const go = () => {
    if (!mine()) return;
    a.play().catch((e: unknown) => {
      if (!mine()) return;
      // Blocked until the student taps: play this same line on the next tap (it stays on screen meanwhile).
      if ((e as { name?: string })?.name === 'NotAllowedError') deferUntilTap(() => { if (mine()) a.play().catch(fail); });
      else fail();
    });
  };
  go();
  return ev;
}
