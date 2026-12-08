import { makeArtist } from './art';
import { Rules, loop, pathAt, tone, type RunHandle, type RunHooks, type Ctx } from './runtime';
import { THING_SETTINGS, settingsOf, type GameProject, type PowerEffect, type PowerUp, type SceneThing, type Surface } from '../../lib/gameBuilder/model';

// ---------- Sandbox (Build Queue 842: a blank game, nothing from the example games) ----------
// Build Queue 867 (her words: "actually apply the logic of the settings ... they can be specific to just one or a few
// things ... students need to be able to set solid objects, set floor and platforms to walk on, set backgrounds, set
// things that are interactive (like coins), set lives, set rules"): every thing can have its own gravity, weight,
// bounce, slipperiness and jump (left out, the game's setting is used), be a surface (solid, floor, one way, moving,
// falling, bouncy, ice, ladder, breakable), and have a job (coin, hurt, heal, key, door, checkpoint, goal, power up,
// teleport, talk). The world can be several screens wide and the screen follows the player. Build Queue 868: power ups
// the student designs. Made for the dashboard in the style of Scratch; no Scratch code is used (its license, AGPL,
// would cover the whole dashboard).

// the bottom of the screen, when the game has no floor of its own
const BOTTOM = { surf: 'none' } as unknown as Body;
const BLOCKING: Surface[] = ['solid', 'floor', 'moving', 'falling', 'bouncy', 'ice', 'breakable', 'pushable'];

interface Body {
  t: SceneThing; x: number; y: number; hx: number; hy: number; vx: number; vy: number;
  r: number; br: number; w: number; h: number; surf: Surface;
  ground: Body | null; jumps: number; tcool: number; bcool: number; ph: number; gone?: boolean;
  hits: number; dropAt: number; fallV: number; backAt: number; hurtUntil: number; pw?: PowerUp; synthetic?: boolean;
  t0: SceneThing; // the thing as the student set it; t can change during play (the set block) and goes back on a restart
}

export function sandbox(cv: HTMLCanvasElement, p: GameProject, hooks: RunHooks): RunHandle {
  const g = cv.getContext('2d')!; const W = cv.width, H = cv.height; const A = makeArtist(p); const th = A.colors;
  const R = new Rules(p, hooks); const S0 = settingsOf(p);
  const WW = W * Math.max(1, Math.min(6, Math.round(S0.worldWidth || 1)));
  const powers = p.design.powers ?? [];
  const pwThing = (pw: PowerUp, x = pw.x ?? 0.5, y = pw.y ?? 0.5): SceneThing =>
    ({ id: pw.id, name: pw.name, emoji: pw.emoji, x, y, move: 'still', speed: 1, count: pw.count ?? 1, size: 2, scale: 80, job: 'power', jobArg: pw.id });
  const scene: SceneThing[] = [...(p.design.scene ?? []), ...powers.filter((w) => w.where === 'placed' && w.collect !== 'score').map((w) => pwThing(w))];
  const sizePx = (t: SceneThing, player = t.move === 'player') => (t.scale ? 52 * Math.max(25, Math.min(300, t.scale)) / 100 : [0, 34, 52, 78][Math.max(1, Math.min(3, t.size || 2))])
    * (0.5 + S0.thingSize * 0.1) * (player ? 0.5 + S0.heroSize * 0.1 : 1);
  const objs: Body[] = [];
  const add = (t: SceneThing, x: number, y: number, synthetic = false) => {
    const sp = 30 + Math.max(1, Math.min(10, t.speed || 4)) * 22;
    const a = Math.random() * Math.PI * 2;
    const surf: Surface = t.surface ?? 'none';
    const tile = sizePx(t);
    const isSurf = surf !== 'none';
    const w = surf === 'floor' ? WW : isSurf ? tile * Math.max(1, Math.min(20, t.blocks ?? (surf === 'solid' || surf === 'breakable' || surf === 'pushable' ? 1 : 3))) : tile * 0.8;
    const h = surf === 'floor' ? Math.max(tile, H - (y - tile / 2)) : isSurf && surf === 'ladder' ? tile * Math.max(1, Math.min(20, t.blocks ?? 3)) : isSurf ? tile : tile * 0.9;
    const cx = surf === 'floor' ? WW / 2 : x, cy = surf === 'floor' ? y - tile / 2 + h / 2 : surf === 'ladder' ? y : y;
    const b: Body = {
      t, t0: t, x: cx, y: cy, hx: cx, hy: cy, r: tile / 2, br: tile / 2, w: surf === 'ladder' ? tile : w, h, surf, ground: null, jumps: 0, tcool: 0, bcool: 0, ph: Math.random() * 6,
      hits: 0, dropAt: 0, fallV: 0, backAt: 0, hurtUntil: 0, synthetic,
      vx: surf === 'moving' ? sp * 0.6 : t.move === 'leftright' ? sp : t.move === 'wander' ? Math.cos(a) * sp : 0,
      vy: t.falls ? 0 : t.move === 'updown' ? sp : t.move === 'fall' ? sp : t.move === 'wander' ? Math.sin(a) * sp : 0,
    };
    if (t.job === 'power') b.pw = powers.find((w) => w.id === t.jobArg);
    objs.push(b); return b;
  };
  for (const t of scene) {
    const n = Math.max(1, Math.min(12, t.move === 'player' || t.surface === 'floor' ? 1 : t.count || 1));
    for (let i = 0; i < n; i++) {
      if (t.surface && t.surface !== 'none') {
        // copies of a platform go up like stairs
        const tile = sizePx(t), bw = tile * (t.blocks ?? 3);
        add(t, Math.min(WW - 20, t.x * W + i * (bw + tile)), Math.max(60, t.y * H - i * tile * 1.6));
        continue;
      }
      const ang = i * 2.4, d = i ? 60 + i * 18 : 0;
      add(t, Math.max(20, Math.min(WW - 20, t.x * W + Math.cos(ang) * d)), Math.max(50, Math.min(H - 20, t.y * H + Math.sin(ang) * d)));
    }
  }
  const hasFloor = objs.some((o) => o.surf === 'floor');
  const players = () => objs.filter((o) => o.t.move === 'player' && !o.gone);
  const keys: Record<string, boolean> = {};
  let target: [number, number] | null = null;
  let held = false, jumpTap = false;
  let cam = 0, editCam = Math.max(0, Math.min(WW - W, hooks.camStart ?? 0)), now0 = 0;
  let cp: [number, number] | null = null; // the last checkpoint
  const counts = () => { const c: Record<string, number> = {}; objs.forEach((o) => { if (!o.gone && o.t.move !== 'player') c[o.t.id] = (c[o.t.id] ?? 0) + 1; }); return c; };
  const had = new Set(Object.keys(counts())); const allFired = new Set<string>();
  R.showLives = p.rules.some((r) => r.actions.some((a) => a.do === 'loseLife')) || scene.some((t) => t.job === 'hurt' || t.job === 'heal') || hasFloor;

  // ---------- power ups (868) ----------
  const active = new Map<PowerEffect, { pw: PowerUp; until: number }>();
  const power = (e: PowerEffect) => { const a = active.get(e); return a && a.until > now0 ? Math.max(1, Math.min(10, a.pw.strength || 5)) : 0; };
  const givePower = (pw: PowerUp) => {
    if (hooks.sound) tone(pw.sound || 'zap');
    R.note(pw.message || `${pw.name}!`);
    if (pw.effect === 'life') { R.lives += 1; return; }
    const until = pw.secs > 0 ? now0 + pw.secs * 1000 : Infinity;
    active.set(pw.effect, { pw, until });
    if (pw.effect === 'shield' || pw.effect === 'double' || pw.effect === 'freeze') R.powers.set(pw.effect, until);
  };
  R.powerHook = (id) => { const pw = powers.find((w) => w.id === id); if (!pw) return false; givePower(pw); return true; };
  const scoreGiven = new Set<string>();
  const randomAt = new Map<string, number>();

  // ---------- moving the player around ----------
  const startOf = (b: Body) => [b.hx, b.hy] as [number, number];
  const moveTo = (b: Body, [x, y]: [number, number]) => { b.x = x; b.y = y; b.vx = 0; b.vy = 0; b.ground = null; };
  const restart = () => { for (const o of players()) moveTo(o, startOf(o)); };
  const toCheckpoint = () => { for (const o of players()) moveTo(o, cp ?? startOf(o)); };
  const resetLevel = () => {
    for (let i = objs.length - 1; i >= 0; i--) if (objs[i].synthetic) objs.splice(i, 1);
    for (const o of objs) { if (o.t !== o.t0) { o.t = o.t0; o.r = o.br = sizePx(o.t) / 2; } o.gone = false; o.x = o.hx; o.y = o.hy; o.hits = 0; o.dropAt = 0; o.fallV = 0; o.vy = o.t.falls ? 0 : o.vy; o.ground = null; }
    R.score = 0; R.keys = 0; cp = null; active.clear(); R.powers.clear();
  };
  R.lifeHook = (out) => {
    const S = R.settings;
    if (out) {
      if (S.outOfLives === 1) { resetLevel(); R.lives = p.settings.lives; R.note('Start over!'); return true; }
      if (S.outOfLives === 2) { R.lives = p.settings.lives; toCheckpoint(); R.note('Back to the checkpoint'); return true; }
      return false;
    }
    if (S.lifeLoss === 1) restart(); else if (S.lifeLoss === 2) toCheckpoint();
    return false;
  };
  const jumpUp = () => { for (const pl of players()) { pl.vy = -(260 + (pl.t.jumpHeight ?? R.settings.jumpHeight) * 45); pl.ground = null; } };
  const spawn = (id: string, n: number) => {
    const t = scene.find((x) => x.id === id); const pw = powers.find((w) => w.id === id);
    const tt = t ?? (pw ? pwThing(pw) : null); if (!tt) return;
    for (let i = 0; i < n; i++) add(tt, cam + 30 + Math.random() * (W - 60), tt.move === 'fall' ? -20 : 60 + Math.random() * (H - 100), true);
    had.add(id); allFired.delete(id);
  };
  // Build Queue 867: "set [thing]'s own [setting] to n" changes only that thing, only for this play
  const setThingSetting = (id: string, key: string, n: number) => {
    const spec = THING_SETTINGS.find(([k]) => k === key); if (!spec) return;
    const v = Math.max(spec[2], Math.min(spec[3], n));
    for (const o of objs) {
      if (o.t.id !== id) continue;
      const old = o.t.speed || 4;
      o.t = { ...o.t, [key]: v };
      if (key === 'scale' && o.surf === 'none') { o.br = sizePx(o.t) / 2; o.r = o.br; }
      if (key === 'speed') { const k = (30 + Math.max(1, Math.min(10, v)) * 22) / (30 + Math.max(1, Math.min(10, old)) * 22); o.vx *= k; o.vy *= k; }
    }
  };
  const ctxFor = (o?: Body): Ctx => ({ setThing: setThingSetting, remove: o ? () => { o.gone = true; } : undefined, spawn, restart, checkpoint: () => { const pl = players()[0]; if (pl) cp = [pl.x, pl.y]; }, toCheckpoint, jumpUp, bounce: jumpUp });

  // ---------- breaking (867: "walk into or jump on and it cracks and breaks") ----------
  const hit = (s: Body) => {
    if (s.surf !== 'breakable' || s.bcool > 0 || s.gone) return;
    s.hits += 1; s.bcool = 0.35;
    if (s.hits >= 2) {
      s.gone = true; if (hooks.sound) tone('pop');
      R.fire('break', s.t.id, ctxFor(s));
      for (const pw of powers) if (pw.where === 'block' && pw.blockId === s.t.id && pw.collect !== 'score') { const b = add(pwThing(pw), s.x, s.y - s.h, true); b.vy = -200; b.t = { ...b.t, falls: true }; }
    } else if (hooks.sound) tone('boing');
  };
  const overlap = (a: Body, hw: number, hh: number, s: Body, m = 0) => Math.abs(a.x - s.x) < hw + s.w / 2 + m && Math.abs(a.y - s.y) < hh + s.h / 2 + m;
  const doorShut = (s: Body) => s.t.job === 'door' && !s.gone;
  const blocks = (s: Body) => !s.gone && (BLOCKING.includes(s.surf) || doorShut(s));
  const surfaces = () => objs.filter((o) => !o.gone && (o.surf !== 'none' || o.t.job === 'door'));

  /** Move a body one step and stop it at walls, floors and platforms. Returns the surface it landed on. */
  // ---------- pushing (885): the player walks into a pushable block and it slides; heavy blocks slide slowly ----------
  const push = (s: Body, dx: number, dy: number, side: boolean) => {
    const k = Math.max(0.3, 1 - ((s.t.weight ?? 5) - 1) * 0.07);
    const x0 = s.x, y0 = s.y;
    moveBody(s, dx * k, side ? 0 : dy * k, side, false);
    if (side) s.x = Math.max(s.w / 2, Math.min(WW - s.w / 2, s.x));
    else { s.x = Math.max(s.w / 2, Math.min(WW - s.w / 2, s.x)); s.y = Math.max(40 + s.h / 2, Math.min(H - s.h / 2, s.y)); }
    if ((s.x !== x0 || s.y !== y0) && s.bcool <= 0) { s.bcool = 0.6; if (hooks.sound) tone('swish'); R.fire('push', s.t.id, ctxFor(s)); }
  };

  const moveBody = (b: Body, dx: number, dy: number, side: boolean, isPlayer: boolean): Body | null => {
    const hw = b.surf !== 'none' ? b.w / 2 - 0.5 : b.r * 0.75, hh = b.surf !== 'none' ? b.h / 2 - 0.5 : b.r * 0.9;
    const list = surfaces();
    b.x += dx;
    for (const s of list) {
      if (s === b || !blocks(s) || !overlap(b, hw, hh, s)) continue;
      if (side && b.y + hh <= s.y - s.h / 2 + 8) continue; // standing on its top edge
      if (isPlayer && s.surf === 'pushable' && dx) push(s, dx, 0, side);
      b.x = dx > 0 ? s.x - s.w / 2 - hw : dx < 0 ? s.x + s.w / 2 + hw : b.x;
      if (!isPlayer) b.vx = -b.vx;
      if (isPlayer) hit(s);
    }
    const bottom0 = b.y + hh, top0 = b.y - hh;
    b.y += dy;
    let landed: Body | null = null;
    for (const s of list) {
      if (s === b || s.surf === 'ladder' || !overlap(b, hw, hh, s)) continue;
      const top = s.y - s.h / 2, under = s.y + s.h / 2;
      if (dy >= 0 && bottom0 <= top + 8 && (blocks(s) || s.surf === 'oneway')) { b.y = top - hh; landed = s; }
      else if (s.surf !== 'oneway' && blocks(s)) {
        if (dy < 0 && top0 >= under - 8) { b.y = under + hh; b.vy = 0; if (isPlayer) hit(s); }
        else if (!side) { if (isPlayer && s.surf === 'pushable' && dy) { push(s, 0, dy, false); b.y = dy > 0 ? s.y - s.h / 2 - hh : s.y + s.h / 2 + hh; } else b.y = dy > 0 ? top - hh : under + hh; }
      }
    }
    return landed;
  };

  R.base = ctxFor();
  if (!hooks.edit) R.start();
  const stop = loop((now, dt) => {
    now0 = now;
    if (hooks.edit) { cam = editCam; draw(); return; }
    R.tick(now, dt); const s = R.settings;
    if (!R.over) {
      const slowK = power('slow') ? 1 - power('slow') * 0.07 : 1;
      const psp = (60 + s.heroSpeed * 30) * (R.has('speed') ? 1.6 : 1) * (1 + power('speed') * 0.1);
      const sizeK = power('giant') ? 1 + power('giant') * 0.08 : power('tiny') ? 1 - power('tiny') * 0.05 : 1;
      // surfaces that move (867): moving platforms carry the player, falling platforms drop after being stood on
      for (const o of objs) {
        if (o.gone && o.backAt && now > o.backAt) { o.gone = false; o.backAt = 0; o.x = o.hx; o.y = o.hy; o.fallV = 0; o.dropAt = 0; o.hits = 0; }
        if (o.gone) continue;
        o.tcool = Math.max(0, o.tcool - dt); o.bcool = Math.max(0, o.bcool - dt);
        if (o.surf === 'moving' && !R.has('freeze')) {
          const range = 90 + (o.t.speed || 4) * 14; const step = o.vx * dt * slowK; o.x += step;
          if (o.x > o.hx + range || o.x < o.hx - range) { o.vx = -o.vx; o.x = Math.max(o.hx - range, Math.min(o.hx + range, o.x)); }
          for (const b of objs) if (b.ground === o) b.x += step;
        }
        // a pushable block (885) falls in side view and lands on floors, platforms and other blocks
        if (o.surf === 'pushable' && s.sideView >= 1 && (o.t.gravity ?? s.gravity) > 0) {
          o.fallV = Math.min(900, o.fallV + (400 + (o.t.gravity ?? s.gravity) * 140) * dt);
          const land = moveBody(o, 0, o.fallV * dt, true, false);
          if (land) { o.fallV = 0; o.ground = land; }
          else { o.ground = null; if (!hasFloor && o.y > H - o.h / 2) { o.y = H - o.h / 2; o.fallV = 0; } }
          if (o.y > H + 300) { o.x = o.hx; o.y = o.hy; o.fallV = 0; }
        }
        if (o.surf === 'falling' && o.dropAt && now > o.dropAt) {
          o.fallV += 900 * dt; o.y += o.fallV * dt;
          for (const b of objs) if (b.ground === o) b.ground = null;
          if (o.y > H + 200) { o.gone = true; o.backAt = now + 4000; }
        }
      }
      for (const pl of players()) {
        pl.r = pl.br * sizeK;
        let dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        if (!dx && !dy && target) { const ex = target[0] - pl.x, ey = target[1] - pl.y, dd = Math.hypot(ex, ey); if (dd > 6) { dx = ex / dd; dy = s.sideView ? 0 : ey / dd; } else target = null; }
        const ladder = surfaces().some((o) => o.surf === 'ladder' && overlap(pl, pl.r * 0.5, pl.r * 0.9, o));
        if (s.sideView >= 1) {
          // Build Queue 862 and 867: side view. The player's own gravity, weight, bounce and jump win over the game's.
          const gv = pl.t.gravity ?? s.gravity, wt = pl.t.weight ?? s.weight;
          const slip = pl.ground?.surf === 'ice' ? 9 : pl.t.slippery ?? s.slippery;
          const want = Math.sign(dx) * psp;
          const grip = want ? 30 / Math.max(1, wt) * 6 : (pl.ground ? 40 * (1 - Math.min(10, slip) / 11) / Math.max(1, wt) * 5 : 4);
          pl.vx += (want - pl.vx) * Math.min(1, grip * dt);
          const flying = power('fly') > 0;
          if (ladder || flying) { pl.vy = ((keys.down ? 1 : 0) - (keys.up ? 1 : 0)) * psp * 0.8; pl.jumps = 0; }
          // her rule: gravity 0 floats up and away off the top of the screen
          else pl.vy += (gv <= 0 ? -320 : (400 + gv * 140) * (0.75 + wt * 0.05)) * dt;
          const jump = keys.up || keys.jump || jumpTap;
          const jh = (pl.t.jumpHeight ?? s.jumpHeight) * (1 + power('jump') * 0.07);
          if (!ladder && !flying && jump && !held && (pl.ground || (s.doubleJump >= 1 && pl.jumps < 2))) { pl.vy = -(260 + jh * 45); pl.jumps = pl.ground ? 1 : pl.jumps + 1; pl.ground = null; if (hooks.sound) tone('boing'); }
          const vy0 = pl.vy, was = pl.ground;
          const land = moveBody(pl, pl.vx * dt, pl.vy * dt, true, true);
          if (s.wrap >= 1) { if (pl.x < -pl.r) pl.x = WW + pl.r; if (pl.x > WW + pl.r) pl.x = -pl.r; } else pl.x = Math.max(pl.r, Math.min(WW - pl.r, pl.x));
          let floorHit = land;
          if (!land && !hasFloor && pl.y > H - pl.r) { pl.y = H - pl.r; floorHit = BOTTOM; }
          if (floorHit) {
            const bn = pl.t.bounce ?? s.bounce;
            if (floorHit.surf === 'bouncy') { pl.vy = -(380 + jh * 55); pl.ground = null; if (hooks.sound) tone('boing'); }
            else { const up = vy0 * Math.min(10, bn) / 12; if (up > 120) { pl.vy = -up; pl.ground = null; } else { pl.vy = 0; pl.ground = land; pl.jumps = 0; } }
            if (land && land !== was) {
              R.fire('land', land.t.id, ctxFor(land));
              if (land.surf === 'breakable') hit(land);
              if (land.surf === 'falling' && !land.dropAt) land.dropAt = now + 500;
            }
            if (!land) pl.ground = pl.vy === 0 ? BOTTOM : null;
          } else pl.ground = null;
          if (gv > 0 && !ladder && !flying && pl.y < 40 + pl.r && !hasFloor) { pl.y = 40 + pl.r; pl.vy = Math.max(0, pl.vy); }
          // falling off the world (only when the game has a floor with gaps) costs a life
          if (hasFloor && pl.y > H + pl.r * 2) { R.loseLife(); if (!R.over) moveTo(pl, cp ?? startOf(pl)); }
        } else {
          const m = Math.hypot(dx, dy) || 1;
          moveBody(pl, (dx / m) * psp * dt, (dy / m) * psp * dt, false, true);
          if (s.wrap >= 1) { if (pl.x < -pl.r) pl.x = WW + pl.r; if (pl.x > WW + pl.r) pl.x = -pl.r; if (pl.y < 40 - pl.r) pl.y = H + pl.r; if (pl.y > H + pl.r) pl.y = 40 - pl.r; }
          else { pl.x = Math.max(pl.r, Math.min(WW - pl.r, pl.x)); pl.y = Math.max(40 + pl.r, Math.min(H - pl.r, pl.y)); }
        }
      }
      held = !!(keys.up || keys.jump || jumpTap); jumpTap = false;
      const pl0 = players()[0];
      for (const o of objs) {
        if (o.gone || o.t.move === 'player' || o.surf !== 'none') continue;
        if (R.has('freeze')) continue;
        const sp = (30 + Math.max(1, Math.min(10, o.t.speed || 4)) * 22) * slowK;
        // a thing set to fall with gravity (867) uses its own gravity and weight, or the game's
        if (o.t.falls) {
          const gv = o.t.gravity ?? s.gravity, wt = o.t.weight ?? 5;
          if (o.t.move === 'leftright' && !o.vx) o.vx = sp;
          o.vy += (gv <= 0 ? -320 : (400 + gv * 140) * (0.75 + wt * 0.05)) * dt;
          const land = moveBody(o, (o.t.move === 'leftright' || o.t.move === 'wander' ? o.vx : o.t.move === 'chase' && pl0 ? Math.sign(pl0.x - o.x) * sp * 0.7 : 0) * dt, o.vy * dt, true, false);
          if (land) { const bn = o.t.bounce ?? 0; o.vy = land.surf === 'bouncy' ? -600 : bn > 0 ? -Math.abs(o.vy) * bn / 12 : 0; o.ground = land; }
          else if (!hasFloor && o.y > H - o.r) { o.y = H - o.r; o.vy = (o.t.bounce ?? 0) > 0 ? -Math.abs(o.vy) * (o.t.bounce ?? 0) / 12 : 0; }
          if (o.x < o.r || o.x > WW - o.r) { o.vx = -o.vx; o.x = Math.max(o.r, Math.min(WW - o.r, o.x)); }
          if (o.y > H + 300 || o.y < -400) { o.x = o.hx; o.y = o.hy; o.vy = 0; }
          continue;
        }
        if (o.t.move === 'chase' && pl0) { const ex = pl0.x - o.x, ey = pl0.y - o.y, d = Math.hypot(ex, ey) || 1; o.x += (ex / d) * sp * 0.7 * dt; o.y += (ey / d) * sp * 0.7 * dt; }
        if (o.t.move === 'leftright' || o.t.move === 'updown' || o.t.move === 'wander') {
          moveBody(o, o.vx * dt * slowK, o.vy * dt * slowK, false, false);
          if (s.wrap >= 1) {
            if (o.x < -o.r) o.x = WW + o.r; if (o.x > WW + o.r) o.x = -o.r; if (o.y < 40 - o.r) o.y = H + o.r; if (o.y > H + o.r) o.y = 40 - o.r;
          } else {
            if (o.x < o.r || o.x > WW - o.r) { o.vx = -o.vx; o.x = Math.max(o.r, Math.min(WW - o.r, o.x)); }
            if (o.y < 40 + o.r || o.y > H - o.r) { o.vy = -o.vy; o.y = Math.max(40 + o.r, Math.min(H - o.r, o.y)); }
          }
          if (o.t.move === 'wander' && Math.random() < dt * 0.5) { const a = Math.random() * Math.PI * 2; o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp; }
        }
        if (o.t.move === 'fall') { o.vy = Math.min(sp * 3, o.vy + (s.gravity * 12 + (o.t.weight ?? 5) * 10) * dt); o.y += o.vy * dt; if (o.y > H + o.r) { o.y = -o.r; o.vy = sp; o.x = cam + 30 + Math.random() * (W - 60); } }
        // the magnet power up pulls coins in
        if (power('magnet') && o.t.job === 'collect' && pl0) { const ex = pl0.x - o.x, ey = pl0.y - o.y, d = Math.hypot(ex, ey) || 1; if (d < 80 + power('magnet') * 25) { o.x += (ex / d) * 260 * dt; o.y += (ey / d) * 260 * dt; } }
      }
      const pths = p.design.paths ?? {};
      for (const o of objs) { const pa = pths[o.t.id]; if (!pa || o.gone || o.t.move !== 'still' || o.surf !== 'none') continue; const [dx, dy] = pathAt(pa, now / 1000 + o.ph); o.x = o.hx + dx; o.y = o.hy + dy; }
      // power ups that pop up in random places, or come with points (868)
      for (const pw of powers) {
        if (pw.collect === 'score') { if (pw.scoreAt && R.score >= pw.scoreAt && !scoreGiven.has(pw.id)) { scoreGiven.add(pw.id); givePower(pw); } continue; }
        if (pw.where !== 'random') continue;
        const due = randomAt.get(pw.id) ?? now + (pw.every || 10) * 1000;
        if (!randomAt.has(pw.id)) randomAt.set(pw.id, due);
        if (now >= due && !objs.some((o) => o.pw === pw && !o.gone)) { add(pwThing(pw), cam + 60 + Math.random() * (W - 120), 80 + Math.random() * (H - 160), true); randomAt.set(pw.id, now + (pw.every || 10) * 1000); }
      }
      // touching things: the thing's job (867), then the student's rules
      for (const pl of players()) for (const o of objs) {
        if (o.gone || o === pl || o.t.move === 'player' || o.tcool > 0) continue;
        const touching = o.surf !== 'none' || o.t.job === 'door' ? overlap(pl, pl.r * 0.75, pl.r * 0.9, o, 4) : Math.hypot(o.x - pl.x, o.y - pl.y) < (o.r + pl.r) * 0.8;
        if (!touching) continue;
        if (o.surf !== 'none' && !o.t.job && !p.rules.some((r) => r.when === 'touch' && r.whenArg === o.t.id)) continue;
        o.tcool = 0.8;
        doJob(pl, o);
        if (!o.pw || o.pw.collect !== 'tap') R.fire('touch', o.t.id, ctxFor(o));
      }
      const c = counts();
      for (const id of had) if (!c[id] && !allFired.has(id)) { allFired.add(id); R.fire('allgone', id, ctxFor()); }
      for (const pl of players()) { if (pl.x - cam > W * 0.6) cam = pl.x - W * 0.6; if (pl.x - cam < W * 0.4) cam = pl.x - W * 0.4; }
      cam = Math.max(0, Math.min(WW - W, cam));
    }
    draw();
  });

  function doJob(pl: Body, o: Body) {
    const n = o.t.jobNum || 1;
    switch (o.t.job) {
      case 'collect': R.addScore(n * (R.has('double') ? 2 : 1)); o.gone = true; if (hooks.sound) tone('coin'); break;
      case 'hurt': if (pl.hurtUntil < now0 && !R.has('shield')) { pl.hurtUntil = now0 + 1200; if (hooks.sound) tone('oops'); R.loseLife(); } break;
      case 'heal': R.lives += n; o.gone = true; if (hooks.sound) tone('chime'); break;
      case 'key': R.keys += 1; o.gone = true; if (hooks.sound) tone('chime'); R.note('You got a key!'); break;
      case 'door': if (R.keys > 0) { R.keys -= 1; o.gone = true; if (hooks.sound) tone('zap'); R.note('The door opened!'); } else { R.note('This door needs a key.'); o.tcool = 2; } break;
      case 'checkpoint': if (!cp || cp[0] !== o.x) { cp = [o.x, o.y - o.r - pl.r]; R.note('Checkpoint!'); if (hooks.sound) tone('chime'); } break;
      case 'goal': R.end('win'); break;
      case 'power': if (o.pw && o.pw.collect !== 'tap') { givePower(o.pw); o.gone = true; if (o.pw.respawn) o.backAt = now0 + 8000; } break;
      case 'teleport': { const to = objs.find((b) => b !== o && b.t.id === o.t.jobArg && !b.gone); if (to) { moveTo(pl, [to.x, to.y - to.h / 2 - pl.r - 4]); to.tcool = 1.5; o.tcool = 1.5; if (hooks.sound) tone('zap'); } break; }
      case 'talk': R.note(o.t.jobArg || `Hi, I am ${o.t.name}!`); o.tcool = 3; break;
    }
  }

  function draw() {
    A.sky(g, W, H, S0.bgScroll ? cam : 0);
    g.save(); g.translate(-Math.round(cam), 0);
    for (const o of objs) {
      if (o.gone) continue;
      const pl = o.t.move === 'player';
      if (pl && o.hurtUntil > now0 && Math.floor(now0 / 120) % 2) continue;
      if (o.surf !== 'none') drawSurface(o);
      else A.thing(g, o.t.id, o.t.emoji || '⭐', o.x, o.y, o.r * 2, !hooks.edit && o.t.move !== 'still');
      if (pl && R.has('shield')) { g.strokeStyle = 'rgba(80,180,255,0.8)'; g.lineWidth = 4; g.beginPath(); g.arc(o.x, o.y, o.r + 8, 0, 7); g.stroke(); }
      if (hooks.edit) {
        const sel = hooks.selected === o.t.id;
        g.save(); g.setLineDash(sel ? [] : [6, 5]); g.lineWidth = sel ? 4 : 2; g.strokeStyle = sel ? '#f59e0b' : 'rgba(124,58,237,0.7)';
        const bw = o.surf !== 'none' ? o.w : o.r * 2, bh = o.surf !== 'none' ? Math.min(o.h, o.surf === 'floor' ? 60 : o.h) : o.r * 2;
        const by = o.surf === 'floor' ? o.y - o.h / 2 : o.y - bh / 2;
        g.strokeRect(o.x - bw / 2 - 3, by - 3, bw + 6, bh + 6); g.restore();
      }
    }
    g.restore();
    if (!scene.length && !powers.length) { g.fillStyle = th.ink; g.font = 'bold 22px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('Your game is empty. Add things in the Scene tab, or tell Azalea.', W / 2, H / 2); }
    if (WW > W) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(W * 0.3, H - 10, W * 0.4, 5); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(W * 0.3 + (cam / WW) * W * 0.4, H - 10, (W / WW) * W * 0.4, 5); }
    if (!hooks.edit) R.hud(g, W, th.ink);
  }
  function drawSurface(o: Body) {
    const x = o.x - o.w / 2, y = o.y - o.h / 2;
    const emoji = o.t.emoji;
    if (o.surf === 'ladder') {
      g.strokeStyle = '#8b5a2b'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + 6, y + o.h); g.moveTo(x + o.w - 6, y); g.lineTo(x + o.w - 6, y + o.h);
      for (let yy = y + 10; yy < y + o.h; yy += 22) { g.moveTo(x + 6, yy); g.lineTo(x + o.w - 6, yy); }
      g.stroke(); return;
    }
    if (!emoji || emoji === '🧱' || o.surf === 'floor') {
      A.block(g, x, y, o.w, o.h);
      if (o.surf === 'ice') { g.fillStyle = 'rgba(190,235,255,0.75)'; g.fillRect(x, y, o.w, Math.min(o.h, 14)); }
      if (o.surf === 'bouncy') { g.fillStyle = '#ff5ab4'; g.fillRect(x, y, o.w, 8); }
      if (o.surf === 'oneway') { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y + o.h * 0.5, o.w, o.h * 0.5); }
    } else {
      const tile = o.h; for (let xx = 0; xx < o.w - 1; xx += tile) A.thing(g, o.t.id, emoji, x + xx + tile / 2, y + tile / 2, tile, false);
    }
    if (o.surf === 'breakable' && o.hits > 0) { g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + o.w * 0.3, y); g.lineTo(x + o.w * 0.5, y + o.h * 0.5); g.lineTo(x + o.w * 0.4, y + o.h); g.moveTo(x + o.w * 0.5, y + o.h * 0.5); g.lineTo(x + o.w * 0.8, y + o.h * 0.6); g.stroke(); }
    if (o.surf === 'pushable' && (!emoji || emoji === '🧱')) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.strokeRect(x + 3, y + 3, o.w - 6, o.h - 6); g.beginPath(); g.moveTo(x + 3, y + 3); g.lineTo(x + o.w - 3, y + o.h - 3); g.moveTo(x + o.w - 3, y + 3); g.lineTo(x + 3, y + o.h - 3); g.stroke(); }
    if (o.t.job === 'door') { g.fillStyle = '#ffcc33'; g.beginPath(); g.arc(x + o.w * 0.75, y + o.h * 0.55, 5, 0, 7); g.fill(); }
  }

  const findAt = (x: number, y: number) => {
    const wx = x + cam;
    return [...objs].reverse().find((o) => !o.gone && (o.surf !== 'none'
      ? Math.abs(wx - o.x) < o.w / 2 + 6 && (o.surf === 'floor' ? y > o.y - o.h / 2 - 6 : Math.abs(y - o.y) < o.h / 2 + 6)
      : Math.hypot(o.x - wx, o.y - y) < Math.max(28, o.r)));
  };
  return {
    stop: () => { stop(); window.clearTimeout(R.endTimer); },
    press: (k, d) => { keys[k] = d; if (d) { target = null; R.fire('key', k, ctxFor()); } },
    tap: (x, y) => {
      const hitO = findAt(x, y);
      if (hitO?.pw && hitO.pw.collect === 'tap') { givePower(hitO.pw); hitO.gone = true; if (hitO.pw.respawn) hitO.backAt = now0 + 8000; return; }
      if (hitO && hitO.t.move !== 'player' && R.fire('tap', hitO.t.id, ctxFor(hitO))) return;
      if (players().length) { target = [x + cam, y]; if (S0.sideView >= 1 && players().some((pl) => y < pl.y - pl.r)) jumpTap = true; }
    },
    pick: (x, y) => findAt(x, y)?.t.id ?? null,
    drag: (id, x, y) => {
      const first = objs.find((o) => o.t.id === id); if (!first) return;
      const dx = x + cam - first.hx, dy = first.surf === 'floor' ? 0 : y - first.hy;
      for (const o of objs) if (o.t.id === id) { o.hx += dx; o.hy += dy; o.x = o.hx; o.y = o.hy; }
    },
    pan: (dx) => { editCam = Math.max(0, Math.min(WW - W, editCam + dx)); },
    cam: () => cam,
  };
}
