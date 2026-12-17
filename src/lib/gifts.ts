import { useStore } from '../store/store';
import { addFreeze } from './streak';

// Build Queue 996 (her words, 987: "give every student one streak freeze ... I want a full animation thing that pops up on
// their dashboard like a celebration achievement if i "gift" them something like i am doing with the streak freezes"):
// a gift from the teacher is added to the student at once (a Streak Freeze or a Skip Pass) and waits in the
// `gifts:<studentId>` row until the student's Computer plays the celebration (GiftCelebration.tsx).
export type GiftKind = 'freeze' | 'skip';
export interface Gift { id: string; kind: GiftKind; n: number; note?: string; at: string }
interface GiftRow { pending?: Gift[]; seen?: string[]; welcomeFreeze?: boolean }
export const giftOwner = (studentId: string) => `gifts:${studentId}`;

export const GIFT_INFO: Record<GiftKind, { one: string; many: string; img: string; what: string }> = {
  freeze: { one: 'Streak Freeze', many: 'Streak Freezes', img: '🧊', what: 'It keeps your streak safe on a day you miss.' },
  skip: { one: 'Skip Pass', many: 'Skip Passes', img: '🎫', what: 'Use it to skip one question you are stuck on.' },
};
export const giftName = (g: Pick<Gift, 'kind' | 'n'>) => `${g.n === 1 ? 'a' : g.n} ${g.n === 1 ? GIFT_INFO[g.kind].one : GIFT_INFO[g.kind].many}`;

const rowOf = (studentId: string) => (useStore.getState().styleLooks.find((r) => r.ownerId === giftOwner(studentId))?.look as GiftRow | undefined) ?? {};

/** Give a student a gift: the item now, the celebration next time their Computer is open. */
export function giveGift(studentId: string, kind: GiftKind, n = 1, note?: string) {
  const st = useStore.getState();
  if (kind === 'freeze') addFreeze(studentId, n);
  else { const s = st.students.find((x) => x.id === studentId); if (s) st.updateStudent(studentId, { skipTokens: (s.skipTokens ?? 0) + n }); }
  const gift: Gift = { id: `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, kind, n, ...(note ? { note } : {}), at: new Date().toISOString() };
  st.mergeStyleRow(giftOwner(studentId), { pending: [...(rowOf(studentId).pending ?? []), gift] });
}

const NO_GIFTS: Gift[] = [];
export function usePendingGifts(studentId: string | null | undefined): Gift[] {
  return useStore((s) => (studentId ? (s.styleLooks.find((r) => r.ownerId === giftOwner(studentId))?.look as GiftRow | undefined)?.pending : undefined)) ?? NO_GIFTS;
}
export function markGiftSeen(studentId: string, id: string) {
  const r = rowOf(studentId);
  useStore.getState().mergeStyleRow(giftOwner(studentId), { pending: (r.pending ?? []).filter((g) => g.id !== id), seen: [...(r.seen ?? []), id].slice(-50) });
}

/** Her one time gift (987: "give every student one streak freeze"): each student gets it once, from their own Computer. */
export function giveWelcomeFreeze(studentId: string) {
  if (rowOf(studentId).welcomeFreeze) return;
  useStore.getState().mergeStyleRow(giftOwner(studentId), { welcomeFreeze: true });
  giveGift(studentId, 'freeze', 1, 'A gift from your teacher!');
}
