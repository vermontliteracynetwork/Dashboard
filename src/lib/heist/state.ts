// Holiday Heist, version 2 (Build Queue 909): the quest engine. Pure functions only (no React, no store), so the tests
// can play every path. A student's progress is one HeistProgress object; every change returns a new copy.
// One mystery in chapters. Each chapter opens on its own day (her rule: clues "sprinkled in throughout the whole quest
// over multiple days so nothing is all given at once"), and each daily challenge gives one clue.
import {
  CHESTS, CLUES, COUNTRIES, DAILIES, DEFAULT_END, PHONE, PUZZLES, QUEST_COUNTRIES, QUEST_LAST_DAY, QUEST_START, STICKERS, STOPS,
  STOP_ORDER, TOY_ORDER, dailyFor,
} from './data';
import type {
  Ask, ClueId, HeistConfig, HeistEvent, HeistProgress, HiddenId, ItemId, StopId, SuspectId, Task, TaskState, ToyId,
} from './types';

export const CHRISTMAS = '2026-12-25';
export const ACCUSE_DAY = '2027-01-04';

// ---------------------------------------------------------------- dates (local days, like todayISO)
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return dayOf(d); };
export const niceDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

// ---------------------------------------------------------------- defaults
export function newProgress(): HeistProgress {
  return {
    v: 2, stop: 'np', route: ['np'], tasks: {}, heard: {}, items: [], newItems: [], clues: [], newClues: [], pins: {}, crossed: [],
    hints: 3, fog: 0, freezes: 0, solved: {}, wrong: {}, hintsSeen: {}, nextWrong: {}, dailies: {}, frozen: [], spinsUsed: 0, chests: [],
    toys: [], stickers: [], gym: { right: 0, paid: 0, found: [], stickers: [] }, postcards: ['np'], openings: [], hintsUsed: 0,
  };
}
// Version 1 progress (the old 6-case quest) can't be carried over: it starts fresh.
export function normalize(raw: unknown): HeistProgress {
  const base = newProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<HeistProgress>;
  if (r.v !== 2) return base;
  return { ...base, ...r, gym: { ...base.gym, ...(r.gym ?? {}) }, pins: { ...(r.pins ?? {}) }, notes: { ...(r.notes ?? {}) } };
}
export function defaultConfig(): HeistConfig {
  return { students: [], endsAt: DEFAULT_END, reward: '' };
}
export function normalizeConfig(raw: unknown): HeistConfig {
  const base = defaultConfig();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<HeistConfig> & Record<string, unknown>;
  const { tasks: _t, errands: _e, ...rest } = r; // version 1 settings are dropped
  return { ...base, ...rest, students: Array.isArray(r.students) ? r.students : [] } as HeistConfig;
}
const clone = (p: HeistProgress): HeistProgress => JSON.parse(JSON.stringify(p)) as HeistProgress;

// ---------------------------------------------------------------- quest window
export const questEnd = (cfg: HeistConfig) => new Date(cfg.endsAt || DEFAULT_END);
// Nothing shows to any student until she presses Initiate Quest at the end of her launch slide show (Build Queue 910:
// "until i press "Initiate Quest" ... it should launch on their dashboards"). Then the widget is added automatically
// for everyone (her rule 2026-12-09). She can still pause it (launched: false) or pick only some students; an empty
// student list means everyone.
export const isInitiated = (cfg: HeistConfig) => !!cfg.initiatedAt;
export const isLive = (cfg: HeistConfig) => isInitiated(cfg) && cfg.launched !== false;
export const playsFor = (cfg: HeistConfig, sid: string) => cfg.students.length === 0 || cfg.students.includes(sid);
export const isClosed = (cfg: HeistConfig, now = new Date()) => isLive(cfg) && now >= questEnd(cfg);
export const isOpen = (cfg: HeistConfig, now = new Date()) => isLive(cfg) && now < questEnd(cfg);
export const isPlayer = (cfg: HeistConfig, sid: string | null | undefined) => !!sid && isLive(cfg) && playsFor(cfg, sid);
export const launchDay = (cfg: HeistConfig) => (cfg.launchedAt ? cfg.launchedAt.slice(0, 10) : QUEST_START);
// The calendar always starts on Dec 8: days before Launch are catch-up days.
export const streakStart = (cfg: HeistConfig) => (launchDay(cfg) > QUEST_START ? launchDay(cfg) : QUEST_START);

// ---------------------------------------------------------------- items, clues, toys, stickers
function addItem(p: HeistProgress, it: ItemId) {
  if (!p.items.includes(it)) { p.items.push(it); if (!p.newItems.includes(it)) p.newItems.push(it); }
}
export function addClue(p: HeistProgress, id: ClueId) {
  if (!CLUES[id] || p.clues.includes(id)) return;
  p.clues.push(id);
  if (!p.newClues.includes(id)) p.newClues.push(id);
}
export function addToy(p: HeistProgress, toy: ToyId) {
  if (p.toys.includes(toy)) return;
  p.toys.push(toy);
  if (TOY_ORDER.every((t) => p.toys.includes(t)) && !p.toyNote) { p.toyNote = true; addSticker(p, 'sleigh'); }
}
export function addSticker(p: HeistProgress, id: string) { if (!p.stickers.includes(id)) p.stickers.push(id); }
const nextSticker = (p: HeistProgress) => STICKERS.find((s) => !p.stickers.includes(s.id) && !['sleigh', 'globetrotter'].includes(s.id))?.id;
export function findToy(p0: HeistProgress, toy: ToyId): HeistProgress {
  if (p0.toys.includes(toy)) return p0;
  const p = clone(p0); addToy(p, toy); return p;
}
export const seeNew = (p0: HeistProgress, what: 'clues' | 'items'): HeistProgress => {
  const key = what === 'clues' ? 'newClues' : 'newItems';
  if (!p0[key].length) return p0;
  const p = clone(p0); p[key] = []; return p;
};

// ---------------------------------------------------------------- chapters and tasks
export const ALL_TASKS: Record<string, { task: Task; stop: StopId }> = Object.fromEntries(
  Object.values(STOPS).flatMap((s) => s.tasks.map((t) => [t.id, { task: t, stop: s.id }])),
);
export const isDone = (p: HeistProgress, id: string) => !!p.tasks[id]?.done;
export const taskReady = (p: HeistProgress, t: Task) => (t.needs ?? []).every((n) => isDone(p, n));
export const stopDone = (p: HeistProgress, stop: StopId = p.stop) => STOPS[stop].tasks.every((t) => isDone(p, t.id));
export function openTasks(p: HeistProgress): Task[] {
  if (!p.started) return [];
  return STOPS[p.stop].tasks.filter((t) => !isDone(p, t.id) && taskReady(p, t));
}
// Is a hidden find on the dashboard wanted? Version 2 has none (the toys hide in the story scenes instead).
export const hiddenWanted = (_p: HeistProgress, _id: HiddenId) => false;

function complete(p: HeistProgress, t: Task, now: string, by?: TaskState['by']) {
  const st = p.tasks[t.id] ?? {};
  if (st.done) return;
  p.tasks[t.id] = { ...st, done: now, ...(by ? { by } : {}) };
  for (const it of t.gives ?? []) addItem(p, it);
  for (const c of t.clues ?? []) addClue(p, c);
  if (t.kind === 'ecard' && !p.ecard) p.ecard = now;
}
export function completeTask(p0: HeistProgress, id: string, now = new Date().toISOString(), by?: TaskState['by']): HeistProgress {
  const e = ALL_TASKS[id]; if (!e) return p0;
  const p = clone(p0);
  complete(p, e.task, now, by);
  if (e.task.puzzle && !p.solved[e.task.puzzle]) p.solved[e.task.puzzle] = now;
  return p;
}
// The "Meet the Suspect Board" step finishes when the Board tab is opened.
export function openedBoard(p0: HeistProgress, now = new Date().toISOString()): HeistProgress {
  const t = openTasks(p0).find((x) => x.kind === 'board');
  if (!t) return p0;
  const p = clone(p0); complete(p, t, now); return p;
}

// ---------------------------------------------------------------- talking: story interviews and the Snow Globe Phone
export const heardOf = (p: HeistProgress, key: string) => p.heard[key] ?? [];
// A talk task is done when every question has been heard.
export function hear(p0: HeistProgress, taskId: string, key: string, now = new Date().toISOString()): HeistProgress {
  const p = clone(p0);
  const h = new Set(p.heard[taskId] ?? []); h.add(key); p.heard[taskId] = [...h];
  const t = ALL_TASKS[taskId]?.task;
  if (t?.kind === 'talk' && t.talk && taskReady(p, t) && t.talk.questions.every((_, i) => h.has(String(i)))) complete(p, t, now);
  return p;
}
export const phoneKey = (sid: SuspectId) => `phone:${sid}`;
// Questions open up as clues are found, after the Grinch's e-card, or once a chapter is reached.
export function phoneAsks(p: HeistProgress, sid: SuspectId): { ask: Ask; i: number }[] {
  return PHONE[sid].map((ask, i) => ({ ask, i })).filter(({ ask }) =>
    (!ask.needsClue || p.clues.includes(ask.needsClue)) && (!ask.needsEcard || !!p.ecard) && (!ask.from || p.route.includes(ask.from)));
}
// Once the trail reaches Germany, the Grinch won't pick up until he gets a card.
export const grinchGated = (p: HeistProgress, sid: SuspectId) => sid === 'grinch' && p.route.includes('de') && !p.ecard;
export const phoneNew = (p: HeistProgress, sid: SuspectId) => !grinchGated(p, sid) && phoneAsks(p, sid).some(({ i }) => !heardOf(p, phoneKey(sid)).includes(String(i)));
export function hearPhone(p0: HeistProgress, sid: SuspectId, i: number, now = new Date().toISOString()): HeistProgress {
  const p = clone(p0);
  const k = phoneKey(sid);
  const h = new Set(p.heard[k] ?? []); h.add(String(i)); p.heard[k] = [...h];
  for (const t of openTasks(p)) {
    if (t.kind === 'calls' && (t.calls ?? []).every((s) => (p.heard[phoneKey(s)] ?? []).length > 0)) complete(p, t, now);
  }
  return p;
}

// ---------------------------------------------------------------- puzzles and hints
export function solvePuzzle(p0: HeistProgress, pid: string, now = new Date().toISOString(), by?: TaskState['by']): HeistProgress {
  const p = clone(p0);
  if (!p.solved[pid]) p.solved[pid] = now;
  const t = STOPS[p.stop].tasks.find((x) => x.puzzle === pid);
  if (t && taskReady(p, t)) complete(p, t, now, by);
  return p;
}
export function wrongTry(p0: HeistProgress, pid: string): HeistProgress { const p = clone(p0); p.wrong[pid] = (p.wrong[pid] ?? 0) + 1; return p; }
// Each puzzle has 3 riddle hints. The next one costs a hint token, or a Fog Clearer makes it free. Seen hints stay free.
export function takeHint(p0: HeistProgress, pid: string): { p: HeistProgress; ok: boolean; free: boolean } {
  const seen = p0.hintsSeen[pid] ?? 0;
  if (seen >= 3) return { p: p0, ok: false, free: true };
  const p = clone(p0);
  let free = false;
  if (p.fog > 0) { p.fog -= 1; free = true; } else if (p.hints > 0) p.hints -= 1; else return { p: p0, ok: false, free: false };
  p.hintsSeen[pid] = seen + 1; p.hintsUsed += 1;
  return { p, ok: true, free };
}

// ---------------------------------------------------------------- "Where next?" and flights
// A chapter is open on its own day, or now if the teacher opened every chapter (and always in her preview).
export const chapterOpen = (cfg: HeistConfig, stop: StopId, today: string) => !!cfg.openAll || today >= STOPS[stop].opens;
export const nextKey = (stop: StopId) => `next-${stop}`;
export const nextSolved = (p: HeistProgress, stop: StopId = p.stop) => !!p.solved[nextKey(stop)];
export function solveNext(p0: HeistProgress, now = new Date().toISOString()): HeistProgress {
  const p = clone(p0); if (!p.solved[nextKey(p.stop)]) p.solved[nextKey(p.stop)] = now; return p;
}
export function wrongNext(p0: HeistProgress, picked: string): HeistProgress {
  const p = clone(p0); const k = nextKey(p.stop); p.nextWrong[k] = (p.nextWrong[k] ?? 0) + 1;
  if (picked !== 'np' && COUNTRIES[picked] && !p.postcards.includes(picked)) p.postcards.push(picked);
  return p;
}
export const canFly = (p: HeistProgress, cfg: HeistConfig, today: string) => {
  const to = STOPS[p.stop].next?.to;
  return !!to && stopDone(p) && nextSolved(p) && chapterOpen(cfg, to, today);
};
export function land(p0: HeistProgress, cfg: HeistConfig, today: string): HeistProgress {
  if (!canFly(p0, cfg, today)) return p0;
  const p = clone(p0);
  const to = STOPS[p.stop].next!.to;
  p.stop = to;
  if (!p.route.includes(to)) p.route.push(to);
  const code = STOPS[to].place;
  if (!p.postcards.includes(code)) p.postcards.push(code);
  return p;
}
export function begin(p0: HeistProgress, now = new Date().toISOString()): HeistProgress {
  if (p0.started) return p0;
  const p = clone(p0); p.started = now; return p;
}
export const sawOpening = (p: HeistProgress, key: string) => p.openings.includes(key);
export function markOpening(p0: HeistProgress, key: string): HeistProgress {
  if (p0.openings.includes(key)) return p0;
  const p = clone(p0); p.openings.push(key); return p;
}
export const finaleDone = (p: HeistProgress) => stopDone(p, 'home') && p.stop === 'home';

// Teacher fix: Everything before the new chapter counts as done (steps, the "Where next?" riddles, the stories), so the clues and
// items later chapters need are in the notebook.
export function moveTo(x: HeistProgress, to: StopId, now = new Date().toISOString()): HeistProgress {
  let n = x;
  const upTo = STOP_ORDER.indexOf(to);
  for (const id of STOP_ORDER.slice(0, upTo)) {
    for (const t of STOPS[id].tasks) n = completeTask(n, t.id, now, 'teacher');
    n = solveNext({ ...n, stop: id }, now);
    n = markOpening(markOpening(n, `intro:${id}`), `outro:${id}`);
    n = { ...n, heard: { ...n.heard, __after: [...new Set([...(n.heard.__after ?? []), ...STOPS[id].tasks.map((t) => t.id)])] } };
  }
  const route = [...new Set([...n.route, ...STOP_ORDER.slice(0, upTo + 1)])];
  const postcards = [...new Set([...n.postcards, ...route.map((r) => STOPS[r].place)])];
  return markOpening({ ...n, stop: to, route, postcards }, `intro:${to}`);
}

// ---------------------------------------------------------------- the Suspect Board and the accusation
// Build Queue 914 (her words: "make sure all clues found by students are always auto added to their respective
// suspect"): a clue is always pinned to the suspects it is about, and those pins cannot be taken off. The student can
// add more pins of their own (kept in p.pins) and take those off again.
export const autoPins = (clue: ClueId): SuspectId[] => CLUES[clue]?.about ?? [];
export const isAutoPin = (clue: ClueId, sid: SuspectId) => autoPins(clue).includes(sid);
export function togglePin(p0: HeistProgress, clue: ClueId, sid: SuspectId): HeistProgress {
  if (isAutoPin(clue, sid)) return p0;
  const p = clone(p0);
  const cur = (p.pins[clue] ?? []).filter((s) => !isAutoPin(clue, s));
  p.pins[clue] = cur.includes(sid) ? cur.filter((s) => s !== sid) : [...cur, sid];
  return p;
}
export const pinsOf = (p: HeistProgress, clue: ClueId): SuspectId[] => [...new Set([...autoPins(clue), ...(p.pins[clue] ?? [])])];
export const cluesFor = (p: HeistProgress, sid: SuspectId) => p.clues.filter((c) => pinsOf(p, c).includes(sid));
export function toggleCross(p0: HeistProgress, sid: SuspectId): HeistProgress {
  const p = clone(p0);
  p.crossed = p.crossed.includes(sid) ? p.crossed.filter((s) => s !== sid) : [...p.crossed, sid];
  return p;
}
export function setNote(p0: HeistProgress, sid: SuspectId, text: string): HeistProgress {
  const p = clone(p0); p.notes = { ...(p.notes ?? {}), [sid]: text.slice(0, 300) }; return p;
}
// An accusation can be changed until the Grand Reveal or the end of the quest.
// It opens once the trail reaches the finale, or from January 3 for everyone (so nobody behind is left out of Accusation Day).
export const canAccuse = (p: HeistProgress, cfg: HeistConfig, now = new Date()) =>
  !!p.started && !cfg.reveal && isOpen(cfg, now) && (p.route.includes('home') || dayOf(now) >= '2027-01-03');
export function accuse(p0: HeistProgress, who: SuspectId, clues: ClueId[], why: string, now = new Date().toISOString()): HeistProgress {
  const p = clone(p0);
  p.accusation = { who, clues: clues.filter((c) => p.clues.includes(c)).slice(0, 3), why: why.slice(0, 600), at: now };
  return p;
}
export const accusationRight = (p: HeistProgress) => p.accusation?.who === 'rudolph';

// ---------------------------------------------------------------- dailies, streak
export const dailiesDone = (p: HeistProgress) =>
  Object.keys(p.dailies).filter((d) => d !== CHRISTMAS && d !== ACCUSE_DAY).length + (p.accusation ? 1 : 0);
export type DayState = 'locked' | 'done' | 'free' | 'today' | 'missed';
export function dayState(p: HeistProgress, date: string, today: string): DayState {
  const d = dailyFor(date);
  if (d?.free) return date <= today ? 'free' : 'locked';
  if (d?.accuse ? !!p.accusation : !!p.dailies[date]) return 'done';
  if (date > today) return 'locked';
  return date === today ? 'today' : 'missed';
}
export const missedDays = (p: HeistProgress, today: string) => DAILIES.filter((d) => !d.accuse && dayState(p, d.date, today) === 'missed').map((d) => d.date);
export const canPlayDaily = (p: HeistProgress, date: string, today: string) => ['today', 'missed'].includes(dayState(p, date, today));

export function solveDaily(p0: HeistProgress, date: string, now = new Date()): HeistProgress {
  const d = dailyFor(date);
  if (!d || d.free || d.accuse || p0.dailies[date]) return p0;
  const p = clone(p0);
  p.dailies[date] = dayOf(now);
  if (d.puzzle && !p.solved[d.puzzle]) p.solved[d.puzzle] = now.toISOString();
  if (d.clue) addClue(p, d.clue);
  if (d.helper === 'hints2') p.hints += 2;
  if (d.helper === 'fog') p.fog += 1;
  if (d.helper === 'freeze') p.freezes += 1;
  return p;
}
// A streak day is a daily solved on its own day. Dec 25 is always safe. A missed day uses a streak freeze by itself
// (up to 2 days in a row); a missed day played later still gives its clue and helper, just not the streak.
const doneOnDay = (p: HeistProgress, d: string) =>
  p.dailies[d] === d || d === CHRISTMAS || p.frozen.includes(d) || (d === ACCUSE_DAY && !!p.accusation);
export function streakOf(p: HeistProgress, cfg: HeistConfig, today: string): number {
  const start = streakStart(cfg);
  let d = doneOnDay(p, today) ? today : addDays(today, -1), n = 0;
  if (today > QUEST_LAST_DAY) d = QUEST_LAST_DAY;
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

// ---------------------------------------------------------------- milestone chests and the Snack Slots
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
export type SlotPrize = 'hint' | 'fog' | 'freeze' | 'jackpot';
// Every spin wins: no match is 1 hint token, two of a kind a Fog Clearer or a streak freeze, three of a kind the jackpot.
export function spin(p0: HeistProgress, cfg: HeistConfig, rand: () => number = Math.random, now = new Date()): { p: HeistProgress; reels: SlotSymbol[]; prize: SlotPrize; sticker?: string } | null {
  if (spinsLeft(p0, cfg, now) <= 0) return null;
  const pick = () => SLOT_SYMBOLS[Math.floor(rand() * SLOT_SYMBOLS.length) % SLOT_SYMBOLS.length];
  const reels = [pick(), pick(), pick()];
  const p = clone(p0);
  p.spinsUsed += 1;
  const kinds = new Set(reels).size;
  let prize: SlotPrize = 'hint', sticker: string | undefined;
  if (kinds === 1) { prize = 'jackpot'; p.hints += 3; sticker = nextSticker(p); if (sticker) addSticker(p, sticker); }
  else if (kinds === 2) { prize = rand() < 0.5 ? 'fog' : 'freeze'; if (prize === 'fog') p.fog += 1; else p.freezes += 1; }
  else p.hints += 1;
  return { p, reels, prize, sticker };
}

// ---------------------------------------------------------------- Geography Gym (the 10 quest countries)
// Every 10 right answers pay 1 hint token. A country's sticker comes from its first right answer; all 10 give the cube.
export function gymRight(p0: HeistProgress, code?: string): HeistProgress {
  const p = clone(p0);
  p.gym.right += 1;
  const owed = Math.floor(p.gym.right / 10);
  if (owed > p.gym.paid) { p.hints += owed - p.gym.paid; p.gym.paid = owed; }
  if (code && QUEST_COUNTRIES.includes(code) && !p.gym.found.includes(code)) {
    p.gym.found.push(code);
    if (QUEST_COUNTRIES.every((c) => p.gym.found.includes(c))) { addToy(p, 'cube'); addSticker(p, 'globetrotter'); }
  }
  return p;
}

// ---------------------------------------------------------------- the auto-check
// Only one task listens to the rest of the dashboard now (her rule: no assessments or app tasks in the quest): the
// Germany e-card to the Grinch, ticked when a card is sent from the E-Cards app.
export interface Applied { p: HeistProgress; ticked: string[] }
export function applyEvent(p0: HeistProgress, _cfg: HeistConfig, ev: HeistEvent, now = new Date()): Applied {
  if (!p0.started || ev.type !== 'ecard') return { p: p0, ticked: [] };
  const t = openTasks(p0).find((x) => x.kind === 'ecard');
  if (!t) return { p: p0, ticked: [] };
  const p = clone(p0);
  complete(p, t, now.toISOString());
  p.lastActive = now.toISOString();
  return { p, ticked: [t.label] };
}

// ---------------------------------------------------------------- what the widget and the Story tab say
export function statusLine(p: HeistProgress, cfg: HeistConfig, now = new Date()): string {
  if (isClosed(cfg, now) || cfg.reveal) return cfg.reveal ? 'The Grand Reveal is here!' : 'Case closed!';
  const today = dayOf(now);
  if (!p.started) return 'New case! Tap to start.';
  if (canPlayDaily(p, today, today)) return "Today's clue is waiting";
  if (openTasks(p).length) return `${STOPS[p.stop].title.split(':')[0]}: keep going!`;
  const to = STOPS[p.stop].next?.to;
  if (to && stopDone(p) && !nextSolved(p)) return 'Where next? Solve the riddle';
  if (to && !chapterOpen(cfg, to, today)) return `The trail opens ${niceDate(STOPS[to].opens)}`;
  if (p.stop === 'home' && stopDone(p) && !p.accusation) return 'Send your accusation!';
  if (missedDays(p, today).length) return 'Catch-up clues waiting';
  return 'Keep investigating!';
}
export const puzzleOf = (id: string) => PUZZLES[id];
