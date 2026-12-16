import { useStore } from '../store/store';
import { getEconomy } from './economy';
import { playModeOn } from './learnPlay';
import { formatMoney } from './money';

// 973 Arcade Coins (teacher 2026-12-16: "an engine (that will eventually be on all arcade games) where students can
// use their actual dashboard bank money to buy in game coins to purchse other gloves").
// One coin wallet per student, shared by every arcade game. Coins are bought with real Class Cash from the bank
// (a register row for every purchase, so nothing changes silently), and spent inside a game. The wallet is the
// `arcade:<studentId>` row in style_looks (no new SQL), so it follows the student to any iPad.
// A game plugs in with useArcadeCoins (the balance), buyArcadeCoins (bank money in) and spendArcadeCoins (coins out).

export const COIN_PACKS = [10, 25, 50, 100];
const owner = (studentId: string) => `arcade:${studentId}`;
type Row = { coins?: number; log?: { at: string; game: string; what: string; coins: number }[] };

const row = (studentId: string) => (useStore.getState().styleLooks.find((r) => r.ownerId === owner(studentId))?.look ?? {}) as Row;
export const coinBalance = (studentId: string) => Math.max(0, Math.floor(row(studentId).coins ?? 0));
export function useArcadeCoins(studentId: string | null | undefined): number {
  const r = useStore((s) => (studentId ? s.styleLooks.find((x) => x.ownerId === owner(studentId)) : undefined));
  return Math.max(0, Math.floor(((r?.look ?? {}) as Row).coins ?? 0));
}
/** What a pack of coins costs in bank money (cents), at the teacher's rate in Economy Settings. */
export const packPriceCents = (coins: number) => Math.round((coins * 100) / getEconomy().arcadeCoinsPerDollar);

function write(studentId: string, coins: number, game: string, what: string, delta: number) {
  const log = [{ at: new Date().toISOString(), game, what, coins: delta }, ...(row(studentId).log ?? [])].slice(0, 30);
  useStore.getState().mergeStyleRow(owner(studentId), { coins, log });
}

export type BuyResult = 'ok' | 'poor' | 'play' | 'nobody';
/** Turns bank money into coins. Takes the money from the bank with a register row. */
export function buyArcadeCoins(studentId: string, coins: number, game: string): BuyResult {
  const st = useStore.getState();
  const student = st.students.find((s) => s.id === studentId);
  if (!student) return 'nobody';
  if (playModeOn()) return 'play';
  const cents = packPriceCents(coins);
  if (student.coins < cents) return 'poor';
  st.recordTransaction(studentId, -cents, `Arcade Coins: ${coins} coins for ${game} (${formatMoney(cents)})`, '🪙', 'purchase-arcade', false, 'want');
  write(studentId, coinBalance(studentId) + coins, game, `Bought ${coins} coins`, coins);
  return 'ok';
}
/** Spends coins on something in a game. False if there aren't enough. */
export function spendArcadeCoins(studentId: string, coins: number, game: string, what: string): boolean {
  const have = coinBalance(studentId);
  if (!studentId || have < coins) return false;
  write(studentId, have - coins, game, what, -coins);
  return true;
}
