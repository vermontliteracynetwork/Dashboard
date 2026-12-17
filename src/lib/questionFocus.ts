import { useStore } from '../store/store';
import type { QuestionSet } from '../types';

// Build Queue 337 (her words: "when i click the focus star, a menu should appear where i can select all student or
// select the students it is a focus for"): a starred set can be a focus for everyone or for chosen students only.
// The chosen students live in the `qs-focus` style row ({ map: { [setId]: studentId[] } }); no list means everyone,
// so older stars keep working and no new database column is needed.
const FOCUS_OWNER = 'qs-focus';

type FocusMap = Record<string, string[]>;
const rowOf = <T,>(owner: string): T => ((useStore.getState().styleLooks.find((r) => r.ownerId === owner)?.look as { map?: T } | undefined)?.map ?? ({} as T));

// Is this set a focus for the student (the one playing unless given)?
export function focusFor(qs: QuestionSet, studentId?: string | null): boolean {
  if (!qs.isFocus) return false;
  const list = rowOf<FocusMap>(FOCUS_OWNER)[qs.id];
  if (!list?.length) return true;
  const sid = studentId ?? useStore.getState().currentStudentId;
  return !sid || list.includes(sid);
}

// Build Queue 408: the empty map lives outside the store selector. A selector that returns a brand-new {} each time
// makes the store think something changed on every check, and the screen re-renders forever (React error 185, the
// teacher Assignments page crash).
const NO_FOCUS: FocusMap = {};
export function useFocusStudents() {
  const map = useStore((s) => (s.styleLooks.find((r) => r.ownerId === FOCUS_OWNER)?.look as { map?: FocusMap } | undefined)?.map) ?? NO_FOCUS;
  const merge = useStore((s) => s.mergeStyleRow);
  return { map, set: (setId: string, ids: string[] | undefined) => { const m = { ...map }; if (ids?.length) m[setId] = ids; else delete m[setId]; merge(FOCUS_OWNER, { map: m }); } };
}
