import type { Glove } from './data';

// Build Queue 929 (2026-12-15): 100 more Sky Slap gloves. Each has its own name, its own drawn pattern
// texture (made in the game, see patternTexture in engine.ts) and its own power. 75 are in the shop; 25 are
// hidden and turn up in the world: after minutes of play, after Oofs, from shaken trees, or from the island
// friends and things (the dog gives the leash glove).

export type Status = 'ink' | 'freeze' | 'ice' | 'stone' | 'dance' | 'flip' | 'disarm' | 'bubble' | 'float' | 'rocket' | 'leash' | 'swing' | 'stick' | 'slow' | 'zap' | 'lift' | 'tiny' | 'doll' | 'carry';
export type Buff = 'drift' | 'speed' | 'chunky' | 'gold' | 'lowgrav' | 'invis' | 'shield' | 'mirror' | 'parry' | 'phase' | 'wisp' | 'jet' | 'hide' | 'ball' | 'pogo' | 'ride' | 'ufo' | 'golem' | 'titan' | 'megarock' | 'mower' | 'orbit' | 'save' | 'spy' | 'homer' | 'power';
export type Thing = 'wall' | 'fort' | 'pushwall' | 'turret' | 'belt' | 'oil' | 'tacks' | 'trap' | 'glue' | 'spikes' | 'hole' | 'twister' | 'platform' | 'portal' | 'table' | 'mine' | 'meteor';
export type Shape = 'robbot' | 'santahat' | 'ball' | 'ice' | 'boomerang' | 'bomb' | 'barrel' | 'car' | 'bus' | 'snow' | 'coconut' | 'beach' | 'crystal' | 'ink' | 'bubble' | 'cannon';
export type Mod = 'patience' | 'streak' | 'combo' | 'kinetic' | 'dodge' | 'mark' | 'rage' | 'rogue'
  // 1000: her 30 new gloves (always on)
  | 'tipjar' | 'pinball' | 'siphon' | 'hourglass' | 'skydiver' | 'brink' | 'juggler' | 'overheat' | 'underdog';
// 1000: her 30 new gloves (tap to use), each its own new power in engine.ts (trick)
export type Trick = 'dowser' | 'lighttrail' | 'yoyo' | 'plusminus' | 'cuffs' | 'undo' | 'turf' | 'ticktock' | 'bodyguard' | 'upside' | 'replay'
  | 'crumble' | 'sticky' | 'dojo' | 'spotlight' | 'ramp' | 'sprout' | 'raindance' | 'paperplane' | 'eclipse' | 'tickinghat';
export type Fx =
  | { k: 'throw'; shape: Shape; color: string; speed: number; power: number; size?: number; drop?: number; back?: boolean; grow?: boolean; blast?: number; roll?: boolean; bounce?: boolean; status?: Status; time?: number; count?: number; fuse?: number }
  | { k: 'place'; thing: Thing; color: string; time: number }
  | { k: 'self'; buff: Buff; time: number; n?: number; pick?: Buff[]; as?: 'mailbox' | 'bush' | 'copy' }
  | { k: 'aim'; status: Status; time: number; range: number; power?: number; bolt?: boolean }
  | { k: 'burst'; cone?: boolean; r: number; power: number; up?: number; status?: Status; time?: number; pull?: boolean; chain?: number }
  | { k: 'summon'; who: 'decoy' | 'buddy' | 'bot' | 'zombie' | 'bees'; n: number; time: number }
  | { k: 'move'; how: 'behind' | 'pounce' | 'grapple' | 'superjump' | 'moonslam' | 'roll' | 'grab' | 'pocket' | 'jockey' | 'ping' }
  | { k: 'passive'; mod: Mod }
  | { k: 'trick'; how: Trick };

export type PatKind = 'stripes' | 'dots' | 'stars' | 'checks' | 'zigzag' | 'waves' | 'scales' | 'bolts' | 'hearts' | 'bricks' | 'grid' | 'camo' | 'flames' | 'leaves' | 'diamonds' | 'plaid' | 'galaxy' | 'wood' | 'swirl' | 'rings' | 'confetti' | 'triangles' | 'drops' | 'clouds' | 'gems';
export interface Pat { base: string; accent: string; kind: PatKind; accent2?: string }

export type HiddenHow = 'mystery' | 'time' | 'oofs' | 'streak' | 'tree' | 'cherry' | 'palm' | 'dog' | 'mailbox' | 'hive' | 'snowman' | 'cannon' | 'table' | 'shed' | 'chest' | 'star' | 'flag' | 'target' | 'rob';
// 1001: a mystery glove (how 'mystery') needs n seconds of Sky Slap in all, then act done k times in one round
export type MysteryAct = 'oof' | 'jump' | 'power' | 'cannon' | 'prop' | 'island' | 'hit' | 'airoof' | 'bell' | 'streak' | 'chest' | 'pear';
export interface Hidden { how: HiddenHow; n?: number; hint: string; at?: string; act?: MysteryAct; k?: number }

export const pat = (base: string, accent: string, kind: PatKind, accent2?: string): Pat => ({ base, accent, kind, accent2 });

export type Row = [id: string, name: string, fx: Fx, cd: number, pat: Pat, about: string, extra?: Partial<Glove>];
// 968: each glove gets its own small mix of Power, Speed and Reach (fixed from its id), so the shop filters mean something
const roll = (id: string, salt: number) => { let h = 2166136261 ^ salt; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
export const make = ([id, name, fx, cd, p, about, extra]: Row, price: number, hidden?: Hidden): Glove => ({
  id, name, price, ability: 'fx', passive: fx.k === 'passive', about,
  power: 26 + Math.round(roll(id, 1) * 14), cooldown: 0.58, reach: Math.round((2.4 + roll(id, 2) * 0.6) * 10) / 10, speed: Math.round((0.9 + roll(id, 3) * 0.25) * 100) / 100,
  abilityCooldown: fx.k === 'passive' ? 0 : cd, texture: '', fx, pat: p, hidden, ...extra,
});

// The 75 shop gloves, cheapest first.
const SHOP: Row[] = [
  ['turbo', 'Turbo', { k: 'self', buff: 'speed', time: 2.5, n: 2.1 }, 7, pat('#ff5a3c', '#ffd23f', 'stripes'), 'Run super fast for a few seconds.'],
  ['bricky', 'Bricky', { k: 'place', thing: 'wall', color: '#c0533a', time: 7 }, 7, pat('#c0533a', '#f3d6c7', 'bricks'), 'Build a brick wall in front of you to hide behind.'],
  ['guard', 'Guard', { k: 'self', buff: 'shield', time: 5 }, 9, pat('#5b7fe0', '#dfe8ff', 'diamonds'), 'Hold up a shield. Slaps from the front bounce off.'],
  ['inky', 'Inky', { k: 'throw', shape: 'ink', color: '#3b2a7a', speed: 22, power: 12, status: 'ink', time: 3 }, 6, pat('#2a1f4f', '#8b5cf6', 'drops'), 'Throw an ink blob. Bots it hits get mixed up for a moment.'],
  ['beachy', 'Beachy', { k: 'throw', shape: 'beach', color: '#ff6fa3', speed: 16, power: 30, size: 0.8, drop: 10, bounce: true }, 4, pat('#fff6e0', '#ff6fa3', 'stripes', '#5bb8ff'), 'Toss a big bouncy beach ball.'],
  ['slick', 'Slick', { k: 'place', thing: 'oil', color: '#2c2c3a', time: 8 }, 8, pat('#30304a', '#7a7aa8', 'swirl'), 'Spill a slippery puddle. Anyone on it slides around.'],
  ['tacky', 'Tacky', { k: 'place', thing: 'tacks', color: '#c9ced8', time: 10 }, 8, pat('#e8ecf2', '#5a6480', 'triangles'), 'Scatter tacks. Anyone who steps on them hops and trips.'],
  ['blip', 'Blip', { k: 'self', buff: 'phase', time: 1.6 }, 4, pat('#b8f2ff', '#3ab0d0', 'rings'), 'Blip out for a moment. Slaps go right through you.'],
  ['spring', 'Launch Coil', { k: 'move', how: 'superjump' }, 6, pat('#9aa3b5', '#ffd23f', 'zigzag'), 'A giant coil jump. Land to make a little shock wave.'],
  ['rollway', 'Rollway', { k: 'place', thing: 'belt', color: '#40465a', time: 8 }, 8, pat('#40465a', '#ffd23f', 'stripes'), 'Lay a moving belt. It carries anyone who stands on it.'],
  ['party', 'Party Balloon', { k: 'aim', status: 'float', time: 2.6, range: 10 }, 9, pat('#ff8fc7', '#ffffff', 'dots'), 'Tie balloons to a bot so it floats up and drifts away.'],
  ['shover', 'Shover', { k: 'place', thing: 'pushwall', color: '#7a9cff', time: 1.6 }, 7, pat('#7a9cff', '#1f3a8a', 'grid'), 'A wall slides out from you and shoves everyone in its way.'],
  ['bonk', 'Bonk', { k: 'aim', status: 'tiny', time: 5, range: 6 }, 8, pat('#ffb347', '#7a4b00', 'checks'), 'Bonk the closest bot. It shrinks and gets easy to push.'],
  ['bubbly', 'Bubbly', { k: 'throw', shape: 'bubble', color: '#bfe8ff', speed: 14, power: 0, size: 0.6, status: 'bubble', time: 3 }, 8, pat('#d9f3ff', '#8fd3ff', 'rings'), 'Blow a bubble. Whoever it catches floats inside it.'],
  ['tumble', 'Tumble', { k: 'move', how: 'roll' }, 4, pat('#7ad36b', '#2f6b2a', 'zigzag'), 'Do a quick roll forward. Nothing can slap you mid roll.'],
  ['crystal', 'Crystal', { k: 'throw', shape: 'crystal', color: '#a8f0ff', speed: 26, power: 14, size: 0.3, status: 'slow', time: 3, count: 3 }, 6, pat('#5fd0f0', '#e8fbff', 'gems'), 'Throw three crystal shards. Hits make bots slow.'],
  ['barrel', 'Barrel Roll', { k: 'throw', shape: 'barrel', color: '#a0683a', speed: 15, power: 40, size: 0.7, roll: true }, 7, pat('#a0683a', '#5a3a1e', 'wood'), 'Roll a barrel along the ground. It bowls bots over.'],
  ['ping', 'Ping', { k: 'move', how: 'ping' }, 6, pat('#ffffff', '#ff5a3c', 'dots'), 'Turn into a ball and zoom forward, bonking everyone you pass.'],
  ['lookalike', 'Lookalike', { k: 'summon', who: 'decoy', n: 1, time: 7 }, 10, pat('#3a4fb0', '#ffd23f', 'triangles'), 'Leave a copy of yourself. Bots slap the copy instead of you.'],
  ['bounceback', 'Bounce Back', { k: 'self', buff: 'mirror', time: 2.5 }, 9, pat('#e0e0ff', '#7a5cff', 'swirl'), 'For a moment, slaps bounce back at whoever slapped you.'],
  ['springy', 'Springy', { k: 'self', buff: 'pogo', time: 5 }, 10, pat('#ffd23f', '#ff5a3c', 'zigzag'), 'Hop on a pogo stick. Every landing bumps bots near you.'],
  ['butterfingers', 'Butterfingers', { k: 'aim', status: 'disarm', time: 4, range: 9 }, 9, pat('#fff1a8', '#d9a400', 'drops'), 'Make the closest bot drop its glove. It cannot slap for a bit.'],
  ['topsy', 'Topsy', { k: 'aim', status: 'flip', time: 4, range: 10 }, 9, pat('#c58bff', '#ffd23f', 'swirl'), 'Flip a bot upside down in its head. It walks the wrong way.'],
  ['disco', 'Disco', { k: 'burst', r: 6, power: 0, status: 'dance', time: 3 }, 11, pat('#1d2238', '#ff6fa3', 'confetti', '#5bb8ff'), 'Start a dance party. Bots near you have to dance.'],
  ['rumble', 'Rumble', { k: 'burst', r: 8, power: 18, up: 10, status: 'slow', time: 1.5 }, 9, pat('#a9744f', '#6b4a2b', 'camo'), 'Shake the ground. Bots near you hop and stumble.'],
  ['lobber', 'Lobber', { k: 'throw', shape: 'bomb', color: '#3a3f4f', speed: 13, power: 48, drop: 14, blast: 3.5, fuse: 1.2 }, 8, pat('#4a5a3a', '#9ab06a', 'camo'), 'Lob a bouncy boom ball. It pops and blows bots back.'],
  ['grapple', 'Grapple', { k: 'move', how: 'grapple' }, 6, pat('#6b4a2b', '#e9d8a6', 'plaid'), 'Shoot a hook at the ground ahead and zip to it.'],
  ['wisp', 'Wisp', { k: 'self', buff: 'wisp', time: 4 }, 11, pat('#e8f0ff', '#9aa6ff', 'clouds'), 'Turn into a wisp. Bots cannot see you and slaps pass through.'],
  ['rocketpack', 'Rocket Pack', { k: 'aim', status: 'rocket', time: 1.2, range: 6 }, 10, pat('#ff5a3c', '#ffd23f', 'flames'), 'Stick a little rocket on a bot and watch it zoom off.'],
  ['bushbuddy', 'Bush Buddy', { k: 'self', buff: 'hide', time: 6, as: 'bush' }, 10, pat('#3f9a4a', '#7ad36b', 'leaves'), 'Turn into a bush. Bots walk right past you.'],
  ['gadgeteer', 'Gadgeteer', { k: 'place', thing: 'turret', color: '#9aa3b5', time: 7 }, 12, pat('#9aa3b5', '#ff9f1c', 'grid'), 'Build a little slap turret that bonks bots near it.'],
  ['sneakstep', 'Sneak Step', { k: 'move', how: 'behind' }, 8, pat('#2a2f45', '#5bb8ff', 'diamonds'), 'Pop up behind the closest bot and slap it.'],
  ['pounce', 'Pounce', { k: 'move', how: 'pounce' }, 7, pat('#f0a35e', '#5a3a1e', 'camo'), 'Leap at the closest bot and slap it on landing.'],
  ['copycat', 'Copycat', { k: 'self', buff: 'hide', time: 6, as: 'copy' }, 10, pat('#ff8fc7', '#3a4fb0', 'checks'), 'Dress up like a bot. The other bots leave you alone.'],
  ['tickle', 'Tickle Doll', { k: 'aim', status: 'doll', time: 6, range: 12 }, 11, pat('#ffd9b8', '#c0533a', 'plaid'), 'Make a doll of a bot. Every slap you swing bumps that bot too.'],
  ['flash', 'Flash', { k: 'burst', cone: true, r: 11, power: 0, status: 'freeze', time: 2 }, 11, pat('#1d2238', '#ffffff', 'stars'), 'Snap a photo. The flash freezes bots in front of you.'],
  ['tinkerbots', 'Tinker Bots', { k: 'summon', who: 'bot', n: 3, time: 8 }, 13, pat('#c9ced8', '#ff5a3c', 'grid'), 'Wind up your gears: your slaps hit super hard for a while.'],
  ['twister', 'Twister', { k: 'place', thing: 'twister', color: '#cfe6f5', time: 4 }, 11, pat('#cfe6f5', '#6b8fb0', 'swirl'), 'Send a little twister forward. It spins bots and tosses them.'],
  ['rockspike', 'Rock Spike', { k: 'place', thing: 'spikes', color: '#8a8f98', time: 3 }, 8, pat('#8a8f98', '#4a4f58', 'triangles'), 'Make rocks shoot up under the closest bot.'],
  ['uplift', 'Up Lift', { k: 'burst', r: 7, power: 0, status: 'lift', time: 2.2 }, 11, pat('#d6c8ff', '#5b3fd0', 'rings'), 'Lift every bot near you up into the air.'],
  ['octo', 'Octo Grab', { k: 'burst', r: 8, power: 0, pull: true, status: 'leash', time: 0.9 }, 10, pat('#c058a8', '#ffb3e0', 'dots'), 'Tentacles reach out and pull bots close to you.'],
  ['yank', 'Yank', { k: 'burst', cone: true, r: 10, power: 0, pull: true, status: 'leash', time: 1 }, 9, pat('#5b3fd0', '#ffffff', 'stripes'), 'Grab the space in front of you and yank bots in.'],
  ['lasso', 'Lasso', { k: 'aim', status: 'swing', time: 1.2, range: 8 }, 9, pat('#c9a26b', '#6b4a2b', 'wood'), 'Lasso a bot, swing it around, and let it fly.'],
  ['grabby', 'Grabby', { k: 'move', how: 'grab' }, 9, pat('#ffcf4a', '#c0533a', 'checks'), 'Snatch the closest bot and toss it away.'],
  ['pocket', 'Pocket', { k: 'move', how: 'pocket' }, 10, pat('#4fd1c5', '#1d6b63', 'plaid'), 'Snatch the closest bot and fling it far.'],
  ['piggyback', 'Piggyback', { k: 'move', how: 'jockey' }, 12, pat('#ff9b6a', '#ffffff', 'hearts'), 'Hop on a bot and steer it where you want. Watch out for edges!'],
  ['safety', 'Safety Net', { k: 'self', buff: 'save', time: 15 }, 20, pat('#ffffff', '#ff6fa3', 'grid'), 'If you fall in the next 15 seconds, a net bounces you back.'],
  ['slugger', 'Slugger', { k: 'self', buff: 'homer', time: 4 }, 7, pat('#e9d8a6', '#a0683a', 'wood'), 'Wind up a big swing. Your next slap sends a bot flying.'],
  ['gilded', 'Gilded', { k: 'self', buff: 'gold', time: 5 }, 12, pat('#ffd23f', '#b07a00', 'gems'), 'Turn to gold. Nothing pushes you, and your slaps hit harder.'],
  ['chonk', 'Chonk', { k: 'self', buff: 'chunky', time: 6 }, 11, pat('#ffb3a7', '#c0533a', 'dots'), 'Get big and heavy. Slaps barely move you.'],
  ['jetpack', 'Jet Pack', { k: 'self', buff: 'jet', time: 3.5 }, 10, pat('#9aa3b5', '#ff5a3c', 'flames'), 'Fly with a jet pack. Cross the sky between islands!'],
  ['orbit', 'Orbit', { k: 'self', buff: 'orbit', time: 6 }, 11, pat('#1d2238', '#5bb8ff', 'galaxy'), 'Three little moons circle you and bump bots away.'],
  ['hamster', 'Hamster Ball', { k: 'self', buff: 'ball', time: 6 }, 11, pat('#e0f4ff', '#ffb347', 'rings'), 'Roll around inside a ball and bowl bots over.'],
  ['builder', 'Builder', { k: 'place', thing: 'platform', color: '#c9a26b', time: 10 }, 3, pat('#c9a26b', '#6b4a2b', 'bricks'), 'Build a floor in front of you. Make your own bridge!'],
  ['warp', 'Warp Hole', { k: 'place', thing: 'portal', color: '#8b5cf6', time: 10 }, 12, pat('#2a1f4f', '#c58bff', 'swirl'), 'Open two portals: one here and one far ahead. Step in to warp.'],
  ['snare', 'Snare', { k: 'place', thing: 'trap', color: '#e9d8a6', time: 15 }, 8, pat('#e9d8a6', '#6b4a2b', 'grid'), 'Set a sticky snare. The first bot to step in gets stuck.'],
  ['fusebox', 'Fuse Box', { k: 'place', thing: 'mine', color: '#e53935', time: 8 }, 9, pat('#e53935', '#ffd23f', 'bolts'), 'Drop a pop box. It bursts when a bot walks by.'],
  ['fort', 'Fort Up', { k: 'place', thing: 'fort', color: '#a0683a', time: 6 }, 13, pat('#a0683a', '#e9d8a6', 'bricks'), 'Build four little walls around you.'],
  ['zoomcar', 'Zoom Car', { k: 'throw', shape: 'car', color: '#e53935', speed: 22, power: 42, size: 0.6, roll: true }, 9, pat('#e53935', '#ffffff', 'checks'), 'Send a toy car zooming along the ground into bots.'],
  ['sparkchain', 'Spark Chain', { k: 'burst', r: 9, power: 26, status: 'zap', time: 1, chain: 4 }, 10, pat('#1d2238', '#ffd23f', 'bolts'), 'A spark jumps from bot to bot and zaps them.'],
  ['thunder', 'Thunder', { k: 'aim', status: 'zap', time: 1.2, range: 14, power: 52, bolt: true }, 11, pat('#3a4fb0', '#ffd23f', 'bolts'), 'Call a lightning bolt down on the closest bot.'],
  ['stare', 'Stare', { k: 'burst', cone: true, r: 9, power: 0, status: 'stone', time: 2.5 }, 12, pat('#6aa36a', '#d9e86a', 'scales'), 'A big stare turns bots in front of you to stone for a bit.'],
  ['bigbus', 'Big Bus', { k: 'throw', shape: 'bus', color: '#ffcf4a', speed: 18, power: 56, size: 1.1, roll: true }, 14, pat('#ffcf4a', '#1d2238', 'grid'), 'A big yellow bus rolls out and bumps everyone in its way.'],
  ['fizzbomb', 'Fizz Bomb', { k: 'throw', shape: 'bomb', color: '#e53935', speed: 12, power: 60, drop: 14, blast: 4.5, fuse: 1.6, bounce: true }, 12, pat('#e53935', '#1d2238', 'dots'), 'Throw a fizz bomb. It bounces, then bursts big.'],
  ['sixfoot', 'Skyscraper', { k: 'self', buff: 'titan', time: 5 }, 14, pat('#9aa6ff', '#1f3a8a', 'grid'), 'Grow into a giant. Huge reach and very hard to push.'],
  ['pebble', 'Pebble Giant', { k: 'self', buff: 'golem', time: 6 }, 13, pat('#8a8f98', '#7ad36b', 'camo'), 'Become a big mossy rock giant with heavy slaps.'],
  ['megarock', 'Mega Rock', { k: 'self', buff: 'megarock', time: 5 }, 14, pat('#6b6f78', '#b8bcc6', 'scales'), 'Turn into a giant rolling rock. Bots bounce off you.'],
  ['potion', 'Potion', { k: 'self', buff: 'speed', time: 5, pick: ['speed', 'chunky', 'lowgrav', 'invis', 'power', 'shield'] }, 9, pat('#7ad36b', '#c58bff', 'drops'), 'Drink a mystery potion. Every one does something new.'],
  ['sleepwalk', 'Sleepwalkers', { k: 'summon', who: 'zombie', n: 2, time: 9 }, 14, pat('#a8c8ff', '#ffffff', 'stars'), 'A big sleepy stretch: your slaps hit super hard for a while.'],
  ['windup', 'Wind Up', { k: 'passive', mod: 'patience' }, 0, pat('#5a6480', '#ff9f1c', 'swirl'), 'Always on: the longer you wait between slaps, the harder you hit.'],
  ['recoil', 'Recoil', { k: 'passive', mod: 'kinetic' }, 0, pat('#ff5a3c', '#1d2238', 'zigzag'), 'Always on: every time you get slapped, your next slap gets stronger.'],
  ['mystery', 'Mystery Bag', { k: 'passive', mod: 'rogue' }, 0, pat('#c58bff', '#ffd23f', 'confetti', '#7ad36b'), 'Always on: every Oof gives you a surprise upgrade for the round.'],
  ['spy', 'Sneaky', { k: 'self', buff: 'spy', time: 6 }, 10, pat('#1d2238', '#9aa3b5', 'diamonds'), 'Hide in plain sight. Your next slap is a big surprise.'],
  ['parry', 'Parry', { k: 'self', buff: 'parry', time: 0.9 }, 4, pat('#ffffff', '#3a4fb0', 'triangles'), 'Time it right: slap back a slap twice as hard.'],
  ['clapwind', 'Clap Wind', { k: 'burst', cone: true, r: 9, power: 40, up: 4 }, 8, pat('#bfe6ff', '#ffffff', 'clouds'), 'Clap the air. A puff of wind blows bots in front of you.'],
];

// The 25 hidden gloves: found in the world, never bought.
const HIDDEN: [Row, Hidden][] = [
  // after minutes of play (counted across games)
  [['moonslam', 'Moon Slam', { k: 'move', how: 'moonslam' }, 7, pat('#d8d8e8', '#8a8fa8', 'rings'), 'Jump to the moon and slam down. Bots near you bounce away.'], { how: 'time', n: 5 * 60, hint: 'Keep playing. It shows up after 5 minutes of Sky Slap.' }],
  [['zerog', 'Zero G', { k: 'self', buff: 'lowgrav', time: 8 }, 12, pat('#1d2238', '#ffffff', 'galaxy'), 'Turn off gravity for yourself. Float and jump super high.'], { how: 'time', n: 10 * 60, hint: 'Keep playing. It shows up after 10 minutes of Sky Slap.' }],
  [['starfall', 'Star Fall', { k: 'place', thing: 'meteor', color: '#ff9f1c', time: 2 }, 12, pat('#2a1f4f', '#ff9f1c', 'stars'), 'Call a falling star down on the closest bot.'], { how: 'time', n: 15 * 60, hint: 'Keep playing. It shows up after 15 minutes of Sky Slap.' }],
  [['cloudride', 'Cloud Ride', { k: 'self', buff: 'ride', time: 6 }, 12, pat('#ffffff', '#bfe6ff', 'clouds'), 'Ride a fluffy cloud across the sky.'], { how: 'time', n: 20 * 60, hint: 'Keep playing. It shows up after 20 minutes of Sky Slap.' }],
  [['saucer', 'Saucer', { k: 'self', buff: 'ufo', time: 6 }, 14, pat('#9aa3b5', '#7ad36b', 'rings'), 'Fly a little saucer. Its beam lifts bots under you.'], { how: 'time', n: 30 * 60, hint: 'Keep playing. It shows up after 30 minutes of Sky Slap.' }],
  [['swirlhole', 'Swirl Hole', { k: 'place', thing: 'hole', color: '#1d2238', time: 4 }, 15, pat('#1d2238', '#c58bff', 'swirl'), 'Open a swirly hole that pulls bots in and spits them out.'], { how: 'time', n: 45 * 60, hint: 'Keep playing. It shows up after 45 minutes of Sky Slap.' }],
  // after Oofs
  [['hotstreak', 'Hot Streak', { k: 'passive', mod: 'streak' }, 0, pat('#ff5a3c', '#ffd23f', 'flames'), 'Always on: every Oof makes you bigger and stronger until you fall.'], { how: 'oofs', n: 30, hint: 'Get 30 Oofs in all your games.' }],
  [['tally', 'Tally', { k: 'passive', mod: 'mark' }, 0, pat('#1d2238', '#ffffff', 'checks'), 'Always on: every third slap on the same bot is a super slap.'], { how: 'oofs', n: 75, hint: 'Get 75 Oofs in all your games.' }],
  [['timestop', 'Time Stop', { k: 'burst', r: 14, power: 0, status: 'freeze', time: 3 }, 22, pat('#ffffff', '#ffd23f', 'gems'), 'Stop time for every bot near you.'], { how: 'oofs', n: 150, hint: 'Get 150 Oofs in all your games.' }],
  [['rhythm', 'Rhythm', { k: 'passive', mod: 'combo' }, 0, pat('#ff6fa3', '#1d2238', 'zigzag'), 'Always on: keep landing slaps quickly and each one hits harder.'], { how: 'streak', n: 5, hint: 'Get 5 Oofs in a row without falling.' }],
  [['firedup', 'Fired Up', { k: 'passive', mod: 'rage' }, 0, pat('#c0533a', '#ff9f1c', 'flames'), 'Always on: getting slapped fires you up. Hit back extra hard.'], { how: 'streak', n: 8, hint: 'Get 8 Oofs in a row without falling.' }],
  [['sixth', 'Sixth Sense', { k: 'passive', mod: 'dodge' }, 0, pat('#e8f0ff', '#5b7fe0', 'rings'), 'Always on: you dodge lots of slaps all by yourself.'], { how: 'streak', n: 12, hint: 'Get 12 Oofs in a row without falling.' }],
  // shaken out of trees
  [['cherrypop', 'Cherry Pop', { k: 'summon', who: 'buddy', n: 2, time: 7 }, 13, pat('#ffb3c7', '#d81b60', 'dots'), 'Pop a cherry: your slaps hit super hard for a while.'], { how: 'cherry', hint: 'Slap the pink cherry tree on the main island.' }],
  [['coco', 'Coco', { k: 'throw', shape: 'coconut', color: '#6b4a2b', speed: 18, power: 46, size: 0.45, drop: 8 }, 5, pat('#6b4a2b', '#c9a26b', 'camo'), 'Throw a heavy coconut. Bonk!'], { how: 'palm', hint: 'Slap the palm tree on Bounce Isle.' }],
  [['comeback', 'Comeback', { k: 'throw', shape: 'boomerang', color: '#ff9f1c', speed: 22, power: 32, back: true }, 5, pat('#ff9f1c', '#6b4a2b', 'wood'), 'Throw a boomerang. It hits on the way out and on the way back.'], { how: 'tree', hint: 'Slap the trees. Something might fall out.' }],
  [['blower', 'Leaf Blower', { k: 'burst', cone: true, r: 12, power: 54, up: 3 }, 10, pat('#7ad36b', '#f0a35e', 'leaves'), 'Blow a huge gust of leaves that pushes bots far.'], { how: 'tree', hint: 'Slap the trees. Something might fall out.' }],
  [['sap', 'Sap', { k: 'place', thing: 'glue', color: '#f2c14e', time: 8 }, 9, pat('#f2c14e', '#a0683a', 'drops'), 'Drip sticky sap. Bots that step in it get stuck.'], { how: 'tree', hint: 'Slap the trees. Something might fall out.' }],
  [['wildshape', 'Wild Shape', { k: 'self', buff: 'speed', time: 6, pick: ['speed', 'chunky', 'lowgrav', 'golem'] }, 11, pat('#3f9a4a', '#a9744f', 'leaves'), 'Turn into a wild animal. Fast, strong or super bouncy!'], { how: 'tree', hint: 'Slap the trees. Something might fall out.' }],
  // from the island friends and things
  [['walkies', 'Walkies', { k: 'aim', status: 'leash', time: 3, range: 10 }, 9, pat('#e53935', '#ffd23f', 'hearts'), 'Clip a leash on a bot and walk it wherever you go.'], { how: 'dog', hint: 'A friendly dog on the main island has something for you. Stand next to it.' }],
  [['postbox', 'Postbox', { k: 'self', buff: 'hide', time: 6, as: 'mailbox' }, 10, pat('#3a7bd5', '#ffffff', 'stripes'), 'Hide inside a mailbox and sneak around.'], { how: 'mailbox', hint: 'Slap the blue mailbox on the main island three times.' }],
  [['buzz', 'Buzz', { k: 'summon', who: 'bees', n: 5, time: 6 }, 12, pat('#ffd23f', '#1d2238', 'stripes'), 'Send a buzzing bee swarm. Bees bump bots around.'], { how: 'hive', hint: 'Slap the beehive in the orchard.' }],
  [['snowroll', 'Snow Roller', { k: 'throw', shape: 'snow', color: '#ffffff', speed: 11, power: 36, size: 0.5, roll: true, grow: true }, 8, pat('#ffffff', '#8fd3ff', 'stars'), 'Roll a snowball that grows bigger as it goes.'], { how: 'snowman', hint: 'Slap the snowman on Bell Isle three times.' }],
  [['boomtube', 'Boom Tube', { k: 'throw', shape: 'cannon', color: '#2a2f45', speed: 34, power: 58, size: 0.4, drop: 3 }, 9, pat('#2a2f45', '#c9a26b', 'rings'), 'Fire a cannonball straight ahead.'], { how: 'cannon', hint: 'Slap the old cannon on Lighthouse Isle.' }],
  [['fliptable', 'Flip Table', { k: 'place', thing: 'table', color: '#c9a26b', time: 4 }, 9, pat('#e53935', '#ffffff', 'plaid'), 'Flip a picnic table. Bots in front go flying.'], { how: 'table', hint: 'Slap the picnic table in the orchard.' }],
  [['mowdown', 'Mow Down', { k: 'self', buff: 'mower', time: 6 }, 12, pat('#7ad36b', '#e53935', 'stripes'), 'Drive a lawn mower and bump everyone in your way.'], { how: 'shed', hint: 'Walk into the garden shed on Bounce Isle.' }],
  // 933: a treasure chest on every island, the top of the Meadow tower, the Peak flag and the cannon target
  [['treasure', 'Treasure Hand', { k: 'self', buff: 'gold', time: 5 }, 14, pat('#ffd23f', '#b07a00', 'gems'), 'Turn to solid gold for a moment. Nothing can push you.'], { how: 'chest', at: 'main', hint: 'Find the treasure chest on the main island and slap it open.' }],
  [['dingdong', 'Ding Dong', { k: 'burst', r: 9, power: 42, up: 4 }, 9, pat('#f2c14e', '#7a5233', 'rings'), 'Ring out a big bong that pushes everyone near you away.'], { how: 'chest', at: 'bell', hint: 'Find the treasure chest on Bell Isle and slap it open.' }],
  [['appletoss', 'Apple Toss', { k: 'throw', shape: 'ball', color: '#e53935', speed: 20, power: 34, size: 0.35, count: 3 }, 7, pat('#e53935', '#7ad36b', 'dots'), 'Throw three apples at once.'], { how: 'chest', at: 'orchard', hint: 'Find the treasure chest in the orchard and slap it open.' }],
  [['beacon', 'Beacon', { k: 'aim', status: 'zap', time: 2, range: 14, bolt: true }, 10, pat('#fff6a8', '#e53935', 'stripes'), 'Flash a beam of light at the closest bot. Zap!'], { how: 'chest', at: 'lighthouse', hint: 'Find the treasure chest on Lighthouse Isle and slap it open.' }],
  [['trampoline', 'Trampoline', { k: 'burst', r: 8, power: 28, up: 9 }, 9, pat('#a6dd6e', '#ff6fa3', 'zigzag'), 'Bounce everyone near you high up into the air.'], { how: 'chest', at: 'bounce', hint: 'Find the treasure chest on Bounce Isle and slap it open.' }],
  [['meadowrun', 'Meadow Run', { k: 'self', buff: 'speed', time: 6 }, 9, pat('#9bd86a', '#ffd23f', 'leaves'), 'Run super fast across the grass.'], { how: 'chest', at: 'meadow', hint: 'Find the treasure chest on the big Meadow island and slap it open.' }],
  [['summit', 'Summit', { k: 'move', how: 'superjump' }, 7, pat('#e8f0ff', '#5b7fe0', 'triangles'), 'Jump as high as a mountain, then slam down.'], { how: 'chest', at: 'peak', hint: 'Find the treasure chest on top of Peak Isle and slap it open.' }],
  [['climber', 'Sky Climber', { k: 'move', how: 'grapple' }, 6, pat('#ff9f1c', '#1d2238', 'checks'), 'Throw a rope to the closest bot and zip over to it.'], { how: 'star', hint: 'Climb the tower on the Meadow island and slap the star at the top.' }],
  [['flagplant', 'Flag Planter', { k: 'place', thing: 'platform', color: '#7ad36b', time: 8 }, 8, pat('#7ad36b', '#ffffff', 'triangles'), 'Build a floor to walk on, even over the clouds.'], { how: 'flag', hint: 'Hop the floating steps from Lighthouse Isle up to Peak Isle and slap the flag.' }],
  [['cannonball', 'Human Cannonball', { k: 'self', buff: 'ball', time: 6 }, 10, pat('#e53935', '#ffffff', 'stars'), 'Roll inside a big ball and bowl bots over.'], { how: 'target', hint: 'Shoot yourself out of a cannon and land on the target on the Meadow island.' }],
  // 936: six treasure chests on the Space Base (her words: "Add space hidden gloves")
  [['rocketboost', 'Rocket Boost', { k: 'self', buff: 'jet', time: 6 }, 10, pat('#f4f6fb', '#e53935', 'stripes'), 'Strap on rocket boots and fly over the planet.'], { how: 'chest', at: 'landing', hint: 'On the Space Base, find the treasure chest on the rocket landing pad and slap it open.' }],
  [['craterpop', 'Crater Pop', { k: 'burst', r: 9, power: 40, up: 8 }, 10, pat('#f19a4c', '#7a3a1a', 'dots'), 'Pop like a crater. Everyone near you bounces up high.'], { how: 'chest', at: 'crater', hint: 'On the Space Base, find the treasure chest in the middle of the crater, where the rover drives around.' }],
  [['moonwalk', 'Moon Walk', { k: 'self', buff: 'lowgrav', time: 7 }, 9, pat('#c9d2e3', '#5b7fe0', 'stars'), 'Walk like you are on the moon. Big, floaty jumps.'], { how: 'chest', at: 'ridge', hint: 'On the Space Base, ride a jump pad up to the high ridge and find the treasure chest by the solar panels.' }],
  [['domehop', 'Dome Hopper', { k: 'move', how: 'moonslam' }, 8, pat('#ffffff', '#3a7bd5', 'rings'), 'Jump way up and slam down on the bots.'], { how: 'chest', at: 'tower', hint: 'On the Space Base, climb the crates next to a domed tower and find the treasure chest on top of the dome.' }],
  [['spacetruck', 'Space Glove', { k: 'self', buff: 'ufo', time: 6 }, 12, pat('#c9d2e3', '#7ad36b', 'galaxy'), 'Fly a flying saucer. Its beam lifts bots up off the ground.'], { how: 'chest', at: 'hangars', hint: 'On the Space Base, find the treasure chest in front of the hangars.' }],
  [['stargazer', 'Stargazer', { k: 'self', buff: 'drift', time: 6 }, 10, pat('#1d2238', '#ffd23f', 'galaxy'), 'Float up high and fly around among the stars.'], { how: 'chest', at: 'kitstep', hint: 'On the Space Base, hop the sliding green platform to the blue step and find the treasure chest on it.' }],
  // 953: Rob, the boss bot; slap him off and his Little Robs glove drops
  [['littlerobs', 'Little Robs', { k: 'throw', shape: 'robbot', color: '#9aa3b5', speed: 15, power: 34, roll: true, count: 3, size: 0.45 }, 9, pat('#9aa3b5', '#ff5a3c', 'grid'), 'Roll out three little wind-up Robs that bump bots out of the way.'], { how: 'rob', hint: 'Rob the boss shows up partway through a round on the Sky Arena and the Space Base. Slap him off for his glove.' }],
];

export const NEW_GLOVES: Glove[] = [
  ...SHOP.map((r, i) => make(r, 100 + i * 40)),
  ...HIDDEN.map(([r, h]) => make(r, 0, h)),
];
