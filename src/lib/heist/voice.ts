// Holiday Heist voices (plan: "Yoga higher and faster, Azalea lower and slower. Suspects get voices too", plus a
// French voice for French words). Every line goes through speak() (human voices from api/tts.ts, the most human
// device voice as the backup). sayLine() also lights up the word being read.
import { speak } from '../../components/ReadAloud';
import type { NpcVoiceProfile } from '../npcVoices';
import type { CharId } from './types';
import { heistSettings } from './sounds';

const HINTS: Partial<Record<string, string[]>> = {
  hh_narrator: ['female', 'samantha', 'karen'], hh_yoga: ['male', 'alex', 'fred'], hh_azalea: ['female', 'victoria', 'moira'],
  hh_chief: ['male', 'daniel', 'fred'], hh_santa: ['male', 'daniel', 'fred'], hh_ginger: ['male', 'alex'], hh_crypto: ['male', 'alex'],
  hh_influencer: ['female', 'samantha', 'karen'], hh_snowman: ['male', 'fred'], hh_cousin: ['female', 'karen'], hh_roomba: ['male', 'fred'],
  hh_rudolph: ['male', 'alex'], hh_animal: ['female', 'karen'], hh_holly: ['female', 'victoria', 'karen'], hh_dasher: ['male', 'alex'],
  hh_gracie: ['female', 'samantha'], hh_grinch: ['male', 'daniel', 'fred'], hh_walnut: ['male', 'fred'], hh_mrsclaus: ['female', 'karen', 'moira'], hh_french: ['amelie', 'thomas', 'french'],
};
// Build Queue 915 (her words: "make sure all tts on the holiday quest is the same normal voice -- no variiation in
// voices"): every line, whoever says it, is read in the app's one normal reading voice at normal speed. Only a line
// written in French is read by a French speaker, so the French words are said correctly.
export function profileFor(_who: CharId, fr = false): NpcVoiceProfile {
  if (fr) return { label: 'French', pitch: 1, rate: 0.9, hints: HINTS.hh_french ?? [], cloud: 'hh_french', lang: 'fr-FR' };
  return { label: 'Reader', pitch: 1, rate: 1, hints: HINTS.hh_narrator ?? [], cloud: 'reader', human: true };
}

type Spoken = { onstart: (() => void) | null; onend: (() => void) | null; onboundary?: ((e: SpeechSynthesisEvent) => void) | null };
let stopTimer: (() => void) | null = null;
export function stopLine() { stopTimer?.(); stopTimer = null; try { window.speechSynthesis?.cancel(); } catch { /* fine */ } }

// Reads one line. onWord(i) marks the word being read (-1 when done).
export function sayLine(text: string, who: CharId, opts: { fr?: boolean; onWord?: (i: number) => void; force?: boolean } = {}) {
  stopLine();
  if (!opts.force && !heistSettings().voice) return;
  const words = text.split(/\s+/).filter(Boolean);
  const prof = profileFor(who, opts.fr);
  const u = speak(text, undefined, undefined, prof) as unknown as Spoken | undefined;
  if (!opts.onWord || !u) return;
  const onWord = opts.onWord;
  let timer = 0, boundary = false, i = 0;
  const per = 380 / (prof.rate || 1);
  const tick = () => { if (boundary) return; onWord(Math.min(i, words.length - 1)); i += 1; if (i <= words.length) timer = window.setTimeout(tick, per * Math.max(0.6, Math.min(1.8, (words[i - 1]?.length ?? 4) / 4.5))); else onWord(-1); };
  const prevStart = u.onstart, prevEnd = u.onend;
  u.onstart = () => { prevStart?.(); i = 0; tick(); };
  u.onend = () => { prevEnd?.(); window.clearTimeout(timer); onWord(-1); };
  if ('onboundary' in u) {
    u.onboundary = (e: SpeechSynthesisEvent) => {
      if (e.name && e.name !== 'word') return;
      boundary = true; window.clearTimeout(timer);
      let n = 0, pos = 0;
      for (const w of words) { const at = text.indexOf(w, pos); if (at > e.charIndex) break; pos = at + w.length; n += 1; }
      onWord(Math.max(0, n - 1));
    };
  }
  const safety = window.setTimeout(() => onWord(-1), 4000 + words.length * 900);
  stopTimer = () => { window.clearTimeout(timer); window.clearTimeout(safety); onWord(-1); };
}
// Plain read-aloud for buttons, hints and cards (the narrator's voice).
export const sayPlain = (text: string, who: CharId = 'narrator') => sayLine(text, who, { force: true });
