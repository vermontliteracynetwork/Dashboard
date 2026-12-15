import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { sfxOn } from '../../lib/miniSfx';
import { GLOVES, glove as gloveById, BOT_LEVELS, BOT_NAMES, BOT_COLORS, CONFIG, type ArenaId, type BotLevel, type Glove } from './data';

// Sky Slap engine: plain three.js, no physics library. Everyone stands on simple shapes (round
// islands and straight bridges); slaps push people, and anyone who leaves the ground over open sky
// falls into the clouds and pops back on the main island. Nobody is ever hurt: a fall is an "Oof".

const A = '/games/sky-slap/';
const GRAV = 30;
const WALK = 7;
const OUT_Y = -28;

type Surf =
  | { kind: 'disc'; x: number; z: number; r: number; y: number; island: string }
  | { kind: 'rect'; x0: number; x1: number; z0: number; z1: number; y: number; island: string };
interface Obstacle { x: number; z: number; r: number; until?: number }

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
  // look
  group: THREE.Group; body: THREE.Mesh; head: THREE.Mesh; arm: THREE.Group; gloveMesh: THREE.Group; rock: THREE.Mesh; shadow: THREE.Mesh; ring?: THREE.Mesh; zz?: THREE.Sprite; mats: THREE.Material[];
  swing: number; island: string;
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
  | { type: 'roundEnd'; reason: 'time' | 'won' | 'out'; place?: number };

export interface Hud {
  time: number; bumps: number; slaps: number; falls: number; abilityFrac: number; abilityActive: boolean;
  out: boolean; left: number; marked: boolean;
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
  return new THREE.MeshStandardMaterial({ map: tex(g.texture), normalMap: tex(`${A}textures/normal.jpg`, false), color: new THREE.Color(g.tint ?? '#ffffff'), roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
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
export function gloveThumbs(): Promise<Record<string, string>> {
  thumbs ??= (async () => {
    const geo = await loadGloveGeo();
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(220, 220, false); r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#8899aa', 1.6));
    const d = new THREE.DirectionalLight('#ffffff', 1.6); d.position.set(2, 3, 4); scene.add(d);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 0, 3.2); cam.lookAt(0, 0, 0);
    const out: Record<string, string> = {};
    const urls = [...new Set(GLOVES.map((g) => g.texture)), `${A}textures/normal.jpg`];
    await Promise.all(urls.map((u) => { tex(u, !u.endsWith('normal.jpg')); return texReady[u]; }));
    for (const g of GLOVES) {
      const m = new THREE.Mesh(geo, gloveMaterial(g));
      m.position.y = -0.5; m.rotation.set(0.25, -0.6, -0.35);
      const holder = new THREE.Group(); holder.add(m); holder.rotation.z = -0.5;
      scene.add(holder);
      r.render(scene, cam);
      out[g.id] = r.domElement.toDataURL('image/png');
      scene.remove(holder); (m.material as THREE.Material).dispose();
    }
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

interface Fx { obj: THREE.Object3D; t: number; life: number; kind: 'star' | 'puff' | 'confetti' | 'ringwave'; vel?: THREE.Vector3 }
interface Shot { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; owner: Fighter; kind: 'frost' | 'pear' }
interface Drop { mesh: THREE.Mesh; vy: number; landed: boolean; until: number; x: number; z: number }

export interface GameOpts { arena: ArenaId; gloveId: string; botLevel: BotLevel; bots: number; roundSeconds: number; calm: boolean; on: (e: GameEvent) => void }

export class SkySlapGame {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private surfs: Surf[] = [];
  private obstacles: Obstacle[] = [];
  private fighters: Fighter[] = [];
  player!: Fighter;
  private fx: Fx[] = [];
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
  stats = { bumps: 0, slaps: 0, falls: 0, pears: 0, visited: new Set<string>(), bells: 0, rockBlocks: 0 };
  lastInput = performance.now();
  private o: GameOpts;
  private camPos = new THREE.Vector3();
  private ended = false;

  private canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement, opts: GameOpts) {
    this.canvas = canvas; this.o = opts;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    this.scene.background = new THREE.Color('#8fd3ff');
    this.scene.fog = new THREE.Fog('#bfe6ff', 70, 170);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#6b8fb0', 1.5));
    const sun = new THREE.DirectionalLight('#fff4d6', 1.7); sun.position.set(20, 40, 15); this.scene.add(sun);
    this.star = starTex(); this.zz = zzTex();
    this.markMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.12, 24), new THREE.MeshBasicMaterial({ color: '#c9a2ff', transparent: true, opacity: 0.7 }));
    this.markMesh.visible = false; this.scene.add(this.markMesh);
    this.time = opts.roundSeconds;
    this.buildWorld();
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  async start() {
    this.geo = await loadGloveGeo().catch(() => null);
    if (this.disposed) return;
    this.spawnAll();
    this.last = performance.now();
    const loop = (t: number) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
      if (!this.paused) this.tick(dt);
      this.animate(dt);
      this.r.render(this.scene, this.cam);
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
    this.scene.add(t); this.obstacles.push({ x, z, r: 0.55 * size });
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
    for (let i = 0; i < 22; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 4; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 3, 10, 8), cloudMat); b.position.set(j * 4 - 6, Math.random() * 1.5, Math.random() * 3); c.add(b); }
      const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 70;
      c.position.set(Math.cos(a) * d, -14 - Math.random() * 16, Math.sin(a) * d);
      this.scene.add(c); this.clouds.push(c);
    }
    const ar = this.o.arena;
    if (ar === 'sky') {
      this.island('main', 0, 0, 16, 0);
      this.island('bell', 0, -36, 9, 0, '#7fd07a');
      this.island('orchard', 36, 0, 10, 0, '#8bd36a');
      this.island('lighthouse', -35, 0, 9, 0, '#76c98a');
      this.island('bounce', 0, 34, 8, -3, '#a6dd6e');
      this.bridge(0, -15.5, 0, -27.5, 0);
      this.bridge(15.5, 0, 26.5, 0, 0);
      this.bridge(-15.5, 0, -26.5, 0, 0, true);
      this.tree(-8, -8, 0); this.tree(9, 7, 0, '#4caf50', 0.9); this.tree(-10, 9, 0, '#2f8f3a', 0.8);
      // orchard trees
      this.tree(33, -4, 0, '#7cc24a'); this.tree(39, 4, 0, '#7cc24a', 0.9); this.tree(40, -5, 0, '#7cc24a', 0.8);
      // bell frame
      const bg = new THREE.Group(); bg.position.set(0, 0, -38);
      const postM = new THREE.MeshStandardMaterial({ color: '#7a5233' });
      for (const s of [-1.8, 1.8]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), postM); p.position.set(s, 2.1, 0); bg.add(p); this.obstacles.push({ x: s, z: -38, r: 0.4 }); }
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
      this.scene.add(lh); this.obstacles.push({ x: -37, z: -2, r: 1.6 });
      // the hiding snail (behind the lighthouse, on the far side)
      const sn = new THREE.Group(); sn.position.set(-41.5, 0, 3.5);
      const shell = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.16, 8, 16), new THREE.MeshStandardMaterial({ color: '#c97b3a' })); shell.position.y = 0.4; sn.add(shell);
      const sb = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 4, 8), new THREE.MeshStandardMaterial({ color: '#d9e86a' })); sb.rotation.z = Math.PI / 2; sb.position.set(0.1, 0.14, 0); sn.add(sb);
      this.scene.add(sn); this.snail = { x: -41.5, z: 3.5, mesh: sn };
      // jump pads
      this.pad(0, 12.5, 0, 0, 16.5, 16);
      this.pad(0, 30, -3, 0, -20, 18);
    } else if (ar === 'classic') {
      this.island('main', 0, 0, 14, 0);
      this.tree(-6, -6, 0); this.tree(7, 5, 0, '#4caf50', 0.8);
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

  private surfaceAt(x: number, z: number, maxY: number): { y: number; island: string } | null {
    let best: { y: number; island: string } | null = null;
    for (const s of this.surfs) {
      const inside = s.kind === 'disc' ? (x - s.x) ** 2 + (z - s.z) ** 2 <= s.r * s.r : x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1;
      if (inside && s.y <= maxY + 0.6 && (!best || s.y > best.y)) best = { y: s.y, island: s.island };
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
    const gl = this.geo ? gloveObject(this.geo, g) : new THREE.Group();
    if (!this.geo) gl.add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ color: g.tint ?? '#ffffff' })));
    gl.position.set(0, 0, 0.15); arm.add(gl);
    if (g.ability === 'twin' && this.geo) { const g2 = gloveObject(this.geo, g); g2.position.set(-1.7, 0, 0.15); g2.scale.x = -1; arm.add(g2); }
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: '#9aa3b5', flatShading: true, roughness: 1 })); rock.position.y = 1; rock.visible = false; group.add(rock);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.25, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; this.scene.add(shadow);
    let ring: THREE.Mesh | undefined;
    if (isPlayer) {
      ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; this.scene.add(ring);
      const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: arrowTex(), depthTest: false })); arrow.scale.set(0.8, 0.8, 1); arrow.position.y = 3; group.add(arrow);
    }
    const zz = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.zz, transparent: true })); zz.scale.set(1.4, 1.4, 1); zz.position.set(0.5, 2.8, 0); zz.visible = false; group.add(zz);
    this.scene.add(group);
    return {
      id, name, isPlayer, glove: g, color, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, grounded: true, move: { x: 0, z: 0 },
      cool: 0, abilityCool: 0, ragdoll: 0, frozen: 0, slow: 0, grace: 2, out: false, respawnIn: 0, lastHitBy: null, lastHitAt: -99,
      boost: 0, fly: 0, stone: false, snooze: 0, tall: 0, fade: 0, float: 0, granite: 0, champ: 0, dash: 0, dashSpeed: 0, twirl: 0, mark: null, markAt: 0,
      target: null, think: 0, wander: null, react: 0,
      group, body, head, arm, gloveMesh: gl, rock, shadow, ring, zz, mats: [mat, skin], swing: 0, island: 'main',
    };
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
    return new THREE.Vector3(0, 0, 0);
  }
  private spawnAll() {
    for (const f of this.fighters) {
      this.scene.remove(f.group, f.shadow); if (f.ring) this.scene.remove(f.ring);
      for (const o of [f.group, f.shadow, ...(f.ring ? [f.ring] : [])]) o.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { if (m.geometry !== this.geo) m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    }
    this.fighters = [];
    const forced = this.o.arena !== 'sky';
    const pg = gloveById(forced ? 'classic' : this.o.gloveId);
    this.player = this.makeFighter(0, 'You', true, pg, '#3a4fb0');
    this.player.pos.set(0, 0, this.o.arena === 'ring' ? 0 : 4);
    this.fighters.push(this.player);
    const shop = GLOVES.filter((g) => !g.badge && g.id !== 'boulder');
    for (let i = 0; i < this.o.bots; i++) {
      const g = forced ? gloveById('classic') : shop[Math.floor(Math.random() * shop.length)];
      const f = this.makeFighter(i + 1, BOT_NAMES[i % BOT_NAMES.length], false, g, BOT_COLORS[i % BOT_COLORS.length]);
      if (this.o.arena === 'ring') { const a = (i / this.o.bots) * Math.PI * 2; f.pos.set(Math.cos(a) * 10, 0, Math.sin(a) * 10); }
      else f.pos.copy(this.spawnPoint(this.player.pos));
      f.yaw = Math.atan2(-f.pos.x, -f.pos.z);
      f.think = Math.random(); f.grace = 1.5;
      this.fighters.push(f);
    }
    this.snapCamera();
  }

  newRound() {
    this.time = this.o.roundSeconds; this.ended = false;
    this.stats = { bumps: 0, slaps: 0, falls: 0, pears: 0, visited: new Set(), bells: 0, rockBlocks: this.stats.rockBlocks };
    for (const s of this.shots) this.scene.remove(s.mesh); this.shots = [];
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
  }
  private placePears() {
    for (const p of this.pears) this.scene.remove(p); this.pears = [];
    if (this.o.arena !== 'sky') return;
    const spots: [number, number, number][] = [[36, 6, 0], [31, 3, 0], [-31, 5, 0], [5, -39, 0], [-3, 36, -3]];
    const m = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#b07a00', emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.4 });
    for (const [x, z, y] of spots) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 12), m); p.scale.y = 1.25; p.position.set(x, y + 0.8, z); this.scene.add(p); this.pears.push(p); }
  }

  // ---------- input ----------
  setMove(x: number, z: number) { this.player.move.x = x; this.player.move.z = z; if (x || z) this.lastInput = performance.now(); }
  jump() {
    this.lastInput = performance.now(); const p = this.player;
    if (this.paused || p.out || !p.grounded || p.ragdoll > 0 || p.frozen > 0 || p.stone || p.snooze > 0) return;
    p.vel.y = 11; p.grounded = false; sfx.jump();
  }
  slap() {
    this.lastInput = performance.now();
    if (this.paused) return;
    const p = this.player;
    if (p.out || p.cool > 0 || p.ragdoll > 0 || p.frozen > 0 || p.stone || p.snooze > 0) return;
    // auto-aim: turn toward the closest player in reach
    const reach = this.reachOf(p);
    let best: Fighter | null = null, bd = 1e9;
    for (const f of this.fighters) { if (f === p || f.out) continue; const d = this.flatDist(p, f); if (d < reach + 0.6 && d < bd) { bd = d; best = f; } }
    if (best) p.yaw = Math.atan2(best.pos.x - p.pos.x, best.pos.z - p.pos.z);
    this.doSlap(p);
    // the bell
    if (this.bell && Math.hypot(p.pos.x - this.bell.x, p.pos.z - this.bell.z) < reach + 1.6 && !best) {
      this.bell.swing = 1; sfx.bell(); this.stats.bells += 1; this.o.on({ type: 'bell', n: this.stats.bells });
      this.burst(new THREE.Vector3(this.bell.x, 3, this.bell.z), 1.2);
      if (this.stats.bells === 5) this.o.on({ type: 'badge', id: 'bell_ringer' });
    }
  }
  ability() {
    this.lastInput = performance.now();
    if (this.paused) return;
    const p = this.player; const g = p.glove;
    if (g.passive || p.out || p.ragdoll > 0 || p.frozen > 0) return;
    if (g.ability === 'stone') { p.stone = !p.stone; p.abilityCool = g.abilityCooldown; sfx.ability(); return; }
    if (g.ability === 'rewind') {
      if (p.mark && this.now - p.markAt < 12) { this.puff(p.pos); p.pos.copy(p.mark); p.vel.set(0, 0, 0); this.puff(p.pos); p.mark = null; this.markMesh.visible = false; p.abilityCool = g.abilityCooldown; sfx.ability(); }
      else if (p.abilityCool <= 0 && p.grounded) { p.mark = p.pos.clone(); p.markAt = this.now; this.markMesh.position.set(p.pos.x, p.pos.y + 0.07, p.pos.z); this.markMesh.visible = true; sfx.pop(); this.o.on({ type: 'toast', text: 'Marker dropped. Press again within 12 seconds to zip back.' }); }
      return;
    }
    if (p.abilityCool > 0 || p.stone || p.snooze > 0) return;
    if (this.useAbility(p)) { p.abilityCool = g.abilityCooldown; sfx.ability(); }
  }
  abilityLabel(): string {
    const p = this.player; const g = p.glove;
    if (g.passive) return 'Always on';
    if (g.ability === 'stone') return p.stone ? 'Unrock' : 'Rock';
    if (g.ability === 'rewind') return p.mark ? 'Zip back' : 'Mark';
    return ({ zoom: 'Zoom', snooze: 'Nap', block: 'Block', frost: 'Snowball', blink: 'Blink', tall: 'Grow', boing: 'Boing', twirl: 'Twirl', switch: 'Switch', drill: 'Drill', fade: 'Fade', freeze: 'Freeze', kaboom: 'Kaboom', gust: 'Gust', harvest: 'Pear', breeze: 'Float', granite: 'Granite', ding: 'Ding', champ: 'Power', crown: 'Dash' } as Record<string, string>)[g.ability] ?? 'Power';
  }

  private fwd(f: Fighter) { return new THREE.Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw)); }
  private flatDist(a: Fighter, b: Fighter) { return Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z); }
  private reachOf(f: Fighter) { return f.glove.reach * (f.tall > 0 ? 2 : 1); }
  private nearest(f: Fighter, max: number) { let best: Fighter | null = null, bd = max; for (const o of this.fighters) { if (o === f || o.out) continue; const d = this.flatDist(f, o); if (d < bd) { bd = d; best = o; } } return best; }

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
        this.shots.push({ mesh: m, vel: fw.clone().multiplyScalar(24), life: 1.3, owner: p, kind }); return true;
      }
      case 'block': {
        const x = p.pos.x + fw.x * 3.2, z = p.pos.z + fw.z * 3.2;
        const s = this.surfaceAt(x, z, p.pos.y + 1);
        const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), new THREE.MeshStandardMaterial({ color: '#c0533a', roughness: 0.9 }));
        m.position.set(x, (s?.y ?? p.pos.y) + 8, z); this.scene.add(m);
        this.drops.push({ mesh: m, vy: 0, landed: false, until: this.now + 9, x, z }); return true;
      }
      default: return false;
    }
  }

  private doSlap(a: Fighter) {
    a.cool = a.glove.cooldown; a.swing = 0.22;
    const reach = this.reachOf(a); const fw = this.fwd(a);
    const hits = this.fighters.filter((o) => o !== a && !o.out && this.flatDist(a, o) < reach + 0.6 && Math.abs(o.pos.y - a.pos.y) < 2.5 * (a.tall > 0 ? 2 : 1))
      .filter((o) => new THREE.Vector3(o.pos.x - a.pos.x, 0, o.pos.z - a.pos.z).normalize().dot(fw) > 0.2)
      .sort((x, y) => this.flatDist(a, x) - this.flatDist(a, y))
      .slice(0, a.glove.ability === 'twin' ? 2 : 1);
    for (const o of hits) this.hit(a, o, 1, false);
    if (!hits.length && a.isPlayer) tone(240, 0.08, 'triangle', 0.04, 160);
  }

  private hit(a: Fighter, o: Fighter, scale: number, quiet: boolean) {
    let power = a.glove.power * scale;
    if (!a.isPlayer) power *= BOT_LEVELS[this.o.botLevel].slapPower;
    if (a.glove.ability === 'lucky') power *= [0.4, 0.7, 1, 1.3, 2.2][Math.floor(Math.random() * 5)];
    if (a.champ > 0) power *= 2;
    if (o.isPlayer && o.grace > 0) { this.burst(o.pos, 0.6); return; }
    const dir = new THREE.Vector3(o.pos.x - a.pos.x, 0, o.pos.z - a.pos.z); if (dir.lengthSq() < 0.001) dir.copy(this.fwd(a)); dir.normalize();
    if (a.glove.ability === 'magnet') { dir.negate(); power *= 1.1; }
    const landed = this.knock(o, dir.x, dir.z, power, a);
    const at = o.pos.clone(); at.y += 1.3;
    if (!landed) { this.burst(at, 0.6); tone(150, 0.12, 'square', 0.05); if (o.isPlayer || o.stone) { if (o.isPlayer && o.stone) { this.stats.rockBlocks += 1; this.o.on({ type: 'blocked' }); if (this.stats.rockBlocks === 25) this.o.on({ type: 'badge', id: 'rock_steady' }); } } return; }
    const heavy = power >= 48;
    const twin = a.glove.ability === 'twin';
    if (!quiet || a.isPlayer) playCue(heavy ? 'slap_heavy' : twin ? 'slap_double' : 'slap', a.isPlayer || o.isPlayer ? 0.75 : 0.35);
    this.burst(at, heavy ? 1.6 : 1); if (twin) { const b = at.clone(); b.x += 0.5; this.burst(b, 0.9); }
    if ((heavy || o.isPlayer) && !this.o.calm) this.shake = Math.max(this.shake, heavy ? 0.35 : 0.15);
    if (a.isPlayer) { const n = CONFIG.slapsPerHit * (twin ? 2 : 1); this.stats.slaps += n; this.o.on({ type: 'slap', slaps: n }); }
  }

  private knock(o: Fighter, dx: number, dz: number, power: number, by: Fighter | null): boolean {
    if (o.stone || o.granite > 0) return false;
    let v = power * 0.45; if (o.snooze > 0) v *= 0.35;
    o.vel.x = dx * v; o.vel.z = dz * v; o.vel.y = 6 + power * 0.04; o.grounded = false; o.pos.y += 0.05;
    o.ragdoll = CONFIG.ragdollSeconds; o.dash = 0;
    if (by) { o.lastHitBy = by; o.lastHitAt = this.now; }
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
    for (const f of this.fighters) {
      if (f.out) {
        if (f.respawnIn > 0) { f.respawnIn -= dt; if (f.respawnIn <= 0) this.respawn(f); }
        continue;
      }
      for (const k of ['cool', 'abilityCool', 'fly', 'ragdoll', 'frozen', 'slow', 'grace', 'boost', 'tall', 'fade', 'float', 'granite', 'champ', 'twirl', 'swing'] as const) if (f[k] > 0) f[k] = Math.max(0, f[k] - dt);
      if (f.snooze > 0) { f.snooze -= dt; if (f.snooze <= 0) { f.snooze = 0; f.boost = 2; } }
      if (!f.isPlayer) this.brain(f, dt, lvl.speed, lvl.targetsStudent);
      // movement
      let mx = f.move.x, mz = f.move.z;
      const can = f.ragdoll <= 0 && f.frozen <= 0 && !f.stone && f.snooze <= 0;
      if (!can) { mx = 0; mz = 0; }
      let sp = WALK * f.glove.speed * (f.isPlayer ? 1 : lvl.speed);
      if (f.boost > 0) sp *= 1.7; if (f.slow > 0) sp *= 0.45; if (f.granite > 0) sp *= 0.5; if (f.tall > 0) sp *= 1.15;
      if (mx || mz) f.yaw = Math.atan2(mx, mz);
      if (f.dash > 0 && can) {
        f.dash -= dt; const fw = this.fwd(f); f.vel.x = fw.x * f.dashSpeed; f.vel.z = fw.z * f.dashSpeed; f.twirl = Math.max(f.twirl, 0.1);
        for (const o of this.fighters) if (o !== f && !o.out && o.ragdoll <= 0 && this.flatDist(f, o) < 1.6) this.hit(f, o, 1.1, true);
      } else if (f.grounded && can) {
        const k = Math.min(1, dt * 12); f.vel.x += (mx * sp - f.vel.x) * k; f.vel.z += (mz * sp - f.vel.z) * k;
      } else if (f.grounded) {
        const k = Math.exp(-dt * (f.ragdoll > 0 ? 3 : 10)); f.vel.x *= k; f.vel.z *= k;
      } else if (can && f.fly <= 0 && (mx || mz)) {
        // a little steering in the air, without ever stopping a jump short
        const k = Math.min(1, dt * 2.5); const nx = f.vel.x + (mx * sp - f.vel.x) * k, nz = f.vel.z + (mz * sp - f.vel.z) * k;
        const before = Math.hypot(f.vel.x, f.vel.z), after = Math.hypot(nx, nz);
        const keep = after < before && before > sp ? before / Math.max(after, 0.001) : 1;
        f.vel.x = nx * keep; f.vel.z = nz * keep;
      }
      if (f.stone) { f.vel.x = 0; f.vel.z = 0; }
      const prevY = f.pos.y;
      f.vel.y -= GRAV * (f.float > 0 ? 0.22 : 1) * dt;
      if (f.float > 0) f.vel.y = Math.max(f.vel.y, -2.5);
      f.pos.addScaledVector(f.vel, dt);
      // obstacles
      for (const ob of this.obstacles) { if (ob.until !== undefined && ob.until < this.now) continue; const dx = f.pos.x - ob.x, dz = f.pos.z - ob.z, d = Math.hypot(dx, dz), min = ob.r + 0.45; if (d < min && d > 0.0001 && f.pos.y < 4) { f.pos.x = ob.x + (dx / d) * min; f.pos.z = ob.z + (dz / d) * min; } }
      // ground
      const s = this.surfaceAt(f.pos.x, f.pos.z, prevY);
      if (s && f.pos.y <= s.y && prevY >= s.y - 0.5) {
        f.pos.y = s.y; f.vel.y = 0; f.grounded = true; f.island = s.island;
        if (f.isPlayer && this.o.arena === 'sky' && s.island !== 'bridge' && !this.stats.visited.has(s.island)) {
          this.stats.visited.add(s.island); this.o.on({ type: 'island', n: this.stats.visited.size });
          if (this.stats.visited.size === 5) this.o.on({ type: 'badge', id: 'cloud_hopper' });
        }
      } else f.grounded = false;
      // jump pads
      if (f.grounded) for (const pd of this.pads) if (Math.hypot(f.pos.x - pd.x, f.pos.z - pd.z) < pd.r && Math.abs(f.pos.y - pd.mesh.position.y) < 0.6) {
        f.vel.set(pd.vx, pd.vy, pd.vz); f.fly = 1.3; f.grounded = false; f.pos.y += 0.1; f.yaw = Math.atan2(pd.vx, pd.vz); f.ragdoll = 0; if (f.isPlayer) sfx.boing();
      }
      if (f.pos.y < OUT_Y) this.fall(f);
    }
    // people bump apart
    for (let i = 0; i < this.fighters.length; i++) for (let j = i + 1; j < this.fighters.length; j++) {
      const a = this.fighters[i], b = this.fighters[j]; if (a.out || b.out) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.95 && d > 0.0001 && Math.abs(a.pos.y - b.pos.y) < 1.5) { const push = (0.95 - d) / 2; const ax = a.stone ? 0 : 1, bx = b.stone ? 0 : 1; a.pos.x -= (dx / d) * push * ax; a.pos.z -= (dz / d) * push * ax; b.pos.x += (dx / d) * push * bx; b.pos.z += (dz / d) * push * bx; }
    }
    // snowballs and pears
    for (const sh of this.shots) {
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
    this.shots = this.shots.filter((sh) => { if (sh.life > 0) return true; this.scene.remove(sh.mesh); sh.mesh.geometry.dispose(); return false; });
    // falling blocks
    for (const d of this.drops) {
      if (!d.landed) {
        d.vy -= GRAV * dt; d.mesh.position.y += d.vy * dt;
        const s = this.surfaceAt(d.x, d.z, d.mesh.position.y);
        const floor = s ? s.y + 1.2 : -999;
        if (d.mesh.position.y <= floor) {
          d.mesh.position.y = floor; d.landed = true; this.obstacles.push({ x: d.x, z: d.z, r: 1.5, until: d.until });
          playCue('slap_heavy', 0.5); this.puff(d.mesh.position);
          for (const o of this.fighters) { if (o.out) continue; const dx = o.pos.x - d.x, dz = o.pos.z - d.z, dist = Math.hypot(dx, dz); if (dist < 3.4) this.knock(o, dx / (dist || 1), dz / (dist || 1), 40, this.player); }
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
      const botsLeft = this.fighters.filter((f) => !f.isPlayer && !f.out).length;
      if (p.out) { this.ended = true; this.o.on({ type: 'roundEnd', reason: 'out', place: botsLeft + 1 }); return; }
      if (botsLeft === 0) { this.ended = true; this.o.on({ type: 'roundEnd', reason: 'won', place: 1 }); this.o.on({ type: 'badge', id: 'last_standing' }); return; }
    }
    if (this.time <= 0) { this.time = 0; this.ended = true; this.o.on({ type: 'roundEnd', reason: 'time' }); }
  }

  private brain(f: Fighter, dt: number, speed: number, targetsStudent: number) {
    f.think -= dt; f.react -= dt;
    const alive = (o: Fighter | null) => !!o && !o.out && !(o.isPlayer && o.fade > 0);
    if (f.think <= 0 || !alive(f.target)) {
      f.think = 0.8 + Math.random() * 1.2;
      const others = this.fighters.filter((o) => o !== f && alive(o) && o.grounded);
      const p = this.player;
      if (alive(p) && p.grace <= 0 && Math.random() < targetsStudent && this.flatDist(f, p) < 22) f.target = p;
      else if (others.length && Math.random() < 0.75) {
        const near = others.filter((o) => !o.isPlayer).sort((a, b) => this.flatDist(f, a) - this.flatDist(f, b));
        f.target = near[0] ?? null;
      } else { f.target = null; const sp = this.spawnPoint(); f.wander = sp; }
    }
    let goal: THREE.Vector3 | null = null;
    if (alive(f.target)) goal = f.target!.pos; else if (f.wander) goal = f.wander;
    f.move.x = 0; f.move.z = 0;
    if (!goal) return;
    const dx = goal.x - f.pos.x, dz = goal.z - f.pos.z, d = Math.hypot(dx, dz);
    const reach = f.glove.reach;
    if (alive(f.target) && d < reach + 0.2) {
      f.yaw = Math.atan2(dx, dz);
      if (f.cool <= 0 && f.react <= 0 && f.ragdoll <= 0 && f.frozen <= 0) { this.doSlap(f); f.react = 0.25 + Math.random() * (1.1 - speed); }
      return;
    }
    if (d < 0.6) { f.wander = null; return; }
    // walk toward the goal, but never step off an edge on purpose
    const base = Math.atan2(dx, dz);
    for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const a = base + off, look = 1.6;
      const nx = f.pos.x + Math.sin(a) * look, nz = f.pos.z + Math.cos(a) * look;
      const s = this.surfaceAt(nx, nz, f.pos.y);
      if (s && Math.abs(s.y - f.pos.y) < 0.5) { f.move.x = Math.sin(a) * 0.9; f.move.z = Math.cos(a) * 0.9; return; }
    }
    f.wander = null; f.target = null; f.think = 0.3;
  }

  private fall(f: Fighter) {
    f.out = true; f.group.visible = false; f.shadow.visible = false; if (f.ring) f.ring.visible = false;
    f.stone = false; f.mark = null;
    playCue('oof', f.isPlayer ? 0.8 : 0.55);
    if (f.isPlayer) {
      this.stats.falls += 1; this.o.on({ type: 'fell' }); this.markMesh.visible = false;
      if (this.o.arena !== 'ring') f.respawnIn = 1.5;
    } else {
      const byPlayer = f.lastHitBy?.isPlayer && this.now - f.lastHitAt < 8;
      if (byPlayer) {
        this.stats.bumps += 1; this.stats.slaps += CONFIG.slapsPerBump;
        this.o.on({ type: 'bump', name: f.name, slaps: CONFIG.slapsPerBump });
        if (this.stats.bumps === 1) this.o.on({ type: 'badge', id: 'first_bump' });
        if (this.stats.bumps === 10) this.o.on({ type: 'badge', id: 'ten_in_a_round' });
      }
      if (this.o.arena !== 'ring') f.respawnIn = 2;
    }
  }
  private respawn(f: Fighter) {
    f.out = false; f.group.visible = true; f.shadow.visible = true; if (f.ring) f.ring.visible = true;
    f.pos.copy(f.isPlayer ? new THREE.Vector3(0, 0, this.o.arena === 'classic' ? 0 : 4) : this.spawnPoint(this.player.pos));
    if (f.isPlayer && this.fighters.some((o) => !o.isPlayer && !o.out && o.pos.distanceTo(f.pos) < 3)) f.pos.copy(this.spawnPoint());
    f.pos.y = 0; f.vel.set(0, 0, 0); f.ragdoll = 0; f.frozen = 0; f.slow = 0; f.grace = 2; f.lastHitBy = null; f.target = null;
    this.puff(f.pos);
    if (f.isPlayer) this.snapCamera();
  }

  pause(on: boolean) {
    this.paused = on;
    if (!on) { this.player.grace = Math.max(this.player.grace, CONFIG.resumeGraceSeconds); this.lastInput = performance.now(); this.last = performance.now(); }
  }

  hud(): Hud {
    const p = this.player;
    const g = p?.glove;
    return {
      time: this.time, bumps: this.stats.bumps, slaps: this.stats.slaps, falls: this.stats.falls,
      abilityFrac: !g || g.passive ? 1 : g.abilityCooldown ? 1 - Math.min(1, p.abilityCool / g.abilityCooldown) : 1,
      abilityActive: !!p && (p.stone || p.boost > 0 || p.tall > 0 || p.fade > 0 || p.float > 0 || p.granite > 0 || p.champ > 0 || p.snooze > 0 || !!p.mark),
      out: !!p?.out, left: this.fighters.filter((f) => !f.isPlayer && !f.out).length, marked: !!p?.mark,
    };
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
      const tall = f.tall > 0 ? 2 : 1;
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
      const see = f.fade > 0 ? 0.25 : f.grace > 0 && f.isPlayer && !this.paused ? (Math.floor(t * 8) % 2 ? 0.55 : 1) : 1;
      for (const m of f.mats) { const sm = m as THREE.MeshStandardMaterial; sm.transparent = see < 1; sm.opacity = see; sm.emissive?.set(f.frozen > 0 ? '#3d7bd9' : f.slow > 0 ? '#2b6cb0' : f.champ > 0 ? '#a14d00' : '#000000'); }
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
    // effects
    for (const e of this.fx) {
      e.t += dt; const k = e.t / e.life;
      if (e.kind === 'star') { const s = (0.4 + k * 1.6) * (e.vel?.x ?? 1); e.obj.scale.setScalar(s); ((e.obj as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 1 - k; }
      else if (e.kind === 'ringwave') { const s = (e.vel?.x ?? 3) * k; e.obj.scale.setScalar(Math.max(0.1, s)); ((e.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k); }
      else { e.vel!.y -= (e.kind === 'confetti' ? 12 : 2) * dt; e.obj.position.addScaledVector(e.vel!, dt); e.obj.rotation.x += dt * 6; ((e.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 1 - k; }
    }
    this.fx = this.fx.filter((e) => { if (e.t < e.life) return true; this.scene.remove(e.obj); const m = e.obj as THREE.Mesh; if (e.kind !== 'star') m.geometry.dispose(); (m.material as THREE.Material).dispose(); return false; });
    // camera follows from behind and above
    if (p) {
      const target = new THREE.Vector3(p.pos.x, Math.max(p.pos.y, -6) + 13, p.pos.z + 15);
      if (p.out) target.set(this.camPos.x, this.camPos.y, this.camPos.z);
      this.camPos.lerp(target, Math.min(1, dt * 4));
      this.cam.position.copy(this.camPos);
      if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); const a = this.shake * 0.6; this.cam.position.x += (Math.random() - 0.5) * a; this.cam.position.y += (Math.random() - 0.5) * a; }
      this.cam.lookAt(this.camPos.x, this.camPos.y - 12, this.camPos.z - 17);
    }
  }
}
