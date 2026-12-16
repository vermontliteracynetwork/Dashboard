import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBack } from '../../lib/navTrail';
import LeaveButton from '../../components/LeaveButton';
import { useAsk } from '../../games/mini/useAsk';
import { speak } from '../../components/ReadAloud';
import { SfxToggle } from '../../lib/miniSfx';
import { recordBestGame } from '../../lib/personalBoard';
import { MenuItems } from '../../lib/mainMenu';
import { ARENAS, BADGES, BOT_LEVELS, CONFIG, CREDITS, GLOVES, glove as gloveById, type ArenaId, type BotLevel, type Glove } from '../../games/skySlap/data';
import { SkySlapGame, gloveThumbs, liveRoster, type GameEvent, type Hud } from '../../games/skySlap/engine';
import { liveReady, openRoom, useLiveLobby, type LiveGame, type Room } from '../../lib/skySlapLive';
import GloveHall from './SkySlapHall';
import { COIN_PACKS, buyArcadeCoins, packPriceCents, spendArcadeCoins, useArcadeCoins } from '../../lib/arcadeCoins';
import { formatMoney } from '../../lib/money';
import { playCashRegister } from '../../lib/chime';
import './SkySlap.css';

// Sky Slap (Build Queue 920, 2026-12-15): our own slap game made from her Slap Battle build kit. Her glove model,
// color textures, slap and oof sounds and config numbers are used as she made them; the gloves, badges, islands
// and names are original. Slap bots off floating sky islands, earn slaps, buy gloves, and answer questions between
// rounds. iPad landscape first: joystick bottom left, big action buttons bottom right (clear of the main menu).

type Save = { slaps: number; owned: string[]; equipped: string; badges: string[]; botLevel: BotLevel; roundSeconds: number; arena: ArenaId; best: number; played: number; oofsTotal: number; news?: string; askEvery: number; loadout?: string[]; playTest?: boolean; opponents?: number };
const FRESH: Save = { slaps: 0, owned: ['classic'], equipped: 'classic', badges: [], botLevel: 'normal', roundSeconds: CONFIG.defaultRound, arena: 'sky', best: 0, played: 0, oofsTotal: 0, askEvery: 90 };
type Shelf = 'all' | 'owned' | 'hidden';
type Sort = '' | 'power' | 'speed' | 'reach' | 'cost';
const SORTS: { k: Exclude<Sort, ''>; label: string; words: string }[] = [
  { k: 'power', label: 'Power', words: 'Strongest slap first' }, { k: 'speed', label: 'Speed', words: 'Fastest feet first' },
  { k: 'reach', label: 'Reach', words: 'Longest reach first' }, { k: 'cost', label: 'Cost', words: 'Fewest slaps first' },
];
const statOf = (g: Glove, k: Exclude<Sort, ''>) => k === 'power' ? g.power : k === 'speed' ? Math.round(g.speed * 10) : k === 'reach' ? Math.round(g.reach * 10) : g.price;
type Tab = 'play' | 'live' | 'gloves' | 'badges' | 'credits';
type Phase = 'lobby' | 'count' | 'play' | 'paused' | 'roundEnd';
// 930 Live: what the host picks, and the game two students share
type LiveSet = { arena: ArenaId; team: boolean; byOofs: boolean; goal: number; secs: number };
type Session = { role: 'host' | 'guest'; game: LiveGame; peer: { id: string; name: string; glove: string }; roster: { glove: string; name: string }[]; room: Room; meReady: boolean; peerReady: boolean; countAt: number };
const GOALS = [5, 10, 15];
// 934: no timed rounds. Questions pop up on a timer the student picks; Live games end by Oofs or by time (3 minutes to start).
const ASK_EVERY = [30, 60, 90, 120];
// 944: how many bots you play against at a time (they pop back after an Oof, so the count stays)
const OPPONENTS: { n: number; label: string; words: string }[] = [
  { n: 1, label: '1v1', words: 'One on one: just 1 bot' }, { n: 5, label: 'Low', words: 'Low: about 5 bots' }, { n: 10, label: 'Medium', words: 'Medium: about 10 bots' },
  { n: 15, label: 'Hard', words: 'Hard: about 15 bots' }, { n: 20, label: 'Pro', words: 'Pro: 20 bots' }, { n: 25, label: 'Expert', words: 'Expert: 25 bots' }, { n: 50, label: 'CHAOS', words: 'CHAOS: 50 bots' },
];
const LIVE_SECS = [60, 120, 180, 300];
const secWords = (n: number) => n === 60 ? '1 minute' : n === 120 ? '2 minutes' : n === 180 ? '3 minutes' : n === 300 ? '5 minutes' : `${n} seconds`;
const liveWords = (g: { arena: ArenaId; team: boolean; byOofs: boolean; goal: number; secs: number }) => `${ARENAS.find((a) => a.id === g.arena)?.name}. ${g.team ? 'Team up against the bots' : 'One against one'}. ${g.byOofs ? `First to ${g.goal} Oofs wins` : `The game ends after ${secWords(g.secs)}`}.`;

// 921 (her words: "instead of words on the buttons. do icons so they dont highlight on touch screen and make the game not
// work"): the game buttons show drawn icons, not words, so a long press never selects text and breaks a slap.
const I = (d: React.ReactNode, vb = '0 0 48 48') => <svg className="ss-ico" viewBox={vb} aria-hidden focusable="false">{d}</svg>;
const ICONS = {
  // 973: an Arcade Coin (a star coin, so it never looks like the slap counter)
  acoin: I(<><circle cx="24" cy="24" r="18" fill="#ffb020" stroke="#8a4b00" strokeWidth="3" /><circle cx="24" cy="24" r="12.5" fill="none" stroke="#ffe28a" strokeWidth="2" /><path d="M24 14l3 6.4 7 .8-5.2 4.7 1.5 6.9L24 29.3l-6.3 3.5 1.5-6.9-5.2-4.7 7-.8z" fill="#fff6c9" stroke="#8a4b00" strokeWidth="1.6" strokeLinejoin="round" /></>),
  bank: I(<><path d="M6 18L24 7l18 11z" fill="currentColor" /><rect x="9" y="20" width="5" height="14" fill="currentColor" /><rect x="21.5" y="20" width="5" height="14" fill="currentColor" /><rect x="34" y="20" width="5" height="14" fill="currentColor" /><rect x="6" y="36" width="36" height="5" rx="1.5" fill="currentColor" /></>),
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
  question: I(<><circle cx="24" cy="24" r="19" fill="currentColor" opacity="0.18" /><path d="M17 18a7 7 0 1 1 10 6c-2 1-3 2-3 5" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" /><circle cx="24" cy="36" r="3.2" fill="currentColor" /></>),
  tree: I(<><rect x="21" y="28" width="6" height="14" rx="2" fill="#7a5233" /><path d="M24 4l14 18h-7l9 10H8l9-10h-7z" fill="#3f9a4a" /></>),
  paw: I(<><ellipse cx="24" cy="32" rx="9" ry="7.5" fill="currentColor" /><circle cx="13" cy="21" r="4" fill="currentColor" /><circle cx="20" cy="14" r="4" fill="currentColor" /><circle cx="28" cy="14" r="4" fill="currentColor" /><circle cx="35" cy="21" r="4" fill="currentColor" /></>),
  house: I(<path d="M6 24L24 8l18 16h-5v16H11V24z" fill="currentColor" />),
  star: I(<path d="M24 5l5.6 11.6 12.8 1.8-9.3 9 2.2 12.7L24 34l-11.3 6.1 2.2-12.7-9.3-9 12.8-1.8z" fill="currentColor" />),
  live: I(<><circle cx="24" cy="24" r="5" fill="currentColor" /><path d="M15 15a13 13 0 0 0 0 18M33 15a13 13 0 0 1 0 18M8 9a21 21 0 0 0 0 30M40 9a21 21 0 0 1 0 30" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></>),
  duel: I(<><circle cx="13" cy="14" r="6" fill="currentColor" /><path d="M3 40c0-10 4-16 10-16s10 6 10 16z" fill="currentColor" /><circle cx="35" cy="14" r="6" fill="currentColor" opacity="0.6" /><path d="M25 40c0-10 4-16 10-16s10 6 10 16z" fill="currentColor" opacity="0.6" /></>),
  team: I(<><circle cx="11" cy="15" r="5" fill="currentColor" /><path d="M3 38c0-8 3-13 8-13s8 5 8 13z" fill="currentColor" /><circle cx="22" cy="15" r="5" fill="currentColor" /><path d="M14 38c0-8 3-13 8-13s8 5 8 13z" fill="currentColor" /><rect x="32" y="10" width="13" height="11" rx="2" fill="currentColor" opacity="0.55" /><rect x="31" y="24" width="15" height="14" rx="3" fill="currentColor" opacity="0.55" /></>),
  fire: I(<><circle cx="24" cy="24" r="9" fill="#fff" /><path d="M24 4v8M24 36v8M4 24h8M36 24h8M10 10l6 6M32 32l6 6M38 10l-6 6M16 32l-6 6" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></>),
  up: I(<path d="M24 8L8 26h10v14h12V26h10z" fill="currentColor" />),
  down: I(<path d="M24 40L8 22h10V8h12v14h10z" fill="currentColor" />),
  close: I(<path d="M12 12l24 24M36 12L12 36" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />),
  lock: I(<><circle cx="24" cy="24" r="16" fill="none" stroke="#fff" strokeWidth="4" /><path d="M16 24h16" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></>),
};

// Words and numbers that must stay (glove names, prices) are drawn as pictures too, so nothing can be selected.
const Txt = ({ t, cls = '' }: { t: string | number; cls?: string }) => { const str = String(t); const w = Math.max(20, str.length * 11 + 8); return <svg className={`ss-txt ${cls}`} viewBox={`0 0 ${w} 26`} style={{ width: `${w / 26}em` }} aria-hidden focusable="false"><text x={w / 2} y="19" textAnchor="middle">{str}</text></svg>; };
const bars = (n: number) => I(<>{[0, 1, 2].map((i) => <rect key={i} x={8 + i * 12} y={34 - i * 10} width="8" height={8 + i * 10} rx="2" fill="currentColor" opacity={i < n ? 1 : 0.25} />)}</>);

// 973: a shop glove's price in Arcade Coins (1 coin for every 100 slaps it unlocks at)
const coinPrice = (g: Glove) => Math.max(1, Math.ceil(g.price / 100));
const fmt = (s: number) => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export default function SkySlap() {
  const back = useBack();
  const { ask, element, pay, student, asking, settingsPanel, learn } = useAsk('Sky Slap', '', 'skySlap', { startCard: false, perLabel: 'Questions each time' });
  const studentId = student?.id ?? '';
  const tts = student?.ttsSettings;
  const calm = !!student?.worldReduceMotion;
  const key = `skyslap:${studentId}`;
  const [real, setSave] = useState<Save>(() => { try { return { ...FRESH, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return FRESH; } });
  // 943: Play Test unlocks every glove and badge on screen (for testing); the real save underneath is kept as it was
  const save = useMemo<Save>(() => real.playTest ? { ...real, owned: GLOVES.map((g) => g.id), badges: BADGES.map((b) => b.id) } : real, [real]);
  const saveRef = useRef(save); saveRef.current = save;
  const realRef = useRef(real); realRef.current = real;
  const arenaRef = useRef<ArenaId>('sky');
  const persist = useCallback((fn: (s: Save) => Save) => {
    setSave((s) => { const n = fn(s); try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* fine */ } return n; });
  }, [key]);

  const [tab, setTab] = useState<Tab>('play');
  const [phase, setPhase] = useState<Phase>('lobby');
  const [pick, setPick] = useState<string>(save.equipped);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [hud, setHud] = useState<Hud | null>(null);
  const [shelf, setShelf] = useState<Shelf>('all');
  // 931: the NEW GLOVES ADDED notice, once per student
  const NEWS = 'gloves237';
  const newsLine = `New gloves added! Sky Slap has 237 more new gloves, all in the shop. That makes ${GLOVES.length} gloves in all. Look in the Gloves tab.`;
  const [news, setNews] = useState(() => save.news !== NEWS);
  const closeNews = (toGloves = false) => { setNews(false); persist((s) => ({ ...s, news: NEWS })); if (toGloves) { setShelf('all'); setTab('gloves'); } };
  useEffect(() => { if (news) { const t = window.setTimeout(() => say(newsLine), 600); return () => window.clearTimeout(t); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [ink, setInk] = useState(0);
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

  // ---------- 930 Live ----------
  const myName = (student?.name ?? '').split(' ')[0] || 'Player';
  const meId = useMemo(() => `${studentId || 's'}-${Math.random().toString(36).slice(2, 7)}`, [studentId]);
  const [liveSet, setLiveSet] = useState<LiveSet>({ arena: 'sky', team: false, byOofs: false, goal: 5, secs: 180 });
  const [hosting, setHosting] = useState<LiveGame | null>(null);
  const [joinPick, setJoinPick] = useState<LiveGame | null>(null);
  const [joining, setJoining] = useState<LiveGame | null>(null);
  const [liveOn, setLiveOn] = useState<Session | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [liveRes, setLiveRes] = useState<{ me: number; peer: number; why: 'oofs' | 'time' | 'left' } | null>(null);
  const live = useRef<Session | null>(null);
  const hostRoom = useRef<Room | null>(null);
  const timers = useRef<number[]>([]);
  const games = useLiveLobby(tab === 'live' && phase === 'lobby', hosting, meId);
  const clearTimers = () => { timers.current.forEach((t) => window.clearInterval(t)); timers.current = []; };
  const gloveFor = (arenaId: ArenaId) => ARENAS.find((a) => a.id === arenaId)?.forced ?? saveRef.current.equipped;
  const endLive = (tell = true) => {
    clearTimers();
    const room = live.current?.room ?? hostRoom.current;
    if (room) { if (tell) room.send('bye', {}); window.setTimeout(() => room.close(), 300); }
    live.current = null; hostRoom.current = null; setLiveOn(null); setHosting(null); setJoining(null); setCount(null);
  };
  const startCount = (offset = 0) => {
    const s = live.current; if (!s) return;
    clearTimers(); setPhase('count'); say('Get ready!');
    const t0 = performance.now() - offset; let started = false;
    const t = window.setInterval(() => {
      const el = (performance.now() - t0) / 1000, n = 10 - Math.floor(el);
      if (n >= 1) setCount(n);
      else if (el < 11.2) { setCount(0); if (!started) { started = true; game.current?.pause(false); setPhase('play'); say('Start!'); } }
      else { setCount(null); window.clearInterval(t); }
    }, 100);
    timers.current.push(t);
  };
  const tryCount = () => {
    const s = live.current; if (!s || s.role !== 'host' || !s.meReady || !s.peerReady || s.countAt) return;
    s.countAt = performance.now(); s.room.send('count', { ms: 0 }); startCount();
  };
  const beginLive = (s: Session) => {
    live.current = s; setLiveOn(s); setHosting(null); setJoining(null); setJoinPick(null);
    setLiveRes(null); setResult(null); setPauseWhy(''); setCount(null); setPhase('count'); setRunId((r) => r + 1);
  };
  const onRoom = (ev: string, p: Record<string, unknown>) => {
    const s = live.current;
    if (ev === 'bye') {
      if (s && game.current) { const h = game.current.hud(); game.current.liveEnd(h.bumps, h.peer, 'left'); }
      else if (joining) { setJoining(null); clearTimers(); toast('That game is not open any more.'); }
      return;
    }
    if (ev === 'join' && hostRoom.current && (hosting || s?.role === 'host')) {
      if (s && s.peer.id !== p.id) return;
      if (s && s.countAt) return;
      const hg = s ? s.game : hosting!;
      const sess: Session = s ?? { role: 'host', game: hg, peer: { id: String(p.id), name: String(p.name || 'Friend'), glove: String(p.glove || 'classic') }, roster: liveRoster(hg.team ? Math.min(6, ARENAS.find((a) => a.id === hg.arena)!.bots) : 0, hg.arena), room: hostRoom.current, meReady: false, peerReady: false, countAt: 0 };
      sess.room.send('go', { id: meId, name: myName, glove: gloveFor(hg.arena), roster: sess.roster });
      if (!s) beginLive(sess);
      return;
    }
    if (!s && ev === 'go' && joining && hostRoom.current) {
      clearTimers();
      beginLive({ role: 'guest', game: joining, peer: { id: String(p.id), name: String(p.name || 'Friend'), glove: String(p.glove || 'classic') }, roster: (p.roster as Session['roster']) ?? [], room: hostRoom.current, meReady: false, peerReady: false, countAt: 0 });
      return;
    }
    if (!s) return;
    if (ev === 'ready' && s.role === 'host') { s.peerReady = true; if (s.countAt) s.room.send('count', { ms: performance.now() - s.countAt }); else tryCount(); return; }
    if (ev === 'count' && s.role === 'guest') { if (!s.countAt) { s.countAt = performance.now(); startCount(Number(p.ms) || 0); } return; }
    game.current?.netRecv(ev, p);
  };
  const onRoomRef = useRef(onRoom); onRoomRef.current = onRoom;
  const tryCountRef = useRef(tryCount); tryCountRef.current = tryCount;
  const host = () => { setLeftNote('');
    if (!liveReady) return;
    const g: LiveGame = { room: `${meId}-${Date.now().toString(36)}`, host: myName, hostId: meId, ...liveSet, at: Date.now() };
    hostRoom.current = openRoom(g.room, (e, p) => onRoomRef.current(e, p));
    setHosting(g); say(`You are hosting. ${liveWords(g)} Waiting for a friend to join.`);
  };
  const join = (g: LiveGame) => {
    setJoinPick(null); setJoining(g);
    const room = openRoom(g.room, (e, p) => onRoomRef.current(e, p));
    hostRoom.current = room;
    const ask = () => room.send('join', { id: meId, name: myName, glove: gloveFor(g.arena) });
    ask(); timers.current.push(window.setInterval(ask, 1500));
    say(`Joining ${g.host}'s game.`);
  };
  useEffect(() => () => endLive(), []); // eslint-disable-line react-hooks/exhaustive-deps
  // 961: tell the other iPad when this page closes, so its game ends right away
  useEffect(() => { const bye = () => { const room = live.current?.room ?? hostRoom.current; if (room) room.send('bye', {}); }; window.addEventListener('pagehide', bye); return () => window.removeEventListener('pagehide', bye); }, []);
  const [leftNote, setLeftNote] = useState('');
  const arena = ARENAS.find((a) => a.id === save.arena) ?? ARENAS[0];

  useEffect(() => { void gloveThumbs(setThumbs).then(setThumbs).catch(() => {}); }, []);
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
      case 'bump': persist((s) => ({ ...s, slaps: s.slaps + e.slaps })); toast(`+1 Oof! ${e.name} fell ${arenaRef.current === 'space' ? 'off the planet' : 'into the clouds'}. +${e.slaps} slaps`, 'oof'); setTick((t) => t + 1); break;
      case 'fell': toast('You fell! Back to the main island.', 'fell'); break;
      case 'blocked': toast('Blocked! Rocks cannot be pushed.'); break;
      case 'badge': earnBadge(e.id); break;
      case 'pear': if (e.n < 5) toast(`Golden pear ${e.n} of 5`); break;
      case 'bell': if (e.n < 5) toast(`Bell rings: ${e.n} of 5`); break;
      case 'island': if (e.n > 1 && e.n < 7) toast(`Islands visited: ${e.n} of 7`); break;
      case 'toast': toast(e.text); break;
      case 'found': {
        const g = gloveById(e.id);
        persist((s) => {
          if (s.owned.includes(g.id)) return s;
          const owned = [...s.owned, g.id]; const badges = [...s.badges];
          if (owned.length >= 10 && !badges.includes('collector')) badges.push('collector');
          return { ...s, owned, badges };
        });
        const line = `You found a hidden glove: ${g.name}! Put it on in the Gloves tab.`; toast(line, 'badge'); say(line);
        break;
      }
      case 'progress': persist((s) => ({ ...s, played: Math.max(s.played, Math.round(e.played)), oofsTotal: Math.max(s.oofsTotal, e.oofs) })); break;
      case 'ink': setInk(Date.now() + e.time * 1000); window.setTimeout(() => setInk(0), e.time * 1000); break;
      case 'liveEnd': {
        clearTimers(); setCount(null);
        const s = live.current; const peer = s?.peer.name ?? 'Your friend';
        // 961: when the other player leaves, the game ends and you go back to the Live settings page
        if (e.why === 'left') { endLive(false); setLiveRes(null); setPhase('lobby'); setRunId(0); setHud(null); setResult(null); setTab('live'); setLeftNote(`${peer} left the game. Host a new game, or join one.`); say(`${peer} left the game.`); break; }
        setLiveRes({ me: e.me, peer: e.peer, why: e.why }); setPhase('roundEnd');
        const line = s?.game.team ? `Game over! Your team got ${e.me + e.peer} Oofs.` : e.me > e.peer ? `You win! ${e.me} to ${e.peer}.` : e.me < e.peer ? `${peer} wins, ${e.peer} to ${e.me}. Good game!` : `It is a tie, ${e.me} to ${e.peer}!`;
        say(line);
        break;
      }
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
    const s = saveRef.current; const L = live.current;
    const ar = ARENAS.find((a) => a.id === (L ? L.game.arena : s.arena)) ?? ARENAS[0];
    arenaRef.current = ar.id;
    const net = L ? { role: L.role, team: L.game.team, goal: L.game.goal, byOofs: L.game.byOofs, peer: { name: L.peer.name, glove: L.peer.glove }, roster: L.roster, me: myName, send: L.room.send } : undefined;
    const g = new SkySlapGame(cv.current, { net, arena: ar.id, gloveId: s.equipped, botLevel: s.botLevel, bots: ar.forced ? ar.bots : (s.opponents ?? ar.bots), roundSeconds: L ? (L.game.byOofs ? 1e9 : L.game.secs) : 1e9, calm, on: (e) => onEventRef.current(e), owned: realRef.current.owned, played: s.played, oofsTotal: s.oofsTotal });
    game.current = g;
    if (import.meta.env.DEV) (window as unknown as { __ss?: SkySlapGame }).__ss = g;
    void g.start().then(() => {
      g.newRound();
      const S = live.current;
      if (!S) { g.pause(false); return; }
      S.meReady = true;
      if (S.role === 'host') tryCountRef.current();
      else { const r = () => { if (!S.countAt && live.current === S) S.room.send('ready', {}); }; r(); timers.current.push(window.setInterval(r, 1000)); }
    });
    const iv = window.setInterval(() => {
      setHud(g.hud());
      if (live.current) return;
      if (!g.paused && performance.now() - g.lastInput > CONFIG.idlePauseSeconds * 1000) { g.pause(true); setPauseWhy('The game paused because nobody touched it for 30 seconds.'); setPhase('paused'); }
    }, 150);
    return () => {
      window.clearInterval(iv); onEventRef.current({ type: 'progress', played: g.played, oofs: g.oofsTotal });
      // 934: a game lasts until the student leaves; keep their best Oofs
      const b = g.stats.bumps;
      if (!L && b > saveRef.current.best) { persist((x) => ({ ...x, best: b })); if (studentId) recordBestGame(studentId, 'skySlap', b, `${g.stats.slaps} slaps`); }
      g.dispose(); game.current = null;
    };
  }, [runId, calm]); // eslint-disable-line react-hooks/exhaustive-deps

  // 934: a question pops up every few seconds of play (the student picks how often), then the game keeps going
  const [askLeft, setAskLeft] = useState(0);
  // 958: the 3-glove loadout, the Glove Hall and the in-game hot bar
  const three = (s: Save) => { const l = (s.loadout ?? [s.equipped]).filter((id) => s.owned.includes(id)).slice(0, 3); return l.length ? l : [s.owned.includes(s.equipped) ? s.equipped : 'classic']; };
  const [hall, setHall] = useState<null | 'play' | 'pick'>(null);
  const [hallFull, setHallFull] = useState(0);
  const [hotbar, setHotbar] = useState(false);
  const toggleThree = (id: string) => {
    const cur = three(saveRef.current);
    if (cur.includes(id)) { if (cur.length > 1) { const next = cur.filter((x) => x !== id); persist((s) => ({ ...s, loadout: next, equipped: next[0] })); say(`${gloveById(id).name} is out.`); } else say('Keep at least 1 glove.'); return; }
    if (cur.length >= 3) { setHallFull((n) => n + 1); say('Your 3 are full. Tap a glove at the bottom to take it out first.'); return; }
    const next = [...cur, id]; persist((s) => ({ ...s, loadout: next, equipped: next[0] })); say(`${gloveById(id).name}. Slot ${next.length}.`);
  };
  const hallWords = 'Glove Hall. Walk down the hall by dragging, or with the arrows. Tap 3 of your gloves to put them in your slots. In the game, the gold glove button lets you switch between your 3.';
  const openHall = (why: 'play' | 'pick') => { setHall(why); say(hallWords); };
  const swapTo = (id: string) => { if (game.current?.swapGlove(id)) { persist((s) => ({ ...s, equipped: id })); say(gloveById(id).name); } setHotbar(false); };
  const askRef = useRef(0); askRef.current = askLeft;
  useEffect(() => { if (phase === 'play' && !liveOn) setAskLeft((x) => x || saveRef.current.askEvery); }, [phase, liveOn]);
  useEffect(() => {
    if (phase !== 'play' || liveOn || asking || !learn) return;
    const t = window.setInterval(() => {
      const g = game.current; if (!g || g.paused) return;
      const x = askRef.current;
      if (x > 1) { setAskLeft(x - 1); return; }
      setAskLeft(0); g.pause(true); g.setMove(0, 0);
      const go = () => { game.current?.pause(false); setAskLeft(saveRef.current.askEvery); };
      ask('Sky Slap: question time', go, go);
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase, liveOn, asking, learn, ask]);

  const play = () => {
    setResult(null); setPauseWhy(''); setPhase('play'); setRunId((r) => r + 1);
    const ar = arena;
    setAskLeft(save.askEvery);
    say(`${ar.name}. Slap the bots off the islands! Play as long as you like.${learn ? ` A question pops up every ${secWords(save.askEvery)}.` : ''}`);
  };
  const toLobby = () => { if (live.current) endLive(); setLiveRes(null); setPhase('lobby'); setRunId(0); setHud(null); setResult(null); };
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

  // 973: Arcade Coins, bought with real bank money in the Coin Shop, buy a glove right away
  const aCoins = useArcadeCoins(studentId);
  const [shop, setShop] = useState(false);
  const bank = student?.coins ?? 0;
  const buyPack = (n: number) => {
    const r = buyArcadeCoins(studentId, n, 'Sky Slap');
    const cost = formatMoney(packPriceCents(n));
    if (r === 'ok') { say(`You bought ${n} Arcade Coins for ${cost} from your bank.`); playCashRegister(); }
    else if (r === 'poor') say(`${n} coins cost ${cost}, and your bank has ${formatMoney(bank)}. Earn more by answering questions.`);
    else if (r === 'play') say('Coins can only be bought with real bank money, and Play mode is on.');
    else say('Sign in as a student to buy coins.');
  };
  const coinBuy = (g: Glove) => {
    if (save.owned.includes(g.id) || g.badge || g.hidden) return;
    if (aCoins < coinPrice(g)) { setShop(true); say(`${g.name} costs ${coinPrice(g)} Arcade Coins. You have ${aCoins}. Buy more coins in the Coin Shop.`); return; }
    if (!spendArcadeCoins(studentId, coinPrice(g), 'Sky Slap', g.name)) return;
    give(g); say(`You bought ${g.name} with ${coinPrice(g)} Arcade Coins. It is on your hand now.`);
  };
  const buy = (g: Glove) => {
    if (save.owned.includes(g.id) || g.badge || g.hidden || save.slaps < g.price) return;
    give(g);
    say(`You got ${g.name}. It is on your hand now, and you kept all your slaps.`);
  };
  const give = (g: Glove) => {
    persist((s) => {
      const owned = [...s.owned, g.id]; const badges = [...s.badges];
      if (owned.length >= 10 && !badges.includes('collector')) badges.push('collector');
      const l = (s.loadout ?? [s.equipped]).filter((x) => x !== g.id); const loadout = l.length >= 3 ? [g.id, ...l.slice(0, 2)] : [g.id, ...l];
      return { ...s, owned, equipped: g.id, badges, loadout }; // 946: slaps are a score, not money: getting a glove keeps them
    });
  };
  const equip = (g: Glove) => { if (save.owned.includes(g.id)) persist((s) => { const l = (s.loadout ?? [s.equipped]).filter((x) => x !== g.id); return { ...s, equipped: g.id, loadout: [g.id, ...l].slice(0, 3) }; }); };

  const howTo = 'Slap the bots off the floating islands! Move with the joystick, or with the arrow keys or W A S D. Press Slap to slap the closest bot. Each glove has its own power: press the glove button to use it. When a bot falls into the clouds because of your slap, you get an Oof and 5 slaps. Every slap that lands is worth 1 slap. Spend slaps on new gloves in the lobby. Some gloves are hidden: they show up after lots of play, after lots of Oofs, when you slap the trees, in the treasure chests on every island, at the top of the tower, on Peak Isle, or from the friends and things on the islands. The friendly dog on the main island has one for you. Walk into a red cannon to climb inside. Aim with the joystick, watch the power meter, and press Fire to fly to another island. If you fall, you pop back on the main island. On the Space Base the gravity is low, so you jump super high: ride the pink jump pads up to the ridge, climb the crates and the domed towers, and cross the glass tube bridges. Every so often a question pops up: answer it to keep playing. You can pick how often in the lobby. Play as long as you like, and leave when you are done.';
  const shortHow = save.arena === 'space' ? 'Slap bots off the planet. Gravity is low, so you jump super high. A bot that falls off after your slap is an Oof and 5 slaps.' : 'Slap bots off the islands. A bot that falls into the clouds after your slap is an Oof and 5 slaps. Spend slaps on new gloves.';
  const menu = useMemo(() => [
    { id: 'ss-help', icon: '?', label: 'How to play', bg: '#3a4fb0', order: 5, onSelect: () => setHelp(true) },
  ], []);
  const leave = () => { if (live.current || hostRoom.current) endLive(); pay(); back.go(); };
  const sel = gloveById(pick);
  const secret = (g: Glove) => !!g.hidden && !save.owned.includes(g.id);
  const hintIcon = (g: Glove) => { const h = g.hidden?.how; return h === 'time' ? ICONS.clock : h === 'oofs' || h === 'streak' ? ICONS.star : h === 'tree' || h === 'cherry' || h === 'palm' ? ICONS.tree : h === 'dog' ? ICONS.paw : ICONS.house; };
  const [sort, setSort] = useState<Sort>('');
  const shelfGloves = GLOVES.filter((g) => shelf === 'all' || (shelf === 'owned' ? save.owned.includes(g.id) : !!g.hidden));
  // 968: filter the shelf by Power, Speed, Reach or Cost (hidden gloves not found yet stay at the end)
  if (sort) shelfGloves.sort((a, b) => (secret(a) ? 1 : 0) - (secret(b) ? 1 : 0) || (sort === 'cost' ? statOf(a, sort) - statOf(b, sort) : statOf(b, sort) - statOf(a, sort)));
  const hiddenFound = GLOVES.filter((g) => g.hidden && save.owned.includes(g.id)).length, hiddenAll = GLOVES.filter((g) => g.hidden).length;
  const eq = gloveById(save.equipped);
  const thumb = (g: Glove, cls = '') => thumbs[g.id] ? <img className={`ss-thumb ${cls}`} src={thumbs[g.id]} alt="" draggable={false} /> : <span className={`ss-thumb ss-thumb-wait ${cls}`} style={{ background: g.tint ?? '#e6ebf5' }} />;
  const playing = phase !== 'lobby';
  const abilityName = game.current && hud ? game.current.abilityLabel() : '';
  const usedGlove = arena.forced ? gloveById(arena.forced) : playing && hud?.glove ? gloveById(hud.glove) : eq;

  return (
    <div className="ss" onContextMenu={(e) => e.preventDefault()}>
      <MenuItems items={menu} />
      {hall && (
        <GloveHall gloves={GLOVES.filter((g) => save.owned.includes(g.id))} picked={three(save)} thumb={thumb} full={hallFull}
          onToggle={toggleThree} onClose={() => setHall(null)} onListen={() => speak(hallWords, tts)}
          onGo={() => { const why = hall; setHall(null); if (why === 'play') play(); }}
          goIcon={hall === 'play' ? ICONS.play : ICONS.check} goLabel={hall === 'play' ? `Play ${arena.name}` : 'Done'}
          icons={{ back: ICONS.back, listen: ICONS.listen, up: ICONS.up, down: ICONS.down }} />
      )}
      {!playing && (
        <div className="ss-lobby">
          <header className="ss-top">
            <LeaveButton plain icon={ICONS.leave} onLeave={leave} note="Your slaps, gloves and badges are saved on this iPad, and your right answers are paid." />
            <h1 className="ss-title">Sky Slap</h1>
            <span className="ss-pill ss-slaps">{save.slaps.toLocaleString()} slaps</span>
            <button type="button" className="btn ss-btn ss-acoins" aria-label={`${aCoins} Arcade Coins. Open the Coin Shop.`} onClick={() => setShop(true)}>{ICONS.acoin}<b>{aCoins.toLocaleString()}</b></button>
            <span className={`ss-pill${learn ? ' ss-learn' : ''}`}>{learn ? 'Learn mode' : 'Play mode'}</span>
            <button type="button" className={`btn ss-btn ss-playtest${real.playTest ? ' on' : ''}`} aria-pressed={!!real.playTest} aria-label={real.playTest ? 'Play Test is on: every glove and badge is unlocked for testing. Tap to turn it off.' : 'Play Test: unlock every glove and badge for testing'}
              onClick={() => { const on = !real.playTest; persist((s) => ({ ...s, playTest: on })); say(on ? 'Play Test is on. Every glove and badge is unlocked for testing.' : 'Play Test is off. Back to your own gloves.'); }}>Play Test</button>
            <SfxToggle plain />
            <button type="button" className="btn ss-btn ss-icon-btn" aria-pressed={readOn} aria-label={readOn ? 'Read aloud is on. Tap to turn it off.' : 'Read aloud is off. Tap to turn it on.'} onClick={() => setReadOn((r) => !r)}>{readOn ? ICONS.readOn : ICONS.readOff}</button>
          </header>
          <nav className="ss-tabs" role="tablist">
            {(['play', 'live', 'gloves', 'badges', 'credits'] as Tab[]).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} aria-label={t === 'play' ? 'Play' : t === 'live' ? 'Live: play with a friend' : t === 'gloves' ? 'Gloves' : t === 'badges' ? `Badges, ${save.badges.length} of ${BADGES.length}` : 'Credits'} className={`ss-tab${tab === t ? ' on' : ''}`} onClick={() => setTab(t)}>
                {t === 'play' ? ICONS.play : t === 'live' ? ICONS.live : t === 'gloves' ? ICONS.glove : t === 'badges' ? <>{ICONS.medal}<Txt t={`${save.badges.length}/${BADGES.length}`} /></> : ICONS.info}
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
                    <span className="ss-label">Opponents</span>
                    <div className="ss-seg ss-seg-wrap">
                      {OPPONENTS.map((o) => <button key={o.n} type="button" className={(save.opponents ?? arena.bots) === o.n ? 'on' : ''} aria-pressed={(save.opponents ?? arena.bots) === o.n} aria-label={o.words} onClick={() => { persist((s) => ({ ...s, opponents: o.n })); say(o.words); }}><Txt t={o.label} /></button>)}
                    </div>
                  </div>
                  <div className="ss-field">
                    <span className="ss-label">Questions every</span>
                    <div className="ss-seg ss-seg-wrap">
                      {ASK_EVERY.map((n) => <button key={n} type="button" className={save.askEvery === n ? 'on' : ''} aria-pressed={save.askEvery === n} aria-label={`A question every ${secWords(n)}`} onClick={() => { persist((s) => ({ ...s, askEvery: n })); say(`A question every ${secWords(n)}`); }}>{ICONS.question}<Txt t={n < 60 ? `${n}s` : n % 60 ? `${n / 60}m`.replace('1.5m', '90s') : `${n / 60}m`} /></button>)}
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
                    {!arena.forced && <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Change glove" onClick={() => openHall('pick')}>{ICONS.swap}</button>}
                    {!arena.forced && <div className="ss-hand-three" aria-label="Your 3 gloves">{three(save).map((id) => <span key={id}>{thumb(gloveById(id))}</span>)}</div>}
                  </div>
                </div>
                <button type="button" className="btn btn-primary ss-go" aria-label={`Play ${arena.name}`} onClick={() => openHall('play')}>{ICONS.play}</button>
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

          {tab === 'live' && (
            <div className="ss-play ss-live">
              {!liveReady ? (
                <section className="ss-col"><h2>Live</h2><p>Live needs the class connection, and it is not set up on this iPad. Ask your teacher.</p></section>
              ) : (<>
              <section className="ss-col">
                {leftNote && <div className="ss-left-note" role="status"><span>{leftNote}</span><button type="button" className="btn ss-btn ss-icon-btn" aria-label="Close" onClick={() => setLeftNote('')}>{ICONS.close}</button></div>}
                <h2>Host a game</h2>
                <div className="ss-arenas ss-arenas-2">
                  {ARENAS.filter((a) => a.id !== 'ring').map((a) => (
                    <button key={a.id} type="button" aria-label={`${a.name}. ${a.about}`} className={`ss-arena ss-arena-${a.id}${liveSet.arena === a.id ? ' on' : ''}`} aria-pressed={liveSet.arena === a.id} onClick={() => { setLiveSet((x) => ({ ...x, arena: a.id })); say(a.name); }}>
                      <span className="ss-arena-art" aria-hidden><i /><i /><i /></span>
                      <Txt t={a.name} cls="ss-arena-name" />
                    </button>
                  ))}
                </div>
                <div className="ss-row">
                  <div className="ss-field">
                    <span className="ss-label">Who plays</span>
                    <div className="ss-seg">
                      <button type="button" className={!liveSet.team ? 'on' : ''} aria-pressed={!liveSet.team} aria-label="One against one" onClick={() => { setLiveSet((x) => ({ ...x, team: false })); say('One against one'); }}>{ICONS.duel}</button>
                      <button type="button" className={liveSet.team ? 'on' : ''} aria-pressed={liveSet.team} aria-label="Team up against the bots" onClick={() => { setLiveSet((x) => ({ ...x, team: true })); say('Team up against the bots'); }}>{ICONS.team}</button>
                    </div>
                  </div>
                  <div className="ss-field">
                    <span className="ss-label">Game ends</span>
                    <div className="ss-seg ss-seg-wrap">
                      {GOALS.map((n) => <button key={`o${n}`} type="button" className={liveSet.byOofs && liveSet.goal === n ? 'on' : ''} aria-pressed={liveSet.byOofs && liveSet.goal === n} aria-label={`First to ${n} Oofs`} onClick={() => { setLiveSet((x) => ({ ...x, byOofs: true, goal: n })); say(`First to ${n} Oofs`); }}>{ICONS.star}<Txt t={n} /></button>)}
                      {LIVE_SECS.map((n) => <button key={`t${n}`} type="button" className={!liveSet.byOofs && liveSet.secs === n ? 'on' : ''} aria-pressed={!liveSet.byOofs && liveSet.secs === n} aria-label={`Ends after ${secWords(n)}`} onClick={() => { setLiveSet((x) => ({ ...x, byOofs: false, secs: n })); say(`Ends after ${secWords(n)}`); }}>{ICONS.clock}<Txt t={`${n / 60}m`} /></button>)}
                    </div>
                  </div>
                </div>
                <div className="ss-live-host">
                  <button type="button" className="btn btn-primary ss-go" aria-label="Host this game" onClick={host}>{ICONS.live}</button>
                  <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Pick your 3 gloves" onClick={() => openHall('pick')}>{ICONS.glove}</button>
                  <p>{liveWords(liveSet)}</p>
                  <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Listen" onClick={() => speak(`Live. Host a game, or join a friend's game. ${liveWords(liveSet)}`, tts)}>{ICONS.listen}</button>
                </div>
              </section>
              <aside className="ss-side ss-live-list">
                <h2>Join a friend</h2>
                {games.length === 0 && <p className="ss-live-empty">No games yet. When a friend taps Host, their game shows up here.</p>}
                {games.map((g) => (
                  <button key={g.room} type="button" className="ss-live-game" aria-label={`Join ${g.host}'s game. ${liveWords(g)}`} onClick={() => { setJoinPick(g); say(`Join ${g.host}'s game? ${liveWords(g)}`); }}>
                    <Txt t={g.host} cls="ss-live-name" />
                    <span className="ss-live-icons">{g.team ? ICONS.team : ICONS.duel}{g.byOofs ? <>{ICONS.star}<Txt t={g.goal} /></> : <>{ICONS.clock}<Txt t={g.secs} /></>}</span>
                    <Txt t={ARENAS.find((a) => a.id === g.arena)?.name ?? ''} cls="ss-live-arena" />
                  </button>
                ))}
              </aside>
              </>)}
            </div>
          )}

          {tab === 'gloves' && (
            <div className="ss-shop">
              <div className="ss-shelf">
                <div className="ss-seg ss-shelf-seg" role="group" aria-label="Show gloves">
                  {(['all', 'owned', 'hidden'] as Shelf[]).map((k) => (
                    <button key={k} type="button" className={shelf === k ? 'on' : ''} aria-pressed={shelf === k} aria-label={k === 'all' ? `All gloves, ${GLOVES.length}` : k === 'owned' ? `Your gloves, ${save.owned.length}` : `Hidden gloves, ${hiddenFound} of ${hiddenAll} found`} onClick={() => setShelf(k)}>
                      {k === 'all' ? ICONS.glove : k === 'owned' ? ICONS.check : ICONS.question}<Txt t={k === 'all' ? GLOVES.length : k === 'owned' ? save.owned.length : `${hiddenFound}/${hiddenAll}`} />
                    </button>
                  ))}
                </div>
                <div className="ss-seg ss-sort-seg" role="group" aria-label="Sort gloves">
                  {SORTS.map((o) => <button key={o.k} type="button" className={sort === o.k ? 'on' : ''} aria-pressed={sort === o.k} aria-label={`Sort by ${o.label}: ${o.words}`} onClick={() => { const on = sort !== o.k; setSort(on ? o.k : ''); if (on) say(o.words); }}><Txt t={o.label} /></button>)}
                </div>
              <div className="ss-grid">
                {shelfGloves.map((g) => {
                  const own = save.owned.includes(g.id);
                  if (secret(g)) return (
                    <button key={g.id} type="button" aria-label={`Hidden glove. ${g.hidden!.hint}`} className={`ss-card ss-mystery${pick === g.id ? ' on' : ''}`} onClick={() => { setPick(g.id); say(g.hidden!.hint); }} aria-pressed={pick === g.id}>
                      <span className="ss-thumb ss-mystery-art">{ICONS.question}</span>
                      <span className="ss-price">{hintIcon(g)}</span>
                    </button>
                  );
                  return (
                    <button key={g.id} type="button" aria-label={`${g.name}. ${save.equipped === g.id ? 'On your hand' : own ? 'Owned' : g.badge ? 'Badge glove' : `${g.price} slaps`}`} className={`ss-card${pick === g.id ? ' on' : ''}${own ? '' : ' locked'}`} onClick={() => setPick(g.id)} aria-pressed={pick === g.id}>
                      {thumb(g)}
                      <Txt t={g.name} cls="ss-card-name" />
                      {sort && sort !== 'cost' && <span className="ss-stat" aria-hidden><Txt t={`${SORTS.find((o) => o.k === sort)!.label} ${statOf(g, sort)}`} /></span>}
                      <span className="ss-price">{save.equipped === g.id ? ICONS.check : own ? ICONS.glove : g.badge ? <>{ICONS.medal}</> : g.hidden ? hintIcon(g) : <>{ICONS.coin}<Txt t={g.price} /></>}</span>
                    </button>
                  );
                })}
              </div>
              </div>
              {secret(sel) ? (
              <aside className="ss-detail">
                <span className="ss-thumb huge ss-mystery-art">{ICONS.question}</span>
                <h2>Hidden glove</h2>
                <p className="ss-about">{sel.hidden!.hint}</p>
                <button type="button" className="btn ss-btn ss-icon-btn" aria-label="Listen" onClick={() => speak(`Hidden glove. ${sel.hidden!.hint}`, tts)}>{ICONS.listen}</button>
                <span className="ss-hint-ico" aria-hidden>{hintIcon(sel)}</span>
              </aside>
              ) : (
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
                  : <button type="button" className="btn btn-primary ss-wide" aria-label={save.slaps < sel.price ? `Unlocks at ${sel.price} slaps. You need ${sel.price - save.slaps} more.` : `Get it. It unlocks at ${sel.price} slaps, and you keep your slaps.`} disabled={save.slaps < sel.price} onClick={() => buy(sel)}>{save.slaps < sel.price ? ICONS.padlock : ICONS.cart}{ICONS.coin}<Txt t={sel.price} /></button>}
                {!save.owned.includes(sel.id) && !sel.badge && !sel.hidden && (
                  <button type="button" className="btn ss-wide ss-coinbuy" aria-label={`Buy it now for ${coinPrice(sel)} Arcade Coins. You have ${aCoins}.`} onClick={() => coinBuy(sel)}>{ICONS.cart}{ICONS.acoin}<Txt t={coinPrice(sel)} /></button>
                )}
              </aside>
              )}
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
            {liveOn ? (<>
              {liveOn.game.byOofs ? <span className="ss-pill">First to {liveOn.game.goal}</span> : <span className="ss-pill ss-time">{fmt(hud?.time ?? liveOn.game.secs)}</span>}
              {liveOn.game.team ? <span className="ss-pill ss-live-pill">Team Oofs {(hud?.bumps ?? 0) + (hud?.peer ?? 0)}</span> : <>
                <span className="ss-pill ss-live-pill">You {hud?.bumps ?? 0}</span>
                <span className="ss-pill ss-live-peer">{liveOn.peer.name} {hud?.peer ?? 0}</span>
              </>}
            </>) : (<>
            {learn && askLeft > 0 && <span className="ss-pill ss-time" aria-label={`Next question in ${askLeft} seconds`}>{ICONS.question}{fmt(askLeft)}</span>}
            <span className="ss-pill">Oofs {hud?.bumps ?? 0}</span>
            {(hud?.row ?? 0) >= 2 && <span className="ss-pill ss-row" aria-label={`${hud?.row} Oofs in a row`}>{hud?.row} in a row</span>}
            <span key={tick} className="ss-pill ss-slaps ss-tickpop">{save.slaps.toLocaleString()} slaps</span>
            {save.arena === 'ring' && <span className="ss-pill">Bots left {hud?.left ?? arena.bots}</span>}
            </>)}
            <span className="ss-spacer" />
            {!liveOn && <button type="button" className="btn ss-btn ss-pause" aria-label="Pause" onPointerDown={(e) => { e.preventDefault(); pause(); }} disabled={phase !== 'play'}>{ICONS.pause}</button>}
          </header>
          {ink > 0 && <div className="ss-ink" aria-hidden><i /><i /><i /><i /></div>}
          <div className="ss-toasts" aria-live="polite">
            {toasts.map((t) => <div key={t.id} className={`ss-toast ss-toast-${t.kind}`}>{t.text}</div>)}
          </div>

          {phase === 'play' && hud?.cannon != null && (
            <>
              <div ref={stick} className="ss-stick ss-stick-aim" aria-label="Joystick: aim the cannon"
                onPointerDown={(e) => { stickId.current = e.pointerId; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); moveStick(e); }}
                onPointerMove={(e) => { if (stickId.current === e.pointerId) moveStick(e); }}
                onPointerUp={endStick} onPointerCancel={endStick} onLostPointerCapture={endStick}>
                <span className="ss-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
              </div>
              <div className="ss-power" role="meter" aria-label="Cannon power" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.cannon * 100)}>
                <span className="ss-power-ico" aria-hidden>{ICONS.bolt}</span>
                <span className="ss-power-bar"><i style={{ width: `${Math.round(hud.cannon * 100)}%` }} /></span>
              </div>
              <div className="ss-actions">
                <button type="button" className="ss-act ss-jump ss-exit" aria-label="Climb out of the cannon" onPointerDown={(e) => { e.preventDefault(); game.current?.leaveCannon(); }}>{ICONS.back}</button>
                <button type="button" className="ss-act ss-slap ss-fire" aria-label="Fire the cannon" onPointerDown={(e) => { e.preventDefault(); game.current?.fireCannon(); }}>{ICONS.fire}</button>
              </div>
            </>
          )}
          {phase === 'play' && hud?.cannon == null && (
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
                {!arena.forced && <button type="button" className="ss-act ss-loadout" aria-label="Switch gloves" aria-expanded={hotbar} onPointerDown={(e) => { e.preventDefault(); setHotbar((h) => !h); }}>{ICONS.glove}</button>}
              </div>
              {hotbar && !arena.forced && (
                <div className="ss-hotbar" role="group" aria-label="Your 3 gloves">
                  {three(save).map((id, i) => { const g = gloveById(id); return (
                    <button key={id} type="button" className={`ss-slot on${usedGlove.id === id ? ' cur' : ''}`} aria-label={`${g.name}${usedGlove.id === id ? ', on your hand' : ''}`} onPointerDown={(e) => { e.preventDefault(); swapTo(id); }}>{thumb(g)}<span>{i + 1}</span></button>
                  ); })}
                </div>
              )}
            </>
          )}

          {count !== null && <div className="ss-count" aria-live="assertive"><b key={count} className={count === 0 ? 'go' : ''}>{count === 0 ? 'START' : count}</b></div>}
          {phase === 'count' && liveOn && count === null && <div className="ss-count-wait" aria-hidden>Loading the arena</div>}

          {phase === 'roundEnd' && liveRes && liveOn && (
            <div className="ss-over">
              <div className="ss-panel" role="dialog" aria-label="Live game over">
                <h2>{liveRes.why === 'left' ? `${liveOn.peer.name} left the game` : liveOn.game.team ? 'Team game over!' : liveRes.me > liveRes.peer ? 'You win!' : liveRes.me < liveRes.peer ? `${liveOn.peer.name} wins!` : 'It is a tie!'}</h2>
                <div className="ss-score">
                  {liveOn.game.team ? <div><b>{liveRes.me + liveRes.peer}</b><span>team Oofs</span></div> : null}
                  <div><b>{liveRes.me}</b><span>your Oofs</span></div>
                  <div><b>{liveRes.peer}</b><span>{liveOn.peer.name}</span></div>
                </div>
                <div className="ss-panel-actions">
                  <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Listen" onClick={() => speak(liveRes.why === 'left' ? `${liveOn.peer.name} left the game.` : `You got ${liveRes.me} Oofs. ${liveOn.peer.name} got ${liveRes.peer}.`, tts)}>{ICONS.listen}</button>
                  <button type="button" className="btn btn-primary btn-lg ss-icon-btn" aria-label="Back to the Live screen" onClick={() => { toLobby(); setTab('live'); }}>{ICONS.home}</button>
                </div>
              </div>
            </div>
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

          {phase === 'roundEnd' && result && !liveOn && !asking && (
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

      {news && !playing && (
        <div className="ss-over ss-over-top">
          <div className="ss-panel ss-news" role="dialog" aria-label="New gloves added">
            <span className="ss-news-tag">Update</span>
            <h2>NEW GLOVES ADDED</h2>
            <p>237 more new gloves are here, all in the shop! That makes {GLOVES.length} gloves in all.</p>
            <div className="ss-news-row" aria-hidden>
              {GLOVES.slice(-237).filter((_, i) => i % 40 === 0).slice(0, 6).map((g) => thumbs[g.id] ? <img key={g.id} src={thumbs[g.id]} alt="" draggable={false} /> : <span key={g.id} className="ss-news-wait" />)}
              <span className="ss-news-q">{ICONS.question}</span>
            </div>
            <div className="ss-panel-actions">
              <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Listen" onClick={() => speak(newsLine, tts)}>{ICONS.listen}</button>
              <button type="button" className="btn btn-lg ss-icon-btn" aria-label="See the gloves" onClick={() => closeNews(true)}>{ICONS.glove}</button>
              <button type="button" className="btn btn-primary btn-lg ss-icon-btn" aria-label="Got it" onClick={() => closeNews()}>{ICONS.check}</button>
            </div>
          </div>
        </div>
      )}
      {shop && !playing && (
        <div className="ss-over ss-over-top" onClick={(e) => { if (e.target === e.currentTarget) setShop(false); }}>
          <div className="ss-panel ss-cshop" role="dialog" aria-label="Coin Shop">
            <h2>{ICONS.acoin} Coin Shop</h2>
            <p>Turn your bank money into Arcade Coins, then buy any shop glove right away.</p>
            <div className="ss-cshop-have">
              <span>{ICONS.bank}<b>{formatMoney(bank)}</b><small>your bank</small></span>
              <span>{ICONS.acoin}<b>{aCoins.toLocaleString()}</b><small>your coins</small></span>
            </div>
            <div className="ss-packs">
              {COIN_PACKS.map((n) => { const c = packPriceCents(n); return (
                <button key={n} type="button" className="btn ss-pack" disabled={bank < c} aria-label={`Buy ${n} coins for ${formatMoney(c)}`} onClick={() => buyPack(n)}>
                  <span className="ss-pack-n">{ICONS.acoin}<b>{n}</b></span><span className="ss-pack-cost">{formatMoney(c)}</span>
                </button>); })}
            </div>
            <div className="ss-panel-actions">
              <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Listen" onClick={() => speak(`Coin Shop. Your bank has ${formatMoney(bank)}, and you have ${aCoins} Arcade Coins. Buy coins with your bank money, then buy any shop glove right away. Your coins work in every arcade game.`, tts)}>{ICONS.listen}</button>
              <button type="button" className="btn btn-primary btn-lg ss-icon-btn" aria-label="Done" onClick={() => setShop(false)}>{ICONS.check}</button>
            </div>
          </div>
        </div>
      )}
      {(hosting || joining) && !liveOn && (
        <div className="ss-over ss-over-top">
          <div className="ss-panel" role="dialog" aria-label={hosting ? 'Waiting for a friend' : 'Joining'}>
            <h2>{hosting ? 'Waiting for a friend to join' : `Joining ${joining!.host}'s game`}</h2>
            <p>{liveWords((hosting ?? joining)!)}</p>
            <div className="ss-wait-dots" aria-hidden><i /><i /><i /></div>
            <div className="ss-panel-actions">
              <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Stop" onClick={() => endLive()}>{ICONS.close}</button>
            </div>
          </div>
        </div>
      )}
      {joinPick && !joining && !liveOn && (
        <div className="ss-over ss-over-top">
          <div className="ss-panel" role="dialog" aria-label={`Join ${joinPick.host}'s game?`}>
            <h2>Join {joinPick.host}'s game?</h2>
            <p>{liveWords(joinPick)}</p>
            <div className="ss-panel-actions">
              <button type="button" className="btn btn-lg ss-icon-btn" aria-label="Listen" onClick={() => speak(`Join ${joinPick.host}'s game? ${liveWords(joinPick)}`, tts)}>{ICONS.listen}</button>
              <button type="button" className="btn btn-lg ss-icon-btn" aria-label="No" onClick={() => setJoinPick(null)}>{ICONS.close}</button>
              <button type="button" className="btn btn-primary btn-lg ss-icon-btn" aria-label="Join" onClick={() => join(joinPick)}>{ICONS.check}</button>
            </div>
          </div>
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
