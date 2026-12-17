import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { sfxOn } from '../../lib/miniSfx';
import { GLOVES, glove as gloveById, BOT_LEVELS, BOT_NAMES, BOT_COLORS, CONFIG, freeGloves, type ArenaId, type BotLevel, type Glove } from './data';
import type { Fx, Pat, Shape, Status, Thing } from './gloves100';

// Sky Slap engine: plain three.js, no physics library. Everyone stands on simple shapes (round
// islands and straight bridges); slaps push people, and anyone who leaves the ground over open sky
// falls into the clouds and pops back on the main island. Nobody is ever hurt: a fall is an "Oof".

const A = '/games/sky-slap/';
const GRAV = 30;
const WALK = 7;
const OUT_Y = -28;

type Surf =
  | { kind: 'disc'; x: number; z: number; r: number; y: number; island: string; until?: number; sx?: number; sz?: number } // sx/sz: 955 tilt (height change per unit)
  | { kind: 'rect'; x0: number; x1: number; z0: number; z1: number; y: number; island: string; until?: number };
interface Obstacle { x: number; z: number; r: number; until?: number; top?: number }

export interface Fighter {
  id: number; name: string; isPlayer: boolean; glove: Glove; color: string;
  pos: THREE.Vector3; vel: THREE.Vector3; yaw: number; grounded: boolean;
  move: { x: number; z: number };
  cool: number; abilityCool: number; ragdoll: number; frozen: number; slow: number; grace: number;
  out: boolean; respawnIn: number; lastHitBy: Fighter | null; lastHitAt: number;
  // ability state
  boost: number; fly: number; stone: boolean; snooze: number; tall: number; fade: number; float: number; granite: number; champ: number; dash: number; dashSpeed: number; twirl: number;
  mark: THREE.Vector3 | null; markAt: number;
  // bot brain
  target: Fighter | null; think: number; wander: THREE.Vector3 | null; react: number;
  // 951: thrown by a launch pad (bots can't slap you); 963/964: stuck watch
  padT: number; stuckT: number; stuckX: number; stuckZ: number;
  boss?: boolean; // 953: Rob
  // look
  group: THREE.Group; body: THREE.Mesh; head: THREE.Mesh; arm: THREE.Group; gloveMesh: THREE.Group; rock: THREE.Mesh; shadow: THREE.Mesh; ring?: THREE.Mesh; zz?: THREE.Sprite; mats: THREE.Material[];
  swing: number; island: string;
  // 929: the newer gloves
  st: Record<string, number>; by: Record<string, Fighter | null>; rdir: THREE.Vector3; hoverY: number; hideAs: string; ang: number; carryPow: number; spdN: number;
  temp: number; team: Fighter | null; decoy: boolean; gone: boolean;
  streak: number; combo: number; comboAt: number; kin: number; lastSlap: number; windup: number; marks: Record<number, number>; rogue: { p: number; s: number; r: number };
  fxg: THREE.Group; parts: Record<string, THREE.Object3D>;
  // 930 Live: nid names a fighter on both iPads; a remote fighter is moved by the other iPad
  nid: string; remote: boolean; side: number; net: { x: number; y: number; z: number; yaw: number; sw: number; out: boolean } | null;
}

export type GameEvent =
  | { type: 'slap'; slaps: number }
  | { type: 'bump'; name: string; slaps: number }
  | { type: 'fell' }
  | { type: 'blocked' }
  | { type: 'badge'; id: string }
  | { type: 'pear'; n: number }
  | { type: 'bell'; n: number }
  | { type: 'island'; n: number }
  | { type: 'toast'; text: string }
  | { type: 'ringDrop'; left: number }
  | { type: 'roundEnd'; reason: 'time' | 'won' | 'out'; place?: number }
  | { type: 'found'; id: string }
  | { type: 'ink'; time: number }
  | { type: 'progress'; played: number; oofs: number }
  | { type: 'liveEnd'; me: number; peer: number; why: 'oofs' | 'time' | 'left' };

export interface Hud {
  time: number; bumps: number; slaps: number; falls: number; abilityFrac: number; abilityActive: boolean;
  out: boolean; left: number; marked: boolean; peer: number; cannon: number | null; glove: string; row: number;
}

// ---------- shared assets ----------
let gloveGeo: Promise<THREE.BufferGeometry> | null = null;
function loadGloveGeo() {
  gloveGeo ??= new Promise((res, rej) => {
    new GLTFLoader().load(`${A}glove.glb`, (g) => {
      let geo: THREE.BufferGeometry | null = null;
      g.scene.traverse((o) => { if (!geo && (o as THREE.Mesh).isMesh) geo = (o as THREE.Mesh).geometry; });
      if (geo) res(geo); else rej(new Error('no glove mesh'));
    }, undefined, rej);
  });
  return gloveGeo;
}
// 940: her Spoon and Flying Saucer models (poly.pizza, CC BY)
let propP: Promise<Record<string, THREE.Object3D>> | null = null;
let solarP: Promise<THREE.Object3D | null> | null = null;
function loadSolar() {
  solarP ??= new Promise((res) => new GLTFLoader().load(`${A}props/solar.glb`, (g) => res(g.scene), undefined, () => res(null)));
  return solarP;
}
// 942: the space station, the asteroid belt and the space rover (Space Base only)
let spaceP: Promise<Record<string, THREE.Object3D>> | null = null;
function loadSpace() {
  spaceP ??= Promise.all(['station', 'asteroids', 'rover'].map((n) => new Promise<[string, THREE.Object3D | null]>((res) => new GLTFLoader().load(`${A}props/${n}.glb`, (g) => res([n, g.scene]), undefined, () => res([n, null])))))
    .then((list) => Object.fromEntries(list.filter((x): x is [string, THREE.Object3D] => !!x[1])));
  return spaceP;
}
// 959: her Kenney Castle Kit and Nature Kit (CC0) for Castle Keep
const CASTLE = ['tower-square-base', 'tower-square-mid', 'tower-square-mid-windows', 'tower-square-top-roof-high', 'tower-hexagon-base', 'tower-hexagon-mid', 'tower-hexagon-roof', 'wall', 'flag', 'flag-banner-long', 'tree-large', 'tree-small', 'siege-catapult', 'siege-trebuchet', 'siege-ballista', 'rocks-large', 'stairs-stone', 'n_tree_oak', 'n_tree_default', 'n_tree_pineRoundA', 'n_flower_redA', 'n_flower_yellowA', 'n_flower_purpleA', 'n_rock_largeA', 'n_plant_bushLarge', 'n_mushroom_red', 'n_log'];
let castleP: Promise<Record<string, THREE.Object3D>> | null = null;
function loadCastle() {
  castleP ??= Promise.all(CASTLE.map((n) => new Promise<[string, THREE.Object3D | null]>((res) => new GLTFLoader().load(`${A}castle/${n}.glb`, (g) => res([n, g.scene]), undefined, () => res([n, null])))))
    .then((list) => Object.fromEntries(list.filter((x): x is [string, THREE.Object3D] => !!x[1])));
  return castleP;
}
function loadProps() {
  propP ??= Promise.all(['spoon', 'saucer', 'santahat'].map((n) => new Promise<[string, THREE.Object3D | null]>((res) => new GLTFLoader().load(`${A}props/${n}.glb`, (g) => res([n, g.scene]), undefined, () => res([n, null])))))
    .then((list) => Object.fromEntries(list.filter((x): x is [string, THREE.Object3D] => !!x[1])));
  return propP;
}
const texCache: Record<string, THREE.Texture> = {};
const texReady: Record<string, Promise<void>> = {};
function tex(url: string, srgb = true) {
  if (!texCache[url]) {
    let done = () => {};
    texReady[url] = new Promise<void>((r) => { done = r; });
    const t = new THREE.TextureLoader().load(url, () => done(), undefined, () => done());
    t.flipY = false; // glTF UVs
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache[url] = t;
  }
  return texCache[url];
}
export function gloveMaterial(g: Glove) {
  return new THREE.MeshStandardMaterial({ map: g.pat ? patternTexture(g.id, g.pat) : tex(g.texture), normalMap: tex(`${A}textures/normal.jpg`, false), color: new THREE.Color(g.tint ?? '#ffffff'), roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
}
function gloveObject(geo: THREE.BufferGeometry, g: Glove) {
  const m = new THREE.Mesh(geo, gloveMaterial(g));
  m.rotation.x = Math.PI / 2; // fingers (+Y in the model) point forward (+Z)
  m.scale.setScalar(1.05);
  const wrap = new THREE.Group(); wrap.add(m);
  return wrap;
}

// Glove pictures for the shop, drawn once with one small renderer.
let thumbs: Promise<Record<string, string>> | null = null;
const thumbListeners = new Set<(t: Record<string, string>) => void>();
// Pictures come in a few at a time so the shop fills in while the rest are drawn.
export function gloveThumbs(onPart?: (t: Record<string, string>) => void): Promise<Record<string, string>> {
  if (onPart) thumbListeners.add(onPart);
  thumbs ??= (async () => {
    const geo = await loadGloveGeo();
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(220, 220, false); r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#8899aa', 1.6));
    const d = new THREE.DirectionalLight('#ffffff', 1.6); d.position.set(2, 3, 4); scene.add(d);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 0, 3.2); cam.lookAt(0, 0, 0);
    const out: Record<string, string> = {};
    const urls = [...new Set(GLOVES.map((g) => g.texture).filter(Boolean)), `${A}textures/normal.jpg`];
    await Promise.all(urls.map((u) => { tex(u, !u.endsWith('normal.jpg')); return texReady[u]; }));
    let n = 0;
    for (const g of GLOVES) {
      const m = new THREE.Mesh(geo, gloveMaterial(g));
      m.position.y = -0.5; m.rotation.set(0.25, -0.6, -0.35);
      const holder = new THREE.Group(); holder.add(m); holder.rotation.z = -0.5;
      scene.add(holder);
      r.render(scene, cam);
      out[g.id] = r.domElement.toDataURL('image/png');
      scene.remove(holder); (m.material as THREE.Material).dispose();
      if (++n % 8 === 0) { const copy = { ...out }; thumbListeners.forEach((fn) => fn(copy)); await new Promise((r) => setTimeout(r, 0)); }
    }
    thumbListeners.clear();
    r.dispose();
    return out;
  })();
  return thumbs;
}

// ---------- sound (her cue sheet: shuffle without repeats, small pitch wobble) ----------
const CUES: Record<string, string[]> = {
  slap: ['slap_1', 'slap_2', 'slap_3'], slap_double: ['slap_double'], slap_heavy: ['slap_heavy'], oof: ['oof_1', 'oof_2', 'oof_3', 'oof_4'],
};
const lastPick: Record<string, string> = {};
const audioPool: Record<string, HTMLAudioElement> = {};
export function playCue(cue: keyof typeof CUES, vol = 0.7) {
  if (!sfxOn()) return;
  const list = CUES[cue]; const opts = list.length > 1 ? list.filter((f) => f !== lastPick[cue]) : list;
  const f = opts[Math.floor(Math.random() * opts.length)]; lastPick[cue] = f;
  try {
    const base = (audioPool[f] ??= new Audio(`${A}audio/${f}.mp3`));
    const a = base.cloneNode() as HTMLAudioElement; a.volume = vol;
    (a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = false;
    a.playbackRate = 1 + (Math.random() * 2 - 1) * 0.05;
    void a.play().catch(() => {});
  } catch { /* fine */ }
}
let actx: AudioContext | null = null;
function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, slideTo?: number) {
  if (!sfxOn()) return;
  try {
    actx ??= new AudioContext();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch { /* fine */ }
}
const sfx = {
  jump: () => tone(380, 0.18, 'square', 0.05, 760),
  ability: () => tone(520, 0.25, 'triangle', 0.09, 1040),
  pear: () => { tone(880, 0.12, 'sine', 0.1); setTimeout(() => tone(1320, 0.16, 'sine', 0.1), 90); },
  bell: () => { tone(660, 1.2, 'sine', 0.16); tone(1320, 0.9, 'sine', 0.06); },
  boing: () => tone(200, 0.4, 'sine', 0.14, 700),
  pop: () => tone(300, 0.15, 'triangle', 0.1, 120),
  badge: () => { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.1), i * 110)); },
  drop: () => tone(180, 0.6, 'sawtooth', 0.05, 60),
};

// ---------- little picture helpers ----------
function canvasTex(draw: (c: CanvasRenderingContext2D) => void, w = 128, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const starTex = () => canvasTex((x) => {
  x.translate(64, 64); x.fillStyle = '#fff6a8'; x.strokeStyle = '#ff9f1c'; x.lineWidth = 6; x.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 24 : 58, a = (i / 10) * Math.PI * 2 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  x.closePath(); x.fill(); x.stroke();
});
const zzTex = () => canvasTex((x) => { x.fillStyle = '#ffffff'; x.strokeStyle = '#3a4fb0'; x.lineWidth = 8; x.font = '900 64px system-ui, sans-serif'; x.strokeText('Z z', 10, 84); x.fillText('Z z', 10, 84); });
const arrowTex = () => canvasTex((x) => { x.fillStyle = '#ffd23f'; x.strokeStyle = '#1d2238'; x.lineWidth = 8; x.beginPath(); x.moveTo(20, 20); x.lineTo(108, 20); x.lineTo(64, 104); x.closePath(); x.fill(); x.stroke(); });

// ---------- 929: drawn pattern textures for the 100 newer gloves ----------
function seeded(seed: string) { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
function drawPattern(x: CanvasRenderingContext2D, p: Pat, seed: string) {
  const S = 256, rnd = seeded(seed), a = p.accent, b = p.accent2 ?? p.accent;
  x.fillStyle = p.base; x.fillRect(0, 0, S, S);
  x.fillStyle = a; x.strokeStyle = a; x.lineWidth = 10; x.lineCap = 'round'; x.lineJoin = 'round';
  const star = (cx: number, cy: number, r: number) => { x.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r, an = (i / 10) * Math.PI * 2 - Math.PI / 2; x.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } x.closePath(); x.fill(); };
  const heart = (cx: number, cy: number, r: number) => { x.beginPath(); x.moveTo(cx, cy + r); x.bezierCurveTo(cx - r * 1.6, cy - r * 0.2, cx - r * 0.6, cy - r * 1.3, cx, cy - r * 0.4); x.bezierCurveTo(cx + r * 0.6, cy - r * 1.3, cx + r * 1.6, cy - r * 0.2, cx, cy + r); x.fill(); };
  const grid = (n: number, fn: (cx: number, cy: number, i: number, j: number) => void) => { const c = S / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) fn(i * c + c / 2 + (j % 2 ? c / 2 : 0), j * c + c / 2, i, j); };
  switch (p.kind) {
    case 'stripes': for (let i = -S, k = 0; i < S * 2; i += 64, k++) { x.fillStyle = k % 2 ? b : a; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 30, 0); x.lineTo(i + 30 - S, S); x.lineTo(i - S, S); x.fill(); } break;
    case 'dots': grid(4, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.arc(cx, cy, 15, 0, Math.PI * 2); x.fill(); }); break;
    case 'stars': grid(4, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; star(cx, cy, 20); }); break;
    case 'checks': for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 32, j * 32, 32, 32); break;
    case 'zigzag': for (let r = 0; r < 5; r++) { x.strokeStyle = r % 2 ? b : a; x.beginPath(); for (let i = 0; i <= 8; i++) x.lineTo(i * 32, r * 56 + 20 + (i % 2 ? 22 : 0)); x.stroke(); } break;
    case 'waves': for (let r = 0; r < 6; r++) { x.strokeStyle = r % 2 ? b : a; x.beginPath(); for (let i = 0; i <= S; i += 8) x.lineTo(i, r * 46 + 16 + Math.sin(i / 20) * 10); x.stroke(); } break;
    case 'scales': x.lineWidth = 6; for (let r = 0; r < 9; r++) for (let i = -1; i < 9; i++) { x.beginPath(); x.arc(i * 32 + (r % 2 ? 16 : 0), r * 30, 18, 0, Math.PI); x.stroke(); } break;
    case 'bolts': grid(3, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.moveTo(cx + 6, cy - 32); x.lineTo(cx - 14, cy + 4); x.lineTo(cx, cy + 4); x.lineTo(cx - 8, cy + 32); x.lineTo(cx + 16, cy - 6); x.lineTo(cx + 2, cy - 6); x.closePath(); x.fill(); }); break;
    case 'hearts': grid(4, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; heart(cx, cy, 15); }); break;
    case 'bricks': x.lineWidth = 6; for (let r = 0; r < 8; r++) { x.beginPath(); x.moveTo(0, r * 32); x.lineTo(S, r * 32); x.stroke(); for (let i = 0; i < 5; i++) { const xx = i * 64 + (r % 2 ? 32 : 0); x.beginPath(); x.moveTo(xx, r * 32); x.lineTo(xx, r * 32 + 32); x.stroke(); } } break;
    case 'grid': x.lineWidth = 5; for (let i = 0; i <= S; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); } break;
    case 'camo': for (let i = 0; i < 26; i++) { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.ellipse(rnd() * S, rnd() * S, 14 + rnd() * 26, 10 + rnd() * 16, rnd() * 3, 0, Math.PI * 2); x.fill(); } break;
    case 'flames': for (let i = 0; i < 6; i++) { const cx = i * 48 + 20; x.fillStyle = a; x.beginPath(); x.moveTo(cx - 26, S); x.quadraticCurveTo(cx - 20, 110, cx, 60 + rnd() * 40); x.quadraticCurveTo(cx + 22, 120, cx + 26, S); x.fill(); x.fillStyle = b === a ? '#ffffff' : b; x.globalAlpha = 0.7; x.beginPath(); x.moveTo(cx - 12, S); x.quadraticCurveTo(cx - 8, 170, cx, 140); x.quadraticCurveTo(cx + 10, 180, cx + 12, S); x.fill(); x.globalAlpha = 1; } break;
    case 'leaves': for (let i = 0; i < 22; i++) { x.save(); x.translate(rnd() * S, rnd() * S); x.rotate(rnd() * 6.3); x.fillStyle = i % 3 ? a : b; x.beginPath(); x.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2); x.fill(); x.strokeStyle = p.base; x.lineWidth = 2; x.beginPath(); x.moveTo(-18, 0); x.lineTo(18, 0); x.stroke(); x.restore(); } break;
    case 'diamonds': grid(4, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.moveTo(cx, cy - 26); x.lineTo(cx + 18, cy); x.lineTo(cx, cy + 26); x.lineTo(cx - 18, cy); x.closePath(); x.fill(); }); break;
    case 'plaid': x.globalAlpha = 0.45; for (let i = 0; i < S; i += 64) { x.fillStyle = a; x.fillRect(i, 0, 24, S); x.fillRect(0, i, S, 24); x.fillStyle = b; x.fillRect(i + 40, 0, 6, S); x.fillRect(0, i + 40, S, 6); } x.globalAlpha = 1; break;
    case 'galaxy': for (let i = 0; i < 140; i++) { x.fillStyle = i % 4 ? '#ffffff' : a; x.globalAlpha = 0.4 + rnd() * 0.6; x.beginPath(); x.arc(rnd() * S, rnd() * S, rnd() * 2.6 + 0.6, 0, Math.PI * 2); x.fill(); } x.globalAlpha = 0.35; x.fillStyle = a; star(128, 128, 30); x.globalAlpha = 1; break;
    case 'wood': x.lineWidth = 4; x.globalAlpha = 0.7; for (let r = 0; r < 14; r++) { x.beginPath(); const y0 = r * 19 + rnd() * 6; for (let i = 0; i <= S; i += 8) x.lineTo(i, y0 + Math.sin(i / 30 + r) * 5); x.stroke(); } x.globalAlpha = 1; break;
    case 'swirl': x.lineWidth = 7; grid(2, (cx, cy) => { x.beginPath(); for (let k = 0; k < 60; k++) { const an = k * 0.32, rr = k * 0.9; x.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr); } x.stroke(); }); break;
    case 'rings': x.lineWidth = 6; grid(2, (cx, cy) => { for (let rr = 12; rr < 60; rr += 16) { x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.stroke(); } }); break;
    case 'confetti': for (let i = 0; i < 70; i++) { x.save(); x.translate(rnd() * S, rnd() * S); x.rotate(rnd() * 6.3); x.fillStyle = [a, b, '#ffffff'][i % 3]; x.fillRect(-7, -3, 14, 6); x.restore(); } break;
    case 'triangles': grid(4, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.moveTo(cx, cy - 18); x.lineTo(cx + 18, cy + 14); x.lineTo(cx - 18, cy + 14); x.closePath(); x.fill(); }); break;
    case 'drops': grid(4, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.moveTo(cx, cy - 22); x.quadraticCurveTo(cx + 16, cy + 2, cx, cy + 16); x.quadraticCurveTo(cx - 16, cy + 2, cx, cy - 22); x.fill(); }); break;
    case 'clouds': grid(3, (cx, cy) => { for (const [dx, dy, r] of [[-14, 4, 14], [0, -6, 18], [16, 4, 13]]) { x.beginPath(); x.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); x.fill(); } }); break;
    case 'gems': grid(4, (cx, cy, i) => { x.fillStyle = i % 2 ? b : a; x.beginPath(); x.moveTo(cx - 16, cy - 8); x.lineTo(cx - 8, cy - 18); x.lineTo(cx + 8, cy - 18); x.lineTo(cx + 16, cy - 8); x.lineTo(cx, cy + 18); x.closePath(); x.fill(); x.fillStyle = 'rgba(255,255,255,0.55)'; x.beginPath(); x.moveTo(cx - 8, cy - 14); x.lineTo(cx, cy - 8); x.lineTo(cx - 12, cy - 8); x.closePath(); x.fill(); }); break;
  }
  // a little soft sparkle so every glove looks handmade
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(255,255,255,${rnd() * 0.07})`; x.fillRect(rnd() * S, rnd() * S, 3, 3); }
}
const patCache: Record<string, THREE.Texture> = {};
export function patternTexture(id: string, p: Pat) {
  if (!patCache[id]) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; drawPattern(c.getContext('2d')!, p, id);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false;
    patCache[id] = t;
  }
  return patCache[id];
}

// ---------- 929: low poly pieces ----------
const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...extra });
function shapeMesh(shape: Shape, color: string, size: number): THREE.Object3D {
  const g = new THREE.Group();
  const spin = new THREE.Group(); spin.name = 'spin'; g.add(spin);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); spin.add(m); return m; };
  switch (shape) {
    case 'beach': { const m = new THREE.MeshStandardMaterial({ map: patternTexture('beachball', { base: '#ffffff', accent: '#ff6fa3', accent2: '#5bb8ff', kind: 'stripes' }), roughness: 0.5 }); add(new THREE.SphereGeometry(size, 16, 12), m); break; }
    case 'coconut': add(new THREE.IcosahedronGeometry(size, 1), std('#6b4a2b')); break;
    case 'ice': add(new THREE.BoxGeometry(size * 1.6, size * 1.6, size * 1.6), new THREE.MeshStandardMaterial({ color: '#cdefff', transparent: true, opacity: 0.8, roughness: 0.1 })); break;
    case 'crystal': add(new THREE.OctahedronGeometry(size, 0), std(color, { emissive: '#3ab0d0', emissiveIntensity: 0.4 })); break;
    case 'bubble': add(new THREE.SphereGeometry(size, 16, 12), new THREE.MeshStandardMaterial({ color: '#d9f3ff', transparent: true, opacity: 0.45, roughness: 0.05 })); break;
    case 'ink': add(new THREE.IcosahedronGeometry(size, 1), std(color, { roughness: 0.3 })); break;
    case 'robbot': { add(new THREE.BoxGeometry(size * 1.4, size * 1.2, size * 1.2), std('#9aa3b5', { metalness: 0.4 }), 0, 0, 0); for (const e of [-0.22, 0.22]) add(new THREE.SphereGeometry(size * 0.18, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a3c' }), e * size * 2, size * 0.15, size * 0.62); add(new THREE.CylinderGeometry(size * 0.06, size * 0.06, size * 0.6, 6), std('#5a5f68'), 0, size * 0.85, 0); add(new THREE.SphereGeometry(size * 0.15, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd23f' }), 0, size * 1.2, 0); break; }
    case 'santahat': { add(new THREE.ConeGeometry(size * 0.8, size * 1.8, 14), std('#e53935'), 0, size * 0.7, 0); add(new THREE.TorusGeometry(size * 0.8, size * 0.22, 8, 18), std('#ffffff'), 0, -0.15, 0).rotation.x = Math.PI / 2; add(new THREE.SphereGeometry(size * 0.3, 10, 8), std('#ffffff'), 0, size * 1.65, 0); break; }
    case 'boomerang': { const m = std(color); const a = add(new THREE.BoxGeometry(0.8, 0.12, 0.22), m, 0.28, 0, 0.12); a.rotation.y = 0.6; const b = add(new THREE.BoxGeometry(0.8, 0.12, 0.22), m, -0.28, 0, 0.12); b.rotation.y = -0.6; break; }
    case 'bomb': { add(new THREE.SphereGeometry(size, 14, 10), std(color)); add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6), std('#6b4a2b'), 0, size + 0.1, 0); add(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd23f' }), 0, size + 0.28, 0); break; }
    case 'barrel': { const m = add(new THREE.CylinderGeometry(size, size, size * 1.8, 12), std(color)); m.rotation.z = Math.PI / 2; for (const s of [-0.5, 0.5]) { const r = add(new THREE.TorusGeometry(size * 1.01, 0.05, 6, 16), std('#3a2a1a'), s * size * 1.2, 0, 0); r.rotation.y = Math.PI / 2; } break; }
    case 'car': { add(new THREE.BoxGeometry(1.1, 0.4, 1.6), std(color), 0, 0.1, 0); add(new THREE.BoxGeometry(0.9, 0.35, 0.8), std('#bfe6ff'), 0, 0.45, -0.1); for (const [x, z] of [[-0.55, 0.5], [0.55, 0.5], [-0.55, -0.5], [0.55, -0.5]]) { const w = add(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), std('#1d2238'), x, -0.1, z); w.rotation.z = Math.PI / 2; } break; }
    case 'bus': { add(new THREE.BoxGeometry(1.8, 1.6, 3.6), std(color), 0, 0.5, 0); add(new THREE.BoxGeometry(1.84, 0.5, 3.2), std('#2a2f45'), 0, 0.85, 0); add(new THREE.BoxGeometry(1.4, 0.5, 0.06), std('#2a2f45'), 0, 0.85, 1.81); for (const [x, z] of [[-0.9, 1.1], [0.9, 1.1], [-0.9, -1.1], [0.9, -1.1]]) { const w = add(new THREE.CylinderGeometry(0.38, 0.38, 0.22, 12), std('#1d2238'), x, -0.3, z); w.rotation.z = Math.PI / 2; } break; }
    default: add(new THREE.SphereGeometry(size, 14, 10), std(color, { roughness: 0.5 }));
  }
  return g;
}
// 956: name tag over a live student player
const tagTex = (text: string, color: string) => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d')!;
  x.font = 'bold 64px system-ui, sans-serif'; const w = Math.min(496, x.measureText(text).width + 64);
  x.fillStyle = color; x.strokeStyle = '#ffffff'; x.lineWidth = 8;
  // 961: older iPads have no roundRect, so draw the pill by hand
  const L = (512 - w) / 2, R = L + w; x.beginPath(); x.moveTo(L + 52, 12); x.lineTo(R - 52, 12); x.arc(R - 52, 64, 52, -Math.PI / 2, Math.PI / 2); x.lineTo(L + 52, 116); x.arc(L + 52, 64, 52, Math.PI / 2, Math.PI * 1.5); x.closePath(); x.fill(); x.stroke();
  x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66, 460);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const heartTex = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#ff6fa3'; x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.beginPath(); x.moveTo(64, 108); x.bezierCurveTo(-10, 60, 20, 8, 64, 40); x.bezierCurveTo(108, 8, 138, 60, 64, 108); x.fill(); x.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

type PropKind = 'tree' | 'cherry' | 'palm' | 'mailbox' | 'hive' | 'snowman' | 'cannon' | 'table' | 'shed' | 'chest' | 'star' | 'flag';
interface Prop { kind: PropKind; x: number; y: number; z: number; obj: THREE.Object3D; hits: number; wob: number; done: boolean; tilt: number; gid?: string }
// 933: cannons a student climbs into, aims and fires; platforms that slide back and forth
interface Launcher { x: number; y: number; z: number; obj: THREE.Group; pivot: THREE.Group; barrel: THREE.Group; recoil: number }
interface Mover { surf: Extract<Surf, { kind: 'rect' }>; obj: THREE.Object3D; cx: number; cz: number; ax: number; az: number; sp: number; ph: number; w: number; d: number; lx: number; lz: number }
const KIT = `${A}kk/`;
const ISLES = ['main', 'bell', 'orchard', 'lighthouse', 'bounce', 'meadow', 'peak'];
const KIT_FILES = ['platform_4x4x1_yellow', 'platform_4x4x1_blue', 'platform_4x4x1_red', 'platform_4x4x1_green', 'platform_2x2x1_yellow', 'platform_2x2x1_blue', 'platform_2x2x1_red', 'platform_2x2x1_green', 'platform_6x6x1_blue', 'spring_pad_red', 'flag_A_green', 'star_yellow', 'platform_arrow_2x2x1_blue', 'pillar_2x2x4', 'hoop_yellow', 'target', 'Barrel_A', 'Box_A', 'Coin_A'];
let kitP: Promise<Record<string, THREE.Object3D>> | null = null;
function loadKit() {
  kitP ??= Promise.all(KIT_FILES.map((n) => new Promise<[string, THREE.Object3D | null]>((res) => new GLTFLoader().load(`${KIT}${n}.gltf`, (g) => res([n, g.scene]), undefined, () => res([n, null])))))
    .then((list) => Object.fromEntries(list.filter((x): x is [string, THREE.Object3D] => !!x[1])));
  return kitP;
}
interface Zone { thing: Thing; x: number; y: number; z: number; r: number; until: number; t: number; owner: Fighter; obj: THREE.Object3D; dir: THREE.Vector3; cd: number; hit: Map<Fighter, number>; link?: Zone; surf?: Surf; done?: boolean }
interface Bee { obj: THREE.Object3D; pos: THREE.Vector3; owner: Fighter; until: number; cd: number; ph: number }
interface Gift { id: string; obj: THREE.Object3D; x: number; y: number; z: number }
interface Dog { g: THREE.Group; body: THREE.Object3D; tail: THREE.Object3D; legs: THREE.Object3D[]; head: THREE.Object3D; x: number; z: number; y: number; hx: number; hz: number; gx: number; gz: number; near: number; gave: boolean; walk: number; yaw: number }
const POTION: Record<string, string> = { speed: 'Zoom! You are super fast.', chunky: 'You got big and heavy!', lowgrav: 'Boing! Low gravity jumps.', invis: 'You turned invisible!', power: 'Power slaps!', shield: 'A shield popped up!', golem: 'You are a rock giant!' };

interface FxPart { obj: THREE.Object3D; t: number; life: number; kind: 'star' | 'puff' | 'confetti' | 'ringwave' | 'line'; vel?: THREE.Vector3 }
interface Shot { mesh: THREE.Object3D; vel: THREE.Vector3; life: number; owner: Fighter; kind: 'frost' | 'pear' | 'fx'; fx?: Extract<Fx, { k: 'throw' }>; t: number; r: number; hit: Set<Fighter>; done?: boolean }
interface Drop { mesh: THREE.Mesh; vy: number; landed: boolean; until: number; x: number; z: number; owner: Fighter }

// 930 Sky Slap Live: two students on two iPads. Each iPad moves its own student (and the host's iPad moves the bots);
// the other iPad shows them where they were last told. A slap on someone the other iPad moves is sent over to it.
export interface NetOpts {
  role: 'host' | 'guest'; team: boolean; goal: number; byOofs: boolean;
  peer: { name: string; glove: string }; roster: { glove: string; name: string }[];
  me?: string;
  send: (ev: string, p: Record<string, unknown>) => void;
}
export function liveRoster(n: number, arena: ArenaId) {
  const shop = GLOVES.filter((g) => !g.badge && !g.hidden && g.id !== 'boulder');
  return Array.from({ length: n }, (_, i) => ({ glove: !freeGloves(arena) ? 'classic' : shop[Math.floor(Math.random() * shop.length)].id, name: BOT_NAMES[i % BOT_NAMES.length] }));
}
export interface GameOpts { net?: NetOpts; arena: ArenaId; gloveId: string; botLevel: BotLevel; bots: number; roundSeconds: number; calm: boolean; on: (e: GameEvent) => void; owned?: string[]; played?: number; oofsTotal?: number; mysteryAt?: number }

export class SkySlapGame {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private surfs: Surf[] = [];
  private obstacles: Obstacle[] = [];
  private fighters: Fighter[] = [];
  player!: Fighter;
  private fx: FxPart[] = [];
  private zones: Zone[] = [];
  private bees: Bee[] = [];
  private gifts: Gift[] = [];
  private props: Prop[] = [];
  // 1000: her 30 new gloves
  private nx = new WeakMap<Fighter, Record<string, number>>();
  private hist = new Map<Fighter, { t: number; x: number; y: number; z: number }[]>();
  private temps: { obj: THREE.Object3D; until: number }[] = [];
  private turfs: { x: number; z: number; y: number; owner: Fighter; obj: THREE.Object3D }[] = [];
  private ramps: { x: number; z: number; y: number; dir: THREE.Vector3; until: number; obj: THREE.Object3D }[] = [];
  private hatObj: THREE.Object3D | null = null;
  private recentHits: { o: Fighter; power: number; t: number }[] = [];
  private stolen: { fx: Fx; name: string } | null = null;
  private slapTimes: number[] = [];
  // 1001: what the student did this round (mystery gloves need these), one mystery glove a round at most
  private acts: Record<string, number> = {}; private mysteryThisRound = false;
  private lightT = 0; private histT = 0; private teeter = 0; private newBadges = new Set<string>();
  private dog: Dog | null = null;
  private kit: Record<string, THREE.Object3D> = {};
  private pm: Record<string, THREE.Object3D> = {};
  private launchers: Launcher[] = [];
  private movers: Mover[] = [];
  private coins: THREE.Object3D[] = [];
  private aimLine: THREE.Line | null = null;
  private aimDot: THREE.Mesh | null = null;
  private target: { x: number; y: number; z: number; r: number } | null = null;
  aiming: { c: Launcher; yaw: number; pitch: number; pow: number; dir: number; cool: number } | null = null;
  private flying = false;
  private trailT = 0;
  private cannonCool = 0;
  private heart: THREE.Texture;
  private ropes: THREE.LineSegments;
  owned: Set<string>;
  played = 0;
  oofsTotal = 0;
  private progressT = 0;
  private unlockT = 0;
  private shots: Shot[] = [];
  private drops: Drop[] = [];
  private clouds: THREE.Group[] = [];
  private pears: THREE.Mesh[] = [];
  private pads: { x: number; z: number; r: number; vx: number; vz: number; vy: number; mesh: THREE.Mesh }[] = [];
  private bell: { x: number; z: number; mesh: THREE.Group; swing: number } | null = null;
  private snail: { x: number; z: number; mesh: THREE.Group } | null = null;
  private snailFound = false;
  private rings: { mesh: THREE.Mesh; rOut: number; falling: number; warn: number }[] = [];
  private ringR = [16, 12.5, 9, 5.5];
  private ringStage = 0;
  private ringTimer = 15;
  private markMesh: THREE.Mesh;
  private star: THREE.Texture;
  private zz: THREE.Texture;
  private raf = 0;
  private last = 0;
  private now = 0;
  private shake = 0;
  private geo: THREE.BufferGeometry | null = null;
  private disposed = false;
  paused = true;
  time = 0;
  stats = { bumps: 0, slaps: 0, falls: 0, pears: 0, visited: new Set<string>(), bells: 0, rockBlocks: 0, streak: 0 };
  lastInput = performance.now();
  private o: GameOpts;
  private loopErr = false;
  private peerAt = 0; // 961: when the other iPad last sent its state
  private g = GRAV;
  private rovers: { obj: THREE.Group; ob: { x: number; z: number; r: number }; cx: number; cz: number; rad: number; sp: number; a: number }[] = [];
  private camPos = new THREE.Vector3();
  private ended = false;

  private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement, opts: GameOpts) {
    this.canvas = canvas; this.o = opts;
    if (opts.arena === 'space') this.g = GRAV * 0.5; // 932: low gravity on the planet
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    this.scene.background = new THREE.Color('#8fd3ff');
    this.scene.fog = new THREE.Fog('#bfe6ff', 70, 170);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#6b8fb0', 1.5));
    const sun = new THREE.DirectionalLight('#fff4d6', 1.7); sun.position.set(20, 40, 15); this.scene.add(sun);
    this.star = starTex(); this.zz = zzTex(); this.heart = heartTex();
    this.owned = new Set(opts.owned ?? []); this.played = opts.played ?? 0; this.oofsTotal = opts.oofsTotal ?? 0;
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3));
    this.ropes = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#e53935' })); this.ropes.frustumCulled = false; this.ropes.visible = false; this.scene.add(this.ropes);
    this.markMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 24), new THREE.MeshBasicMaterial({ color: '#c9a2ff', transparent: true, opacity: 0.7 }));
    this.markMesh.visible = false; this.scene.add(this.markMesh);
    this.time = opts.roundSeconds;
    this.buildWorld();
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  async start() {
    const [geo, kit, pm] = await Promise.all([loadGloveGeo().catch(() => null), this.o.arena === 'sky' || this.o.arena === 'space' ? loadKit().catch(() => ({})) : Promise.resolve({}), loadProps().catch(() => ({}))]);
    this.geo = geo; this.kit = kit; this.pm = pm;
    if (this.disposed) return;
    if (this.o.arena === 'sky') this.buildParkour();
    if (this.o.arena === 'space') { this.spaceKit(); const [sol, sp] = await Promise.all([loadSolar(), loadSpace().catch(() => ({} as Record<string, THREE.Object3D>))]); if (this.disposed) return; if (sol) this.spaceSolar(sol); this.spaceStation(sp); }
    if (this.o.arena === 'castle') { const cm = await loadCastle(); if (this.disposed) return; this.buildCastle(cm); }
    this.spawnAll();
    this.last = performance.now();
    const loop = (t: number) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
      // 961: one bad frame never stops the game (keep the loop going and report it once)
      try {
        if (!this.paused) this.tick(dt);
        this.netStep(dt);
        this.animate(dt);
        this.r.render(this.scene, this.cam);
      } catch (err) { if (!this.loopErr) { this.loopErr = true; console.error('Sky Slap frame error', err); } }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf); window.removeEventListener('resize', this.resize);
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { if (m.geometry !== this.geo) m.geometry.dispose(); const mat = m.material; (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose()); } });
    this.r.dispose();
  }

  resize = () => {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  };

  // ---------- world ----------
  private island(id: string, x: number, z: number, r: number, y: number, grass = '#6cc36b') {
    this.surfs.push({ kind: 'disc', x, z, r, y, island: id });
    const g = new THREE.Group(); g.position.set(x, y, z);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.6, 48), new THREE.MeshStandardMaterial({ color: grass, roughness: 0.9 })); top.position.y = -0.3; g.add(top);
    const dirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.99, r * 0.94, 1.4, 48), new THREE.MeshStandardMaterial({ color: '#a9744f', roughness: 1 })); dirt.position.y = -1.3; g.add(dirt);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(r * 0.94, r * 1.3, 10), new THREE.MeshStandardMaterial({ color: '#8a8f98', roughness: 1, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -2 - r * 0.65; g.add(rock);
    this.scene.add(g);
    return g;
  }
  private bridge(x0: number, z0: number, x1: number, z1: number, y: number, rope = false) {
    const w = 3.2;
    const along = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 'x' : 'z';
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1), za = Math.min(z0, z1), zb = Math.max(z0, z1);
    if (along === 'x') this.surfs.push({ kind: 'rect', x0: xa, x1: xb, z0: z0 - w / 2, z1: z0 + w / 2, y, island: 'bridge' });
    else this.surfs.push({ kind: 'rect', x0: x0 - w / 2, x1: x0 + w / 2, z0: za, z1: zb, y, island: 'bridge' });
    const len = along === 'x' ? xb - xa : zb - za;
    const wood = new THREE.MeshStandardMaterial({ color: rope ? '#b98b5a' : '#9c6b3f', roughness: 1 });
    for (let i = 0; i < len; i += 1.1) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? 0.95 : w, 0.25, along === 'x' ? w : 0.95), wood);
      p.position.set(along === 'x' ? xa + i + 0.5 : x0, y - 0.13, along === 'x' ? z0 : za + i + 0.5); this.scene.add(p);
    }
    const ropeMat = new THREE.MeshStandardMaterial({ color: rope ? '#e9d8a6' : '#6b4a2b' });
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 6), ropeMat);
      if (along === 'x') { rail.rotation.z = Math.PI / 2; rail.position.set((xa + xb) / 2, y + 1, z0 + s * (w / 2)); }
      else { rail.rotation.x = Math.PI / 2; rail.position.set(x0, y + 1, (za + zb) / 2 + 0); rail.position.x += s * (w / 2); }
      this.scene.add(rail);
      for (let i = 0; i <= len; i += len / 3) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6), ropeMat);
        if (along === 'x') post.position.set(xa + i, y + 0.5, z0 + s * (w / 2)); else post.position.set(x0 + s * (w / 2), y + 0.5, za + i);
        this.scene.add(post);
      }
    }
  }
  private tree(x: number, z: number, y: number, leaf = '#3f9a4a', size = 1) {
    const t = new THREE.Group(); t.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * size, 0.4 * size, 2.4 * size, 8), new THREE.MeshStandardMaterial({ color: '#7a5233' })); trunk.position.y = 1.2 * size; t.add(trunk);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7 * size, 0), new THREE.MeshStandardMaterial({ color: leaf, flatShading: true })); leaves.position.y = 3.2 * size; t.add(leaves);
    this.scene.add(t); this.obstacles.push({ x, z, r: 0.55 * size, top: y + 4.9 * size });
    this.props.push({ kind: 'tree', x, y, z, obj: t, hits: 0, wob: 0, done: false, tilt: 0 });
    return t;
  }
  private pad(x: number, z: number, y: number, vx: number, vz: number, vy: number) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.3, 24), new THREE.MeshStandardMaterial({ color: '#ff6fa3', emissive: '#7a1d44', emissiveIntensity: 0.4 }));
    m.position.set(x, y + 0.12, z); this.scene.add(m);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.1, 3), new THREE.MeshStandardMaterial({ color: '#ffffff' }));
    arrow.rotation.x = Math.PI / 2 * Math.sign(vz || 1); arrow.position.set(x, y + 0.5, z); this.scene.add(arrow);
    this.pads.push({ x, z, r: 1.4, vx, vz, vy, mesh: m });
  }
  private buildWorld() {
    // clouds below and around
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92 });
    for (let i = 0; i < (this.o.arena === 'space' ? 0 : 22); i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 4; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 3, 10, 8), cloudMat); b.position.set(j * 4 - 6, Math.random() * 1.5, Math.random() * 3); c.add(b); }
      const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 70;
      c.position.set(Math.cos(a) * d, -14 - Math.random() * 16, Math.sin(a) * d);
      this.scene.add(c); this.clouds.push(c);
    }
    const ar = this.o.arena;
    if (ar === 'space') this.buildSpace();
    else if (ar === 'sky') {
      this.island('main', 0, 0, 16, 0);
      this.island('bell', 0, -36, 9, 0, '#7fd07a');
      this.island('orchard', 36, 0, 10, 0, '#8bd36a');
      this.island('lighthouse', -35, 0, 9, 0, '#76c98a');
      this.island('bounce', 0, 34, 8, -3, '#a6dd6e');
      // 933: two more islands. The Meadow is the biggest of all; Peak Isle sits up high.
      this.island('meadow', 40, 40, 20, 0, '#9bd86a');
      this.island('peak', -40, -40, 9, 6, '#8fd0a0');
      // 955: the spinning island, up off Lighthouse Isle
      this.buildSpinner(-46, 40, 4.5, 12, [[-36, 12, 1], [-37.5, 16.5, 2], [-39, 21, 3], [-40.5, 25.5, 4]], '#5bb8ff');
      this.bridge(36, 9.5, 36, 21.5, 0);
      this.bridge(0, -15.5, 0, -27.5, 0);
      this.bridge(15.5, 0, 26.5, 0, 0);
      this.bridge(-15.5, 0, -26.5, 0, 0, true);
      this.tree(-8, -8, 0); this.tree(9, 7, 0, '#4caf50', 0.9); this.tree(-10, 9, 0, '#2f8f3a', 0.8);
      // orchard trees
      this.tree(33, -4, 0, '#7cc24a'); this.tree(39, 4, 0, '#7cc24a', 0.9); this.tree(40, -5, 0, '#7cc24a', 0.8);
      // bell frame
      const bg = new THREE.Group(); bg.position.set(0, 0, -38);
      const postM = new THREE.MeshStandardMaterial({ color: '#7a5233' });
      for (const s of [-1.8, 1.8]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), postM); p.position.set(s, 2.1, 0); bg.add(p); this.obstacles.push({ x: s, z: -38, r: 0.4, top: 4.4 }); }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.4, 0.5), postM); beam.position.y = 4.2; bg.add(beam);
      const swing = new THREE.Group(); swing.position.y = 4;
      const pts = [new THREE.Vector2(0.05, 0), new THREE.Vector2(0.5, -0.2), new THREE.Vector2(0.7, -1), new THREE.Vector2(1.1, -1.8), new THREE.Vector2(1.15, -1.95), new THREE.Vector2(0, -1.95)];
      const bellM = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
      swing.add(bellM); bg.add(swing); this.scene.add(bg);
      this.bell = { x: 0, z: -38, mesh: swing, swing: 0 };
      // lighthouse
      const lh = new THREE.Group(); lh.position.set(-37, 0, -2);
      for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(1.4 - i * 0.15, 1.5 - i * 0.15, 1.6, 20), new THREE.MeshStandardMaterial({ color: i % 2 ? '#ffffff' : '#e53935' })); s.position.y = 0.8 + i * 1.6; lh.add(s); }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshStandardMaterial({ color: '#fff6a8', emissive: '#ffd23f', emissiveIntensity: 0.9 })); lamp.position.y = 7.2; lh.add(lamp);
      this.scene.add(lh); this.obstacles.push({ x: -37, z: -2, r: 1.6, top: 8.1 });
      // the hiding snail (behind the lighthouse, on the far side)
      const sn = new THREE.Group(); sn.position.set(-41.5, 0, 3.5);
      const shell = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.16, 8, 16), new THREE.MeshStandardMaterial({ color: '#c97b3a' })); shell.position.y = 0.4; sn.add(shell);
      const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 4, 8), new THREE.MeshStandardMaterial({ color: '#d9e86a' })); sb.rotation.z = Math.PI / 2; sb.position.set(0.1, 0.14, 0); sn.add(sb);
      this.scene.add(sn); this.snail = { x: -41.5, z: 3.5, mesh: sn };
      // jump pads
      this.pad(0, 12.5, 0, 0, 16.5, 16);
      this.pad(0, 30, -3, 0, -20, 18);
      this.buildFriends();
    } else if (ar === 'castle') {
      this.scene.background = new THREE.Color('#9fd6ff'); // 959: the castle itself is built in start(), once her models load
    } else if (ar === 'classic') {
      this.island('main', 0, 0, 14, 0);
      this.tree(-6, -6, 0); this.tree(7, 5, 0, '#4caf50', 0.8);
      this.decor(-9, 3, 0, 'bush'); this.decor(5, -8, 0, 'flower', '#ff6fa3'); this.decor(9, -2, 0, 'rock'); this.decor(-2, 10, 0, 'mush');
    } else {
      // Shrinking Ring: one platform made of rings that drop away from the outside in.
      this.surfs.push({ kind: 'disc', x: 0, z: 0, r: this.ringR[0], y: 0, island: 'ring' });
      const radii = [...this.ringR, 0];
      const cols = ['#5b7fe0', '#ffd23f', '#ff6fa3', '#7ad36b'];
      for (let i = 0; i < this.ringR.length; i++) {
        const rOut = radii[i], rIn = radii[i + 1];
        const pts = [new THREE.Vector2(Math.max(0.001, rIn), 0), new THREE.Vector2(rOut, 0), new THREE.Vector2(rOut, -1.2), new THREE.Vector2(Math.max(0.001, rIn), -1.2), new THREE.Vector2(Math.max(0.001, rIn), 0)];
        const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.7, side: THREE.DoubleSide }));
        this.scene.add(m); this.rings.push({ mesh: m, rOut, falling: 0, warn: 0 });
      }
      const under = new THREE.Mesh(new THREE.ConeGeometry(5, 8, 10), new THREE.MeshStandardMaterial({ color: '#8a8f98', flatShading: true })); under.rotation.x = Math.PI; under.position.y = -5.2; this.scene.add(under);
    }
  }

  // ---------- 932: Space Base (an orange low gravity planet, after her KayKit Space Base and Kenney Space Kit pictures) ----------
  private terrace(id: string, x0: number, x1: number, z0: number, z1: number, y: number, top = '#e8873a', depth = 5) {
    this.surfs.push({ kind: 'rect', x0, x1, z0, z1, y, island: id });
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), std(top, { roughness: 1 })); cap.position.set(cx, y - 0.3, cz); this.scene.add(cap);
    const side = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, depth, d * 0.98), std('#b85a26', { roughness: 1 })); side.position.set(cx, y - 0.6 - depth / 2, cz); this.scene.add(side);
    const under = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.55, Math.min(w, d) * 0.8, 6), std('#7a3a1a', { roughness: 1 })); under.rotation.x = Math.PI; under.position.set(cx, y - 0.6 - depth - Math.min(w, d) * 0.4, cz); this.scene.add(under);
    // little craters and bumps on top so it reads as a planet
    for (let i = 0; i < Math.round(w * d / 60); i++) {
      const r = 0.5 + Math.random() * 1.1, x = x0 + r + Math.random() * (w - 2 * r), z = z0 + r + Math.random() * (d - 2 * r);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, 0.12, 14), std(i % 2 ? '#d9742c' : '#f19a4c')); c.position.set(x, y + 0.02, z); this.scene.add(c);
    }
  }
  private tube(x0: number, z0: number, x1: number, z1: number, y: number) {
    const w = 3.2, along = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 'x' : 'z';
    const xa = Math.min(x0, x1), xb = Math.max(x0, x1), za = Math.min(z0, z1), zb = Math.max(z0, z1);
    const len = along === 'x' ? xb - xa : zb - za, cx = along === 'x' ? (xa + xb) / 2 : x0, cz = along === 'x' ? z0 : (za + zb) / 2;
    if (along === 'x') this.surfs.push({ kind: 'rect', x0: xa, x1: xb, z0: z0 - w / 2, z1: z0 + w / 2, y, island: 'tube' });
    else this.surfs.push({ kind: 'rect', x0: x0 - w / 2, x1: x0 + w / 2, z0: za, z1: zb, y, island: 'tube' });
    const g = new THREE.Group(); g.position.set(cx, y, cz); if (along === 'z') g.rotation.y = Math.PI / 2;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, w), std('#c9d2e3', { metalness: 0.3 })); floor.position.y = -0.15; g.add(floor);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, len, 20, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
    glass.rotation.z = Math.PI / 2; glass.rotation.x = -Math.PI / 2; glass.position.y = 0.2; g.add(glass);
    for (let i = 0; i <= len; i += 2.5) { const ring = new THREE.Mesh(new THREE.TorusGeometry(2, 0.09, 6, 20, Math.PI), std(i % 5 ? '#ffffff' : '#ff9f1c')); ring.rotation.y = Math.PI / 2; ring.position.set(i - len / 2, 0.2, 0); g.add(ring); }
    this.scene.add(g);
  }
  private domeTower(x: number, z: number, y: number, h = 3) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, h, 8), std('#ff8a3d')); l.position.set(Math.cos(a) * 1.3, h / 2, Math.sin(a) * 1.3); g.add(l); }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 1.6, 20), std('#f4f6fb')); body.position.y = h + 0.8; g.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.93, 1.93, 0.35, 20), std('#3a7bd5', { emissive: '#1d4a99', emissiveIntensity: 0.6 })); band.position.y = h + 0.9; g.add(band);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#ffffff')); dome.position.y = h + 1.6; g.add(dome);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), std('#9aa3b5')); ant.position.y = h + 3.9; g.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a3c' })); tip.position.y = h + 4.5; g.add(tip);
    this.scene.add(g);
    // you can stand on top of the dome deck (jump pads and low gravity get you there)
    this.surfs.push({ kind: 'disc', x, z, r: 1.6, y: y + h + 3.2, island: 'tower' });
    this.obstacles.push({ x, z, r: 1.95, top: y + h + 3.2 });
  }
  private solar(x: number, z: number, y: number, rot: number) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.4, 8), std('#9aa3b5')); post.position.y = 0.7; g.add(post);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.5), std('#1d3a8a', { metalness: 0.5, roughness: 0.3, emissive: '#0d1f55', emissiveIntensity: 0.4 })); panel.position.y = 1.45; panel.rotation.x = -0.5; g.add(panel);
    for (let i = -1; i <= 1; i++) { const line = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 1.52), std('#c9d2e3')); line.position.set(i * 0.65, 1.46, 0); line.rotation.x = -0.5; g.add(line); }
    this.scene.add(g); this.obstacles.push({ x, z, r: 0.6, top: y + 1.8 });
  }
  private crate(x: number, z: number, y: number, color: string, size = 1.2) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = Math.random() * 0.6;
    const box = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), std(color)); box.position.y = size / 2; g.add(box);
    for (const s of [-1, 1]) { const strip = new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, size * 0.16, size * 1.02), std('#e8f0ff')); strip.position.y = size / 2 + s * size * 0.3; g.add(strip); }
    this.scene.add(g);
    // crates are steps: walk into the side, jump on top
    const h = size / 2; this.surfs.push({ kind: 'rect', x0: x - h, x1: x + h, z0: z - h, z1: z + h, y: y + size, island: 'crate' });
    this.obstacles.push({ x, z, r: h * 1.05, top: y + size });
  }
  private rocket(x: number, z: number, y: number) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.3, 24), std('#5a5f68')); pad.position.y = 0.15; g.add(pad);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 7, 20), std('#f4f6fb')); body.position.y = 4.3; g.add(body);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.13, 1.2, 0.6, 20), std('#e53935')); stripe.position.y = 3; g.add(stripe);
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.38, 16), new THREE.MeshStandardMaterial({ color: '#5bb8ff', emissive: '#2a6fb0', emissiveIntensity: 0.6 })); win.position.set(0, 5.6, 1.13); g.add(win);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 20), std('#e53935')); nose.position.y = 9; g.add(nose);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2, 1.3), std('#e53935')); fin.position.set(Math.sin(a) * 1.3, 1.5, Math.cos(a) * 1.3); fin.rotation.y = a; g.add(fin); }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 12), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.85 })); flame.rotation.x = Math.PI; flame.position.y = 0.55; flame.name = 'flame'; g.add(flame);
    // rails out to the pad edge
    for (const s of [-0.7, 0.7]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 9), std('#9aa3b5', { metalness: 0.5 })); rail.position.set(s, 0.06, 7.5); g.add(rail); }
    this.scene.add(g); this.obstacles.push({ x, z, r: 1.5, top: y + 10.4 });
    this.rocketObj = g;
  }
  private rocketObj: THREE.Group | null = null;
  private hangar(x: number, z: number, y: number, rot: number) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 7, 20, 1, true, Math.PI / 2, Math.PI), std('#c9d2e3', { side: THREE.DoubleSide })); shell.rotation.x = Math.PI / 2; g.add(shell);
    const door = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20, 0, Math.PI), std('#2a2f45', { side: THREE.DoubleSide })); door.position.z = 3.52; g.add(door);
    const back = new THREE.Mesh(new THREE.CircleGeometry(3, 20, 0, Math.PI), std('#9aa3b5', { side: THREE.DoubleSide })); back.position.z = -3.5; g.add(back);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.2), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); lamp.position.set(0, 2.85, 3.55); g.add(lamp);
    this.scene.add(g);
    const c = Math.cos(rot), s = Math.sin(rot);
    // 960: solid all the way up, and you can stand on the round roof
    for (const k of [-2.4, 0, 2.4]) { this.obstacles.push({ x: x + s * k, z: z + c * k, r: 2.6, top: y + 3 }); this.surfs.push({ kind: 'disc', x: x + s * k, z: z + c * k, r: 1.9, y: y + 3, island: 'hangar' }); }
  }
  private lander(x: number, z: number, y: number) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.3, 8), std('#ffd23f', { metalness: 0.4 })); body.position.y = 1.7; g.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 0.8, 8), std('#f4f6fb')); top.position.y = 2.75; g.add(top);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.5), std('#ffffff', { side: THREE.DoubleSide })); dish.rotation.x = 2.3; dish.position.set(0.4, 3.6, 0); g.add(dish);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 6), std('#9aa3b5')); l.position.set(Math.cos(a) * 1.25, 0.85, Math.sin(a) * 1.25); l.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); g.add(l); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), std('#9aa3b5')); f.position.set(Math.cos(a) * 1.65, 0.04, Math.sin(a) * 1.65); g.add(f); }
    this.scene.add(g); this.obstacles.push({ x, z, r: 1.4, top: y + 3.15 }); this.surfs.push({ kind: 'disc', x, z, r: 0.9, y: y + 3.15, island: 'lander' });
  }
  private truck(x: number, z: number, y: number, rot: number, rover = false) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, rover ? 2 : 2.8), std(rover ? '#f4f6fb' : '#ff9f1c')); body.position.y = 0.85; g.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.9), std(rover ? '#ff9f1c' : '#f4f6fb')); cab.position.set(0, 1.5, rover ? 0.2 : 0.8); g.add(cab);
    const glassM = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: '#5bb8ff', emissive: '#2a6fb0', emissiveIntensity: 0.4 })); glassM.position.set(0, 1.55, (rover ? 0.2 : 0.8) + 0.46); g.add(glassM);
    if (!rover) { const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.6, 1.4), std('#3f9a4a')); box.position.set(0, 1.5, -0.6); g.add(box); }
    else { const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), std('#9aa3b5')); mast.position.set(0.4, 2.2, -0.5); g.add(mast); const eye = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.22), std('#2a2f45')); eye.position.set(0.4, 2.7, -0.5); g.add(eye); }
    const n = rover ? 3 : 2;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12), std('#2a2f45')); w.rotation.z = Math.PI / 2; w.position.set(s * 0.85, 0.4, (rover ? -0.7 + i * 0.7 : -0.8 + i * 1.6)); g.add(w); }
    this.scene.add(g);
    const ob = { x, z, r: 1.2, top: y + (rover ? 2.9 : 1.85) }; this.obstacles.push(ob);
    if (!rover) this.surfs.push({ kind: 'disc', x, z, r: 1, y: y + 1.85, island: 'truck' });
    return { g, ob };
  }
  private buildSpace() {
    this.scene.background = new THREE.Color('#120d2e');
    this.scene.fog = new THREE.Fog('#1d1446', 90, 230);
    // stars, two planets and a few drifting rocks below
    const sp = new Float32Array(1800 * 3);
    for (let i = 0; i < 1800; i++) { const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 190, q = Math.sqrt(1 - u * u); sp.set([Math.cos(a) * q * r, u * r, Math.sin(a) * q * r], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.1, sizeAttenuation: false, fog: false })); this.scene.add(stars);
    const big = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 20), new THREE.MeshStandardMaterial({ color: '#5bb8ff', emissive: '#1d4a99', emissiveIntensity: 0.5, fog: false, flatShading: true })); big.position.set(-90, 55, -140); this.scene.add(big);
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(40, 2.2, 4, 48), new THREE.MeshBasicMaterial({ color: '#c58bff', fog: false, transparent: true, opacity: 0.7 })); ringM.position.copy(big.position); ringM.rotation.set(1.2, 0.3, 0.2); this.scene.add(ringM);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 20, 14), new THREE.MeshStandardMaterial({ color: '#e8e2d0', emissive: '#55503f', emissiveIntensity: 0.6, fog: false, flatShading: true })); moon.position.set(110, 40, 60); this.scene.add(moon);
    for (let i = 0; i < 14; i++) { const a = Math.random() * Math.PI * 2, d = 45 + Math.random() * 50; const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + Math.random() * 2.5, 0), std('#8a5a3c')); rk.position.set(Math.cos(a) * d, -10 - Math.random() * 20, Math.sin(a) * d); this.scene.add(rk); this.clouds.push(rk as unknown as THREE.Group); }
    // the planet: a big base terrace with tube bridges out to the landing pad, the crater and the hangar flats; a high ridge to jump up to
    this.terrace('base', -14, 14, -14, 14, 0);
    this.terrace('landing', -38, -22, -9, 9, 0, '#e07c34');
    this.terrace('crater', 22, 40, -10, 10, 0, '#f0913f');
    this.terrace('hangars', -16, 16, 22, 38, 0, '#e5853c');
    this.terrace('ridge', -12, 12, -36, -22, 3, '#f2a058', 6);
    this.tube(-14, 0, -22, 0, 0); this.tube(14, 0, 22, 0, 0); this.tube(0, 14, 0, 22, 0);
    // 955: the spinning island, up off the crater
    this.buildSpinner(40, 34, 4, 11, [[34, 13, 1.5], [35.5, 17, 2.7], [37, 21, 3.6]], '#c58bff');
    // stepping rocks up to the ridge, and floating rocks from the crater over to the ridge (parkour)
    this.surfs.push({ kind: 'disc', x: -6, z: -17.5, r: 1.5, y: 1.5, island: 'rock' });
    const step = (x: number, z: number, y: number, r: number) => { this.surfs.push({ kind: 'disc', x, z, r, y, island: 'rock' }); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.6, 1.2, 7), std('#c8692e')); m.position.set(x, y - 0.6, z); this.scene.add(m); const u = new THREE.Mesh(new THREE.ConeGeometry(r * 0.6, r * 1.4, 7), std('#7a3a1a')); u.rotation.x = Math.PI; u.position.set(x, y - 1.2 - r * 0.7, z); this.scene.add(u); };
    step(-6, -17.5, 1.5, 1.5);
    // domed towers on orange legs, with decks on top
    this.domeTower(-9, -9, 0); this.domeTower(9, 9, 0, 2.4); this.domeTower(-6, -30, 3, 3.4); this.domeTower(36, 7, 0);
    // solar panels on the ridge and by the crater
    for (let i = 0; i < 4; i++) this.solar(2 + i * 2.8, -31, 3, 0);
    this.solar(36, -6, 0, 0.4); this.solar(33, -7, 0, 0.4);
    // red and green crates (step on them)
    this.crate(-10, 6, 0, '#e53935'); this.crate(-8.8, 6, 0, '#3f9a4a'); this.crate(-9.4, 6, 1.2, '#e53935');
    this.crate(10, -6, 0, '#3f9a4a', 1.4); this.crate(11.6, 9, 0, '#e53935', 1.4); this.crate(11.6, 9, 1.4, '#3f9a4a', 1.2); this.crate(-36, -7, 0, '#e53935'); this.crate(-34.8, -7.2, 0, '#e53935'); this.crate(28, 6, 0, '#3f9a4a');
    this.crate(-13, 25, 0, '#3f9a4a', 1.5); this.crate(-13, 25, 1.5, '#e53935', 1.1);
    // the rocket on the landing pad, landers, the hangars and a truck
    this.rocket(-32, -3, 0);
    this.lander(-25, -6, 0); this.lander(25, 7, 0);
    this.hangar(-8, 33, 0, 0); this.hangar(8, 33, 0, 0);
    this.truck(12, 25, 0, 0.3);
    // rovers drive slow loops (bump into them)
    for (const [cx, cz, rad, spd] of [[0, 0, 6.5, 0.25], [31, 0, 5, -0.3], [0, 29, 4, 0.35]] as const) {
      const { g, ob } = this.truck(cx + rad, cz, 0, 0, true);
      this.rovers.push({ obj: g, ob, cx, cz, rad, sp: spd, a: 0 });
    }
    // jump pads and cannons
    this.pad(4, -11, 0, 0, -9, 15);
    this.pad(4, -24, 3, 0, 9, 10);
    this.pad(-30, 6, 0, 0, 0, 20);
    this.launcher(5, 11, 0, Math.PI / 4);
    this.launcher(-34, 6, 0, Math.PI / 2);
    this.launcher(38, -2, 0, -Math.PI / 2);
  }
  // Pieces from her KayKit Platformer and Prototype zips: floating steps from the crater up to the ridge, and a sliding platform out by the landing pad.
  private spaceKit() {
    this.block(25, -13.5, 1, 2, 'blue', 'kit'); this.block(21.5, -18, 2, 2, 'red', 'kit'); this.block(17, -21.5, 3, 2, 'yellow', 'kit');
    this.mover(-18, -17, 1.5, 3, 0, 0.6, 'green');
    this.block(-18, -24, 3, 4, 'blue', 'kit');
    // 936: hidden glove chests on the Space Base
    this.chest(-25, 3, 0, 'rocketboost'); this.chest(31, 0, 0, 'craterpop'); this.chest(-8, -34, 3, 'moonwalk');
    this.chest(9, 9, 5.6, 'domehop'); this.chest(0, 36, 0, 'spacetruck'); this.chest(-18, -24.8, 3, 'stargazer');
  }
  // 941: her solar system model hangs in the sky over the Space Base. Each planet has a spot on top to stand on,
  // and pads on the planets hop you from one to the next (a pad on the base sends you up to Mars).
  private spaceSolar(model: THREE.Object3D) {
    const S = 14, O = new THREE.Vector3(0, 22, 0);
    const g = model.clone(); g.scale.setScalar(S); g.position.copy(O); this.scene.add(g); g.updateMatrixWorld(true);
    const P: [string, number, number, number][] = [['sun', 0.45, 4.1, 1.05], ['mercury', 1.1, 2.96, 0.12], ['venus', -0.58, 2.6, 0.14], ['earth', 0.28, 1.72, 0.17], ['mars', 0.19, 0.6, 0.14], ['jupiter', 1.67, -1.08, 0.57], ['saturn', -1.62, -1.95, 0.45], ['uranus', 0.95, -2.97, 0.25], ['neptune', -0.46, -3.77, 0.25]];
    const top: Record<string, THREE.Vector3> = {};
    const ray = new THREE.Raycaster();
    for (const [id, x, z, r] of P) {
      const wx = O.x + x * S, wz = O.z + z * S;
      // 965: look around the planet for its real top, so you stand on it (never inside it) and the pads sit on the top layer
      let hit: THREE.Vector3 | null = null; const R = r * S;
      for (let ix = -2; ix <= 2; ix++) for (let iz = -2; iz <= 2; iz++) {
        const sx = wx + ix * R * 0.12, sz = wz + iz * R * 0.12;
        ray.set(new THREE.Vector3(sx, 200, sz), new THREE.Vector3(0, -1, 0));
        const h = ray.intersectObject(g, true)[0];
        if (h && (!hit || h.point.y > hit.y)) hit = h.point.clone();
      }
      if (!hit) continue;
      top[id] = hit;
      this.surfs.push({ kind: 'disc', x: hit.x, z: hit.z, r: Math.max(2.4, R * 0.6), y: hit.y, island: id });
      // 965: the planet is solid: you can't fall into it or walk through it
      this.obstacles.push({ x: hit.x, z: hit.z, r: R * 0.85, top: hit.y });
    }
    const hop = (from: THREE.Vector3, to: THREE.Vector3, edge = 1.5) => this.hopPad(from, to, edge);
    const base = new THREE.Vector3(-2, 0, 9);
    const chain: [string, string][] = [['mars', 'earth'], ['earth', 'venus'], ['venus', 'mercury'], ['mercury', 'sun'], ['mars', 'jupiter'], ['jupiter', 'uranus'], ['uranus', 'neptune'], ['neptune', 'saturn'], ['saturn', 'mars']];
    if (top.mars) hop(base, top.mars, 0);
    for (const [a, b] of chain) if (top[a] && top[b]) hop(top[a], top[b]);
    if (top.sun) hop(top.sun, new THREE.Vector3(0, 0, 2), 3);
  }
  // A small pad at the edge of a spot that throws you in an arc to land on another spot.
  private hopPad(from: THREE.Vector3, to: THREE.Vector3, edge = 1.5, T = 1.8) {
    const d = new THREE.Vector3(to.x - from.x, 0, to.z - from.z).normalize();
    const px = from.x + d.x * edge, pz = from.z + d.z * edge;
    // 965: the planets are solid now, so pick a flight time whose arc goes over every planet in the way
    const clear = (t: number) => {
      const vy = (to.y - from.y) / t + 0.5 * this.g * t;
      for (let i = 1; i < 40; i++) {
        const u = (i / 40) * t, x = px + (to.x - px) * (u / t), z = pz + (to.z - pz) * (u / t), y = from.y + vy * u - 0.5 * this.g * u * u;
        for (const ob of this.obstacles) if (ob.top !== undefined && Math.hypot(x - ob.x, z - ob.z) < ob.r + 0.45 && y < ob.top - 0.25 && y > ob.top - 12) return false;
      }
      return true;
    };
    for (let t = T; t <= T + 2.5; t += 0.1) if (clear(t)) { T = t; break; }
    this.pad(px, pz, from.y, (to.x - px) / T, (to.z - pz) / T, (to.y - from.y) / T + 0.5 * this.g * T);
    this.pads[this.pads.length - 1].r = 1.1; // 965: a bit bigger so it always catches you
    this.pads[this.pads.length - 1].mesh.scale.set(0.75, 1, 0.75);
  }
  // Make a model something you can stand on: look straight down on a grid and keep the upward facing spots as floor.
  private landable(obj: THREE.Object3D, id: string, cell = 1) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), n = new THREE.Vector3();
    const tops: THREE.Vector3[] = [];
    for (let z = box.min.z + cell / 2; z < box.max.z; z += cell) {
      let run: { x0: number; x1: number; y: number } | null = null;
      const flush = () => { if (run) this.surfs.push({ kind: 'rect', x0: run.x0, x1: run.x1, z0: z - cell / 2, z1: z + cell / 2, y: run.y, island: id }); run = null; };
      for (let x = box.min.x + cell / 2; x < box.max.x; x += cell) {
        ray.set(new THREE.Vector3(x, box.max.y + 1, z), down);
        const h = ray.intersectObject(obj, true)[0];
        if (!h || !h.face) { flush(); continue; }
        n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
        if (Math.abs(n.y) < 0.6) { flush(); continue; }
        const y = h.point.y; tops.push(h.point.clone());
        if (run && Math.abs(y - run.y) < 0.2) { run.x1 = x + cell / 2; run.y = Math.max(run.y, y); }
        else { flush(); run = { x0: x - cell / 2, x1: x + cell / 2, y }; }
      }
      flush();
    }
    return tops;
  }
  private spaceStation(m: Record<string, THREE.Object3D>) {
    // the asteroid belt climbs from the landing pad side up toward the station
    if (m.asteroids) {
      const a = m.asteroids.clone(); a.scale.setScalar(8); a.position.set(-44, 8, -8); a.rotation.set(0, Math.PI / 2, 0.24); this.scene.add(a);
      const tops = this.landable(a, 'asteroid', 0.7);
      if (tops.length) {
        const low = tops.reduce((p, c) => (c.y < p.y ? c : p)), high = tops.reduce((p, c) => (c.y > p.y ? c : p));
        this.hopPad(new THREE.Vector3(-36, 0, 7), low, 0, 1.4);
        this.spaceEnds = { low, high };
      }
    }
    if (m.station) {
      const s = m.station.clone(); s.scale.setScalar(0.6); s.position.set(-46, 12, -50); this.scene.add(s);
      const tops = this.landable(s, 'station', 1);
      if (tops.length) {
        const deck = tops.reduce((p, c) => (Math.hypot(c.x + 46, c.z + 50) < Math.hypot(p.x + 46, p.z + 50) ? c : p));
        if (this.spaceEnds) this.hopPad(this.spaceEnds.high, deck, 0);
        this.hopPad(deck, new THREE.Vector3(-30, 0, 0), 1.6, 2.2);
      }
    }
    // her rover model drives the rover loops
    if (m.rover) for (const r of this.rovers) {
      for (const c of [...r.obj.children]) c.visible = false;
      const v = m.rover.clone(); v.scale.setScalar(0.42); v.rotation.y = Math.PI; r.obj.add(v);
    }
  }

  // ---------- 959: Castle Keep, from her Kenney Castle Kit and Nature Kit ----------
  /** Put one of her castle models down: `w` is how wide it ends up, `h` (if given) how tall. Its bottom sits at `y`. */
  private cput(m: Record<string, THREE.Object3D>, name: string, x: number, y: number, z: number, w: number, ry = 0, h?: number, fallback?: () => THREE.Object3D) {
    const src = m[name];
    const o = src ? src.clone() : fallback ? fallback() : new THREE.Mesh(new THREE.BoxGeometry(w, h ?? w, w), std('#a7adb8'));
    o.rotation.y = ry; o.updateMatrixWorld(true);
    let b = new THREE.Box3().setFromObject(o); const sz = b.getSize(new THREE.Vector3());
    const s = w / Math.max(0.001, Math.max(sz.x, sz.z));
    o.scale.set(s, h ? h / Math.max(0.001, sz.y) : s, s); o.updateMatrixWorld(true);
    b = new THREE.Box3().setFromObject(o);
    o.position.set(x - (b.min.x + b.max.x) / 2, y - b.min.y, z - (b.min.z + b.max.z) / 2);
    this.scene.add(o);
    return { o, h: b.max.y - b.min.y };
  }
  /** A stone step or block you can stand on, solid from the ground up. */
  private stone(x: number, z: number, top: number, size = 2, from = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, top - from, size), std('#b9bec8', { roughness: 1 })); mesh.position.set(x, from + (top - from) / 2, z); this.scene.add(mesh);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(size * 1.02, 0.12, size * 1.02), std('#d6dae2')); cap.position.set(x, top - 0.05, z); this.scene.add(cap);
    const h = size / 2; this.surfs.push({ kind: 'rect', x0: x - h, x1: x + h, z0: z - h, z1: z + h, y: top, island: 'stairs' });
    this.obstacles.push({ x, z, r: h * 1.05, top });
  }
  /** A straight stretch of castle wall you can walk along the top of. */
  private wallRun(m: Record<string, THREE.Object3D>, x0: number, z0: number, x1: number, z1: number, H: number) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 3.6)), seg = len / n, ry = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? 0 : Math.PI / 2;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.cput(m, 'wall', x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, seg, ry, H); }
    for (let d = 0; d <= len; d += 1.2) { const t = d / len; this.obstacles.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, r: 0.95, top: H }); }
    const T = 0.9; // half the walkway
    this.surfs.push({ kind: 'rect', x0: Math.min(x0, x1) - (ry ? T : 0), x1: Math.max(x0, x1) + (ry ? T : 0), z0: Math.min(z0, z1) - (ry ? 0 : T), z1: Math.max(z0, z1) + (ry ? 0 : T), y: H, island: 'wall' });
  }
  /** A tower: a base, `mids` middle floors and a pointed roof (or a flat top you can stand on). Returns the height of its top. */
  private towerAt(m: Record<string, THREE.Object3D>, kind: 'square' | 'hexagon', x: number, z: number, y: number, w: number, mids: number, roof: boolean) {
    let at = y;
    const base = this.cput(m, `tower-${kind}-base`, x, at, z, w, 0, kind === 'square' ? w * 0.9 : undefined, () => new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, w, kind === 'square' ? 4 : 6), std('#b9bec8'))); at += base.h;
    for (let i = 0; i < mids; i++) at += this.cput(m, kind === 'square' ? (i % 2 ? 'tower-square-mid' : 'tower-square-mid-windows') : 'tower-hexagon-mid', x, at, z, w, 0, kind === 'square' ? w * 0.9 : undefined, () => new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, w, kind === 'square' ? 4 : 6), std('#c4c9d2'))).h;
    const flat = at;
    if (roof) at += this.cput(m, kind === 'square' ? 'tower-square-top-roof-high' : 'tower-hexagon-roof', x, at, z, w * (kind === 'square' ? 1 : 1.05), 0, undefined, () => new THREE.Mesh(new THREE.ConeGeometry(w / 1.6, w, kind === 'square' ? 4 : 6), std('#3a6fd8'))).h;
    // solid all the way up; the flat top (or the roof point) is a spot to stand on
    this.obstacles.push({ x, z, r: w / 2 + 0.15, top: roof ? at : flat });
    if (roof) this.surfs.push({ kind: 'disc', x, z, r: 0.9, y: at, island: 'tower' });
    else this.surfs.push({ kind: 'rect', x0: x - w / 2, x1: x + w / 2, z0: z - w / 2, z1: z + w / 2, y: flat, island: 'tower' });
    return flat;
  }
  /** A nature or castle model that is solid and can be stood on (trees, bushes, rocks, siege engines). */
  private solid(m: Record<string, THREE.Object3D>, name: string, x: number, z: number, y: number, w: number, r: number, ry = Math.random() * Math.PI * 2) {
    const { h } = this.cput(m, name, x, y, z, w, ry);
    this.obstacles.push({ x, z, r, top: y + h });
    this.surfs.push({ kind: 'disc', x, z, r: Math.max(0.5, r * 0.7), y: y + h, island: 'prop' });
  }
  private buildCastle(m: Record<string, THREE.Object3D>) {
    this.scene.fog = new THREE.Fog('#bfe3ff', 90, 220);
    const H = 3.2, C = 13, TW = 4.4;
    // the keep's island, and three more islands around it
    this.island('keep', 0, 0, 24, 0, '#79c66a');
    this.island('hex', 0, -46, 10, 0, '#83cc72');
    this.island('grove', 46, 4, 11, 0, '#8bd36a');
    this.island('camp', -44, 8, 9, 0, '#7fc479');
    this.bridge(0, -24.5, 0, -36.5, 0);
    this.bridge(24.5, 4, 35.5, 4, 0, true);
    // a courtyard of walls with a gate on the north and south sides and square towers at the corners
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) if (!(sx < 0 && sz < 0)) this.towerAt(m, 'square', sx * C, sz * C, 0, TW, 1, true);
    const tall = this.towerAt(m, 'square', -C, -C, 0, TW, 2, false); // the tall tower you can stand on, with a cannon on top
    const e = C - TW / 2, g = 3.4;
    this.wallRun(m, -C, -e, -C, e, H); this.wallRun(m, C, -e, C, e, H);
    for (const zz of [-C, C]) {
      this.wallRun(m, -e, zz, -g, zz, H); this.wallRun(m, g, zz, e, zz, H);
      // an open archway: a stone beam across the top (you walk underneath, or along the top)
      const beam = new THREE.Mesh(new THREE.BoxGeometry(g * 2 + 0.6, 0.8, 1.8), std('#c4c9d2', { roughness: 1 })); beam.position.set(0, H + 0.2, zz); this.scene.add(beam);
      for (let k = -2; k <= 2; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 1.8), std('#b0b6c1')); c.position.set(k * 1.6, H + 0.85, zz); this.scene.add(c); }
      for (const sx of [-1, 1]) this.obstacles.push({ x: sx * (g - 0.3), z: zz, r: 0.7, top: H + 0.6 });
      this.surfs.push({ kind: 'rect', x0: -g, x1: g, z0: zz - 0.9, z1: zz + 0.9, y: H + 0.6, island: 'wall' });
    }
    // stone stairs up to the wall walk (west and east)
    for (let i = 0; i < 3; i++) { this.stone(-C + 2, 7 - i * 2, i + 1); this.stone(C - 2, -7 + i * 2, i + 1); }
    // banners on the walls and a flag on the tall tower
    for (const [x, z, ry] of [[-C, -5, Math.PI / 2], [-C, 5, Math.PI / 2], [C, -5, -Math.PI / 2], [C, 5, -Math.PI / 2], [-7, C, 0], [7, C, 0], [-7, -C, Math.PI], [7, -C, Math.PI]] as const) this.cput(m, 'flag-banner-long', x, H, z, 0.9, ry);
    this.cput(m, 'flag', -C + 1.4, tall, -C + 1.4, 1.4, 0);
    // a jump pad in the courtyard throws you up onto the tall tower; its cannon fires you anywhere
    this.hopPad(new THREE.Vector3(-7, 0, -7), new THREE.Vector3(-C + 0.9, tall, -C + 0.9), 0, 1.6);
    this.launcher(-C - 0.9, -C - 0.9, tall, Math.PI * 1.25);
    this.launcher(7, 18, 0, 0);
    // a trebuchet in the courtyard corner, a catapult outside the south gate
    this.solid(m, 'siege-trebuchet', 8, -8, 0, 3.2, 1.4, -Math.PI / 4);
    this.solid(m, 'siege-catapult', -9, 18, 0, 2.6, 1.1, 0.4);
    // trees, rocks, bushes and flowers around the walls
    const ring: [string, number, number, number, number][] = [
      ['n_tree_oak', -18, -18, 3, 0.7], ['tree-large', 18, -17, 3.2, 0.7], ['n_tree_pineRoundA', 19, 16, 2.8, 0.6], ['n_tree_default', -19, 15, 3, 0.7],
      ['tree-small', -21, -4, 2.2, 0.5], ['n_tree_oak', 20, -6, 2.6, 0.6], ['tree-large', -6, -20, 2.8, 0.6], ['n_tree_pineRoundA', 9, -20.5, 2.4, 0.5],
      ['n_rock_largeA', -16, 21, 2.6, 1], ['rocks-large', 16, 21, 2.2, 0.9], ['n_plant_bushLarge', -21, 10, 1.8, 0.7], ['n_plant_bushLarge', 21, 10, 1.8, 0.7],
    ];
    for (const [n, x, z, w, r] of ring) this.solid(m, n, x, z, 0, w, r);
    const tiny = (n: string, x: number, z: number, y = 0, w = 0.7) => this.cput(m, n, x, y, z, w, Math.random() * 6);
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2 + 0.1, d = 16.5 + (i % 3) * 2; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 3 || Math.abs(z - 4) < 2.5 || Math.abs(z - 8) < 2.5) continue; tiny(['n_flower_redA', 'n_flower_yellowA', 'n_flower_purpleA', 'n_mushroom_red'][i % 4], x, z); }
    for (const [x, z] of [[-4, 4], [5, 6], [-6, -3], [4, -4]] as const) tiny(['n_flower_yellowA', 'n_flower_redA', 'n_flower_purpleA', 'n_flower_redA'][(x + 9) % 4], x, z);
    this.solid(m, 'n_log', -18, 4, 0, 1.6, 0.6, 0.3);
    // the hexagon tower on its own island, across the north bridge
    this.towerAt(m, 'hexagon', 0, -49, 0, 5, 1, true);
    this.solid(m, 'n_tree_pineRoundA', -6, -44, 0, 2.6, 0.6); this.solid(m, 'n_tree_oak', 6, -43, 0, 2.6, 0.6); this.solid(m, 'siege-ballista', 5, -51, 0, 2.2, 0.9, Math.PI);
    // the grove: an orchard of trees, and steps up to the spinning island
    for (const [x, z] of [[42, 0], [50, 2], [44, 9], [51, 8], [47, -3]] as const) this.solid(m, ['n_tree_oak', 'n_tree_default', 'tree-large'][(x + z) % 3 < 0 ? 0 : (x + z) % 3], x, z, 0, 2.8, 0.6);
    this.buildSpinner(46, -31, 4, 10, [[46, -10.5, 1], [46, -14.5, 2], [46, -18.5, 3]], '#e53935');
    // the camp: siege engines and a jump pad there and back
    this.solid(m, 'siege-catapult', -46, 4, 0, 2.6, 1.1, Math.PI / 2); this.solid(m, 'siege-ballista', -42, 12, 0, 2.2, 0.9, Math.PI / 2);
    this.solid(m, 'n_tree_default', -49, 11, 0, 2.8, 0.6); this.solid(m, 'rocks-large', -40, 3, 0, 1.8, 0.8);
    this.hopPad(new THREE.Vector3(-21, 0, 8), new THREE.Vector3(-41, 0, 8), 0, 1.8);
    this.hopPad(new THREE.Vector3(-37.5, 0, 8), new THREE.Vector3(-19, 0, 8), 0, 1.8);
  }
  private spaceEnds: { low: THREE.Vector3; high: THREE.Vector3 } | null = null;
  private tickSpace(dt: number) {
    for (const r of this.rovers) {
      if (!this.o.calm) r.a += r.sp * dt;
      const x = r.cx + Math.cos(r.a) * r.rad, z = r.cz + Math.sin(r.a) * r.rad;
      r.obj.position.set(x, 0, z); r.obj.rotation.y = -r.a + (r.sp > 0 ? Math.PI : 0);
      r.ob.x = x; r.ob.z = z;
    }
    const fl = this.rocketObj?.getObjectByName('flame');
    if (fl) fl.scale.y = 0.8 + Math.sin(this.now * 18) * 0.2;
  }

  private surfaceAt(x: number, z: number, maxY: number): { y: number; island: string } | null {
    let best: { y: number; island: string } | null = null;
    for (const s of this.surfs) {
      if (s.until !== undefined && s.until < this.now) continue;
      const inside = s.kind === 'disc' ? (x - s.x) ** 2 + (z - s.z) ** 2 <= s.r * s.r : x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1;
      const y = s.kind === 'disc' && (s.sx || s.sz) ? s.y + (x - s.x) * (s.sx ?? 0) + (z - s.z) * (s.sz ?? 0) : s.y; // 955: the tilting island
      if (inside && y <= maxY + 0.6 && (!best || y > best.y)) best = { y, island: s.island };
    }
    return best;
  }

  // ---------- fighters ----------
  private makeFighter(id: number, name: string, isPlayer: boolean, g: Glove, color: string): Fighter {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
    const skin = new THREE.MeshStandardMaterial({ color: ['#ffd9b8', '#f1c27d', '#c68642', '#8d5524', '#ffe0bd', '#e0ac69'][id % 6], roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.7, 6, 14), mat); body.position.y = 0.8; group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), skin); head.position.y = 1.85; group.add(head);
    const eyeM = new THREE.MeshBasicMaterial({ color: '#1d2238' });
    for (const s of [-0.14, 0.14]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), eyeM); e.position.set(s, 1.92, 0.35); group.add(e); }
    const arm = new THREE.Group(); arm.position.set(0.85, 1.0, 0); group.add(arm);
    const gl = this.armGlove(arm, g);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: '#9aa3b5', flatShading: true, roughness: 1 })); rock.position.y = 1; rock.visible = false; group.add(rock);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; this.scene.add(shadow);
    let ring: THREE.Mesh | undefined;
    if (isPlayer) {
      ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; this.scene.add(ring);
      const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTex(), depthTest: false })); arrow.scale.set(0.8, 0.8, 1); arrow.position.y = 3; group.add(arrow);
    }
    const fxg = new THREE.Group(); group.add(fxg);
    const zz = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.zz, transparent: true })); zz.scale.set(1.4, 1.4, 1); zz.position.set(0.5, 2.8, 0); zz.visible = false; group.add(zz);
    this.scene.add(group);
    return {
      id, name, isPlayer, glove: g, color, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, grounded: true, move: { x: 0, z: 0 },
      cool: 0, abilityCool: 0, ragdoll: 0, frozen: 0, slow: 0, grace: 2, out: false, respawnIn: 0, lastHitBy: null, lastHitAt: -99,
      boost: 0, fly: 0, stone: false, snooze: 0, tall: 0, fade: 0, float: 0, granite: 0, champ: 0, dash: 0, dashSpeed: 0, twirl: 0, mark: null, markAt: 0,
      target: null, think: 0, wander: null, react: 0, padT: 0, stuckT: 0, stuckX: 0, stuckZ: 0,
      group, body, head, arm, gloveMesh: gl, rock, shadow, ring, zz, mats: [mat, skin], swing: 0, island: 'main',
      st: {}, by: {}, rdir: new THREE.Vector3(1, 0, 0), hoverY: 0, hideAs: '', ang: 0, carryPow: 50, spdN: 2,
      temp: 0, team: null, decoy: false, gone: false,
      streak: 0, combo: 0, comboAt: -9, kin: 0, lastSlap: 0, windup: 0, marks: {}, rogue: { p: 0, s: 0, r: 0 },
      fxg, parts: {},
      nid: '', remote: false, side: 0, net: null,
    };
  }
  /** Puts a glove (and its spoon or twin) on an arm; returns the main glove. */
  private armGlove(arm: THREE.Group, g: Glove): THREE.Group {
    const gl = this.geo ? gloveObject(this.geo, g) : new THREE.Group();
    if (!this.geo) gl.add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ color: g.tint ?? '#ffffff' })));
    gl.position.set(0, 0, 0.15); arm.add(gl);
    if (g.prop === 'spoon' && this.pm.spoon) { const sp = this.pm.spoon.clone(); sp.scale.setScalar(0.6); sp.rotation.x = Math.PI / 2; sp.position.set(0, 0.05, 1.5); arm.add(sp); }
    if (g.ability === 'twin' && this.geo) { const g2 = gloveObject(this.geo, g); g2.position.set(-1.7, 0, 0.15); g2.scale.x = -1; arm.add(g2); }
    return gl;
  }
  /** 958: change a fighter's glove in the middle of a game. */
  private setGlove(f: Fighter, g: Glove) {
    if (f.glove.id === g.id) return;
    for (const c of [...f.arm.children]) { f.arm.remove(c); c.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && m.geometry !== this.geo) m.geometry.dispose(); }); }
    f.gloveMesh = this.armGlove(f.arm, g); f.glove = g;
    f.stone = false; f.mark = null; if (f === this.player) this.markMesh.visible = false;
    f.abilityCool = Math.min(g.abilityCooldown, 1.5); f.cool = Math.max(f.cool, 0.3);
    this.puff(f.pos.clone().setY(f.pos.y + 1));
  }
  /** 958: the student taps a glove on their hot bar. */
  swapGlove(id: string): boolean {
    const p = this.player; if (!p || p.out || this.aiming || this.paused) return false;
    const g = gloveById(id); if (!g || g.id === p.glove.id) return false;
    this.setGlove(p, g); this.o.gloveId = g.id; sfx.pop();
    this.o.net?.send('glove', { to: p.nid, g: g.id });
    return true;
  }
  private spawnPoint(avoid?: THREE.Vector3): THREE.Vector3 {
    const R = this.o.arena === 'ring' ? this.ringR[this.ringStage] - 2 : this.o.arena === 'classic' ? 11 : 12;
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R;
      const p = new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d);
      if (this.obstacles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 1)) continue;
      if (avoid && p.distanceTo(avoid) < 6) continue;
      if (this.fighters.some((f) => !f.out && f.pos.distanceTo(p) < 1.6)) continue;
      return p;
    }
    // 944: a crowded island (lots of opponents): any open-ish spot away from the middle
    const a = Math.random() * Math.PI * 2, d = R * (0.4 + Math.random() * 0.6);
    return new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d);
  }
  private shirt(f: Fighter, color: string) { f.color = color; (f.mats[0] as THREE.MeshStandardMaterial).color.set(color); }
  private tag(f: Fighter, text: string, color: string, y: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTex(text, color), transparent: true, depthTest: false }));
    s.scale.set(3, 0.75, 1); s.position.y = y; s.renderOrder = 10; s.name = 'nameTag'; f.group.add(s);
  }
  private spawnAll() {
    for (const f of this.fighters) {
      this.scene.remove(f.group, f.shadow); if (f.ring) this.scene.remove(f.ring);
      for (const o of [f.group, f.shadow, ...(f.ring ? [f.ring] : [])]) o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { if (m.geometry !== this.geo) m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    }
    this.fighters = [];
    const forced = !freeGloves(this.o.arena);
    const pg = gloveById(forced ? 'classic' : this.o.gloveId);
    this.player = this.makeFighter(0, 'You', true, pg, '#3a4fb0');
    this.player.pos.set(0, 0, this.o.arena === 'ring' ? 0 : 4);
    this.fighters.push(this.player);
    const net = this.o.net;
    if (net) {
      const host = net.role === 'host', side = net.team ? 1 : 0;
      // 956: 1v1 host blue, joiner red; same team both blue and the bots red
      const BLUE = '#2f6fe0', RED = '#e53935';
      const myShirt = net.team || host ? BLUE : RED, peerShirt = net.team || !host ? BLUE : RED;
      this.shirt(this.player, myShirt);
      const peer = this.makeFighter(50, net.peer.name, false, gloveById(forced ? 'classic' : net.peer.glove), peerShirt);
      this.tag(this.player, net.me || 'You', myShirt, 3.7); this.tag(peer, net.peer.name, peerShirt, 2.9);
      this.player.nid = host ? 'h' : 'g'; peer.nid = host ? 'g' : 'h'; peer.remote = true; this.player.side = side; peer.side = side;
      const hx = -3, gx = 3; this.player.pos.set(host ? hx : gx, 0, 4); peer.pos.set(host ? gx : hx, 0, 4);
      this.fighters.push(peer);
    }
    const shop = GLOVES.filter((g) => !g.badge && !g.hidden && g.id !== 'boulder');
    const nb = net ? net.roster.length : this.o.bots;
    for (let i = 0; i < nb; i++) {
      const g = net ? gloveById(net.roster[i].glove) : forced ? gloveById('classic') : shop[Math.floor(Math.random() * shop.length)];
      const f = this.makeFighter(i + 1, net ? net.roster[i].name : BOT_NAMES[i % BOT_NAMES.length], false, g, net?.team ? ['#e53935', '#c62828', '#ef5350'][i % 3] : BOT_COLORS[i % BOT_COLORS.length]);
      if (net) { f.nid = `b${i}`; f.remote = net.role === 'guest'; }
      if (this.o.arena === 'ring') { const a = (i / this.o.bots) * Math.PI * 2; f.pos.set(Math.cos(a) * 10, 0, Math.sin(a) * 10); }
      else f.pos.copy(this.spawnPoint(this.player.pos));
      f.yaw = Math.atan2(-f.pos.x, -f.pos.z);
      f.think = Math.random(); f.grace = 1.5;
      this.fighters.push(f);
    }
    this.snapCamera();
  }

  newRound() {
    this.robT = 0; this.robOn = false; this.robOut = false;
    for (const f of this.fighters) if (f.boss) { f.gone = true; this.scene.remove(f.group, f.shadow); }
    this.fighters = this.fighters.filter((f) => !f.gone);
    this.time = this.o.roundSeconds; this.ended = false;
    this.stats = { bumps: 0, slaps: 0, falls: 0, pears: 0, visited: new Set(), bells: 0, rockBlocks: this.stats.rockBlocks, streak: 0 };
    this.clearNew(); this.acts = {}; this.mysteryThisRound = false;
    for (const z of this.zones) { this.scene.remove(z.obj); this.disposeObj(z.obj); } this.zones = [];
    for (const b of this.bees) { this.scene.remove(b.obj); this.disposeObj(b.obj); } this.bees = [];
    for (const g of this.gifts) { this.scene.remove(g.obj); this.disposeObj(g.obj); } this.gifts = [];
    this.surfs = this.surfs.filter((x) => x.until === undefined);
    for (const pr of this.props) { pr.hits = 0; pr.done = false; pr.tilt = 0; pr.wob = 0; }
    if (this.dog) this.dog.gave = false;
    this.leaveCannon(true); this.flying = false;
    for (const s of this.shots) { this.scene.remove(s.mesh); this.disposeObj(s.mesh); } this.shots = [];
    for (const d of this.drops) this.scene.remove(d.mesh); this.drops = [];
    this.obstacles = this.obstacles.filter((o) => o.until === undefined);
    if (this.o.arena === 'ring') {
      this.ringStage = 0; this.ringTimer = 15;
      (this.surfs[0] as Extract<Surf, { kind: 'disc' }>).r = this.ringR[0];
      for (const r of this.rings) { r.falling = 0; r.warn = 0; r.mesh.position.y = 0; r.mesh.visible = true; (r.mesh.material as THREE.MeshStandardMaterial).emissive.set('#000000'); }
    }
    this.placePears();
    this.markMesh.visible = false;
    if (this.geo) this.spawnAll();
    this.checkUnlocks();
  }
  private placePears() {
    for (const p of this.pears) this.scene.remove(p); this.pears = [];
    if (this.o.arena !== 'sky') return;
    const spots: [number, number, number][] = [[36, 6, 0], [31, 3, 0], [-31, 5, 0], [5, -39, 0], [-3, 36, -3]];
    const m = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#b07a00', emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.4 });
    for (const [x, z, y] of spots) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), m); p.scale.y = 1.25; p.position.set(x, y + 0.8, z); this.scene.add(p); this.pears.push(p); }
  }

  // ---------- input ----------
  setMove(x: number, z: number) { if (!this.player) return; this.player.move.x = x; this.player.move.z = z; if (x || z) this.lastInput = performance.now(); }
  jump() {
    this.lastInput = performance.now(); const p = this.player;
    if (this.aiming || !p) return;
    if (this.paused || p.out || !p.grounded || p.ragdoll > 0 || p.frozen > 0 || p.stone || p.snooze > 0 || this.blocked(p) || this.S(p, 'stick')) return;
    p.vel.y = 11; p.grounded = false; sfx.jump(); this.act('jump');
  }
  slap() {
    this.lastInput = performance.now();
    if (this.paused || !this.player) return;
    if (this.aiming) { this.fireCannon(); return; }
    const p = this.player;
    if (p.out || p.cool > 0 || p.ragdoll > 0 || p.frozen > 0 || p.stone || p.snooze > 0 || this.blocked(p)) return;
    // auto-aim: turn toward the closest player in reach
    const reach = this.reachOf(p);
    let best: Fighter | null = null, bd = 1e9;
    for (const f of this.fighters) { if (f === p || f.out || f.gone || this.friends(p, f)) continue; const d = this.flatDist(p, f); if (d < reach + 0.6 && d < bd) { bd = d; best = f; } }
    if (best) p.yaw = Math.atan2(best.pos.x - p.pos.x, best.pos.z - p.pos.z);
    this.doSlap(p);
    if (!best) this.touchProps(p, reach);
    // the bell
    if (this.bell && Math.hypot(p.pos.x - this.bell.x, p.pos.z - this.bell.z) < reach + 1.6 && !best) {
      this.bell.swing = 1; sfx.bell(); this.stats.bells += 1; this.o.on({ type: 'bell', n: this.stats.bells });
      this.burst(new THREE.Vector3(this.bell.x, 3, this.bell.z), 1.2);
      if (this.stats.bells === 5) this.o.on({ type: 'badge', id: 'bell_ringer' });
    }
  }
  ability() {
    this.lastInput = performance.now();
    if (this.paused || this.aiming || !this.player) return;
    const p = this.player; const g = p.glove;
    if (g.passive || p.out || p.ragdoll > 0 || p.frozen > 0 || this.blocked(p)) return;
    if (g.ability === 'stone') { p.stone = !p.stone; p.abilityCool = g.abilityCooldown; sfx.ability(); return; }
    if (g.ability === 'rewind') {
      if (p.mark && this.now - p.markAt < 12) { this.puff(p.pos); p.pos.copy(p.mark); p.vel.set(0, 0, 0); this.puff(p.pos); p.mark = null; this.markMesh.visible = false; p.abilityCool = g.abilityCooldown; sfx.ability(); }
      else if (p.abilityCool <= 0 && p.grounded) { p.mark = p.pos.clone(); p.markAt = this.now; this.markMesh.position.set(p.pos.x, p.pos.y + 0.07, p.pos.z); this.markMesh.visible = true; sfx.pop(); this.o.on({ type: 'toast', text: 'Marker dropped. Press again within 12 seconds to zip back.' }); }
      return;
    }
    if (p.abilityCool > 0 || p.stone || p.snooze > 0) return;
    if (this.useAbility(p)) { p.abilityCool = g.abilityCooldown; sfx.ability(); this.act('power'); }
  }
  abilityLabel(): string {
    const p = this.player; if (!p) return ''; const g = p.glove;
    if (g.passive) return 'Always on';
    if (g.ability === 'stone') return p.stone ? 'Unrock' : 'Rock';
    if (g.ability === 'rewind') return p.mark ? 'Zip back' : 'Mark';
    return ({ zoom: 'Zoom', snooze: 'Nap', block: 'Block', frost: 'Snowball', blink: 'Blink', tall: 'Grow', boing: 'Boing', twirl: 'Twirl', switch: 'Switch', drill: 'Drill', fade: 'Fade', freeze: 'Freeze', kaboom: 'Kaboom', gust: 'Gust', harvest: 'Pear', breeze: 'Float', granite: 'Granite', ding: 'Ding', champ: 'Power', crown: 'Dash' } as Record<string, string>)[g.ability] ?? 'Power';
  }

  private fwd(f: Fighter) { return new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)); }
  private flatDist(a: Fighter, b: Fighter) { return Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z); }
  private reachOf(f: Fighter) { return (f.glove.reach + f.rogue.r) * Math.max(1, this.scaleOf(f) * (f.tall > 0 ? 1 : 1)); }
  private blocked(f: Fighter) { return ['ice', 'stone', 'bubble', 'zap', 'dance', 'carry', 'swing', 'float'].some((k) => this.S(f, k)); }
  private nearest(f: Fighter, max: number) { let best: Fighter | null = null, bd = max; for (const o of this.fighters) { if (o === f || o.out || o.gone || this.friends(f, o)) continue; const d = this.flatDist(f, o); if (d < bd) { bd = d; best = o; } } return best; }

  private useAbility(p: Fighter): boolean {
    const g = p.glove; const fw = this.fwd(p);
    switch (g.ability) {
      case 'zoom': p.boost = 1.6; return true;
      case 'snooze': p.snooze = 3; p.vel.x = p.vel.z = 0; return true;
      case 'tall': p.tall = 5; return true;
      case 'boing': if (!p.grounded) return false; p.vel.y = 22; p.vel.x += fw.x * 4; p.vel.z += fw.z * 4; p.grounded = false; sfx.boing(); return true;
      case 'blink': this.puff(p.pos); p.pos.x += fw.x * 6; p.pos.z += fw.z * 6; this.puff(p.pos); return true;
      case 'fade': p.fade = 4; return true;
      case 'breeze': p.float = 3.5; p.vel.y = Math.max(p.vel.y, 8); p.grounded = false; return true;
      case 'granite': p.granite = 4; return true;
      case 'champ': p.champ = 5; return true;
      case 'twirl': p.twirl = 0.6; for (const o of this.fighters) { if (o !== p && !o.out && this.flatDist(p, o) < 3.6) this.hit(p, o, 1, true); } this.ringWave(p.pos, 3.6); return true;
      case 'drill': p.dash = 0.8; p.dashSpeed = 18; return true;
      case 'crown': p.dash = 0.55; p.dashSpeed = 24; return true;
      case 'kaboom': {
        for (const o of this.fighters) { if (o === p || o.out) continue; const d = this.flatDist(p, o); if (d < 7.5) { const dir = new THREE.Vector3(o.pos.x - p.pos.x, 0, o.pos.z - p.pos.z).normalize(); this.knock(o, dir.x, dir.z, 75 * (1 - d / 15), p); } }
        this.confetti(p.pos); playCue('slap_heavy', 0.8); if (!this.o.calm) this.shake = 0.5; return true;
      }
      case 'gust': {
        for (const o of this.fighters) { if (o === p || o.out) continue; const d = new THREE.Vector3(o.pos.x - p.pos.x, 0, o.pos.z - p.pos.z); const len = d.length(); if (len < 11 && d.normalize().dot(fw) > 0.55) this.knock(o, d.x, d.z, 44, p); }
        this.ringWave(p.pos.clone().addScaledVector(fw, 4), 3); return true;
      }
      case 'ding': { for (const o of this.fighters) if (o !== p && !o.out && this.flatDist(p, o) < 6.5) o.frozen = 1.6; sfx.bell(); this.ringWave(p.pos, 6.5); return true; }
      case 'freeze': { const t = this.nearest(p, 13); if (!t) { this.o.on({ type: 'toast', text: 'Nobody close enough to freeze.' }); return false; } t.frozen = 2.5; this.puff(t.pos); return true; }
      case 'switch': {
        const t = this.nearest(p, 15); if (!t) { this.o.on({ type: 'toast', text: 'Nobody close enough to switch with.' }); return false; }
        const a = p.pos.clone(); p.pos.copy(t.pos); t.pos.copy(a); p.vel.set(0, 0, 0); t.vel.set(0, 0, 0); this.puff(p.pos); this.puff(t.pos); return true;
      }
      case 'frost': case 'harvest': {
        const kind = g.ability === 'frost' ? 'frost' : 'pear';
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ color: kind === 'frost' ? '#eaf6ff' : '#ffd23f', emissive: kind === 'frost' ? '#6fb7ff' : '#b07a00', emissiveIntensity: 0.4 }));
        m.position.set(p.pos.x + fw.x, p.pos.y + 1.3, p.pos.z + fw.z); this.scene.add(m);
        this.shots.push({ mesh: m, vel: fw.clone().multiplyScalar(24), life: 1.3, owner: p, kind, t: 0, r: 0.35, hit: new Set() }); return true;
      }
      case 'block': {
        const x = p.pos.x + fw.x * 3.2, z = p.pos.z + fw.z * 3.2;
        const s = this.surfaceAt(x, z, p.pos.y + 1);
        const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), new THREE.MeshStandardMaterial({ color: '#c0533a', roughness: 0.9 }));
        m.position.set(x, (s?.y ?? p.pos.y) + 8, z); this.scene.add(m);
        this.drops.push({ mesh: m, vy: 0, landed: false, until: this.now + 9, x, z, owner: p }); return true;
      }
      case 'fx': return g.fx ? this.useFx(p, g.fx) : false;
      default: return false;
    }
  }

  private doSlap(a: Fighter) {
    if (this.S(a, 'disarm')) { a.cool = 0.3; return; }
    a.cool = a.glove.cooldown; a.swing = 0.22;
    if (this.modOf(a) === 'overheat') { // 1000 Overheat: a heat gauge in place of a cooldown
      const x = this.X(a); x.heat = (x.heat ?? 0) + 1;
      if (x.heat === 6 && a.isPlayer) this.o.on({ type: 'toast', text: 'Your glove is getting hot!' });
      if (x.heat >= 9) { x.heat = 0; a.cool = 3; this.puff(a.pos.clone().setY(a.pos.y + 1.4)); tone(1400, 0.4, 'sine', 0.05, 900); if (a.isPlayer) this.o.on({ type: 'toast', text: 'Too hot! Cooling down for 3 seconds.' }); }
    }
    a.windup = this.now - a.lastSlap; a.lastSlap = this.now;
    const reach = this.reachOf(a); const fw = this.fwd(a); const sc = Math.max(1, this.scaleOf(a));
    const hits = this.fighters.filter((o) => o !== a && !o.out && !o.gone && !this.friends(a, o) && this.flatDist(a, o) < reach + 0.6 && Math.abs(o.pos.y - a.pos.y) < 2.5 * sc)
      .filter((o) => new THREE.Vector3(o.pos.x - a.pos.x, 0, o.pos.z - a.pos.z).normalize().dot(fw) > 0.2)
      .sort((x, y) => this.flatDist(a, x) - this.flatDist(a, y))
      .slice(0, a.glove.ability === 'twin' ? 2 : 1);
    if (hits.length) { a.combo = this.now - a.comboAt < 2 ? a.combo + 1 : 0; a.comboAt = this.now; }
    for (const o of hits) this.hit(a, o, 1, false);
    // Tickle Doll: every swing also bumps the bot with the doll
    for (const o of this.fighters) if (this.S(o, 'doll') && o.by.doll === a && !hits.includes(o) && !o.out) { const d = new THREE.Vector3(o.pos.x - a.pos.x, 0, o.pos.z - a.pos.z).normalize(); if (this.knock(o, d.x, d.z, 24, a)) this.burst(o.pos.clone().setY(o.pos.y + 1.3), 0.7); }
    if (!hits.length && a.isPlayer) tone(240, 0.08, 'triangle', 0.04, 160);
  }

  private hit(a: Fighter, o: Fighter, scale: number, quiet: boolean) {
    if (this.friends(a, o)) return;
    if (o.padT > 0 && !a.isPlayer && !a.remote) return; // 951
    let power = a.glove.power * scale;
    if (!a.isPlayer) power *= BOT_LEVELS[this.o.botLevel].slapPower;
    if (a.glove.ability === 'lucky') power *= [0.4, 0.7, 1, 1.3, 2.2][Math.floor(Math.random() * 5)];
    if (a.champ > 0) power *= 2;
    if (o.isPlayer && o.grace > 0) { this.burst(o.pos, 0.6); return; }
    const dir = new THREE.Vector3(o.pos.x - a.pos.x, 0, o.pos.z - a.pos.z); if (dir.lengthSq() < 0.001) dir.copy(this.fwd(a)); dir.normalize();
    const at = o.pos.clone(); at.y += 1.3;
    // 929: powers of the newer gloves
    if (this.S(o, 'phase') || this.S(o, 'wisp')) { this.puff(o.pos); return; }
    const om = this.modOf(o), am = this.modOf(a);
    if (om === 'dodge' && Math.random() < 0.45) { this.puff(o.pos); if (o.isPlayer) this.o.on({ type: 'toast', text: 'Dodged!' }); return; }
    if (this.S(o, 'mirror') || this.S(o, 'parry')) {
      const twice = this.S(o, 'parry'); this.knock(a, -dir.x, -dir.z, power * (twice ? 2 : 1.1), o);
      this.burst(a.pos.clone().setY(a.pos.y + 1.3), 1.2); playCue(twice ? 'slap_heavy' : 'slap', 0.6);
      if (o.isPlayer) this.o.on({ type: 'toast', text: twice ? 'Parry!' : 'Bounced back!' }); return;
    }
    // 1000 Bodyguard: nothing lands from behind or from the sides
    if (this.S(o, 'guard') && new THREE.Vector3(a.pos.x - o.pos.x, 0, a.pos.z - o.pos.z).normalize().dot(this.fwd(o)) < 0.3) { this.puff(at); tone(700, 0.1, 'square', 0.04); if (o.isPlayer) this.o.on({ type: 'toast', text: 'Nope! Your bodyguard blocked it.' }); return; }
    if (this.S(o, 'shield') && new THREE.Vector3(a.pos.x - o.pos.x, 0, a.pos.z - o.pos.z).normalize().dot(this.fwd(o)) > 0.1) { this.burst(at, 0.6); tone(900, 0.1, 'square', 0.04); return; }
    if (am === 'patience') power *= 1 + Math.min(1.2, a.windup / 3);
    if (am === 'streak') power *= 1 + Math.min(1, a.streak * 0.15);
    if (am === 'combo') power *= 1 + Math.min(1, a.combo * 0.2);
    if (am === 'kinetic' && a.kin > 0) { power *= 1 + a.kin * 0.3; a.kin = 0; }
    if (am === 'mark') { const m = (a.marks[o.id] ?? 0) + 1; a.marks[o.id] = m % 3; if (m >= 3) power *= 2.4; }
    if (am === 'rage' && this.S(a, 'fired')) power *= 1.7;
    if (am === 'rogue') power *= 1 + a.rogue.p;
    // 1000: her 30 new gloves
    if (am === 'skydiver') power *= 1 + Math.min(1, this.heightAbove(a) / 5) * 0.8;
    if (am === 'brink' && this.nearEdge(a)) power *= 1.35;
    if (am === 'underdog') power *= Math.min(40, a.glove.power + 3 * (this.X(a).falls ?? 0)) / a.glove.power;
    if (am === 'siphon') power *= 1 + (this.X(a).w ?? 0) * 0.05;
    if (this.S(o, 'spot')) power *= 1.5;
    if (this.S(a, 'turfOn')) power *= 1.3;
    if (a.isPlayer && !o.remote) this.airBadge(o);
    if (am === 'juggler') { const x = this.X(o); x.jug = o.grounded ? 1 : (x.jug ?? 0) + 1; if (x.jug > 1) { power *= 1 + Math.min(1.5, (x.jug - 1) * 0.25); if (a.isPlayer) this.o.on({ type: 'toast', text: `${x.jug}x combo!` }); } }
    if (this.S(a, 'sticky') && !o.remote) { this.steal(a, o); }
    if (this.S(a, 'hat') && !o.remote) { o.st.hat = a.st.hat; o.by.hat = a.by.hat; a.st.hat = 0; tone(1500, 0.08, 'square', 0.04); if (o.isPlayer) this.o.on({ type: 'toast', text: 'You got the ticking hat! Slap someone to pass it on.' }); else if (a.isPlayer) this.o.on({ type: 'toast', text: 'You passed the hat!' }); }
    if (this.S(a, 'ticktock') && !o.remote) { // 1000 Tick Tock: wind the clock now, every push goes off later
      const x = this.X(o); x.tt = Math.min(110, (x.tt ?? 0) + power); o.st.tt = Math.max(o.st.tt ?? 0, a.st.ticktock + 0.1); o.by.tt = a;
      this.ringWave(o.pos, 0.9); tone(1800, 0.05, 'square', 0.04);
      if (a.isPlayer) { const n = CONFIG.slapsPerHit; this.stats.slaps += n; this.o.on({ type: 'slap', slaps: n }); }
      return;
    }
    if (this.S(a, 'homer')) { power *= 2.6; a.st.homer = 0; }
    if (this.S(a, 'spy')) { power *= 1.9; a.st.spy = 0; }
    if (this.S(a, 'gold') || this.S(a, 'golem') || this.S(a, 'titan')) power *= 1.4;
    if (this.S(a, 'power')) power *= 1.6;
    if (this.S(a, 'tiny')) power *= 0.5;
    if (a.glove.ability === 'magnet') { dir.negate(); power *= 1.1; }
    const landed = this.knock(o, dir.x, dir.z, power, a);
    if (!landed) { this.burst(at, 0.6); tone(150, 0.12, 'square', 0.05); if (o.isPlayer || o.stone) { if (o.isPlayer && o.stone) { this.stats.rockBlocks += 1; this.o.on({ type: 'blocked' }); if (this.stats.rockBlocks === 25) this.o.on({ type: 'badge', id: 'rock_steady' }); } } return; }
    if (om === 'kinetic') o.kin = Math.min(5, o.kin + 1);
    this.afterHit(a, o, power, am);
    if (a.isPlayer) this.act('hit');
    if (om === 'rage') o.st.fired = 5;
    const heavy = power >= 48;
    const twin = a.glove.ability === 'twin';
    if (!quiet || a.isPlayer) playCue(heavy ? 'slap_heavy' : twin ? 'slap_double' : 'slap', a.isPlayer || o.isPlayer ? 0.75 : 0.35);
    this.burst(at, heavy ? 1.6 : 1); if (twin) { const b = at.clone(); b.x += 0.5; this.burst(b, 0.9); }
    if ((heavy || o.isPlayer) && !this.o.calm) this.shake = Math.max(this.shake, heavy ? 0.35 : 0.15);
    if (a.isPlayer) { const n = CONFIG.slapsPerHit * (twin ? 2 : 1) * (am === 'tipjar' ? 2 : 1); this.stats.slaps += n; this.o.on({ type: 'slap', slaps: n }); }
  }

  private knock(o: Fighter, dx: number, dz: number, power: number, by: Fighter | null, force = false): boolean {
    if (by && by === o) return false; // 948: your own powers never push or move you
    if (by && !by.isPlayer && !by.remote && o.padT > 0) return false; // 951: bots can't knock you while a launch pad throws you
    if (o.remote) { this.o.net?.send('hit', { to: o.nid, by: by?.nid ?? '', dx, dz, p: power, f: force }); return true; }
    if (o.stone || o.granite > 0 || this.S(o, 'gold') || this.S(o, 'megarock')) return false;
    if (!force && (this.S(o, 'carry') || this.S(o, 'swing') || this.S(o, 'jockey'))) return false;
    let v = power * 0.45; if (o.snooze > 0) v *= 0.35; if (o.boss) v *= 0.5; // 953: Rob is heavy
    const ow = this.nx.get(o)?.w; if (ow) v *= Math.max(0.5, 1 - ow * 0.06); // 1000 Siphon: heavier is harder to push, lighter is easier
    if (this.modOf(o) === 'brink' && this.nearEdge(o)) v *= 0.4; // 1000 Brink
    if (this.S(o, 'chunky')) v *= 0.3; if (this.S(o, 'golem')) v *= 0.4; if (this.S(o, 'titan')) v *= 0.25; if (this.S(o, 'tiny')) v *= 1.5; if (this.S(o, 'ice')) v *= 1.3;
    if (this.S(o, 'bubble')) { o.st.bubble = 0; this.puff(o.pos); }
    o.st.float = 0; o.st.stick = 0; o.st.leash = 0;
    o.vel.x = dx * v; o.vel.z = dz * v; o.vel.y = 6 + power * 0.04; o.grounded = false; o.pos.y += 0.05;
    o.ragdoll = CONFIG.ragdollSeconds; o.dash = 0;
    if (by) { o.lastHitBy = by; o.lastHitAt = this.now; }
    // 1000 Buddy Cuffs: the cuffed partner gets yanked along
    const m = this.S(o, 'cuff') ? o.by.cuff : null;
    if (m && !m.out && !m.remote && m !== by) { m.vel.set(o.vel.x * 0.8, o.vel.y * 0.8, o.vel.z * 0.8); m.grounded = false; m.pos.y += 0.05; m.ragdoll = CONFIG.ragdollSeconds; if (by) { m.lastHitBy = by; m.lastHitAt = this.now; } }
    return true;
  }

  // ---------- simulation ----------
  private tick(dt: number) {
    this.now += dt;
    if (this.ended) return;
    this.time -= dt;
    // the ring shrinks
    if (this.o.arena === 'ring') {
      this.ringTimer -= dt;
      const next = this.rings[this.ringStage];
      if (next && this.ringStage < this.rings.length - 1) {
        if (this.ringTimer <= 2.5 && next.warn === 0) { next.warn = 1; this.o.on({ type: 'toast', text: 'The outside ring is about to drop. Move in!' }); }
        if (this.ringTimer <= 0) {
          next.falling = 0.001; this.ringStage += 1; this.ringTimer = 15; sfx.drop();
          (this.surfs[0] as Extract<Surf, { kind: 'disc' }>).r = this.ringR[this.ringStage];
          this.o.on({ type: 'ringDrop', left: this.rings.length - this.ringStage });
        }
      }
      for (const r of this.rings) { if (r.falling > 0) { r.falling += dt; r.mesh.position.y -= dt * (4 + r.falling * 20); if (r.mesh.position.y < -60) r.mesh.visible = false; } }
    }
    const lvl = BOT_LEVELS[this.o.botLevel];
    this.tickMovers(dt);
    if (this.rovers.length) this.tickSpace(dt);
    if (this.spinner) this.tickSpinner(dt);
    this.tickCannon(dt);
    for (const f of this.fighters) {
      if (f.remote) continue;
      if (f === this.player && this.aiming) { for (const k of ['cool', 'abilityCool', 'grace'] as const) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt); continue; }
      if (f.out) {
        if (f.respawnIn > 0) { f.respawnIn -= dt; if (f.respawnIn <= 0) this.respawn(f); }
        continue;
      }
      for (const k of ['cool', 'abilityCool', 'fly', 'ragdoll', 'frozen', 'slow', 'grace', 'boost', 'tall', 'fade', 'float', 'granite', 'champ', 'twirl', 'swing', 'padT'] as const) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt);
      if (f.snooze > 0) { f.snooze -= dt; if (f.snooze <= 0) { f.snooze = 0; f.boost = 2; } }
      for (const k in f.st) { const v = f.st[k]; if (v > 0) { f.st[k] = Math.max(0, v - dt); if (f.st[k] === 0) this.endStatus(f, k); } }
      this.tickNew(f, dt);
      if (f.temp > 0) { f.temp -= dt; if (f.temp <= 0) { this.puff(f.pos); this.removeFighter(f); continue; } }
      if (!f.isPlayer) { this.brain(f, dt, lvl.speed, lvl.targetsStudent); this.botCannon(f); }
      if (this.S(f, 'steer')) { const r = f.by.steer; if (r && !r.out && this.S(r, 'jockey')) { if (r.isPlayer) { f.move.x = r.move.x; f.move.z = r.move.z; } } else f.st.steer = 0; }
      if (this.S(f, 'ink') && !f.isPlayer) { f.move.x = Math.sin(this.now * 2 + f.id) * 0.5; f.move.z = Math.cos(this.now * 1.3 + f.id) * 0.5; }
      // carried, swung around, or riding piggyback: stuck to someone else
      const pin = this.pinned(f, dt);
      if (pin) { f.pos.copy(pin); f.vel.set(0, 0, 0); f.grounded = false; if (f.isPlayer && f.move.x) f.yaw = Math.atan2(f.move.x, f.move.z); continue; }
      // movement
      let mx = f.move.x, mz = f.move.z;
      if (this.S(f, 'flip')) { mx = -mx; mz = -mz; }
      const can = f.ragdoll <= 0 && f.frozen <= 0 && !f.stone && f.snooze <= 0 && !this.busy(f);
      if (!can) { mx = 0; mz = 0; }
      if (this.S(f, 'dance')) f.twirl = Math.max(f.twirl, 0.1);
      let sp = WALK * f.glove.speed * (f.isPlayer ? 1 : lvl.speed);
      if (f.boost > 0) sp *= 1.7; if (f.slow > 0) sp *= 0.45; if (f.granite > 0) sp *= 0.5; if (f.tall > 0) sp *= 1.15;
      sp *= this.speedMul(f);
      const hover = (this.S(f, 'ride') || this.S(f, 'ufo') || this.S(f, 'jet') || this.S(f, 'drift')) && f.ragdoll <= 0;
      const slip = this.S(f, 'slip');
      const wasAir = !f.grounded;
      if (mx || mz) f.yaw = Math.atan2(mx, mz);
      if (f.dash > 0 && can) {
        f.dash -= dt; const fw = this.fwd(f); f.vel.x = fw.x * f.dashSpeed; f.vel.z = fw.z * f.dashSpeed; f.twirl = Math.max(f.twirl, 0.1);
        for (const o of this.fighters) if (o !== f && !o.out && o.ragdoll <= 0 && this.flatDist(f, o) < 1.6) this.hit(f, o, 1.1, true);
      } else if ((f.grounded || hover) && can) {
        const k = Math.min(1, dt * (slip ? 0.9 : 12)); f.vel.x += (mx * sp - f.vel.x) * k; f.vel.z += (mz * sp - f.vel.z) * k;
      } else if (f.grounded) {
        const k = slip ? 1 : Math.exp(-dt * (f.ragdoll > 0 ? 3 : 10)); f.vel.x *= k; f.vel.z *= k;
      } else if (can && f.fly <= 0 && (mx || mz)) {
        // a little steering in the air, without ever stopping a jump short
        const k = Math.min(1, dt * 2.5); const nx = f.vel.x + (mx * sp - f.vel.x) * k, nz = f.vel.z + (mz * sp - f.vel.z) * k;
        const before = Math.hypot(f.vel.x, f.vel.z), after = Math.hypot(nx, nz);
        const keep = after < before && before > sp ? before / Math.max(after, 0.001) : 1;
        f.vel.x = nx * keep; f.vel.z = nz * keep;
      }
      if (this.S(f, 'leash')) { const b = f.by.leash; if (b && !b.out) { const dx = b.pos.x - f.pos.x, dz = b.pos.z - f.pos.z, d = Math.hypot(dx, dz); if (d > 2.2) { f.vel.x = (dx / d) * 9; f.vel.z = (dz / d) * 9; } else { f.vel.x = 0; f.vel.z = 0; } f.yaw = Math.atan2(dx, dz); } else f.st.leash = 0; }
      if (this.S(f, 'rocket')) { f.vel.x = f.rdir.x * 16; f.vel.z = f.rdir.z * 16; f.yaw = Math.atan2(f.rdir.x, f.rdir.z); }
      const drift = this.S(f, 'float') || this.S(f, 'bubble');
      if (this.S(f, 'float')) f.vel.set(f.rdir.x * 3.2, 2.2, f.rdir.z * 3.2);
      if (this.S(f, 'bubble')) f.vel.set(0, 1.2, 0);
      if (f.stone || this.S(f, 'stick')) { f.vel.x = 0; f.vel.z = 0; }
      const prevY = f.pos.y;
      if (hover) f.vel.y = THREE.MathUtils.clamp((f.hoverY - f.pos.y) * 4, -6, 10);
      else if (!drift) {
        const lift = f.float > 0 || this.S(f, 'lift');
        f.vel.y -= this.g * (lift ? 0.22 : this.S(f, 'lowgrav') ? 0.35 : 1) * dt;
        if (lift) f.vel.y = Math.max(f.vel.y, -2.5);
      }
      f.pos.addScaledVector(f.vel, dt);
      // obstacles
      for (const ob of this.obstacles) { if (ob.until !== undefined && ob.until < this.now) continue; const dx = f.pos.x - ob.x, dz = f.pos.z - ob.z, d = Math.hypot(dx, dz), min = ob.r + 0.45; if (d < min && d > 0.0001 && f.pos.y < (ob.top ?? 4) - 0.25 && prevY < (ob.top ?? 4) - 0.25 && f.pos.y > (ob.top === undefined ? -99 : (ob.top - 12))) { f.pos.x = ob.x + (dx / d) * min; f.pos.z = ob.z + (dz / d) * min; } }
      // ground
      const s = this.surfaceAt(f.pos.x, f.pos.z, prevY);
      if (s && f.pos.y <= s.y && prevY >= s.y - 0.5 && !this.S(f, 'nofloor')) {
        f.pos.y = s.y; f.vel.y = 0; f.grounded = true; f.island = s.island;
        if (f.isPlayer && this.o.arena === 'sky' && ISLES.includes(s.island) && !this.stats.visited.has(s.island)) {
          this.stats.visited.add(s.island); this.o.on({ type: 'island', n: this.stats.visited.size });
          if (this.stats.visited.size === ISLES.length) this.o.on({ type: 'badge', id: 'cloud_hopper' });
        }
      } else f.grounded = false;
      if (f.grounded) f.padT = 0;
      if (f.grounded && wasAir && this.S(f, 'slam')) { f.st.slam = 0; this.shock(f, 4.5, 50); }
      if (f === this.player && this.flying) { f.twirl = Math.max(f.twirl, 0.1); this.trailT -= dt; if (this.trailT <= 0) { this.trailT = 0.07; this.puff(f.pos.clone().setY(f.pos.y + 0.8)); } if (f.grounded) this.landed(f); }
      if (f.grounded && this.S(f, 'pogo') && can) { if (wasAir) this.shock(f, 2.8, 30); f.vel.y = 10; f.grounded = false; f.pos.y += 0.02; }
      this.contactFx(f);
      // jump pads
      if (f.grounded) for (const pd of this.pads) if (Math.hypot(f.pos.x - pd.x, f.pos.z - pd.z) < pd.r && Math.abs(f.pos.y - pd.mesh.position.y) < 0.6) {
        f.vel.set(pd.vx, pd.vy, pd.vz); f.fly = 1.3; f.padT = 4; f.grounded = false; f.pos.y += 0.1; f.yaw = Math.atan2(pd.vx, pd.vz); f.ragdoll = 0; if (f.isPlayer) sfx.boing();
      }
      // 963/964: trying to move but not getting anywhere? Pop up out of whatever you're stuck in
      if ((mx || mz) && f.fly <= 0 && f.dash <= 0) {
        f.stuckT += dt;
        if (f.stuckT >= 0.9) { if (Math.hypot(f.pos.x - f.stuckX, f.pos.z - f.stuckZ) < 0.35) this.unstick(f); f.stuckT = 0; f.stuckX = f.pos.x; f.stuckZ = f.pos.z; }
      } else { f.stuckT = 0; f.stuckX = f.pos.x; f.stuckZ = f.pos.z; }
      if (f.pos.y < OUT_Y) this.fall(f);
    }
    this.fighters = this.fighters.filter((f) => !f.gone);
    this.tickZones(dt); this.tickBees(dt); this.tickGifts(); this.tickProps(); this.tickDog(dt);
    this.played += dt; this.progressT += dt; this.unlockT += dt; this.robT += dt;
    if (!this.robOn && !this.robOut && !this.o.net && freeGloves(this.o.arena) && this.robT > 40) this.spawnRob();
    if (this.unlockT >= 1) { this.unlockT = 0; this.checkUnlocks(); }
    if (this.progressT >= 5) { this.progressT = 0; this.o.on({ type: 'progress', played: this.played, oofs: this.oofsTotal }); this.checkUnlocks(); }
    // people bump apart
    for (let i = 0; i < this.fighters.length; i++) for (let j = i + 1; j < this.fighters.length; j++) {
      const a = this.fighters[i], b = this.fighters[j]; if (a.out || b.out) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.95 && d > 0.0001 && Math.abs(a.pos.y - b.pos.y) < 1.5) { const push = (0.95 - d) / 2; const ax = a.stone ? 0 : 1, bx = b.stone ? 0 : 1; a.pos.x -= (dx / d) * push * ax; a.pos.z -= (dz / d) * push * ax; b.pos.x += (dx / d) * push * bx; b.pos.z += (dz / d) * push * bx; }
    }
    // snowballs and pears
    for (const sh of this.shots) {
      if (sh.kind === 'fx') { this.tickFxShot(sh, dt); continue; }
      sh.life -= dt; sh.vel.y -= 4 * dt; sh.mesh.position.addScaledVector(sh.vel, dt);
      for (const o of this.fighters) {
        if (o === sh.owner || o.out) continue;
        if (Math.hypot(o.pos.x - sh.mesh.position.x, o.pos.z - sh.mesh.position.z) < 1 && Math.abs(o.pos.y + 1 - sh.mesh.position.y) < 1.6) {
          const d = sh.vel.clone().setY(0).normalize();
          if (sh.kind === 'frost') { o.slow = 3.2; this.knock(o, d.x, d.z, 14, sh.owner); } else this.knock(o, d.x, d.z, 42, sh.owner);
          this.puff(sh.mesh.position); playCue('slap', 0.5); sh.life = 0; break;
        }
      }
    }
    this.shots = this.shots.filter((sh) => { if (sh.life > 0) return true; this.scene.remove(sh.mesh); this.disposeObj(sh.mesh); return false; });
    // falling blocks
    for (const d of this.drops) {
      if (!d.landed) {
        d.vy -= this.g * dt; d.mesh.position.y += d.vy * dt;
        const s = this.surfaceAt(d.x, d.z, d.mesh.position.y);
        const floor = s ? s.y + 1.2 : -999;
        if (d.mesh.position.y <= floor) {
          d.mesh.position.y = floor; d.landed = true; this.obstacles.push({ x: d.x, z: d.z, r: 1.5, until: d.until, top: floor + 1.2 }); this.surfs.push({ kind: 'rect', x0: d.x - 1.2, x1: d.x + 1.2, z0: d.z - 1.2, z1: d.z + 1.2, y: floor + 1.2, island: 'block', until: d.until }); // 949: jump onto the block
          playCue('slap_heavy', 0.5); this.puff(d.mesh.position);
          for (const o of this.fighters) { if (o.out || o === d.owner || this.friends(d.owner, o)) continue; const dx = o.pos.x - d.x, dz = o.pos.z - d.z, dist = Math.hypot(dx, dz); if (dist < 3.4) this.knock(o, dx / (dist || 1), dz / (dist || 1), 40, d.owner); }
        }
        if (d.mesh.position.y < -40) d.until = 0;
      }
    }
    this.drops = this.drops.filter((d) => { if (d.until > this.now) return true; this.scene.remove(d.mesh); d.mesh.geometry.dispose(); return false; });
    // pears and the snail
    const p = this.player;
    if (!p.out) {
      for (const pr of this.pears) if (pr.visible && pr.position.distanceTo(new THREE.Vector3(p.pos.x, p.pos.y + 0.8, p.pos.z)) < 1.5) {
        pr.visible = false; this.stats.pears += 1; sfx.pear(); this.burst(pr.position, 1); this.o.on({ type: 'pear', n: this.stats.pears });
        if (this.stats.pears === 5) this.o.on({ type: 'badge', id: 'golden_pears' });
      }
      if (this.snail && !this.snailFound && Math.hypot(p.pos.x - this.snail.x, p.pos.z - this.snail.z) < 1.8) { this.snailFound = true; sfx.pear(); this.burst(new THREE.Vector3(this.snail.x, 1, this.snail.z), 1); this.o.on({ type: 'badge', id: 'snail_spotter' }); }
    }
    // round end
    if (this.o.arena === 'ring') {
      const botsLeft = this.fighters.filter((f) => !f.isPlayer && !f.out && !f.team).length;
      if (p.out) { this.ended = true; this.o.on({ type: 'roundEnd', reason: 'out', place: botsLeft + 1 }); return; }
      if (botsLeft === 0) { this.ended = true; this.o.on({ type: 'roundEnd', reason: 'won', place: 1 }); this.o.on({ type: 'badge', id: 'last_standing' }); return; }
    }
    if (this.o.net) { this.liveCheck(); return; }
    if (this.time <= 0) { this.time = 0; this.ended = true; this.o.on({ type: 'roundEnd', reason: 'time' }); }
  }

  // ---------- 933: parkour, the Meadow tower, chests and cannons ----------
  private put(name: string, x: number, y: number, z: number, s = 1, ry = 0, fallback?: () => THREE.Object3D) {
    const src = this.kit[name];
    const o = src ? src.clone() : (fallback ? fallback() : new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), std('#ffd23f')));
    o.scale.setScalar(s); o.rotation.y = ry;
    if (src) { const b = new THREE.Box3().setFromObject(o); o.position.set(x, y - b.min.y, z); } else o.position.set(x, y, z);
    this.scene.add(o); return o;
  }
  /** A block you can stand on: `top` is the height of its top. Low blocks also stop people walking through. */
  private block(x: number, z: number, top: number, size: 2 | 4 | 6, color: 'yellow' | 'blue' | 'red' | 'green', island = 'parkour', pillarFrom?: number) {
    const name = size === 6 ? 'platform_6x6x1_blue' : `platform_${size}x${size}x1_${color}`;
    const o = this.put(name, x, top - 1, z, 1, 0, () => new THREE.Mesh(new THREE.BoxGeometry(size, 1, size), std(color === 'yellow' ? '#ffd23f' : color === 'blue' ? '#3a7bd5' : color === 'red' ? '#e53935' : '#7ad36b')));
    if (!this.kit[name]) o.position.y = top - 0.5;
    const h = size / 2;
    this.surfs.push({ kind: 'rect', x0: x - h, x1: x + h, z0: z - h, z1: z + h, y: top, island });
    if (pillarFrom !== undefined) {
      const tall = top - 1 - pillarFrom;
      if (tall > 0.05) { const pl = this.put('pillar_2x2x4', x, pillarFrom, z, 1, 0, () => new THREE.Mesh(new THREE.BoxGeometry(1.6, 4, 1.6), std('#c9d2e3'))); pl.scale.y = tall / 4; pl.position.y = pillarFrom; if (!this.kit.pillar_2x2x4) pl.position.y = pillarFrom + tall / 2; }
      this.obstacles.push({ x, z, r: h * 1.05, top });
    }
    return o;
  }
  private coin(x: number, y: number, z: number) { const c = this.put('Coin_A', x, y, z, 0.7, 0, () => new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16), std('#ffd23f'))); c.rotation.x = 0; this.coins.push(c); }
  private chest(x: number, z: number, y: number, gid: string) {
    const t = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.9), std('#9c6b3f')); box.position.y = 0.4; t.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.14, 0.96), std('#ffd23f', { metalness: 0.5 })); band.position.y = 0.55; t.add(band);
    const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0, 0.8, -0.45); t.add(lid);
    const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.4, 10, 1, false, 0, Math.PI), std('#7a5233')); lm.rotation.z = Math.PI / 2; lm.position.z = 0.45; lid.add(lm);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.08), std('#ffd23f', { metalness: 0.5 })); lock.position.set(0, 0.62, 0.47); t.add(lock);
    t.rotation.y = Math.atan2(-x + (x > 20 ? 40 : x < -20 ? -38 : 0), -z);
    this.addProp('chest', x, z, y, t, 0.8);
    this.props[this.props.length - 1].gid = gid;
  }
  private launcher(x: number, z: number, y: number, face: number) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.6, 16), std('#6b4a2b')); base.position.y = 0.3; g.add(base);
    const pivot = new THREE.Group(); pivot.position.y = 1.2; pivot.rotation.y = face; g.add(pivot);
    for (const sx of [-0.95, 0.95]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 14), std('#3d2a18')); w.rotation.z = Math.PI / 2; w.position.set(sx, -0.2, 0); pivot.add(w); }
    const barrel = new THREE.Group(); barrel.rotation.x = -0.6; pivot.add(barrel);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.8, 3, 16), std('#e53935', { metalness: 0.2 })); tube.rotation.x = Math.PI / 2; tube.position.z = 0.9; barrel.add(tube);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.14, 8, 18), std('#ffd23f', { metalness: 0.5 })); rim.position.z = 2.4; barrel.add(rim);
    for (const zz of [0.2, 1.4]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.08, 6, 18), std('#ffffff')); b.position.z = zz; barrel.add(b); }
    this.scene.add(g); this.obstacles.push({ x, z, r: 1.1, top: y + 2 });
    this.launchers.push({ x, y, z, obj: g, pivot, barrel, recoil: 0 });
  }
  private mover(cx: number, cz: number, top: number, ax: number, az: number, sp: number, color: 'yellow' | 'blue' | 'red' | 'green') {
    const o = this.block(cx, cz, top, 4, color, 'mover');
    const surf = this.surfs[this.surfs.length - 1] as Extract<Surf, { kind: 'rect' }>;
    this.movers.push({ surf, obj: o, cx, cz, ax, az, sp, ph: Math.random() * 6, w: 2, d: 2, lx: cx, lz: cz });
  }
  private tickMovers(dt: number) {
    for (const m of this.movers) {
      const k = Math.sin(this.now * m.sp + m.ph);
      const x = m.cx + m.ax * k, z = m.cz + m.az * k, dx = x - m.lx, dz = z - m.lz;
      // carry whoever is standing on it
      for (const f of this.fighters) if (!f.remote && !f.out && f.grounded && f.pos.x >= m.surf.x0 && f.pos.x <= m.surf.x1 && f.pos.z >= m.surf.z0 && f.pos.z <= m.surf.z1 && Math.abs(f.pos.y - m.surf.y) < 0.1) { f.pos.x += dx; f.pos.z += dz; }
      m.surf.x0 = x - m.w; m.surf.x1 = x + m.w; m.surf.z0 = z - m.d; m.surf.z1 = z + m.d;
      m.obj.position.x = x; m.obj.position.z = z; m.lx = x; m.lz = z;
    }
    void dt;
  }
  private buildParkour() {
    // Floating steps from Lighthouse Isle up to Peak Isle (one of them slides side to side).
    const ax = -36.1, az = -8.9, bx = -38.9, bz = -31.1, n = 8;
    const px = 0.992, pz = -0.124; const cols = ['yellow', 'blue', 'red', 'green'] as const;
    for (let k = 1; k < n; k++) {
      const t = k / n, side = k % 2 ? 1.6 : -1.6, x = ax + (bx - ax) * t + px * side, z = az + (bz - az) * t + pz * side, top = 0.75 * k;
      if (k === 4) this.mover(x - px * side, z - pz * side, top, 2.6, -0.3, 1.1, 'blue');
      else this.block(x, z, top, 2, cols[k % 4]);
      if (k % 2 === 0) this.coin(x, top + 1.2, z);
    }
    // Peak Isle: the flag, a chest and a cannon
    const fl = this.put('flag_A_green', -41, 6, -37, 1.6, 0.4, () => new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.2), std('#ffffff')));
    this.scene.remove(fl); this.addProp('flag', -41, -37, 6, fl, 0.4); fl.position.y = 6 + (this.kit.flag_A_green ? 0 : 1.5);
    this.chest(-44, -44, 6, 'summit');
    this.launcher(-35.5, -43, 6, -2.3);
    for (const [x, z] of [[-45, -38], [-36, -36]] as const) this.decor(x, z, 6, 'bush');
    this.tree(-38, -47, 6, '#3f9a4a', 0.8);
    // The Meadow: a spiral climbing tower with a star on top, spring pads, a slider, the cannon target
    const tx = 44, tz = 49;
    for (let k = 0; k < 8; k++) {
      const a = k * 0.9, x = tx + Math.cos(a) * 3.6, z = tz + Math.sin(a) * 3.6, top = 1.2 * (k + 1);
      this.block(x, z, top, 2, cols[k % 4], 'tower', 0);
      if (k % 3 === 1) this.coin(x, top + 1.2, z);
    }
    this.block(tx, tz, 10.8, 4, 'yellow', 'tower', 0);
    const star = this.put('star_yellow', tx + 1.2, 11.3, tz - 1.2, 1.4, 0, () => new THREE.Mesh(new THREE.OctahedronGeometry(0.6), std('#ffd23f')));
    this.scene.remove(star); this.addProp('star', tx + 1.2, tz - 1.2, 10.8, star); star.position.y = 11.6;
    this.kitPad(36, 56, 0, 0, 0, 19); this.kitPad(52, 28, 0, -6, 9, 15);
    for (let k = 0; k < 3; k++) this.block(48 + k * 3.2, 38 - k * 1.5, 1.4 + k * 1.3, 2, cols[(k + 1) % 4], 'steps', 0);
    this.mover(30, 54, 2.2, 0, 3, 0.9, 'green');
    this.block(30, 60, 3.4, 2, 'red', 'steps', 0); this.coin(30, 4.6, 60);
    this.target = { x: 32, y: 0, z: 30, r: 3 };
    const tg = this.put('target', 32, 0.06, 30, 6, 0, () => new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 0.1, 24), std('#ffffff')));
    if (this.kit.target) { tg.rotation.x = -Math.PI / 2; tg.position.set(32, 0.06, 30); }
    const hoop = this.put('hoop_yellow', 32, 0, 25.2, 1.2, 0); void hoop;
    this.chest(52, 52, 0, 'meadowrun');
    this.launcher(27, 46, 0, -2.0);
    this.tree(28, 34, 0, '#4caf50'); this.tree(54, 42, 0, '#3f9a4a', 0.9); this.tree(40, 30, 0, '#7cc24a', 0.8); this.tree(36, 57, 0, '#2f8f3a', 1.1);
    for (const [x, z, k, c] of [[46, 34, 'flower', '#ff6fa3'], [24, 42, 'bush', undefined], [50, 58, 'rock', undefined], [57, 46, 'mush', undefined], [33, 44, 'flower', '#ffd23f'], [44, 25, 'bush', '#4caf50']] as const) this.decor(x, z, 0, k, c);
    for (const [x, z] of [[47, 31], [26, 50]] as const) this.put('Barrel_A', x, 0, z, 1.2);
    // Chests on the first five islands, and cannons to fly between them
    this.chest(2, -14, 0, 'treasure'); this.chest(-3, -43, 0, 'dingdong'); this.chest(30, 3, 0, 'appletoss'); this.chest(-29, 2, 0, 'beacon'); this.chest(-5, 37, -3, 'trampoline');
    this.launcher(6, -9, 0, 2.4); this.launcher(6, -37, 0, 0.6); this.launcher(-5, 29.5, -3, 3.4);
    // the aiming line
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
    this.aimLine = new THREE.Line(lg, new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.6, gapSize: 0.4, transparent: true, opacity: 0.95, depthTest: false }));
    this.aimLine.frustumCulled = false; this.aimLine.visible = false; this.aimLine.renderOrder = 5; this.scene.add(this.aimLine);
    this.aimDot = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 24), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, depthTest: false, transparent: true }));
    this.aimDot.rotation.x = -Math.PI / 2; this.aimDot.visible = false; this.aimDot.renderOrder = 6; this.scene.add(this.aimDot);
  }
  private kitPad(x: number, z: number, y: number, vx: number, vz: number, vy: number) {
    const m = this.put('spring_pad_red', x, y, z, 1.3, 0, () => new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 0.4, 20), std('#e53935')));
    this.pads.push({ x, z, r: 1.1, vx, vz, vy, mesh: m as THREE.Mesh });
    m.position.y = Math.max(m.position.y, y);
  }
  private animateWorld(dt: number) {
    const t = performance.now() / 1000;
    for (const c of this.coins) c.rotation.y = this.o.calm ? 0 : t * 2;
    for (const l of this.launchers) {
      l.recoil = Math.max(0, l.recoil - dt * 3);
      const C = this.aiming && this.aiming.c === l ? this.aiming : null;
      if (C) { l.pivot.rotation.y = C.yaw; l.barrel.rotation.x = -C.pitch; }
      l.barrel.position.z = -l.recoil * 0.6;
    }
    for (const pr of this.props) {
      if (pr.kind === 'chest') { const lid = pr.obj.getObjectByName('lid'); if (lid) lid.rotation.x += ((pr.done ? -1.9 : 0) - lid.rotation.x) * Math.min(1, dt * 6); }
      if (pr.kind === 'star') { pr.obj.rotation.y = this.o.calm ? 0 : t * 1.5; pr.obj.visible = !pr.done || !this.o.calm; if (pr.done) pr.obj.scale.setScalar(Math.max(0.01, pr.obj.scale.x - dt)); }
    }
  }
  // ---------- 933: cannons ----------
  private muzzle(C: NonNullable<SkySlapGame['aiming']>) {
    const d = new THREE.Vector3(Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), Math.cos(C.yaw) * Math.cos(C.pitch));
    return { from: new THREE.Vector3(C.c.x, C.c.y + 1.2, C.c.z).addScaledVector(d, 2.6), dir: d, speed: (14 + C.pow * 30) * Math.sqrt(this.g / GRAV) };
  }
  private tickCannon(dt: number) {
    const p = this.player; if (!p) return;
    this.cannonCool = Math.max(0, this.cannonCool - dt);
    const C = this.aiming;
    if (!C) {
      if (this.cannonCool > 0 || p.out || p.ragdoll > 0 || this.flying || this.busy(p) || !p.grounded) return;
      for (const l of this.launchers) if (Math.hypot(p.pos.x - l.x, p.pos.z - l.z) < 1.9 && Math.abs(p.pos.y - l.y) < 1.5) { this.enterCannon(l); break; }
      return;
    }
    // aim with the joystick or arrow keys: left and right turn, up and down tilt
    C.yaw -= p.move.x * dt * 1.5;
    C.pitch = THREE.MathUtils.clamp(C.pitch - p.move.z * dt * 1.1, 0.12, 1.35);
    // the power meter swings up and down until the student fires
    C.pow += C.dir * dt * 0.75; if (C.pow >= 1) { C.pow = 1; C.dir = -1; } if (C.pow <= 0) { C.pow = 0; C.dir = 1; }
    p.pos.set(C.c.x, C.c.y, C.c.z); p.vel.set(0, 0, 0); p.yaw = C.yaw;
    this.drawAim(C);
  }
  private drawAim(C: NonNullable<SkySlapGame['aiming']>) {
    const line = this.aimLine, dot = this.aimDot; if (!line || !dot) return;
    const { from, dir, speed } = this.muzzle(C);
    const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute;
    const p = from.clone(), v = dir.clone().multiplyScalar(speed); let n = 0, hit: THREE.Vector3 | null = null;
    for (; n < 60; n++) {
      pos.setXYZ(n, p.x, p.y, p.z);
      const prevY = p.y; p.addScaledVector(v, 0.05); v.y -= this.g * 0.05;
      if (v.y < 0) { const s = this.surfaceAt(p.x, p.z, prevY); if (s && p.y <= s.y) { hit = new THREE.Vector3(p.x, s.y, p.z); n++; pos.setXYZ(n, p.x, s.y, p.z); n++; break; } }
      if (p.y < -20) { n++; break; }
    }
    line.geometry.setDrawRange(0, n); pos.needsUpdate = true; line.computeLineDistances(); line.visible = true;
    dot.visible = !!hit; if (hit) dot.position.set(hit.x, hit.y + 0.08, hit.z);
    (dot.material as THREE.MeshBasicMaterial).color.set(hit ? '#ffd23f' : '#ff5a3c');
  }
  private enterCannon(l: Launcher) {
    const p = this.player;
    this.aiming = { c: l, yaw: l.pivot.rotation.y, pitch: 0.6, pow: 0, dir: 1, cool: 0 };
    p.group.visible = false; p.shadow.visible = false; if (p.ring) p.ring.visible = false; p.vel.set(0, 0, 0); p.move.x = 0; p.move.z = 0;
    this.puff(new THREE.Vector3(l.x, l.y + 1.6, l.z)); tone(320, 0.12, 'triangle', 0.05, 520);
    this.o.on({ type: 'toast', text: 'You are in the cannon! Aim with the joystick and press Fire when the power is right.' });
  }
  leaveCannon(quiet = false) {
    const C = this.aiming; if (!C) return; const p = this.player;
    this.aiming = null; this.cannonCool = 1.2;
    if (this.aimLine) this.aimLine.visible = false; if (this.aimDot) this.aimDot.visible = false;
    if (!p) return;
    p.group.visible = !p.out; p.shadow.visible = !p.out; if (p.ring) p.ring.visible = !p.out;
    if (!quiet) { const fw = new THREE.Vector3(Math.sin(C.yaw), 0, Math.cos(C.yaw)); p.pos.set(C.c.x - fw.x * 2.2, C.c.y, C.c.z - fw.z * 2.2); this.puff(p.pos); }
  }
  fireCannon() {
    const C = this.aiming; if (!C) return; const p = this.player; this.act('cannon');
    const { from, dir, speed } = this.muzzle(C);
    this.leaveCannon(true);
    p.pos.copy(from).setY(from.y - 1); p.vel.copy(dir).multiplyScalar(speed); p.grounded = false; p.fly = 8; p.ragdoll = 0; p.grace = Math.max(p.grace, 1.5);
    this.flying = true; this.trailT = 0; C.c.recoil = 1;
    playCue('slap_heavy', 0.8); tone(90, 0.35, 'sawtooth', 0.07, 50); this.burst(from, 1.8); this.puff(from);
    if (!this.o.calm) this.shake = Math.max(this.shake, 0.3);
  }
  private landed(p: Fighter) {
    this.flying = false; p.fly = 0; this.cannonCool = 1.5;
    this.puff(p.pos); this.ringWave(p.pos.clone().setY(p.pos.y + 0.1), 3); sfx.boing();
    const t = this.target;
    if (t && Math.hypot(p.pos.x - t.x, p.pos.z - t.z) < t.r && Math.abs(p.pos.y - t.y) < 1) {
      this.confetti(p.pos.clone().setY(p.pos.y + 1));
      if (!this.owned.has('cannonball')) { this.spawnGift('cannonball', this.giftSpot(new THREE.Vector3(t.x, t.y, t.z + 3))); this.o.on({ type: 'toast', text: 'Bullseye! A glove appeared next to the target.' }); }
      else this.o.on({ type: 'toast', text: 'Bullseye!' });
    }
  }

  // ---------- 930 Live ----------
  peerBumps = 0;
  private netT = 0;
  private liveCheck() {
    const n = this.o.net!; if (this.time < 0) this.time = 0;
    if (n.role !== 'host') return;
    const me = this.stats.bumps, peer = this.peerBumps;
    const byGoal = n.byOofs && (n.team ? me + peer >= n.goal : Math.max(me, peer) >= n.goal);
    if (byGoal || this.time <= 0) { const why = byGoal ? 'oofs' : 'time'; n.send('end', { h: me, g: peer, why }); this.liveEnd(me, peer, why); }
  }
  liveEnd(me: number, peer: number, why: 'oofs' | 'time' | 'left') {
    if (this.ended) return; this.ended = true; this.paused = true;
    this.o.on({ type: 'liveEnd', me, peer, why });
  }
  private netStep(dt: number) {
    const n = this.o.net; if (!n) return;
    // 961: the other iPad went quiet (closed, crashed or lost the internet): the game ends for this player
    if (this.peerAt && !this.ended && performance.now() - this.peerAt > 8000) { this.liveEnd(this.stats.bumps, this.peerBumps, 'left'); return; }
    for (const f of this.fighters) {
      if (!f.remote || !f.net) continue;
      const t = f.net;
      if (t.out !== f.out) { f.out = t.out; f.group.visible = !t.out; f.shadow.visible = !t.out; if (!t.out) f.pos.set(t.x, t.y, t.z); else this.puff(f.pos); }
      const k = Math.min(1, dt * 12);
      if (f.pos.distanceTo(new THREE.Vector3(t.x, t.y, t.z)) > 8) f.pos.set(t.x, t.y, t.z);
      else { f.pos.x += (t.x - f.pos.x) * k; f.pos.y += (t.y - f.pos.y) * k; f.pos.z += (t.z - f.pos.z) * k; }
      let dy = t.yaw - f.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; f.yaw += dy * k;
      if (t.sw > 0 && f.swing <= 0) { f.swing = t.sw; } else f.swing = Math.max(0, f.swing - dt);
      f.grounded = true; f.vel.set(0, 0, 0);
    }
    this.netT += dt; if (this.netT < 1 / 12) return; this.netT = 0;
    const r2 = (v: number) => Math.round(v * 100) / 100;
    const list = this.fighters.filter((f) => !f.remote && f.nid).map((f) => [f.nid, r2(f.pos.x), r2(f.pos.y), r2(f.pos.z), r2(f.yaw), r2(f.swing), f.out ? 1 : f === this.player && this.aiming ? 2 : 0]);
    n.send('st', { f: list, sc: this.stats.bumps, ...(n.role === 'host' ? { tm: r2(this.time) } : {}) });
  }
  /** A message from the other iPad. */
  netRecv(ev: string, p: Record<string, unknown>) {
    try { this.netIn(ev, p); } catch (err) { console.error('Sky Slap live message error', ev, err); }
  }
  private netIn(ev: string, p: Record<string, unknown>) {
    const byNid = (id: unknown) => this.fighters.find((f) => f.nid === id) ?? null;
    if (ev === 'st') {
      this.peerAt = performance.now();
      for (const row of (p.f as [string, number, number, number, number, number, number][]) ?? []) {
        const f = byNid(row[0]); if (!f || !f.remote) continue;
        f.net = { x: row[1], y: row[2], z: row[3], yaw: row[4], sw: row[5], out: row[6] === 1 }; f.group.visible = row[6] === 0;
      }
      if (typeof p.sc === 'number') this.peerBumps = p.sc;
      if (typeof p.tm === 'number' && this.o.net?.role === 'guest') this.time = p.tm;
    } else if (ev === 'hit') {
      const o = byNid(p.to), by = byNid(p.by); if (!o || o.remote || o.out) return;
      if (o.isPlayer && o.grace > 0) { this.burst(o.pos, 0.6); return; }
      const power = Number(p.p) || 0;
      if (this.knock(o, Number(p.dx) || 0, Number(p.dz) || 0, power, by, !!p.f)) {
        playCue(power >= 48 ? 'slap_heavy' : 'slap', o.isPlayer ? 0.75 : 0.4); this.burst(o.pos.clone().setY(o.pos.y + 1.3), power >= 48 ? 1.6 : 1);
        if (o.isPlayer && !this.o.calm) this.shake = Math.max(this.shake, 0.15);
      }
    } else if (ev === 'stat') {
      const o = byNid(p.to); if (!o || o.remote) return;
      this.applyStatus(o, p.s as Status, Number(p.t) || 0, byNid(p.by));
    } else if (ev === 'glove') {
      const f = byNid(p.to); if (f && f.remote) this.setGlove(f, gloveById(String(p.g)));
    } else if (ev === 'oof') {
      if (p.to === this.player.nid) this.scoreOof(String(p.name || this.o.net?.peer.name || 'Your friend'));
    } else if (ev === 'end') {
      const h = Number(p.h) || 0, g = Number(p.g) || 0; const host = this.o.net?.role === 'host';
      this.liveEnd(host ? h : g, host ? g : h, (p.why as 'oofs' | 'time') ?? 'time');
    }
  }

  private brain(f: Fighter, dt: number, speed: number, targetsStudent: number) {
    f.think -= dt; f.react -= dt;
    if (f.decoy) { f.move.x = 0; f.move.z = 0; return; }
    const alive = (o: Fighter | null) => !!o && !o.out && !o.gone && o.padT <= 0 && !this.sneaky(o) && !this.friends(f, o);
    if (f.team) {
      // a helper made by a glove: chase the nearest foe, or stay near its owner
      if (f.think <= 0 || !alive(f.target)) { f.think = 0.5; const t = this.nearestFoe(f, 24); f.target = alive(t) ? t : null; }
      this.chase(f, alive(f.target) ? f.target!.pos : f.team.pos, alive(f.target), speed);
      return;
    }
    // 964: a bot that is wandering keeps going where it chose until it thinks again (it used to pick a new spot every frame and twitch)
    if (f.think <= 0 || (f.target && !alive(f.target))) {
      f.think = 0.8 + Math.random() * 1.2;
      const p = this.player;
      const decoy = this.fighters.find((o) => o.decoy && !o.out && !o.gone && this.flatDist(f, o) < 25);
      if (decoy && Math.random() < 0.7) f.target = decoy;
      else if (alive(p) && p.grace <= 0 && Math.random() < (f.boss ? 0.85 : targetsStudent) && this.flatDist(f, p) < (f.boss ? 40 : 22)) f.target = p;
      else {
        const others = this.fighters.filter((o) => alive(o) && o.grounded && !o.isPlayer);
        if (others.length && Math.random() < 0.75) f.target = others.sort((a, b) => this.flatDist(f, a) - this.flatDist(f, b))[0] ?? null;
        else { f.target = null; f.wander = this.spawnPoint(); }
      }
    }
    // 947: bots never use glove powers; they only slap with the glove (teacher 2026-12-16)
    this.chase(f, alive(f.target) ? f.target!.pos : f.wander, alive(f.target), speed);
  }
  private chase(f: Fighter, goal: THREE.Vector3 | null, isTarget: boolean, speed: number) {
    f.move.x = 0; f.move.z = 0;
    if (!goal) return;
    const dx = goal.x - f.pos.x, dz = goal.z - f.pos.z, d = Math.hypot(dx, dz);
    const reach = this.reachOf(f);
    if (isTarget && d < reach + 0.2) {
      f.yaw = Math.atan2(dx, dz);
      if (f.cool <= 0 && f.react <= 0 && f.ragdoll <= 0 && f.frozen <= 0 && !this.blocked(f)) { this.doSlap(f); f.react = 0.25 + Math.random() * (1.1 - speed); }
      return;
    }
    if (d < (f.team && !isTarget ? 2 : 0.6)) { f.wander = null; return; }
    // walk toward the goal, but never step off an edge on purpose
    const base = Math.atan2(dx, dz);
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const a = base + off, look = 1.6;
      const nx = f.pos.x + Math.sin(a) * look, nz = f.pos.z + Math.cos(a) * look;
      const s = this.surfaceAt(nx, nz, f.pos.y);
      if (s && Math.abs(s.y - f.pos.y) < 0.5) { f.move.x = Math.sin(a) * 0.9; f.move.z = Math.cos(a) * 0.9; if (off === 0 && f.grounded && f.ragdoll <= 0 && Math.random() < 0.004) { f.vel.y = 11; f.grounded = false; } return; } // 962: a hop now and then, like a student
      // 949/964: a step up (a block, a crate): hop onto it
      if (s && s.y > f.pos.y && s.y - f.pos.y < this.hopHeight() - 0.3) { f.move.x = Math.sin(a) * 0.9; f.move.z = Math.cos(a) * 0.9; if (f.grounded && f.ragdoll <= 0) { f.vel.y = 11; f.grounded = false; } return; }
    }
    // 962: a gap ahead with ground on the other side: run and jump it, like a student
    if (f.grounded && f.ragdoll <= 0) {
      const air = 22 / this.g * WALK * 0.9; // how far a running jump carries
      for (let k = 2.2; k <= Math.min(air, 6); k += 0.4) {
        const nx = f.pos.x + Math.sin(base) * k, nz = f.pos.z + Math.cos(base) * k, s = this.surfaceAt(nx, nz, f.pos.y + 1);
        if (s && s.y > f.pos.y - 1.5 && s.y < f.pos.y + this.hopHeight() - 0.4) { f.move.x = Math.sin(base) * 0.9; f.move.z = Math.cos(base) * 0.9; f.vel.x = Math.sin(base) * WALK; f.vel.z = Math.cos(base) * WALK; f.vel.y = 11; f.grounded = false; return; }
      }
      // 962: no jump will do: walk to a jump pad on this level and ride it
      let pad: { x: number; z: number; mesh: THREE.Mesh } | null = null, pd = 16;
      for (const p of this.pads) { const d = Math.hypot(p.x - f.pos.x, p.z - f.pos.z); if (d < pd && d > 1.6 && Math.abs(p.mesh.position.y - 0.12 - f.pos.y) < 0.7) { pd = d; pad = p; } }
      if (pad && (!f.wander || Math.hypot(f.wander.x - pad.x, f.wander.z - pad.z) > 0.5)) { f.target = null; f.wander = new THREE.Vector3(pad.x, f.pos.y, pad.z); f.think = 4; return; }
      // 962: or walk to a cannon on this level and fire across, like a student does
      let can: { x: number; y: number; z: number } | null = null, cd = 18;
      for (const l of this.launchers) { const d = Math.hypot(l.x - f.pos.x, l.z - f.pos.z); if (d < cd && Math.abs(l.y - f.pos.y) < 0.7) { cd = d; can = l; } }
      if (can && Math.random() < 0.5) { f.target = null; f.wander = new THREE.Vector3(can.x, f.pos.y, can.z); f.think = 5; return; }
    }
    // 964: no way forward from this edge: turn around and walk somewhere this island can reach, instead of twitching at the edge
    f.target = null; f.wander = this.localSpot(f); f.think = 1.5 + Math.random() * 1.5;
  }
  private hopHeight() { return 121 / (2 * this.g); }
  // 955: a big flat round island that turns clockwise and tips toward whoever stands on it; get too near the edge and you slide off.
  // Floating steps climb up to it, and the cannons can fire you onto it.
  private spinner: { x: number; z: number; y: number; r: number; surf: Extract<Surf, { kind: 'disc' }>; tilt: THREE.Group; spin: THREE.Group } | null = null;
  private buildSpinner(x: number, z: number, y: number, r: number, steps: [number, number, number][], rim: string) {
    const surf: Extract<Surf, { kind: 'disc' }> = { kind: 'disc', x, z, r, y, island: 'spinner', sx: 0, sz: 0 };
    this.surfs.push(surf);
    const tilt = new THREE.Group(); tilt.position.set(x, y, z); this.scene.add(tilt);
    const spin = new THREE.Group(); tilt.add(spin);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.6, 56), std('#ffe9a8', { flatShading: false })); top.position.y = -0.3; spin.add(top);
    for (let k = 0; k < 8; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.999, r * 0.999, 0.62, 56, 1, false, k * Math.PI / 4, Math.PI / 8), std(k % 2 ? rim : '#ffffff', { flatShading: false })); w.position.y = -0.29; spin.add(w); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.2, 24), std('#ff5a3c')); hub.position.y = 0.05; spin.add(hub);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(r, 0.18, 8, 64), std('#ffd23f', { metalness: 0.4 })); edge.rotation.x = Math.PI / 2; spin.add(edge);
    const under = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, r * 0.9, 16), std('#8a8f98')); under.rotation.x = Math.PI; under.position.y = -0.6 - r * 0.45; tilt.add(under);
    this.spinner = { x, z, y, r, surf, tilt, spin };
    const cols = ['yellow', 'blue', 'red', 'green'] as const;
    steps.forEach(([sx, sz, top], k) => this.block(sx, sz, top, 2, cols[k % 4], 'steps'));
  }
  private tickSpinner(dt: number) {
    const S = this.spinner!; const w = (this.o.calm ? 0.12 : 0.32) * dt;
    let wx = 0, wz = 0;
    for (const f of this.fighters) {
      if (f.out || f.remote || f.island !== 'spinner' || !f.grounded) continue;
      const dx = f.pos.x - S.x, dz = f.pos.z - S.z;
      // turn clockwise (seen from above) with the island
      const c = Math.cos(-w), s = Math.sin(-w);
      f.pos.x = S.x + dx * c - dz * s; f.pos.z = S.z + dx * s + dz * c; f.yaw -= w;
      wx += dx / S.r * (f.boss ? 2 : 1); wz += dz / S.r * (f.boss ? 2 : 1);
      // slide downhill
      f.pos.x -= (S.surf.sx ?? 0) * 7 * dt; f.pos.z -= (S.surf.sz ?? 0) * 7 * dt;
    }
    const tx = THREE.MathUtils.clamp(-wx * 0.06, -0.22, 0.22), tz = THREE.MathUtils.clamp(-wz * 0.06, -0.22, 0.22);
    S.surf.sx = (S.surf.sx ?? 0) + (tx - (S.surf.sx ?? 0)) * Math.min(1, dt * 1.2);
    S.surf.sz = (S.surf.sz ?? 0) + (tz - (S.surf.sz ?? 0)) * Math.min(1, dt * 1.2);
    S.spin.rotation.y -= w;
    S.tilt.rotation.set(-Math.atan(S.surf.sz ?? 0), 0, Math.atan(S.surf.sx ?? 0), 'XYZ');
  }
  // 953: Rob, a big heavy boss bot who comes once a round; slap him off for the Little Robs glove
  private robT = 0; private robOn = false; private robOut = false;
  private spawnRob() {
    this.robOn = true;
    const g = { ...gloveById('classic'), id: 'robfist', name: 'Rob', power: 50, reach: 3.4, speed: 0.95 };
    const f = this.makeFighter(990, 'Rob', false, g, '#5a5f68'); f.boss = true;
    f.group.scale.setScalar(1.7); this.tag(f, 'Rob the boss', '#5a5f68', 2.6);
    f.pos.copy(this.spawnPoint(this.player.pos)); f.grace = 2; f.think = 0;
    this.fighters.push(f); this.puff(f.pos); this.burst(f.pos.clone().setY(f.pos.y + 2), 2);
    this.o.on({ type: 'toast', text: 'Rob the boss is here! Slap him off for his glove.' }); sfx.drop();
  }
  /** 962: a bot that walks into a cannon gets fired to another island. */
  private botCannon(f: Fighter) {
    if (f.isPlayer || f.remote || f.team || !f.grounded || f.ragdoll > 0) return;
    const l = this.launchers.find((c) => Math.hypot(c.x - f.pos.x, c.z - f.pos.z) < 1.7 && Math.abs(c.y - f.pos.y) < 0.7);
    if (!l) return;
    const spots = this.surfs.filter((sf) => sf.island !== f.island && sf.until === undefined && (sf.kind === 'disc' ? sf.r >= 4 : (sf.x1 - sf.x0) >= 6 && (sf.z1 - sf.z0) >= 6));
    const sp = spots[Math.floor(Math.random() * spots.length)]; if (!sp) return;
    const to = sp.kind === 'disc' ? new THREE.Vector3(sp.x, sp.y, sp.z) : new THREE.Vector3((sp.x0 + sp.x1) / 2, sp.y, (sp.z0 + sp.z1) / 2);
    const T = THREE.MathUtils.clamp(Math.hypot(to.x - f.pos.x, to.z - f.pos.z) / 14, 1.2, 3);
    f.pos.y += 1.2; f.vel.set((to.x - f.pos.x) / T, (to.y - f.pos.y) / T + 0.5 * this.g * T, (to.z - f.pos.z) / T);
    f.grounded = false; f.fly = T + 0.2; f.padT = 4; f.wander = null; f.think = T + 1;
    l.recoil = 1; this.puff(f.pos); if (this.flatDist(f, this.player) < 25) sfx.boing();
  }
  /** 964: a spot on the ground a few steps away that a bot can walk to. */
  private localSpot(f: Fighter): THREE.Vector3 | null {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 6;
      const x = f.pos.x + Math.sin(a) * d, z = f.pos.z + Math.cos(a) * d;
      const s = this.surfaceAt(x, z, f.pos.y), m = this.surfaceAt(f.pos.x + Math.sin(a) * d / 2, f.pos.z + Math.cos(a) * d / 2, f.pos.y);
      if (s && m && Math.abs(s.y - f.pos.y) < 0.5 && Math.abs(m.y - f.pos.y) < 0.5) return new THREE.Vector3(x, s.y, z);
    }
    return null;
  }
  /** 963/964: someone trying to move but stuck. Inside something with a top: stand on the top. A bot: pick somewhere new to go. */
  private unstick(f: Fighter) {
    const s = this.surfaceAt(f.pos.x, f.pos.z, f.pos.y + 6);
    if (s && s.y > f.pos.y + 0.3) { f.pos.y = s.y + 0.02; f.vel.set(0, 0, 0); f.grounded = true; f.island = s.island; this.puff(f.pos); return; }
    for (const ob of this.obstacles) {
      if (ob.until !== undefined && ob.until < this.now) continue;
      const d = Math.hypot(f.pos.x - ob.x, f.pos.z - ob.z);
      if (d < ob.r + 0.5 && ob.top !== undefined && ob.top > f.pos.y && ob.top - f.pos.y < this.hopHeight() + 0.5) {
        const t = this.surfaceAt(ob.x, ob.z, ob.top);
        if (t && Math.abs(t.y - ob.top) < 0.3) { f.pos.set(ob.x, t.y + 0.02, ob.z); f.vel.set(0, 0, 0); f.grounded = true; f.island = t.island; this.puff(f.pos); return; }
      }
    }
    if (!f.isPlayer) { f.target = null; f.wander = this.localSpot(f); f.think = 1.5 + Math.random(); }
  }

  private fall(f: Fighter) {
    if (f.gone) return;
    if (f === this.player) { this.flying = false; f.fly = 0; }
    for (const o of this.fighters) for (const k of ['carry', 'swing', 'leash', 'jockey', 'steer', 'doll']) if (o.by[k] === f) o.st[k] = 0;
    if (this.S(f, 'save')) {
      f.st.save = 0; f.pos.copy(f.isPlayer ? new THREE.Vector3(0, 0, this.o.arena === 'classic' ? 0 : 4) : this.spawnPoint()); f.vel.set(0, 0, 0); this.puff(f.pos);
      if (f.isPlayer) { this.o.on({ type: 'toast', text: 'The safety net bounced you back!' }); this.snapCamera(); }
      return;
    }
    if (f.team) { playCue('oof', 0.3); this.removeFighter(f); return; }
    f.out = true; f.group.visible = false; f.shadow.visible = false; if (f.ring) f.ring.visible = false;
    f.stone = false; f.mark = null; f.st = {}; f.by = {}; const fx0 = this.nx.get(f); if (fx0) { fx0.w = 0; fx0.tt = 0; fx0.jug = 0; }
    playCue('oof', f.isPlayer ? 0.8 : 0.55);
    if (f.isPlayer) {
      this.stats.falls += 1; this.o.on({ type: 'fell' }); this.markMesh.visible = false;
      this.teeter = 0; const px = this.X(f); px.falls = (px.falls ?? 0) + 1; px.w = 0;
      if (this.o.net && !this.o.net.team) this.o.net.send('oof', { to: this.o.net.role === 'host' ? 'g' : 'h', name: '' });
      f.streak = 0; this.stats.streak = 0;
      if (this.o.arena !== 'ring') f.respawnIn = 1.5;
    } else {
      const byPlayer = (f.lastHitBy?.isPlayer || f.lastHitBy?.team?.isPlayer) && this.now - f.lastHitAt < 8;
      const byPeer = (f.lastHitBy?.remote || f.lastHitBy?.team?.remote) && this.now - f.lastHitAt < 8;
      if (byPeer) this.o.net?.send('oof', { to: this.o.net.role === 'host' ? 'g' : 'h', name: f.name });
      if (byPlayer) this.scoreOof(f.name);
      if (f.boss) { // 953: Rob is out for the round; slapped off by you, his glove drops
        f.respawnIn = 1e9; f.gone = true; this.robOut = true; this.scene.remove(f.group, f.shadow);
        if (byPlayer && !this.owned.has('littlerobs')) { this.spawnGift('littlerobs', this.giftSpot(this.player.pos)); this.o.on({ type: 'toast', text: 'You beat Rob! His Little Robs glove dropped next to you.' }); }
        else this.o.on({ type: 'toast', text: byPlayer ? 'You beat Rob the boss!' : 'Rob fell off!' });
        return;
      }
      if (this.o.arena !== 'ring') f.respawnIn = 2;
    }
  }
  private scoreOof(name: string) {
      {
        this.stats.bumps += 1; this.stats.slaps += CONFIG.slapsPerBump;
        this.o.on({ type: 'bump', name, slaps: CONFIG.slapsPerBump });
        if (this.stats.bumps === 1) this.o.on({ type: 'badge', id: 'first_bump' });
        if (this.stats.bumps === 10) this.o.on({ type: 'badge', id: 'ten_in_a_round' });
        if (this.stats.bumps === 20) this.newBadge('top_board');
        if (!this.player.grounded) { this.newBadge('sky_high'); this.act('airoof'); }
        if (this.stats.falls >= 3) { const px = this.X(this.player); px.after = (px.after ?? 0) + 1; if (px.after >= 5) this.newBadge('comeback_kid'); }
        const p = this.player; p.streak += 1; this.stats.streak += 1; this.oofsTotal += 1;
        if ([3, 5, 10, 15, 20, 25, 30, 40, 50].includes(this.stats.streak)) this.o.on({ type: 'toast', text: `${this.stats.streak} Oofs in a row!` });
        if (this.modOf(p) === 'rogue') {
          const k = Math.floor(Math.random() * 3); if (k === 0) p.rogue.p += 0.15; else if (k === 1) p.rogue.s += 0.1; else p.rogue.r += 0.3;
          this.o.on({ type: 'toast', text: ['Upgrade: harder slaps!', 'Upgrade: faster feet!', 'Upgrade: longer reach!'][k] });
        }
        this.o.on({ type: 'progress', played: this.played, oofs: this.oofsTotal });
        this.checkUnlocks();
      }
  }
  private respawn(f: Fighter) {
    f.out = false; f.group.visible = true; f.shadow.visible = true; if (f.ring) f.ring.visible = true;
    f.pos.copy(f.isPlayer ? new THREE.Vector3(0, 0, this.o.arena === 'classic' ? 0 : 4) : this.spawnPoint(this.player.pos));
    if (f.isPlayer && this.fighters.some((o) => !o.isPlayer && !o.out && o.pos.distanceTo(f.pos) < 3)) f.pos.copy(this.spawnPoint());
    f.pos.y = 0; f.vel.set(0, 0, 0); f.ragdoll = 0; f.frozen = 0; f.slow = 0; f.grace = 2; f.lastHitBy = null; f.target = null; f.st = {}; f.by = {};
    this.puff(f.pos);
    if (f.isPlayer) this.snapCamera();
  }

  pause(on: boolean) {
    this.paused = on;
    if (!on && this.player) { this.player.grace = Math.max(this.player.grace, CONFIG.resumeGraceSeconds); this.lastInput = performance.now(); this.last = performance.now(); }
  }

  hud(): Hud {
    const p = this.player;
    const g = p?.glove;
    return {
      time: this.time, bumps: this.stats.bumps, slaps: this.stats.slaps, falls: this.stats.falls,
      abilityFrac: !g || g.passive ? 1 : g.abilityCooldown ? 1 - Math.min(1, p.abilityCool / g.abilityCooldown) : 1,
      abilityActive: !!p && (p.stone || p.boost > 0 || p.tall > 0 || p.fade > 0 || p.float > 0 || p.granite > 0 || p.champ > 0 || p.snooze > 0 || !!p.mark || ['speed', 'chunky', 'gold', 'lowgrav', 'invis', 'shield', 'mirror', 'parry', 'phase', 'wisp', 'jet', 'drift', 'hide', 'ball', 'pogo', 'ride', 'ufo', 'golem', 'titan', 'megarock', 'mower', 'orbit', 'save', 'spy', 'homer', 'power'].some((k) => this.S(p, k))),
      out: !!p?.out, left: this.fighters.filter((f) => !f.isPlayer && !f.out && !f.team && !f.nid.match(/^[hg]$/)).length, marked: !!p?.mark, peer: this.peerBumps, cannon: this.aiming ? this.aiming.pow : null, glove: p?.glove.id ?? this.o.gloveId, row: this.stats.streak,
    };
  }

  // =====================================================================================
  // 929: the 100 newer gloves (powers, statuses, placed things, helpers), hidden gloves,
  // and the island friends and things.
  // =====================================================================================
  private S(f: Fighter, k: string) { return (f.st[k] ?? 0) > 0; }
  private friends(a: Fighter, b: Fighter) { const x = a.team ?? a, y = b.team ?? b; return x === y || (x.side > 0 && x.side === y.side); }
  private foes(p: Fighter) { return this.fighters.filter((o) => o !== p && !o.out && !o.gone && !this.friends(p, o)); }
  private nearestFoe(p: Fighter, max: number, from?: THREE.Vector3) {
    const at = from ?? p.pos; let best: Fighter | null = null, bd = max;
    for (const o of this.foes(p)) { const d = Math.hypot(o.pos.x - at.x, o.pos.z - at.z); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  private sneaky(f: Fighter) { return f.fade > 0 || this.S(f, 'invis') || this.S(f, 'hide') || this.S(f, 'wisp') || this.S(f, 'spy'); }
  private scaleOf(f: Fighter) {
    if (this.S(f, 'tiny')) return 0.55;
    if (this.S(f, 'titan')) return 2.6;
    if (this.S(f, 'megarock')) return 2.2;
    if (f.tall > 0) return 2;
    if (this.S(f, 'golem')) return 1.8;
    if (this.S(f, 'chunky')) return 1.6;
    if (f.glove.fx?.k === 'passive' && f.glove.fx.mod === 'streak') return 1 + Math.min(6, f.streak) * 0.08;
    return 1;
  }
  private modOf(f: Fighter) { return f.glove.fx?.k === 'passive' ? f.glove.fx.mod : null; }
  private groundY(x: number, z: number, near: number) { return this.surfaceAt(x, z, near + 1)?.y ?? near; }

  private applyStatus(o: Fighter, s: Status, t: number, by: Fighter | null) {
    if (!o || o.out || o.gone) return;
    if (o.remote) { this.o.net?.send('stat', { to: o.nid, by: by?.nid ?? '', s, t }); return; }
    if (o.isPlayer && o.grace > 0) return;
    if (this.S(o, 'phase') || this.S(o, 'wisp') || this.S(o, 'gold') || this.S(o, 'megarock')) { this.puff(o.pos); return; }
    if (o.isPlayer && s !== 'leash') t *= 0.7; // a little gentler on the student
    o.st[s] = t; o.by[s] = by; o.dash = 0;
    if (s === 'slow') o.slow = Math.max(o.slow, t);
    if (s === 'freeze') o.frozen = Math.max(o.frozen, t);
    if (s === 'ink' && o.isPlayer) this.o.on({ type: 'ink', time: t });
    if (s === 'rocket' || s === 'float') {
      const d = by ? new THREE.Vector3(o.pos.x - by.pos.x, 0, o.pos.z - by.pos.z) : new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5);
      if (d.lengthSq() < 0.01) d.set(1, 0, 0); o.rdir.copy(d.normalize());
    }
    if (s === 'lift') { o.vel.y = 9; o.grounded = false; o.pos.y += 0.05; }
    if (s === 'bubble' || s === 'float') { o.grounded = false; o.pos.y += 0.05; o.ragdoll = 0; }
    if (s === 'swing' && by) o.ang = Math.atan2(o.pos.z - by.pos.z, o.pos.x - by.pos.x);
  }
  private endStatus(f: Fighter, k: string) {
    const by = f.by[k];
    if (k === 'swing' && by && !by.out) { const d = new THREE.Vector3(f.pos.x - by.pos.x, 0, f.pos.z - by.pos.z).normalize(); this.knock(f, d.x, d.z, 58, by, true); }
    if (k === 'carry' && by && !by.out) { const fw = this.fwd(by); f.pos.y = by.pos.y + 1.6; this.knock(f, fw.x, fw.z, f.carryPow, by, true); }
    if (k === 'jockey') { f.vel.y = 8; f.grounded = false; const t = f.by.jockey; if (t) t.st.steer = 0; }
    if (k === 'steer') { const r = f.by.steer; if (r && r.st.jockey > 0) { r.st.jockey = 0; r.vel.y = 8; r.grounded = false; } }
    if (k === 'bubble') this.puff(f.pos);
    this.endNew(f, k, by);
    f.by[k] = null;
  }

  private useFx(p: Fighter, fx: Fx): boolean {
    const fw = this.fwd(p);
    switch (fx.k) {
      case 'throw': {
        const n = fx.count ?? 1;
        for (let i = 0; i < n; i++) { const a = p.yaw + (i - (n - 1) / 2) * 0.22; this.launch(p, fx, new THREE.Vector3(Math.sin(a), 0, Math.cos(a))); }
        return true;
      }
      case 'place': return this.place(p, fx.thing, fx.color, fx.time);
      case 'self': {
        const b = fx.pick ? fx.pick[Math.floor(Math.random() * fx.pick.length)] : fx.buff;
        p.st[b] = fx.time;
        if (b === 'speed') p.spdN = fx.pick ? 1.9 : fx.n ?? 2;
        if (b === 'ride' || b === 'ufo' || b === 'jet' || b === 'drift') { p.hoverY = p.pos.y + (b === 'jet' ? 4 : b === 'drift' ? 5 : 2.5); p.grounded = false; p.vel.y = 6; }
        if (b === 'hide') p.hideAs = fx.as ?? 'bush';
        if (fx.pick && p.isPlayer && POTION[b]) this.o.on({ type: 'toast', text: POTION[b] });
        this.ringWave(p.pos, 1.6); return true;
      }
      case 'aim': {
        const t = this.nearestFoe(p, fx.range);
        if (!t) { if (p.isPlayer) this.o.on({ type: 'toast', text: 'Nobody close enough.' }); return false; }
        p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z);
        this.applyStatus(t, fx.status, fx.time, p);
        if (fx.power) { const d = new THREE.Vector3(t.pos.x - p.pos.x, 0, t.pos.z - p.pos.z).normalize(); this.knock(t, d.x, d.z, fx.power, p); }
        if (fx.bolt) this.bolt(t.pos); else this.puff(t.pos);
        return true;
      }
      case 'burst': {
        let hits = this.foes(p).filter((o) => this.flatDist(p, o) < fx.r && (!fx.cone || new THREE.Vector3(o.pos.x - p.pos.x, 0, o.pos.z - p.pos.z).normalize().dot(fw) > 0.45));
        if (fx.chain) {
          const chain: Fighter[] = []; let last: Fighter = p;
          for (let i = 0; i < fx.chain; i++) {
            const next = hits.filter((o) => !chain.includes(o)).sort((a, b) => this.flatDist(last, a) - this.flatDist(last, b))[0];
            if (!next || (i > 0 && this.flatDist(last, next) > 6)) break;
            this.zapLine(last.pos, next.pos); chain.push(next); last = next;
          }
          hits = chain;
        }
        for (const o of hits) {
          const d = new THREE.Vector3(o.pos.x - p.pos.x, 0, o.pos.z - p.pos.z); const dist = d.length(); d.normalize();
          if (fx.pull) { this.applyStatus(o, 'leash', fx.time ?? 1, p); continue; }
          if (fx.power && this.knock(o, d.x, d.z, fx.power * (1 - dist / (fx.r * 2)), p) && fx.up) o.vel.y += fx.up;
          if (fx.status) this.applyStatus(o, fx.status, fx.time ?? 2, p);
        }
        if (fx.cone) this.puff(p.pos.clone().addScaledVector(fw, 3)); else this.ringWave(p.pos, fx.r);
        if (fx.power >= 40) playCue('slap_heavy', 0.6);
        if (fx.status === 'freeze' && !fx.cone) p.champ = 4; // time stop: your slaps hit double while time is stopped
        return true;
      }
      case 'summon': {
        if (fx.who === 'bees') { for (let i = 0; i < fx.n; i++) this.spawnBee(p, fx.time); return true; }
        // 971: no bots or copies ever fight on your side; helper gloves give you super strong slaps instead (a still decoy copy is kept)
        if (fx.who !== 'decoy') { p.st.power = fx.time; if (p.isPlayer) this.o.on({ type: 'toast', text: 'Super strong slaps!' }); return true; }
        for (let i = 0; i < fx.n; i++) this.spawnAlly(p, fx.who, fx.time, i);
        return true;
      }
      case 'move': return this.moveFx(p, fx.how);
      case 'trick': return this.trick(p, fx.how);
      default: return false;
    }
  }

  // ---------- 1000: her 30 new gloves (only shapes the game already makes: discs, rings, puffs, beams) ----------
  private X(f: Fighter) { let r = this.nx.get(f); if (!r) { r = {}; this.nx.set(f, r); } return r; }
  private nearEdge(f: Fighter) {
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; if (!this.surfaceAt(f.pos.x + Math.cos(a) * 2.4, f.pos.z + Math.sin(a) * 2.4, f.pos.y + 0.5)) return true; }
    return false;
  }
  private heightAbove(f: Fighter) { const s = this.surfaceAt(f.pos.x, f.pos.z, f.pos.y); return s ? Math.max(0, f.pos.y - s.y) : 6; }
  private newBadge(id: string) { if (this.newBadges.has(id)) return; this.newBadges.add(id); this.o.on({ type: 'badge', id }); }
  private temp(obj: THREE.Object3D, secs: number, parent: THREE.Object3D = this.scene) { parent.add(obj); this.temps.push({ obj, until: this.now + secs }); return obj; }
  private flatDisc(at: THREE.Vector3, r: number, color: string, opacity = 0.75) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, at.y + 0.06, at.z); return m;
  }
  private beam(color: string) { // a tall see-through beam that shows through walls
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 14, 12, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    m.position.y = 7; m.renderOrder = 10; return m;
  }
  private clearNew() {
    for (const t of this.temps) { t.obj.removeFromParent(); this.disposeObj(t.obj); } this.temps = [];
    for (const t of this.turfs) { this.scene.remove(t.obj); this.disposeObj(t.obj); } this.turfs = [];
    for (const r of this.ramps) { this.scene.remove(r.obj); this.disposeObj(r.obj); } this.ramps = [];
    if (this.hatObj) { this.hatObj.removeFromParent(); this.disposeObj(this.hatObj); this.hatObj = null; }
    this.recentHits = []; this.slapTimes = []; this.teeter = 0;
    if (this.player) { const px = this.X(this.player); px.falls = 0; px.after = 0; px.w = 0; px.heat = 0; }
  }
  private airBadge(o: Fighter) {
    const x = this.X(o); x.air = o.grounded ? 1 : (x.air ?? 0) + 1;
    if (x.air >= 2) this.newBadge('air_time');
    this.slapTimes = [...this.slapTimes.filter((t) => t > this.now - 10), this.now];
    if (this.slapTimes.length >= 20) this.newBadge('speed_slapper');
  }
  private steal(a: Fighter, o: Fighter) {
    a.st.sticky = 0;
    const fx = o.glove.fx && o.glove.fx.k !== 'passive' && !(o.glove.fx.k === 'trick' && o.glove.fx.how === 'sticky') ? o.glove.fx : null;
    if (fx) { this.stolen = { fx, name: o.glove.name }; if (a.isPlayer) this.o.on({ type: 'toast', text: `You stole the ${o.glove.name} power! Tap your power to use it.` }); }
    else { a.champ = 4; if (a.isPlayer) this.o.on({ type: 'toast', text: 'No power to steal, so you get super slaps instead!' }); }
    this.zapLine(o.pos.clone().setY(o.pos.y + 1.3), a.pos.clone().setY(a.pos.y + 1.3), '#ff6fa3');
  }
  private afterHit(a: Fighter, o: Fighter, power: number, am: string | null) {
    if (o.remote) return;
    if (a.isPlayer) this.recentHits = [...this.recentHits.filter((h) => h.t > this.now - 5), { o, power, t: this.now }].slice(-12);
    if (o.isPlayer && this.nearEdge(o)) { this.teeter += 1; if (this.teeter >= 5) this.newBadge('teeter_totter'); }
    if (am === 'hourglass') { o.abilityCool += 2; this.ringWave(o.pos, 0.7); }
    if (am === 'siphon') { const xa = this.X(a), xo = this.X(o); xa.w = Math.min(6, (xa.w ?? 0) + 1); xo.w = Math.max(-6, (xo.w ?? 0) - 1); if (a.isPlayer && xa.w % 2 === 0) this.o.on({ type: 'toast', text: `Heavier: ${xa.w} steals` }); }
    if (am === 'juggler') o.vel.y += 3;
    if (am === 'pinball') { o.st.pin = 2.5; o.by.pin = a; this.X(o).pinN = 0; }
    if (this.S(a, 'yoyo')) { o.st.yoyoback = 0.55; o.by.yoyoback = a; }
    if (a.glove.fx?.k === 'trick' && a.glove.fx.how === 'plusminus' && this.X(a).sign) { this.X(o).sign = this.X(a).sign; o.st.signed = 8; }
  }
  private endNew(f: Fighter, k: string, by: Fighter | null | undefined) {
    if (k === 'tt') { const x = this.X(f); const pw = x.tt ?? 0; x.tt = 0; if (by && pw > 0) { const d = new THREE.Vector3(f.pos.x - by.pos.x, 0, f.pos.z - by.pos.z); if (d.lengthSq() < 0.01) d.set(1, 0, 0); d.normalize(); this.knock(f, d.x, d.z, Math.min(110, pw), by, true); this.ringWave(f.pos, 2.2); playCue('slap_heavy', 0.6); tone(2000, 0.3, 'square', 0.05); } }
    if (k === 'yoyoback' && by && !by.out && !f.out) { const d = new THREE.Vector3(by.pos.x - f.pos.x, 0, by.pos.z - f.pos.z); const dist = d.length(); d.normalize(); f.vel.set(d.x * Math.min(16, dist * 2.2), 5, d.z * Math.min(16, dist * 2.2)); f.grounded = false; f.pos.y += 0.05; this.zapLine(by.pos.clone().setY(by.pos.y + 1.3), f.pos.clone().setY(f.pos.y + 1.3), '#ffffff'); }
    if (k === 'hat' && !f.out) { this.applyStatus(f, 'rocket', 2, by ?? null); this.confetti(f.pos.clone().setY(f.pos.y + 2)); if (f.isPlayer) this.o.on({ type: 'toast', text: 'Pop! The hat launched you!' }); }
    if (k === 'crumble' && !f.out) { const x = this.X(f); if (Math.hypot(f.pos.x - (x.cx ?? 0), f.pos.z - (x.cz ?? 0)) < 2.2) { f.st.nofloor = 1.2; f.vel.y = -3; f.grounded = false; this.puff(f.pos); playCue('oof', 0.3); } }
    if (k === 'replay' && by && !f.out) { const d = new THREE.Vector3(f.pos.x - by.pos.x, 0, f.pos.z - by.pos.z); if (d.lengthSq() < 0.01) d.set(1, 0, 0); d.normalize(); if (this.knock(f, d.x, d.z, this.X(f).rp ?? 30, by)) { this.burst(f.pos.clone().setY(f.pos.y + 1.3), 1); playCue('slap', 0.5); } }
  }
  private tickNew(f: Fighter, dt: number) {
    if (f === this.player) this.tickWorld(dt);
    const x = this.nx.get(f);
    if (x?.heat) x.heat = Math.max(0, x.heat - dt * 1.5);
    // Pinball: a flying bot bonks the next bot it meets, a little faster each bounce
    if (this.S(f, 'pin') && !f.grounded && x) {
      const by = f.by.pin ?? null;
      const g = this.fighters.find((o) => o !== f && o !== by && !o.out && !o.gone && !o.remote && Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z) < 1.4 && Math.abs(o.pos.y - f.pos.y) < 1.8);
      if (g && (x.pinCd ?? 0) <= this.now) {
        x.pinCd = this.now + 0.4; x.pinN = (x.pinN ?? 0) + 1;
        const d = new THREE.Vector3(f.vel.x, 0, f.vel.z); if (d.lengthSq() < 0.01) d.set(g.pos.x - f.pos.x, 0, g.pos.z - f.pos.z); d.normalize();
        if (this.knock(g, d.x, d.z, 30 + 6 * Math.min(4, x.pinN), by)) { g.st.pin = 1.5; g.by.pin = by; this.X(g).pinN = x.pinN; }
        f.vel.x *= -0.6; f.vel.z *= -0.6; tone(880 + 120 * x.pinN, 0.08, 'square', 0.05); this.burst(g.pos.clone().setY(g.pos.y + 1.2), 0.8);
      }
    }
    // Ticking Hat: the hat sits on whoever wears it
    if (this.S(f, 'hat') && this.hatObj) { this.hatObj.position.set(f.pos.x, f.pos.y + 2.55, f.pos.z); this.hatObj.rotation.y += dt * 3; this.hatObj.visible = true; }
  }
  private tickWorld(dt: number) {
    const p = this.player;
    // tidy what has run out
    this.temps = this.temps.filter((t) => { if (t.until > this.now) return true; t.obj.removeFromParent(); this.disposeObj(t.obj); return false; });
    this.ramps = this.ramps.filter((r) => { if (r.until > this.now) return true; this.scene.remove(r.obj); this.disposeObj(r.obj); return false; });
    if (this.hatObj && !this.fighters.some((f) => this.S(f, 'hat'))) { this.hatObj.removeFromParent(); this.disposeObj(this.hatObj); this.hatObj = null; }
    // Undo and Replay remember where everyone stood (the last 4 seconds)
    this.histT += dt;
    if (this.histT >= 0.2) {
      this.histT = 0;
      for (const f of this.fighters) { if (f.out || f.remote) continue; const h = this.hist.get(f) ?? []; h.push({ t: this.now, x: f.pos.x, y: f.pos.y, z: f.pos.z }); if (h.length > 22) h.shift(); this.hist.set(f, h); }
    }
    // Light Trail: a glowing wall drops behind you
    if (this.S(p, 'trail') && !p.out) {
      this.lightT += dt;
      if (this.lightT >= 0.28) {
        this.lightT = 0; const fw = this.fwd(p); const at = p.pos.clone().addScaledVector(fw, -1.1);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.6, 0.55), new THREE.MeshBasicMaterial({ color: '#5bf0ff', transparent: true, opacity: 0.8 }));
        post.position.set(at.x, at.y + 0.8, at.z); this.temp(post, 5);
        this.obstacles.push({ x: at.x, z: at.z, r: 0.5, until: this.now + 5, top: at.y + 1.6 });
      }
    }
    // Plus Minus: same signs push apart, opposite signs pull together
    const signed = this.fighters.filter((f) => this.S(f, 'signed') && !f.out && !f.remote);
    for (let i = 0; i < signed.length; i++) for (let j = i + 1; j < signed.length; j++) {
      const a = signed[i], b = signed[j]; const d = new THREE.Vector3(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z); const dist = d.length();
      if (dist > 8 || dist < 0.9) continue; d.normalize();
      const k = (this.X(a).sign === this.X(b).sign ? -1 : 1) * 2.6 * dt;
      a.pos.x += d.x * k; a.pos.z += d.z * k; b.pos.x -= d.x * k; b.pos.z -= d.z * k;
    }
    // Turf: your paint speeds you up and makes you slap harder; it slows everyone else
    for (const t of this.turfs) for (const f of this.fighters) {
      if (f.out || f.remote || Math.hypot(f.pos.x - t.x, f.pos.z - t.z) > 3 || Math.abs(f.pos.y - t.y) > 1.5) continue;
      if (f === t.owner) { f.st.turfOn = 0.3; f.st.speed = Math.max(f.st.speed ?? 0, 0.3); f.spdN = Math.max(f.spdN || 0, 1.35); }
      else f.slow = Math.max(f.slow, 0.3);
    }
    // Ramp: anyone who runs over it flies far
    for (const r of this.ramps) for (const f of this.fighters) {
      if (f.out || f.remote || !f.grounded || Math.hypot(f.pos.x - r.x, f.pos.z - r.z) > 1.4 || Math.abs(f.pos.y - r.y) > 1.2) continue;
      const x = this.X(f); if ((x.rampCd ?? 0) > this.now) continue; x.rampCd = this.now + 1.2;
      f.vel.set(r.dir.x * 15, 13, r.dir.z * 15); f.grounded = false; f.pos.y += 0.1; if (!f.isPlayer) f.ragdoll = 0.8; tone(300, 0.25, 'sine', 0.05, 900);
    }
  }
  private trick(p: Fighter, how: string): boolean {
    const fw = this.fwd(p); const say = (text: string) => { if (p.isPlayer) this.o.on({ type: 'toast', text }); };
    const near = (r: number) => { const t = this.nearestFoe(p, r); if (!t) say('Nobody close enough.'); return t; };
    switch (how) {
      case 'dowser': {
        const chests = this.props.filter((x) => x.kind === 'chest' && !x.done);
        const c = chests.sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z))[0];
        if (c) {
          const d = new THREE.Vector3(c.x - p.pos.x, 0, c.z - p.pos.z); const steps = Math.round(d.length()); d.normalize();
          const side = fw.x * d.z - fw.z * d.x; const ahead = fw.dot(d);
          say(`A treasure chest is ${steps} steps ${ahead > 0.7 ? 'straight ahead' : ahead < -0.5 ? 'behind you' : side > 0 ? 'to your left' : 'to your right'}. Bots glow for 5 seconds.`);
          const b = this.beam('#ffd23f'); b.position.set(c.x, c.y + 7, c.z); this.temp(b, 6);
        } else say('No hidden chests left here. Bots glow for 5 seconds.');
        for (const o of this.foes(p)) this.temp(this.beam('#ff6fa3'), 5, o.group);
        return true;
      }
      case 'lighttrail': p.st.trail = 5; p.st.speed = 5; p.spdN = 1.3; say('Light Trail! Run and leave a glowing wall.'); return true;
      case 'yoyo': p.st.yoyo = 8; say('Yo-Yo! Slapped bots snap back to you.'); this.ringWave(p.pos, 1.4); return true;
      case 'plusminus': { const x = this.X(p); x.sign = x.sign === 1 ? -1 : 1; say(x.sign === 1 ? 'Plus! Bots you slap get a plus.' : 'Minus! Bots you slap get a minus.'); this.ringWave(p.pos, 1.2); tone(x.sign === 1 ? 900 : 500, 0.12, 'square', 0.04); return true; }
      case 'cuffs': {
        const two = this.foes(p).filter((o) => this.flatDist(p, o) < 14).sort((a, b) => this.flatDist(p, a) - this.flatDist(p, b)).slice(0, 2);
        if (two.length < 2) { say('You need two bots close by.'); return false; }
        const [a, b] = two; a.st.cuff = 10; b.st.cuff = 10; a.by.cuff = b; b.by.cuff = a;
        this.zapLine(a.pos.clone().setY(a.pos.y + 1.2), b.pos.clone().setY(b.pos.y + 1.2), '#c9d2e3'); tone(1300, 0.1, 'square', 0.04); return true;
      }
      case 'undo': {
        const t = near(14); if (!t) return false;
        const h = (this.hist.get(t) ?? []).filter((e) => e.t <= this.now - 2.8); const back = h[h.length - 1];
        if (!back) { say('Too soon. Try again in a moment.'); return false; }
        this.puff(t.pos); t.pos.set(back.x, back.y + 0.05, back.z); t.vel.set(0, 0, 0); this.puff(t.pos); tone(400, 0.3, 'sawtooth', 0.04, 1200); return true;
      }
      case 'turf': {
        const at = p.pos.clone();
        const d = this.flatDisc(at, 3, p.isPlayer ? '#7ad36b' : p.color, 0.55); this.scene.add(d);
        this.turfs.push({ x: at.x, z: at.z, y: at.y, owner: p, obj: d });
        while (this.turfs.filter((t) => t.owner === p).length > 3) { const old = this.turfs.find((t) => t.owner === p)!; this.scene.remove(old.obj); this.disposeObj(old.obj); this.turfs = this.turfs.filter((t) => t !== old); }
        tone(220, 0.15, 'triangle', 0.05); return true;
      }
      case 'ticktock': p.st.ticktock = 6; say('Tick Tock! Your slaps wind a clock on the bots.'); return true;
      case 'bodyguard': p.st.guard = 12; say('Bodyguard on! Nothing lands from behind or from the sides.'); this.temp(this.flatDisc(new THREE.Vector3(0, -0.04, 0), 1.3, '#c9d2e3', 0.5), 12, p.group); return true;
      case 'upside': return this.useFx(p, { k: 'throw', shape: 'bubble', color: '#bfe8ff', speed: 14, power: 0, size: 0.9, status: 'float', time: 3 });
      case 'replay': {
        const hits = this.recentHits.filter((h) => h.t > this.now - 5 && !h.o.out);
        if (!hits.length) { say('Land some slaps first, then replay them.'); return false; }
        hits.forEach((h, i) => { h.o.st.replay = 0.35 + i * 0.18; h.o.by.replay = p; this.X(h.o).rp = h.power; });
        this.recentHits = []; say(`Replay! ${hits.length} slap${hits.length === 1 ? '' : 's'} coming back.`); return true;
      }
      case 'crumble': {
        const t = near(12); if (!t) return false;
        const x = this.X(t); x.cx = t.pos.x; x.cz = t.pos.z; t.st.crumble = 2; t.by.crumble = p;
        this.temp(this.flatDisc(t.pos, 1.8, '#5a3a1e', 0.8), 3.2); this.ringWave(t.pos, 1.8); tone(120, 0.4, 'sawtooth', 0.05); return true;
      }
      case 'sticky': {
        if (this.stolen) { const s = this.stolen; this.stolen = null; say(`You used the ${s.name} power!`); return this.useFx(p, s.fx); }
        p.st.sticky = 8; say('Sticky fingers ready. Slap someone to steal their power.'); return true;
      }
      case 'dojo': {
        if (!p.grounded) { p.vel.set(0, -18, 0); say('Slam down!'); return this.useFx(p, { k: 'burst', r: 5, power: 40, up: 4 }); }
        if (Math.hypot(p.move.x, p.move.z) > 0.5) { say('Slide kick!'); return this.moveFx(p, 'roll'); }
        const t = this.nearestFoe(p, 3.8); say('Uppercut!');
        if (t) { const d = new THREE.Vector3(t.pos.x - p.pos.x, 0, t.pos.z - p.pos.z).normalize(); if (this.knock(t, d.x, d.z, 26, p)) t.vel.y += 12; this.burst(t.pos.clone().setY(t.pos.y + 1.4), 1.2); playCue('slap_heavy', 0.6); }
        return true;
      }
      case 'spotlight': {
        const foes = this.foes(p); if (!foes.length) return false;
        const t = foes.sort((a, b) => b.streak - a.streak || this.flatDist(p, a) - this.flatDist(p, b))[0];
        t.st.spot = 10; this.temp(this.beam('#fff6a8'), 10, t.group); say(`Spotlight on ${t.name}! Slaps on them are 50% stronger.`); return true;
      }
      case 'ramp': {
        const at = p.pos.clone().addScaledVector(fw, 2.6); at.y = this.groundY(at.x, at.z, p.pos.y);
        const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 2.6), std('#40465a')); m.rotation.x = -0.32; m.position.y = 0.42; g.add(m);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.27, 2.4), std('#ffd23f')); stripe.rotation.x = -0.32; stripe.position.y = 0.43; g.add(stripe);
        g.position.copy(at); g.rotation.y = p.yaw; this.scene.add(g);
        this.ramps.push({ x: at.x, z: at.z, y: at.y, dir: fw.clone(), until: this.now + 10, obj: g }); tone(500, 0.12, 'triangle', 0.05); return true;
      }
      case 'sprout': return this.place(p, 'turret', '#3f9a4a', 25);
      case 'raindance': {
        for (const o of this.foes(p)) o.st.slip = 8;
        for (let i = 0; i < 14; i++) { const a = Math.random() * 6.3, r = 4 + Math.random() * 14; this.puff(new THREE.Vector3(p.pos.x + Math.cos(a) * r, p.pos.y + 3 + Math.random() * 3, p.pos.z + Math.sin(a) * r)); }
        say('Rain Dance! Everyone else slides on the wet grass.'); tone(180, 0.6, 'sine', 0.04, 90); return true;
      }
      case 'paperplane': p.vel.set(fw.x * 20, 7, fw.z * 20); p.grounded = false; p.pos.y += 0.1; p.st.lowgrav = 2.5; this.ringWave(p.pos, 1); tone(700, 0.3, 'sine', 0.04, 1100); return true;
      case 'eclipse': for (const o of this.foes(p)) this.applyStatus(o, 'ink', 6, p); this.ringWave(p.pos, 18); say('Eclipse! The bots are lost in the dark.'); return true;
      case 'tickinghat': {
        if (this.fighters.some((f) => this.S(f, 'hat'))) { say('The hat is already ticking!'); return false; }
        const t = near(10); if (!t) return false;
        t.st.hat = 8; t.by.hat = p;
        const hat = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 14), std('#ff6fa3')); hat.add(cone);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), std('#ffd23f')); dot.position.y = 0.5; hat.add(dot);
        this.hatObj = hat; this.scene.add(hat); say('The ticking hat is on! It pops in 8 seconds.'); return true;
      }
      default: return false;
    }
  }

  private moveFx(p: Fighter, how: string): boolean {
    const fw = this.fwd(p);
    switch (how) {
      case 'behind': {
        const t = this.nearestFoe(p, 16); if (!t) { if (p.isPlayer) this.o.on({ type: 'toast', text: 'Nobody close enough.' }); return false; }
        this.puff(p.pos);
        const back = this.fwd(t).multiplyScalar(-1.3); const spot = t.pos.clone().add(back);
        if (!this.surfaceAt(spot.x, spot.z, t.pos.y)) spot.copy(t.pos).addScaledVector(new THREE.Vector3(p.pos.x - t.pos.x, 0, p.pos.z - t.pos.z).normalize(), 1.3);
        p.pos.copy(spot); p.vel.set(0, 0, 0); p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); this.puff(p.pos);
        p.cool = 0; this.doSlap(p); return true;
      }
      case 'pounce': { const t = this.nearestFoe(p, 14); if (t) p.yaw = Math.atan2(t.pos.x - p.pos.x, t.pos.z - p.pos.z); p.dash = 0.45; p.dashSpeed = 21; p.vel.y = 5; return true; }
      case 'ping': p.dash = 0.9; p.dashSpeed = 22; p.st.ball = 0.9; return true;
      case 'roll': p.dash = 0.35; p.dashSpeed = 16; p.st.phase = 0.5; return true;
      case 'superjump': if (!p.grounded) return false; p.vel.y = 25; p.vel.x += fw.x * 6; p.vel.z += fw.z * 6; p.grounded = false; p.st.slam = 4; sfx.boing(); return true;
      case 'moonslam':
        if (p.grounded) { p.vel.y = 19; p.grounded = false; p.st.lowgrav = 1.1; p.st.slam = 4; sfx.boing(); }
        else { p.vel.y = -30; p.st.slam = 2; }
        return true;
      case 'grapple': {
        let best: THREE.Vector3 | null = null;
        for (let d = 4; d <= 18; d += 1) { const x = p.pos.x + fw.x * d, z = p.pos.z + fw.z * d; const s = this.surfaceAt(x, z, p.pos.y + 2); if (s && s.y > p.pos.y - 3.5) best = new THREE.Vector3(x, s.y, z); }
        if (!best) { if (p.isPlayer) this.o.on({ type: 'toast', text: 'No ground to hook onto ahead.' }); return false; }
        const T = 0.6; p.vel.set((best.x - p.pos.x) / T, 0.5 * this.g * T + (best.y - p.pos.y) / T, (best.z - p.pos.z) / T);
        p.grounded = false; p.fly = T + 0.2; p.pos.y += 0.1; this.zapLine(p.pos, best, '#e9d8a6'); return true;
      }
      case 'grab': case 'pocket': {
        const t = this.nearestFoe(p, 4.2); if (!t) { if (p.isPlayer) this.o.on({ type: 'toast', text: 'Get closer to grab someone.' }); return false; }
        // 971: nobody is ever picked up or put in a pocket: snatch the closest bot and fling it away at once
        const fw = this.fwd(p); this.puff(t.pos); this.knock(t, fw.x, fw.z, how === 'grab' ? 52 : 72, p, true); return true;
      }
      case 'jockey': {
        const t = this.nearestFoe(p, 4.2); if (!t) { if (p.isPlayer) this.o.on({ type: 'toast', text: 'Get closer to hop on.' }); return false; }
        if (t.isPlayer && t.grace > 0) return false;
        p.st.jockey = 4; p.by.jockey = t; t.st.steer = 4; t.by.steer = p; return true;
      }
      default: return false;
    }
  }

  // ---------- thrown things ----------
  private launch(p: Fighter, fx: Extract<Fx, { k: 'throw' }>, dir: THREE.Vector3, from?: THREE.Vector3) {
    const size = fx.size ?? 0.35;
    const obj = shapeMesh(fx.shape, fx.color, size);
    const at = from ?? new THREE.Vector3(p.pos.x + dir.x * 1.3, p.pos.y + (fx.roll ? (fx.shape === 'bus' ? 0.5 : size) : 1.3), p.pos.z + dir.z * 1.3);
    if (fx.shape === 'santahat' && this.pm.santahat) { // 957: her Santa Hat model
      const spin = obj.children[0] as THREE.Object3D | undefined;
      if (spin) { for (const c of [...spin.children]) c.visible = false; const h = this.pm.santahat.clone(); const bx = new THREE.Box3().setFromObject(h); const sz = bx.getSize(new THREE.Vector3()); h.scale.setScalar(1.3 / Math.max(sz.x, sz.y, sz.z, 0.001)); spin.add(h); }
    }
    obj.position.copy(at); obj.rotation.y = Math.atan2(dir.x, dir.z); this.scene.add(obj);
    const v = dir.clone().multiplyScalar(fx.speed); if (fx.drop && !fx.roll) v.y = fx.drop * 0.45;
    const air = !p.grounded && !from; // 952: thrown while flying off a jump pad
    if (air) { v.x += p.vel.x * 0.6; v.z += p.vel.z * 0.6; }
    const r = fx.shape === 'bus' ? 1.5 : fx.shape === 'car' ? 0.8 : size;
    this.shots.push({ mesh: obj, vel: v, life: (fx.back ? 1.7 : fx.roll ? 3 : fx.fuse ?? 1.8) + (air && fx.roll ? 2.5 : 0), owner: p, kind: 'fx', fx, t: 0, r, hit: new Set() });
  }
  private tickFxShot(sh: Shot, dt: number) {
    const fx = sh.fx!; const o0 = sh.owner; const pos = sh.mesh.position; sh.t += dt;
    if (fx.back && sh.t > 0.6) {
      const home = new THREE.Vector3(o0.pos.x, o0.pos.y + 1.3, o0.pos.z).sub(pos);
      if (home.length() < 1.3 || o0.out) sh.life = 0; else { sh.vel.copy(home.normalize().multiplyScalar(fx.speed)); if (sh.t > 0.62 && sh.t < 0.66) sh.hit.clear(); }
    }
    if (fx.roll) {
      const s = this.surfaceAt(pos.x, pos.z, pos.y);
      const lift = fx.shape === 'bus' ? 0.5 : fx.shape === 'car' ? 0.3 : sh.r;
      if (s && pos.y <= s.y + lift + 0.3) { pos.y = s.y + lift; sh.vel.y = 0; } else sh.vel.y -= this.g * dt;
    } else if (!fx.back) sh.vel.y -= (fx.drop ?? 4) * dt;
    if (fx.bounce) { const s = this.surfaceAt(pos.x, pos.z, pos.y); if (s && pos.y - sh.r <= s.y && sh.vel.y < 0) { pos.y = s.y + sh.r; sh.vel.y = Math.abs(sh.vel.y) * 0.72; } }
    if (fx.grow) { sh.r = Math.min(1.7, sh.r + dt * 0.4); sh.mesh.scale.setScalar(sh.r / (fx.size ?? 0.35)); }
    pos.addScaledVector(sh.vel, dt);
    const spin = sh.mesh.getObjectByName('spin');
    if (spin) { if (fx.shape === 'boomerang' || fx.shape === 'santahat') spin.rotation.y += dt * 18; else if (fx.roll && fx.shape !== 'car' && fx.shape !== 'bus') spin.rotation.x += dt * (fx.speed / Math.max(0.3, sh.r)); else if (!fx.roll) spin.rotation.x += dt * 6; }
    if (pos.y < OUT_Y) sh.life = 0;
    for (const o of this.foes(o0)) {
      if (sh.hit.has(o)) continue;
      if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < sh.r + 0.55 && Math.abs(o.pos.y + 1 - pos.y) < 1.4 + sh.r) {
        if (fx.blast) { this.blast(pos, fx.blast, fx.power, o0); sh.life = 0; sh.done = true; return; }
        const d = sh.vel.clone().setY(0); if (d.lengthSq() < 0.01) d.set(o.pos.x - pos.x, 0, o.pos.z - pos.z); d.normalize();
        const pw = fx.power * (fx.grow ? Math.min(2, sh.r / (fx.size ?? 0.35) * 0.6) : 1);
        if (pw) this.knock(o, d.x, d.z, pw, o0);
        if (fx.status) this.applyStatus(o, fx.status, fx.time ?? 2, o0);
        this.puff(pos); playCue('slap', o0.isPlayer || o.isPlayer ? 0.6 : 0.3); sh.hit.add(o);
        if (!fx.roll && !fx.back) { sh.life = 0; return; }
      }
    }
    sh.life -= dt;
    if (sh.life <= 0 && fx.blast && !sh.done) { sh.done = true; this.blast(pos, fx.blast, fx.power, o0); }
  }
  private blast(at: THREE.Vector3, r: number, power: number, owner: Fighter) {
    for (const o of this.foes(owner)) { const d = new THREE.Vector3(o.pos.x - at.x, 0, o.pos.z - at.z); const dist = d.length(); if (dist < r) { d.normalize(); this.knock(o, d.x, d.z, power * (1 - dist / (r * 2)), owner); } }
    this.confetti(at.clone().setY(at.y - 1.2)); this.ringWave(at.clone().setY(at.y - 0.8), r); playCue('slap_heavy', 0.7);
    if (!this.o.calm) this.shake = Math.max(this.shake, 0.3);
  }

  // ---------- placed things ----------
  private place(p: Fighter, thing: Thing, color: string, time: number): boolean {
    const fw = this.fwd(p); const right = new THREE.Vector3(fw.z, 0, -fw.x);
    const at = (d: number) => { const x = p.pos.x + fw.x * d, z = p.pos.z + fw.z * d; return new THREE.Vector3(x, this.groundY(x, z, p.pos.y), z); };
    const g = new THREE.Group(); const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    let pos = at(2.2), r = 1.5;
    const zone = (): Zone => ({ thing, x: pos.x, y: pos.y, z: pos.z, r, until: this.now + time, t: 0, owner: p, obj: g, dir: fw.clone(), cd: 0, hit: new Map() });
    const walls = (cx: number, cz: number, along: THREE.Vector3, w: number) => {
      const m = add(new THREE.BoxGeometry(w, 2.4, 0.7), std(color, { map: patternTexture('wallbricks', { base: color, accent: '#f3d6c7', kind: 'bricks' }) }), cx - pos.x, 1.2, cz - pos.z);
      m.rotation.y = Math.atan2(along.x, along.z) + Math.PI / 2;
      for (let s = -w / 2 + 0.6; s <= w / 2 - 0.5; s += 1.1) this.obstacles.push({ x: cx + along.x * s, z: cz + along.z * s, r: 0.65, until: this.now + time, top: pos.y + 2.4 });
    };
    switch (thing) {
      case 'wall': walls(pos.x, pos.z, right, 4.2); break;
      case 'fort': pos = at(0); for (const [a, b] of [[fw, right], [fw.clone().negate(), right], [right, fw], [right.clone().negate(), fw]] as [THREE.Vector3, THREE.Vector3][]) walls(pos.x + a.x * 2.6, pos.z + a.z * 2.6, b, 3.4); break;
      case 'pushwall': { pos = at(1.6); const m = add(new THREE.BoxGeometry(4, 2.2, 0.6), std(color)); m.position.y = 1.1; m.rotation.y = p.yaw; r = 2.2; break; }
      case 'turret': { pos = at(1.8); add(new THREE.CylinderGeometry(0.6, 0.8, 0.8, 8), std('#6b6f78'), 0, 0.4, 0); const head = add(new THREE.BoxGeometry(0.9, 0.7, 0.9), std(color), 0, 1.15, 0); head.name = 'head'; const bar = add(new THREE.CylinderGeometry(0.15, 0.15, 0.9, 8), std('#ff9f1c'), 0, 0, 0.6); bar.rotation.x = Math.PI / 2; head.add(bar); bar.position.set(0, 0, 0.6); r = 0.8; this.obstacles.push({ x: pos.x, z: pos.z, r: 0.8, until: this.now + time }); break; }
      case 'belt': { pos = at(4.5); const tx = patternTexture('belt', { base: '#40465a', accent: '#ffd23f', kind: 'stripes' }).clone(); tx.needsUpdate = true; tx.repeat.set(1, 3); const m = add(new THREE.BoxGeometry(2.6, 0.15, 8), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 }), 0, 0.08, 0); m.name = 'belt'; g.rotation.y = p.yaw; r = 4; break; }
      case 'oil': { pos = at(3); const m = add(new THREE.CircleGeometry(3, 24), new THREE.MeshStandardMaterial({ color: '#2c2c3a', roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.85 }), 0, 0.04, 0); m.rotation.x = -Math.PI / 2; r = 3; break; }
      case 'tacks': { pos = at(2.6); for (let i = 0; i < 16; i++) { const a = Math.random() * 6.3, d = Math.random() * 2; add(new THREE.ConeGeometry(0.12, 0.3, 4), std('#c9ced8', { metalness: 0.5 }), Math.cos(a) * d, 0.15, Math.sin(a) * d); } r = 2.2; break; }
      case 'trap': { pos = at(2.2); const m = add(new THREE.TorusGeometry(1, 0.12, 6, 18), std(color), 0, 0.12, 0); m.rotation.x = Math.PI / 2; const n = add(new THREE.CircleGeometry(0.95, 16), new THREE.MeshStandardMaterial({ color: '#c9a26b', transparent: true, opacity: 0.6 }), 0, 0.05, 0); n.rotation.x = -Math.PI / 2; r = 1.2; break; }
      case 'glue': { pos = at(3); const m = add(new THREE.CircleGeometry(2.6, 20), new THREE.MeshStandardMaterial({ color: '#f2c14e', roughness: 0.2, transparent: true, opacity: 0.9 }), 0, 0.04, 0); m.rotation.x = -Math.PI / 2; r = 2.6; break; }
      case 'spikes': case 'meteor': {
        const t = this.nearestFoe(p, thing === 'meteor' ? 16 : 12);
        pos = t ? new THREE.Vector3(t.pos.x, this.groundY(t.pos.x, t.pos.z, t.pos.y), t.pos.z) : at(thing === 'meteor' ? 8 : 5);
        const ring = add(new THREE.RingGeometry(thing === 'meteor' ? 3.4 : 1.8, thing === 'meteor' ? 4 : 2.2, 28), new THREE.MeshBasicMaterial({ color: thing === 'meteor' ? '#ff9f1c' : '#8a8f98', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }), 0, 0.06, 0); ring.rotation.x = -Math.PI / 2;
        if (thing === 'spikes') { const sp = new THREE.Group(); sp.name = 'rise'; sp.position.y = -2.4; for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.3; const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 5), std(color)); c.position.set(Math.cos(a) * 0.9, 1.2, Math.sin(a) * 0.9); sp.add(c); } const mid = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3, 5), std(color)); mid.position.y = 1.5; sp.add(mid); g.add(sp); r = 2.2; }
        else { const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), std('#ff9f1c', { emissive: '#c0533a', emissiveIntensity: 0.6 })); rock.name = 'rock'; rock.position.y = 24; g.add(rock); r = 4; }
        break;
      }
      case 'hole': { pos = at(6); const m = add(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: '#0d0b1a' }), 0, 0.05, 0); m.rotation.x = -Math.PI / 2; const sw = add(new THREE.TorusGeometry(2.6, 0.12, 6, 30), new THREE.MeshBasicMaterial({ color: '#c58bff', transparent: true, opacity: 0.7 }), 0, 0.1, 0); sw.rotation.x = Math.PI / 2; sw.name = 'swirl'; r = 9; break; }
      case 'twister': { pos = at(2); const m = add(new THREE.ConeGeometry(1.3, 3.6, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#cfe6f5', transparent: true, opacity: 0.55, side: THREE.DoubleSide }), 0, 1.8, 0); m.rotation.x = Math.PI; m.name = 'spinner'; r = 2; break; }
      case 'platform': {
        const foot = this.surfaceAt(p.pos.x, p.pos.z, p.pos.y)?.y ?? p.pos.y;
        pos = new THREE.Vector3(p.pos.x + fw.x * 3.6, foot, p.pos.z + fw.z * 3.6);
        const m = add(new THREE.CylinderGeometry(2.4, 2.2, 0.4, 16), std(color, { map: patternTexture('plank', { base: '#c9a26b', accent: '#6b4a2b', kind: 'wood' }) }), 0, -0.2, 0); m.receiveShadow = false;
        r = 2.4; break;
      }
      case 'portal': {
        let far: THREE.Vector3 | null = null;
        for (let d = 8; d <= 26; d += 1) { const x = p.pos.x + fw.x * d, z = p.pos.z + fw.z * d; const s = this.surfaceAt(x, z, p.pos.y + 3); if (s && Math.abs(s.y - p.pos.y) < 4) far = new THREE.Vector3(x, s.y, z); }
        if (!far) { if (p.isPlayer) this.o.on({ type: 'toast', text: 'Face open ground to open a portal.' }); return false; }
        pos = at(1.8); r = 1;
        const ringMesh = () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 8, 28), new THREE.MeshStandardMaterial({ color: '#8b5cf6', emissive: '#5b3fd0', emissiveIntensity: 0.7 })); m.position.y = 1.2; const c = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), new THREE.MeshBasicMaterial({ color: '#2a1f4f', transparent: true, opacity: 0.7, side: THREE.DoubleSide })); m.add(c); return m; };
        g.add(ringMesh()); g.rotation.y = p.yaw;
        const g2 = new THREE.Group(); g2.add(ringMesh()); g2.position.copy(far); g2.rotation.y = p.yaw; this.scene.add(g2);
        const a = zone(); const b: Zone = { ...zone(), x: far.x, y: far.y, z: far.z, obj: g2, hit: new Map() };
        a.link = b; b.link = a; g.position.copy(pos); this.scene.add(g); this.zones.push(a, b); return true;
      }
      case 'table': { pos = at(1.8); const top = new THREE.Group(); top.name = 'flip'; const tex = patternTexture('picnic', { base: '#e53935', accent: '#ffffff', kind: 'plaid' }); const tm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 1.3), std('#ffffff', { map: tex })); tm.position.y = 0.95; top.add(tm); for (const [x, z] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.12), std('#a0683a')); l.position.set(x, 0.47, z); top.add(l); } g.add(top); g.rotation.y = p.yaw; r = 3.4; this.obstacles.push({ x: pos.x, z: pos.z, r: 1.1, until: this.now + time }); break; }
      case 'mine': { pos = at(1.6); add(new THREE.BoxGeometry(0.7, 0.4, 0.7), std(color), 0, 0.2, 0); const l = add(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd23f' }), 0, 0.5, 0); l.name = 'blink'; r = 1.5; break; }
    }
    g.position.copy(pos); this.scene.add(g);
    const zn = zone();
    if (thing === 'platform') { zn.surf = { kind: 'disc', x: pos.x, z: pos.z, r: 2.4, y: pos.y, island: 'bridge', until: this.now + time }; this.surfs.push(zn.surf); }
    this.zones.push(zn); return true;
  }
  private tickZones(dt: number) {
    for (const z of this.zones) {
      z.t += dt; z.cd -= dt; const o0 = z.owner; const zp = new THREE.Vector3(z.x, z.y, z.z);
      const touching = (f: Fighter, r = z.r) => !f.out && !f.gone && Math.hypot(f.pos.x - z.x, f.pos.z - z.z) < r && Math.abs(f.pos.y - z.y) < 1.6;
      const foes = this.foes(o0);
      const ready = (f: Fighter, wait: number) => { const last = z.hit.get(f) ?? -99; if (this.now - last < wait) return false; z.hit.set(f, this.now); return true; };
      switch (z.thing) {
        case 'pushwall':
          if (z.t < 1.2) { z.x += z.dir.x * 9 * dt; z.z += z.dir.z * 9 * dt; z.obj.position.set(z.x, z.y, z.z); for (const f of foes) if (touching(f, 2.4) && ready(f, 5)) this.knock(f, z.dir.x, z.dir.z, 46, o0); }
          break;
        case 'turret': {
          const t = this.nearestFoe(o0, 12, zp); const head = z.obj.getObjectByName('head');
          if (t && head) head.rotation.y = Math.atan2(t.pos.x - z.x, t.pos.z - z.z);
          if (t && z.cd <= 0) { z.cd = 1.1; const d = new THREE.Vector3(t.pos.x - z.x, 0, t.pos.z - z.z).normalize(); this.launch(o0, { k: 'throw', shape: 'ball', color: '#ff9f1c', speed: 22, power: 26, size: 0.25, drop: 2 }, d, new THREE.Vector3(z.x + d.x, z.y + 1.2, z.z + d.z)); }
          break;
        }
        case 'belt': {
          const m = z.obj.getObjectByName('belt') as THREE.Mesh; if (m) ((m.material as THREE.MeshStandardMaterial).map as THREE.Texture).offset.y -= dt * 0.8;
          for (const f of this.fighters) { if (f.out || f.gone || !f.grounded) continue; const lx = f.pos.x - z.x, lz = f.pos.z - z.z; const along = lx * z.dir.x + lz * z.dir.z, side = lx * z.dir.z - lz * z.dir.x; if (Math.abs(along) < 4 && Math.abs(side) < 1.4 && Math.abs(f.pos.y - z.y) < 0.6) { f.pos.x += z.dir.x * 7 * dt; f.pos.z += z.dir.z * 7 * dt; } }
          break;
        }
        case 'oil': for (const f of foes) if (touching(f) && f.grounded) f.st.slip = 0.3; break;
        case 'tacks': for (const f of foes) if (touching(f) && f.grounded && ready(f, 1.2)) { const d = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(); this.knock(f, d.x, d.z, 16, o0); f.vel.y = 7; }
          break;
        case 'trap': for (const f of foes) if (touching(f)) { this.applyStatus(f, 'stick', 3, o0); z.until = this.now; break; }
          break;
        case 'glue': for (const f of foes) if (touching(f) && ready(f, 4)) this.applyStatus(f, 'stick', 1.8, o0); break;
        case 'spikes': {
          const sp = z.obj.getObjectByName('rise');
          if (z.t > 0.45 && sp) { sp.position.y = Math.min(0, sp.position.y + dt * 18); if (!z.done) { z.done = true; playCue('slap_heavy', 0.5); for (const f of foes) if (touching(f)) { const d = new THREE.Vector3(f.pos.x - z.x, 0, f.pos.z - z.z).normalize(); if (this.knock(f, d.x, d.z, 26, o0)) f.vel.y = 17; } this.obstacles.push({ x: z.x, z: z.z, r: 1.1, until: z.until }); } }
          break;
        }
        case 'meteor': {
          const rock = z.obj.getObjectByName('rock'); if (rock) { rock.position.y = Math.max(0.6, 24 - (z.t / 1.2) * 24); rock.rotation.x += dt * 5; }
          if (z.t >= 1.2 && !z.done) { z.done = true; this.blast(new THREE.Vector3(z.x, z.y + 1, z.z), 4, 60, o0); z.until = this.now + 0.4; }
          break;
        }
        case 'hole': {
          const sw = z.obj.getObjectByName('swirl'); if (sw) sw.rotation.z += dt * 4;
          for (const f of foes) { const dx = z.x - f.pos.x, dz = z.z - f.pos.z, d = Math.hypot(dx, dz); if (d < z.r && Math.abs(f.pos.y - z.y) < 3 && f.ragdoll <= 0) { if (d < 1.3) { if (ready(f, 1.5)) { const a = Math.random() * 6.3; this.knock(f, Math.cos(a), Math.sin(a), 55, o0); } } else { f.pos.x += (dx / d) * 6.5 * dt; f.pos.z += (dz / d) * 6.5 * dt; } } }
          break;
        }
        case 'twister': {
          z.x += z.dir.x * 5 * dt; z.z += z.dir.z * 5 * dt; const y = this.surfaceAt(z.x, z.z, z.y + 1)?.y; if (y !== undefined) z.y = y; z.obj.position.set(z.x, z.y, z.z);
          const sp = z.obj.getObjectByName('spinner'); if (sp) sp.rotation.y += dt * 12;
          for (const f of foes) if (touching(f) && ready(f, 99)) { const a = Math.atan2(z.dir.x, z.dir.z) + (Math.random() - 0.5) * 2; if (this.knock(f, Math.sin(a), Math.cos(a), 40, o0)) { f.vel.y = 14; f.twirl = 1; } }
          break;
        }
        case 'portal': if (z.link) for (const f of this.fighters) if (touching(f, 1.1) && !this.S(f, 'portal')) { f.pos.set(z.link.x + z.dir.x * 1.6, z.link.y + 0.05, z.link.z + z.dir.z * 1.6); f.st.portal = 1.2; this.puff(f.pos); if (f.isPlayer) { sfx.ability(); this.snapCamera(); } }
          break;
        case 'table': {
          const fl = z.obj.getObjectByName('flip'); if (fl) fl.rotation.x = -Math.min(Math.PI * 0.55, z.t * 9);
          if (z.t > 0.12 && !z.done) { z.done = true; playCue('slap_heavy', 0.6); for (const f of foes) { const d = new THREE.Vector3(f.pos.x - z.x, 0, f.pos.z - z.z); if (d.length() < z.r && Math.abs(f.pos.y - z.y) < 2 && d.normalize().dot(z.dir) > -0.2) { if (this.knock(f, z.dir.x, z.dir.z, 44, o0)) f.vel.y = 14; } } }
          break;
        }
        case 'mine': {
          const l = z.obj.getObjectByName('blink'); if (l) l.visible = Math.floor(z.t * 4) % 2 === 0;
          if (!z.done && (foes.some((f) => touching(f)) || this.now > z.until - 0.05)) { z.done = true; this.blast(new THREE.Vector3(z.x, z.y + 1, z.z), 4, 58, o0); z.until = this.now; }
          break;
        }
      }
    }
    this.zones = this.zones.filter((z) => {
      if (z.until > this.now) return true;
      this.scene.remove(z.obj); this.disposeObj(z.obj);
      if (z.surf) this.surfs = this.surfs.filter((s) => s !== z.surf);
      return false;
    });
  }
  private disposeObj(o: THREE.Object3D) { o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { if (m.geometry !== this.geo) m.geometry.dispose(); const mat = m.material; (Array.isArray(mat) ? mat : [mat]).forEach((y) => { if ((y as THREE.MeshStandardMaterial).map && !Object.values(patCache).includes((y as THREE.MeshStandardMaterial).map!)) (y as THREE.MeshStandardMaterial).map!.dispose(); y.dispose(); }); } }); }

  // ---------- helpers that fight for you ----------
  private allyN = 0;
  private spawnAlly(owner: Fighter, who: 'decoy' | 'buddy' | 'bot' | 'zombie', time: number, i: number) {
    if (!this.geo) return;
    const g = who === 'buddy' || who === 'decoy' ? owner.glove : gloveById('classic');
    const f = this.makeFighter(500 + (this.allyN++ % 400), owner.name, false, g, who === 'zombie' ? '#a8c8ff' : who === 'bot' ? '#c9ced8' : owner.color);
    f.team = owner; f.temp = time; f.decoy = who === 'decoy'; f.grace = 0.4;
    if (who === 'bot') f.st.tiny = time;
    const a = owner.yaw + (i - 0.5) * 1.2; const spot = new THREE.Vector3(owner.pos.x + Math.sin(a) * 1.6, owner.pos.y, owner.pos.z + Math.cos(a) * 1.6);
    if (!this.surfaceAt(spot.x, spot.z, owner.pos.y)) spot.copy(owner.pos);
    if (who === 'decoy') { spot.copy(owner.pos); owner.pos.addScaledVector(this.fwd(owner), -1.6); if (!this.surfaceAt(owner.pos.x, owner.pos.z, owner.pos.y)) owner.pos.copy(spot); }
    f.pos.copy(spot); f.yaw = owner.yaw; this.puff(spot);
    this.fighters.push(f);
  }
  private removeFighter(f: Fighter) {
    f.gone = true; f.out = true;
    for (const o of [f.group, f.shadow, ...(f.ring ? [f.ring] : [])]) { this.scene.remove(o); this.disposeObj(o); }
  }
  private spawnBee(owner: Fighter, time: number) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), std('#ffd23f')); body.scale.z = 1.3; g.add(body);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.05, 6, 12), std('#1d2238')); g.add(band);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.18), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, side: THREE.DoubleSide })); w.position.set(s * 0.18, 0.18, 0); w.rotation.z = s * 0.5; w.name = 'wing'; g.add(w); }
    const pos = new THREE.Vector3(owner.pos.x + (Math.random() - 0.5) * 2, owner.pos.y + 1.6, owner.pos.z + (Math.random() - 0.5) * 2);
    g.position.copy(pos); this.scene.add(g);
    this.bees.push({ obj: g, pos, owner, until: this.now + time, cd: 0, ph: Math.random() * 6 });
  }
  private tickBees(dt: number) {
    for (const b of this.bees) {
      b.cd -= dt; b.ph += dt;
      const t = this.nearestFoe(b.owner, 16, b.pos);
      const goal = t ? new THREE.Vector3(t.pos.x, t.pos.y + 1.4, t.pos.z) : new THREE.Vector3(b.owner.pos.x + Math.cos(b.ph * 2) * 2, b.owner.pos.y + 2, b.owner.pos.z + Math.sin(b.ph * 2) * 2);
      const d = goal.clone().sub(b.pos); const len = d.length();
      if (len > 0.05) b.pos.addScaledVector(d.normalize(), Math.min(len, 8 * dt));
      b.pos.y += Math.sin(b.ph * 9) * 0.02;
      b.obj.position.copy(b.pos); b.obj.rotation.y = Math.atan2(d.x, d.z);
      b.obj.children.forEach((c) => { if (c.name === 'wing') c.rotation.x = Math.sin(b.ph * 60) * 0.6; });
      if (t && len < 1.2 && b.cd <= 0) { b.cd = 1; const k = new THREE.Vector3(t.pos.x - b.pos.x, 0, t.pos.z - b.pos.z).normalize(); if (this.knock(t, k.x, k.z, 16, b.owner)) t.vel.y += 3; tone(220, 0.15, 'sawtooth', 0.03, 260); }
    }
    this.bees = this.bees.filter((b) => { if (b.until > this.now) return true; this.puff(b.pos.clone().setY(b.pos.y - 1)); this.scene.remove(b.obj); this.disposeObj(b.obj); return false; });
  }

  // ---------- lines: zaps and ropes ----------
  private bolt(at: THREE.Vector3) {
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(at.x + (Math.random() - 0.5) * (i % 8 ? 1.2 : 0), at.y + 16 - i * 2, at.z + (Math.random() - 0.5) * (i % 8 ? 1.2 : 0)));
    this.lineFx(pts, '#ffe14a', 0.35); playCue('slap_heavy', 0.6); if (!this.o.calm) this.shake = Math.max(this.shake, 0.25);
  }
  private zapLine(a: THREE.Vector3, b: THREE.Vector3, color = '#ffe14a') {
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 6; i++) { const k = i / 6; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * k + (i % 6 ? (Math.random() - 0.5) * 0.6 : 0), a.y + 1.2 + (b.y - a.y) * k + (i % 6 ? (Math.random() - 0.5) * 0.6 : 0), a.z + (b.z - a.z) * k)); }
    this.lineFx(pts, color, 0.3);
  }
  private lineFx(pts: THREE.Vector3[], color: string, life: number) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true }));
    this.scene.add(l); this.fx.push({ obj: l as unknown as THREE.Mesh, t: 0, life, kind: 'line' });
  }

  // ---------- hidden gloves ----------
  private hiddenGloves() { return GLOVES.filter((g) => g.hidden && !this.owned.has(g.id)); }
  private act(k: string) { this.acts[k] = (this.acts[k] ?? 0) + 1; }
  /** 1001: how many times this round the student did a mystery glove's action */
  private actCount(k: string) {
    if (k === 'oof') return this.stats.bumps; if (k === 'island') return this.stats.visited.size; if (k === 'bell') return this.stats.bells;
    if (k === 'pear') return this.stats.pears; if (k === 'streak') return this.stats.streak; return this.acts[k] ?? 0;
  }
  /** 1001: a mystery glove may show up: enough play in all, its own action this round, 20 minutes of play since the
   *  last one was found, none yet this round, and then only a small chance each check (every 5 seconds or Oof). */
  private mysteryReady(g: Glove) {
    const h = g.hidden!;
    if (this.mysteryThisRound || this.played < (h.n ?? 0) || this.actCount(h.act ?? 'oof') < (h.k ?? 1)) return false;
    if (this.played - (this.o.mysteryAt ?? -1e9) < 20 * 60) return false;
    return Math.random() < 0.04;
  }
  private giftSpot(near: THREE.Vector3, toward?: THREE.Vector3) {
    const p = near.clone();
    if (toward) { const d = new THREE.Vector3(toward.x - near.x, 0, toward.z - near.z); if (d.lengthSq() > 0.01) p.addScaledVector(d.normalize(), 1.8); }
    const s = this.surfaceAt(p.x, p.z, p.y + 2); if (!s || s.y < near.y - 1) { p.copy(this.player.pos); p.y = this.player.pos.y; } else p.y = s.y;
    return p;
  }
  spawnGift(id: string, at: THREE.Vector3) {
    if (this.owned.has(id) || this.gifts.some((g) => g.id === id)) return;
    const gl = gloveById(id);
    const g = new THREE.Group(); g.position.copy(at);
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 6, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3a8', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })); glow.position.y = 3; g.add(glow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 28), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring);
    const spin = new THREE.Group(); spin.name = 'spin'; spin.position.y = 1.3; g.add(spin);
    // 1001: a mystery glove hides inside a purple glowing box, so nobody sees it before it is found
    if (gl.hidden?.how === 'mystery') { const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), std('#7a4fd6')); box.rotation.set(0.5, 0, 0.5); spin.add(box); (glow.material as THREE.MeshBasicMaterial).color.set('#c9a8ff'); }
    else if (this.geo) { const gm = gloveObject(this.geo, gl); gm.rotation.x = -Math.PI / 2; gm.scale.setScalar(0.9); spin.add(gm); }
    else spin.add(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), std('#ffd23f')));
    this.scene.add(g); this.gifts.push({ id, obj: g, x: at.x, y: at.y, z: at.z });
    this.burst(at.clone().setY(at.y + 1.3), 1.4); sfx.pear();
  }
  private checkUnlocks() {
    if (!this.player || this.player.out) return;
    for (const g of this.hiddenGloves()) {
      const h = g.hidden!;
      if (h.how === 'mystery') {
        if (this.gifts.some((x) => x.id === g.id) || !this.mysteryReady(g)) continue;
        this.mysteryThisRound = true;
        const fw = this.fwd(this.player); this.spawnGift(g.id, this.giftSpot(this.player.pos.clone().addScaledVector(fw, 3)));
        this.o.on({ type: 'toast', text: 'Something mysterious is glowing near you...' });
        continue;
      }
      const met = (h.how === 'time' && this.played >= h.n!) || (h.how === 'oofs' && this.oofsTotal >= h.n!) || (h.how === 'streak' && this.stats.streak >= h.n!);
      if (met && !this.gifts.some((x) => x.id === g.id)) {
        const fw = this.fwd(this.player); const spot = this.giftSpot(this.player.pos.clone().addScaledVector(fw, 3));
        this.spawnGift(g.id, spot);
        this.o.on({ type: 'toast', text: 'A hidden glove appeared near you! Walk into the glow.' });
      }
    }
  }
  private tickGifts() {
    const p = this.player; const t = performance.now() / 1000;
    for (const g of this.gifts) {
      const s = g.obj.getObjectByName('spin'); if (s) { s.rotation.y = t * 2; s.position.y = 1.3 + (this.o.calm ? 0 : Math.sin(t * 3) * 0.15); }
      if (!p.out && Math.hypot(p.pos.x - g.x, p.pos.z - g.z) < 1.6 && Math.abs(p.pos.y - g.y) < 2.5) {
        const id = g.id; this.owned.add(id); g.id = ''; this.confetti(new THREE.Vector3(g.x, g.y, g.z)); sfx.badge();
        if (gloveById(id).hidden?.how === 'mystery') this.o.mysteryAt = this.played; // 1001: the next one waits 20 minutes of play
        this.o.on({ type: 'found', id });
      }
    }
    this.gifts = this.gifts.filter((g) => { if (g.id) return true; this.scene.remove(g.obj); this.disposeObj(g.obj); return false; });
  }

  // ---------- island friends and things ----------
  private addProp(kind: PropKind, x: number, z: number, y: number, obj: THREE.Object3D, block = 0) {
    obj.position.set(x, y, z); this.scene.add(obj);
    this.props.push({ kind, x, y, z, obj, hits: 0, wob: 0, done: false, tilt: 0 });
    if (block) this.obstacles.push({ x, z, r: block, top: y + 2.4 });
  }
  private cherryTree(x: number, z: number, y: number) {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 2.4, 7), std('#6b4a2b')); trunk.position.y = 1.2; t.add(trunk);
    for (const [dx, dy, dz, r] of [[0, 3.3, 0, 1.6], [0.9, 2.9, 0.4, 1.1], [-0.8, 3, -0.4, 1.1]]) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), std('#ffb3c7')); l.position.set(dx, dy, dz); t.add(l); }
    for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), std('#d81b60')); const a = i * 0.9; c.position.set(Math.cos(a) * 1.4, 2.5 + (i % 3) * 0.4, Math.sin(a) * 1.4); t.add(c); }
    this.addProp('cherry', x, z, y, t, 0.5);
  }
  private palmTree(x: number, z: number, y: number) {
    const t = new THREE.Group();
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.75, 7), std(i % 2 ? '#a0683a' : '#8a5a30')); s.position.set(i * 0.07, 0.38 + i * 0.7, 0); s.rotation.z = -0.05 * i; t.add(s); }
    for (let i = 0; i < 7; i++) { const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.4, 4), std('#3f9a4a')); const a = (i / 7) * 6.3; leaf.position.set(0.4 + Math.cos(a) * 1, 4.2, Math.sin(a) * 1); leaf.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2 - 0.2); leaf.rotation.z = Math.PI / 2 * Math.cos(a) * -0.9; leaf.rotation.x = Math.PI / 2 * Math.sin(a) * 0.9; t.add(leaf); }
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), std('#6b4a2b')); c.position.set(0.4 + Math.cos(i * 2) * 0.3, 3.9, Math.sin(i * 2) * 0.3); t.add(c); }
    this.addProp('palm', x, z, y, t, 0.4);
  }
  private mailbox(x: number, z: number, y: number) {
    const t = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), std('#6b4a2b')); post.position.y = 0.55; t.add(post);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.9), std('#3a7bd5')); box.position.y = 1.3; t.add(box);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.9, 10, 1, false, 0, Math.PI), std('#3a7bd5')); lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; lid.position.y = 1.55; lid.rotation.x = Math.PI / 2; t.add(lid);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.2), std('#e53935')); flag.position.set(0.32, 1.6, 0.1); flag.name = 'flag'; t.add(flag);
    t.rotation.y = 0.6; this.addProp('mailbox', x, z, y, t, 0.45);
  }
  private beehive(x: number, z: number, y: number) {
    const t = new THREE.Group();
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4), std('#6b4a2b')); rope.position.y = 3.1; t.add(rope);
    [0.32, 0.42, 0.46, 0.38, 0.24].forEach((r, i) => { const ring = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 6), std(i % 2 ? '#e0a83a' : '#f2c14e')); ring.scale.y = 0.55; ring.position.y = 2.85 - i * 0.24; t.add(ring); });
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.1, 10), new THREE.MeshBasicMaterial({ color: '#3a2a1a' })); hole.position.set(0, 2.2, 0.43); t.add(hole);
    this.addProp('hive', x, z, y, t);
  }
  private snowman(x: number, z: number, y: number) {
    const t = new THREE.Group(); const w = std('#ffffff', { roughness: 0.9 });
    for (const [r, h] of [[0.8, 0.75], [0.6, 1.9], [0.42, 2.8]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), w); b.position.y = h; t.add(b); }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 6), std('#ff9f1c')); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.8, 0.5); t.add(nose);
    for (const s of [-0.14, 0.14]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), std('#1d2238')); e.position.set(s, 2.92, 0.38); t.add(e); }
    for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 4), std('#6b4a2b')); arm.position.set(s * 0.85, 2.05, 0); arm.rotation.z = s * 1.1; t.add(arm); }
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.4, 10), std('#1d2238')); hat.position.y = 3.35; t.add(hat);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12), std('#1d2238')); brim.position.y = 3.16; t.add(brim);
    this.addProp('snowman', x, z, y, t, 0.8);
  }
  private cannon(x: number, z: number, y: number) {
    const t = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 1.6), std('#8a5a30')); base.position.y = 0.55; t.add(base);
    for (const s of [-0.7, 0.7]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.18, 12), std('#5a3a1e')); w.rotation.z = Math.PI / 2; w.position.set(s, 0.5, 0); t.add(w); }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 2, 12), std('#2a2f45', { metalness: 0.4 })); barrel.rotation.x = Math.PI / 2 - 0.35; barrel.position.set(0, 1.1, 0.4); t.add(barrel);
    t.rotation.y = 0.9; this.addProp('cannon', x, z, y, t, 1);
  }
  private picnicTable(x: number, z: number, y: number) {
    const t = new THREE.Group(); const wood = std('#a0683a');
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.1), std('#ffffff', { map: patternTexture('picnic', { base: '#e53935', accent: '#ffffff', kind: 'plaid' }) })); top.position.y = 0.95; t.add(top);
    for (const s of [-0.9, 0.9]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 1), wood); l.position.set(s, 0.47, 0); t.add(l); }
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.35), wood); b.position.set(0, 0.5, s * 0.85); t.add(b); }
    t.name = 'table'; this.addProp('table', x, z, y, t, 1.2);
  }
  private shed(x: number, z: number, y: number) {
    const t = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2, 2.2), std('#c9a26b', { map: patternTexture('shedwood', { base: '#c9a26b', accent: '#6b4a2b', kind: 'wood' }) })); walls.position.y = 1; t.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.2, 4), std('#c0533a')); roof.rotation.y = Math.PI / 4; roof.position.y = 2.6; t.add(roof);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), std('#5a3a1e')); door.position.set(0, 0.75, 1.11); t.add(door);
    const mower = new THREE.Group(); const mb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.9), std('#7ad36b')); mb.position.y = 0.3; mower.add(mb);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 4), std('#1d2238')); h.rotation.x = -0.7; h.position.set(0, 0.7, -0.6); mower.add(h); mower.position.set(1.8, 0, 0.6); t.add(mower);
    this.addProp('shed', x, z, y, t, 1.6);
  }
  private decor(x: number, z: number, y: number, kind: 'bush' | 'rock' | 'flower' | 'mush', color = '#3f9a4a') {
    const t = new THREE.Group();
    if (kind === 'bush') { for (const [dx, dy, r] of [[0, 0.45, 0.6], [0.45, 0.35, 0.4], [-0.4, 0.35, 0.42]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), std(color)); b.position.set(dx, dy, 0); t.add(b); } }
    if (kind === 'rock') { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), std('#9aa3b5')); r.scale.y = 0.6; r.position.y = 0.2; t.add(r); }
    if (kind === 'flower') { for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4), std('#3f9a4a')); s.position.set(i * 0.25 - 0.25, 0.25, (i % 2) * 0.2); t.add(s); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), std([color, '#ffffff', '#ffd23f'][i])); f.position.set(i * 0.25 - 0.25, 0.52, (i % 2) * 0.2); t.add(f); } }
    if (kind === 'mush') { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.4, 6), std('#f3ead8')); s.position.y = 0.2; t.add(s); const c = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), std('#e53935')); c.position.y = 0.38; t.add(c); for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 4), std('#ffffff')); const a = i * 1.6; d.position.set(Math.cos(a) * 0.18, 0.58, Math.sin(a) * 0.18); t.add(d); } }
    t.position.set(x, y, z); t.rotation.y = (x * 7 + z * 3) % 6; this.scene.add(t);
  }
  private makeDog(x: number, z: number, y: number) {
    const g = new THREE.Group(); const fur = std('#d9a066'), dark = std('#7a5233');
    const body = new THREE.Group(); g.add(body);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 1), fur); torso.position.y = 0.6; body.add(torso);
    const head = new THREE.Group(); head.position.set(0, 0.95, 0.55); body.add(head);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.45), fur); head.add(skull);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.3), std('#f3d6b0')); snout.position.set(0, -0.08, 0.3); head.add(snout);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), std('#1d2238')); nose.position.set(0, -0.02, 0.46); head.add(nose);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.2), dark); ear.position.set(s * 0.25, 0.05, -0.05); ear.rotation.z = s * 0.3; head.add(ear); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), std('#1d2238')); eye.position.set(s * 0.11, 0.08, 0.23); head.add(eye); }
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.12), std('#e53935')); collar.position.set(0, 0.8, 0.42); body.add(collar);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.45), dark); tail.position.set(0, 0.85, -0.6); tail.rotation.x = 0.7; body.add(tail);
    const legs: THREE.Object3D[] = [];
    for (const [lx, lz] of [[-0.18, 0.35], [0.18, 0.35], [-0.18, -0.35], [0.18, -0.35]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.4, 0.13), fur); l.geometry.translate(0, -0.2, 0); l.position.set(lx, 0.42, lz); body.add(l); legs.push(l); }
    g.position.set(x, y, z); this.scene.add(g);
    this.dog = { g, body, tail, legs, head, x, z, y, hx: x, hz: z, gx: x, gz: z, near: 0, gave: false, walk: 0, yaw: 0 };
  }
  private tickDog(dt: number) {
    const d = this.dog; if (!d) return; const p = this.player;
    const pd = p.out ? 99 : Math.hypot(p.pos.x - d.x, p.pos.z - d.z);
    if (pd < 2.8 && Math.abs(p.pos.y - d.y) < 1.5) {
      d.near += dt; d.yaw = Math.atan2(p.pos.x - d.x, p.pos.z - d.z); d.walk = 0;
      if (d.near > 1.2 && !d.gave) {
        d.gave = true; this.fxSprite(new THREE.Vector3(d.x, d.y + 1.6, d.z), this.heart);
        if (!this.owned.has('walkies')) { this.spawnGift('walkies', this.giftSpot(new THREE.Vector3(d.x, d.y, d.z), p.pos)); this.o.on({ type: 'toast', text: 'Good dog! It dropped a glove for you.' }); }
        tone(700, 0.12, 'square', 0.05, 900); setTimeout(() => tone(760, 0.12, 'square', 0.05, 980), 160);
      }
    } else {
      d.near = Math.max(0, d.near - dt);
      if (pd > 6) d.gave = false;
      const dx = d.gx - d.x, dz = d.gz - d.z, len = Math.hypot(dx, dz);
      if (len < 0.3) { const a = Math.random() * 6.3, r = Math.random() * 4; d.gx = d.hx + Math.cos(a) * r; d.gz = d.hz + Math.sin(a) * r; d.walk = 0; }
      else { d.x += (dx / len) * 2.2 * dt; d.z += (dz / len) * 2.2 * dt; d.yaw = Math.atan2(dx, dz); d.walk += dt; }
    }
  }
  private fxSprite(at: THREE.Vector3, map: THREE.Texture) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
    s.position.copy(at); s.scale.setScalar(0.3); this.scene.add(s); this.fx.push({ obj: s, t: 0, life: 0.9, kind: 'star', vel: new THREE.Vector3(1.4, 0, 0) });
  }
  private touchProps(p: Fighter, reach: number) {
    for (const pr of this.props) {
      if (pr.kind === 'shed' || Math.hypot(p.pos.x - pr.x, p.pos.z - pr.z) > reach + 1.8 || Math.abs(p.pos.y - pr.y) > 2.5) continue;
      this.act('prop'); if (pr.kind === 'chest' && pr.hits >= 1 && !pr.done) this.act('chest');
      pr.hits += 1; pr.wob = 1; playCue('slap', 0.5); this.burst(new THREE.Vector3(pr.x, pr.y + 1.4, pr.z), 0.8);
      const gift = (id: string, at?: THREE.Vector3) => { if (this.owned.has(id)) return false; this.spawnGift(id, at ?? this.giftSpot(new THREE.Vector3(pr.x, pr.y, pr.z), p.pos)); return true; };
      switch (pr.kind) {
        case 'tree': {
          this.leaves(pr); const left = this.hiddenGloves().filter((g) => g.hidden!.how === 'tree');
          if (left.length && (Math.random() < 0.25 || pr.hits % 5 === 0)) { gift(left[Math.floor(Math.random() * left.length)].id); this.o.on({ type: 'toast', text: 'Something fell out of the tree!' }); }
          break;
        }
        case 'cherry': this.leaves(pr, '#ffb3c7'); if (Math.random() < 0.35 || pr.hits % 4 === 0) { if (gift('cherrypop')) this.o.on({ type: 'toast', text: 'Something fell out of the cherry tree!' }); } break;
        case 'palm': this.leaves(pr); if (Math.random() < 0.35 || pr.hits % 4 === 0) { if (gift('coco')) this.o.on({ type: 'toast', text: 'Bonk! Something fell out of the palm tree.' }); } break;
        case 'mailbox': if (pr.hits >= 3) { pr.hits = 0; if (gift('postbox')) this.o.on({ type: 'toast', text: 'You have mail! A glove popped out.' }); } break;
        case 'hive': tone(220, 0.5, 'sawtooth', 0.04, 260); if (gift('buzz')) this.o.on({ type: 'toast', text: 'Bzzz! The bees dropped a glove for you.' }); break;
        case 'snowman': if (pr.hits >= 3 && !pr.done) { pr.done = true; if (gift('snowroll')) this.o.on({ type: 'toast', text: 'The snowman tipped over. Something was inside!' }); } break;
        case 'cannon': { this.puff(new THREE.Vector3(pr.x, pr.y + 0.6, pr.z)); playCue('slap_heavy', 0.6); const fw = new THREE.Vector3(Math.sin(pr.obj.rotation.y), 0, Math.cos(pr.obj.rotation.y)); const spot = this.giftSpot(new THREE.Vector3(pr.x + fw.x * 3, pr.y, pr.z + fw.z * 3)); if (gift('boomtube', spot)) this.o.on({ type: 'toast', text: 'Boom! The cannon shot out a glove.' }); break; }
        case 'table': if (!pr.done) { pr.done = true; if (gift('fliptable')) this.o.on({ type: 'toast', text: 'The table flipped. A glove was under it!' }); } break;
        case 'chest': if (pr.hits >= 2 && !pr.done) { pr.done = true; sfx.pear(); this.confetti(new THREE.Vector3(pr.x, pr.y + 1.2, pr.z)); if (pr.gid && gift(pr.gid)) this.o.on({ type: 'toast', text: 'The treasure chest popped open. A glove was inside!' }); else this.o.on({ type: 'toast', text: 'The chest is empty. You already have this glove.' }); } else if (!pr.done) this.o.on({ type: 'toast', text: 'A treasure chest! Slap it again.' }); break;
        case 'star': if (!pr.done) { pr.done = true; this.confetti(new THREE.Vector3(pr.x, pr.y + 1.5, pr.z)); if (gift('climber')) this.o.on({ type: 'toast', text: 'You reached the top! The star dropped a glove.' }); } break;
        case 'flag': if (!pr.done) { pr.done = true; this.confetti(new THREE.Vector3(pr.x, pr.y + 2, pr.z)); if (gift('flagplant')) this.o.on({ type: 'toast', text: 'You climbed to Peak Isle! A glove fell from the flag.' }); } break;
      }
    }
  }
  private leaves(pr: Prop, color = '#7ad36b') {
    for (let i = 0; i < (this.o.calm ? 3 : 8); i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.15), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true }));
      m.position.set(pr.x + (Math.random() - 0.5) * 2, pr.y + 3, pr.z + (Math.random() - 0.5) * 2); this.scene.add(m);
      this.fx.push({ obj: m, t: 0, life: 1.1, kind: 'confetti', vel: new THREE.Vector3((Math.random() - 0.5) * 2, 1, (Math.random() - 0.5) * 2) });
    }
  }
  private tickProps() {
    const p = this.player;
    for (const pr of this.props) if (pr.kind === 'shed' && !pr.done && !p.out && Math.hypot(p.pos.x - pr.x, p.pos.z - (pr.z + 1.4)) < 1.6) {
      pr.done = true; if (!this.owned.has('mowdown')) { this.spawnGift('mowdown', this.giftSpot(new THREE.Vector3(pr.x, pr.y, pr.z + 2.6))); this.o.on({ type: 'toast', text: 'You found a mower glove in the shed!' }); }
    }
  }
  private animateProps(dt: number) {
    const t = performance.now() / 1000;
    for (const pr of this.props) {
      pr.wob = Math.max(0, pr.wob - dt * 2);
      const w = this.o.calm ? 0 : Math.sin(t * 30) * 0.08 * pr.wob;
      if (pr.kind === 'snowman' && pr.done) pr.tilt = Math.min(Math.PI / 2, pr.tilt + dt * 3);
      if (pr.kind === 'table' && pr.done) pr.tilt = Math.min(Math.PI, pr.tilt + dt * 6);
      if (pr.kind === 'hive') pr.obj.rotation.z = Math.sin(t * 2) * 0.04 + w * 3;
      else { pr.obj.rotation.z = w + (pr.kind === 'snowman' ? pr.tilt : 0); if (pr.kind === 'table') { pr.obj.rotation.x = pr.tilt; pr.obj.position.y = pr.y + (pr.tilt > 0 ? Math.sin(pr.tilt) * 0.6 + (pr.tilt >= Math.PI ? 1.05 : 0) : 0); } }
      if (pr.kind === 'mailbox') { const f = pr.obj.getObjectByName('flag'); if (f) f.rotation.z = pr.hits > 0 ? -1.2 : 0; }
    }
    const d = this.dog;
    if (d) {
      d.g.position.set(d.x, d.y, d.z); d.g.rotation.y = d.yaw;
      const sit = d.near > 0.6;
      d.body.rotation.x += ((sit ? -0.35 : 0) - d.body.rotation.x) * Math.min(1, dt * 6);
      d.tail.rotation.y = Math.sin(t * (d.near > 0 ? 22 : 8)) * 0.6;
      d.legs.forEach((l, i) => { l.rotation.x = d.walk > 0 && !this.o.calm ? Math.sin(t * 12 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 : 0; });
      d.head.rotation.x = Math.sin(t * 3) * 0.08;
    }
  }
  private buildFriends() {
    // Main island: the dog, the mailbox and a cherry tree. Orchard: the beehive and the picnic table.
    // Bell Isle: the snowman. Lighthouse Isle: the old cannon. Bounce Isle: a palm tree and the mower shed.
    this.makeDog(-4, 6, 0);
    this.mailbox(12, -5, 0);
    this.cherryTree(-12, -2, 0);
    this.beehive(40.7, 4.3, 0);
    this.picnicTable(35, -7, 0);
    this.snowman(5, -33, 0);
    this.cannon(-30, -5, 0);
    this.palmTree(5, 36, -3);
    this.shed(-1, 39.5, -3);
    const spots: [number, number, number, 'bush' | 'rock' | 'flower' | 'mush', string?][] = [
      [-13, 4, 0, 'bush'], [13, 4, 0, 'flower', '#ff6fa3'], [-3, -12, 0, 'flower', '#c58bff'], [6, -11, 0, 'rock'], [-14, -7, 0, 'mush'], [11, 11, 0, 'bush', '#4caf50'], [3, 13, 0, 'flower', '#5bb8ff'],
      [-5, -40, 0, 'bush'], [4, -40, 0, 'flower', '#ffd23f'], [-6, -33, 0, 'rock'],
      [31, -5, 0, 'mush'], [42, 0, 0, 'bush', '#7cc24a'], [37, 7, 0, 'flower', '#ff6fa3'],
      [-38, 4, 0, 'rock'], [-33, 5, 0, 'flower', '#ff9f1c'], [-41, -4, 0, 'bush'],
      [-5, 33, -3, 'flower', '#ff6fa3'], [4, 31, -3, 'rock'],
    ];
    for (const [x, z, y, k, c] of spots) this.decor(x, z, y, k, c);
  }

  // ---------- per-frame helpers for the newer gloves ----------
  private pinned(f: Fighter, dt: number): THREE.Vector3 | null {
    if (this.S(f, 'carry')) { const b = f.by.carry; if (b && !b.out && !b.gone) return new THREE.Vector3(b.pos.x, b.pos.y + 2.3 * this.scaleOf(b), b.pos.z); f.st.carry = 0; }
    if (this.S(f, 'swing')) { const b = f.by.swing; if (b && !b.out && !b.gone) { f.ang += dt * 7; return new THREE.Vector3(b.pos.x + Math.cos(f.ang) * 3, b.pos.y + 1, b.pos.z + Math.sin(f.ang) * 3); } f.st.swing = 0; }
    if (this.S(f, 'jockey')) { const b = f.by.jockey; if (b && !b.out && !b.gone) return new THREE.Vector3(b.pos.x, b.pos.y + 1.9 * this.scaleOf(b), b.pos.z); f.st.jockey = 0; }
    return null;
  }
  private busy(f: Fighter) { return ['freeze', 'ice', 'stone', 'dance', 'stick', 'zap', 'bubble', 'leash', 'float', 'rocket', 'carry', 'swing'].some((k) => this.S(f, k)); }
  private speedMul(f: Fighter) {
    let m = 1;
    if (this.S(f, 'speed')) m *= f.spdN || 2;
    const T: [string, number][] = [['chunky', 0.85], ['golem', 0.8], ['titan', 0.95], ['megarock', 0.6], ['gold', 0.5], ['hide', 0.65], ['ball', 1.5], ['mower', 1.35], ['jet', 1.4], ['ride', 1.3], ['ufo', 1.3], ['drift', 1.25], ['tiny', 1.1]];
    for (const [k, v] of T) if (this.S(f, k)) m *= v;
    if (this.modOf(f) === 'rogue') m *= 1 + f.rogue.s;
    return m;
  }
  private shock(f: Fighter, r: number, power: number) {
    for (const o of this.foes(f)) { const d = new THREE.Vector3(o.pos.x - f.pos.x, 0, o.pos.z - f.pos.z); const dist = d.length(); if (dist < r && Math.abs(o.pos.y - f.pos.y) < 2) { d.normalize(); this.knock(o, d.x, d.z, power * (1 - dist / (r * 2)), f); } }
    this.ringWave(f.pos, r); playCue('slap_heavy', f.isPlayer ? 0.6 : 0.3); if (f.isPlayer && !this.o.calm) this.shake = Math.max(this.shake, 0.2);
  }
  private contactFx(f: Fighter) {
    const rolling = this.S(f, 'ball') || this.S(f, 'mower') || this.S(f, 'megarock'); const orbit = this.S(f, 'orbit');
    if (rolling || orbit) for (const o of this.foes(f)) {
      if (o.ragdoll > 0) continue;
      const d = this.flatDist(f, o);
      if (d < (orbit ? 2.4 : 1.3 * this.scaleOf(f)) && Math.abs(o.pos.y - f.pos.y) < 2) { const k = new THREE.Vector3(o.pos.x - f.pos.x, 0, o.pos.z - f.pos.z).normalize(); if (this.knock(o, k.x, k.z, orbit ? 30 : 38, f)) { playCue('slap', f.isPlayer ? 0.5 : 0.25); this.burst(o.pos.clone().setY(o.pos.y + 1.2), 0.8); } }
    }
    if (this.S(f, 'ufo')) for (const o of this.foes(f)) if (!this.S(o, 'lift') && this.flatDist(f, o) < 4 && o.pos.y < f.pos.y - 0.5) this.applyStatus(o, 'lift', 1.2, f);
  }

  private tintOf(f: Fighter) {
    if (f.frozen > 0) return '#3d7bd9';
    const T: [string, string][] = [['ice', '#7fc8ff'], ['zap', '#c9a400'], ['stone', '#4a4f58'], ['gold', '#b08a00'], ['golem', '#3a5a2a'], ['ink', '#3b2a7a'], ['doll', '#7a3a9a'], ['fired', '#a13a00'], ['power', '#a14d00']];
    for (const [k, c] of T) if (this.S(f, k)) return c;
    return f.slow > 0 ? '#2b6cb0' : f.champ > 0 ? '#a14d00' : '#000000';
  }
  private part(f: Fighter, key: string, make: () => THREE.Object3D) { let o = f.parts[key]; if (!o) { o = make(); f.parts[key] = o; f.fxg.add(o); } o.visible = true; return o; }
  private looks(f: Fighter, t: number) {
    for (const k in f.parts) f.parts[k].visible = false;
    const S = (k: string) => this.S(f, k);
    const see = (c: string, o: number) => new THREE.MeshStandardMaterial({ color: c, transparent: true, opacity: o, roughness: 0.1, depthWrite: false });
    if (S('bubble')) this.part(f, 'bubble', () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.25, 18, 14), see('#d9f3ff', 0.4)); m.position.y = 1.1; return m; });
    if (S('ice')) this.part(f, 'ice', () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.5, 1.4), see('#bfe8ff', 0.55)); m.position.y = 1.1; return m; });
    if (S('ball')) this.part(f, 'ball', () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1.15, 16, 12), see('#ffe8c2', 0.35)); m.position.y = 1.05; return m; }).rotation.x = t * 8;
    if (S('float')) this.part(f, 'balloons', () => { const g = new THREE.Group(); ['#e53935', '#ffd23f', '#5bb8ff'].forEach((c, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), std(c, { roughness: 0.3 })); b.scale.y = 1.2; b.position.set((i - 1) * 0.55, 3.6 + (i % 2) * 0.3, 0); g.add(b); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1.6, 3), std('#ffffff')); s.position.set((i - 1) * 0.27, 2.8, 0); s.rotation.z = -(i - 1) * 0.3; g.add(s); }); return g; });
    if (S('shield')) this.part(f, 'shield', () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.8, 16, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#8fd3ff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, emissive: '#3a7bd5', emissiveIntensity: 0.4 })); m.position.y = 1; return m; });
    if (S('orbit')) this.part(f, 'orbit', () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), std('#9aa6ff', { emissive: '#5b7fe0', emissiveIntensity: 0.6 })); const a = (i / 3) * Math.PI * 2; m.position.set(Math.cos(a) * 1.9, 1.1, Math.sin(a) * 1.9); g.add(m); } return g; }).rotation.y = t * 5;
    if (S('drift')) this.part(f, 'drift', () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: '#ffd23f' })); const a = i * Math.PI / 3; s.position.set(Math.cos(a) * 0.9, 0.2 + (i % 2) * 0.5, Math.sin(a) * 0.9); g.add(s); } const glow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshBasicMaterial({ color: '#fff6a8', transparent: true, opacity: 0.35, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = -0.05; g.add(glow); return g; });
    if (S('ride')) this.part(f, 'cloud', () => { const g = new THREE.Group(); for (const [x, z, r] of [[0, 0, 0.7], [0.6, 0.2, 0.5], [-0.6, -0.1, 0.55], [0.1, -0.5, 0.45]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), std('#ffffff')); b.position.set(x, -0.1, z); g.add(b); } return g; });
    if (S('ufo')) this.part(f, 'ufo', () => { const g = new THREE.Group(); if (this.pm.saucer) { const d = this.pm.saucer.clone(); d.scale.setScalar(1.25); d.position.y = 0.45; g.add(d); } else { const d = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.6, 0.35, 16), std('#9aa3b5', { metalness: 0.5 })); d.position.y = -0.1; g.add(d); } const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#c8ffb0', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })); beam.position.y = -2.2; g.add(beam); return g; });
    if (S('jet')) this.part(f, 'jet', () => { const g = new THREE.Group(); const pack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.3), std('#9aa3b5')); pack.position.set(0, 1.1, -0.5); g.add(pack); for (const s of [-0.18, 0.18]) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 8), new THREE.MeshBasicMaterial({ color: '#ff9f1c' })); fl.rotation.x = Math.PI; fl.position.set(s, 0.5, -0.5); fl.name = 'flame'; g.add(fl); } return g; }).children.forEach((c) => { if (c.name === 'flame') c.scale.y = 0.8 + Math.random() * 0.6; });
    if (S('pogo')) this.part(f, 'pogo', () => { const g = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), std('#e53935')); st.position.set(0, 0.2, 0.25); g.add(st); const sp = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 6, 10), std('#c9ced8')); sp.rotation.x = Math.PI / 2; sp.position.set(0, -0.3, 0.25); g.add(sp); return g; });
    if (S('rocket')) this.part(f, 'rocket', () => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.9, 8), new THREE.MeshBasicMaterial({ color: '#ff9f1c' })); m.rotation.x = -Math.PI / 2; m.position.set(0, 1, -0.7); return m; });
    if (S('mower')) this.part(f, 'mower', () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 1), std('#7ad36b')); b.position.set(0, 0.25, 0.9); g.add(b); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 4), std('#1d2238')); h.rotation.x = 0.8; h.position.set(0, 0.7, 0.45); g.add(h); return g; });
    if (S('stick')) this.part(f, 'goo', () => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.9, 16), new THREE.MeshBasicMaterial({ color: '#f2c14e', transparent: true, opacity: 0.8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.04; return m; });
    if (S('save')) this.part(f, 'net', () => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 6, 20), new THREE.MeshBasicMaterial({ color: '#ffffff' })); m.rotation.x = Math.PI / 2; m.position.y = 2.6; return m; });
    const hiding = S('hide') && f.hideAs !== 'copy';
    if (hiding && f.hideAs === 'mailbox') this.part(f, 'hideMail', () => { const g = new THREE.Group(); const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.2), std('#6b4a2b')); post.position.y = 0.5; g.add(post); const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 1.1), std('#3a7bd5')); box.position.y = 1.3; g.add(box); return g; });
    if (hiding && f.hideAs !== 'mailbox') this.part(f, 'hideBush', () => { const g = new THREE.Group(); for (const [x, y, r] of [[0, 0.7, 0.8], [0.55, 0.5, 0.55], [-0.5, 0.5, 0.6]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), std('#3f9a4a')); b.position.set(x, y, 0); g.add(b); } return g; });
    const big = S('megarock');
    f.body.visible = !f.stone && !hiding && !big; f.head.visible = f.body.visible;
    f.arm.visible = f.body.visible && !S('disarm');
    f.rock.visible = f.stone || f.granite > 0 || big;
    (f.mats[0] as THREE.MeshStandardMaterial).color.set(S('hide') && f.hideAs === 'copy' ? '#ff7a59' : f.color);
  }
  private drawRopes() {
    const arr = this.ropes.geometry.getAttribute('position') as THREE.BufferAttribute; let n = 0;
    for (const f of this.fighters) for (const k of ['leash', 'swing']) {
      const b = f.by[k]; if (!this.S(f, k) || !b || n >= 32) continue;
      arr.setXYZ(n * 2, b.pos.x, b.pos.y + 1.1, b.pos.z); arr.setXYZ(n * 2 + 1, f.pos.x, f.pos.y + 1.1, f.pos.z); n++;
    }
    arr.needsUpdate = true; this.ropes.geometry.setDrawRange(0, n * 2); this.ropes.visible = n > 0;
  }

  // ---------- looks ----------
  private snapCamera() { const p = this.player; if (!p) return; this.camPos.set(p.pos.x, p.pos.y + 13, p.pos.z + 15); this.cam.position.copy(this.camPos); this.cam.lookAt(p.pos.x, p.pos.y + 1, p.pos.z - 2); }
  private burst(at: THREE.Vector3, size: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.star, transparent: true, depthTest: false }));
    s.position.copy(at); s.scale.setScalar(0.3); this.scene.add(s); this.fx.push({ obj: s, t: 0, life: 0.35, kind: 'star', vel: new THREE.Vector3(size, 0, 0) });
  }
  private puff(at: THREE.Vector3) {
    for (let i = 0; i < (this.o.calm ? 3 : 7); i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
      m.position.set(at.x, at.y + 0.8, at.z); this.scene.add(m);
      const a = Math.random() * Math.PI * 2; this.fx.push({ obj: m, t: 0, life: 0.5, kind: 'puff', vel: new THREE.Vector3(Math.cos(a) * 3, 1 + Math.random() * 2, Math.sin(a) * 3) });
    }
  }
  private confetti(at: THREE.Vector3) {
    const cols = ['#ff6fa3', '#ffd23f', '#5bb8ff', '#7ad36b', '#c58bff'];
    for (let i = 0; i < (this.o.calm ? 12 : 40); i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.15), new THREE.MeshBasicMaterial({ color: cols[i % 5], side: THREE.DoubleSide, transparent: true }));
      m.position.set(at.x, at.y + 1.5, at.z); this.scene.add(m);
      const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 8;
      this.fx.push({ obj: m, t: 0, life: 1.2, kind: 'confetti', vel: new THREE.Vector3(Math.cos(a) * sp, 5 + Math.random() * 6, Math.sin(a) * sp) });
    }
  }
  private ringWave(at: THREE.Vector3, r: number) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(at.x, at.y + 0.2, at.z); this.scene.add(m);
    this.fx.push({ obj: m, t: 0, life: 0.4, kind: 'ringwave', vel: new THREE.Vector3(r, 0, 0) });
  }

  private animate(dt: number) {
    const t = performance.now() / 1000;
    const p = this.player;
    for (const f of this.fighters) {
      if (f.out) continue;
      f.group.position.copy(f.pos);
      const tall = this.scaleOf(f) * (f.boss ? 1.7 : 1);
      f.group.scale.lerp(new THREE.Vector3(tall, tall, tall), Math.min(1, dt * 8));
      f.group.rotation.y = f.yaw + (f.twirl > 0 ? t * 25 : 0);
      // ragdoll: tip over in the push direction, then stand back up
      const tilt = f.ragdoll > 0 ? Math.min(1.2, f.ragdoll * 2) : f.snooze > 0 ? 1.4 : 0;
      f.group.rotation.x += ((f.ragdoll > 0 ? -tilt : 0) - f.group.rotation.x) * Math.min(1, dt * 10);
      f.group.rotation.z += ((f.snooze > 0 ? tilt : 0) - f.group.rotation.z) * Math.min(1, dt * 6);
      if (f.snooze > 0) f.group.position.y += 0.3;
      // walk bob and the slap swing
      const moving = Math.hypot(f.vel.x, f.vel.z) > 1 && f.grounded && f.ragdoll <= 0;
      f.body.position.y = 0.8 + (moving && !this.o.calm ? Math.abs(Math.sin(t * 14)) * 0.08 : 0);
      const sw = f.swing > 0 ? Math.sin((1 - f.swing / 0.22) * Math.PI) : 0;
      f.arm.rotation.y = -sw * 1.4; f.arm.position.z = sw * 0.6;
      const showRock = f.stone || f.granite > 0;
      f.rock.visible = showRock; f.body.visible = !f.stone; f.head.visible = !f.stone; f.arm.visible = !f.stone;
      const ghost = this.S(f, 'wisp') || this.S(f, 'invis') ? 0.2 : this.S(f, 'phase') ? 0.4 : 1;
      const see = Math.min(ghost, f.fade > 0 ? 0.25 : f.grace > 0 && f.isPlayer && !this.paused ? (Math.floor(t * 8) % 2 ? 0.55 : 1) : 1);
      for (const m of f.mats) { const sm = m as THREE.MeshStandardMaterial; sm.transparent = see < 1; sm.opacity = see; sm.emissive?.set(this.tintOf(f)); }
      this.looks(f, t);
      if (f.zz) { f.zz.visible = f.snooze > 0; f.zz.position.y = 2.8 + Math.sin(t * 3) * 0.2; }
      const s = this.surfaceAt(f.pos.x, f.pos.z, f.pos.y + 0.1);
      f.shadow.visible = !!s; if (s) { f.shadow.position.set(f.pos.x, s.y + 0.03, f.pos.z); const h = Math.max(0, f.pos.y - s.y); f.shadow.scale.setScalar(Math.max(0.4, 1 - h * 0.08) * tall); }
      if (f.ring) { f.ring.visible = !!s; if (s) f.ring.position.set(f.pos.x, s.y + 0.04, f.pos.z); }
    }
    for (const c of this.clouds) { if (!this.o.calm) c.position.x += dt * 0.8; if (c.position.x > 90) c.position.x = -90; }
    for (const pr of this.pears) { pr.rotation.y += dt * 1.5; if (!this.o.calm) pr.position.y += Math.sin(t * 3 + pr.position.x) * 0.004; }
    if (this.bell) { this.bell.swing = Math.max(0, this.bell.swing - dt * 0.8); this.bell.mesh.rotation.x = Math.sin(t * 10) * 0.4 * this.bell.swing; }
    for (const pd of this.pads) pd.mesh.scale.y = 1 + (this.o.calm ? 0 : Math.sin(t * 6) * 0.25);
    for (const r of this.rings) { if (r.warn && !r.falling) (r.mesh.material as THREE.MeshStandardMaterial).emissive.set(Math.floor(t * 6) % 2 ? '#d32f2f' : '#000000'); }
    this.markMesh.rotation.y += dt;
    this.animateProps(dt); this.drawRopes();
    // effects
    for (const e of this.fx) {
      e.t += dt; const k = e.t / e.life;
      if (e.kind === 'star') { const s = (0.4 + k * 1.6) * (e.vel?.x ?? 1); e.obj.scale.setScalar(s); ((e.obj as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 1 - k; }
      else if (e.kind === 'ringwave') { const s = (e.vel?.x ?? 3) * k; e.obj.scale.setScalar(Math.max(0.1, s)); ((e.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k); }
      else if (e.kind === 'line') { (((e.obj as THREE.Line).material) as THREE.LineBasicMaterial).opacity = 1 - k; }
      else { e.vel!.y -= (e.kind === 'confetti' ? 12 : 2) * dt; e.obj.position.addScaledVector(e.vel!, dt); e.obj.rotation.x += dt * 6; ((e.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 1 - k; }
    }
    this.fx = this.fx.filter((e) => { if (e.t < e.life) return true; this.scene.remove(e.obj); const m = e.obj as THREE.Mesh; if (e.kind !== 'star') m.geometry.dispose(); (m.material as THREE.Material).dispose(); return false; });
    // camera follows from behind and above
    if (p) {
      const C = this.aiming;
      if (C) {
        // inside a cannon: look out along the barrel
        const fw = new THREE.Vector3(Math.sin(C.yaw), 0, Math.cos(C.yaw));
        const target = new THREE.Vector3(C.c.x - fw.x * 15, C.c.y + 10, C.c.z - fw.z * 15);
        this.camPos.lerp(target, Math.min(1, dt * 5)); this.cam.position.copy(this.camPos);
        this.cam.lookAt(C.c.x + fw.x * 24, C.c.y + 2, C.c.z + fw.z * 24);
      } else {
      const target = new THREE.Vector3(p.pos.x, Math.max(p.pos.y, -6) + 13, p.pos.z + 15);
      if (p.out) target.set(this.camPos.x, this.camPos.y, this.camPos.z);
      this.camPos.lerp(target, Math.min(1, dt * (this.flying ? 6 : 4)));
      this.cam.position.copy(this.camPos);
      if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); const a = this.shake * 0.6; this.cam.position.x += (Math.random() - 0.5) * a; this.cam.position.y += (Math.random() - 0.5) * a; }
      this.cam.lookAt(this.camPos.x, this.camPos.y - 12, this.camPos.z - 17);
      }
      this.animateWorld(dt);
    }
  }
}
