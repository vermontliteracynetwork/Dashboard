// Holiday Heist sounds (her sound map in the plan), from the Cozy Christmas SFX, Raw Signal slots and Rasterloom packs.
// Sound effects and narration have separate controls (plan: "Sound effects and narration have separate volume
// controls"), saved on this device. The dashboard's own sound switch (miniSfx) still silences everything.
import { sfxOn } from '../miniSfx';

export type HeistSound =
  | 'festive-click' | 'festive-confirm' | 'festive-reward' | 'glass-bauble-ting' | 'sleigh-bells-2' | 'sleigh-bells' | 'snowball-throw'
  | 'box-open' | 'slot_spin_button' | 'slot_reel_stop' | 'slot_win_small' | 'slot_win_big' | 'slot_jackpot_alarm' | 'coin_payout_pour'
  | 'slot_lever_pull' | 'ice-crack' | 'tinsel-shimmer' | 'step-snow' | 'music-box' | 'fire-crackle' | 'jinglevictory' | 'gifttada'
  | 'frostsparkle' | 'windloopcalm' | 'gift-reveal' | 'paper-crinkle' | 'hand-bell' | 'festive-jingle' | 'blizzard-gust';

export interface HeistSettings { sfx: number; voice: boolean; fire: boolean }
const KEY = 'heist-settings';
// Read-aloud is always on for the whole quest (Build Queue 905), so voice is always true.
export function heistSettings(): HeistSettings {
  try { const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<HeistSettings>; return { sfx: r.sfx ?? 0.7, voice: true, fire: r.fire ?? false }; } catch { return { sfx: 0.7, voice: true, fire: false }; }
}
export function setHeistSettings(patch: Partial<HeistSettings>) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...heistSettings(), ...patch })); } catch { /* full */ }
}
const FILE: Partial<Record<HeistSound, string>> = {};
export function hs(name: HeistSound, vol = 1) {
  const v = heistSettings().sfx * vol;
  if (v <= 0 || !sfxOn()) return;
  try { const a = new Audio(`/heist/sfx/${FILE[name] ?? name}.mp3`); a.volume = Math.min(1, v); void a.play().catch(() => undefined); } catch { /* no audio */ }
}
// A quiet loop (the case-board fire, the Antarctica wind). Returns a stop function.
export function loop(name: HeistSound, vol = 0.25): () => void {
  const v = heistSettings().sfx * vol;
  if (v <= 0 || !sfxOn()) return () => undefined;
  try {
    const a = new Audio(`/heist/sfx/${FILE[name] ?? name}.mp3`); a.loop = true; a.volume = Math.min(1, v); void a.play().catch(() => undefined);
    return () => { try { a.pause(); } catch { /* fine */ } };
  } catch { return () => undefined; }
}
