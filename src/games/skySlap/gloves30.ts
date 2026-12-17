import type { Glove } from './data';
import { make, pat, type Fx, type Hidden, type Mod, type PatKind, type Trick } from './gloves100';

// Build Queue 1000 (teacher 2026-12-17, her PDF "Sky Slap: glove review and 30 new gloves", her words: "using only
// assets that we currently have, make what you can and adjust the others so i dont have to add any more").
// 30 gloves, each a power the catalog did not have yet (delayed, between bots, where you stand, a gauge you manage,
// the whole arena, props anyone can use, the other player's power). Stats are hers. Every one is drawn from shapes the
// game already makes (patterns, rings, discs, puffs), so nothing new had to be added. Gloves that needed a new world
// spot or a new boss are found another way.
// Build Queue 1001 (her words: "These additional 30 gloves need to be actually mysterious ... only after certain periods of
// time ... rare ... No more than one of the mysterious gloves should pop up within a round ... require a variety of
// actions"): all 30 are mystery gloves. The shop shows a question mark and no details until one is found. Each needs a
// total play time (30 minutes up to about 14 hours of Sky Slap) and its own action in one round; then it only has a
// small chance to appear, never more than one a round, and never within 20 minutes of play of the last one found.

const T = (how: Trick): Fx => ({ k: 'trick', how });
const X = (mod: Mod): Fx => ({ k: 'passive', mod });
type S = { power: number; cooldown: number; reach: number; speed: number };
const st = (power: number, cooldown: number, reach: number, speed: number): S => ({ power, cooldown, reach, speed });
type R = [id: string, name: string, fx: Fx, cd: number, base: string, accent: string, kind: PatKind, about: string, stats: S];
const g = ([id, name, fx, cd, base, accent, kind, about, s]: R, price: number, extra: Partial<Glove> = {}, hidden?: Hidden): Glove =>
  make([id, name, fx, cd, pat(base, accent, kind), about, { ...s, ...extra }], price, hidden);

export const GLOVES_30: Glove[] = [
  g(['tipjar', 'Tip Jar', X('tipjar'), 0, '#ffd23f', '#3f9a4a', 'dots', 'Always on: weak slaps, but every slap you land earns double slaps toward new gloves.', st(24, 0.58, 2.6, 1)], 0, {}, { how: 'mystery', n: 30 * 60, act: 'oof', k: 8, hint: '' }),
  g(['dowser', 'Dowser', T('dowser'), 15, '#c9a26b', '#3a7bd5', 'rings', 'Your glove points to the closest hidden treasure chest or secret glove, and you can see every bot for 5 seconds.', st(28, 0.58, 2.7, 1.08)], 0, {}, { how: 'mystery', n: 45 * 60, act: 'jump', k: 25, hint: '' }),
  g(['lighttrail', 'Light Trail', T('lighttrail'), 10, '#1d2238', '#5bf0ff', 'bolts', 'Run for 5 seconds leaving a glowing wall behind you. Bots that hit it bounce off.', st(28, 0.58, 2.6, 1.1)], 0, {}, { how: 'mystery', n: 90 * 60, act: 'hit', k: 30, hint: '' }),
  g(['yoyo', 'Yo-Yo', T('yoyo'), 10, '#ff5a3c', '#ffffff', 'swirl', 'For 8 seconds, bots you slap fly out on a string and snap back to you for another slap.', st(30, 0.58, 3, 1)], 0, {}, { how: 'mystery', n: 75 * 60, act: 'prop', k: 5, hint: '' }),
  g(['pinball', 'Pinball', X('pinball'), 0, '#c58bff', '#ffd23f', 'stars', 'Always on: bots you slap bounce off other bots, a little faster each bounce.', st(28, 0.6, 2.7, 1.02)], 0, {}, { how: 'mystery', n: 130 * 60, act: 'cannon', k: 2, hint: '' }),
  g(['plusminus', 'Plus Minus', T('plusminus'), 2, '#e53935', '#3a7bd5', 'checks', 'Switch your glove between plus and minus. Bots you slap get your sign. Same signs push apart, opposite signs snap together.', st(32, 0.58, 2.7, 1.04)], 0, {}, { how: 'mystery', n: 110 * 60, act: 'island', k: 4, hint: '' }),
  g(['buddycuffs', 'Buddy Cuffs', T('cuffs'), 10, '#9aa3b5', '#ffd23f', 'rings', 'Cuff the two closest bots together. Slap one and the other gets yanked along.', st(31, 0.58, 2.7, 1.02)], 0, {}, { how: 'mystery', n: 170 * 60, act: 'streak', k: 5, hint: '' }),
  g(['undo', 'Undo', T('undo'), 10, '#5b7fe0', '#ffffff', 'waves', 'Send the closest bot back to where it stood 3 seconds ago.', st(30, 0.58, 2.7, 1.03)], 0, {}, { how: 'mystery', n: 150 * 60, act: 'airoof', k: 1, hint: '' }),
  g(['turf', 'Turf', T('turf'), 7, '#7ad36b', '#ff6fa3', 'drops', 'Paint a big splat of your color. On it you run faster and slap harder, and bots slow down. Up to 3 splats at once.', st(30, 0.58, 2.7, 1.04)], 0, {}, { how: 'mystery', n: 60 * 60, act: 'power', k: 6, hint: '' }),
  g(['ticktock', 'Tick Tock', T('ticktock'), 12, '#f2c14e', '#1d2238', 'grid', 'For 6 seconds your slaps do not push. They wind a clock on the bot. When time is up, every push goes off at once.', st(31, 0.58, 2.7, 1)], 0, {}, { how: 'mystery', n: 215 * 60, act: 'chest', k: 1, hint: '' }),
  g(['bodyguard', 'Bodyguard', T('bodyguard'), 16, '#1d2238', '#c9d2e3', 'diamonds', 'For 12 seconds nothing can slap you from behind or from the sides. Slaps from the front still land.', st(31, 0.58, 2.7, 1)], 0, {}, { how: 'mystery', n: 265 * 60, act: 'oof', k: 12, hint: '' }),
  g(['siphon', 'Siphon', X('siphon'), 0, '#3f9a4a', '#c58bff', 'swirl', 'Always on: each slap steals a little weight. You get heavier and the bot gets lighter. It resets when you fall.', st(30, 0.6, 2.6, 0.98)], 0, {}, { how: 'mystery', n: 190 * 60, act: 'bell', k: 3, hint: '' }),
  g(['hourglass', 'Hourglass', X('hourglass'), 0, '#f2c14e', '#7a5233', 'triangles', "Always on: each slap adds 2 seconds to that player's power cooldown.", st(30, 0.58, 2.7, 1)], 0, {}, { how: 'mystery', n: 240 * 60, act: 'pear', k: 3, hint: '' }),
  g(['upside', 'Upside', T('upside'), 13, '#bfe8ff', '#5b7fe0', 'clouds', 'Throw a gravity bubble. Bots in it fall up, then drop when it pops.', st(30, 0.58, 2.6, 1.02)], 0, {}, { how: 'mystery', n: 290 * 60, act: 'jump', k: 40, hint: '' }),
  g(['replay', 'Replay', T('replay'), 14, '#e53935', '#1d2238', 'stripes', 'Replay every slap you landed in the last 5 seconds, all at once, slaps and all.', st(32, 0.58, 2.7, 1)], 0, {}, { how: 'mystery', n: 320 * 60, act: 'power', k: 10, hint: '' }),
  g(['crumble', 'Crumble', T('crumble'), 12, '#a0683a', '#5a3a1e', 'bricks', 'Crack the ground under the closest bot. 2 seconds later it falls away. It grows back.', st(32, 0.58, 2.6, 0.97)], 0, {}, { how: 'mystery', n: 410 * 60, act: 'island', k: 5, hint: '' }),
  g(['stickyfingers', 'Sticky Fingers', T('sticky'), 12, '#ff6fa3', '#ffd23f', 'hearts', "Your next slap steals that player's glove power. Tap again to use it once.", st(33, 0.58, 2.7, 1.05)], 0, {}, { how: 'mystery', n: 505 * 60, act: 'airoof', k: 2, hint: '' }),
  g(['dojo', 'Dojo', T('dojo'), 5, '#ffffff', '#e53935', 'waves', 'The power matches your last move: after a jump, slam down; after running, slide kick; after a slap, uppercut.', st(34, 0.58, 2.7, 1.05)], 0, {}, { how: 'mystery', n: 540 * 60, act: 'bell', k: 5, hint: '' }),
  g(['skydiver', 'Skydiver', X('skydiver'), 0, '#5bb8ff', '#ffffff', 'clouds', 'Always on: the higher you are when you slap, the harder it hits.', st(30, 0.58, 2.7, 1.04)], 0, {}, { how: 'mystery', n: 350 * 60, act: 'hit', k: 45, hint: '' }),
  g(['brink', 'Brink', X('brink'), 0, '#8a8f98', '#ff9f1c', 'zigzag', 'Always on: near an edge you plant your feet. You are hard to push and your slaps hit harder.', st(31, 0.6, 2.6, 0.97)], 0, {}, { how: 'mystery', n: 440 * 60, act: 'cannon', k: 3, hint: '' }),
  g(['juggler', 'Juggler', X('juggler'), 0, '#ff9f1c', '#3a4fb0', 'dots', 'Always on: slaps pop bots up a little. Slap them again before they land for a combo that keeps growing.', st(27, 0.5, 2.7, 1.06)], 0, {}, { how: 'mystery', n: 380 * 60, act: 'prop', k: 8, hint: '' }),
  g(['overheat', 'Overheat', X('overheat'), 0, '#c0533a', '#ffd23f', 'flames', 'Always on: almost no slap cooldown, but each slap heats your glove. Too hot and you cannot slap for 3 seconds.', st(25, 0.2, 2.5, 1)], 0, {}, { how: 'mystery', n: 470 * 60, act: 'streak', k: 8, hint: '' }),
  g(['spotlight', 'Spotlight', T('spotlight'), 18, '#fff6a8', '#1d2238', 'rings', "Shine a spotlight on whoever has the most Oofs in a row. For 10 seconds, everyone's slaps on them are 50% stronger.", st(32, 0.58, 2.7, 1)], 0, {}, { how: 'mystery', n: 575 * 60, act: 'oof', k: 16, hint: '' }),
  g(['underdog', 'Underdog', X('underdog'), 0, '#a9744f', '#ffe0bd', 'camo', 'Always on: every time you fall this round, your slaps get harder, up to 40 power.', st(26, 0.58, 2.7, 1.04)], 0, {}, { how: 'mystery', n: 610 * 60, act: 'power', k: 14, hint: '' }),
  g(['ramp', 'Ramp', T('ramp'), 9, '#40465a', '#ffd23f', 'stripes', 'Drop a launch ramp. Anyone who runs over it flies far, you included.', st(30, 0.58, 2.6, 1)], 0, {}, { how: 'mystery', n: 650 * 60, act: 'chest', k: 2, hint: '' }),
  g(['sprout', 'Sprout', T('sprout'), 25, '#7ad36b', '#7a5233', 'leaves', 'Plant a seed. It grows into a little tree that bonks bots that come close for 25 seconds.', st(28, 0.58, 2.6, 1)], 0, {}, { how: 'mystery', n: 690 * 60, act: 'pear', k: 5, hint: '' }),
  g(['raindance', 'Rain Dance', T('raindance'), 20, '#5b7fe0', '#bfe8ff', 'drops', 'Rain falls on the whole arena for 8 seconds. Everyone slides on the wet grass except you.', st(30, 0.58, 2.7, 1)], 0, {}, { how: 'mystery', n: 770 * 60, act: 'hit', k: 60, hint: '' }),
  g(['paperplane', 'Paper Plane', T('paperplane'), 10, '#ffffff', '#5bb8ff', 'triangles', 'Glide forward like a paper plane, far across the sky.', st(29, 0.58, 2.7, 1.02)], 0, {}, { how: 'mystery', n: 730 * 60, act: 'jump', k: 60, hint: '' }),
  g(['eclipse', 'Eclipse', T('eclipse'), 22, '#1d2238', '#ffd23f', 'galaxy', 'The whole arena goes dark for 6 seconds. Every bot gets lost in the dark, but you can see fine.', st(31, 0.58, 2.6, 1.02)], 0, {}, { how: 'mystery', n: 810 * 60, act: 'streak', k: 12, hint: '' }),
  g(['tickinghat', 'Ticking Hat', T('tickinghat'), 15, '#ff6fa3', '#ffd23f', 'confetti', 'Plop a ticking party hat on the closest bot. Whoever the wearer slaps gets the hat. At zero, the wearer launches into the sky.', st(30, 0.58, 2.7, 1.05)], 0, {}, { how: 'mystery', n: 850 * 60, act: 'oof', k: 20, hint: '' }),
];
