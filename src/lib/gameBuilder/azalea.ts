import {
  ACTIONS, ANIMS, HERO_LOOKS, KEYS, KIND_INFO, POWERS, SETTING_INFO, SOUNDS, STEPS, THEMES, THINGS, TRIGGERS,
  MOVES, THING_SETTINGS, POWER_EFFECTS, newPower, type PowerEffect, type PowerUp, gameCheck, newId, ruleText, settingsOf, type BuildStep, type GameProject, type Rule, type SceneThing, type Settings, type ThingMove,
} from './model';
import type { Specificity } from './store';
import { PRESET_TUNES } from '../../games/gameBuilder/music';

// Azalea's side of Game Builder (Build Queue 658). She answers every student message with: a reply, the changes
// to the game, and how specific the request was (her rule: "a goal is for them to recongnize how specific they
// have to be"). With the AI key set she thinks with Claude (api/game-builder.ts); without it, this built-in guide
// answers, for free: it walks the steps, understands the common requests, and asks a clear choice question when a
// request is missing a detail.

// Build Queue 767 (her words: "when azalea doesnt know what the student needs ... have her prompt the student with two
// things and then a custom where the student can further clarify in their own words"): every "I am not sure" question
// ends with two choices and this third one, which opens the chat box for the student's own words.
export const OWN_WORDS = 'Something else: I will say it in my own words';
const twoPlusOwn = (xs: string[]) => [...xs.filter((x) => x !== OWN_WORDS).slice(0, 2), OWN_WORDS];

export interface Op { op: 'add' | 'replace' | 'remove' | 'setting'; ruleId: string; when: string; whenArg: string; whenNum: number; actions: { do: string; arg: string; num: number }[]; key: string; value: number }
export interface AzaleaAnswer {
  reply: string; specificity: Specificity; details: string[]; missing: string[]; changes: string[];
  ops: Op[]; design: Partial<Record<'title' | 'hero' | 'theme' | 'idea' | 'goal' | 'style', string>>; music?: string; revision: boolean; next_step: '' | BuildStep; code: string;
  source: 'ai' | 'guide';
  choices?: string[]; // tap-in answers to Azalea's question (Claudia's review, Build Queue 668)
  look?: Partial<Look>; // 717: how the game looks, so every request shows in the live game
  picUrls?: Record<string, string>; bgUrl?: string; // the library pictures her picture searches found
  scene?: SceneOp[]; // Build Queue 842: sandbox games, the things to add or change
  powers?: PowerUp[]; // Build Queue 868: the game's power ups after Azalea made or changed one
}
/** Build Queue 842: add (id "") or change a sandbox thing. x and y are parts of the screen, or -1 to leave them. */
export interface SceneOp { id: string; name: string; emoji: string; x: number; y: number; move: string; speed: number; count: number; size: number; remove: boolean }

// Build Queue 717 (her words: "Azlea in the game builder, needs to act as the main game logic person and also the person
// who will support hte student to get the game to work. all requests to azalea should render in the preview as best as
// possible"). Azalea can change how the game looks as well as its rules: the art style, colors, a library picture for
// the hero or any thing, a background picture, a move for any sprite, and the music. Pictures are found by words
// ("dragon", "donut") in the Game Builder gallery.
export interface Look {
  style: string; heroColor: string; sky: string; ground: string; accent: string; music: string;
  anims: { who: string; move: string }[]; pictures: { who: string; search: string }[]; background: string;
}
const COLOR_WORDS: Record<string, string> = {
  red: '#e53935', orange: '#fb8c00', yellow: '#fdd835', gold: '#ffc107', green: '#43a047', lime: '#9ccc65', blue: '#1e88e5', 'light blue': '#81d4fa', navy: '#1a237e',
  purple: '#8e24aa', violet: '#8e24aa', pink: '#f06292', brown: '#8d6e63', black: '#222222', white: '#ffffff', gray: '#9e9e9e', grey: '#9e9e9e', teal: '#00897b', aqua: '#4dd0e1',
};
export const colorOf = (v: string) => { const t = v.trim().toLowerCase(); return /^#[0-9a-f]{6}$/.test(t) ? t : COLOR_WORDS[t] ?? ''; };
const whoIds = (p: GameProject) => ['hero', ...THINGS[p.kind].map(([id]) => id).filter((id) => id !== 'any')];

// The Game Builder gallery, searched by words.
let libP: Promise<string[]> | null = null;
const libPics = () => (libP ??= fetch('/game-builder/library.json').then((r) => r.json()).then((j: { pictures: { items: string[] }[] }) => j.pictures.flatMap((g) => g.items)).catch(() => { libP = null; return [] as string[]; }));
const stem = (w: string) => w.toLowerCase().replace(/(ies)$/, 'y').replace(/(es|s)$/, '');
const BG_PATH = /(\/bg|bg-|sky\/|space\.png|textures\/|background)/i;
const SKIP_PATH = /(\/ui\/|pixel-ui|quiz-themes|emote|btn|button|icon_|\/icons?\/|slider|panel|border|cursor|checkbox|card-default)/i;
export async function findPicture(search: string, bg = false): Promise<string> {
  const words = search.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !['the', 'and', 'with', 'picture', 'background'].includes(w)).map(stem);
  if (!words.length) return '';
  const all = await libPics();
  let best = '', score = 0;
  for (const u of all) {
    if (bg ? !BG_PATH.test(u) : SKIP_PATH.test(u)) continue;
    const name = u.split('/').pop()!.replace(/\.[a-z]+$/, '');
    const toks = name.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(stem);
    const pathToks = u.toLowerCase().split(/[^a-z]+/).map(stem);
    let sc = 0;
    for (const w of words) { if (toks.includes(w)) sc += 3; else if (toks.some((t) => t.startsWith(w) || w.startsWith(t) && t.length > 3)) sc += 1; else if (pathToks.includes(w)) sc += 1; }
    if (sc > score || (sc === score && sc > 0 && u.length < best.length)) { best = u; score = sc; }
  }
  return score >= 2 ? best : '';
}
// Turn her picture searches into real pictures, and say plainly when one was not found (702: always explain).
async function resolveLook(p: GameProject, a: AzaleaAnswer): Promise<AzaleaAnswer> {
  const lk = a.look; if (!lk) return a;
  const picUrls: Record<string, string> = {}; const missed: string[] = [];
  for (const pc of lk.pictures ?? []) {
    if (!pc?.search || !whoIds(p).includes(pc.who)) continue;
    const u = await findPicture(pc.search); if (u) picUrls[pc.who] = u; else missed.push(pc.search);
  }
  let bgUrl = '';
  if (lk.background) { bgUrl = await findPicture(lk.background, true); if (!bgUrl) bgUrl = await findPicture(lk.background); if (!bgUrl) missed.push(`${lk.background} background`); }
  const out = { ...a, picUrls, bgUrl };
  if (missed.length) {
    out.changes = out.changes.filter((c) => !missed.some((m) => c.toLowerCase().includes(m.toLowerCase())));
    const hit = (t: string) => missed.some((m) => t.toLowerCase().includes(m.toLowerCase()));
    let sents = out.reply.split(/(?<=[.!?])\s+/).filter((t) => !hit(t));
    if (!out.changes.length && !out.ops.length) sents = sents.filter((t) => t !== 'I did it!' && !/^(That was specific|I guessed|Next time|You told me)/.test(t));
    out.reply = `${sents.join(' ')} I could not find a ${missed[0]} picture in the gallery, so I kept the old look. You can draw one in Look, or pick one from the gallery.`.trim();
  }
  return out;
}

// What Azalea can fix by herself when the game is not working (717: she is the one who gets the game to work).
export function fixOps(p: GameProject): { ops: Op[]; changes: string[]; cant: string[] } {
  const ops: Op[] = []; const changes: string[] = []; const cant: string[] = [];
  const op = (o: Partial<Op>): Op => ({ op: 'add', ruleId: '', when: '', whenArg: '', whenNum: 0, actions: [], key: '', value: 0, ...o });
  if (p.kind === 'custom') return { ops, changes, cant };
  if (p.kind === 'sandbox') {
    for (const r of p.rules) if (!r.actions.length) { ops.push(op({ op: 'remove', ruleId: r.id })); changes.push(`I took away the empty rule "${ruleText(p.kind, r)}", because it had nothing to do`); }
    const ids = (p.design.scene ?? []).map((t) => t.id);
    for (const r of p.rules) if (r.whenArg && !ids.includes(r.whenArg) && r.whenArg !== 'any' && ['touch', 'tap', 'allgone'].includes(r.when)) { ops.push(op({ op: 'remove', ruleId: r.id })); changes.push(`I took away a rule about a thing that is not in your game any more`); }
    for (const r of p.rules) if (r.when === 'every' && r.whenNum <= 0) { ops.push(op({ op: 'replace', ruleId: r.id, when: r.when, whenArg: r.whenArg, whenNum: 3, actions: r.actions })); changes.push('An "every" rule was set to 0 seconds, so I set it to 3 seconds'); }
    return { ops, changes, cant };
  }
  for (const r of p.rules) if (!r.actions.length) { ops.push(op({ op: 'remove', ruleId: r.id })); changes.push(`I took away the empty rule "${ruleText(p.kind, r)}", because it had nothing to do`); }
  if (!p.rules.some((r) => r.actions.some((a) => a.do === 'win'))) {
    const w = p.kind === 'platformer' ? op({ when: 'touch', whenArg: 'flag', actions: [{ do: 'win', arg: '', num: 0 }] })
      : p.kind === 'maze' ? op({ when: 'allgone', whenArg: 'dot', actions: [{ do: 'win', arg: '', num: 0 }] })
      : op({ when: 'score', whenNum: p.kind === 'clicker' ? 1000 : 300, actions: [{ do: 'win', arg: '', num: 0 }] });
    ops.push(w); changes.push(p.kind === 'platformer' ? 'I added a way to win: touch the flag' : p.kind === 'maze' ? 'I added a way to win: eat every dot' : `I added a way to win: get ${w.whenNum} points`);
  }
  for (const r of p.rules) {
    if (r.when === 'score' && r.whenNum <= 0) { ops.push(op({ op: 'replace', ruleId: r.id, when: r.when, whenArg: r.whenArg, whenNum: 100, actions: r.actions })); changes.push('A score rule was set to 0, so I set it to 100 points'); }
    if (r.when === 'every' && r.whenNum <= 0) { ops.push(op({ op: 'replace', ruleId: r.id, when: r.when, whenArg: r.whenArg, whenNum: 3, actions: r.actions })); changes.push('An "every" rule was set to 0 seconds, so I set it to 3 seconds'); }
    if (p.kind === 'clicker' && r.when === 'tap' && r.whenArg.startsWith('up') && !r.actions.some((a) => a.do === 'cost')) { ops.push(op({ op: 'replace', ruleId: r.id, when: r.when, whenArg: r.whenArg, whenNum: 0, actions: [{ do: 'cost', arg: '', num: 25 }, ...r.actions] })); changes.push('An upgrade was free forever, so I made it cost 25 points'); }
  }
  if (p.kind === 'platformer' && p.settings.jumpHeight <= 1) { ops.push(op({ op: 'setting', key: 'jumpHeight', value: 5 })); changes.push('The jump was too low, so I set the jump height to 5'); }
  return { ops, changes, cant };
}

export function catalogText(p: GameProject): string {
  const k = p.kind;
  const l = (xs: [string, string][]) => xs.map(([id, label]) => `${id} (${label})`).join(', ');
  return [
    `Game kind: ${k} (${KIND_INFO[k].label}: ${KIND_INFO[k].blurb})`,
    `Steps: ${STEPS.map((s) => `${s.id}: ${s.tip}`).join(' | ')}`,
    `Triggers (when): ${TRIGGERS.filter((t) => t.kinds.includes(k)).map((t) => `${t.id} "${t.label}"${t.arg ? ` whenArg=${t.arg}` : ''}${t.num ? ` whenNum=${t.num}` : ''}`).join('; ')}`,
    `Actions (do): ${ACTIONS.filter((a) => a.kinds.includes(k)).map((a) => `${a.id} "${a.label}"${a.arg ? ` arg=${a.arg}` : ''}${a.num ? ` num=${a.num}` : ''}`).join('; ')}`,
    `Things: ${l(THINGS[k])}. Keys: ${l(KEYS)}. Powers: ${l(POWERS)}. Sounds: ${l(SOUNDS)}.`,
    `Settings (key, range): ${(Object.keys(SETTING_INFO) as (keyof Settings)[]).filter((s) => SETTING_INFO[s].kinds.includes(k)).map((s) => `${s} "${SETTING_INFO[s].label}" ${SETTING_INFO[s].type === 'toggle' ? '0 off or 1 on' : `${SETTING_INFO[s].min}-${SETTING_INFO[s].max}`} (now ${settingsOf(p)[s]})`).join(', ')}`,
    `Heroes: ${HERO_LOOKS.map(([id]) => id).join(', ')}. Themes: ${THEMES.map((t) => t.id).join(', ')}.`,
    k === 'clicker' ? 'Clicker notes: tap on up1/up2/up3 is an upgrade button; its "cost" action is the price, the other actions are what it gives. Tap on big is the main button.' : '',
    `Looks (the "look" field): style classic, pixel or lowpoly; colors as #rrggbb or a color word for heroColor, sky, ground, accent; moves for anims: ${ANIMS.filter(([id]) => id).map(([id]) => id).join(', ')}; "who" is hero or a thing id (${whoIds(p).join(', ')}); pictures: a few plain words to search the gallery (for example "dragon", "donut", "shark"); background: words for a background picture (for example "space", "castle", "forest"); music: ${PRESET_TUNES.map((t) => t.id).join(', ')} or "none".`,
    k === 'custom' ? 'Custom: no rules or blocks; write the whole game in "code".' : '',
    k === 'sandbox' ? `Action setThing changes one thing's own setting during play only (the game starts again with what the student set): arg is "thingId|key" with key one of ${THING_SETTINGS.map(([key, l, lo, hi]) => `${key} (${l}, ${lo}-${hi})`).join(', ')}; num is the new value.` : '',
    k === 'sandbox' ? `Sandbox: a blank game with no built in logic. Its things are in design.scene (id, name, emoji, x and y as parts of the screen from 0 to 1, move, speed 1-10, count 1-12, size 1-3). Moves: ${MOVES.map(([m, l]) => `${m} (${l})`).join(', ')}. Change things with "scene" (id "" to add a new one; x or y -1 to leave them). The player controls every thing set to "player" with arrows or by tapping where to go. Rules: "touch" means the player touched that thing; "tap" means the player tapped that thing; "allgone" when every copy is gone; "remove" takes away the thing that was touched or tapped; "spawn" adds copies of a thing.` : '',
  ].filter(Boolean).join('\n');
}

// What would stop the game from working (her rule: Azalea supports "when errors are there").
export function problems(p: GameProject, loose = 0): string[] {
  if (p.kind === 'custom') return p.code ? [] : ['The game has no code yet. Ask Azalea to build the first version.'];
  const out: string[] = [];
  if (p.kind === 'sandbox') {
    const sc = p.design.scene ?? []; const ids = sc.map((t) => t.id);
    if (loose) out.push(`${loose} block${loose === 1 ? ' is' : 's are'} not snapped under a yellow When block, so ${loose === 1 ? 'it never runs' : 'they never run'}.`);
    for (const r of p.rules) if (!r.actions.length) out.push(`The rule "${ruleText(p.kind, r)}" has no action blocks under it yet.`);
    if (p.rules.some((r) => r.when === 'touch') && !sc.some((t) => t.move === 'player')) out.push('There is a "when the player touches" rule, but no thing is set to "the player moves it", so nothing can touch.');
    for (const r of p.rules) if (['touch', 'tap', 'allgone'].includes(r.when) && r.whenArg && r.whenArg !== 'any' && !ids.includes(r.whenArg)) out.push(`A rule talks about "${r.whenArg}", but that thing is not in the game.`);
    for (const r of p.rules) if (r.when === 'every' && r.whenNum <= 0) out.push('An "every ... seconds" block is set to 0 seconds. Pick 1 or more.');
    return out;
  }
  if (loose) out.push(`${loose} block${loose === 1 ? ' is' : 's are'} not snapped under a yellow When block, so ${loose === 1 ? 'it never runs' : 'they never run'}.`);
  for (const r of p.rules) if (!r.actions.length) out.push(`The rule "${ruleText(p.kind, r)}" has no action blocks under it yet.`);
  if (!p.rules.some((r) => r.actions.some((a) => a.do === 'win'))) out.push('There is no "win the game" block, so nobody can win.');
  for (const r of p.rules) if (r.when === 'score' && r.whenNum <= 0) out.push('A "when the score reaches" block is set to 0, so it happens right away.');
  for (const r of p.rules) if (r.when === 'every' && r.whenNum <= 0) out.push('An "every ... seconds" block is set to 0 seconds. Pick 1 or more.');
  if (p.kind === 'clicker') for (const r of p.rules) if (r.when === 'tap' && r.whenArg.startsWith('up') && !r.actions.some((a) => a.do === 'cost')) out.push('An upgrade has no "this upgrade costs" block, so it is free forever.');
  if (p.kind === 'platformer' && p.settings.jumpHeight <= 1) out.push('The jump is so low the hero may not get over things.');
  return out;
}

const MOVE_IDS = MOVES.map(([m]) => m) as string[];
const slugOf = (s: string, taken: string[]) => { const b = s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'thing'; let id = b, n = 2; while (taken.includes(id)) id = `${b}${n++}`; return id; };
export function applyScene(scene: SceneThing[], ops: SceneOp[]): SceneThing[] {
  let out = [...scene];
  for (const o of ops) {
    const cur = out.find((t) => t.id === o.id);
    if (o.remove) { out = out.filter((t) => t.id !== o.id); continue; }
    const clamp = (v: number, lo: number, hi: number, d: number) => (Number.isFinite(v) && v >= lo ? Math.min(hi, v) : d);
    const mv = (MOVE_IDS.includes(o.move) ? o.move : '') as ThingMove | '';
    if (cur) {
      out = out.map((t) => (t !== cur ? t : { ...t, name: o.name || t.name, emoji: o.emoji || t.emoji, x: o.x >= 0 ? Math.min(1, o.x) : t.x, y: o.y >= 0 ? Math.min(1, o.y) : t.y, move: mv || t.move, speed: clamp(o.speed, 1, 10, t.speed), count: clamp(o.count, 1, 12, t.count), size: clamp(o.size, 1, 3, t.size) }));
    } else {
      const name = (o.name || 'thing').slice(0, 20);
      out.push({ id: slugOf(o.id || name, out.map((t) => t.id).concat(['any', 'hero'])), name, emoji: o.emoji || '⭐', x: o.x >= 0 ? Math.min(1, o.x) : 0.5, y: o.y >= 0 ? Math.min(1, o.y) : 0.5, move: mv || 'still', speed: clamp(o.speed, 1, 10, 4), count: clamp(o.count, 1, 12, 1), size: clamp(o.size, 1, 3, 2) });
    }
  }
  return out;
}

export function applyAnswer(p: GameProject, a: Pick<AzaleaAnswer, 'ops' | 'design' | 'next_step' | 'code' | 'music'> & Partial<Pick<AzaleaAnswer, 'look' | 'picUrls' | 'bgUrl' | 'changes' | 'scene' | 'powers'>>): GameProject {
  let rules = [...p.rules];
  const settings = { ...p.settings };
  const okRule = (o: Op): Rule | null => {
    const t = TRIGGERS.find((x) => x.id === o.when && x.kinds.includes(p.kind)); if (!t) return null;
    const actions = o.actions.filter((x) => ACTIONS.some((d) => d.id === x.do && d.kinds.includes(p.kind))).map((x) => ({ do: x.do, arg: String(x.arg ?? ''), num: Number(x.num) || 0 }));
    return { id: o.op === 'replace' && o.ruleId ? o.ruleId : newId(), when: o.when, whenArg: o.whenArg ?? '', whenNum: Number(o.whenNum) || 0, actions };
  };
  for (const o of a.ops ?? []) {
    if (o.op === 'remove') rules = rules.filter((r) => r.id !== o.ruleId);
    else if (o.op === 'setting') { const k = o.key as keyof Settings; const info = SETTING_INFO[k]; if (info) settings[k] = Math.max(info.min, Math.min(info.max, Number(o.value) || 0)); }
    else { const r = okRule(o); if (!r) continue; if (o.op === 'replace' && rules.some((x) => x.id === o.ruleId)) rules = rules.map((x) => (x.id === o.ruleId ? r : x)); else rules.push(r); }
  }
  const d = { ...p.design };
  for (const [k, v] of Object.entries(a.design ?? {})) if (v && typeof v === 'string') {
    if (k === 'hero' && !HERO_LOOKS.some(([id]) => id === v)) continue;
    if (k === 'theme' && !THEMES.some((t) => t.id === v)) continue;
    if (k === 'style' && !['classic', 'pixel', 'lowpoly'].includes(v)) continue;
    (d as unknown as Record<string, string>)[k] = v;
  }
  const lk = a.look ?? {};
  if (lk.style && ['classic', 'pixel', 'lowpoly'].includes(lk.style)) d.style = lk.style;
  const hc = colorOf(lk.heroColor ?? ''); if (hc) d.heroColor = hc;
  const cols = { ...(d.colors ?? {}) }; let colChanged = false;
  for (const k of ['sky', 'ground', 'accent'] as const) { const c = colorOf(lk[k] ?? ''); if (c) { cols[k] = c; colChanged = true; } }
  if (colChanged) d.colors = cols;
  const who = ['hero', ...THINGS[p.kind].map(([id]) => id)];
  for (const m of lk.anims ?? []) if (who.includes(m.who) && ANIMS.some(([id]) => id === m.move)) d.anim = { ...(d.anim ?? {}), [m.who]: m.move };
  for (const [k, u] of Object.entries(a.picUrls ?? {})) if (u && who.includes(k)) d.pictures = { ...(d.pictures ?? {}), [k]: u };
  if (a.bgUrl) d.bg = a.bgUrl;
  const musicId = a.music || lk.music;
  if (musicId === 'none') d.music = { kind: 'none' };
  const tuneP = musicId ? PRESET_TUNES.find((t) => t.id === musicId) : undefined;
  if (tuneP) d.music = { kind: 'tune', notes: tuneP.notes, tempo: tuneP.tempo, wave: tuneP.wave };
  if (p.kind === 'sandbox' && a.scene?.length) d.scene = applyScene(d.scene ?? [], a.scene);
  const azNote = a.changes?.length ? { at: Date.now(), text: a.changes.slice(0, 3).join('. ') } : p.azNote;
  if (a.powers) d.powers = a.powers;
  return { ...p, azNote, rules, settings, design: d, step: a.next_step || p.step, code: a.code ? a.code : p.code, name: d.title && p.name.startsWith('My ') ? d.title : p.name };
}

// ---------- the built-in guide (no AI key needed) ----------
const an = (w: string) => `${/^[aeiou]/.test(w) ? 'an' : 'a'} ${w}`;
const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, fifty: 50, hundred: 100 };
const firstNum = (s: string) => { const m = s.match(/\b(\d+(?:\.\d+)?)\b/); if (m) return Number(m[1]); for (const [w, n] of Object.entries(NUM_WORDS)) if (new RegExp(`\\b${w}\\b`).test(s)) return n; return null; };
const SYN: Record<string, string> = { coins: 'coin', money: 'coin', enemies: 'enemy', monster: 'enemy', monsters: 'enemy', snail: 'enemy', spikes: 'spike', stars: 'star', flag: 'flag', ghosts: 'ghost', dots: 'dot', pellets: 'dot', pellet: 'dot', fruits: 'fruit', cherry: 'fruit', button: 'big', cookie: 'big' };

function thingIn(p: GameProject, s: string): string | null {
  for (const [id, label] of THINGS[p.kind]) if (id !== 'any' && (new RegExp(`\\b${id}\\b`).test(s) || new RegExp(`\\b${label}\\b`).test(s))) return id;
  for (const [w, id] of Object.entries(SYN)) if (new RegExp(`\\b${w}\\b`).test(s) && THINGS[p.kind].some(([t]) => t === id)) return id;
  return null;
}

// ---------- Build Queue 842: the guide for a sandbox (blank) game ----------
// Her words: "Azalea should be a collaborative partner in the game building, and she should prompt with helpful
// suggestions, question, and points to consider. If its details needed, she should prompt specifically (Where do you
// want that? Click the asset. Explain how you want it to move (the animations).)" and "Azalea should work with the
// student to trouble shoot if things are entered in a way that make it makes sense".
const EMOJI_WORDS: Record<string, string> = {
  cat: '🐱', dog: '🐶', frog: '🐸', chicken: '🐔', dino: '🦖', dinosaur: '🦖', fish: '🐟', shark: '🦈', unicorn: '🦄', dragon: '🐉', robot: '🤖', alien: '👾', monster: '👾',
  rocket: '🚀', ufo: '🛸', car: '🚗', ball: '⚽', basketball: '🏀', apple: '🍎', pizza: '🍕', donut: '🍩', cookie: '🍪', cupcake: '🧁', banana: '🍌', star: '⭐', gem: '💎',
  diamond: '💎', coin: '🪙', heart: '❤️', lightning: '⚡', fire: '🔥', water: '💧', snowflake: '❄️', cactus: '🌵', tree: '🌳', flower: '🌸', mushroom: '🍄', rock: '🪨',
  wall: '🧱', box: '📦', house: '🏠', castle: '🏰', flag: '🚩', balloon: '🎈', ghost: '👻', snail: '🐌', bee: '🐝', spider: '🕷️', crab: '🦀', octopus: '🐙', penguin: '🐧',
  wizard: '🧙', bomb: '💣', key: '🔑', door: '🚪', sun: '☀️', moon: '🌙', cloud: '☁️', bird: '🐦', bunny: '🐰', rabbit: '🐰', bear: '🐻', mouse: '🐭', pig: '🐷', cow: '🐮', horse: '🐴', zombie: '🧟', taco: '🌮', cake: '🍰', candy: '🍬', trophy: '🏆',
};
const NOT_THINGS = new Set(['point', 'points', 'rule', 'rules', 'way', 'life', 'lives', 'timer', 'second', 'seconds', 'sound', 'sounds', 'music', 'power', 'score', 'level', 'game', 'win', 'thing', 'things', 'color', 'background', 'name', 'lot', 'few', 'bit', 'new', 'more']);
const MOVE_WORDS: [RegExp, ThingMove][] = [
  [/\b(i control|i move|player (moves|controls)|the player|is the player|i play as|my character|the hero|is me|be me)\b/, 'player'],
  [/\b(chase|chases|chasing|follows? (me|the player))\b/, 'chase'],
  [/\b(fall|falls|falling|drops?|rain)\b/, 'fall'],
  [/\b(left and right|side to side|back and forth)\b/, 'leftright'],
  [/\b(up and down)\b/, 'updown'],
  [/\b(wander|wanders|moves? around|everywhere|random)\b/, 'wander'],
  [/\b(still|not move|does not move|doesn'?t move|stays?)\b/, 'still'],
];
const moveIn = (s: string): ThingMove | null => MOVE_WORDS.find(([r]) => r.test(s))?.[1] ?? null;
const moveLabel = (m: ThingMove) => MOVES.find(([k]) => k === m)?.[1] ?? m;
const blankScene = (o: Partial<SceneOp>): SceneOp => ({ id: '', name: '', emoji: '', x: -1, y: -1, move: '', speed: 0, count: 0, size: 0, remove: false, ...o });

function sbNextPoint(p: GameProject): string {
  const sc = p.design.scene ?? [];
  const acts = p.rules.flatMap((r) => r.actions.map((a) => a.do));
  if (!sc.length) return 'What is the first thing in your game?';
  if (!sc.some((t) => t.move === 'player')) return 'Something to think about: which thing does the player control?';
  if (!p.rules.some((r) => r.when === 'touch' || r.when === 'tap')) { const o = sc.find((t) => t.move !== 'player'); return `Something to think about: what should happen when the player touches ${o ? `the ${o.name}` : 'something'}?`; }
  if (!acts.includes('win')) return 'Something to think about: how does the player win?';
  return 'Play it and tell me one thing to make better.';
}

function sandboxGuide(p: GameProject, said: string, s: string, n: number | null, history: { from: string; text: string }[], ans: AzaleaAnswer): AzaleaAnswer | null {
  const sc = p.design.scene ?? [];
  const lastAz = [...history].reverse().find((h) => h.from === 'azalea')?.text ?? '';
  const named = (t: string) => sc.find((x) => new RegExp(`\\b${x.id}s?\\b`).test(t) || new RegExp(`\\b${x.name.toLowerCase()}s?\\b`).test(t));
  const nextPoint = () => sbNextPoint(p);
  // "How fast?" was just asked about a thing: a number sets that thing's speed
  const fastFor = /How fast\?/.test(lastAz) ? lastAz.match(/^Done\. The (.+?) (stays|goes|chases|wanders|falls|the player)/)?.[1]?.toLowerCase() : undefined;
  const fastT = fastFor ? sc.find((x) => x.name.toLowerCase() === fastFor) : undefined;
  if (fastT && n !== null && n >= 1 && n <= 10 && !named(s)) {
    ans.scene = [blankScene({ id: fastT.id, speed: n })];
    ans.changes.push(`The ${fastT.name} now moves at speed ${n}`); ans.details.push('how fast'); ans.specificity = 'specific';
    ans.reply = `Done. The ${fastT.name} moves at speed ${n}. ${nextPoint()}`;
    return ans;
  }

  // A spot on the live game ("Show Azalea where"), for the thing she just asked about
  const spot = said.match(/(\d+)% across and (\d+)% down/);
  if (spot) {
    const want = lastAz.match(/Where do you want the ([a-z0-9 ]+?)\?/i)?.[1]?.toLowerCase();
    const t = (want && sc.find((x) => x.name.toLowerCase() === want)) || sc[sc.length - 1];
    if (!t) { ans.reply = 'I see the spot. What should go there? Tell me its name, like: an apple.'; ans.specificity = 'partly'; ans.missing.push('what goes there'); return ans; }
    ans.scene = [blankScene({ id: t.id, x: Number(spot[1]) / 100, y: Number(spot[2]) / 100 })];
    ans.changes.push(`I put the ${t.name} there`); ans.specificity = 'specific'; ans.details.push('where it goes');
    ans.reply = `I put the ${t.name} there. How should it move? ${t.move === 'player' ? 'Right now the player moves it.' : `Right now it ${moveLabel(t.move)}.`}`;
    ans.choices = twoPlusOwn(t.move === 'player' ? ['That is right, the player moves it.', 'It stays still.'] : ['It chases the player.', 'It goes left and right.']);
    return ans;
  }

  // Trouble: say back what she heard, look for the cause, fix what she can, then ask them to test it again
  if (/\b(not working|doesn'?t work|does not work|won'?t|broken|fix|bug|glitch|stuck|can'?t|cannot|nothing happens|wrong)\b/.test(s)) {
    const fx = fixOps(p); const left = problems(p);
    const about = named(s);
    const heard = about ? `I hear that something is wrong with the ${about.name}.` : 'I hear that something is not working.';
    if (fx.ops.length) { ans.ops = fx.ops; ans.changes.push(...fx.changes); ans.reply = `${heard} I found it and fixed it: ${fx.changes[0]}. Play it again and tell me if it works now.`; ans.specificity = 'partly'; return ans; }
    if (left.length) { ans.reply = `${heard} Here is what I found: ${left[0]} Do you want me to fix that?`; ans.choices = twoPlusOwn(['Yes, fix it.', 'No, I will fix it with the blocks.']); ans.specificity = 'partly'; return ans; }
    ans.reply = `${heard} I checked and every rule runs. Help me find it: what did you do, what did you want to happen, and what happened instead?`;
    ans.choices = twoPlusOwn([about ? `When I touch the ${about.name}, nothing happens.` : 'When I touch it, nothing happens.', 'It moves the wrong way.']);
    ans.specificity = 'vague'; ans.missing.push('what you wanted and what happened');
    return ans;
  }

  // How an existing thing moves ("the snail chases me", "the apples fall")
  const t0 = named(s); const mv = moveIn(s);
  if (t0 && mv && !/\b(points?|win|lose|life|lives)\b/.test(s)) {
    ans.scene = [blankScene({ id: t0.id, move: mv, speed: n !== null && n >= 1 && n <= 10 ? n : 0 })];
    ans.changes.push(`The ${t0.name} ${moveLabel(mv)}`); ans.details.push('how it moves');
    if (n !== null) { ans.details.push('how fast'); ans.specificity = 'specific'; ans.reply = `Done. The ${t0.name} ${moveLabel(mv)}, at speed ${n}. ${nextPoint()}`; }
    else { ans.specificity = 'partly'; ans.missing.push('how fast'); ans.reply = `Done. The ${t0.name} ${moveLabel(mv)}. How fast? Say a number from 1 (slow) to 10 (fast).`; ans.choices = twoPlusOwn([`Speed 3.`, `Speed 8.`]); }
    return ans;
  }

  // A new thing ("add an apple", "put 5 rocks", "I want a dragon that chases me")
  const add = s.match(/\b(?:add|put|make|i want|there should be|give me|i need|we need|have)\s+(?:a |an |some |the |(\d+|one|two|three|four|five|six|seven|eight|nine|ten) )?(?:big |small |little |giant |red |blue |green |yellow |purple |pink )?([a-z]+)/);
  if (add && !NOT_THINGS.has(add[2]) && !named(add[2])) {
    const word = add[2].replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1');
    const count = add[1] ? Math.min(12, firstNum(add[1]) ?? 1) : 1;
    const move = moveIn(s) ?? (sc.some((t) => t.move === 'player') ? 'still' : null);
    const size = /\b(big|giant|huge)\b/.test(s) ? 3 : /\b(small|little|tiny)\b/.test(s) ? 1 : 2;
    ans.scene = [blankScene({ name: word, emoji: EMOJI_WORDS[word] ?? '⭐', move: move ?? 'still', count, size })];
    ans.changes.push(`I added ${count > 1 ? `${count} ${word}s` : an(word)}`); ans.details.push('what to add');
    if (add[1]) ans.details.push('how many');
    ans.specificity = move ? 'partly' : 'partly';
    const look = EMOJI_WORDS[word] ? '' : ' I used a star for now. Pick a picture for it in Look, or draw one.';
    ans.reply = `I added the ${word}.${look} Where do you want the ${word}? Tap Show Azalea where, then tap the spot on the live game.${move ? '' : ' And how should it move?'}`;
    ans.missing.push('where it goes'); if (!move) ans.missing.push('how it moves');
    ans.choices = move ? undefined : twoPlusOwn(sc.some((t) => t.move === 'player') ? [`The ${word} stays still.`, `The ${word} chases the player.`] : [`The player moves the ${word}.`, `The ${word} stays still.`]);
    return ans;
  }
  // Nothing in the game yet, and the student describes it: help them start, one thing at a time
  if (!sc.length && said.trim().split(/\s+/).length >= 3 && !/\b(win|points?)\b/.test(s)) {
    const word = Object.keys(EMOJI_WORDS).find((w) => new RegExp(`\\b${w}s?\\b`).test(s));
    if (!p.design.idea) ans.design.idea = said.trim();
    ans.changes.push('Saved your idea');
    ans.reply = word ? `I love that idea. Let us start with the ${word}. Should I add it? Is it the thing the player controls?` : 'I love that idea. What is the first thing in your game? Tell me its name, like: a cat.';
    ans.choices = twoPlusOwn(word ? [`Yes, add the ${word}. The player moves it.`, `Yes, add the ${word}. It stays still.`] : ['Add a cat. The player moves it.', 'Add a rocket. The player moves it.']);
    ans.specificity = 'partly';
    return ans;
  }
  return null;
}

/** Build Queue 862: the setting (and the number) that would fix how the student says the game feels. */
export function settingTip(p: GameProject, s: string): { key: keyof Settings; value: number; why: string } | null {
  const st = settingsOf(p);
  const has = (k: keyof Settings) => SETTING_INFO[k].kinds.includes(p.kind);
  const up = (k: keyof Settings, by: number) => Math.max(SETTING_INFO[k].min, Math.min(SETTING_INFO[k].max, st[k] + by));
  const tip = (k: keyof Settings, value: number, why: string) => (has(k) && value !== st[k] ? { key: k, value, why } : null);
  const sideOk = p.kind !== 'sandbox' || st.sideView >= 1;
  if (/\b(can'?t|cannot|not|never) (jump|get|reach|make it)\b.*\b(high|over|up|across|top|platform)/.test(s) || /\bjump\w* (is |are )?(too )?(low|short|small)\b/.test(s))
    return sideOk ? (st.gravity > 3 ? tip('gravity', up('gravity', -2), 'Lower gravity lets the player jump higher.') : tip('jumpHeight', up('jumpHeight', 3), 'A higher jump gets over more.')) : tip('sideView', 1, 'Jumping needs the side view, where the player falls and jumps.');
  if (/\b(falls?|drops?) (too |so )?(fast|quick)|too heavy\b/.test(s)) return tip('gravity', up('gravity', -2), 'Gravity is pulling hard.') ?? tip('weight', up('weight', -2), 'A lighter player falls slower.');
  if (/\b(floaty|floats|too slow to fall|falls? (too |so )?slow|moon)\b/.test(s)) return tip('gravity', up('gravity', 2), 'More gravity pulls the player down faster.');
  if (/\b(slides?|sliding|slippery|ice|icy|won'?t stop)\b/.test(s)) return st.slippery > 0 ? tip('slippery', 0, 'The ground is slippery.') : tip('weight', up('weight', -3), 'A lighter player stops faster.');
  if (/\b(bounc\w*) (too )?much|too bouncy\b/.test(s)) return tip('bounce', up('bounce', -4), 'Less bounce lands softly.');
  if (/\b(hero|player|i|me|character)\b.*\b(too|so) (small|tiny|little)\b/.test(s)) return tip('heroSize', up('heroSize', 3), 'A bigger player is easier to see.');
  if (/\b(hero|player|i|me|character)\b.*\b(too|so) (big|huge|large)\b/.test(s)) return tip('heroSize', up('heroSize', -3), 'A smaller player fits through more.');
  if (/\b(everything|things|stuff)\b.*\b(too|so) (small|tiny)\b/.test(s)) return tip('thingSize', up('thingSize', 3), 'Bigger things are easier to see and touch.');
  if (/\b(everything|things|stuff)\b.*\b(too|so) (big|huge)\b/.test(s)) return tip('thingSize', up('thingSize', -3), 'Smaller things leave more room.');
  if (/\b(i'?m|player|hero|i am|it'?s|is) (too |so )?slow\b|move (too |so )?slow/.test(s)) return tip('heroSpeed', up('heroSpeed', 2), 'A faster player gets there sooner.');
  if (/\b(enem\w*|ghosts?|monsters?|bad guys?)\b.*\b(too|so) (fast|quick)\b/.test(s)) return tip('enemySpeed', up('enemySpeed', -2), 'Slower enemies give you time to get past.');
  if (/\b(too many) (enem\w*|monsters?|bad guys?)\b/.test(s)) return tip('enemies', up('enemies', -3), 'Fewer enemies make it easier.');
  if (/\b(time|timer)\b.*\b(too|so) (short|fast)|run(s)? out of time\b/.test(s)) return tip('timer', up('timer', 30), 'More time makes it easier.');
  if (/\b(too|so|really) (hard|difficult)|keep (dying|losing)|i always lose\b/.test(s))
    return tip('lives', up('lives', 2), 'More lives give you more tries.') ?? tip('tileColors', up('tileColors', -1), 'Fewer colors make matches easier.') ?? tip('enemySpeed', up('enemySpeed', -2), 'Slower enemies make it easier.');
  if (/\b(too|so|really) easy|boring\b/.test(s))
    return tip('enemySpeed', up('enemySpeed', 2), 'Faster enemies make it more of a challenge.') ?? tip('timer', st.timer ? up('timer', -20) : 60, 'A timer makes it more exciting.') ?? tip('tileColors', up('tileColors', 1), 'More colors make matches harder.');
  if (/\b(too|so) short\b/.test(s)) return tip('level', up('level', 1), 'A longer level gives more to explore.');
  return null;
}

export function guideAnswer(p: GameProject, said: string, history: { from: string; text: string }[], short = false): AzaleaAnswer {
  const s = said.toLowerCase();
  const ans: AzaleaAnswer = { reply: '', specificity: 'vague', details: [], missing: [], changes: [], ops: [], design: {}, revision: false, next_step: '', code: '', source: 'guide' };
  const n = firstNum(s);
  const thing = thingIn(p, s);
  const hasWhen = /\b(when|if|every|after|each time|whenever)\b/.test(s);
  const hasHow = n !== null || /\b(faster|slower|higher|lower|more|less|bigger|smaller|double|twice)\b/.test(s);
  const words = said.trim().split(/\s+/).length;
  const said1 = said.trim();
  const say: string[] = [];
  const revisedBefore = !!thing && history.slice(-6).some((h) => h.from === 'student' && thingIn(p, h.text.toLowerCase()) === thing);
  // Build Queue 862 (her words: "Azalea can also say things like \"Try changing the gravity to X to make this work.\" so
  // she is more a collaborator"): when the student says how the game feels, Azalea names the setting and the number
  // to try in Settings (it glows there) instead of changing it herself. "Do it for me" lets her do it.
  const lastAz = [...history].reverse().find((h) => h.from === 'azalea')?.text ?? '';
  if (/\b(do it for me|you do it|you change it|change it for me)\b/.test(s)) {
    const m = lastAz.match(/Try (?:changing|turning) the (.+?) (?:to (\d+)|(on|off))\b/);
    const key = m && (Object.keys(SETTING_INFO) as (keyof Settings)[]).find((k) => SETTING_INFO[k].label === m[1]);
    if (key) {
      const value = m![2] !== undefined ? Number(m![2]) : m![3] === 'on' ? 1 : 0;
      ans.ops.push({ op: 'setting', ruleId: '', when: '', whenArg: '', whenNum: 0, actions: [], key, value });
      ans.changes.push(`Set ${SETTING_INFO[key].label} to ${SETTING_INFO[key].type === 'toggle' ? (value ? 'on' : 'off') : value}`);
      ans.reply = `Done! I set the ${SETTING_INFO[key].label} to ${SETTING_INFO[key].type === 'toggle' ? (value ? 'on' : 'off') : value}. Play it and see how it feels. You can change it any time in Settings.`;
      ans.specificity = 'specific';
      return ans;
    }
  }
  const tip = settingTip(p, s);
  const commands = /\b(make|set|change|turn|put)\b/.test(s) && (n !== null || /\b(on|off)\b/.test(s));
  if (tip && !commands) {
    ans.reply = `${tip.why} Try ${SETTING_INFO[tip.key].type === 'toggle' ? `turning the ${SETTING_INFO[tip.key].label} ${tip.value ? 'on' : 'off'}` : `changing the ${SETTING_INFO[tip.key].label} to ${tip.value}`} to make this work. It is in Settings, and I made it glow. Play it after and tell me how it feels.`;
    ans.choices = ['I will try it', 'Do it for me', OWN_WORDS];
    ans.specificity = 'partly';
    return ans;
  }

  if (p.kind === 'sandbox') { const sb = sandboxGuide(p, said, s, n, history, ans); if (sb) return sb; }

  // Step: idea. Their first sentences become the idea and the goal.
  if (p.step === 'idea' || !p.design.idea) {
    const goal = s.match(/\b(win|wins|winning)\b.*$/);
    if (goal) { const at = s.search(/\b(you |the player |i )?(win|wins|winning)\b/); ans.design.goal = said1.slice(Math.max(0, at)).replace(/^./, (c) => c.toUpperCase()); ans.details.push('how you win'); ans.changes.push('Saved how you win'); }
  }
  // Design: hero, theme, name.
  for (const [id] of HERO_LOOKS) if (new RegExp(`\\b${id}s?\\b`).test(s) && /\b(hero|player|be|character|look|main)\b/.test(s)) { ans.design.hero = id; ans.changes.push(`Your hero is now the ${id}`); ans.details.push('what the hero looks like'); break; }
  for (const t of THEMES) if (s.includes(t.id) || s.includes(t.label.toLowerCase())) { ans.design.theme = t.id; ans.changes.push(`The world is now ${t.label}`); ans.details.push('where it happens'); break; }
  if (/\bpixel/.test(s)) { ans.design.style = 'pixel'; ans.changes.push('The art style is now Pixel'); ans.details.push('the art style'); }
  else if (/\b(low poly|lowpoly|3d|three d)\b/.test(s)) { ans.design.style = 'lowpoly'; ans.changes.push('The art style is now Low poly'); ans.details.push('the art style'); }
  const tuneWord = PRESET_TUNES.find((t) => s.includes(t.id) && /\b(music|song|tune)\b/.test(s));
  if (tuneWord) { ans.music = tuneWord.id; ans.changes.push(`The music is now the ${tuneWord.label} tune`); ans.details.push('the music'); }
  const named = said1.match(/\b(?:call it|call the game|name it|name the game|the title is)\s+["']?([^"'.!?]{2,40})/i);
  if (named) { ans.design.title = named[1].trim(); ans.changes.push(`The game is named "${named[1].trim()}"`); ans.details.push('the name'); }

  // 717: looks, so the request shows in the live game.
  const look: Partial<Look> = {}; const things = whoIds(p);
  const whoIn = (t: string) => /\b(hero|player|me|character)\b/.test(t) ? 'hero' : thingIn(p, t);
  const colorWord = Object.keys(COLOR_WORDS).sort((a, b) => b.length - a.length).find((c) => new RegExp(`\\b${c}\\b`).test(s));
  if (colorWord) {
    if (/\b(sky|background)\b/.test(s) && !/\bpicture\b/.test(s)) { look.sky = colorWord; ans.changes.push(`The sky is now ${colorWord}`); }
    else if (/\b(ground|floor|grass|walls?)\b/.test(s)) { look.ground = colorWord; ans.changes.push(`The ground is now ${colorWord}`); }
    else if (whoIn(s) === 'hero') { look.heroColor = colorWord; ans.changes.push(`The hero is now ${colorWord}`); }
    if (look.sky || look.ground || look.heroColor) ans.details.push('the color');
  }
  const moveWord = ANIMS.find(([id, label]) => id && (new RegExp(`\\b${id}`).test(s) || s.includes(label)));
  const mover = whoIn(s);
  if (moveWord && mover && !/\b(jump|faster|slower|speed)\b/.test(s)) { look.anims = [{ who: mover, move: moveWord[0] }]; ans.changes.push(`The ${mover} now does a ${moveWord[1]} move`); ans.details.push('how it moves'); }
  const turn = s.match(/\b(hero|player|enemy|enemies|coins?|spikes?|stars?|flag|dots?|ghosts?|fruits?|big button|button)\b\s+(?:is|be|looks like|into|to be|should be|as)\s+(?:a |an |some )?([a-z ]{3,30}?)(?:[.!?,]|$| and | that | who | with )/);
  if (turn) {
    const w = whoIn(turn[1]) ?? (turn[1].startsWith('button') || turn[1] === 'big button' ? 'big' : null);
    const what = turn[2].trim();
    if (w && things.includes(w) && !COLOR_WORDS[what] && !THEMES.some((t) => what.includes(t.id))) {
      if (w === 'hero' && HERO_LOOKS.some(([id]) => id === what.replace(/s$/, ''))) { /* the hero look above handles it */ }
      else { look.pictures = [{ who: w, search: what }]; ans.changes.push(`The ${w} is now ${an(what)}`); ans.details.push('what it looks like'); }
    }
  }
  const bgm = s.match(/\bbackground\b(?:\s+(?:is|be|of|to|should be|picture of|like|into))*\s+(?:a |an |the )?([a-z ]{3,30}?)(?:[.!?,]|$| and )/);
  if (bgm && !colorWord && !THEMES.some((t) => bgm[1].includes(t.id))) { look.background = bgm[1].trim(); ans.changes.push(`The background is now ${an(bgm[1].trim())}`); ans.details.push('the background'); }
  if (/\b(no music|stop the music|music off|turn off the music)\b/.test(s)) { look.music = 'none'; ans.changes.push('The music is off'); }
  if (Object.keys(look).length) ans.look = look;

  // 717: "it does not work" or "fix it": Azalea finds what is wrong and fixes what she can, and explains the rest.
  const wantsFix = /\b(not working|doesn'?t work|does not work|won'?t work|broken|is broke|fix|bug|glitch|stuck|can'?t win|cannot win|nothing happens)\b/.test(s);
  if (wantsFix) {
    const fx = fixOps(p);
    if (fx.ops.length) { ans.ops.push(...fx.ops); ans.changes.push(...fx.changes); ans.details.push('what is not working'); }
    else {
      const left = problems(p);
      ans.reply = left.length ? `I checked your game. ${left[0]} I cannot fix that one by myself. Look at your blocks and I will help.` : 'I checked your game and every rule works. What happens that you do not want? Tell me what you did and what happened.';
      ans.choices = twoPlusOwn(p.kind === 'platformer' ? ['The hero cannot jump high enough.', 'The enemies are too fast.'] : p.kind === 'maze' ? ['The ghosts are too fast.', 'Nothing happens when I eat a dot.'] : p.kind === 'clicker' ? ['Tapping does not give points.', 'The upgrade does not work.'] : ['Matches do not give points.', 'The timer is too short.']);
      ans.specificity = /\b(when|after|if)\b/.test(s) ? 'partly' : 'vague'; ans.missing.push('what happened and what you wanted');
      return ans;
    }
  }

  // Settings.
  const setting = (key: keyof Settings, dir: number) => {
    if (!SETTING_INFO[key].kinds.includes(p.kind)) return;
    const info = SETTING_INFO[key]; const value = Math.max(info.min, Math.min(info.max, n !== null && !/\b(faster|slower|higher|lower)\b/.test(s) ? n : p.settings[key] + dir * 2));
    ans.ops.push({ op: 'setting', ruleId: '', when: '', whenArg: '', whenNum: 0, actions: [], key, value });
    ans.changes.push(`Set ${info.label} to ${value}`);
  };
  const dir = /\b(slower|lower|less|smaller|weaker|easier)\b/.test(s) ? -1 : 1;
  if (/\b(jump|jumps|jumping)\b/.test(s) && /\b(high|higher|low|lower|more|less|\d)/.test(s)) setting('jumpHeight', dir);
  else if (/\bgravity\b/.test(s)) setting('gravity', dir);
  else if (/\b(lives|life|hearts)\b/.test(s) && n !== null && !hasWhen) setting('lives', 1);
  else if (/\b(timer|time limit|seconds|minute)\b/.test(s) && !hasWhen && n !== null) setting('timer', 1);
  else if (/\b(fast|faster|slow|slower|speed)\b/.test(s)) setting(thing === 'enemy' || thing === 'ghost' ? 'enemySpeed' : 'heroSpeed', dir);
  else if (/\bcolors?\b/.test(s) && p.kind === 'match3' && n !== null) setting('tileColors', 1);

  // Rules.
  const rule = (when: string, whenArg: string, whenNum: number, actions: Op['actions'], text: string) => {
    const same = p.rules.find((r) => r.when === when && r.whenArg === whenArg && (when !== 'score' || r.whenNum === whenNum));
    if (same) { ans.ops.push({ op: 'replace', ruleId: same.id, when, whenArg, whenNum, actions, key: '', value: 0 }); ans.revision = ans.revision || revisedBefore; }
    else ans.ops.push({ op: 'add', ruleId: '', when, whenArg, whenNum, actions, key: '', value: 0 });
    ans.changes.push(text);
  };
  const ptsM = s.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|hundred)\s*(points?|pts)/);
  const pts = ptsM ? [ptsM[0], String(firstNum(ptsM[1]) ?? ptsM[1])] : null;
  if (thing && pts && (p.kind === 'platformer' || p.kind === 'maze' || p.kind === 'sandbox')) {
    const cur = p.rules.find((r) => r.when === 'touch' && r.whenArg === thing);
    const acts = (cur?.actions ?? [{ do: 'remove', arg: '', num: 0 }]).filter((a) => a.do !== 'addScore');
    rule('touch', thing, 0, [{ do: 'addScore', arg: '', num: Number(pts[1]) }, ...acts], `Touching ${an(thing)} now gives ${pts[1]} points`);
  } else if (p.kind === 'match3' && pts) {
    rule('match', thing ?? 'any', 0, [{ do: 'addScore', arg: '', num: Number(pts[1]) }, { do: 'sound', arg: 'pop', num: 0 }], `A match ${thing && thing !== 'any' ? `of ${thing} tiles ` : ''}now gives ${pts[1]} points`);
  } else if (p.kind === 'clicker' && pts && /\b(tap|click|press)\b/.test(s)) {
    rule('tap', 'big', 0, [{ do: 'addScore', arg: '', num: Number(pts[1]) }, { do: 'sound', arg: 'pop', num: 0 }], `Each tap now gives ${pts[1]} points`);
  }
  const winAt = s.match(/\bwin\b.*?(\d+)/) ?? s.match(/(\d+)\s*(points?)?.*\bwin\b/);
  if (winAt && /\b(score|points?)\b/.test(s)) rule('score', '', Number(winAt[1]), [{ do: 'win', arg: '', num: 0 }], `You win at ${winAt[1]} points`);
  const pw = POWERS.find(([id, label]) => s.includes(label) || (id !== 'speed' && new RegExp(`\\b${id}`).test(s)));
  if (pw && (thing || /\bpower/.test(s)) && !ans.ops.some((o) => o.op === 'setting')) {
    const secs = s.match(/(\d+)\s*sec/) ? Number(s.match(/(\d+)\s*sec/)![1]) : 5;
    const on = thing ?? (p.kind === 'platformer' ? 'star' : p.kind === 'maze' ? 'power' : '');
    if (on && (p.kind === 'platformer' || p.kind === 'maze' || p.kind === 'sandbox')) rule('touch', on, 0, [{ do: 'power', arg: pw[0], num: secs }, { do: 'remove', arg: '', num: 0 }, { do: 'sound', arg: 'zap', num: 0 }], `Touching ${an(on)} gives ${pw[1]} for ${secs} seconds`);
    else if (p.kind === 'clicker') rule('tap', 'up2', 0, [{ do: 'cost', arg: '', num: n ?? 50 }, { do: 'power', arg: pw[0], num: secs }], `Upgrade 2 now gives ${pw[1]} for ${secs} seconds`);
    else if (p.kind === 'match3') rule('score', '', n ?? 100, [{ do: 'power', arg: pw[0], num: secs }], `At ${n ?? 100} points you get ${pw[1]} for ${secs} seconds`);
  }
  if (/\b(more|add|extra)\b/.test(s) && thing && !pts && (p.kind === 'platformer' || p.kind === 'maze' || p.kind === 'sandbox') && !pw) {
    rule('start', '', 0, [...(p.rules.find((r) => r.when === 'start')?.actions ?? []).filter((a) => !(a.do === 'spawn' && a.arg === thing)), { do: 'spawn', arg: thing, num: n ?? 3 }], `The game starts with ${n ?? 3} more ${thing}s`);
  }
  if (p.kind === 'clicker' && /\bupgrade\b/.test(s) && /\b(per second|every second|auto)\b/.test(s)) rule('tap', 'up3', 0, [{ do: 'cost', arg: '', num: n ?? 100 }, { do: 'perSecond', arg: '', num: 1 }], `Upgrade 3 now costs ${n ?? 100} and gives 1 point every second`);

  if (ans.ops.length && revisedBefore) ans.revision = true;
  // The idea (Claudia's review, 668): saved when the student describes the game, never from "I do not know".
  const describes = /\b(my game is about|the game is about|it is about|it's about|my idea is|a game where|my game has)\b/.test(s);
  const unsure = /\b(i (do not|don't|dont) know|not sure|idk|nothing)\b/.test(s);
  const command = /^(please\s+)?(make|add|change|set|give|put|remove|take|let|can you|could you|i want|turn)\b/.test(s);
  if (!unsure && !ans.ops.length && !ans.look && (describes || (!p.design.idea && p.step === 'idea' && words >= 5 && !command))) { ans.design.idea = said1; ans.details.push('what the game is about'); ans.changes.push('Saved your idea'); }
  const onlyIdea = ans.changes.length > 0 && ans.changes.every((c) => c === 'Saved your idea' || c === 'Saved how you win');
  // Specificity: "specific" only when something really changed and the student gave how much or when.
  if (thing) ans.details.push(`what: the ${thing}`); else if (ans.ops.length) ans.details.push('what to change');
  if (n !== null) ans.details.push(`how much: ${n}`);
  if (hasWhen) ans.details.push('when it happens');
  const did = ans.changes.length > 0;
  const what = !!thing || did;
  const exact = n !== null || hasWhen || !!ans.look || !!(ans.design.hero || ans.design.theme || ans.design.title || ans.music) || (onlyIdea && words >= 6);
  ans.specificity = did && exact ? 'specific' : what || hasHow ? 'partly' : 'vague';
  if (!what) ans.missing.push('what should change');
  if (what && n === null && !hasWhen && !onlyIdea) ans.missing.push(did ? 'how much' : 'what should happen and how much');
  ans.details = [...new Set(ans.details)];

  // Reply, with tap-in choices when Azalea asks a question.
  const ex = (t: string) => `"${t}"`;
  const sbThing = (p.design.scene ?? []).find((t) => t.move !== 'player')?.name;
  const exampleFor = () => p.kind === 'sandbox' ? (sbThing ? `When the player touches the ${sbThing}, add 5 points.` : 'Add an apple that falls from the top.') : p.kind === 'clicker' ? 'Each tap gives 5 points.' : p.kind === 'match3' ? 'A match gives 20 points.' : `When the hero touches ${an(thing ?? (p.kind === 'maze' ? 'dot' : 'coin'))}, add 5 points.`;
  if (did) say.push(`I did it! ${ans.changes.join('. ')}.`);
  if (onlyIdea) {
    say.push(ans.design.idea ? 'I love that idea.' : 'Great.');
    if (!(p.design.goal || ans.design.goal)) { say.push('How do you win?'); ans.choices = p.kind === 'clicker' ? ['You win when you get 1000 points.', 'You win when you buy every upgrade.'] : p.kind === 'match3' ? ['You win when you get 300 points.', 'You win before the time runs out.'] : p.kind === 'maze' ? ['You win when you eat every dot.', 'You win when you get 500 points.'] : ['You win when you reach the flag.', 'You win when you get 20 coins.']; }
    else { say.push('Now pick a hero and a world.'); ans.choices = ['My hero is a robot in space.', 'My hero is a cat in a candy world.', 'My hero is a frog in the snow.']; }
  } else if (did && ans.specificity === 'specific') say.push(`That was specific. You told me ${ans.details.slice(0, 2).join(' and ')}.`);
  else if (did) say.push(`I guessed the amount. Next time say a number, like ${ex(p.kind === 'platformer' ? 'make the hero speed 8' : exampleFor())}.`);
  if (!did) {
    if (unsure) {
      say.push('That is okay. Let us pick together. What should your game be about?');
      ans.choices = ['My game is about a cat who collects coins.', 'My game is about a robot who escapes a maze.', 'My game is about a dog who saves the town.'];
    } else if (what) {
      say.push(`I think you mean the ${thing ?? 'game'}, but I need one more detail: what should happen, and how much? Pick one, or tell me in your own words.`);
      ans.choices = twoPlusOwn([exampleFor(), thing ? `Make the ${thing} faster, speed 8.` : 'Make the hero speed 8.']);
    } else {
      say.push('I want to build exactly what you want, but I am not sure what to change yet. Pick one, or tell me in your own words.');
      ans.choices = twoPlusOwn(p.kind === 'clicker' ? ['Each tap gives 5 points.', 'Make upgrade 1 cost 20 points.'] : p.kind === 'match3' ? ['A match gives 20 points.', 'Make the timer 60 seconds.'] : ['Make the enemy speed 7.', exampleFor()]);
    }
  }
  // Next step and the game check.
  const check = gameCheck(applyAnswer(p, ans));
  const next = check.find((c) => !c.ok);
  const stepIdx = STEPS.findIndex((x) => x.id === p.step);
  if (!next && p.step !== 'playtest') { ans.next_step = 'playtest'; say.push('Your game has everything it needs. Tap Play to test it!'); }
  else if (next && ['win', 'challenge', 'score', 'power'].includes(next.id) && stepIdx < 2 && p.design.idea && p.design.goal) ans.next_step = 'logic';
  else if (next?.id === 'design' && stepIdx < 1 && (p.design.idea || ans.design.idea)) ans.next_step = 'design';
  // 842: after a change in a sandbox game, one point to consider (never a requirement)
  if (p.kind === 'sandbox' && ans.changes.length) { const q = applyAnswer(p, ans); say.splice(Math.min(say.length, 2), say.length, sbNextPoint(q)); }
  // Short and helpful (697): 3 sentences at most, 2 in voice mode.
  ans.reply = say.slice(0, short ? 2 : 3).join(' ');
  return ans;
}

// Build Queue 868 (her words: "Azalea should also make power ups when asked, including prompting the student with things
// like "how should it work" how is it collected, where should it be found"): a short talk, one question at a time.
// It runs here, the same every time, so every step lands in the Power ups tab where each choice can be changed.
const PW_ASK = { how: 'How should it work?', collect: 'How is it collected?', where: 'Where should it be found?' };
const EFFECT_WORDS: [RegExp, PowerEffect][] = [
  [/\b(shield|safe|protect|invincible|cannot get hurt|can't get hurt)\b/, 'shield'], [/\b(fly|flying|float|wings)\b/, 'fly'], [/\b(magnet|pull)/, 'magnet'],
  [/\b(jump|jumps|higher|bounce)\b/, 'jump'], [/\b(giant|grow|bigger|huge|big)\b/, 'giant'], [/\b(tiny|shrink|smaller|small)\b/, 'tiny'],
  [/\b(double|two times|2x)\b/, 'double'], [/\b(freeze|frozen|stop everything)\b/, 'freeze'], [/\b(slow|slow motion)\b/, 'slow'],
  [/\b(life|lives|heart|heal)\b/, 'life'], [/\b(fast|faster|speed|run|zoom)\b/, 'speed'],
];
const effectIn = (s: string) => EFFECT_WORDS.find(([re]) => re.test(s))?.[1] ?? null;
const effectName = (e: PowerEffect) => POWER_EFFECTS.find(([k]) => k === e)?.[1] ?? e;
export function powerTalk(p: GameProject, said: string, history: { from: string; text: string }[]): AzaleaAnswer | null {
  if (p.kind !== 'sandbox') return null;
  const s = said.toLowerCase();
  const last = [...history].reverse().find((h) => h.from === 'azalea')?.text ?? '';
  const base: AzaleaAnswer = { reply: '', specificity: 'partly', details: [], missing: [], changes: [], ops: [], design: {}, revision: false, next_step: '', code: '', source: 'guide' };
  const powers = [...(p.design.powers ?? [])];
  const cur = powers[powers.length - 1];
  const secs = s.match(/(\d+)\s*(?:sec|second)/); const forever = /\b(forever|whole game|never ends|all game)\b/.test(s);
  const patch = (w: PowerUp, x: Partial<PowerUp>) => { const i = powers.findIndex((q) => q.id === w.id); powers[i] = { ...w, ...x }; return powers[i]; };
  if (last.includes(PW_ASK.how) && !/\bnever ?mind|no power/.test(s)) {
    const e = effectIn(s);
    if (!e) return { ...base, reply: `${PW_ASK.how} Tell me what it does for the player, like super speed, a shield, super jump, flying, or an extra life.`, choices: twoPlusOwn(['It makes the player super fast.', 'It gives the player a shield.']) };
    const w = newPower(effectName(e), e);
    if (secs) w.secs = Number(secs[1]); if (forever) w.secs = 0;
    powers.push(w);
    return { ...base, powers, changes: [`Made a power up: ${w.name}`], reply: `I made a ${w.name} power up. ${PW_ASK.collect} Does the player touch it, tap it, or earn it with points?`, choices: twoPlusOwn(['The player touches it.', 'The player earns it with 20 points.']) };
  }
  if (cur && last.includes(PW_ASK.collect)) {
    const n = firstNum(s);
    const collect: PowerUp['collect'] = /\b(points|score|earn)\b/.test(s) ? 'score' : /\b(tap|click|press)\b/.test(s) ? 'tap' : 'touch';
    const w = patch(cur, { collect, ...(collect === 'score' ? { scoreAt: n ?? 10 } : {}), ...(secs ? { secs: Number(secs[1]) } : {}) });
    if (collect === 'score') return { ...base, powers, specificity: 'specific', changes: [`The ${w.name} comes at ${w.scoreAt} points`], reply: `Done. The player gets the ${w.name} at ${w.scoreAt} points. It lasts ${w.secs ? `${w.secs} seconds` : 'until the game ends'}. Every part of it is in the Power ups tab, and each one has an i button that explains it.` };
    return { ...base, powers, changes: [`The ${w.name} is collected by ${collect === 'tap' ? 'tapping' : 'touching'} it`], reply: `Got it, the player ${collect === 'tap' ? 'taps' : 'touches'} it. ${PW_ASK.where} A spot you pick, popping up in random places, or hidden in a breakable block?`, choices: twoPlusOwn(['A spot I pick.', 'It pops up in random places.']) };
  }
  if (cur && last.includes(PW_ASK.where)) {
    const blocks = (p.design.scene ?? []).filter((t) => t.surface === 'breakable');
    const where: PowerUp['where'] = /\b(random|anywhere|pops? up|everywhere)\b/.test(s) ? 'random' : /\b(block|break|hidden|inside)\b/.test(s) ? 'block' : 'placed';
    const w = patch(cur, { where, ...(where === 'block' ? { blockId: blocks[0]?.id } : {}) });
    const end = `It lasts ${w.secs ? `${w.secs} seconds` : 'until the game ends'}. You can change anything about it in the Power ups tab, and each setting has an i button that explains it.`;
    if (where === 'placed') return { ...base, powers, specificity: 'specific', changes: [`The ${w.name} is in the game`], reply: `I put the ${w.name} in the middle of your game. Open Power ups and tap Place it to move it where you want. ${end}` };
    if (where === 'random') return { ...base, powers, specificity: 'specific', changes: [`The ${w.name} pops up every ${w.every} seconds`], reply: `Done. A ${w.name} pops up somewhere new every ${w.every} seconds. ${end}` };
    return { ...base, powers, specificity: 'specific', changes: [`The ${w.name} is hidden in a block`], reply: blocks.length ? `Done. The ${w.name} is hidden in the ${blocks[0].name}. Break it to get it out. ${end}` : `Done. It will hide in a breakable block, but your game has none yet. Add one in Scene: Quick add, breakable block. Then pick it in Power ups. ${end}` };
  }
  if (/\bpower ?-?ups?\b/.test(s) && !/\b(no|remove|delete|take out)\b/.test(s)) {
    const e = effectIn(s.replace(/power ?-?ups?/g, ''));
    if (e) { // they already said what it does
      const w = newPower(effectName(e), e); if (secs) w.secs = Number(secs[1]); if (forever) w.secs = 0; powers.push(w);
      return { ...base, powers, changes: [`Made a power up: ${w.name}`], reply: `I made a ${w.name} power up. ${PW_ASK.collect} Does the player touch it, tap it, or earn it with points?`, choices: twoPlusOwn(['The player touches it.', 'The player earns it with 20 points.']) };
    }
    return { ...base, specificity: 'vague', missing: ['what it does'], reply: `Let us make a power up! You do not need one, but they are fun. ${PW_ASK.how} What does it do for the player?`, choices: twoPlusOwn(['It makes the player super fast.', 'It gives the player a shield.']) };
  }
  return null;
}

export async function askAzalea(p: GameProject, said: string, loose: number, short = false): Promise<AzaleaAnswer> {
  const history = p.chat.slice(-16).map((m) => ({ from: m.from, text: m.text }));
  const pt = powerTalk(p, said, history); if (pt) return pt;
  const slim = { ...p, chat: undefined, code: p.code ? p.code.slice(0, 40000) : '' };
  try {
    const ctl = new AbortController(); const t = window.setTimeout(() => ctl.abort(), p.kind === 'custom' ? 110000 : 20000);
    const r = await fetch('/api/game-builder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ message: said, history, project: JSON.stringify(slim), catalog: catalogText(p), problems: problems(p, loose).join('\n'), short }) });
    window.clearTimeout(t);
    if (r.ok) {
      const j = await r.json() as Partial<AzaleaAnswer> & { refusal?: boolean };
      if (j.refusal) return { ...guideAnswer(p, '', history), reply: 'Let us keep our game friendly and kind. What is another idea we could try?', ops: [], changes: [], source: 'ai' };
      if (typeof j.reply === 'string') {
        const a = { specificity: 'partly', details: [], missing: [], changes: [], ops: [], design: {}, revision: false, next_step: '', code: '', ...j, source: 'ai' } as AzaleaAnswer;
        if (!a.ops.length && !a.code && a.specificity !== 'specific' && !a.choices?.length) { const g = guideAnswer(p, said, history); if (g.choices?.length) a.choices = twoPlusOwn(g.choices); }
        return resolveLook(p, a);
      }
    }
  } catch { /* fall back to the guide */ }
  return resolveLook(p, guideAnswer(p, said, history, short));
}
