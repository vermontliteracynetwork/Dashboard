import { useStore } from '../store/store';
import { getEconomy } from './economy';
import { formatMoney } from './money';

// 973 Arcade Coins were a coin wallet bought with bank money (the `arcade:<studentId>` row in style_looks).
// Build Queue 1002 (2026-12-18, her pick "Buy with bank money"): every arcade game shop now takes bank money
// directly (src/lib/gameBank.ts), so Arcade Coins are retired. Coins a student still has are changed back into bank
// money once, at the rate they were bought (Economy Settings' old "Arcade Coins per $1", default 10 coins = $1),
// with a register row, and the wallet is set to 0.

const owner = (studentId: string) => `arcade:${studentId}`;
type Row = { coins?: number; refunded?: string };

export function refundArcadeCoins(studentId: string) {
  const st = useStore.getState();
  if (!studentId || !st.students.some((s) => s.id === studentId)) return;
  const row = (st.styleLooks.find((r) => r.ownerId === owner(studentId))?.look ?? {}) as Row;
  const coins = Math.max(0, Math.floor(row.coins ?? 0));
  if (!coins) return;
  const cents = Math.round((coins * 100) / getEconomy().arcadeCoinsPerDollar);
  st.mergeStyleRow(owner(studentId), { coins: 0, refunded: new Date().toISOString() });
  if (cents > 0) st.recordTransaction(studentId, cents, `🪙 Arcade Coins changed back to bank money: ${coins} coins (${formatMoney(cents)})`, '🪙', 'purchase-arcade');
}
