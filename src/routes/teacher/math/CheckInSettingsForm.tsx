import { DEFAULT_CHECKIN_SETTINGS, LEVEL_HELP, MAX_THETA, MIN_THETA, SUPPORT_LABELS, levelLabel, type CheckInSettings } from '../../../lib/mathPlacement';

export const STORE = 'mp-checkin-settings-v3'; // Build Queue 885: new break default (a fixed 3 minutes); v2 is carried over without its break length
const OLD_STORE = 'mp-checkin-settings-v2'; // Build Queue 805: new defaults (no answer lock), so the v1 copy is not used

/** The settings remembered on this computer from the last launch (the defaults the first time). */
export function rememberedSettings(): CheckInSettings {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null');
    if (v) return fullSettings(v);
    const old = JSON.parse(localStorage.getItem(OLD_STORE) ?? 'null');
    if (old) { delete old.breakMinutes; delete old.breakChoose; return fullSettings(old); }
  } catch { /* private mode */ }
  return DEFAULT_CHECKIN_SETTINGS;
}

export function fullSettings(v?: Partial<CheckInSettings> | null): CheckInSettings {
  return { ...DEFAULT_CHECKIN_SETTINGS, ...v, supports: { ...DEFAULT_CHECKIN_SETTINGS.supports, ...v?.supports }, breakChoices: { ...DEFAULT_CHECKIN_SETTINGS.breakChoices, ...v?.breakChoices } };
}

export function rememberSettings(n: CheckInSettings) {
  // the start level is picked fresh for each launch (Build Queue 828), so it is not remembered
  try { localStorage.setItem(STORE, JSON.stringify({ ...n, startAt: null, startFrom: n.startFrom === 'set' ? undefined : n.startFrom })); } catch { /* private mode */ }
}

/** Every test setting. Used before the test (launch) and during it (the live view, Build Queue 804). */
export function CheckInSettingsForm({ settings, onChange, answered = 0, beforeStart = false }: { settings: CheckInSettings; onChange: (n: CheckInSettings) => void; answered?: number; beforeStart?: boolean }) {
  const set = (p: Partial<CheckInSettings>) => onChange({ ...settings, ...p });
  return (
    <>
      <div className="pl-settings-grid">
        {beforeStart && (
          // Build Queue 880 (her words: "Setting 1 would be like set at their current level based on prior assessments and
          // adaptive question sets ... 2, set just based on prior assessment to start. And 3, set at like a current level"):
          // where the first question is pitched. The assessment still adapts from there after every answer.
          <label className="pl-wide" title={`Combined: halfway between the latest assessment and where the adaptive practice has them now (with 20 or more practice answers; otherwise the latest assessment). Latest assessment: where the last one ended. A level you pick: any grade equivalent. ${LEVEL_HELP}`}>
            Start at
            <select value={settings.startFrom === 'set' || (settings.startFrom === undefined && settings.startAt != null) ? 'set' : settings.startFrom ?? 'combined'}
              onChange={(e) => { const v = e.target.value as 'combined' | 'assessment' | 'set'; set({ startFrom: v, startAt: v === 'set' ? (settings.startAt ?? 3) : null }); }}>
              <option value="combined">Their current level: assessments and adaptive practice combined</option>
              <option value="assessment">Their latest assessment only</option>
              <option value="set">A level I pick</option>
            </select>
          </label>
        )}
        {beforeStart && (settings.startFrom === 'set' || (settings.startFrom === undefined && settings.startAt != null)) && (
          <label title={LEVEL_HELP}>
            Level
            <select value={settings.startAt ?? 3} onChange={(e) => set({ startFrom: 'set', startAt: Number(e.target.value) })}>
              {Array.from({ length: Math.floor((MAX_THETA - MIN_THETA) / 0.1 + 1e-9) + 1 }, (_, i) => Math.round((MIN_THETA + i * 0.1) * 10) / 10).map((g) => (
                <option key={g} value={g}>{g.toFixed(1)}, {g % 1 === 0 ? `start of ${levelLabel(g).replace('early ', '')}` : levelLabel(g)}</option>
              ))}
            </select>
          </label>
        )}
        <label title="Questions read aloud by themselves when they appear. The student can always tap Listen.">
          <input type="checkbox" checked={settings.readQuestion} onChange={(e) => set({ readQuestion: e.target.checked })} /> Read each question aloud by itself
        </label>
        <label><input type="checkbox" checked={settings.readChoices} onChange={(e) => set({ readChoices: e.target.checked })} /> Read the answer choices aloud too</label>
        <label title="Questions in the test. During a test it can not go below the questions already answered.">
          Questions in the test
          <select value={settings.maxItems} onChange={(e) => set({ maxItems: Number(e.target.value) })}>
            {Array.from({ length: 41 }, (_, i) => 10 + i).filter((n) => n > answered || n === settings.maxItems).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label title="Build Queue 834: how often a word problem may come, compared with calculation and model questions.">
          Word problems
          <select value={settings.wordEvery ?? 8} onChange={(e) => set({ wordEvery: Number(e.target.value) })}>
            <option value={0}>No word problems</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>1 for every {n} other question{n === 1 ? '' : 's'}</option>)}
          </select>
        </label>
        <label title="A break choice board opens every this many questions.">
          Breaks
          <select value={settings.breakEvery} onChange={(e) => set({ breakEvery: Number(e.target.value) })}>
            <option value={0}>No breaks</option>
            {Array.from({ length: 13 }, (_, i) => 3 + i).map((n) => <option key={n} value={n}>Every {n} questions</option>)}
          </select>
        </label>
        {settings.breakEvery > 0 && (
          <label title="Set once here, before the test. The break starts by itself when the student picks it; you never have to approve it. A fixed time (3 minutes unless you change it) goes straight to the break; three lengths let the student pick (for 3: 2, 3 or 4 minutes).">
            Break length
            <select value={`${settings.breakChoose ?? false ? 'c' : 'f'}${settings.breakMinutes ?? 3}`} onChange={(e) => set({ breakChoose: e.target.value[0] === 'c', breakMinutes: Number(e.target.value.slice(1)) })}>
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <option key={`f${n}`} value={`f${n}`}>{n} min</option>)}
              {Array.from({ length: 9 }, (_, i) => i + 2).map((n) => <option key={`c${n}`} value={`c${n}`}>Student picks {n - 1}, {n} or {n + 1} min</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="pl-settings-sup">
        <span className="mc-meta" title="Off unless you turn them on. Locked answers can not be tapped yet.">Answer locks (extra, off unless you pick them):</span>
        <label title="How long the answers stay locked after each question appears, so the student reads first.">
          Lock while reading
          <select value={settings.lockSeconds} onChange={(e) => set({ lockSeconds: Number(e.target.value) })}>
            {[0, 2, 3, 5, 8, 10, 15].map((n) => <option key={n} value={n}>{n === 0 ? 'No lock' : `${n} seconds`}</option>)}
          </select>
        </label>
        <label title="The answers stay locked until the question has been read aloud all the way through (by itself, or when the student taps Listen).">
          <input type="checkbox" checked={settings.mustListen} onChange={(e) => set({ mustListen: e.target.checked })} /> Lock until the question is read aloud
        </label>
      </div>
      <div className="pl-settings-sup">
        <span className="mc-meta">Supports (each question shows the ones it needs, and Tools lists them all):</span>
        {(Object.keys(SUPPORT_LABELS) as (keyof CheckInSettings['supports'])[]).map((k) => (
          <label key={k}><input type="checkbox" checked={settings.supports[k]} onChange={(e) => onChange({ ...settings, supports: { ...settings.supports, [k]: e.target.checked } })} /> {SUPPORT_LABELS[k]}</label>
        ))}
      </div>
      <div className="pl-settings-sup">
        <span className="mc-meta">Break choices (Arcade opens every game, in Play mode):</span>
        {([['cinema', 'Cinema'], ['music', 'Music'], ['arcade', 'Arcade'], ['gameBuilder', 'Game Builder']] as const).map(([k, l]) => (
          <label key={k}><input type="checkbox" checked={settings.breakChoices[k]} onChange={(e) => onChange({ ...settings, breakChoices: { ...settings.breakChoices, [k]: e.target.checked } })} /> {l}</label>
        ))}
        <button type="button" className="btn btn-sm" onClick={() => onChange({ ...DEFAULT_CHECKIN_SETTINGS, maxItems: Math.max(DEFAULT_CHECKIN_SETTINGS.maxItems, answered + 1) })}>Back to defaults</button>
      </div>
    </>
  );
}

