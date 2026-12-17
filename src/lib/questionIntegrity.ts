import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/store';
import type { MadLibQuestion, Subject, SymbolQuestion, Task } from '../types';
import { serverNow } from './serverClock';

// V2 Phase 2 (Build Queue 976 and 986, plan section 7; her words: "anti-gaming is a serious priority"). Everything here
// is saved on the student (style_looks rows), not the iPad, so another iPad, a reload or switching apps changes nothing.
//
// 1. A question cannot be left to get out of it: the open question is saved the moment it shows (`pendingq:<id>`) and
//    cleared when it is answered. If the student leaves, reloads or switches apps, it comes back first, wherever they go.
// 2. Misses in a row: 5 in a row pauses the game for a 30 second "let's slow down" break that cannot be closed, and she
//    gets an Inbox note.
// 3. Too fast: 3 answers in a row tapped the moment the answers unlock pause the game for 30 seconds.
// 4. Every leave, skip, too-fast answer, miss streak and pause is logged (`integrity:<id>`) for her integrity panel.

export interface PendingQuestion {
  prompt: string;
  choices: string[];
  correctIndex: number;
  imageUrl?: string;
  imageAlt?: string;
  typed?: SymbolQuestion | MadLibQuestion;
  game?: string;
  at: string;
}

export type IntegrityKind = 'left' | 'skipped' | 'fast' | 'pause-fast' | 'pause-miss';
export interface IntegrityEvent { kind: IntegrityKind; at: string; game?: string; prompt?: string }
interface IntegrityRow { events?: IntegrityEvent[]; pauseUntil?: number; pauseWhy?: 'fast' | 'miss' }

export const PAUSE_MS = 30_000;
export const MISSES_TO_PAUSE = 5;
export const FAST_TO_PAUSE = 3;
/** An answer tapped within this long after the answers unlock counts as too fast. */
export const FAST_AFTER_UNLOCK_MS = 800;
const KEEP_EVENTS = 300;

export const pendingOwner = (studentId: string) => `pendingq:${studentId}`;
export const integrityOwner = (studentId: string) => `integrity:${studentId}`;

/** How long the answers stay locked so the question gets read: longer for longer questions (3 to 9 seconds). */
export function readLockMs(prompt: string, choices: string[]): number {
  const words = [prompt, ...choices].join(' ').split(/\s+/).filter(Boolean).length;
  return Math.max(3000, Math.min(9000, words * 250));
}

export function usePendingQuestion(studentId: string | null | undefined): PendingQuestion | null {
  return useStore((s) => {
    if (!studentId) return null;
    const look = s.styleLooks.find((r) => r.ownerId === pendingOwner(studentId))?.look as { q?: PendingQuestion | null } | undefined;
    return look?.q ?? null;
  });
}
export function savePendingQuestion(studentId: string, q: Omit<PendingQuestion, 'at'>) {
  useStore.getState().mergeStyleRow(pendingOwner(studentId), { q: { ...q, at: new Date().toISOString() } });
}
export function clearPendingQuestion(studentId: string) {
  const st = useStore.getState();
  const cur = st.styleLooks.find((r) => r.ownerId === pendingOwner(studentId))?.look as { q?: PendingQuestion | null } | undefined;
  if (cur?.q) st.mergeStyleRow(pendingOwner(studentId), { q: null });
}

const rowOf = (studentId: string): IntegrityRow =>
  (useStore.getState().styleLooks.find((r) => r.ownerId === integrityOwner(studentId))?.look as IntegrityRow | undefined) ?? {};

export function logIntegrity(studentId: string, kind: IntegrityKind, extra?: { game?: string; prompt?: string }) {
  const events = [...(rowOf(studentId).events ?? []), { kind, at: new Date().toISOString(), ...extra }].slice(-KEEP_EVENTS);
  useStore.getState().mergeStyleRow(integrityOwner(studentId), { events });
}

export function useIntegrityEvents(studentId: string): IntegrityEvent[] {
  return useStore((s) => (s.styleLooks.find((r) => r.ownerId === integrityOwner(studentId))?.look as IntegrityRow | undefined)?.events ?? EMPTY);
}
const EMPTY: IntegrityEvent[] = [];

/** An open slow-down pause for this student (re-checked every second while it runs), or null. */
export function usePause(studentId: string | null | undefined): { until: number; why: 'fast' | 'miss' } | null {
  const row = (s: ReturnType<typeof useStore.getState>) => (studentId ? s.styleLooks.find((x) => x.ownerId === integrityOwner(studentId))?.look as IntegrityRow | undefined : undefined);
  const until = useStore((s) => row(s)?.pauseUntil ?? 0);
  const why = useStore((s) => row(s)?.pauseWhy ?? 'miss');
  const [now, setNow] = useState(() => serverNow().getTime());
  const on = until > now;
  useEffect(() => {
    if (until <= serverNow().getTime()) return;
    const t = window.setInterval(() => setNow(serverNow().getTime()), 1000);
    return () => window.clearInterval(t);
  }, [until]);
  useEffect(() => { setNow(serverNow().getTime()); }, [until]);
  return useMemo(() => (on ? { until, why } : null), [on, until, why]);
}

// Counters for "in a row", kept per student for this visit.
const inRow = new Map<string, { misses: number; fast: number }>();
const counts = (sid: string) => { let c = inRow.get(sid); if (!c) { c = { misses: 0, fast: 0 }; inRow.set(sid, c); } return c; };

function startPause(studentId: string, why: 'fast' | 'miss', game?: string, prompt?: string) {
  const events = [...(rowOf(studentId).events ?? []), { kind: (why === 'fast' ? 'pause-fast' : 'pause-miss') as IntegrityKind, at: new Date().toISOString(), game, prompt }].slice(-KEEP_EVENTS);
  useStore.getState().mergeStyleRow(integrityOwner(studentId), { events, pauseUntil: serverNow().getTime() + PAUSE_MS, pauseWhy: why });
  if (why === 'miss') {
    // Her Inbox note, the same kind of note a struggling quiz question makes.
    const task = { id: 'v2-slow-down', title: `Slow down break: ${MISSES_TO_PAUSE} misses in a row${game ? ` in ${game}` : ''}` } as Task;
    useStore.getState().flagQuizStruggle(studentId, 'math' as Subject, task, prompt ?? '');
  }
}

/** Record one answer. Returns true when it starts a pause. */
export function noteAnswer(studentId: string, right: boolean, fast: boolean, game?: string, prompt?: string): boolean {
  const c = counts(studentId);
  c.misses = right ? 0 : c.misses + 1;
  c.fast = fast ? c.fast + 1 : 0;
  if (fast) logIntegrity(studentId, 'fast', { game, prompt });
  if (c.misses >= MISSES_TO_PAUSE) { c.misses = 0; c.fast = 0; startPause(studentId, 'miss', game, prompt); return true; }
  if (c.fast >= FAST_TO_PAUSE) { c.fast = 0; c.misses = 0; startPause(studentId, 'fast', game, prompt); return true; }
  return false;
}
