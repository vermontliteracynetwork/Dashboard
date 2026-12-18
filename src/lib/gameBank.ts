import { useStore } from '../store/store';
import { formatMoney } from './money';

// Build Queue 1002 (2026-12-17, her words: "As for the currency in all of the arcade games, it just needs to be
// changed to the universal currency. Everything else should stay the same about it for right now."; her pick
// 2026-12-18: "Buy with bank money"). The arcade games no longer pay their own coins, points or orbs. Right answers
// are the only way to earn (they pay the bank through payForAnswers), and a game's shop takes bank money.
// A game plugs in with useBankCents (the balance to show and check) and spendBank (bank money out, with a register
// row so every purchase shows in the student's bank history).

export function useBankCents(studentId: string | null | undefined): number {
  return useStore((s) => (studentId ? s.students.find((x) => x.id === studentId)?.coins ?? 0 : 0));
}
export const bankCents = (studentId: string) => useStore.getState().students.find((x) => x.id === studentId)?.coins ?? 0;

export type SpendResult = 'ok' | 'poor' | 'nobody';
/** Pays for a game item from the bank. 'poor' when the bank is short; nothing changes then. */
export function spendBank(studentId: string, cents: number, game: string, what: string, icon = '🎮'): SpendResult {
  const st = useStore.getState();
  if (!studentId || !st.students.some((s) => s.id === studentId)) return 'nobody';
  if (cents <= 0) return 'ok';
  if (bankCents(studentId) < cents) return 'poor';
  st.recordTransaction(studentId, -cents, `${icon} ${game}: ${what} (${formatMoney(cents)})`, icon, 'purchase-arcade', false, 'want');
  return 'ok';
}
