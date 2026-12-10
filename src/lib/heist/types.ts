// Holiday Heist, version 2 (Build Queue 909): the shapes of the quest data file and of a student's saved progress.
// Story bible: /mnt/project-files/Holiday_Heist_Story_v2.pdf (her answers, Dec 9 2026). Only types live here.
// One mystery told in chapters (a North Pole prologue, 10 countries, a finale). Clues go in the Clue Notebook and on the
// Suspect Board; students eliminate suspects themselves and send the teacher an accusation with 3 reasons.

export type SuspectId = 'gingerbread' | 'snowman' | 'grinch' | 'gracie' | 'walnut' | 'dasher' | 'rudolph' | 'holly';

export type CharId =
  | 'narrator' | 'yoga' | 'azalea' | 'santa' | 'chief' | 'mrsclaus' | SuspectId
  | 'postelf' | 'luz' | 'margot' | 'grandmere' | 'becker' | 'peeper' | 'befana' | 'abebe' | 'rosa' | 'sato' | 'matilda'
  | 'goat' | 'penguin';

export interface Line { who: CharId; text: string; fr?: boolean }

export type ItemId = 'kit' | 'cast' | 'magnifier' | 'globe' | 'letter' | 'hay' | 'sock' | 'lantern' | 'logbook' | 'boots' | 'hoofsocks';

export type ToyId =
  | 'telephone' | 'skate' | 'kite' | 'car' | 'watergun' | 'handheld' | 'crystal' | 'dartboard' | 'castle' | 'gift'
  | 'truck' | 'rocket' | 'redrocket' | 'cube';

export type StopId = 'np' | 'ca' | 'mx' | 'fr' | 'de' | 'is' | 'it' | 'et' | 'ph' | 'jp' | 'au' | 'home';

export type ContinentId = 'na' | 'sa' | 'eu' | 'af' | 'as' | 'oc' | 'an';

// Kept for the dashboard's hidden spots (there are none in version 2, so hiddenWanted() is always false).
export type HiddenId = 'paw' | 'croissant' | 'elephant' | 'sheep';

export type BgId = 'closet' | 'snow' | 'city' | 'desert' | 'savanna' | 'market' | 'wall' | 'tokyo' | 'beach' | 'jungle' | 'mountain'
  | 'outback' | 'hills' | 'wind' | 'ice' | 'stable' | 'agency' | 'farm' | 'paris' | 'london' | 'rome' | 'shoe' | 'taco';

export type ClueId = string;
export interface Clue {
  id: ClueId;
  title: string; // short, for the notebook list and the clue cards
  text: string; // the whole clue, read aloud
  about: SuspectId[]; // pinned under these suspect cards when it is found
  from: string; // where it was found ("Canada", "Daily: December 12")
  herring?: boolean; // for the teacher's notes only: a red herring
}

export interface Ask { q: string; a: Line[]; needsClue?: ClueId; needsEcard?: boolean; from?: StopId }
export interface Talk {
  who: CharId;
  gate?: Line[]; // what they say before they will talk (the Grinch, before his e-card)
  questions: Ask[];
}

export interface UseItem {
  item: ItemId;
  target: string;
  who?: CharId;
  prop?: string;
  result: Line[];
}

export type TaskKind = 'puzzle' | 'talk' | 'use' | 'ecard' | 'calls' | 'board';

export interface Task {
  id: string;
  kind: TaskKind;
  label: string;
  detail: string;
  puzzle?: string;
  talk?: Talk;
  use?: UseItem;
  calls?: SuspectId[]; // 'calls': ring each of these on the Snow Globe Phone
  gives?: ItemId[];
  clues?: ClueId[]; // notebook clues this task gives
  after?: Line[]; // read when the task is done
  needs?: string[]; // task ids that must be done first
}

// "Where next?": a riddle made of real facts. The student picks the right flag card from the Atlas countries.
export interface NextRiddle { riddle: string; to: StopId; options: string[]; hints: [string, string, string] }

export interface Stop {
  id: StopId;
  chapter: number; // 0 = the prologue, 1 to 10 = the countries, 11 = the finale
  title: string;
  place: string; // country code for the flag, the map and the Atlas ('np' for the North Pole)
  opens: string; // YYYY-MM-DD: the chapter unlocks on this day (her rule: "sprinkled in ... over multiple days")
  bg: BgId;
  props?: string[];
  cast: CharId[];
  intro: Line[];
  tasks: Task[];
  outro: Line[];
  next?: NextRiddle;
  toy?: ToyId; // the lost toy hidden in this scene
  azaleaTip: string;
}

export interface Country {
  code: string;
  name: string;
  continent: ContinentId;
  capital: string;
  flagText: string; // what the flag looks like, in words (for the riddles)
  hello: string;
  helloSay?: string;
  helloLang?: string;
  food: string;
  fun: string;
  christmas: string;
  flag: string;
}

export type PuzzleType =
  | 'code' | 'choice' | 'clock' | 'cipher' | 'pairs' | 'logic' | 'lights' | 'memory' | 'nonogram' | 'sliding' | 'coords'
  | 'jigsaw' | 'maze' | 'tiles' | 'recap' | 'search' | 'word' | 'order' | 'spot2' | 'notebook';

export interface PuzzleDef {
  id: string;
  type: PuzzleType;
  title: string;
  prompt: string;
  hints: [string, string, string]; // riddles (her rule: "vague and written in figurative writing like a riddle")
  ans?: string[]; // hashes of the right answers (see hash.ts and hashes.ts)
  data?: any; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export type Helper = 'hints2' | 'fog' | 'freeze';

export interface Daily {
  date: string; // YYYY-MM-DD
  title: string;
  story: Line[];
  puzzle?: string; // none on Dec 25 and on Accusation Day
  clue?: ClueId;
  helper?: Helper;
  free?: boolean; // Dec 25
  accuse?: boolean; // Jan 4: the accusation
}

export type HeistEvent =
  | { type: 'question'; game: string; right: boolean }
  | { type: 'time'; app: string; seconds: number }
  | { type: 'song'; id: string }
  | { type: 'video'; id: string }
  | { type: 'game'; game: string }
  | { type: 'hidden'; id: HiddenId }
  | { type: 'app'; app: string }
  | { type: 'ecard' };

export interface TaskState { done?: string; by?: 'teacher' }

export interface Accusation { who: SuspectId; clues: ClueId[]; why: string; at: string }

export interface HeistProgress {
  v: 2;
  started?: string; // the prologue seen
  stop: StopId;
  route: StopId[]; // every place landed on, in order
  tasks: Record<string, TaskState>;
  heard: Record<string, string[]>; // talk and call ids -> questions heard
  items: ItemId[];
  newItems: ItemId[];
  clues: ClueId[]; // the Clue Notebook, in the order found
  newClues: ClueId[];
  pins: Record<ClueId, SuspectId[]>; // extra pins the student added
  crossed: SuspectId[]; // suspects the student crossed out
  notes?: Partial<Record<SuspectId, string>>; // the student's own notes on each suspect card
  // Build Queue 912: the string board. Where each card sits (board units, 1200 by 800) and the red strings that are not
  // clue-to-suspect pins (those strings are the pins themselves).
  board?: { pos?: Record<string, [number, number]>; strings?: [string, string][] };
  ecard?: string; // when the student sent the Grinch an e-card
  hints: number;
  fog: number; // Fog Clearers: the next hint is free
  freezes: number;
  solved: Record<string, string>; // puzzle id -> date
  wrong: Record<string, number>;
  hintsSeen: Record<string, number>;
  nextWrong: Record<string, number>; // wrong "Where next?" picks
  dailies: Record<string, string>; // daily date -> the date it was solved
  frozen: string[];
  settled?: string;
  spinsUsed: number;
  chests: number[];
  toys: ToyId[];
  stickers: string[];
  gym: { right: number; paid: number; found: string[]; stickers: string[] };
  postcards: string[];
  openings: string[]; // story moments already played (Holly's moments, the finale)
  accusation?: Accusation;
  revealSeen?: string;
  lastActive?: string;
  hintsUsed: number;
  toyNote?: boolean;
}

export interface HeistConfig {
  launched?: boolean;
  initiatedAt?: string; // Build Queue 910: set only by Initiate Quest at the end of her launch slide show
  launchedAt?: string;
  students: string[];
  endsAt: string; // ISO, 11:59 p.m. Jan 4 2027 by default
  reward: string;
  openAll?: boolean; // the teacher opened every chapter now (no waiting for the dates)
  reveal?: { at: string; solved: number; total: number }; // the Grand Reveal, started by the teacher
  overrides?: Record<string, { hints?: number; freezes?: number }>;
  hideWidget?: boolean;
}
