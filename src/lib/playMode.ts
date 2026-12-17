import { useStore } from '../store/store';
import { schoolDayISO } from './serverClock';

// Build Queue 730 (her words, on Live Class Overview: "add a button on the live view where i can press play mode/live
// mode. it should be a button that double clicks, always one option required"): a Learn mode / Play mode switch for
// each student, saved in the `playmode:<studentId>` row so it reaches the student's iPad. Picking Play opens Play mode
// for that student for the rest of the school day.
// V2 Phase 2 (Build Queue 986, plan section 5): her switch is the only way to open Play during school hours, and it
// also works for the whole class (`playmode:class`). The day is the school's day by the server's clock.
export const playModeOwner = (studentId: string) => `playmode:${studentId}`;
export const CLASS_PLAY_OWNER = 'playmode:class';
const isOnToday = (look: unknown) => {
  const r = look as { mode?: string; day?: string } | undefined;
  return r?.mode === 'play' && r.day === schoolDayISO();
};
export function useClassPlay(): boolean {
  return useStore((s) => isOnToday(s.styleLooks.find((x) => x.ownerId === CLASS_PLAY_OWNER)?.look));
}
/** True when she turned Play on for this student, or for the whole class, today. */
export function useTeacherPlay(studentId?: string | null, own = false): boolean {
  return useStore((s) => {
    if (!studentId) return false;
    const mine = isOnToday(s.styleLooks.find((x) => x.ownerId === playModeOwner(studentId))?.look);
    return own ? mine : mine || isOnToday(s.styleLooks.find((x) => x.ownerId === CLASS_PLAY_OWNER)?.look);
  });
}
export function setTeacherPlay(studentId: string, play: boolean) {
  useStore.getState().mergeStyleRow(playModeOwner(studentId), { mode: play ? 'play' : 'learn', day: schoolDayISO(), at: new Date().toISOString() });
}
export function setClassPlay(play: boolean) {
  useStore.getState().mergeStyleRow(CLASS_PLAY_OWNER, { mode: play ? 'play' : 'learn', day: schoolDayISO(), at: new Date().toISOString() });
}
