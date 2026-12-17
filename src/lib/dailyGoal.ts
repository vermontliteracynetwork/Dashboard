import { useStore } from '../store/store';
import { schoolDayISO } from './serverClock';

// Build Queue 994 (her words, 987: "a default assignment in the system of 30 questions answered correctly from the
// adaptive engine each school day monday-friday. when those questions are answered correctly, then play mode can unlock
// for the rest of the school day"): every student's built-in Daily Goal. Right answers to adaptive engine questions
// (in any game, Quiz Mode or an adaptive assignment) are counted per school day in the `engineday:<studentId>` row.
// 30 of them on a school day opens Play for the rest of that day (learnPlay.tsx). The streak counts the same answers
// (Build Queue 995, streak.ts).
export const DAILY_GOAL = 30;
export const engineDayOwner = (studentId: string) => `engineday:${studentId}`;
interface EngineDay { day?: string; right?: number }

const rightOf = (look: unknown, day = schoolDayISO()) => { const r = look as EngineDay | undefined; return r?.day === day ? r.right ?? 0 : 0; };

/** Right engine answers today (school day, server clock). */
export function engineRightToday(studentId: string): number {
  return rightOf(useStore.getState().styleLooks.find((r) => r.ownerId === engineDayOwner(studentId))?.look);
}
export function useEngineRightToday(studentId: string | null | undefined): number {
  return useStore((s) => (studentId ? rightOf(s.styleLooks.find((r) => r.ownerId === engineDayOwner(studentId))?.look) : 0));
}
export const useDailyGoalMet = (studentId: string | null | undefined) => useEngineRightToday(studentId) >= DAILY_GOAL;

/** One right answer to an adaptive engine question. */
export function recordEngineRight(studentId: string) {
  const n = engineRightToday(studentId) + 1;
  useStore.getState().mergeStyleRow(engineDayOwner(studentId), { day: schoolDayISO(), right: n });
}
