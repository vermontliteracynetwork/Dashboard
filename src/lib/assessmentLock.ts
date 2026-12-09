// Build Queue 893 (her words: "in assessments, stuednets should not be able to leave until the total set number of
// questions was completed"): while a student is in the middle of an assessment, the main menu is hidden and the
// test has no Leave button. Breaks still go to their break and come back. The teacher can let them out from her
// live view ("Let them leave").
import { useSyncExternalStore } from 'react';

let locked = false;
const subs = new Set<() => void>();

export function setAssessmentLocked(v: boolean) {
  if (locked === v) return;
  locked = v;
  subs.forEach((f) => f());
}

export function useAssessmentLocked(): boolean {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => locked);
}
