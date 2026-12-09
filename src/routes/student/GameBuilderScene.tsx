import { ThingSettings } from './GameBuilderThing';
import { useState } from 'react';
import { MOVES, type GameProject, type SceneThing } from '../../lib/gameBuilder/model';

// Build Queue 842 (her words: "custom should always be a blank sandbox game"): the Scene tool for a sandbox game. The
// student adds every thing, names it, picks how it looks and how it moves, and taps the live game to put it where
// they want. Nothing is added for them. Pictures, drawings and moves on a path are in the Look tab, as for any thing.

const LOOKS = ['🐱', '🐶', '🐸', '🐔', '🦖', '🐟', '🦄', '🐉', '🤖', '👾', '🚀', '🛸', '🚗', '⚽', '🏀', '🍎', '🍕', '🍩', '🍪', '🧁', '🍌', '⭐', '💎', '🪙', '❤️', '⚡', '🔥', '💧', '❄️', '🌵', '🌳', '🌸', '🍄', '🪨', '🧱', '📦', '🏠', '🏰', '🚩', '🎈', '👻', '🐌', '🐝', '🕷️', '🦀', '🐙', '🐧', '🧙'];

const QUICK: [string, string, Partial<SceneThing>][] = [
  ['floor', '🧱', { surface: 'floor', y: 0.92 }],
  ['platform', '🧱', { surface: 'oneway', blocks: 3, y: 0.62 }],
  ['wall', '🧱', { surface: 'solid', blocks: 1, scale: 130 }],
  ['moving platform', '🧱', { surface: 'moving', blocks: 3, y: 0.5 }],
  ['trampoline', '🧱', { surface: 'bouncy', blocks: 2, y: 0.8 }],
  ['ice', '🧊', { surface: 'ice', blocks: 4, y: 0.75 }],
  ['ladder', '🪜', { surface: 'ladder', blocks: 4 }],
  ['breakable block', '🧱', { surface: 'breakable', blocks: 1, y: 0.4 }],
  ['pushable block', '📦', { surface: 'pushable', blocks: 1, y: 0.5 }],
  ['coin', '🪙', { job: 'collect', jobNum: 1, count: 5, scale: 70 }],
  ['spikes', '🔺', { job: 'hurt' }],
  ['heart', '❤️', { job: 'heal', scale: 70 }],
  ['key', '🔑', { job: 'key', scale: 70 }],
  ['door', '🚪', { job: 'door', scale: 150 }],
  ['checkpoint', '🚩', { job: 'checkpoint' }],
  ['goal', '🏁', { job: 'goal', scale: 120 }],
];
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
  const add = (emoji: string, preset?: Partial<SceneThing>) => {
    const label = preset?.name ?? (name.trim() || 'thing');
    const id = slug(label, scene.map((t) => t.id).concat(['any', 'hero']));
    const t: SceneThing = { id, name: label, emoji, x: 0.5, y: 0.5, move: !preset && !scene.some((x) => x.move === 'player') ? 'player' : 'still', speed: 4, count: 1, size: 2, ...preset };
    // floors and platforms need side view (falling) to stand on, so it turns on with the first one
    const side = !!preset?.surface && preset.surface !== 'solid' && preset.surface !== 'breakable' && preset.surface !== 'pushable';
    update((q) => ({ ...q, ...(side ? { settings: { ...q.settings, sideView: 1 } } : {}), design: { ...q.design, scene: [...(q.design.scene ?? []), t] } }));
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
            <div className="gbs-row" style={{ gridColumn: '1 / -1', flexDirection: 'column', alignItems: 'stretch' }}>
              {/* Build Queue 867: the same settings as the pop up card on the live game */}
              <ThingSettings p={p} t={t} update={update} />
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
      ) : (
        <>
          <button type="button" className="gbx-btn gbx-primary" onClick={() => setAdding(true)}>Add a thing</button>
          {/* Build Queue 867: one tap adds a ready made floor, platform, wall, coin and more; every part can be changed after */}
          <p className="gbx-small gbx-muted" style={{ margin: '6px 0 0' }}>Quick add:</p>
          <div className="gbs-quick">
            {QUICK.map(([label, emoji, preset]) => <button key={label} type="button" className="gbx-btn" onClick={() => add(emoji, { name: label, ...preset })}>{emoji} {label}</button>)}
          </div>
        </>
      )}
    </div>
  );
}
