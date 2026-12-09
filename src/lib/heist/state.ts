// Holiday Heist (Build Queue 897): the quest engine. Pure functions only (no React, no store), so the tests can play
// every path. A student's progress is one HeistProgress object; every change returns a new copy.
// The auto-check (plan: "The auto-check function") is applyEvent(): dashboard events tick off the open tasks.
import {
  CASES, CASE_TOYS, CHESTS, COUNTRIES, DAILIES, ERRANDS, LETTER_DAYS, PUZZLES, QUEST_COUNTRIES, QUEST_LAST_DAY, QUEST_START,
  STICKERS, STOPS, TOY_ORDER, WEEKS, DEFAULT_END, dailyFor, placeOf,
} from './data';
import { unscrambleLetter } from './hash';
import type {
  Choice, ContinentId, Errand, HeistConfig, HeistEvent, HeistProgress, HiddenId, ItemId, Line, StopId, Task, TaskState, ToyId,
} from './types';

export const CHRISTMAS = '2026-12-25';

// ---------------------------------------------------------------- dates (local days, like todayISO)
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return dayOf(d); };
export const weekOf = (iso: string) => WEEKS.find((w) => iso >= w.from && iso <= w.to)?.id ?? (iso < QUEST_START ? 'w1' : 'w4');

// ---------------------------------------------------------------- defaults
export function newProgress(): HeistProgress {
  return {
    v: 1, stop: 'np', route: ['np'], tasks: {}, heard: {}, items: [], newItems: [], hints: 3, freeHints: 0, passes: 0, freezes: 0,
    bork: 0, brain: 0, solved: {}, wrong: {}, hintsSeen: {}, dailies: {}, frozen: [], spinsUsed: 0, chests: [], toys: [], stickers: [],
    errands: {}, gym: { right: 0, paid: 0, found: [], stickers: [] }, postcards: [], caseEnds: [], openings: [], hiddenFound: [], wyg: [],
    bought: [], hintsUsed: 0,
  };
}
export function normalize(raw: unknown): HeistProgress {
  const base = newProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<HeistProgress>;
  return { ...base, ...r, gym: { ...base.gym, ...(r.gym ?? {}) } };
}
export function defaultConfig(): HeistConfig {
  return { students: [], endsAt: DEFAULT_END, tasks: {}, errands: {}, reward: '' };
}
export function normalizeConfig(raw: unknown): HeistConfig {
  const base = defaultConfig();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<HeistConfig>;
  return { ...base, ...r, tasks: { ...(r.tasks ?? {}) }, errands: { ...(r.errands ?? {}) }, students: Array.isArray(r.students) ? r.students : [] };
}
const clone = (p: HeistProgress): HeistProgress => JSON.parse(JSON.stringify(p)) as HeistProgress;

// ---------------------------------------------------------------- quest window
export const questEnd = (cfg: HeistConfig) => new Date(cfg.endsAt || DEFAULT_END);
// The quest is on for everyone by default (her rule, 2026-12-09: the widget "needs to be automatically added"). The
// teacher can pause it (launched: false) or pick only some students; an empty student list means everyone.
export const isLive = (cfg: HeistConfig) => cfg.launched !== false;
export const playsFor = (cfg: HeistConfig, sid: string) => cfg.students.length === 0 || cfg.students.includes(sid);
export const isClosed = (cfg: HeistConfig, now = new Date()) => isLive(cfg) && now >= questEnd(cfg);
export const isOpen = (cfg: HeistConfig, now = new Date()) => isLive(cfg) && now < questEnd(cfg);
export const isPlayer = (cfg: HeistConfig, sid: string | null | undefined) => !!sid && isLive(cfg) && playsFor(cfg, sid);
export const launchDay = (cfg: HeistConfig) => (cfg.launchedAt ? cfg.launchedAt.slice(0, 10) : QUEST_START);
// The calendar always starts on Dec 8: days before Launch are catch-up days.
export const streakStart = (cfg: HeistConfig) => (launchDay(cfg) > QUEST_START ? launchDay(cfg) : QUEST_START);

// ---------------------------------------------------------------- tasks
export const ALL_TASKS: Record<string, { task: Task; stop: StopId }> = Object.fromEntries(
  Object.values(STOPS).flatMap((s) => s.tasks.map((t) => [t.id, { task: t, stop: s.id }])),
);
export const isDone = (p: HeistProgress, id: string) => !!p.tasks[id]?.done;
export const taskReady = (p: HeistProgress, t: Task) => (t.needs ?? []).every((n) => isDone(p, n));
export const gateDone = (p: HeistProgress, stop: StopId = p.stop) => STOPS[stop].tasks.filter((t) => !t.optional).every((t) => isDone(p, t.id));
export const targetOf = (t: Task, cfg: HeistConfig) => {
  const o = cfg.tasks[t.id] ?? {};
  if (t.kind === 'time') return (o.minutes ?? t.minutes ?? 10) * 60;
  if (t.kind === 'questions' || t.kind === 'game') return Math.max(1, o.count ?? t.count ?? 1);
  return 1;
};
export const appOf = (t: Task, cfg: HeistConfig) => cfg.tasks[t.id]?.app ?? t.app ?? '';
export const labelOf = (t: Task, cfg: HeistConfig) => cfg.tasks[t.id]?.label || t.label;
// The task line, with the teacher's targets filled in.
export function detailOf(t: Task, cfg: HeistConfig, names: { game?: (g: string) => string; song?: (id: string) => string; video?: (id: string) => string; app?: (r: string) => string } = {}): string {
  const o = cfg.tasks[t.id] ?? {};
  switch (t.kind) {
    case 'questions': { const n = targetOf(t, cfg); return `Answer ${n} question${n === 1 ? '' : 's'} right${o.game ? ` in ${names.game?.(o.game) ?? o.game}` : ' in any game'}`; }
    case 'time': return `Play ${names.app?.(appOf(t, cfg)) ?? 'the app'} for ${targetOf(t, cfg) / 60} minutes`;
    case 'game': { const n = targetOf(t, cfg); return `Finish ${n === 1 ? 'a round' : `${n} rounds`} of ${o.game ? names.game?.(o.game) ?? o.game : 'any Arcade game'}`; }
    case 'song': return o.song ? `Find "${names.song?.(o.song) ?? 'the new song'}" in the Music app` : 'Open a song in the Music app';
    case 'video': return o.video ? `Watch "${names.video?.(o.video) ?? 'the video'}" in Cinema to the end` : 'Watch a video in Cinema to the end';
    default: return t.detail;
  }
}
export const isExternal = (t: Task) => ['questions', 'time', 'song', 'video', 'game', 'hidden', 'app', 'ecard'].includes(t.kind);
export function openTasks(p: HeistProgress): Task[] {
  if (!p.started || p.finished) return [];
  return STOPS[p.stop].tasks.filter((t) => !isDone(p, t.id) && taskReady(p, t));
}
// Is a hidden find on the dashboard wanted right now? (Hidden spots only show while their task is open.)
export const hiddenWanted = (p: HeistProgress, id: HiddenId) => openTasks(p).some((t) => t.kind === 'hidden' && t.hidden === id);

function addItem(p: HeistProgress, it: ItemId) {
  if (!p.items.includes(it)) { p.items.push(it); if (!p.newItems.includes(it)) p.newItems.push(it); }
}
export function addToy(p: HeistProgress, toy: ToyId) {
  if (p.toys.includes(toy)) return;
  p.toys.push(toy);
  if (TOY_ORDER.every((t) => p.toys.includes(t)) && !p.toyNote) { p.toyNote = true; addSticker(p, 'sleigh'); }
}
export function addSticker(p: HeistProgress, id: string) { if (!p.stickers.includes(id)) p.stickers.push(id); }
// The next sticker a student does not have yet (jackpots and Game Champ).
const nextSticker = (p: HeistProgress) => STICKERS.find((s) => !p.stickers.includes(s.id) && !['approved', 'sleigh', 'globetrotter'].includes(s.id))?.id;

function complete(p: HeistProgress, t: Task, now: string, by?: TaskState['by']) {
  const st = p.tasks[t.id] ?? {};
  if (st.done) return;
  p.tasks[t.id] = { ...st, done: now, ...(by ? { by } : {}) };
  for (const it of t.gives ?? []) addItem(p, it);
  if (t.kind === 'use' && t.use?.turnsInto) addItem(p, t.use.turnsInto);
  if (t.kind === 'hidden' && t.hidden && !p.hiddenFound.includes(t.hidden)) p.hiddenFound.push(t.hidden);
}
export function completeTask(p0: HeistProgress, id: string, now = new Date().toISOString(), by?: TaskState['by']): HeistProgress {
  const e = ALL_TASKS[id]; if (!e) return p0;
  const p = clone(p0); complete(p, e.task, now, by); return p;
}

// ---------------------------------------------------------------- talk, use and map tasks inside the quest
export const heardOf = (p: HeistProgress, taskId: string) => p.heard[taskId] ?? [];
export function hear(p0: HeistProgress, taskId: string, key: string, now = new Date().toISOString()): HeistProgress {
  const p = clone(p0);
  const h = new Set(p.heard[taskId] ?? []); h.add(key); p.heard[taskId] = [...h];
  const t = ALL_TASKS[taskId]?.task;
  if (t?.kind === 'talk' && t.talk) {
    const keys = t.talk.questions.map((q, i) => (q.key ? String(i) : '')).filter(Boolean);
    const need = keys.length ? keys : t.talk.questions.map((_, i) => String(i));
    if (need.every((k) => h.has(k)) && (!t.talk.needs || h.has('__item'))) complete(p, t, now);
  }
  if (t?.kind === 'map' && t.map && t.map.targets.every((k) => h.has(k))) complete(p, t, now);
  return p;
}
export const shownItem = (p: HeistProgress, taskId: string) => heardOf(p, taskId).includes('__item');

// ---------------------------------------------------------------- puzzles and hints
export function solvePuzzle(p0: HeistProgress, pid: string, now = new Date().toISOString(), by?: TaskState['by']): HeistProgress {
  const p = clone(p0);
  if (!p.solved[pid]) p.solved[pid] = now;
  const t = STOPS[p.stop].tasks.find((x) => x.puzzle === pid);
  if (t) complete(p, t, now, by);
  return p;
}
export function wrongTry(p0: HeistProgress, pid: string): HeistProgress { const p = clone(p0); p.wrong[pid] = (p.wrong[pid] ?? 0) + 1; return p; }
// Each puzzle has 3 hints. Seeing the next one costs a hint token (or uses a bonus clue). Seen hints stay free.
export function takeHint(p0: HeistProgress, pid: string): { p: HeistProgress; ok: boolean; free: boolean } {
  const seen = p0.hintsSeen[pid] ?? 0;
  if (seen >= 3) return { p: p0, ok: false, free: true };
  const p = clone(p0);
  let free = false;
  if (p.freeHints > 0) { p.freeHints -= 1; free = true; } else if (p.hints > 0) p.hints -= 1; else return { p: p0, ok: false, free: false };
  p.hintsSeen[pid] = seen + 1; p.hintsUsed += 1;
  return { p, ok: true, free };
}
// A Puzzle Pass skips one puzzle, never an assignment, the Master Password or the final guess.
export const passAllowed = (pid: string) => !!PUZZLES[pid] && !['master', 'guess'].includes(PUZZLES[pid].type) && !PUZZLES[pid].needsItem;
export function usePass(p0: HeistProgress, pid: string, now = new Date().toISOString()): HeistProgress {
  if (p0.passes <= 0 || !passAllowed(pid)) return p0;
  const p = solvePuzzle(p0, pid, now, 'pass'); p.passes -= 1; return p;
}

// ---------------------------------------------------------------- choices and flights
// A stop already visited is not offered again (after the kangaroo detour flies back to India, Australia is gone from the
// list). A detour is offered until its toy is found, so it can never loop. If that would leave nothing, everything shows.
export const choicesOf = (p: HeistProgress) => {
  const open = STOPS[p.stop].choices.filter((c) => !c.secret || p.hiddenFound.includes(c.secret));
  const fresh = open.filter((c) => (c.detour ? !p.toys.includes(c.detour) : !p.route.includes(c.to)));
  return fresh.length ? fresh : open;
};
export function choose(p0: HeistProgress, c: Choice): HeistProgress {
  const p = clone(p0);
  p.pending = { to: c.to, choice: c.id };
  if (c.points === 'bork') p.bork += 1; else p.brain += 1;
  return p;
}
export const continentOfStop = (s: StopId): ContinentId => COUNTRIES[placeOf(s)]?.continent ?? 'na';
export const continentsVisited = (p: HeistProgress) => [...new Set(p.route.map(continentOfStop))];

// Land at the picked stop. Returns the story to play: a case ending, the next case's opening, then the stop.
export function land(p0: HeistProgress, now = new Date().toISOString()): { p: HeistProgress; story: Line[]; endedCases: number[] } {
  if (!p0.pending) return { p: p0, story: [], endedCases: [] };
  const p = clone(p0);
  const from = p.stop, to = p.pending!.to;
  const choice = STOPS[from].choices.find((c) => c.id === p.pending!.choice);
  p.pending = undefined;
  p.stop = to; p.route.push(to);
  const code = placeOf(to);
  if (to !== 'stable' && COUNTRIES[code] && !p.postcards.includes(code)) p.postcards.push(code);
  if (continentsVisited(p).length > 1) addItem(p, 'mappiece');
  if (choice?.detour) addToy(p, choice.detour);
  for (const t of STOPS[to].tasks) if (!p.tasks[t.id]?.opened) p.tasks[t.id] = { ...(p.tasks[t.id] ?? {}), opened: now };
  const story: Line[] = [];
  const endedCases: number[] = [];
  const a = STOPS[from].caseNo, b = STOPS[to].caseNo;
  for (let c = a; c < b; c++) {
    if (p.caseEnds.includes(c)) continue;
    p.caseEnds.push(c); endedCases.push(c);
    addToy(p, CASE_TOYS[c]);
    story.push(...(CASES[c - 1].ending ?? []));
  }
  if (b > a && !p.openings.includes(b)) { p.openings.push(b); story.push(...(CASES[b - 1].opening ?? [])); }
  story.push(...STOPS[to].intro);
  return { p, story, endedCases };
}
export function begin(p0: HeistProgress, now = new Date().toISOString()): HeistProgress {
  if (p0.started) return p0;
  const p = clone(p0);
  p.started = now; p.postcards = p.postcards.includes('np') ? p.postcards : [...p.postcards, 'np'];
  for (const t of STOPS.np.tasks) p.tasks[t.id] = { ...(p.tasks[t.id] ?? {}), opened: now };
  return p;
}

// ---------------------------------------------------------------- the finale
export function makeGuess(p0: HeistProgress, who: string, now = new Date().toISOString()): HeistProgress {
  const p = solvePuzzle(p0, 'st-guess', now); p.guess = who as HeistProgress['guess']; return p;
}
export function finish(p0: HeistProgress, now = new Date().toISOString()): HeistProgress {
  if (p0.finished) return p0;
  const p = clone(p0);
  p.finished = now;
  for (const c of [6, 7]) if (!p.caseEnds.includes(c)) { p.caseEnds.push(c); addToy(p, CASE_TOYS[c]); }
  addItem(p, 'boots'); addItem(p, 'hoofboots');
  return p;
}
export const titleOf = (p: HeistProgress) => (p.guess === 'rudolph' ? 'Master Detective' : 'Super Sleuth');
export const teamOf = (p: HeistProgress) => (p.bork > p.brain ? 'Team Yoga' : p.brain > p.bork ? 'Team Azalea' : 'Perfect Partners');

// ---------------------------------------------------------------- dailies, letters, streak
export const letterOf = (date: string) => { const d = dailyFor(date); return d?.letter === undefined ? '' : unscrambleLetter(`d${date}`, d.letter); };
export const dailiesDone = (p: HeistProgress) => Object.keys(p.dailies).filter((d) => d !== CHRISTMAS).length;
export const hasLetter = (p: HeistProgress, date: string) => !!p.dailies[date] || p.bought.includes(date);
export const lettersEarned = (p: HeistProgress) => LETTER_DAYS.filter((d) => hasLetter(p, d)).length;
export type DayState = 'locked' | 'done' | 'free' | 'today' | 'missed';
export function dayState(p: HeistProgress, date: string, today: string): DayState {
  const d = dailyFor(date);
  if (d?.free) return date <= today ? 'free' : 'locked';
  if (p.dailies[date]) return 'done';
  if (date > today) return 'locked';
  return date === today ? 'today' : 'missed';
}
export const missedDays = (p: HeistProgress, today: string) => DAILIES.filter((d) => dayState(p, d.date, today) === 'missed').map((d) => d.date);
export const canPlayDaily = (p: HeistProgress, date: string, today: string) => ['today', 'missed'].includes(dayState(p, date, today));

export function solveDaily(p0: HeistProgress, date: string, now = new Date()): HeistProgress {
  const d = dailyFor(date);
  if (!d || d.free || p0.dailies[date]) return p0;
  const p = clone(p0);
  p.dailies[date] = dayOf(now);
  if (d.puzzle && !p.solved[d.puzzle]) p.solved[d.puzzle] = now.toISOString();
  if (d.letter !== undefined) addItem(p, 'scroll');
  if (d.helper === 'hints2') p.hints += 2;
  if (d.helper === 'clue') p.freeHints += 1;
  if (d.helper === 'pass') p.passes += 1;
  if (d.helper === 'freeze') p.freezes += 1;
  if (d.bonus === 'badge') addSticker(p, 'wreath');
  return p;
}
// Buy a missing Master Password letter for 2 hint tokens (plan: "A missing letter costs 2 hint tokens").
export function buyLetter(p0: HeistProgress, date: string): HeistProgress {
  if (hasLetter(p0, date) || p0.hints < 2 || !LETTER_DAYS.includes(date)) return p0;
  const p = clone(p0); p.hints -= 2; p.bought.push(date); addItem(p, 'scroll'); return p;
}

// A streak day is a daily solved on its own day. Dec 25 is always safe. A missed day uses a streak freeze by itself
// (up to 2 days in a row); a missed day played later still gives everything except the streak.
const doneOnDay = (p: HeistProgress, d: string) => p.dailies[d] === d || d === CHRISTMAS || p.frozen.includes(d);
export function streakOf(p: HeistProgress, cfg: HeistConfig, today: string): number {
  const start = streakStart(cfg);
  let d = doneOnDay(p, today) ? today : addDays(today, -1), n = 0;
  const last = today > QUEST_LAST_DAY ? QUEST_LAST_DAY : null;
  if (last) d = last;
  while (d >= start && doneOnDay(p, d)) { n += 1; d = addDays(d, -1); }
  return n;
}
export function settle(p0: HeistProgress, cfg: HeistConfig, today: string): HeistProgress {
  const start = streakStart(cfg);
  const until = addDays(today > QUEST_LAST_DAY ? addDays(QUEST_LAST_DAY, 1) : today, -1);
  let d = p0.settled ? addDays(p0.settled, 1) : start;
  if (d > until) return p0;
  const p = clone(p0);
  let run = 0;
  for (; d <= until; d = addDays(d, 1)) {
    if (doneOnDay(p, d)) { run = 0; continue; }
    run += 1;
    if (p.freezes > 0 && run <= 2) { p.freezes -= 1; p.frozen.push(d); }
  }
  p.settled = until;
  return p;
}
// Teacher override: restore a broken streak by covering every missed day back to the last streak day.
export function restoreStreak(p0: HeistProgress, cfg: HeistConfig, today: string): HeistProgress {
  const p = clone(p0);
  for (let d = addDays(today, -1); d >= streakStart(cfg); d = addDays(d, -1)) {
    if (p.dailies[d] === d || d === CHRISTMAS) { if (p.dailies[d] === d) break; continue; }
    if (!p.frozen.includes(d)) p.frozen.push(d);
  }
  return p;
}

// ---------------------------------------------------------------- milestone chests and Snack Slots
export const chestReady = (p: HeistProgress, at: number) => dailiesDone(p) >= at && !p.chests.includes(at);
export function openChest(p0: HeistProgress, at: number): HeistProgress {
  const c = CHESTS.find((x) => x.at === at);
  if (!c || !chestReady(p0, at)) return p0;
  const p = clone(p0);
  p.chests.push(at);
  if (c.toy) addToy(p, c.toy);
  if (c.hints) p.hints += c.hints;
  if (c.sticker) addSticker(p, c.sticker);
  return p;
}
export const SLOT_SYMBOLS = ['cane', 'holly', 'bell', 'cookie', 'gift'] as const;
export type SlotSymbol = (typeof SLOT_SYMBOLS)[number];
export function spinsLeft(p: HeistProgress, cfg: HeistConfig, now = new Date()): number {
  if (!isOpen(cfg, now) && isLive(cfg)) return 0;
  const gift = dayOf(now) >= CHRISTMAS ? 1 : 0;
  return Math.max(0, dailiesDone(p) + gift - p.spinsUsed);
}
export type SlotPrize = 'hint' | 'clue' | 'freeze' | 'jackpot';
// Every spin wins: no match is 1 hint token, two of a kind a bonus clue or a streak freeze, three of a kind the jackpot.
export function spin(p0: HeistProgress, cfg: HeistConfig, rand: () => number = Math.random, now = new Date()): { p: HeistProgress; reels: SlotSymbol[]; prize: SlotPrize; sticker?: string } | null {
  if (spinsLeft(p0, cfg, now) <= 0) return null;
  const pick = () => SLOT_SYMBOLS[Math.floor(rand() * SLOT_SYMBOLS.length) % SLOT_SYMBOLS.length];
  const reels = [pick(), pick(), pick()];
  const p = clone(p0);
  p.spinsUsed += 1;
  const kinds = new Set(reels).size;
  let prize: SlotPrize = 'hint', sticker: string | undefined;
  if (kinds === 1) { prize = 'jackpot'; p.hints += 3; sticker = nextSticker(p); if (sticker) addSticker(p, sticker); }
  else if (kinds === 2) { prize = rand() < 0.5 ? 'clue' : 'freeze'; if (prize === 'clue') p.freeHints += 1; else p.freezes += 1; }
  else p.hints += 1;
  return { p, reels, prize, sticker };
}

// ---------------------------------------------------------------- Geography Gym
export const GYM_PLACES = [...QUEST_COUNTRIES, 'aq'];
export const placesIn = (c: ContinentId) => GYM_PLACES.filter((code) => COUNTRIES[code].continent === c);
export function gymRight(p0: HeistProgress): HeistProgress {
  const p = clone(p0);
  p.gym.right += 1;
  const owed = Math.floor(p.gym.right / 10);
  if (owed > p.gym.paid) { p.hints += owed - p.gym.paid; p.gym.paid = owed; }
  return p;
}
export function gymFound(p0: HeistProgress, code: string): HeistProgress {
  const p = clone(p0);
  if (!p.gym.found.includes(code)) p.gym.found.push(code);
  const c = COUNTRIES[code]?.continent;
  if (c && !p.gym.stickers.includes(c) && placesIn(c).every((x) => p.gym.found.includes(x))) {
    p.gym.stickers.push(c);
    if (p.gym.stickers.length >= 7) { addToy(p, 'cube'); addSticker(p, 'globetrotter'); }
  }
  return p;
}

// ---------------------------------------------------------------- errands (reset every week)
export const errandState = (p: HeistProgress, week: string, id: string): TaskState => p.errands[week]?.[id] ?? {};
const ERRAND_PRIZE: Record<string, (p: HeistProgress) => void> = {
  brain: (p) => { p.hints += 2; },
  lab: (p) => { p.hints += 1; p.freeHints += 1; },
  tunes: (p) => { p.hints += 1; },
  movie: (p) => { p.hints += 1; },
  champ: (p) => { const s = nextSticker(p); if (s) addSticker(p, s); else p.hints += 1; },
  upgrade: (p) => { p.hints += 1; },
};
function finishErrand(p: HeistProgress, week: string, e: Errand, now: string) {
  const w = (p.errands[week] = p.errands[week] ?? {});
  if (w[e.id]?.done) return;
  w[e.id] = { ...(w[e.id] ?? {}), done: now, prog: e.target };
  ERRAND_PRIZE[e.id]?.(p);
  if (ERRANDS.every((x) => w[x.id]?.done) && !w.__bonus?.done) { w.__bonus = { done: now }; addSticker(p, 'approved'); }
}
export function completeErrand(p0: HeistProgress, week: string, id: string, now = new Date().toISOString()): HeistProgress {
  const e = ERRANDS.find((x) => x.id === id); if (!e) return p0;
  const p = clone(p0); finishErrand(p, week, e, now); return p;
}

// ---------------------------------------------------------------- the auto-check
const gameOk = (want: string | undefined, got: string) => !want || got.toLowerCase().includes(want.toLowerCase());
const routeOk = (want: string, got: string) => !!want && (got === want || got.startsWith(`${want}/`) || got.startsWith(`${want}?`));

export interface Applied { p: HeistProgress; ticked: string[] }
export function applyEvent(p0: HeistProgress, cfg: HeistConfig, ev: HeistEvent, now = new Date()): Applied {
  if (!p0.started || p0.finished || !isOpen(cfg, now)) return { p: p0, ticked: [] };
  const p = clone(p0);
  const at = now.toISOString(), today = dayOf(now);
  const ticked: string[] = [];
  let changed = false;
  for (const t of openTasks(p0)) {
    if (!isExternal(t)) continue;
    const o = cfg.tasks[t.id] ?? {};
    let add = 0;
    if (t.kind === 'questions' && ev.type === 'question' && ev.right && gameOk(o.game, ev.game)) add = 1;
    else if (t.kind === 'game' && ev.type === 'game' && gameOk(o.game, ev.game)) add = 1;
    else if (t.kind === 'time' && ev.type === 'time' && routeOk(appOf(t, cfg), ev.app)) add = ev.seconds;
    else if (t.kind === 'song' && ev.type === 'song' && (!o.song || o.song === ev.id)) add = 1;
    else if (t.kind === 'video' && ev.type === 'video' && (!o.video || o.video === ev.id)) add = 1;
    else if (t.kind === 'hidden' && ev.type === 'hidden' && ev.id === t.hidden) add = 1;
    else if (t.kind === 'app' && ev.type === 'app' && ev.app === appOf(t, cfg)) add = 1;
    else if (t.kind === 'ecard' && ev.type === 'ecard') add = 1;
    if (!add) continue;
    changed = true;
    const st = p.tasks[t.id] ?? {};
    const prog = (st.prog ?? 0) + add;
    p.tasks[t.id] = { ...st, prog };
    if (prog >= targetOf(t, cfg)) { complete(p, t, at); ticked.push(labelOf(t, cfg)); }
  }
  if (ev.type === 'hidden' && !p.hiddenFound.includes(ev.id)) {
    // the croissant is an optional find: tapping it anywhere it shows counts
    p.hiddenFound.push(ev.id); changed = true;
    const t = STOPS[p.stop].tasks.find((x) => x.kind === 'hidden' && x.hidden === ev.id);
    if (t && !isDone(p, t.id)) { complete(p, t, at); ticked.push(t.label); }
  }
  // errands for this week
  const week = weekOf(today);
  const we = cfg.errands[week] ?? {};
  for (const e of ERRANDS) {
    const st = errandState(p, week, e.id);
    if (st.done) continue;
    let next: TaskState | null = null;
    if (e.kind === 'questions' && ev.type === 'question' && ev.right) next = { ...st, prog: (st.prog ?? 0) + 1 };
    else if (e.kind === 'labdays' && ev.type === 'time' && routeOk('/student/alchemy', ev.app)) {
      const secs = (st.day === today ? st.secs ?? 0 : 0) + ev.seconds;
      const days = new Set(st.days ?? []); if (secs >= 600) days.add(today);
      next = { ...st, day: today, secs, days: [...days], prog: days.size };
    } else if (e.kind === 'song' && ev.type === 'song' && (!we.song || we.song === ev.id)) next = { ...st, prog: 1 };
    else if (e.kind === 'video' && ev.type === 'video' && (!we.video || we.video === ev.id)) next = { ...st, prog: 1 };
    else if (e.kind === 'game' && ev.type === 'game' && gameOk(we.game, ev.game)) next = { ...st, prog: 1 };
    else if (e.kind === 'app' && ev.type === 'app' && (!we.app || we.app === ev.app)) next = { ...st, prog: 1 };
    if (!next) continue;
    changed = true;
    p.errands[week] = { ...(p.errands[week] ?? {}), [e.id]: next };
    if ((next.prog ?? 0) >= e.target) { finishErrand(p, week, e, at); ticked.push(`Errand: ${e.title}`); }
  }
  if (!changed) return { p: p0, ticked: [] };
  if (ticked.length) p.wyg = [...p.wyg, ...ticked].slice(-12);
  p.lastActive = at;
  return { p, ticked };
}
// The Assessments badge task checks the dashboard itself (plan: "app_added checks the dashboard itself").
export function syncDashboard(p0: HeistProgress, cfg: HeistConfig, widgetKeys: string[], now = new Date()): HeistProgress {
  if (!p0.started || !isOpen(cfg, now)) return p0;
  const due = openTasks(p0).filter((t) => t.kind === 'app' && widgetKeys.includes(appOf(t, cfg)));
  if (!due.length) return p0;
  const p = clone(p0);
  for (const t of due) complete(p, t, now.toISOString());
  return p;
}

// ---------------------------------------------------------------- what the widget and the Case tab say
export function statusLine(p: HeistProgress, cfg: HeistConfig, now = new Date()): string {
  if (isClosed(cfg, now)) return p.finished ? 'Case closed! You cleared Yoga\'s name.' : 'Case closed!';
  const today = dayOf(now);
  if (!p.started) return 'New case! Tap to start.';
  if (canPlayDaily(p, today, today)) return "Today's challenge is ready";
  const missed = missedDays(p, today).length;
  if (missed) return `${missed} missed day${missed === 1 ? '' : 's'} waiting`;
  if (p.finished) return 'Case solved! Keep finding toys.';
  return `Case ${STOPS[p.stop].caseNo > 6 ? 6 : STOPS[p.stop].caseNo}: keep going!`;
}
export const caseNoOf = (p: HeistProgress) => STOPS[p.stop].caseNo;
export const suspectsCleared = (p: HeistProgress) => CASES.filter((c) => p.caseEnds.includes(c.no)).flatMap((c) => c.clears);
