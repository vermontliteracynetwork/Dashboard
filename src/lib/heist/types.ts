// Holiday Heist (Build Queue 897): the shapes of the quest data file and of a student's saved progress.
// Design brief: docs/holiday-heist/HOLIDAY_HEIST_PLAN.md (her plan, Dec 8 2026). Only types live here.

export type CharId =
  | 'narrator' | 'yoga' | 'azalea' | 'chief' | 'santa' | 'gingerbread' | 'cryptoelf' | 'influencer' | 'snowman' | 'cousin'
  | 'roomba' | 'rudolph' | 'penguin' | 'giraffe' | 'elephant' | 'lion' | 'llama' | 'kangaroo' | 'sheep' | 'toucan' | 'zebra'
  | 'elf' | 'reindeer';

export interface Line { who: CharId; text: string; fr?: boolean }

export type ItemId =
  | 'badge' | 'cast' | 'ring' | 'photo' | 'fixedphoto' | 'tape' | 'goggles' | 'scroll' | 'key' | 'cane' | 'croissant'
  | 'hotsauce' | 'mappiece' | 'boots' | 'hoofboots';

export type ToyId =
  | 'telephone' | 'skate' | 'kite' | 'car' | 'watergun' | 'handheld' | 'crystal' | 'dartboard' | 'castle' | 'gift'
  | 'truck' | 'soccer' | 'rocket' | 'redrocket' | 'cube';

export type StopId =
  | 'np' | 'ca' | 'us' | 'mx' | 'gb' | 'fr' | 'it' | 'no' | 'eg' | 'ke' | 'in' | 'cn' | 'jp' | 'za' | 'br' | 'pe' | 'au'
  | 'nz' | 'ar' | 'aq' | 'stable';

export type ContinentId = 'na' | 'sa' | 'eu' | 'af' | 'as' | 'oc' | 'an';

export type HiddenId = 'paw' | 'croissant' | 'elephant' | 'sheep';

export type BgId = 'closet' | 'snow' | 'city' | 'desert' | 'savanna' | 'market' | 'wall' | 'tokyo' | 'beach' | 'jungle' | 'mountain'
  | 'outback' | 'hills' | 'wind' | 'ice' | 'stable' | 'agency' | 'farm' | 'paris' | 'london' | 'rome' | 'shoe' | 'taco';

export interface Talk {
  who: CharId;
  needs?: ItemId; // the witness only talks once this item is dragged onto them
  gate?: Line[]; // what they say before they see it
  questions: { q: string; a: Line[]; key?: boolean }[];
}

export interface UseItem {
  item: ItemId;
  target: string; // what to drag the item onto, read aloud
  who?: CharId; // a character target (otherwise a prop picture)
  prop?: string; // picture of the prop target
  result: Line[];
  turnsInto?: ItemId; // tape on the torn photo makes the fixed photo
}

export type TaskKind = 'puzzle' | 'talk' | 'use' | 'questions' | 'time' | 'song' | 'video' | 'game' | 'hidden' | 'app' | 'map' | 'ecard';

export interface Task {
  id: string;
  kind: TaskKind;
  label: string;
  detail: string;
  puzzle?: string;
  talk?: Talk;
  use?: UseItem;
  count?: number; // questions or plays
  minutes?: number; // active time
  app?: string; // route for time tasks, widget key for app tasks
  hidden?: HiddenId;
  map?: { mode: 'country' | 'continent'; targets: string[]; say: string };
  gives?: ItemId[];
  after?: Line[]; // read when the task is done
  needs?: string[]; // task ids that must be done first
  optional?: boolean; // not needed for the gate (the croissant shortcut)
  setByTeacher?: boolean; // the teacher can change its target in the task builder
}

export interface Choice {
  id: string;
  label: string;
  to: StopId;
  pic: string;
  points: 'bork' | 'brain';
  detour?: ToyId; // a detour: the toy it drops
  secret?: HiddenId; // only shows once this hidden find is tapped
  say?: Line[];
}

export interface Stop {
  id: StopId;
  caseNo: 1 | 2 | 3 | 4 | 5 | 6 | 7; // 7 = the finale
  title: string;
  bg: BgId;
  props?: string[]; // landmark sprites drawn in the scene
  cast: CharId[];
  intro: Line[];
  tasks: Task[];
  outro: Line[];
  choices: Choice[];
  toy?: ToyId;
  detour?: boolean;
  azaleaTip: string;
}

export interface CaseDef { no: number; title: string; opening?: Line[]; ending?: Line[]; clears: CharId[] }

export interface Country {
  code: string;
  name: string;
  continent: ContinentId;
  capital: string;
  hello: string;
  helloSay?: string; // how the hello is read aloud
  helloLang?: string;
  food: string;
  fun: string;
  christmas: string;
  flag: string;
}

export type PuzzleType =
  | 'code' | 'choice' | 'clock' | 'cipher' | 'ring' | 'pairs' | 'logic' | 'lights' | 'pipes' | 'memory' | 'simon' | 'nonogram'
  | 'sliding' | 'coords' | 'spot' | 'jigsaw' | 'maze' | 'ice' | 'wordsearch' | 'match3' | 'tiles' | 'unscramble' | 'silly'
  | 'symmetry' | 'maplisten' | 'backward' | 'recap' | 'master' | 'guess';

export interface PuzzleDef {
  id: string;
  type: PuzzleType;
  title: string;
  prompt: string;
  hints: [string, string, string];
  ans?: string; // hash of the answer (see hash.ts)
  data?: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  gives?: ItemId[];
  needsItem?: ItemId; // drag this onto the puzzle first (the Decoder Ring)
  warmup?: string; // a silly quiz played first (no wrong answers)
}

export type Helper = 'hints2' | 'clue' | 'pass' | 'freeze';

export interface Daily {
  date: string; // YYYY-MM-DD
  title: string;
  story: Line[];
  puzzle?: string; // none on Dec 25
  letter?: number; // scrambled Password Scroll letter (hash.ts)
  bonus?: 'spin' | 'badge';
  helper?: Helper;
  free?: boolean; // Dec 25
}

export interface Errand { id: string; title: string; line: string; detail: string; kind: 'questions' | 'labdays' | 'song' | 'video' | 'game' | 'app'; target: number; reward: string }

export type HeistEvent =
  | { type: 'question'; game: string; right: boolean }
  | { type: 'time'; app: string; seconds: number }
  | { type: 'song'; id: string }
  | { type: 'video'; id: string }
  | { type: 'game'; game: string }
  | { type: 'hidden'; id: HiddenId }
  | { type: 'app'; app: string }
  | { type: 'ecard' };

export interface TaskState { done?: string; prog?: number; opened?: string; days?: string[]; day?: string; secs?: number; by?: 'teacher' | 'pass' }

export interface HeistProgress {
  v: 1;
  started?: string; // intro seen
  stop: StopId;
  route: StopId[]; // every stop landed on, in order (the dotted trail)
  pending?: { to: StopId; choice: string }; // picked, not flown yet
  tasks: Record<string, TaskState>;
  heard: Record<string, string[]>; // talk task id -> questions heard
  items: ItemId[];
  newItems: ItemId[];
  hints: number;
  freeHints: number; // bonus clues: the next hint is free
  passes: number;
  freezes: number;
  bork: number;
  brain: number;
  solved: Record<string, string>; // puzzle id -> date
  wrong: Record<string, number>;
  hintsSeen: Record<string, number>;
  dailies: Record<string, string>; // daily date -> the date it was solved
  frozen: string[]; // missed days a streak freeze covered
  settled?: string; // last day the streak was checked
  spinsUsed: number;
  chests: number[];
  toys: ToyId[];
  stickers: string[];
  errands: Record<string, Record<string, TaskState>>; // week id -> errand id -> state
  gym: { right: number; paid: number; found: string[]; stickers: string[] };
  postcards: string[]; // country codes heard
  caseEnds: number[]; // case endings played
  openings: number[]; // case openings played
  hiddenFound: HiddenId[];
  guess?: CharId;
  finished?: string;
  wyg: string[]; // "While you were gone": things that ticked off outside the quest
  lastActive?: string;
  bought: string[]; // daily dates whose letter was bought with 2 hint tokens
  hintsUsed: number;
  toyNote?: boolean; // Santa's thank-you note for a full toy shelf
  reward?: string; // when the reward screen was first shown
}

export interface HeistConfig {
  launched?: boolean;
  launchedAt?: string;
  students: string[];
  endsAt: string; // ISO, 11:59 p.m. Jan 4 2027 by default
  tasks: Record<string, { count?: number; minutes?: number; app?: string; game?: string; song?: string; video?: string; label?: string }>;
  errands: Record<string, { song?: string; video?: string; game?: string; app?: string }>;
  reward: string;
  overrides?: Record<string, { hints?: number; freezes?: number }>;
  hideWidget?: boolean; // the teacher took the widget off after the quest
}
