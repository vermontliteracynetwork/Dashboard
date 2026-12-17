// Build Queue 789: a break in the middle of a Math check-in. The student
// picks Cinema, Music or the Arcade on the break choice board, the teacher
// sets 3 to 10 minutes, and a movable timer ring follows the student around
// the app. When it ends the ring rings and brings them back to the check-in,
// right at the next question. V2 (Build Queue 986): a break no longer turns
// games to Play mode; games keep their Learn mode questions.
import { useSyncExternalStore } from 'react';

export type BreakChoice = 'cinema' | 'music' | 'arcade' | 'gameBuilder';

export const BREAK_LABELS: Record<BreakChoice, string> = { cinema: 'Cinema', music: 'Music', arcade: 'Arcade', gameBuilder: 'Game Builder' };

/** One choice on the break board (Build Queue 793: the choices change every break). */
export interface BreakOption {
  id: string;
  kind: BreakChoice;
  title: string;
  route: string;
  /** a game's cover picture, or an emoji for Cinema and Music */
  cover?: string;
  icon?: string;
}

export interface ActiveBreak {
  code: string;
  studentId: string;
  choice: BreakChoice;
  option?: BreakOption;
  /** when the timer started and how long it runs */
  startedAt: number;
  minutes: number;
}

/** The check-in that is running on this device, so the Assessments app can pick it back up after a break. */
export interface ActiveTest {
  code: string;
  studentId: string;
}

const KEY = 'mp-break';
const TEST_KEY = 'mp-active-test';
const read = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* private mode */ } };

let current: ActiveBreak | null = typeof window === 'undefined' ? null : read<ActiveBreak>(KEY);
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export const getBreak = () => current;
export function startBreak(b: ActiveBreak) { current = b; write(KEY, b); emit(); }
export function endBreak() {
  // Build Queue 827: the only way back into a test without typing the code is the end of its break
  try { sessionStorage.setItem('mp-break-return', String(Date.now())); } catch { /* private mode */ }
  current = null; write(KEY, null); emit();
}
/** True once, right after a break ended (within 2 minutes). */
export function takeBreakReturn(): boolean {
  try {
    const t = Number(sessionStorage.getItem('mp-break-return') ?? 0);
    sessionStorage.removeItem('mp-break-return');
    return Date.now() - t < 120000;
  } catch { return false; }
}
export function useActiveBreak(): ActiveBreak | null {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current, () => current);
}
export const breakMsLeft = (b: ActiveBreak, now = Date.now()) => Math.max(0, b.startedAt + b.minutes * 60000 - now);

export const getActiveTest = () => read<ActiveTest>(TEST_KEY);
export const setActiveTest = (t: ActiveTest | null) => write(TEST_KEY, t);
