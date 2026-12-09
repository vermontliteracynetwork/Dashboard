// A tiny doorbell other apps ring when something the Holiday Heist might count happens (a question
// answered, a game finished, a video watched to the end). It carries no quest code, so the main
// bundle stays small; the HeistWatcher (loaded only while a quest is live) listens and does the work.
import type { HeistEvent } from './types';

export const HEIST_BUS = 'heist-event';
export function heistPing(ev: HeistEvent) {
  try { window.dispatchEvent(new CustomEvent<HeistEvent>(HEIST_BUS, { detail: ev })); } catch { /* old browser */ }
}
