// Sky Slap: our own slap game, built from the teacher's Slap Battle build kit (her glove model,
// color textures, slap and oof sounds, and her config numbers). The gloves, badges, islands and
// names here are original to this dashboard.

export type AbilityId =
  | 'zoom' | 'stone' | 'reach' | 'snooze' | 'twin' | 'block' | 'frost' | 'magnet' | 'blink' | 'tall' | 'boing'
  | 'twirl' | 'switch' | 'drill' | 'charge' | 'lucky' | 'fade' | 'rewind' | 'freeze' | 'kaboom' | 'gust'
  | 'harvest' | 'breeze' | 'granite' | 'ding' | 'champ' | 'crown' | 'fx';

export interface Glove {
  id: string;
  name: string;
  price: number; // in slaps; badge gloves are 0 and unlock with their badge
  badge?: string; // the badge that unlocks it
  ability: AbilityId;
  passive: boolean;
  about: string; // one short sentence a student reads
  power: number; // how far a slap sends someone (knockback speed)
  cooldown: number; // seconds between slaps
  reach: number; // meters
  speed: number; // walk speed multiplier
  abilityCooldown: number; // seconds
  texture: string; // file in /games/sky-slap/textures
  tint?: string; // color laid over the texture (badge gloves and Gust have no texture of their own)
  fx?: Fx; // 929: what a new glove's power does
  pat?: Pat; // 929: its drawn pattern texture
  hidden?: Hidden; // 929: found in the world, not bought
  prop?: 'spoon'; // 940: slaps with one of her models instead of a bare glove
}

import { NEW_GLOVES, type Fx, type Pat, type Hidden } from './gloves100';
import { MORE_GLOVES } from './gloves237';
import { GLOVES_30 } from './gloves30';
export type { Fx, Pat, Hidden };

const T = (n: string) => `/games/sky-slap/textures/${n}.jpg`;

export const GLOVES: Glove[] = [
  { id: 'classic', name: 'Classic', price: 0, ability: 'zoom', passive: false, about: 'Zoom: run extra fast for a moment.', power: 30, cooldown: 0.55, reach: 2.6, speed: 1, abilityCooldown: 6, texture: T('classic') },
  { id: 'boulder', name: 'Boulder', price: 15, ability: 'stone', passive: false, about: 'Turn into a rock. Nothing can push you, but you cannot move. Press again to turn back.', power: 34, cooldown: 0.6, reach: 2.6, speed: 0.95, abilityCooldown: 1, texture: T('boulder') },
  { id: 'reacher', name: 'Reacher', price: 25, ability: 'reach', passive: true, about: 'Always on: your arm reaches much farther.', power: 28, cooldown: 0.6, reach: 4.2, speed: 1, abilityCooldown: 0, texture: T('classic'), tint: '#ffe2a8' },
  { id: 'snooze', name: 'Snooze', price: 25, ability: 'snooze', passive: false, about: 'Take a nap. Sleepy you is heavy and hard to push, and you wake up full of zip.', power: 30, cooldown: 0.55, reach: 2.6, speed: 1, abilityCooldown: 9, texture: T('snooze') },
  { id: 'twin', name: 'Twin', price: 40, ability: 'twin', passive: true, about: 'Always on: two gloves. Each slap counts twice and can hit two players.', power: 28, cooldown: 0.6, reach: 2.8, speed: 1, abilityCooldown: 0, texture: T('classic'), tint: '#b8e1ff' },
  { id: 'block', name: 'Block Drop', price: 65, ability: 'block', passive: false, about: 'Drop a big block in front of you. Anyone it lands near gets bumped away.', power: 32, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 5, texture: T('block') },
  { id: 'frost', name: 'Frost', price: 85, ability: 'frost', passive: false, about: 'Throw a snowball. Whoever it hits slows down for a few seconds.', power: 31, cooldown: 0.55, reach: 2.6, speed: 1, abilityCooldown: 4, texture: T('frost') },
  { id: 'magnet', name: 'Magnet', price: 125, ability: 'magnet', passive: true, about: 'Always on: your slaps fling players past you, behind your back.', power: 33, cooldown: 0.6, reach: 3, speed: 1, abilityCooldown: 0, texture: T('magnet') },
  { id: 'blink', name: 'Blink', price: 175, ability: 'blink', passive: false, about: 'Pop forward in a flash. Careful near the edge!', power: 31, cooldown: 0.55, reach: 2.6, speed: 1.05, abilityCooldown: 4, texture: T('blink') },
  { id: 'tall', name: 'Tall Tall', price: 200, ability: 'tall', passive: false, about: 'Grow super tall for a few seconds. Big arms reach far.', power: 33, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 10, texture: T('tall') },
  { id: 'boing', name: 'Boing', price: 250, ability: 'boing', passive: false, about: 'A giant spring jump. Jump to islands with no bridge!', power: 30, cooldown: 0.55, reach: 2.6, speed: 1, abilityCooldown: 5, texture: T('boing') },
  { id: 'twirl', name: 'Twirl', price: 300, ability: 'twirl', passive: false, about: 'Spin around and slap everyone close to you.', power: 30, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 7, texture: T('twirl') },
  { id: 'switch', name: 'Switch', price: 350, ability: 'switch', passive: false, about: 'Trade places with the nearest player.', power: 30, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 8, texture: T('switch') },
  { id: 'drill', name: 'Drill', price: 400, ability: 'drill', passive: false, about: 'Spin forward like a drill and bump everyone in your path.', power: 32, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 7, texture: T('drill') },
  { id: 'charger', name: 'Charger', price: 475, ability: 'charge', passive: true, about: 'Always on: super strong slaps, but they take longer to come back.', power: 52, cooldown: 1.2, reach: 2.8, speed: 0.95, abilityCooldown: 0, texture: T('charger') },
  { id: 'lucky', name: 'Lucky', price: 585, ability: 'lucky', passive: true, about: 'Always on: every slap is a surprise. Tiny tap or giant whack!', power: 32, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 0, texture: T('lucky') },
  { id: 'fade', name: 'Fade', price: 666, ability: 'fade', passive: false, about: 'Go see-through for a few seconds. Bots cannot find you.', power: 30, cooldown: 0.55, reach: 2.6, speed: 1, abilityCooldown: 10, texture: T('fade') },
  { id: 'rewind', name: 'Rewind', price: 795, ability: 'rewind', passive: false, about: 'Press once to drop a marker. Press again to zip back to it.', power: 33, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 3, texture: T('rewind') },
  { id: 'freeze', name: 'Freeze Ray', price: 870, ability: 'freeze', passive: false, about: 'Freeze the nearest player still for a few seconds.', power: 31, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 8, texture: T('freeze') },
  { id: 'kaboom', name: 'Kaboom', price: 925, ability: 'kaboom', passive: false, about: 'A confetti blast that pushes everyone near you far away.', power: 32, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 12, texture: T('kaboom') },
  { id: 'gust', name: 'Gust', price: 975, ability: 'gust', passive: false, about: 'A big wind in front of you blows players back.', power: 32, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 8, texture: T('classic'), tint: '#8fe3d0' },
  // Badge gloves: earned, not bought.
  { id: 'harvest', name: 'Harvest', price: 0, badge: 'golden_pears', ability: 'harvest', passive: false, about: 'Toss a golden pear. Whoever it bonks gets pushed back.', power: 34, cooldown: 0.55, reach: 2.6, speed: 1, abilityCooldown: 4, texture: T('classic'), tint: '#ffd23f' },
  { id: 'breeze', name: 'Breeze', price: 0, badge: 'cloud_hopper', ability: 'breeze', passive: false, about: 'Float gently through the air for a few seconds.', power: 30, cooldown: 0.55, reach: 2.6, speed: 1.05, abilityCooldown: 9, texture: T('classic'), tint: '#d6f0ff' },
  { id: 'granite', name: 'Granite', price: 0, badge: 'rock_steady', ability: 'granite', passive: false, about: 'Be a rock that can still walk slowly for a few seconds.', power: 36, cooldown: 0.6, reach: 2.6, speed: 1, abilityCooldown: 10, texture: T('boulder'), tint: '#9aa3b5' },
  { id: 'ding', name: 'Ding', price: 0, badge: 'bell_ringer', ability: 'ding', passive: false, about: 'Ring a bell. Everyone near you stops still for a moment.', power: 31, cooldown: 0.55, reach: 2.6, speed: 1, abilityCooldown: 9, texture: T('classic'), tint: '#f2c14e' },
  { id: 'champ', name: 'Champ', price: 0, badge: 'ten_in_a_round', ability: 'champ', passive: false, about: 'Power up: for a few seconds every slap is double strength.', power: 34, cooldown: 0.55, reach: 2.7, speed: 1.05, abilityCooldown: 10, texture: T('charger'), tint: '#ff9b6a' },
  { id: 'crown', name: 'Crown', price: 0, badge: 'last_standing', ability: 'crown', passive: false, about: 'A royal dash: zoom forward and bump anyone you pass.', power: 36, cooldown: 0.55, reach: 2.8, speed: 1.05, abilityCooldown: 6, texture: T('classic'), tint: '#c9a2ff' },
  ...NEW_GLOVES,
  ...MORE_GLOVES,
  ...GLOVES_30, // 1000: her 30 new gloves
];
export const glove = (id: string) => GLOVES.find((g) => g.id === id) ?? GLOVES[0];

export interface Badge { id: string; name: string; rule: string; reward?: string }
export const BADGES: Badge[] = [
  { id: 'welcome', name: 'Welcome', rule: 'Play Sky Slap for the first time.' },
  { id: 'first_bump', name: 'First Bump', rule: 'Knock your first bot off an island.' },
  { id: 'snail_spotter', name: 'Snail Spotter', rule: 'Find the little snail hiding on Lighthouse Isle in the Sky Arena.' },
  { id: 'golden_pears', name: 'Golden Pears', rule: 'Collect all 5 golden pears in the Sky Arena in one round.', reward: 'harvest' },
  { id: 'cloud_hopper', name: 'Cloud Hopper', rule: 'Stand on all 7 islands of the Sky Arena in one round.', reward: 'breeze' },
  { id: 'rock_steady', name: 'Rock Steady', rule: 'Block 25 slaps while you are a Boulder rock (adds up across games).', reward: 'granite' },
  { id: 'bell_ringer', name: 'Bell Ringer', rule: 'Slap the big bell on Bell Isle 5 times in one round.', reward: 'ding' },
  { id: 'ten_in_a_round', name: 'Ten in a Round', rule: 'Knock 10 bots off in one round.', reward: 'champ' },
  { id: 'last_standing', name: 'Last One Standing', rule: 'Win the Shrinking Ring.', reward: 'crown' },
  { id: 'collector', name: 'Collector', rule: 'Own 10 gloves.' },
  // 1000: her new badges (Top of the Board and Comeback Kid are counted in one round, since rounds have no time limit)
  { id: 'sky_high', name: 'Sky High', rule: 'Get an Oof while you are up in the air.', reward: 'skydiver' },
  { id: 'teeter_totter', name: 'Teeter Totter', rule: 'Get slapped at an edge 5 times in one round without falling.', reward: 'brink' },
  { id: 'air_time', name: 'Air Time', rule: 'Slap the same bot twice before it lands.', reward: 'juggler' },
  { id: 'speed_slapper', name: 'Speed Slapper', rule: 'Land 20 slaps in 10 seconds.', reward: 'overheat' },
  { id: 'top_board', name: 'Top of the Board', rule: 'Get 20 Oofs in one round.', reward: 'spotlight' },
  { id: 'comeback_kid', name: 'Comeback Kid', rule: 'Fall 3 times in a round, then get 5 Oofs in that same round.', reward: 'underdog' },
];

export type ArenaId = 'sky' | 'space' | 'castle' | 'classic' | 'ring';
export interface Arena { id: ArenaId; name: string; about: string; bots: number; forced?: string }
// 933: only the Sky Arena for now (her words: "reduce all arenas to just the sky arena until we've perfected it").
export const ALL_ARENAS: Arena[] = [
  { id: 'sky', name: 'Sky Arena', about: 'Seven floating islands with bridges, parkour steps, a climbing tower and cannons. Use any glove you own.', bots: 8 },
  { id: 'space', name: 'Space Base', about: 'An orange planet with low gravity. Jump super high, cross the tube bridges, climb the domed towers and crates, and ride the cannons. Use any glove you own.', bots: 8 },
  // 959: her Kenney Castle Kit and Nature Kit (her words: "make a castle arena", "use these for the castle")
  { id: 'castle', name: 'Castle Keep', about: 'A stone castle on a floating island. Climb the stairs to walk the walls, ride the pad up the tall tower and fire its cannon, cross the bridge to the hexagon tower, and climb the steps to the spinning island. Use any glove you own.', bots: 8 },
  { id: 'classic', name: 'Classic Island', about: 'One round island. Everyone uses the Classic glove.', bots: 4, forced: 'classic' },
  { id: 'ring', name: 'Shrinking Ring', about: 'The outer rings drop away one by one. Be the last one standing! Classic glove only.', bots: 6, forced: 'classic' },
];
// 932: the Space Base is back on the list as a second arena (her words: "add a space arena to the slap battle as option").
export const ARENAS: Arena[] = ALL_ARENAS.filter((a) => a.id === 'sky' || a.id === 'space' || a.id === 'castle');
/** Arenas where everyone may use any glove they own (the rest use the Classic glove). */
export const freeGloves = (a: ArenaId) => a === 'sky' || a === 'space' || a === 'castle';

// From her kit's config.json (starting values).
export type BotLevel = 'gentle' | 'normal' | 'tough';
export const BOT_LEVELS: Record<BotLevel, { label: string; speed: number; slapPower: number; targetsStudent: number }> = {
  gentle: { label: 'Gentle', speed: 0.6, slapPower: 0.6, targetsStudent: 0.15 },
  normal: { label: 'Normal', speed: 0.85, slapPower: 0.85, targetsStudent: 0.35 },
  tough: { label: 'Tough', speed: 1.0, slapPower: 1.0, targetsStudent: 0.5 },
};
export const CONFIG = {
  roundSeconds: [60, 90, 120] as const,
  defaultRound: 90,
  impulseSeconds: 0.22,
  ragdollSeconds: 1.0,
  resumeGraceSeconds: 2,
  idlePauseSeconds: 30,
  slapsPerHit: 1,
  slapsPerBump: 5,
};

export const BOT_NAMES = ['Pip', 'Moss', 'Juniper', 'Taco', 'Biscuit', 'Nova', 'Pickle', 'Ziggy', 'Waffles', 'Echo'];
export const BOT_COLORS = ['#ff7a59', '#5bb8ff', '#7ad36b', '#c58bff', '#ffcf4a', '#ff8fc7', '#4fd1c5', '#f0a35e', '#9aa6ff', '#e86a6a'];

export const CREDITS = [
  '3D glove: "White glove" by Cecile Amstad (sketchfab.com), CC BY 4.0. Resized, re-unwrapped and retextured.',
  'Slap sound: "slap.mp3" by GEROGLP (freesound.org/s/172490), CC BY 3.0. Trimmed and level matched.',
  'Oof sound: "Man oof.wav" by xtrgamr (freesound.org/s/257780), CC BY 4.0. Level matched.',
  'Heavy slap: "kung fu punch.aif" by nextmaking (freesound.org/s/86019), Sampling+ 1.0. Trimmed and level matched.',
  'CC0 sounds, with thanks: Firecat_the_potato_YT, MootMcnoodles, Rodzuz, unfa, fotoshop and LucyTheDev on freesound.org.',
  'Glove textures and the sound set were put together by your teacher.',
  'Spoon by MilkAndBanana, Flying saucer, Space station and Space rover by Poly by Google, Solar system and Asteroids by Jarlan Perez (poly.pizza), CC BY. Santa hat by Joe Dorman.',
  'Castle Keep: Castle Kit and Nature Kit by Kenney (kenney.nl), CC0.',
  'The 100 newer gloves, their patterns, and the island friends and things (the dog, mailbox, beehive, snowman, cannon, picnic table and shed) were made for Sky Slap.',
];
