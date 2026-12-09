// E-Card Maker (Build Queue 900): the occasions, stickers and moving effects, and the one drawing function that paints a
// card at any moment of its animation. The screen shows it live; the photo is one frame; the video records 6 seconds.
// Her inspiration links (dohliam/ecards, ai-card-maker, effectcraft) were ideas only; nothing here is copied from them.

export const CARD = 1080; // the card is a 1080 by 1080 square (good for phones, messages and printing)
export const VIDEO_SECONDS = 6;

export type EffectId = 'snow' | 'sparkles' | 'hearts' | 'confetti' | 'balloons' | 'stars' | 'none';
export type IntroId = 'fade' | 'slide' | 'pop';

export interface Occasion {
  id: string; name: string; title: string; message: string;
  bg: [string, string]; ink: string; panel: string; accent: string; pattern?: string; effect: EffectId;
}
export const OCCASIONS: Occasion[] = [
  { id: 'christmas', name: 'Christmas', title: 'Merry Christmas!', message: 'Wishing you a cozy Christmas full of cocoa, cookies and fun.', bg: ['#1e6b3a', '#0e3b20'], ink: '#7a1c1c', panel: '#fff8ea', accent: '#c8102e', pattern: '/heist/tex/17_snowy_firs.png', effect: 'snow' },
  { id: 'winter', name: 'Winter', title: 'Happy Holidays!', message: 'Stay warm and have a wonderful winter break.', bg: ['#4a7fc1', '#1d3a6e'], ink: '#1d3a6e', panel: '#f4f8ff', accent: '#4a7fc1', pattern: '/heist/tex/16_frost_ferns.png', effect: 'snow' },
  { id: 'newyear', name: 'New Year', title: 'Happy New Year!', message: 'Here is to a bright and happy new year together.', bg: ['#2a2366', '#0b0a26'], ink: '#2a2366', panel: '#fffbea', accent: '#e8b04a', pattern: '/heist/tex/11_starry_night.png', effect: 'confetti' },
  { id: 'birthday', name: 'Birthday', title: 'Happy Birthday!', message: 'Have the best birthday ever. You deserve all the cake.', bg: ['#e86a9c', '#8a3fc1'], ink: '#6b1f6e', panel: '#fff4fa', accent: '#e86a9c', effect: 'balloons' },
  { id: 'thanks', name: 'Thank you', title: 'Thank You!', message: 'Thank you for being so kind to me.', bg: ['#f2a541', '#c8561e'], ink: '#7a3410', panel: '#fffaf0', accent: '#e07a1e', effect: 'sparkles' },
  { id: 'getwell', name: 'Get well', title: 'Feel Better Soon!', message: 'Sending you a big hug and lots of rest.', bg: ['#3fb5a3', '#1d6f7a'], ink: '#14535b', panel: '#f0fbf9', accent: '#3fb5a3', effect: 'hearts' },
  { id: 'hello', name: 'Just because', title: 'Thinking of You', message: 'I just wanted to say hi and that you are awesome.', bg: ['#f5d547', '#e89a1e'], ink: '#6b4a05', panel: '#fffdf2', accent: '#e8b04a', effect: 'stars' },
];
export const occasionOf = (id: string) => OCCASIONS.find((o) => o.id === id) ?? OCCASIONS[0];

export const EFFECTS: { id: EffectId; name: string }[] = [
  { id: 'snow', name: 'Snow' }, { id: 'sparkles', name: 'Sparkles' }, { id: 'hearts', name: 'Hearts' }, { id: 'confetti', name: 'Confetti' },
  { id: 'balloons', name: 'Balloons' }, { id: 'stars', name: 'Stars' }, { id: 'none', name: 'None' },
];
export const INTROS: { id: IntroId; name: string }[] = [{ id: 'fade', name: 'Fade in' }, { id: 'slide', name: 'Slide up' }, { id: 'pop', name: 'Pop' }];

const D = (n: string) => `/heist/deco/${n}.png`;
const C = (n: string) => `/heist/chars/${n}.png`;
const T = (n: string) => `/heist/toys/toy${n}.png`;
export const STICKERS: { group: string; items: { id: string; src: string; name: string }[] }[] = [
  { group: 'Winter', items: [
    ['decor_05_pine_tree', 'Pine tree'], ['decor_06_festive_tree', 'Christmas tree'], ['decor_01_wreath', 'Wreath'], ['decor_09_bell', 'Bell'], ['decor_11_star', 'Star'],
    ['decor_07_candle', 'Candle'], ['decor_12_mistletoe', 'Mistletoe'], ['trinket_01_red_bauble', 'Red ornament'], ['trinket_03_gold_bauble', 'Gold ornament'],
    ['trinket_05_candy_cane', 'Candy cane'], ['trinket_08_stocking', 'Stocking'], ['trinket_10_gift_red', 'Red present'], ['trinket_12_gift_blue', 'Blue present'],
    ['trinket_13_gingerbread', 'Gingerbread'], ['trinket_14_holly', 'Holly'], ['trinket_15_snowflake', 'Snowflake'], ['trinket_16_snow_globe', 'Snow globe'],
    ['trinket_17_snowman', 'Snowman'], ['trinket_18_star_cookie', 'Star cookie'], ['trinket_19_cocoa', 'Cocoa'],
  ].map(([id, name]) => ({ id, src: D(id), name })) },
  { group: 'Friends', items: [
    ['yoga', 'Yoga'], ['azalea', 'Azalea'], ['santa', 'Santa'], ['snowman', 'Snowman'], ['penguin', 'Penguin'], ['reindeer', 'Reindeer'], ['elf', 'Elf'],
    ['gingerbread', 'Gingerbread friend'], ['giraffe', 'Giraffe'], ['elephant', 'Elephant'], ['lion', 'Lion'], ['llama', 'Llama'], ['kangaroo', 'Kangaroo'],
    ['sheep', 'Sheep'], ['toucan', 'Toucan'], ['zebra', 'Zebra'],
  ].map(([id, name]) => ({ id, src: C(id), name })) },
  { group: 'Toys', items: ['5', '16', '20', '48', '58', '87', '110', '153', '226', '250', '283', '302', '383', '429', '504'].map((n) => ({ id: `toy${n}`, src: T(n), name: 'Toy' })) },
];
export const ALL_STICKERS = STICKERS.flatMap((g) => g.items);

export interface PlacedSticker { k: string; id: string; x: number; y: number; s: number } // s = width on the card
export interface CardDesign {
  occasion: string; title: string; to: string; message: string; from: string;
  effect: EffectId; intro: IntroId; stickers: PlacedSticker[];
}
export const newDesign = (occasion = 'christmas', from = ''): CardDesign => {
  const o = occasionOf(occasion);
  return {
    occasion, title: o.title, to: '', message: o.message, from, effect: o.effect, intro: 'slide',
    stickers: occasion === 'christmas' ? [{ k: 's1', id: 'decor_06_festive_tree', x: 170, y: 860, s: 200 }, { k: 's2', id: 'yoga', x: 910, y: 870, s: 190 }] : [],
  };
};

// ---------------------------------------------------------------- drawing
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
// A tiny seeded random, so a card's snow falls the same way in the preview, the photo and the video.
function seeded(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PARTS = (() => { const r = seeded(20261209); return Array.from({ length: 70 }, () => ({ x: r(), y: r(), z: r(), w: r(), c: Math.floor(r() * 5) })); })();
const CONFETTI = ['#c8102e', '#e8b04a', '#2e9e4f', '#4a7fc1', '#e86a9c'];

export function wrapLines(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > max && line) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3); ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3); ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); ctx.fill();
}
function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
}

function drawEffect(ctx: CanvasRenderingContext2D, e: EffectId, t: number, front: boolean) {
  const W = CARD;
  PARTS.forEach((p, i) => {
    if ((i % 2 === 0) !== front) return; // half behind the words, half in front
    const sz = 0.5 + p.z;
    ctx.save();
    if (e === 'snow') {
      const y = ((p.y + t * (0.06 + p.z * 0.08)) % 1.1) - 0.05, x = p.x + Math.sin(t * (0.6 + p.w) + i) * 0.02;
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x * W, y * W, 5 + sz * 7, 0, Math.PI * 2); ctx.fill();
    } else if (e === 'confetti') {
      const y = ((p.y + t * (0.1 + p.z * 0.1)) % 1.1) - 0.05, x = p.x + Math.sin(t * 2 + i) * 0.015;
      ctx.translate(x * W, y * W); ctx.rotate(t * (2 + p.w * 3) + i); ctx.fillStyle = CONFETTI[p.c]; ctx.fillRect(-8 * sz, -4 * sz, 16 * sz, 8 * sz);
    } else if (e === 'hearts') {
      if (i % 3) { ctx.restore(); return; }
      const y = 1.1 - ((p.y + t * (0.05 + p.z * 0.05)) % 1.2), x = p.x + Math.sin(t + i) * 0.03;
      ctx.globalAlpha = 0.8; ctx.fillStyle = p.c % 2 ? '#ff6b8a' : '#ffffff'; heart(ctx, x * W, y * W, 26 + sz * 22);
    } else if (e === 'balloons') {
      if (i % 4) { ctx.restore(); return; }
      const y = 1.15 - ((p.y + t * (0.05 + p.z * 0.04)) % 1.35), x = p.x + Math.sin(t * 0.8 + i) * 0.02;
      const r = 34 + sz * 22, bx = x * W, by = y * W;
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx, by + r * 1.2); ctx.quadraticCurveTo(bx + 10, by + r * 2, bx, by + r * 2.8); ctx.stroke();
      ctx.fillStyle = CONFETTI[p.c]; ctx.beginPath(); ctx.ellipse(bx, by, r * 0.85, r * 1.1, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(bx - r * 0.3, by - r * 0.4, r * 0.18, r * 0.3, -0.5, 0, Math.PI * 2); ctx.fill();
    } else if (e === 'sparkles' || e === 'stars') {
      const tw = 0.5 + 0.5 * Math.sin(t * (2 + p.w * 3) + i * 1.7);
      ctx.globalAlpha = 0.25 + tw * 0.75; ctx.fillStyle = e === 'stars' ? '#fff6c2' : '#ffffff';
      sparkle(ctx, p.x * W, p.y * W, (8 + sz * 14) * (0.6 + tw * 0.5));
    }
    ctx.restore();
  });
}

export type ImageGetter = (src: string) => HTMLImageElement | undefined;
// Paint the card as it looks `t` seconds into its animation. `selected` draws a dashed box (preview only).
export function drawCard(ctx: CanvasRenderingContext2D, d: CardDesign, t: number, img: ImageGetter, opts: { still?: boolean; selected?: string } = {}) {
  const W = CARD, o = occasionOf(d.occasion);
  const at = opts.still ? 99 : t;
  const intro = (start: number, len = 0.8) => ease((at - start) / len);
  ctx.save();
  ctx.clearRect(0, 0, W, W);
  const g = ctx.createLinearGradient(0, 0, 0, W); g.addColorStop(0, o.bg[0]); g.addColorStop(1, o.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
  const pat = o.pattern ? img(o.pattern) : undefined;
  if (pat) { ctx.save(); ctx.globalAlpha = 0.22; ctx.imageSmoothingEnabled = false; const s = 216; for (let y = 0; y < W; y += s) for (let x = 0; x < W; x += s) ctx.drawImage(pat, x, y, s, s); ctx.restore(); }
  if (d.effect !== 'none') drawEffect(ctx, d.effect, t, false);

  const show = (k: number, f: () => void) => {
    ctx.save();
    const v = intro(k);
    if (d.intro === 'fade') ctx.globalAlpha = v;
    else if (d.intro === 'slide') { ctx.globalAlpha = v; ctx.translate(0, (1 - v) * 80); }
    else { ctx.globalAlpha = Math.min(1, v * 2); const s = 0.6 + 0.4 * v + Math.sin(v * Math.PI) * 0.12; ctx.translate(W / 2, 0); ctx.scale(s, s); ctx.translate(-W / 2, 0); }
    f(); ctx.restore();
  };
  // title
  show(0.2, () => {
    ctx.font = `600 ${d.title.length > 18 ? 84 : 104}px Fredoka, 'Trebuchet MS', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = wrapLines(ctx, d.title || ' ', W - 120).slice(0, 2);
    lines.forEach((l, i) => {
      const y = 150 + i * 110 - (lines.length - 1) * 30;
      ctx.lineWidth = 18; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.strokeText(l, W / 2, y + 6);
      ctx.strokeStyle = o.ink; ctx.strokeText(l, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(l, W / 2, y);
    });
  });
  // the message panel
  show(0.8, () => {
    const x = 110, y = 330, w = W - 220, h = 430;
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; roundRect(ctx, x + 8, y + 12, w, h, 36); ctx.fill();
    ctx.fillStyle = o.panel; roundRect(ctx, x, y, w, h, 36); ctx.fill();
    ctx.strokeStyle = o.accent; ctx.lineWidth = 8; roundRect(ctx, x + 16, y + 16, w - 32, h - 32, 26); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = o.ink;
    let yy = y + 92;
    if (d.to.trim()) { ctx.font = "600 48px Fredoka, 'Trebuchet MS', sans-serif"; ctx.fillText(`Dear ${d.to.trim()},`, x + 56, yy); yy += 70; }
    ctx.font = "600 42px Fredoka, 'Trebuchet MS', sans-serif";
    const lines = wrapLines(ctx, d.message, w - 112).slice(0, d.to.trim() ? 4 : 5);
    for (const l of lines) { ctx.fillText(l, x + 56, yy); yy += 56; }
  });
  show(1.4, () => {
    if (!d.from.trim()) return;
    ctx.font = "600 46px Fredoka, 'Trebuchet MS', sans-serif"; ctx.textAlign = 'right'; ctx.fillStyle = o.ink;
    ctx.fillText(`Love, ${d.from.trim()}`, W - 166, 730);
  });
  // stickers pop in one after another
  d.stickers.forEach((s, i) => {
    const pic = img(ALL_STICKERS.find((x) => x.id === s.id)?.src ?? '');
    if (!pic || !pic.naturalWidth) return;
    const v = opts.still ? 1 : ease((at - 1.8 - i * 0.2) / 0.5);
    if (v <= 0) return;
    const w = s.s, h = (s.s * pic.naturalHeight) / pic.naturalWidth;
    const bob = opts.still ? 0 : Math.sin(t * 2 + i) * 4;
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(s.x, s.y + bob); ctx.scale(v, v);
    ctx.drawImage(pic, -w / 2, -h / 2, w, h);
    if (opts.selected === s.k) { ctx.setLineDash([14, 10]); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.strokeRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 20); }
    ctx.restore();
  });
  if (d.effect !== 'none') drawEffect(ctx, d.effect, t, true);
  ctx.restore();
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Where a tap lands: the topmost sticker under it, by its picture box.
export function stickerAt(d: CardDesign, x: number, y: number, img: ImageGetter): PlacedSticker | undefined {
  for (let i = d.stickers.length - 1; i >= 0; i--) {
    const s = d.stickers[i];
    const pic = img(ALL_STICKERS.find((a) => a.id === s.id)?.src ?? '');
    const h = pic?.naturalWidth ? (s.s * pic.naturalHeight) / pic.naturalWidth : s.s;
    if (Math.abs(x - s.x) <= s.s / 2 + 12 && Math.abs(y - s.y) <= h / 2 + 12) return s;
  }
  return undefined;
}

// The best video kind this browser can record: MP4 on iPad and new Chrome, WebM as a last resort.
export function videoType(): { mime: string; ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const mime of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) {
    try { if (MediaRecorder.isTypeSupported(mime)) return { mime, ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' }; } catch { /* try the next */ }
  }
  return null;
}
