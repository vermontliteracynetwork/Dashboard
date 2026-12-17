import { useState } from 'react';
import { useStore } from '../store/store';
import { useArcadeCoins } from '../lib/arcadeCoins';
import { GAME_BOOSTS, useBoostCounts } from '../lib/gamePowerups';
import { GLOVES } from '../games/skySlap/data';
import { displayName, type Save as CmSave } from '../games/creaturemon/data';

// Build Queue 996 (teacher 2026-12-17: "an inventory within the marketplace where they can see everythign that is
// purchased (streak freezes, skip passes, but also tabs for each of the games so they can see what they have)").
// One tab per game. Each reads that game's own save (the class server row first, then this iPad), so nothing new
// is stored here; it only shows what the student already has.

type Line = { label: string; value: string };
type Group = { title: string; items: string[] };
type GameView = { lines: Line[]; groups: Group[] };

const pretty = (id: string) => id.replace(/^w_/, '').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
function local<T>(key: string): Partial<T> {
  try { return (JSON.parse(localStorage.getItem(key) || '{}') as Partial<T>) ?? {}; } catch { return {}; }
}

type Looks = { ownerId: string; look: unknown }[];
const rowOf = <T,>(looks: Looks, owner: string) => (looks.find((r) => r.ownerId === owner)?.look ?? {}) as Partial<T>;

const GAMES: { id: string; name: string; icon: string; view: (sid: string, looks: Looks) => GameView }[] = [
  {
    id: 'skyslap', name: 'Sky Slap', icon: '🧤',
    view: (sid) => {
      const s = local<{ owned: string[]; equipped: string; badges: string[]; slaps: number }>(`skyslap:${sid}`);
      const owned = s.owned?.length ? s.owned : ['classic'];
      const names = owned.map((id) => GLOVES.find((g) => g.id === id)?.name ?? pretty(id));
      const on = GLOVES.find((g) => g.id === (s.equipped ?? 'classic'))?.name;
      return {
        lines: [{ label: 'Slaps', value: String(s.slaps ?? 0) }, { label: 'Gloves', value: `${owned.length} of ${GLOVES.length}` }, ...(on ? [{ label: 'Wearing', value: on }] : []), { label: 'Badges', value: String(s.badges?.length ?? 0) }],
        groups: [{ title: 'Your gloves', items: names }],
      };
    },
  },
  {
    id: 'creaturemon', name: 'Creaturemon', icon: '🐉',
    view: (sid, looks) => {
      const srv = rowOf<CmSave>(looks, `creaturemon:${sid}`);
      const s = Array.isArray(srv.mons) && srv.mons.length ? srv : local<CmSave>(`creaturemon:${sid}`);
      const mons = Array.isArray(s.mons) ? s.mons : [];
      return {
        lines: [{ label: 'Creatures', value: String(mons.length) }, { label: 'Orbs', value: String(s.orbs ?? 10) }, { label: 'Berries', value: String(s.berries ?? 0) }, { label: 'Wins', value: String(s.wins ?? 0) }],
        groups: [{ title: 'Your creatures', items: mons.map((m) => { try { return `${displayName(m)} (level ${m.level})`; } catch { return pretty(m.formId); } }) }],
      };
    },
  },
  {
    id: 'rocketchickens', name: 'Rocket Chickens', icon: '🐔',
    view: (sid, looks) => {
      const srv = rowOf<{ coins: number; cannons: string[]; chickens: string[]; jets: string[]; gliders: string[]; best: number }>(looks, `rocketchickens:${sid}`);
      const s = srv.cannons ? srv : local<typeof srv>(`rocketchickens:${sid}`);
      return {
        lines: [{ label: 'Coins', value: String(s.coins ?? 0) }, { label: 'Best launch', value: String(s.best ?? 0) }],
        groups: [
          { title: 'Cannons', items: (s.cannons ?? ['farm']).map(pretty) },
          { title: 'Chickens', items: (s.chickens ?? ['rooster']).map(pretty) },
          { title: 'Jets', items: (s.jets ?? ['rocket3']).map(pretty) },
          { title: 'Gliders', items: (s.gliders ?? ['paper']).map(pretty) },
        ],
      };
    },
  },
  {
    id: 'tycoon', name: 'Bakery Tycoon', icon: '🧁',
    view: (sid, looks) => {
      const s = rowOf<{ coins: number; total: number; stickers: string[]; lines: Record<string, { ovens: number; baker: boolean }> }>(looks, `tycoon:${sid}`);
      const lines = s.lines ?? { cupcake: { ovens: 1, baker: false } };
      return {
        lines: [{ label: 'Coins', value: String(Math.floor(s.coins ?? 0)) }, { label: 'Treats sold', value: String(Math.floor(s.total ?? 0)) }],
        groups: [
          { title: 'Bakery lines', items: Object.entries(lines).map(([id, o]) => `${pretty(id)}: ${o.ovens} oven${o.ovens === 1 ? '' : 's'}${o.baker ? ', a baker' : ''}`) },
          { title: 'Stickers', items: (s.stickers ?? []).map(pretty) },
        ],
      };
    },
  },
  {
    id: 'restaurant', name: 'Restaurant', icon: '🍔',
    view: (sid, looks) => {
      const srv = rowOf<{ money: number; level: number; decor: string[]; tables: number; ovens: number; mcyoga: boolean }>(looks, `diner:${sid}`);
      const s = srv.level != null ? srv : local<typeof srv>(`rt-save:${sid}`);
      return {
        lines: [{ label: 'Restaurant money', value: String(Math.floor(s.money ?? 0)) }, { label: 'Level', value: String(s.level ?? 1) }, { label: 'Tables', value: String(s.tables ?? 0) }, { label: 'Ovens', value: String(s.ovens ?? 0) }, ...(s.mcyoga ? [{ label: 'McYoga', value: 'Yours' }] : [])],
        groups: [{ title: 'Decorations', items: (s.decor ?? []).map(pretty) }],
      };
    },
  },
  {
    id: 'yoga', name: "Yoga's Revenge", icon: '🐶',
    view: (sid) => {
      const s = local<{ points: number; inv: Record<string, number>; dogs: Record<string, number>; socks: number; harness: boolean; collar: boolean }>(`yoga.save3.${sid}`);
      const inv = Object.entries(s.inv ?? {}).filter(([, n]) => (n ?? 0) > 0);
      return {
        lines: [{ label: 'Coins', value: String(s.points ?? 50) }, { label: 'Socks', value: String(s.socks ?? 0) }, { label: 'Dogs', value: String(Object.keys(s.dogs ?? {}).length) }],
        groups: [
          { title: 'Items', items: inv.map(([id, n]) => `${pretty(id)} x${n}`) },
          { title: 'Gear', items: [s.harness ? 'Harness' : '', s.collar ? 'Collar' : ''].filter(Boolean) },
        ],
      };
    },
  },
  {
    id: 'alchemy', name: 'Alchemy', icon: '⚗️',
    view: (sid, looks) => {
      const s = rowOf<{ disc: string[] }>(looks, `alchemy:${sid}`);
      return { lines: [{ label: 'Things discovered', value: String(s.disc?.length ?? 0) }], groups: [{ title: 'Discoveries', items: (s.disc ?? []).map(pretty) }] };
    },
  },
  {
    id: 'wordsearch', name: 'Word Search', icon: '🔎',
    view: (sid, looks) => {
      const s = rowOf<{ themes: Record<string, number> }>(looks, `wordsearch:${sid}`);
      const t = Object.keys(s.themes ?? {});
      return { lines: [{ label: 'Puzzles finished', value: String(t.length) }], groups: [{ title: 'Finished themes', items: t.map(pretty) }] };
    },
  },
];

export default function GameInventory({ sid }: { sid: string }) {
  const [game, setGame] = useState(GAMES[0].id);
  const looks = useStore((s) => s.styleLooks) as Looks;
  const coins = useArcadeCoins(sid);
  const boosts = useBoostCounts(sid);
  const g = GAMES.find((x) => x.id === game) ?? GAMES[0];
  const v = g.view(sid, looks);
  const myBoosts = GAME_BOOSTS.filter((b) => b.game === g.name && (boosts[b.id] ?? 0) > 0);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="content-well row space-between" style={{ alignItems: 'center' }}>
        <strong style={{ fontSize: '0.9rem' }}>🪙 Arcade Coins: {coins}</strong>
        <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>One coin wallet for every arcade game</span>
      </div>
      <div className="row-wrap" style={{ gap: 8 }} role="tablist">
        {GAMES.map((x) => (
          <button key={x.id} role="tab" aria-selected={x.id === game} className={`btn ${x.id === game ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: 44 }} onClick={() => setGame(x.id)}>
            {x.icon} {x.name}
          </button>
        ))}
      </div>
      <div className="row-wrap" style={{ gap: 8 }}>
        {v.lines.map((l) => (
          <div key={l.label} className="content-well stack" style={{ gap: 0, padding: '8px 14px', minWidth: 110 }}>
            <span style={{ fontSize: '0.72rem', opacity: 0.75 }}>{l.label}</span>
            <strong style={{ fontSize: '1rem' }}>{l.value}</strong>
          </div>
        ))}
      </div>
      {myBoosts.length > 0 && (
        <div>
          <strong style={{ fontSize: '0.85rem' }}>Power-Ups</strong>
          <div className="row-wrap" style={{ gap: 6, marginTop: 6 }}>
            {myBoosts.map((b) => <span key={b.id} className="tag-pill">{b.icon} {b.name} x{boosts[b.id]}</span>)}
          </div>
        </div>
      )}
      {v.groups.map((gr) => (
        <div key={gr.title}>
          <strong style={{ fontSize: '0.85rem' }}>{gr.title}</strong>
          {gr.items.length === 0
            ? <p style={{ opacity: 0.7, fontSize: '0.82rem', margin: '4px 0 0' }}>Nothing here yet. Play {g.name} to get some!</p>
            : <div className="row-wrap" style={{ gap: 6, marginTop: 6 }}>{gr.items.map((it, i) => <span key={`${it}-${i}`} className="tag-pill">{it}</span>)}</div>}
        </div>
      ))}
    </div>
  );
}
