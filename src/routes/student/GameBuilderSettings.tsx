import { SETTING_GROUPS, SETTING_INFO, DEFAULT_SETTINGS, settingsOf, type GameProject, type Settings } from '../../lib/gameBuilder/model';
import { useState } from 'react';
import { speak } from '../../components/ReadAloud';

/** Build Queue 868 (her words: "always have information i icons for more info to explain to the student"): an i button
 * that opens a short explanation, with a Listen button that reads it aloud. */
export function InfoTip({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="gbc-info-wrap">
      <button type="button" className="gbc-info" aria-expanded={open} aria-label={`More about ${label}`} onClick={() => setOpen((o) => !o)}>i</button>
      {open && (
        <span className="gbc-bubble" role="note">
          {text}
          <button type="button" className="gbc-say" onClick={() => speak(`${label}. ${text}`)} aria-label={`Listen: ${label}`}>🔊</button>
        </span>
      )}
    </span>
  );
}

/** A drop down menu with an i button (Build Queue 867 and 868). */
export function SelectControl<T extends string | number>({ label, value, options, onChange, hint, glow }: {
  label: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void; hint?: string; glow?: boolean;
}) {
  const cur = options.find(([v]) => v === value);
  return (
    <div className={`gbc-ctl${glow ? ' gbc-glow' : ''}`}>
      <div className="gbc-top">
        <span className="gbc-label">{label}</span>
        {hint && <InfoTip label={label} text={cur?.[2] ? `${hint} ${cur[1]}: ${cur[2]}` : hint} />}
      </div>
      <select className="gbc-select" value={String(value)} aria-label={label}
        onChange={(e) => { const o = options.find(([v]) => String(v) === e.target.value); if (o) onChange(o[0]); }}>
        {options.map(([v, l]) => <option key={String(v)} value={String(v)}>{l}</option>)}
      </select>
    </div>
  );
}

// Build Queue 862 (her words: "add more setting sliders, toggles, number inputs (ex. size, scale, weight, gravity), and
// elements like on MIT scratch for settings ... so the students can have more function and ability outside of the
// Azalea chat so that they can edit independently"). Every setting is a big slider with a number box and minus and
// plus buttons (Scratch's sprite info row), or an on and off switch, in groups, each with its own Listen and Reset.
// The setting Azalea last suggested ("Try changing the gravity to 3") glows, so the student can find it and do it.

/** A slider, a number box and minus and plus buttons, for any number (settings, and a thing's size or speed). */
export function NumberControl({ label, value, min, max, step = 1, onChange, hint, glow, suffix = '' }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; hint?: string; glow?: boolean; suffix?: string;
}) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v / step) * step));
  return (
    <div className={`gbc-ctl${glow ? ' gbc-glow' : ''}`}>
      <div className="gbc-top">
        <span className="gbc-label">{label}</span>
        {hint && <InfoTip label={label} text={hint} />}
      </div>
      <div className="gbc-row">
        <button type="button" className="gbc-step" onClick={() => onChange(clamp(value - step))} disabled={value <= min} aria-label={`Less ${label}`}>−</button>
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(clamp(Number(e.target.value)))} aria-label={label} />
        <button type="button" className="gbc-step" onClick={() => onChange(clamp(value + step))} disabled={value >= max} aria-label={`More ${label}`}>+</button>
        <input type="number" className="gbc-num" inputMode="numeric" min={min} max={max} step={step} value={value} aria-label={`${label} number`}
          onChange={(e) => { if (e.target.value !== '') onChange(clamp(Number(e.target.value))); }} />
        {suffix && <span className="gbc-suffix">{suffix}</span>}
      </div>
    </div>
  );
}

export function ToggleControl({ label, on, onChange, hint, glow }: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string; glow?: boolean }) {
  return (
    <div className={`gbc-ctl${glow ? ' gbc-glow' : ''}`}>
      <div className="gbc-top">
        <span className="gbc-label">{label}</span>
        {hint && <InfoTip label={label} text={hint} />}
      </div>
      <button type="button" role="switch" aria-checked={on} className={`gbc-switch${on ? ' on' : ''}`} onClick={() => onChange(!on)}>
        <span className="gbc-knob" aria-hidden /> {on ? 'On' : 'Off'}
      </button>
    </div>
  );
}

/** The setting Azalea last suggested, from her last message ("Try changing the gravity to 3"). */
export function suggestedSetting(p: GameProject): { key: keyof Settings; value: number } | null {
  const last = [...p.chat].reverse().find((m) => m.from === 'azalea');
  const m = last?.text.match(/[Tt]ry (?:changing|setting|turning) (?:the )?(.+?) (?:to|on|off)\b ?(\d+)?/);
  if (!m) return null;
  const key = (Object.keys(SETTING_INFO) as (keyof Settings)[]).find((k) => SETTING_INFO[k].label === m[1].trim().toLowerCase());
  if (!key) return null;
  const value = SETTING_INFO[key].type === 'toggle' ? (/ on\b/.test(last!.text) ? 1 : 0) : Number(m[2]);
  return Number.isFinite(value) ? { key, value } : null;
}

export default function SettingsControls({ p, update }: { p: GameProject; update: (f: (q: GameProject) => GameProject) => void }) {
  const st = settingsOf(p);
  const tip = suggestedSetting(p);
  const set = (k: keyof Settings, v: number) => update((q) => ({ ...q, settings: { ...settingsOf(q), [k]: v } }));
  const keys = (Object.keys(SETTING_INFO) as (keyof Settings)[]).filter((k) => SETTING_INFO[k].kinds.includes(p.kind));
  return (
    <div className="gbc-settings">
      {tip && keys.includes(tip.key) && st[tip.key] !== tip.value && (
        <p className="gbc-tip">Azalea's idea: {SETTING_INFO[tip.key].type === 'toggle' ? `turn ${SETTING_INFO[tip.key].label} ${tip.value ? 'on' : 'off'}` : `change ${SETTING_INFO[tip.key].label} to ${tip.value}`}. It is glowing below.</p>
      )}
      {SETTING_GROUPS.map((g) => {
        const ks = keys.filter((k) => SETTING_INFO[k].group === g);
        if (!ks.length) return null;
        return (
          <section key={g} className="gbc-group">
            <h4>{g}</h4>
            <div className="gbc-grid">
              {ks.map((k) => {
                const info = SETTING_INFO[k], glow = tip?.key === k && st[k] !== tip.value;
                if (info.type === 'choice') return <SelectControl key={k} label={info.label} value={st[k]} options={(info.choices ?? []).map((c, i) => [i, c] as [number, string])} onChange={(v) => set(k, v)} hint={info.hint} glow={glow} />;
                return info.type === 'toggle'
                  ? <ToggleControl key={k} label={info.label} on={st[k] >= 1} onChange={(v) => set(k, v ? 1 : 0)} hint={info.hint} glow={glow} />
                  : <NumberControl key={k} label={info.label} value={st[k]} min={info.min} max={info.max} step={info.step} onChange={(v) => set(k, v)} hint={info.hint} glow={glow} />;
              })}
            </div>
          </section>
        );
      })}
      <button type="button" className="gbx-btn" onClick={() => update((q) => ({ ...q, settings: { ...DEFAULT_SETTINGS, timer: q.kind === 'match3' ? 90 : 0 } }))}>Put every setting back to normal</button>
    </div>
  );
}
