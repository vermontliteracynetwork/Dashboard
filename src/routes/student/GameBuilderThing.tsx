import { useState } from 'react';
import { NumberControl, ToggleControl, SelectControl, InfoTip } from './GameBuilderSettings';
import SettingsControls from './GameBuilderSettings';
import {
  JOBS, MOVES, POWER_COLLECT, POWER_EFFECTS, POWER_LOOKS, POWER_WHERE, SOUNDS, SURFACES, newPower, settingsOf,
  type GameProject, type PowerUp, type SceneThing,
} from '../../lib/gameBuilder/model';

// Build Queue 867 (her words: "those settings arent always perminate and native for the game everywhere an all assets,
// they can be specific to just one or a few things"; her answer 9: "pop up card when tapped"): every setting a thing
// can have, used by the pop up card on the live game and by the Scene list. A thing's own gravity, weight, bounce and
// slipperiness start as "use the game's" (her answer 2) until the student changes them. Build Queue 868: the Power ups
// section, every choice as a drop down, switch or number, each with an i button.

type Up = (f: (q: GameProject) => GameProject) => void;
const LOOKS = ['🐱', '🐶', '🐸', '🦖', '🐟', '🦄', '🤖', '👾', '🚀', '⚽', '🍎', '🍩', '⭐', '💎', '🪙', '❤️', '🔑', '🚪', '🚩', '🏁', '🧱', '🪨', '🌳', '🍄', '☁️', '🧊', '🪜', '🌀', '🔥', '🐌', '🐝', '🦀', '👻', '🧙', '📦', '🎁'];

export function setThing(update: Up, id: string, patch: Partial<SceneThing>) {
  update((q) => ({ ...q, design: { ...q.design, scene: (q.design.scene ?? []).map((t) => (t.id === id ? { ...t, ...patch } : t)) } }));
}
export function setPower(update: Up, id: string, patch: Partial<PowerUp>) {
  update((q) => ({ ...q, design: { ...q.design, powers: (q.design.powers ?? []).map((w) => (w.id === id ? { ...w, ...patch } : w)) } }));
}

/** A number the thing can have on its own, or leave to the game ("use the game's"). */
function OwnNumber({ label, own, game, min, max, onChange, hint }: { label: string; own: number | undefined; game: number; min: number; max: number; onChange: (v: number | undefined) => void; hint: string }) {
  return (
    <div className="gbt-sec">
      <ToggleControl label={`own ${label}`} on={own !== undefined} onChange={(v) => onChange(v ? game : undefined)} hint={`Off: it uses the game's ${label} (${game}). On: it has its own ${label}, just for this thing.`} />
      {own !== undefined && <NumberControl label={label} value={own} min={min} max={max} onChange={onChange} hint={hint} />}
    </div>
  );
}

export function ThingSettings({ p, t, update, place }: { p: GameProject; t: SceneThing; update: Up; place?: (id: string) => void }) {
  const st = settingsOf(p);
  const set = (patch: Partial<SceneThing>) => setThing(update, t.id, patch);
  const surf = t.surface ?? 'none';
  const player = t.move === 'player';
  const others = (p.design.scene ?? []).filter((x) => x.id !== t.id);
  return (
    <>
      <section className="gbt-sec">
        <h4>Looks</h4>
        <label className="gbc-label">Name <input className="gbc-text" type="text" value={t.name} maxLength={20} onChange={(e) => set({ name: e.target.value })} /></label>
        <div className="gbt-looks">{LOOKS.map((e) => <button key={e} type="button" className={t.emoji === e ? 'on' : ''} onClick={() => set({ emoji: e })} aria-label={`Look like ${e}`}>{e}</button>)}</div>
        <NumberControl label="size" suffix="%" value={t.scale ?? [0, 65, 100, 150][t.size || 2]} min={25} max={300} step={5} onChange={(v) => set({ scale: v })} hint="100 is normal. Bigger numbers make it bigger." />
        {place && <button type="button" className="gbx-btn" onClick={() => place(t.id)}>Place it: tap the game where it goes</button>}
      </section>
      <section className="gbt-sec">
        <h4>What it is</h4>
        <SelectControl label="to stand on or bump into" value={surf} options={SURFACES} onChange={(v) => set({ surface: v, ...(v !== 'none' && t.move === 'player' ? { move: 'still' } : {}) })}
          hint="Walls, floors and platforms. Most of these work best with side view (falling) on in Settings." />
        {surf !== 'none' && surf !== 'floor' && <NumberControl label={surf === 'ladder' ? 'height (blocks)' : 'width (blocks)'} value={t.blocks ?? (surf === 'solid' || surf === 'breakable' || surf === 'pushable' ? 1 : 3)} min={1} max={20} onChange={(v) => set({ blocks: v })} hint="How many blocks long it is." />}
        <SelectControl label="its job" value={t.job ?? 'none'} options={JOBS} onChange={(v) => set({ job: v })} hint="What it does when the player touches it. Your rules in Blocks still work too." />
        {(t.job === 'collect' || t.job === 'heal') && <NumberControl label={t.job === 'collect' ? 'points' : 'lives it gives'} value={t.jobNum ?? 1} min={1} max={t.job === 'collect' ? 100 : 9} onChange={(v) => set({ jobNum: v })} hint={t.job === 'collect' ? 'How many points you get.' : 'How many lives you get back.'} />}
        {t.job === 'talk' && <label className="gbc-label">What it says <input className="gbc-text" type="text" maxLength={60} value={t.jobArg ?? ''} placeholder="Hi! Find the key." onChange={(e) => set({ jobArg: e.target.value })} /></label>}
        {t.job === 'teleport' && <SelectControl label="sends you to" value={t.jobArg ?? ''} options={[['', 'pick a thing'] as [string, string], ...others.map((x) => [x.id, `${x.emoji} ${x.name}`] as [string, string])]} onChange={(v) => set({ jobArg: v })} hint="The thing the player lands next to." />}
        {t.job === 'power' && <p className="gbx-small gbx-muted">Make power ups in the Power ups tab.</p>}
      </section>
      <section className="gbt-sec">
        <h4>How it moves</h4>
        <SelectControl label="moves" value={t.move} options={MOVES.map(([m, l]) => [m, l] as [typeof m, string])} onChange={(v) => set({ move: v })} hint="Only one thing should be moved by the player." />
        {!player && t.move !== 'still' && <NumberControl label="speed" value={t.speed} min={1} max={10} onChange={(v) => set({ speed: v })} hint="How fast it moves." />}
        {player && <NumberControl label="player speed (whole game)" value={st.heroSpeed} min={1} max={10} onChange={(v) => update((q) => ({ ...q, settings: { ...settingsOf(q), heroSpeed: v } }))} hint="How fast the player moves." />}
        {!player && surf === 'none' && t.move !== 'fall' && <ToggleControl label="falls with gravity" on={!!t.falls} onChange={(v) => set({ falls: v })} hint="On: it falls down and lands on floors and platforms, like the player in side view." />}
        {!player && surf === 'none' && <NumberControl label="how many" value={t.count} min={1} max={12} onChange={(v) => set({ count: v })} hint="How many start in the game." />}
        {surf !== 'none' && surf !== 'floor' && <NumberControl label="how many" value={t.count} min={1} max={12} onChange={(v) => set({ count: v })} hint="Copies go up like stairs." />}
      </section>
      {(player || t.falls || t.move === 'fall') && (
        <section className="gbt-sec">
          <h4>Its own physics</h4>
          <OwnNumber label="gravity" own={t.gravity} game={st.gravity} min={0} max={10} onChange={(v) => set({ gravity: v })} hint="How hard it is pulled down. 0 means it floats up and away off the top of the screen." />
          <NumberControl label="weight" value={t.weight ?? st.weight} min={1} max={10} onChange={(v) => set({ weight: v })} hint="Heavy things fall faster and stop slowly." />
          <OwnNumber label="bounciness" own={t.bounce} game={st.bounce} min={0} max={10} onChange={(v) => set({ bounce: v })} hint="How much it bounces when it lands. 0 is no bounce." />
          {player && <OwnNumber label="slippery" own={t.slippery} game={st.slippery} min={0} max={10} onChange={(v) => set({ slippery: v })} hint="How much the player slides after you let go." />}
          {player && <OwnNumber label="jump height" own={t.jumpHeight} game={st.jumpHeight} min={1} max={10} onChange={(v) => set({ jumpHeight: v })} hint="How high this player jumps." />}
        </section>
      )}
      {surf === 'pushable' && (
        <section className="gbt-sec">
          <h4>Pushing</h4>
          <NumberControl label="weight" value={t.weight ?? 5} min={1} max={10} onChange={(v) => set({ weight: v })} hint="Light blocks slide fast when pushed. Heavy blocks push slowly." />
          <OwnNumber label="gravity" own={t.gravity} game={st.gravity} min={0} max={10} onChange={(v) => set({ gravity: v })} hint="In side view the block falls and lands. 0 means it stays up in the air." />
        </section>
      )}
      {!player && others.some((x) => x.move !== 'player') && <CopyTo p={p} t={t} update={update} />}
      <button type="button" className="gbx-btn" onClick={() => update((q) => ({ ...q, design: { ...q.design, scene: (q.design.scene ?? []).filter((x) => x.id !== t.id) }, rules: q.rules.filter((r) => r.whenArg !== t.id) }))}>Take it out of the game</button>
    </>
  );
}

// Build Queue 867 (her words: settings "can be specific to just one or a few things"): give this thing's settings to
// a few other things at once. The player and the things not picked keep their own.
const COPY_KEYS: (keyof SceneThing)[] = ['surface', 'blocks', 'job', 'jobNum', 'move', 'speed', 'scale', 'falls', 'gravity', 'weight', 'bounce', 'slippery'];
function CopyTo({ p, t, update }: { p: GameProject; t: SceneThing; update: Up }) {
  const [pick, setPick] = useState<string[]>([]);
  const [done, setDone] = useState('');
  const list = (p.design.scene ?? []).filter((x) => x.id !== t.id && x.move !== 'player');
  const copy = () => {
    const patch: Partial<SceneThing> = {};
    for (const k of COPY_KEYS) (patch as Record<string, unknown>)[k] = t[k];
    update((q) => ({ ...q, design: { ...q.design, scene: (q.design.scene ?? []).map((x) => (pick.includes(x.id) ? { ...x, ...patch } : x)) } }));
    setDone(`Done: ${pick.length} ${pick.length === 1 ? 'thing has' : 'things have'} the same settings.`); setPick([]);
  };
  return (
    <section className="gbt-sec">
      <h4>Same settings for other things <InfoTip label="Same settings" text="Pick other things, then tap Give them these settings. They get what this thing is, its job, how it moves, its size and its own physics. Their name and look stay the same." /></h4>
      <div className="gbt-looks">
        {list.map((x) => (
          <button key={x.id} type="button" className={pick.includes(x.id) ? 'on' : ''} aria-pressed={pick.includes(x.id)} style={{ width: 'auto', padding: '0 10px', fontSize: '1rem' }}
            onClick={() => { setDone(''); setPick((v) => (v.includes(x.id) ? v.filter((i) => i !== x.id) : [...v, x.id])); }}>{x.emoji} {x.name}</button>
        ))}
      </div>
      <button type="button" className="gbx-btn" disabled={!pick.length} onClick={copy}>{pick.length ? `Give ${pick.length === 1 ? 'it' : `these ${pick.length}`} these settings` : 'Pick things first'}</button>
      {done && <p className="gbx-small gbx-muted" role="status" style={{ margin: 0 }}>{done}</p>}
    </section>
  );
}

export function PowerSettings({ p, w, update, place }: { p: GameProject; w: PowerUp; update: Up; place?: (id: string) => void }) {
  const set = (patch: Partial<PowerUp>) => setPower(update, w.id, patch);
  const breakables = (p.design.scene ?? []).filter((t) => t.surface === 'breakable');
  const fx = POWER_EFFECTS.find(([e]) => e === w.effect);
  return (
    <>
      <section className="gbt-sec">
        <h4>Name and look</h4>
        <label className="gbc-label">Name <input className="gbc-text" type="text" value={w.name} maxLength={20} onChange={(e) => set({ name: e.target.value })} /></label>
        <div className="gbt-looks">{POWER_LOOKS.map((e) => <button key={e} type="button" className={w.emoji === e ? 'on' : ''} onClick={() => set({ emoji: e })} aria-label={`Look like ${e}`}>{e}</button>)}</div>
      </section>
      <section className="gbt-sec">
        <h4>How it works</h4>
        <SelectControl label="what it does" value={w.effect} options={POWER_EFFECTS} onChange={(v) => set({ effect: v })} hint="What happens to the player." />
        {w.effect !== 'life' && w.effect !== 'shield' && w.effect !== 'double' && w.effect !== 'freeze' && w.effect !== 'fly' && <NumberControl label="how strong" value={w.strength} min={1} max={10} onChange={(v) => set({ strength: v })} hint={`1 is a little, 10 is a lot. ${fx?.[2] ?? ''}`} />}
        {w.effect !== 'life' && <NumberControl label="how long (seconds)" value={w.secs} min={0} max={60} onChange={(v) => set({ secs: v })} hint="How many seconds it lasts. 0 means it lasts until the game ends." />}
      </section>
      <section className="gbt-sec">
        <h4>How you get it</h4>
        <SelectControl label="how it is collected" value={w.collect} options={POWER_COLLECT} onChange={(v) => set({ collect: v })} hint="How the player gets the power up." />
        {w.collect === 'score' && <NumberControl label="score that gives it" value={w.scoreAt ?? 10} min={1} max={500} onChange={(v) => set({ scoreAt: v })} hint="The player gets the power up when the score reaches this number." />}
        {w.collect !== 'score' && <SelectControl label="where it is found" value={w.where} options={POWER_WHERE} onChange={(v) => set({ where: v })} hint="Where the player finds it." />}
        {w.collect !== 'score' && w.where === 'placed' && (
          <>
            {place && <button type="button" className="gbx-btn" onClick={() => place(w.id)}>Place it: tap the game where it goes</button>}
            <NumberControl label="how many" value={w.count ?? 1} min={1} max={8} onChange={(v) => set({ count: v })} hint="How many of this power up are in the game." />
          </>
        )}
        {w.collect !== 'score' && w.where === 'random' && <NumberControl label="pops up every (seconds)" value={w.every ?? 10} min={2} max={60} onChange={(v) => set({ every: v })} hint="How often a new one shows up somewhere." />}
        {w.collect !== 'score' && w.where === 'block' && (breakables.length
          ? <SelectControl label="inside which block" value={w.blockId ?? ''} options={[['', 'pick a block'] as [string, string], ...breakables.map((t) => [t.id, `${t.emoji} ${t.name}`] as [string, string])]} onChange={(v) => set({ blockId: v })} hint="Break this block and the power up comes out." />
          : <p className="gbx-small gbx-muted">Make a breakable block first: add a thing and set "to stand on or bump into" to breakable block.</p>)}
        {w.collect !== 'score' && <ToggleControl label="comes back after it is used" on={w.respawn} onChange={(v) => set({ respawn: v })} hint="On: it shows up again 8 seconds after the player gets it." />}
      </section>
      <section className="gbt-sec">
        <h4>Sound and message</h4>
        <SelectControl label="sound" value={w.sound} options={SOUNDS.map(([k, l]) => [k, l] as [string, string])} onChange={(v) => set({ sound: v })} hint="The sound it plays when the player gets it." />
        <label className="gbc-label">Message <input className="gbc-text" type="text" maxLength={40} value={w.message} placeholder={`${w.name}!`} onChange={(e) => set({ message: e.target.value })} /></label>
      </section>
      <button type="button" className="gbx-btn" onClick={() => update((q) => ({ ...q, design: { ...q.design, powers: (q.design.powers ?? []).filter((x) => x.id !== w.id) } }))}>Delete this power up</button>
    </>
  );
}

/** Build Queue 868: the Power ups tab. Power ups are a choice; a game does not need one. */
export function PowerPanel({ p, update, place }: { p: GameProject; update: Up; place: (id: string) => void }) {
  const powers = p.design.powers ?? [];
  const make = () => {
    const w = newPower(`power up ${powers.length + 1}`);
    update((q) => ({ ...q, design: { ...q.design, powers: [...(q.design.powers ?? []), w] } }));
  };
  return (
    <div className="gbpw-list">
      <p className="gbx-small gbx-muted" style={{ margin: 0 }}>Power ups are a choice. Your game does not need one. <InfoTip label="Power ups" text="A power up gives the player something special for a while, like super speed or a shield. You pick what it does, how the player gets it, and where it is found. You can also ask Azalea: make a power up." /></p>
      {powers.map((w) => (
        <details key={w.id} className="gbpw-item">
          <summary className="gbpw-row"><span className="gbpw-emoji" aria-hidden style={{ display: 'inline-grid', placeItems: 'center' }}>{w.emoji}</span><b>{w.name}</b><span className="gbx-muted gbx-small">{POWER_EFFECTS.find(([e]) => e === w.effect)?.[1]}, {POWER_COLLECT.find(([c]) => c === w.collect)?.[1]}</span></summary>
          <PowerSettings p={p} w={w} update={update} place={place} />
        </details>
      ))}
      <button type="button" className="gbx-btn gbx-primary" onClick={make}>Make a power up</button>
    </div>
  );
}

/** Build Queue 867 (her answer 9): the card that pops up on the live game when a thing (or the empty stage) is tapped. */
export function PopCard({ p, id, update, onClose, x, y }: { p: GameProject; id: string; update: Up; onClose: () => void; x: number; y: number }) {
  const t = (p.design.scene ?? []).find((s) => s.id === id);
  const w = (p.design.powers ?? []).find((s) => s.id === id);
  const left = x > 0.5 ? '2%' : undefined, right = x > 0.5 ? undefined : '2%';
  return (
    <div className="gbt-card" style={{ left, right, top: y > 0.6 ? '2%' : '6%' }} role="dialog" aria-label={t ? t.name : w ? w.name : 'The whole game'}
      onPointerDown={(e) => e.stopPropagation()}>
      <div className="gbt-card-head">
        <span style={{ fontSize: '1.6rem' }} aria-hidden>{t?.emoji ?? w?.emoji ?? ''}</span>
        <b>{t ? t.name : w ? w.name : 'The whole game'}</b>
        <button type="button" className="gbx-btn" onClick={onClose}>Done</button>
      </div>
      {t ? <ThingSettings p={p} t={t} update={update} />
        : w ? <PowerSettings p={p} w={w} update={update} />
        : (
          <>
            <p className="gbx-small gbx-muted" style={{ margin: 0 }}>These are for everything in the game, until you give a thing its own. Backgrounds and colors are in Look.</p>
            <SettingsControls p={p} update={update} />
          </>
        )}
    </div>
  );
}
