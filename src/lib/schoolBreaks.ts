import { useStore } from '../store/store';
import { serverNow } from './serverClock';

// Build Queue 992 (her words, 987: "allow me to set break periods where the default should be play mode and students can
// turn to learn mode to earn money", "set dates for all students", "from today (now) until january 4 at 12am, default
// mode will be play mode universally"): break periods for the whole class. During a break, Learn is not required on
// school days: games start in Play and a student may pick Learn to earn. Saved in the `breaks:class` style row
// ({ list: Break[], removed: string[] }); the winter break is built in and she can remove it like any other.
export interface SchoolBreak { id: string; label: string; start: string; end: string }
export const BREAKS_OWNER = 'breaks:class';

// January 4, 2027 at 12AM school time (Eastern, UTC-5 in winter): Learn comes back that Monday at 9AM.
export const BUILT_IN_BREAKS: SchoolBreak[] = [
  { id: 'winter-2026', label: 'Winter break', start: '2026-12-17T00:00:00-05:00', end: '2027-01-04T00:00:00-05:00' },
];

interface BreakRow { list?: SchoolBreak[]; removed?: string[] }
const NO_ROW: BreakRow = {};
const listOf = (row: BreakRow | undefined): SchoolBreak[] => {
  const removed = new Set(row?.removed ?? []);
  return [...BUILT_IN_BREAKS, ...(row?.list ?? [])].filter((b) => !removed.has(b.id)).sort((a, b) => a.start.localeCompare(b.start));
};
const rowNow = () => useStore.getState().styleLooks.find((r) => r.ownerId === BREAKS_OWNER)?.look as BreakRow | undefined;

export const breaksNow = (): SchoolBreak[] => listOf(rowNow());
export function useBreaks(): SchoolBreak[] {
  const row = useStore((s) => s.styleLooks.find((r) => r.ownerId === BREAKS_OWNER)?.look as BreakRow | undefined) ?? NO_ROW;
  return listOf(row);
}

/** The break going on at this moment (by the server's clock), if any. */
export function breakAt(d: Date = serverNow(), list: SchoolBreak[] = breaksNow()): SchoolBreak | undefined {
  const t = d.getTime();
  return list.find((b) => Date.parse(b.start) <= t && t < Date.parse(b.end));
}

export function addBreak(b: Omit<SchoolBreak, 'id'>) {
  const row = rowNow() ?? {};
  const id = `brk-${Date.now().toString(36)}`;
  useStore.getState().mergeStyleRow(BREAKS_OWNER, { list: [...(row.list ?? []), { ...b, id }], removed: row.removed ?? [] });
}
export function removeBreak(id: string) {
  const row = rowNow() ?? {};
  const builtIn = BUILT_IN_BREAKS.some((b) => b.id === id);
  useStore.getState().mergeStyleRow(BREAKS_OWNER, {
    list: (row.list ?? []).filter((b) => b.id !== id),
    removed: builtIn ? [...new Set([...(row.removed ?? []), id])] : row.removed ?? [],
  });
}
