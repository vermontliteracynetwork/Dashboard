import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBack } from '../../lib/navTrail';
import LeaveButton from '../../components/LeaveButton';
import { useAsk } from '../../games/mini/useAsk';
import { speak } from '../../components/ReadAloud';
import { SfxToggle } from '../../lib/miniSfx';
import { recordBestGame } from '../../lib/personalBoard';
import { MenuItems } from '../../lib/mainMenu';
import { ARENAS, BADGES, BOT_LEVELS, CONFIG, CREDITS, GLOVES, glove as gloveById, type ArenaId, type BotLevel, type Glove } from '../../games/skySlap/data';
import { SkySlapGame, gloveThumbs, type GameEvent, type Hud } from '../../games/skySlap/engine';
import './SkySlap.css';

// Sky Slap (Build Queue 920, 2026-12-15): our own slap game made from her Slap Battle build kit. Her glove model,
// color textures, slap and oof sounds and config numbers are used as she made them; the gloves, badges, islands
// and names are original. Slap bots off floating sky islands, earn slaps, buy gloves, and answer questions between
// rounds. iPad landscape first: joystick bottom left, big action buttons bottom right (clear of the main menu).

type Save = { slaps: number; owned: string[]; equipped: string; badges: string[]; botLevel: BotLevel; roundSeconds: number; arena: ArenaId; best: number };
const FRESH: Save = { slaps: 0, owned: ['classic'], equipped: 'classic', badges: [], botLevel: 'normal', roundSeconds: CONFIG.defaultRound, arena: 'sky', best: 0 };
type Tab = 'play' | 'gloves' | 'badges' | 'credits';
type Phase = 'lobby' | 'play' | 'paused' | 'roundEnd';

// 921 (her words: "instead of words on the buttons. do icons so they dont highlight on touch screen and make the game not
// work"): the game buttons show drawn icons, not words, so a long press never selects text and breaks a slap.
const I = (d: React.ReactNode, vb = '0 0 48 48') => <svg className="ss-ico" viewBox={vb} aria-hidden focusable="false">{d}</svg>;
const ICONS = {
  slap: I(<><path d="M14 30V14a3 3 0 0 1 6 0v10V10a3 3 0 0 1 6 0v14V12a3 3 0 0 1 6 0v14-8a3 3 0 0 1 6 0v14c0 8-6 13-13 13h-2c-5 0-8-3-10-6l-6-9a3 3 0 0 1 5-3z" fill="#fff" stroke="#7a1d22" strokeWidth="2.5" strokeLinejoin="round" /><path d="M4 12l5 3M3 22h6M6 32l5-2" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></>),
  jump: I(<><path d="M24 6L10 22h9v12h10V22h9z" fill="#fff" /><rect x="10" y="38" width="28" height="5" rx="2.5" fill="#fff" opacity="0.8" /></>),
  pause: I(<><rect x="12" y="10" width="8" height="28" rx="3" fill="currentColor" /><rect x="28" y="10" width="8" height="28" rx="3" fill="currentColor" /></>),
  bolt: I(<path d="M27 4L10 27h11l-3 17 19-25H26z" fill="#fff" stroke="#3b2a7a" strokeWidth="2" strokeLinejoin="round" />),
  stone: I(<path d="M10 30l6-14 12-5 11 8 2 13-10 8H17z" fill="#fff" stroke="#3b2a7a" strokeWidth="2" strokeLinejoin="round" />),
  mark: I(<><path d="M24 44s-12-13-12-22a12 12 0 0 1 24 0c0 9-12 22-12 22z" fill="#fff" /><circle cx="24" cy="22" r="5" fill="#8b5cf6" /></>),
  back: I(<path d="M20 10L6 24l14 14v-9c10 0 17 3 22 11-1-12-8-21-22-22z" fill="#fff" />),
  play: I(<path d="M15 9l25 15-25 15z" fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />),
  home: I(<path d="M6 24L24 8l18 16h-6v16H28V30h-8v10h-8V24z" fill="currentColor" />),
  help: I(<><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="4" /><path d="M18 19a6 6 0 1 1 9 5c-2 1-3 2-3 5" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" /><circle cx="24" cy="36" r="3" fill="currentColor" /></>),
  check: I(<path d="M9 25l10 10 20-22" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />),
  listen: I(<><path d="M6 18v12h8l10 8V10l-10 8z" fill="currentColor" /><path d="M31 17a9 9 0 0 1 0 14M36 12a16 16 0 0 1 0 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></>),
  readOn: I(<><path d="M8 10h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-10 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill="currentColor" /><path d="M14 20h20M14 26h12" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></>),
  readOff: I(<><path d="M8 10h32a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22l-10 8v-8H8a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" fill="currentColor" opacity="0.45" /><path d="M8 6l34 36" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" /></>),
  swap: I(<><path d="M10 17h24l-6-6M38 31H14l6 6" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></>),
  glove: I(<path d="M14 30V16a3 3 0 0 1 6 0v8V12a3 3 0 0 1 6 0v12V14a3 3 0 0 1 6 0v12-6a3 3 0 0 1 6 0v12c0 8-6 13-13 13h-2c-5 0-8-3-10-6l-5-8a3 3 0 0 1 5-3z" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" />),
  medal: I(<><path d="M16 4h6l4 12h-6zM32 4h-6l-4 12h6z" fill="currentColor" opacity="0.6" /><circle cx="24" cy="30" r="13" fill="currentColor" /><path d="M24 22l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8z" fill="#fff" /></>),
  info: I(<><circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="4" /><circle cx="24" cy="15" r="3" fill="currentColor" /><path d="M24 22v13" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /></>),
  cart: I(<><path d="M4 8h7l5 22h22l4-15H13" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /><circle cx="19" cy="38" r="3.5" fill="currentColor" /><circle cx="35" cy="38" r="3.5" fill="currentColor" /></>),
  padlock: I(<><rect x="10" y="21" width="28" height="22" rx="4" fill="currentColor" /><path d="M16 21v-6a8 8 0 0 1 16 0v6" fill="none" stroke="currentColor" strokeWidth="4.5" /></>),
  leave: I(<><path d="M20 8H10v32h10" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round" /><path d="M22 24h20M34 16l8 8-8 8" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></>),
  clock: I(<><circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" strokeWidth="4" /><path d="M24 13v11l8 5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></>),
  coin: I(<><circle cx="24" cy="24" r="17" fill="#ffd23f" stroke="#b07a00" strokeWidth="3" /><path d="M20 17c6-3 10 1 7 5-2 2-6 2-6 6 0 3 4 4 7 2" fill="none" stroke="#b07a00" strokeWidth="3" strokeLinecap="round" /></>),
  lock: I(<><circle cx="24" cy="24" r="16" fill="none" stroke="#fff" strokeWidth="4" /><path d="M16 24h16" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></>),
};

// Words and numbers that must stay (glove names, prices) are drawn as pictures too, so nothing can be selected.
const Txt = ({ t, cls = '' }: { t: string | number; cls?: string }) => { const str = String(t); const w = Math.max(20, str.length * 11 + 8); return <svg className={`ss-txt ${cls}`} viewBox={`0 0 ${w} 26`} style={{ width: `${w / 26}em` }} aria-hidden focusable="false"><text x={w / 2} y="19" textAnchor="middle">{str}</text></svg>; };
const bars = (n: number) => I(<>{[0, 1, 2].map((i) => <rect key={i} x={8 + i * 12} y={34 - i * 10} width="8" height={8 + i * 10} rx="2" fill="currentColor" opacity={i < n ? 1 : 0.25} />)}</>);

const fmt = (s: number) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export default function SkySlap() {
  const back = useBack();
  const { ask, element, pay, student, asking, settingsPanel, learn } = useAsk('Sky Slap', '', 'skySlap', { startCard: false, perLabel: 'Questions between rounds' });
  const studentId = student?.id ?? '';
  const tts = student?.ttsSettings;
  const calm = !!student?.worldReduceMotion;
  const key = `skyslap:${studentId}`;
  const [save, setSave] = useState<Save>(() => { try { return { ...FRESH, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return FRESH; } });
  const saveRef = useRef(save); saveRef.current = save;
  const persist = useCallback((fn: (s: Save) => Save) => {
    setSave((s) => { const n = fn(s); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* fine */ } return n; });
  }, [key]);

  const [tab, setTab] = useState<Tab>('play');
  const [phase, setPhase] = useState<Phase>('lobby');
  const [pick, setPick] = useState<string>(save.equipped);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [hud, setHud] = useState<Hud | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: 'info' | 'oof' | 'fell' | 'badge' }[]>([]);
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<{ reason: 'time' | 'won' | 'out'; place?: number; bumps: number; slaps: number; falls: number } | null>(null);
  const [pauseWhy, setPauseWhy] = useState('');
  const [help, setHelp] = useState(false);
  const [readOn, setReadOn] = useState(true);
  const readRef = useRef(readOn); readRef.current = readOn;
  const say = useCallback((t: string) => { if (readRef.current) speak(t, tts); }, [tts]);

  const cv = useRef<HTMLCanvasElement>(null);
  const game = useRef<SkySlapGame | null>(null);
  const arena = ARENAS.find((a) => a.id === save.arena) ?? ARENAS[0];

  useEffect(() => { void gloveThumbs().then(setThumbs).catch(() => {}); }, []);
  // Welcome badge on the first visit.
  useEffect(() => { if (studentId && !saveRef.current.badges.includes('welcome')) persist((s) => ({ ...s, badges: [...s.badges, 'welcome'] })); }, [studentId, persist]);

  const toastId = useRef(0);
  const toast = useCallback((text: string, kind: 'info' | 'oof' | 'fell' | 'badge' = 'info') => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'badge' ? 4200 : 2200);
  }, []);

  const earnBadge = useCallback((id: string) => {
    const s = saveRef.current; if (s.badges.includes(id)) return;
    const b = BADGES.find((x) => x.id === id); if (!b) return;
    const reward = b.reward ? gloveById(b.reward) : null;
    persist((x) => {
      const owned = reward && !x.owned.includes(reward.id) ? [...x.owned, reward.id] : x.owned;
      const badges = [...x.badges, id];
      if (owned.length >= 10 && !badges.includes('collector')) badges.push('collector');
      return { ...x, owned, badges };
    });
    const text = `Badge earned: ${b.name}!${reward ? ` You unlocked the ${reward.name} glove.` : ''}`;
    toast(text, 'badge'); say(text);
  }, [persist, toast, say]);

  const onEvent = useCallback((e: GameEvent) => {
    switch (e.type) {
      case 'slap': persist((s) => ({ ...s, slaps: s.slaps + e.slaps })); setTick((t) => t + 1); break;
      case 'bump': persist((s) => ({ ...s, slaps: s.slaps + e.slaps })); toast(`+1 Oof! ${e.name} fell into the clouds. +${e.slaps} slaps`, 'oof'); setTick((t) => t + 1); break;
      case 'fell': toast('You fell! Back to the main island.', 'fell'); break;
      case 'blocked': toast('Blocked! Rocks cannot be pushed.'); break;
      case 'badge': earnBadge(e.id); break;
      case 'pear': if (e.n < 5) toast(`Golden pear ${e.n} of 5`); break;
      case 'bell': if (e.n < 5) toast(`Bell rings: ${e.n} of 5`); break;
      case 'island': if (e.n > 1 && e.n < 5) toast(`Islands visited: ${e.n} of 5`); break;
      case 'toast': toast(e.text); break;
      case 'ringDrop': toast(e.left > 1 ? `A ring dropped! ${e.left} rings left.` : 'Only the middle is left!'); break;
      case 'roundEnd': {
        const g = game.current; if (!g) return;
        g.pause(true);
        const st = g.stats;
        setResult({ reason: e.reason, place: e.place, bumps: st.bumps, slaps: st.slaps, falls: st.falls });
        if (st.bumps > saveRef.current.best) { persist((s) => ({ ...s, best: st.bumps })); if (studentId) recordBestGame(studentId, 'skySlap', st.bumps, `${st.slaps} slaps`); }
        setPhase('roundEnd');
        const line = e.reason === 'won' ? 'You are the last one standing! You win the Shrinking Ring!' : e.reason === 'out' ? `You fell off the ring. You came in place ${e.place}.` : `Time is up! You bumped ${st.bumps} ${st.bumps === 1 ? 'bot' : 'bots'} off and earned ${st.slaps} slaps.`;
        say(line);
        break;
      }
    }
  }, [persist, toast, earnBadge, say, studentId]);
  const onEventRef = useRef(onEvent); onEventRef.current = onEvent;

  // Start the 3D game when we go to play; tear it down when we leave the arena.
  const [runId, setRunId] = useState(0);
  useEffect(() => {
    if (runId === 0 || !cv.current) return;
    const s = saveRef.current;
    const ar = ARENAS.find((a) => a.id === s.arena) ?? ARENAS[0];
    const g = new SkySlapGame(cv.current, { arena: ar.id, gloveId: s.equipped, botLevel: s.botLevel, bots: ar.bots, roundSeconds: s.roundSeconds, calm, on: (e) => onEventRef.current(e) });
    game.current = g;
    void g.start().then(() => { g.newRound(); g.pause(false); });
    const iv = window.setInterval(() => {
      setHud(g.hud());
      if (!g.paused && performance.now() - g.lastInput > CONFIG.idlePauseSeconds * 1000) { g.pause(true); setPauseWhy('The game paused because nobody touched it for 30 seconds.'); setPhase('paused'); }
    }, 150);
    return () => { window.clearInterval(iv); g.dispose(); game.current = null; };
  }, [runId, calm]);

  const play = () => {
    setResult(null); setPauseWhy(''); setPhase('play'); setRunId((r) => r + 1);
    const ar = arena;
    say(`${ar.name}. Slap the bots off the island! The round is ${save.roundSeconds} seconds.`);
  };
  const toLobby = () => { setPhase('lobby'); setRunId(0); setHud(null); setResult(null); };
  const pause = () => { const g = game.current; if (!g || phase !== 'play') return; g.pause(true); setPauseWhy(''); setPhase('paused'); };
  const resume = () => { game.current?.pause(false); setPhase('play'); };
  const keepPlaying = () => {
    ask(`Sky Slap: answer to start the next round`, () => { game.current?.newRound(); game.current?.pause(false); setResult(null); setPhase('play'); }, () => {});
  };

  // Keyboard: arrows or W A S D move, Space jumps, J or F slaps, K or E uses the glove, P or Escape pauses.
  useEffect(() => {
    if (phase !== 'play' && phase !== 'paused') return;
    const held = new Set<string>();
    const apply = () => {
      const g = game.current; if (!g) return;
      const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), z = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      const l = Math.hypot(x, z) || 1; g.setMove(x / l, z / l);
    };
    const dir = (k: string) => ({ ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' } as Record<string, string>)[k];
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (asking) return;
      const g = game.current; if (!g) return;
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { e.preventDefault(); if (phase === 'play') pause(); else resume(); return; }
      if (phase !== 'play') return;
      const d = dir(e.key); if (d) { e.preventDefault(); held.add(d); apply(); return; }
      if (e.repeat) return;
      if (e.key === ' ') { e.preventDefault(); g.jump(); }
      else if (/^[jJfF]$/.test(e.key)) g.slap();
      else if (/^[kKeE]$/.test(e.key)) g.ability();
    };
    const up = (e: KeyboardEvent) => { const d = dir(e.key); if (d) { held.delete(d); apply(); } };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, asking]);

  // Joystick
  const stick = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const stickId = useRef<number | null>(null);
  const moveStick = (e: React.PointerEvent) => {
    const el = stick.current; if (!el) return;
    const r = el.getBoundingClientRect(), R = r.width / 2;
    let x = e.clientX - (r.left + R), y = e.clientY - (r.top + R);
    const d = Math.hypot(x, y), max = R * 0.55; if (d > max) { x = (x / d) * max; y = (y / d) * max; }
    setKnob({ x, y });
    const m = Math.min(1, d / max); const l = Math.hypot(x, y) || 1;
    game.current?.setMove(m < 0.15 ? 0 : (x / l) * m, m < 0.15 ? 0 : (y / l) * m);
  };
  const endStick = () => { stickId.current = null; setKnob({ x: 0, y: 0 }); game.current?.setMove(0, 0); };

  const buy = (g: Glove) => {
    if (save.owned.includes(g.id) || g.badge || save.slaps < g.price) return;
    persist((s) => {
      const owned = [...s.owned, g.id]; const badges = [...s.badges];
      if (owned.length >= 10 && !badges.includes('collector')) badges.push('collector');
      return { ...s, slaps: s.slaps - g.price, owned, equipped: g.id, badges };
    });
    say(`You bought ${g.name}. It is on your hand now.`);
  };
  const equip = (g: Glove) => { if (save.owned.includes(g.id)) persist((s) => ({ ...s, equipped: g.id })); };

  const howTo = 'Slap the bots off the floating islands! Move with the joystick, or with the arrow keys or W A S D. Press Slap to slap the closest bot. Each glove has its own power: press the glove button to use it. When a bot falls into the clouds because of your slap, you get an Oof and 5 slaps. Every slap that lands is worth 1 slap. Spend slaps on new gloves in the lobby. If you fall, you pop back on the main island. When the timer ends, answer questions to keep playing.';
  const shortHow = 'Slap bots off the islands. A bot that falls into the clouds after your slap is an Oof and 5 slaps. Spend slaps on new gloves.';
  const menu = useMemo(() => [
    { id: 'ss-help', icon: '?', label: 'How to play', bg: '#3a4fb0', order: 5, onSelect: () => setHelp(true) },
  ], []);
  const leave = () => { pay(); back.go(); };
  const sel = gloveById(pick);
  const eq = gloveById(save.equipped);
  const thumb = (g: Glove, cls = '') => thumbs[g.id] ? <img className={`ss-thumb ${cls}`} src={thumbs[g.id]} alt="" draggable={false} /> : <span className={`ss-thumb ss-thumb-wait ${cls}`} style={{ background: g.tint ?? '#e6ebf5' }} />;
  const playing = phase !== 'lobby';
  const abilityName = game.current && hud ? game.current.abilityLabel() : '';
  const usedGlove = arena.forced ? gloveById(arena.forced) : eq;

  return (
    <div className="ss" onContextMenu={(e) => e.preventDefault()}>
      <MenuItems items={menu} />
      {!playing && (
        <div className="ss-lobby">
          <header className="ss-top">
            <LeaveButton plain icon={ICONS.leave} onLeave={leave} note="Your slaps, gloves and badges are saved on this iPad, and your right answers are paid." />
            <h1 className="ss-title">Sky Slap</h1>
            <span className="ss-pill ss-slaps">{save.slaps.toLocaleString()} slaps</span>
            <span className={`ss-pill${learn ? ' ss-learn' : ''}`}>{learn ? 'Learn mode' : 'Play mode'}</span>
            <SfxToggle plain />
            <button type="button" className="btn ss-btn ss-icon-btn" aria-pressed={readOn} aria-label={readOn ? 'Read aloud is on. Tap to turn it off.' : 'Read aloud is off. Tap to turn it on.'} onClick={() => setReadOn((r) => !r)}>{readOn ? ICONS.readOn : ICONS.readOff}</button>
          </header>
          <nav className="ss-tabs" role="tablist">
            {(['play', 'gloves', 'badges', 'credits'] as Tab[]).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} aria-label={t === 'play' ? 'Play' : t === 'gloves' ? 'Gloves' : t === 'badges' ? `Badges, ${save.badges.length} of ${BADGES.length}` : 'Credits'} className={`ss-tab${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
                {t === 'play' ? ICONS.play : t === 'gloves' ? ICONS.glove : t === 'badges' ? <>{ICONS.medal}<Txt t={`${save.badges.length}/${BADGES.length}`} /></> : ICONS.info}
              </button>
            ))}
          </nav>

          {tab === 'play' && (
            <div className="ss-play">
              <section className="ss-col">
                <h2>Pick an arena</h2>
                <div className="ss-arenas">
                  {ARENAS.map((a) => (
                    <button key={a.id} type="button" aria-label={`${a.name}. ${a.about}`} className={`ss-arena ss-arena-${a.id}${save.arena === a.id ? ' on' : ''}`} onClick={() => { persist((s) => ({ ...s, arena: a.id })); say(`${a.name}. ${a.about}`); }} aria-pressed={save.arena === a.id}>
                      <span className="ss-arena-art" aria-hidden><i /><i /><i /></span>
                      <Txt t={a.name} cls="ss-arena-name" />
                    </button>
                  ))}
                </div>
                <div className="ss-row">
                  <div className="ss-field">
                    <span className="ss-label">Bots</span>
                    <div className="ss-seg">
                      {(Object.keys(BOT_LEVELS) as BotLevel[]).map((l) => <button key={l} type="button" className={save.botLevel === l ? 'on' : ''} aria-pressed={save.botLevel === l} aria-label={`${BOT_LEVELS[l].label} bots`} onClick={() => persist((s) => ({ ...s, botLevel: l }))}>{bars(l === 'gentle' ? 1 : l === 'normal' ? 2 : 3)}</button>)}
                    </div>
                  </div>
                  <div className="ss-field">
                    <span className="ss-label">Round length</span>
                    <div className="ss-seg">
                      {CONFIG.roundSeconds.map((n) => <button key={n} type="button" className={save.roundSeconds === n ? 'on' : ''} aria-pressed={save.roundSeconds === n} aria-label={`${n} second rounds`} onClick={() => persist((s) => ({ ...s, roundSeconds: n }))}>{ICONS.clock}<Txt t={n} /></button>)}
                    </div>
                  </div>
                </div>
                <div className="ss-settings">{settingsPanel}</div>
              </section>
              <aside className="ss-side">
                <div className="ss-hand">
                  {thumb(usedGlove, 'big')}
                  <div>
                    <span className="ss-label">Your glove</span>
                    <strong className="ss-hand-name">{usedGlove.name}</strong>
                    <p>{arena.forced ? `${arena.name} uses the Classic glove for everyone.` : usedGlove.about}</p>
                    {!arena.forced && <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Change glove" onClick={() => { setPick(save.equipped); setTab('gloves'); }}>{ICONS.swap}</button>}
                  </div>
                </div>
                <button type="button" className="btn btn-primary ss-go" aria-label={`Play ${arena.name}`} onClick={play}>{ICONS.play}</button>
                <div className="ss-intro">
                  <p>{shortHow}</p>
                  <div className="ss-intro-actions">
                    <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Listen" onClick={() => speak(howTo, tts)}>{ICONS.listen}</button>
                    <button type="button" className="btn ss-btn ss-icon-btn" aria-label="How to play" onClick={() => setHelp(true)}>{ICONS.help}</button>
                  </div>
                </div>
              </aside>
            </div>
          )}

          {tab === 'gloves' && (
            <div className="ss-shop">
              <div className="ss-grid">
                {GLOVES.map((g) => {
                  const own = save.owned.includes(g.id);
                  return (
                    <button key={g.id} type="button" aria-label={`${g.name}. ${save.equipped === g.id ? 'On your hand' : own ? 'Owned' : g.badge ? 'Badge glove' : `${g.price} slaps`}`} className={`ss-card${pick === g.id ? ' on' : ''}${own ? '' : ' locked'}`} onClick={() => setPick(g.id)} aria-pressed={pick === g.id}>
                      {thumb(g)}
                      <Txt t={g.name} cls="ss-card-name" />
                      <span className="ss-price">{save.equipped === g.id ? ICONS.check : own ? ICONS.glove : g.badge ? <>{ICONS.medal}</> : <>{ICONS.coin}<Txt t={g.price} /></>}</span>
                    </button>
                  );
                })}
              </div>
              <aside className="ss-detail">
                {thumb(sel, 'huge')}
                <h2>{sel.name}</h2>
                <p className="ss-about">{sel.about}</p>
                <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Listen" onClick={() => speak(`${sel.name}. ${sel.about}`, tts)}>{ICONS.listen}</button>
                <dl className="ss-stats">
                  <dt>Power</dt><dd><i style={{ width: `${Math.min(100, (sel.power / 52) * 100)}%` }} /></dd>
                  <dt>Speed</dt><dd><i style={{ width: `${Math.min(100, (0.7 / sel.cooldown) * 100)}%` }} /></dd>
                  <dt>Reach</dt><dd><i style={{ width: `${Math.min(100, (sel.reach / 4.2) * 100)}%` }} /></dd>
                </dl>
                {save.equipped === sel.id ? <button type="button" className="btn ss-wide" aria-label="On your hand" disabled>{ICONS.check}</button>
                  : save.owned.includes(sel.id) ? <button type="button" className="btn btn-primary ss-wide" aria-label="Put it on" onClick={() => equip(sel)}>{ICONS.glove}</button>
                  : sel.badge ? <p className="ss-need">Earn the {BADGES.find((b) => b.id === sel.badge)?.name} badge to unlock it: {BADGES.find((b) => b.id === sel.badge)?.rule}</p>
                  : <button type="button" className="btn btn-primary ss-wide" aria-label={save.slaps < sel.price ? `Need ${sel.price - save.slaps} more slaps` : `Buy for ${sel.price} slaps`} disabled={save.slaps < sel.price} onClick={() => buy(sel)}>{save.slaps < sel.price ? ICONS.padlock : ICONS.cart}{ICONS.coin}<Txt t={sel.price} /></button>}
              </aside>
            </div>
          )}

          {tab === 'badges' && (
            <div className="ss-badges">
              {BADGES.map((b) => {
                const got = save.badges.includes(b.id); const r = b.reward ? gloveById(b.reward) : null;
                return (
                  <div key={b.id} className={`ss-badge${got ? ' got' : ''}`}>
                    <span className="ss-medal" aria-hidden />
                    <div>
                      <strong>{b.name}</strong>
                      <p>{b.rule}</p>
                      {r && <p className="ss-reward">Unlocks the {r.name} glove</p>}
                    </div>
                    <span className="ss-got">{got ? 'Earned' : 'Not yet'}</span>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'credits' && (
            <div className="ss-credits">
              <h2>Credits</h2>
              <p>Sky Slap is a Homeplot game. The gloves, islands and badges are our own.</p>
              <ul>{CREDITS.map((c) => <li key={c}>{c}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {playing && (
        <div className="ss-arena-view">
          <canvas ref={cv} className="ss-canvas" aria-label={`${arena.name}, 3D game`} />
          <header className="ss-hud">
            <LeaveButton plain icon={ICONS.leave} onLeave={leave} note="Your slaps, gloves and badges are saved, and your right answers are paid." />
            <span className="ss-pill ss-time">{fmt(hud?.time ?? save.roundSeconds)}</span>
            <span className="ss-pill">Oofs {hud?.bumps ?? 0}</span>
            <span key={tick} className="ss-pill ss-slaps ss-tickpop">{save.slaps.toLocaleString()} slaps</span>
            {save.arena === 'ring' && <span className="ss-pill">Bots left {hud?.left ?? arena.bots}</span>}
            <span className="ss-spacer" />
            <button type="button" className="btn ss-btn ss-pause" aria-label="Pause" onPointerDown={(e) => { e.preventDefault(); pause(); }} disabled={phase !== 'play'}>{ICONS.pause}</button>
          </header>
          <div className="ss-toasts" aria-live="polite">
            {toasts.map((t) => <div key={t.id} className={`ss-toast ss-toast-${t.kind}`}>{t.text}</div>)}
          </div>

          {phase === 'play' && (
            <>
              <div ref={stick} className="ss-stick" aria-label="Joystick: drag to move"
                onPointerDown={(e) => { stickId.current = e.pointerId; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); moveStick(e); }}
                onPointerMove={(e) => { if (stickId.current === e.pointerId) moveStick(e); }}
                onPointerUp={endStick} onPointerCancel={endStick} onLostPointerCapture={endStick}>
                <span className="ss-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
              </div>
              <div className="ss-actions">
                <button type="button" className={`ss-act ss-ability${hud?.abilityActive ? ' active' : ''}`} aria-label={usedGlove.passive ? `${usedGlove.name} glove power is always on` : `Use the ${usedGlove.name} glove power: ${abilityName}`} disabled={usedGlove.passive}
                  style={{ ['--fill' as string]: `${Math.round((hud?.abilityFrac ?? 1) * 100)}%` }}
                  onPointerDown={(e) => { e.preventDefault(); game.current?.ability(); }}>
                  {usedGlove.passive ? ICONS.lock : usedGlove.ability === 'stone' ? ICONS.stone : usedGlove.ability === 'rewind' ? (hud?.marked ? ICONS.back : ICONS.mark) : ICONS.bolt}
                </button>
                <button type="button" className="ss-act ss-jump" aria-label="Jump" onPointerDown={(e) => { e.preventDefault(); game.current?.jump(); }}>{ICONS.jump}</button>
                <button type="button" className="ss-act ss-slap" aria-label="Slap" onPointerDown={(e) => { e.preventDefault(); game.current?.slap(); }}>{ICONS.slap}</button>
              </div>
            </>
          )}

          {phase === 'paused' && (
            <div className="ss-over">
              <div className="ss-panel" role="dialog" aria-label="Paused">
                <h2>Paused</h2>
                {pauseWhy && <p>{pauseWhy}</p>}
                <p className="ss-keys">Keys: arrows or W A S D move, Space jumps, J slaps, K uses your glove, P pauses.</p>
                <div className="ss-panel-actions">
                  <button type="button" className="btn btn-primary btn-lg ss-icon-btn" aria-label="Keep playing" onClick={resume}>{ICONS.play}</button>
                  <button type="button" className="btn btn-lg ss-icon-btn" aria-label="How to play" onClick={() => setHelp(true)}>{ICONS.help}</button>
                  <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Back to lobby" onClick={toLobby}>{ICONS.home}</button>
                </div>
              </div>
            </div>
          )}

          {phase === 'roundEnd' && result && !asking && (
            <div className="ss-over">
              <div className="ss-panel" role="dialog" aria-label="Round over">
                <h2>{result.reason === 'won' ? 'Last one standing!' : result.reason === 'out' ? `You came in place ${result.place}` : 'Time is up!'}</h2>
                <div className="ss-score">
                  <div><b>{result.bumps}</b><span>Oofs</span></div>
                  <div><b>{result.slaps}</b><span>slaps earned</span></div>
                  <div><b>{result.falls}</b><span>falls</span></div>
                </div>
                <p>Best round: {Math.max(save.best, result.bumps)} {Math.max(save.best, result.bumps) === 1 ? 'Oof' : 'Oofs'}</p>
                <div className="ss-panel-actions">
                  <button type="button" className="btn btn-primary btn-lg ss-icon-btn" aria-label={learn ? 'Answer to keep playing' : 'Keep playing'} onClick={keepPlaying}>{ICONS.play}</button>
                  <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Back to lobby" onClick={toLobby}>{ICONS.home}</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {help && (
        <div className="ss-over ss-over-top" onClick={() => setHelp(false)}>
          <div className="ss-panel" onClick={(e) => e.stopPropagation()}>
            <h2>How to play</h2>
            <p>{howTo}</p>
            <div className="ss-panel-actions">
              <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Listen" onClick={() => speak(howTo, tts)}>{ICONS.listen}</button>
              <button type="button" className="btn btn-primary btn-lg ss-icon-btn" aria-label="Got it" onClick={() => setHelp(false)}>{ICONS.check}</button>
            </div>
          </div>
        </div>
      )}
      {element}
    </div>
  );
}
