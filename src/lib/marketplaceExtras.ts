import { useStore } from '../store/store';
import { pushMarketplaceItem } from './sync';
import type { MarketplaceItem } from '../types';

// The marketplace_items table has no model_path column, so a seeded home
// item's model is read back from its id (`home-<model name>`), see
// rowToMarketplaceItem in sync.ts.
// Marketplace additions from the teacher's 2026-10-08 list: "in game power
// ups and IRL prizes need to be added" and "add all home items like
// furniture in their own category". Added once (remembered in the
// `market-seeds` style_looks row), with stable ids, so anything she edits
// or deletes later stays the way she left it.

const SEEDS_OWNER = 'market-seeds';
const PRIZES_SEED = 'irl-prizes-2026-10-08';
// Teacher 2026-10-08, the same day: "remove all IRL prizes from marketplace. keep category but remove all that you added".
const PRIZES_REMOVED = 'irl-prizes-removed-2026-10-08';
const HOME_SEED = 'home-items-2026-10-08';
const FURNITURE_REMOVED = 'furniture-removed-v2-2026-12-17';
// Teacher 2026-10-09: "remove all current real world prizes. they are not applicable to me. only add
// minecraft coin redeeming to start". Every prize already in the shop (hers too) is removed once, then
// the five Minecoin redeeming prizes go in. Her rate: $10 in game = $1 USD.
const ALL_PRIZES_REMOVED = 'all-prizes-removed-2026-10-09';
const MINECOIN_SEED = 'minecoin-prizes-2026-10-09';
const minecoin = (coins: number, usd: number): Seed => ({
  id: `prize-minecoin-${coins}`, kind: 'prize', name: `${coins.toLocaleString('en-US')} Minecoins`, icon: `/marketplace/minecoins/${coins}.png`,
  price: usd * 10 * 100, category: 'Minecoin redeeming', tags: ['Minecraft'],
  description: `A $${usd} USD Minecraft Minecoin code (${coins.toLocaleString('en-US')} Minecoins). Show your teacher to redeem it.`,
});
export const MINECOIN_PRIZES: Seed[] = [minecoin(320, 2), minecoin(1020, 6), minecoin(1720, 10), minecoin(3500, 20), minecoin(8800, 50)];

type Seed = Omit<MarketplaceItem, 'createdAt'>;
const prize = (id: string, name: string, icon: string, dollars: number, description: string): Seed =>
  ({ id: `prize-irl-${id}`, kind: 'prize', name, icon, price: dollars * 100, category: 'Real-life prizes', tags: [], description });

export const IRL_PRIZES: Seed[] = [
  prize('sticker', 'Sticker of your choice', '🌟', 5, 'Pick a sticker from the sticker box.'),
  prize('prizebox', 'Prize box pick', '🎁', 10, 'Choose one thing from the prize box.'),
  prize('music', 'Pick the class music', '🎵', 8, 'Choose the music for work time.'),
  prize('drawing', '10 minutes of drawing time', '🎨', 10, 'Draw or color for 10 minutes.'),
  prize('game', '15 minutes of a game with a friend', '🎲', 15, 'Play a board or card game with a friend.'),
  prize('seat', 'Sit anywhere for the day', '💺', 15, 'Pick your seat for the whole day.'),
  prize('helper', 'Teacher helper for the day', '🧑‍🏫', 15, 'Be the teacher helper for one day.'),
  prize('snack', 'Special snack', '🍪', 20, 'Pick a special snack.'),
  prize('lunch', 'Lunch with the teacher', '🥪', 30, 'Eat lunch with your teacher.'),
];

export async function seedMarketplaceExtras(): Promise<void> {
  const s = useStore.getState();
  const done = ((s.styleLooks.find((r) => r.ownerId === SEEDS_OWNER)?.look as { done?: string[] } | undefined)?.done) ?? [];
  const have = new Set(s.marketplaceItems.map((it) => it.id));
  const add: Seed[] = [];
  const nowDone = [...done];
  // The starter real-life prizes are no longer added, and the ones already added are taken away once.
  if (!done.includes(PRIZES_SEED)) nowDone.push(PRIZES_SEED);
  if (!done.includes(PRIZES_REMOVED)) {
    for (const id of IRL_PRIZES.map((p) => p.id)) if (have.has(id)) s.deleteMarketplaceItem(id);
    nowDone.push(PRIZES_REMOVED);
  }
  if (!done.includes(ALL_PRIZES_REMOVED)) {
    for (const it of s.marketplaceItems) if (it.kind === 'prize' && !it.id.startsWith('prize-minecoin-')) s.deleteMarketplaceItem(it.id);
    nowDone.push(ALL_PRIZES_REMOVED);
  }
  if (!done.includes(MINECOIN_SEED)) {
    add.push(...MINECOIN_PRIZES);
    nowDone.push(MINECOIN_SEED);
  }
  // V2 Phase 1 (Build Queue 976): homes are gone, so home furniture is no longer seeded and is taken out of the shop once.
  if (!done.includes(HOME_SEED)) nowDone.push(HOME_SEED);
  if (!done.includes(FURNITURE_REMOVED)) {
    for (const it of s.marketplaceItems) if (it.kind === 'furniture') s.deleteMarketplaceItem(it.id);
    nowDone.push(FURNITURE_REMOVED);
  }
  if (nowDone.length === done.length) return;
  const now = new Date().toISOString();
  const fresh: MarketplaceItem[] = add.filter((it) => !have.has(it.id)).map((it) => ({ ...it, createdAt: now }));
  if (fresh.length) {
    useStore.setState((st) => ({ marketplaceItems: [...st.marketplaceItems, ...fresh] }));
    fresh.forEach((it) => pushMarketplaceItem(it));
  }
  useStore.getState().mergeStyleRow(SEEDS_OWNER, { done: nowDone });
}
