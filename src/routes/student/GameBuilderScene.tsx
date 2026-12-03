import { NumberControl } from './GameBuilderSettings';
import { useState } from 'react';
import { MOVES, type GameProject, type SceneThing, type ThingMove } from '../../lib/gameBuilder/model';

// Build Queue 842 (her words: "custom should always be a blank sandbox game"): the Scene tool for a sandbox game. The
// student adds every thing, names it, picks how it looks and how it moves, and taps the live game to put it where
// they want. Nothing is added for them. Pictures, drawings and moves on a path are in the Look tab, as for any thing.

const LOOKS = ['🐱', '🐶', '🐸', '🐔', '🦖', '🐟', '🦄', '🐉', '🤖', '👾', '🚀', '🛸', '🚗', '⚽', '🏀', '🍎', '🍕', '🍩', '🍪', '🧁', '🍌', '⭐', '💎', '🪙', '❤️', '⚡', '🔥', '💧', '❄️', '🌵', '🌳', '🌸', '🍄', '🪨', '🧱', '📦', '🏠', '🏰', '🚩', '🎈', '👻', '🐌', '🐝', '🕷️', '🦀', '🐙', '🐧', '🧙'];

const slug = (s: string, taken: string[]) => {
  const base = s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'thing';
  let id = base, n = 2; while (taken.includes(id)) id = `${base}${n++}`;
  return id;
};

export default function ScenePanel({ p, update, place }: { p: GameProject; update: (f: (q: GameProject) => GameProject) => void; place: (thingId: string) => void }) {
  const scene = p.design.scene ?? [];
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const set = (id: string, patch: Partial<SceneThing>) => update((q) => ({ ...q, design: { ...q.design, scene: (q.design.scene ?? []).map((t) => (t.id === id ? { ...t, ...patch } : t)) } }));
  const add = (emoji: string) => {
    const label = name.trim() || 'thing';
    const id = slug(label, scene.map((t) => t.id).concat(['any', 'hero']));
    const t: SceneThing = { id, name: label, emoji, x: 0.5, y: 0.5, move: scene.some((x) => x.move === 'player') ? 'still' : 'player', speed: 4, count: 1, size: 2 };
    update((q) => ({ ...q, design: { ...q.design, scene: [...(q.design.scene ?? []), t] } }));
    setAdding(false); setName(''); setOpen(id);
    place(id);
  };
  return (
    <div className="gbs-scene">
      <p className="gbx-muted gbx-small">Your game starts empty. Add each thing, then tap Place it and tap the live game where it goes.</p>
      {scene.map((t) => (
        <div key={t.id} className={`gbs-thing ${open === t.id ? 'picked' : ''}`}>
          <button type="button" className="gbs-emoji" onClick={() => setOpen(open === t.id ? null : t.id)} aria-label={`${t.name}, change it`}>{t.emoji}</button>
          <div className="gbs-row">
            <b>{t.name}</b>
            <span className="gbx-muted gbx-small">{MOVES.find(([m]) => m === t.move)?.[1]}{t.count > 1 ? `, ${t.count} of them` : ''}</span>
            <button type="button" className="gbx-btn" onClick={() => place(t.id)} style={{ whiteSpace: "nowrap" }}>Place it</button>
          </div>
          {open === t.id && (
            <div className="gbs-row" style={{ gridColumn: '1 / -1' }}>
              <label>Name <input type="text" value={t.name} maxLength={20} onChange={(e) => set(t.id, { name: e.target.value })} /></label>
              <label>How it moves
                <select value={t.move} onChange={(e) => set(t.id, { move: e.target.value as ThingMove })}>
                  {MOVES.map(([m, l]) => <option key={m} value={m}>{l}</option>)}
                </select>
              </label>
              {/* Build Queue 862: Scratch style sprite settings: size in percent, speed, weight and how many */}
              <div className="gbc-grid" style={{ width: '100%' }}>
                <NumberControl label="size" suffix="%" value={t.scale ?? [0, 65, 100, 150][t.size || 2]} min={25} max={300} step={5} onChange={(v) => set(t.id, { scale: v })} hint="100 is normal. Bigger numbers make it bigger." />
                {t.move !== 'still' && <NumberControl label="speed" value={t.speed} min={1} max={10} onChange={(v) => set(t.id, { speed: v })} hint="How fast it moves." />}
                {t.move === 'fall' && <NumberControl label="weight" value={t.weight ?? 5} min={1} max={10} onChange={(v) => set(t.id, { weight: v })} hint="Heavy things speed up faster as they fall." />}
                {t.move !== 'player' && <NumberControl label="how many" value={t.count} min={1} max={12} onChange={(v) => set(t.id, { count: v })} hint="How many start in the game." />}
              </div>
              <div className="gbs-pick" style={{ width: '100%' }}>{LOOKS.map((e) => <button key={e} type="button" onClick={() => set(t.id, { emoji: e })} aria-label={`Look like ${e}`}>{e}</button>)}</div>
              <button type="button" className="gbx-btn" onClick={() => { update((q) => ({ ...q, design: { ...q.design, scene: (q.design.scene ?? []).filter((x) => x.id !== t.id) }, rules: q.rules.filter((r) => r.whenArg !== t.id) })); setOpen(null); }}>Take it out of the game</button>
            </div>
          )}
        </div>
      ))}
      {adding ? (
        <div className="gbs-thing picked">
          <div className="gbs-row" style={{ gridColumn: '1 / -1' }}>
            <label>What is it called? <input type="text" value={name} maxLength={20} placeholder="like: apple" onChange={(e) => setName(e.target.value)} autoFocus /></label>
            <button type="button" className="gbx-btn" onClick={() => setAdding(false)}>Cancel</button>
          </div>
          <p className="gbx-small" style={{ gridColumn: '1 / -1', margin: 0 }}>Tap how it looks. You can change it later, or use a picture or your own drawing in Look.</p>
          <div className="gbs-pick" style={{ gridColumn: '1 / -1' }}>{LOOKS.map((e) => <button key={e} type="button" onClick={() => add(e)} aria-label={`Looks like ${e}`}>{e}</button>)}</div>
        </div>
      ) : <button type="button" className="gbx-btn gbx-primary" onClick={() => setAdding(true)}>Add a thing</button>}
    </div>
  );
}
