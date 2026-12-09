// Game Builder (Build Queue 658, her words 2026-11-18): students make their own game "projects" on the Computer,
// co-designed with Azalea, using Scratch-style blocks AND a guided chat. This file is the shared shape of a project:
// the game kind, its design settings, and its rules. A rule is one hat block ("when ...") with the action blocks
// stacked under it, so the blocks, the chat and the game engines all read and write the same thing.

export type GameKind = 'platformer' | 'match3' | 'clicker' | 'maze' | 'custom' | 'sandbox';
export type BuildStep = 'idea' | 'design' | 'logic' | 'playtest';

export const STEPS: { id: BuildStep; label: string; tip: string }[] = [
  { id: 'idea', label: 'Idea', tip: 'What is the game about? Who is the hero? How do you win?' },
  { id: 'design', label: 'Design', tip: 'Colors, the hero, the world, sounds.' },
  { id: 'logic', label: 'Game rules', tip: 'The rules: when this happens, the game does that.' },
  { id: 'playtest', label: 'Play test', tip: 'Play it, find what is broken or boring, then fix it.' },
];

export interface Action { do: string; arg: string; num: number }
export interface Rule { id: string; when: string; whenArg: string; whenNum: number; actions: Action[] }

// Build Queue 842 (her words: "custom should always be a blank sandbox game"): a sandbox game starts with nothing.
// The student adds every thing, puts it where they want, picks how it moves, and writes every rule. No game logic
// comes from the example games.
export type ThingMove = 'still' | 'player' | 'leftright' | 'updown' | 'chase' | 'wander' | 'fall';
export interface SceneThing {
  id: string;      // a short word, also what the rules call it ("apple")
  name: string;    // the student's name for it
  emoji: string;   // how it looks (a picture or drawing for this id wins, from the Look tab)
  x: number; y: number; // where it starts, as parts of the screen (0 to 1)
  move: ThingMove;
  speed: number;   // 1 to 10
  count: number;   // how many start in the game (1 to 12); copies spread out from the first spot
  size: number;    // 1 small, 2 medium, 3 big
  scale?: number;  // Build Queue 862: size in percent, like Scratch (25 to 300); wins over size when set
  weight?: number; // Build Queue 862: 1 light to 10 heavy: how fast a falling thing speeds up with gravity
  // Build Queue 867 (her words: "those settings arent always perminate and native for the game everywhere an all
  // assets, they can be specific to just one or a few things"): a thing's own settings. Left out, the thing uses the
  // game's setting (her answer 2: "game wide should be default for all until changed by student").
  gravity?: number;   // 0 to 10; 0 floats up and away off the top of the screen (her answer 1)
  falls?: boolean;    // pulled down by gravity and lands on floors (the player always is in side view)
  bounce?: number; slippery?: number; jumpHeight?: number;
  surface?: Surface;  // what it is to stand on or bump into
  blocks?: number;    // a platform's width, in blocks (1 to 20)
  job?: ThingJob;     // what it does when the player touches it
  jobNum?: number;    // points, seconds or lives for the job
  jobArg?: string;    // a power up, a message, or the thing a teleport sends you to
}
// Build Queue 867: what a thing is to stand on (her answers 3 and 4: a choice on each thing, all kinds, plus breakable).
export type Surface = 'none' | 'solid' | 'floor' | 'oneway' | 'moving' | 'falling' | 'bouncy' | 'ice' | 'ladder' | 'breakable' | 'pushable';
export const SURFACES: [Surface, string, string][] = [
  ['none', 'not something to stand on', 'The player goes right through it.'],
  ['solid', 'solid wall or block', 'Nothing goes through it, from any side.'],
  ['floor', 'floor (all the way across)', 'Ground that goes across the whole world at this height.'],
  ['oneway', 'platform you can jump up through', 'Stand on top. Jump up through it from below.'],
  ['moving', 'moving platform', 'Goes left and right and carries the player.'],
  ['falling', 'falling platform', 'Drops a moment after the player stands on it.'],
  ['bouncy', 'bouncy (trampoline)', 'Throws the player up high.'],
  ['ice', 'ice', 'Slippery: the player keeps sliding.'],
  ['ladder', 'ladder or vine (climb it)', 'Hold up or down to climb. No falling while on it.'],
  ['breakable', 'breakable block', 'Walk into it or jump on it: it cracks, then breaks.'],
  // Build Queue 885 (her words 2026-12-08: "Add pushable block for game builder")
  ['pushable', 'pushable block (push it)', 'Walk into it to push it. In side view it falls and lands, and you can stand on it. Heavy blocks push slowly.'],
];
// Build Queue 867 (her answer 6): built-in jobs any thing can have.
export type ThingJob = 'none' | 'collect' | 'hurt' | 'heal' | 'key' | 'door' | 'checkpoint' | 'goal' | 'power' | 'teleport' | 'talk';
export const JOBS: [ThingJob, string, string][] = [
  ['none', 'nothing (only my rules)', 'It only does what your rules say.'],
  ['collect', 'collect it for points (like a coin)', 'Touch it: it disappears and you get points.'],
  ['hurt', 'hurts the player (lose a life)', 'Touch it and you lose a life.'],
  ['heal', 'gives a life (like a heart)', 'Touch it to get lives back.'],
  ['key', 'key', 'Pick it up. It opens one door.'],
  ['door', 'locked door', 'Solid until the player has a key.'],
  ['checkpoint', 'checkpoint', 'Touch it: after losing a life you come back here.'],
  ['goal', 'goal (win the game)', 'Touch it to win.'],
  ['power', 'power up', 'Touch it to get a power up for some seconds.'],
  ['teleport', 'teleport', 'Touch it to jump to another thing.'],
  ['talk', 'talks (message)', 'Touch it to show a message.'],
];
export const MOVES: [ThingMove, string][] = [['still', 'stays still'], ['player', 'the player moves it'], ['leftright', 'goes left and right'], ['updown', 'goes up and down'], ['chase', 'chases the player'], ['wander', 'wanders around'], ['fall', 'falls from the top']];

// Build Queue 868 (her words: "make an easy defined section for making power ups ... how should it work, how is it
// collected, where should it be found"): a power up the student designs. Power ups are not needed to make a game.
export type PowerEffect = 'speed' | 'jump' | 'shield' | 'giant' | 'tiny' | 'double' | 'freeze' | 'fly' | 'magnet' | 'life' | 'slow';
export interface PowerUp {
  id: string; name: string; emoji: string;
  effect: PowerEffect; strength: number; secs: number; // strength 1 to 10; secs 0 means until the game ends
  collect: 'touch' | 'tap' | 'score';  // how the player gets it
  scoreAt?: number;                     // for 'score': the score that gives it
  where: 'placed' | 'random' | 'block'; // where it is found: a spot they pick, popping up anywhere, or inside a breakable block
  x?: number; y?: number; count?: number; every?: number; blockId?: string;
  respawn: boolean; sound: string; message: string;
}
export const POWER_EFFECTS: [PowerEffect, string, string][] = [
  ['speed', 'super speed', 'The player runs faster.'],
  ['jump', 'super jump', 'The player jumps higher.'],
  ['shield', 'shield', 'Nothing can hurt the player.'],
  ['giant', 'giant', 'The player grows big.'],
  ['tiny', 'tiny', 'The player shrinks small, to fit through gaps.'],
  ['double', 'double points', 'Every point counts two times.'],
  ['freeze', 'freeze everything', 'Everything else stops moving.'],
  ['slow', 'slow motion', 'Everything else moves slowly.'],
  ['fly', 'flying', 'No gravity for the player. Move up and down in the air.'],
  ['magnet', 'magnet', 'Coins and things to collect fly to the player.'],
  ['life', 'extra life', 'Gives one more life right away.'],
];
export const POWER_COLLECT: [PowerUp['collect'], string, string][] = [
  ['touch', 'touch it', 'The player walks into it to get it.'],
  ['tap', 'tap it', 'Tap it on the screen to get it.'],
  ['score', 'earn it with points', 'The player gets it when the score reaches a number. Nothing to find.'],
];
export const POWER_WHERE: [PowerUp['where'], string, string][] = [
  ['placed', 'a spot I pick', 'You put it where you want in the game.'],
  ['random', 'pops up in random places', 'It shows up somewhere new every few seconds.'],
  ['block', 'hidden in a breakable block', 'Break the block and it comes out.'],
];
export const POWER_LOOKS = ['⚡', '⭐', '🍄', '💎', '🛡️', '🚀', '🧲', '❤️', '🍬', '🪶', '🔥', '❄️', '🌈', '🍀', '🎁', '⏳'];
export function newPower(name = 'power up', effect: PowerEffect = 'speed'): PowerUp {
  const look: Partial<Record<PowerEffect, string>> = { speed: '⚡', jump: '🪶', shield: '🛡️', giant: '🍄', tiny: '🍬', double: '⭐', freeze: '❄️', slow: '⏳', fly: '🚀', magnet: '🧲', life: '❤️' };
  return { id: `pw${rid()}`, name, emoji: look[effect] ?? '⚡', effect, strength: 5, secs: 8, collect: 'touch', where: 'placed', x: 0.5, y: 0.5, count: 1, every: 10, respawn: false, sound: 'zap', message: '' };
}

export interface Design {
  scene?: SceneThing[]; // sandbox games only
  powers?: PowerUp[];   // Build Queue 868
  title: string;
  hero: string;       // a look id from HERO_LOOKS
  heroColor: string;
  theme: string;      // a theme id from THEMES
  idea: string;       // the student's own one-line idea, in their words
  goal: string;       // how you win, in their words
  style?: string;     // art style: classic, pixel, lowpoly (Build Queue 664)
  colors?: { sky?: string; ground?: string; ink?: string; accent?: string }; // the student's own colors
  sprites?: Record<string, string[]>; // sprites they drew: 'hero' or a thing id -> 16 rows of palette digits
  bg?: string;                       // a background picture (gallery or a photo) behind the game (695)
  blank?: boolean;
  pictures?: Record<string, string>; // a picture from the library for a sprite (Build Queue 677)
  mySounds?: string[];               // sounds picked from the library for the play sound block
  anim?: Record<string, string>;      // a preset move for a sprite: bounce, spin, pulse, wiggle, float
  paths?: Record<string, { pts: number[][]; secs: number }>; // a path they drew for a thing to follow (Canva style)
  music?: { kind: 'none' | 'tune' | 'song'; notes?: string[]; tempo?: number; wave?: string; songUrl?: string; songTitle?: string };
  // Build Queue 896: where the student moved the on-screen Left/Right/Up/Down/Jump buttons, as parts of the game
  // screen (0 to 1 across, 0 to 1 down). Not set: the buttons sit in their usual row under the game.
  controls?: Record<string, { x: number; y: number }>;
}

export interface Settings {
  heroSpeed: number; jumpHeight: number; gravity: number; enemySpeed: number;
  lives: number; timer: number; level: number; tileColors: number;
  // Build Queue 862 (her words: "add more setting sliders, toggles, number inputs (ex. size, scale, weight, gravity)"):
  heroSize: number; weight: number; bounce: number; slippery: number; doubleJump: number; coins: number; enemies: number;
  sideView: number; wrap: number; thingSize: number;
  // Build Queue 867: a world wider than the screen, the background, and what losing a life does (her answers 5 and 7).
  worldWidth: number; bgScroll: number; lifeLoss: number; outOfLives: number; hearts: number;
}

export interface ChatMsg { id: string; from: 'student' | 'azalea'; text: string; at: string; voice?: boolean; choices?: string[] }

export interface GameProject {
  id: string; name: string; kind: GameKind;
  createdAt: string; updatedAt: string;
  step: BuildStep;
  design: Design; settings: Settings; rules: Rule[];
  code?: string;          // custom games: the game Azalea wrote
  chat: ChatMsg[];
  plays: number;          // how many times it was play tested
  devlog?: { at: string; kind: 'request' | 'change' | 'rule' | 'design' | 'art' | 'sound' | 'step' | 'test' | 'prompt' | 'decision'; by: 'student' | 'azalea'; text: string }[]; // Build Queue 679
  doneTasks?: string[];
  stepSnap?: { id: string; sig: string }; // the game as it was when the current step opened (693)
  testRound?: number;     // plays counted before this play test round (684: repeat until ready)
  finished?: boolean;     // the student said the game is ready
  taskReplies?: Record<string, number>; // messages the student sent while each task was on screen   // checklist tasks the student finished (Build Queue 673)
  moreBlocks?: boolean;   // the full block shelf is open (Build Queue 670)
  lastReqId?: string;     // the student's last logged request, so revisions link across visits
  bugsFixed: number;
  azNote?: { at: number; text: string }; // 717: what Azalea last changed, shown on the live game
}

export const KIND_INFO: Record<GameKind, { label: string; icon: string; blurb: string }> = {
  platformer: { label: 'Platformer', icon: '🏃', blurb: 'Run, jump over danger, grab coins, reach the flag.' },
  match3: { label: 'Match Three', icon: '💎', blurb: 'Swap tiles to line up 3 of the same color.' },
  clicker: { label: 'Clicker', icon: '👆', blurb: 'Tap to earn points, buy upgrades, grow big.' },
  maze: { label: 'Maze Chase', icon: '👻', blurb: 'Eat every dot in the maze and dodge the ghosts.' },
  custom: { label: 'Custom', icon: '✨', blurb: 'Start from blank. Tell Azalea your idea and build it together.' },
  sandbox: { label: 'My own game', icon: '', blurb: 'A blank game. You add every thing, where it goes, how it moves, and every rule.' },
};

// The things in each kind of game that rules can talk about.
export const THINGS: Record<GameKind, [string, string][]> = {
  platformer: [['coin', 'coin'], ['enemy', 'enemy'], ['spike', 'spike'], ['star', 'power star'], ['flag', 'goal flag']],
  match3: [['red', 'red tile'], ['blue', 'blue tile'], ['green', 'green tile'], ['yellow', 'yellow tile'], ['purple', 'purple tile'], ['any', 'any tile']],
  clicker: [['big', 'big button'], ['up1', 'upgrade 1'], ['up2', 'upgrade 2'], ['up3', 'upgrade 3']],
  maze: [['dot', 'dot'], ['power', 'power dot'], ['ghost', 'ghost'], ['fruit', 'fruit']],
  custom: [],
  sandbox: [],
};
// A sandbox game's things come from its own scene. The editor and player set the list for the game that is open.
let sandboxThings: [string, string][] = [];
Object.defineProperty(THINGS, 'sandbox', { get: () => sandboxThings, enumerable: true });
export function setSandboxThings(scene: SceneThing[] | undefined, powers: PowerUp[] = []) {
  sandboxThings = (scene ?? []).map((t) => [t.id, t.name] as [string, string]).concat(powers.filter((w) => w.collect !== 'score').map((w) => [w.id, w.name] as [string, string]));
}

export const HERO_LOOKS: [string, string][] = [
  ['cat', '🐱'], ['dog', '🐶'], ['robot', '🤖'], ['frog', '🐸'], ['chicken', '🐔'], ['dino', '🦖'], ['ghost', '👾'], ['ball', '⚽'], ['rocket', '🚀'], ['cookie', '🍪'], ['pizza', '🍕'], ['gem', '💎'],
];
export const heroEmoji = (id: string) => HERO_LOOKS.find(([k]) => k === id)?.[1] ?? '🐱';

export const THEMES: { id: string; label: string; sky: string; ground: string; ink: string }[] = [
  { id: 'meadow', label: 'Meadow', sky: '#bfe8ff', ground: '#5bbf5b', ink: '#1d3b1d' },
  { id: 'space', label: 'Space', sky: '#141436', ground: '#6b5fb5', ink: '#ffffff' },
  { id: 'candy', label: 'Candy', sky: '#ffe0f0', ground: '#ff8fc7', ink: '#5a1740' },
  { id: 'lava', label: 'Lava cave', sky: '#3a1d1d', ground: '#e0662e', ink: '#fff1d6' },
  { id: 'ocean', label: 'Under the sea', sky: '#0f5a8a', ground: '#e9cf8f', ink: '#ffffff' },
  { id: 'snow', label: 'Snow', sky: '#e6f2ff', ground: '#ffffff', ink: '#23364d' },
];
export const theme = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

// Build Queue 862: every setting the student can change in the Settings tab, like Scratch's sprite and stage settings:
// a slider with a number box (and minus and plus buttons), or an on and off switch, in groups. Each one changes the
// live game, the "set" block can change it during play, and Azalea can suggest it ("Try changing the gravity to 3").
export type SettingGroup = 'Player' | 'World' | 'Danger' | 'Game';
export interface SettingSpec { label: string; min: number; max: number; kinds: GameKind[]; group: SettingGroup; type?: 'slider' | 'toggle' | 'choice'; choices?: string[]; step?: number; hint: string }
export const SETTING_INFO: Record<keyof Settings, SettingSpec> = {
  heroSpeed: { label: 'player speed', min: 1, max: 10, kinds: ['platformer', 'maze', 'sandbox'], group: 'Player', hint: 'How fast the player moves.' },
  heroSize: { label: 'player size', min: 1, max: 10, kinds: ['platformer', 'sandbox'], group: 'Player', hint: 'How big the player is. 5 is normal.' },
  jumpHeight: { label: 'jump height', min: 1, max: 10, kinds: ['platformer', 'sandbox'], group: 'Player', hint: 'How high the player jumps.' },
  weight: { label: 'player weight', min: 1, max: 10, kinds: ['platformer', 'sandbox'], group: 'Player', hint: 'Heavy players speed up and stop slowly and fall faster. Light players turn fast.' },
  doubleJump: { label: 'double jump', min: 0, max: 1, kinds: ['platformer', 'sandbox'], group: 'Player', type: 'toggle', hint: 'Jump again in the air.' },
  gravity: { label: 'gravity', min: 0, max: 10, kinds: ['platformer', 'sandbox'], group: 'World', hint: 'How hard things pull down. Low gravity is floaty, like the moon. 0 means things float up and away.' },
  bounce: { label: 'bounciness', min: 0, max: 10, kinds: ['platformer', 'sandbox'], group: 'World', hint: 'How much the player bounces when landing. 0 is no bounce.' },
  slippery: { label: 'slippery ground', min: 0, max: 10, kinds: ['platformer', 'sandbox'], group: 'World', hint: 'Like ice: the player keeps sliding after you let go.' },
  sideView: { label: 'side view (falling)', min: 0, max: 1, kinds: ['sandbox'], group: 'World', type: 'toggle', hint: 'On: the player falls to the ground and jumps with the up button, like a platformer. Off: the player moves in every direction.' },
  wrap: { label: 'wrap around the edges', min: 0, max: 1, kinds: ['sandbox'], group: 'World', type: 'toggle', hint: 'On: things that go off one side come back on the other side.' },
  thingSize: { label: 'size of everything', min: 1, max: 10, kinds: ['sandbox'], group: 'World', hint: 'Makes every thing in the game bigger or smaller. 5 is normal.' },
  worldWidth: { label: 'world width (screens)', min: 1, max: 6, kinds: ['sandbox'], group: 'World', hint: '1 is one screen. More screens make a long world, and the screen follows the player.' },
  bgScroll: { label: 'background moves with the player', min: 0, max: 1, kinds: ['sandbox'], group: 'World', type: 'toggle', hint: 'On: the background slides slowly as the player goes. Off: the background stays still.' },
  level: { label: 'level length', min: 1, max: 5, kinds: ['platformer', 'maze'], group: 'World', hint: 'How long the level is.' },
  coins: { label: 'coins', min: 0, max: 6, kinds: ['platformer'], group: 'World', hint: 'How many coins in each spot.' },
  enemySpeed: { label: 'enemy speed', min: 0, max: 10, kinds: ['platformer', 'maze'], group: 'Danger', hint: 'How fast the enemies move. 0 means they stand still.' },
  enemies: { label: 'how many enemies', min: 0, max: 10, kinds: ['platformer'], group: 'Danger', hint: '0 is none, 10 is one on every hill.' },
  lives: { label: 'lives', min: 0, max: 9, kinds: ['platformer', 'maze', 'sandbox'], group: 'Game', hint: 'How many tries before game over. 0 means lives never run out.' },
  hearts: { label: 'show hearts', min: 0, max: 1, kinds: ['sandbox'], group: 'Game', type: 'toggle', hint: 'Show the lives as hearts at the top of the screen.' },
  lifeLoss: { label: 'after losing a life', min: 0, max: 2, kinds: ['sandbox'], group: 'Game', type: 'choice', choices: ['stay where you are', 'go back to the start', 'go back to the last checkpoint'], hint: 'Where the player goes after losing a life.' },
  outOfLives: { label: 'when lives run out', min: 0, max: 2, kinds: ['sandbox'], group: 'Game', type: 'choice', choices: ['game over', 'start the level over', 'back to the last checkpoint with full lives'], hint: 'What happens when the last life is gone.' },
  timer: { label: 'timer seconds', min: 0, max: 300, kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'], group: 'Game', step: 10, hint: '0 means no timer.' },
  tileColors: { label: 'tile colors', min: 3, max: 5, kinds: ['match3'], group: 'Game', hint: 'Fewer colors make matches easier.' },
};
export const SETTING_GROUPS: SettingGroup[] = ['Player', 'World', 'Danger', 'Game'];

// Hat blocks ("when ..."). arg: 'thing' means a drop down of this kind's THINGS; num: a number slot.
export const TRIGGERS: { id: string; label: string; arg?: 'thing' | 'key'; num?: string; kinds: GameKind[] }[] = [
  { id: 'start', label: 'when the game starts', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'touch', label: 'when the player touches', arg: 'thing', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'tap', label: 'when the player taps', arg: 'thing', kinds: ['clicker', 'sandbox'] },
  { id: 'match', label: 'when tiles match:', arg: 'thing', kinds: ['match3'] },
  { id: 'key', label: 'when this button is pressed:', arg: 'key', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'land', label: 'when the player lands on', arg: 'thing', kinds: ['sandbox'] },
  { id: 'break', label: 'when this breaks:', arg: 'thing', kinds: ['sandbox'] },
  { id: 'push', label: 'when the player pushes', arg: 'thing', kinds: ['sandbox'] },
  { id: 'loselife', label: 'when the player loses a life', kinds: ['sandbox'] },
  { id: 'score', label: 'when the score reaches', num: 'score', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'every', label: 'every', num: 'seconds', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'allgone', label: 'when every one is gone:', arg: 'thing', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'timeup', label: 'when time runs out', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'nolives', label: 'when there are no lives left', kinds: ['platformer', 'maze', 'sandbox'] },
];
export const KEYS: [string, string][] = [['jump', 'jump'], ['left', 'left'], ['right', 'right'], ['up', 'up'], ['down', 'down']];

// Action blocks (stack under a hat).
// Build Queue 867 (her words: settings "arent always perminate ... they can be specific to just one or a few things"):
// what the "set a thing's setting" block can change during play. Only that thing changes, and only until the game
// starts again; the thing's own card keeps what the student set.
export const THING_SETTINGS: [string, string, number, number][] = [
  ['gravity', 'gravity', 0, 10], ['bounce', 'bounciness', 0, 10], ['slippery', 'slippery', 0, 10], ['jumpHeight', 'jump height', 1, 10],
  ['speed', 'speed', 1, 10], ['weight', 'weight', 1, 10], ['scale', 'size %', 25, 300],
];
export const ACTIONS: { id: string; label: string; arg?: 'thing' | 'setting' | 'thingSetting' | 'power' | 'sound' | 'text'; num?: string; kinds: GameKind[] }[] = [
  { id: 'addScore', label: 'change score by', num: 'points', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'setScore', label: 'set score to', num: 'points', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'perTap', label: 'change points per tap by', num: 'points', kinds: ['clicker'] },
  { id: 'perSecond', label: 'change points every second by', num: 'points', kinds: ['clicker'] },
  { id: 'cost', label: 'this upgrade costs', num: 'points', kinds: ['clicker'] },
  { id: 'remove', label: 'remove the thing that was touched', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'spawn', label: 'add more', arg: 'thing', num: 'how many', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'loseLife', label: 'lose a life', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'addLife', label: 'change lives by', num: 'lives', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'set', label: 'set', arg: 'setting', num: 'to', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'setThing', label: 'set', arg: 'thingSetting', num: 'to', kinds: ['sandbox'] },
  { id: 'power', label: 'give power up', arg: 'power', num: 'seconds', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'sound', label: 'play sound', arg: 'sound', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'say', label: 'show message', arg: 'text', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'addTime', label: 'change time by', num: 'seconds', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'bounce', label: 'bounce the hero up', kinds: ['platformer'] },
  { id: 'restart', label: 'send the hero back to the start', kinds: ['platformer', 'maze', 'sandbox'] },
  { id: 'checkpoint', label: 'save a checkpoint here', kinds: ['sandbox'] },
  { id: 'toCheckpoint', label: 'send the player to the last checkpoint', kinds: ['sandbox'] },
  { id: 'jumpUp', label: 'make the player jump', kinds: ['sandbox'] },
  { id: 'win', label: 'win the game', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
  { id: 'lose', label: 'game over', kinds: ['platformer', 'match3', 'clicker', 'maze', 'sandbox'] },
];
export const POWERS: [string, string][] = [['speed', 'super speed'], ['shield', 'shield'], ['double', 'double points'], ['giant', 'giant hero'], ['freeze', 'freeze enemies'], ['scare', 'scare ghosts']];
export const SOUNDS: [string, string][] = [['coin', 'coin'], ['boing', 'boing'], ['pop', 'pop'], ['zap', 'zap'], ['win', 'win'], ['oops', 'oops'],
  ['bark', 'bark'], ['swish', 'swish'], ['boom', 'boom'], ['yum', 'yum'], ['chime', 'chime'], ['cash', 'cash register'], ['splash', 'splash']];
// Sounds that are real recordings already in the app (the rest are made in the browser).
export const SOUND_FILES: Record<string, string> = { bark: '/sounds/yoga/bark.mp3', swish: '/sounds/yoga/swish.mp3', boom: '/sounds/yoga/boom.mp3', yum: '/sounds/restaurant/yum.mp3', chime: '/sounds/up-chime.mp3', cash: '/sounds/cash-register.mp3', splash: '/sounds/calm/singular-water-droplet.wav' };
export const ANIMS: [string, string][] = [['', 'no move'], ['bounce', 'bounce'], ['spin', 'spin'], ['pulse', 'grow and shrink'], ['wiggle', 'wiggle'], ['float', 'float'], ['flash', 'flash']];

const rid = () => Math.random().toString(36).slice(2, 9);
export const newId = rid;
const r = (when: string, whenArg: string, whenNum: number, ...actions: [string, string?, number?][]): Rule =>
  ({ id: rid(), when, whenArg, whenNum, actions: actions.map(([d, a, n]) => ({ do: d, arg: a ?? '', num: n ?? 0 })) });

export function starterRules(kind: GameKind): Rule[] {
  switch (kind) {
    case 'platformer': return [
      r('touch', 'coin', 0, ['addScore', '', 1], ['remove'], ['sound', 'coin']),
      r('touch', 'enemy', 0, ['loseLife'], ['sound', 'oops']),
      r('touch', 'flag', 0, ['win']),
    ];
    case 'match3': return [
      r('match', 'any', 0, ['addScore', '', 10], ['sound', 'pop']),
      r('score', '', 300, ['win']),
      r('timeup', '', 0, ['lose']),
    ];
    case 'clicker': return [
      r('tap', 'big', 0, ['addScore', '', 1], ['sound', 'pop']),
      r('tap', 'up1', 0, ['cost', '', 10], ['perTap', '', 1]),
      r('score', '', 1000, ['win']),
    ];
    case 'maze': return [
      r('touch', 'dot', 0, ['addScore', '', 10], ['remove']),
      r('touch', 'ghost', 0, ['loseLife'], ['sound', 'oops'], ['restart']),
      r('allgone', 'dot', 0, ['win']),
    ];
    default: return [];
  }
}

export const DEFAULT_SETTINGS: Settings = { heroSpeed: 5, jumpHeight: 5, gravity: 5, enemySpeed: 3, lives: 3, timer: 0, level: 2, tileColors: 4,
  heroSize: 5, weight: 5, bounce: 0, slippery: 0, doubleJump: 0, coins: 3, enemies: 7, sideView: 0, wrap: 0, thingSize: 5,
  worldWidth: 1, bgScroll: 1, lifeLoss: 1, outOfLives: 0, hearts: 1 };
/** Build Queue 862: a project's settings with the new ones filled in for games made before them. */
export const settingsOf = (p: Pick<GameProject, 'settings'>): Settings => ({ ...DEFAULT_SETTINGS, ...p.settings });

export function newProject(kind: GameKind, name: string, blank = false): GameProject {
  const now = new Date().toISOString();
  const fallback = kind === 'sandbox' ? 'My Game' : blank ? 'My Custom Game' : `My ${KIND_INFO[kind].label}`;
  return {
    id: rid(), name: name.trim() || fallback, kind, createdAt: now, updatedAt: now, step: 'idea',
    design: { blank: blank || kind === 'sandbox', ...(kind === 'sandbox' ? { scene: [] } : {}), title: name.trim() || fallback, hero: kind === 'clicker' ? 'cookie' : kind === 'maze' ? 'ghost' : 'cat', heroColor: '#ffcc33', theme: kind === 'maze' ? 'space' : 'meadow', idea: '', goal: '', style: 'pixel' },
    settings: { ...DEFAULT_SETTINGS, timer: kind === 'match3' ? 90 : 0 },
    rules: blank || kind === 'sandbox' ? [] : starterRules(kind), chat: [], plays: 0, bugsFixed: 0,
  };
}

// Plain words for a rule, for Azalea's messages and the teacher's log.
const lbl = (list: [string, string][], id: string) => list.find(([k]) => k === id)?.[1] ?? id;
export function ruleText(kind: GameKind, rule: Rule): string {
  const t = TRIGGERS.find((x) => x.id === rule.when);
  let head = t?.label ?? rule.when;
  if (t?.arg === 'thing') head += ` ${lbl(THINGS[kind], rule.whenArg)}`;
  if (t?.arg === 'key') head += ` ${lbl(KEYS, rule.whenArg)}`;
  if (t?.num) head += rule.when === 'every' ? ` ${rule.whenNum} seconds` : ` ${rule.whenNum}`;
  const acts = rule.actions.map((a) => actionText(kind, a)).join(', then ');
  return `${head}: ${acts || 'nothing yet'}`;
}
export function actionText(kind: GameKind, a: Action): string {
  const d = ACTIONS.find((x) => x.id === a.do);
  if (!d) return a.do;
  let s = d.label;
  if (d.arg === 'thing') s += ` ${lbl(THINGS[kind], a.arg)}`;
  if (d.arg === 'setting') s += ` ${SETTING_INFO[a.arg as keyof Settings]?.label ?? a.arg}`;
  if (d.arg === 'thingSetting') { const [id, key] = a.arg.split('|'); s += ` the ${lbl(THINGS[kind], id)}'s own ${THING_SETTINGS.find(([k]) => k === key)?.[1] ?? key}`; }
  if (d.arg === 'power') s += ` ${lbl(POWERS, a.arg)}`;
  if (d.arg === 'sound') s += a.arg.startsWith('lib:') ? ` ${decodeURIComponent(a.arg.split('/').pop() ?? '').replace(/\.\w+$/, '').replace(/[-_]+/g, ' ')}` : ` ${lbl(SOUNDS, a.arg)}`;
  if (d.arg === 'text') s += ` "${a.arg}"`;
  if (d.num) s += d.id === 'power' ? ` for ${a.num} seconds` : d.id === 'spawn' ? ` (${a.num})` : d.id === 'setThing' ? ` to ${a.num}` : ` ${a.num}`;
  return s;
}

// Azalea's game check (her rule: Azalea is "in charge of making sure the game is functional, complete"): what a
// finished game still needs, in order. The first unmet item is what she brings up next.
export function gameCheck(p: GameProject): { id: string; ok: boolean; text: string }[] {
  if (p.kind === 'custom') return [
    { id: 'idea', ok: !!p.design.idea, text: 'Say your idea in one sentence' },
    { id: 'goal', ok: !!p.design.goal, text: 'Decide how you win' },
    { id: 'code', ok: !!p.code, text: 'Ask Azalea to build the first version' },
    { id: 'play', ok: p.plays > 0, text: 'Play test it' },
    { id: 'fix', ok: p.bugsFixed > 0 || p.chat.filter((m) => m.from === 'student').length >= 4, text: 'Fix or improve one thing you found' },
  ];
  const acts = p.rules.flatMap((r) => r.actions.map((a) => a.do));
  const has = (w: string) => p.rules.some((r) => r.when === w);
  if (p.kind === 'sandbox') {
    const sc = p.design.scene ?? [];
    return [
      { id: 'idea', ok: !!p.design.idea, text: 'Say your idea in one sentence' },
      { id: 'things', ok: sc.length > 0, text: 'Add the things in your game' },
      { id: 'player', ok: sc.some((t) => t.move === 'player') || has('tap'), text: 'A way for the player to play (a thing the player moves, or something to tap)' },
      { id: 'win', ok: acts.includes('win'), text: 'A rule that wins the game' },
      { id: 'score', ok: acts.includes('addScore'), text: 'A way to earn points (if you want points)' },
      { id: 'play', ok: p.plays > 0, text: 'Play test it' },
    ];
  }
  return [
    { id: 'idea', ok: !!p.design.idea, text: 'Say your idea in one sentence' },
    { id: 'goal', ok: !!p.design.goal, text: 'Decide how you win' },
    { id: 'design', ok: p.design.title !== `My ${KIND_INFO[p.kind].label}` || p.design.theme !== 'meadow' || p.design.hero !== 'cat', text: 'Pick a hero and a world' },
    { id: 'win', ok: acts.includes('win'), text: 'A rule that wins the game' },
    { id: 'challenge', ok: acts.includes('lose') || acts.includes('loseLife') || has('timeup') || p.kind === 'clicker', text: 'Something that makes it hard (danger, a timer, or game over)' },
    { id: 'score', ok: acts.includes('addScore'), text: 'A way to earn points' },
    { id: 'power', ok: acts.includes('power') || acts.includes('perTap') || acts.includes('perSecond'), text: 'A power up or upgrade' },
    { id: 'play', ok: p.plays > 0, text: 'Play test it' },
  ];
}
