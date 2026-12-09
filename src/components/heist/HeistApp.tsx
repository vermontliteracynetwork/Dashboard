// Holiday Heist (Build Queue 897): the quest's one home, the Case File, with its 5 tabs (Case, Map, Calendar,
// Inventory, Side Quests), plus the story screen and the pop-ups. `preview` is the teacher's test run (local only).
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import { NATIVE_GAME_CARDS } from '../../lib/nativeGames';
import { useMusicTracks } from '../../lib/musicLibrary';
import { loadLayout, widgetDef } from '../../lib/desktop';
import MusicPicker from '../MusicPicker';
import {
  CASES, CHARS, CHESTS, CONTINENTS, COUNTRIES, DAILIES, ENDING, ENDING_BORK, ENDING_BRAIN, FLAG, HELPER_TEXT, ITEMS, LETTER_DAYS,
  PUZZLES, REVEAL, SPR, STICKERS, STOPS, SUSPECTS, TOYS, WRONG_GUESS, dailyFor, placeOf,
} from '../../lib/heist/data';
import {
  ALL_TASKS, appOf, begin, buyLetter, canPlayDaily, choicesOf, choose, chestReady, completeTask, continentsVisited, dayState,
  dailiesDone, detailOf, finish, gateDone, hasLetter, hear, heardOf, isClosed, isPlayer, isDone, isExternal, labelOf, land, letterOf, lettersEarned,
  makeGuess, missedDays, newProgress, openChest, settle, shownItem, solveDaily, solvePuzzle, spin, spinsLeft, statusLine, streakOf,
  suspectsCleared, syncDashboard, takeHint, targetOf, taskReady, teamOf, titleOf, usePass, wrongTry,
} from '../../lib/heist/state';
import { useHeistSession } from '../../lib/heist/events';
import type { CharId, HeistProgress, ItemId, Line, StopId, Task } from '../../lib/heist/types';
import { directionTo, dotOf } from '../../lib/heist/map';
import { heistSettings, hs, loop, setHeistSettings } from '../../lib/heist/sounds';
import { sayLine, sayPlain, stopLine } from '../../lib/heist/voice';
import Story, { type TalkMode, type UseMode } from './Story';
import Puzzle from './Puzzle';
import WorldMap, { FlagChip } from './WorldMap';
import { Errands, Gym, SecretFiles, Slots, Toys } from './Side';
import { CandyBar, Fx, Listen, Modal, Px } from './ui';
import './heist.css';

type Tab = 'case' | 'map' | 'calendar' | 'items' | 'side';
const TABS: { id: Tab; label: string; pic: string }[] = [
  { id: 'case', label: 'Case', pic: '/heist/deco/trinket_01_red_bauble.png' },
  { id: 'map', label: 'Map', pic: '/heist/deco/trinket_02_green_bauble.png' },
  { id: 'calendar', label: 'Calendar', pic: '/heist/deco/trinket_03_gold_bauble.png' },
  { id: 'items', label: 'Inventory', pic: '/heist/deco/trinket_04_frost_bauble.png' },
  { id: 'side', label: 'Side Quests', pic: '/heist/deco/trinket_10_gift_red.png' },
];
interface StoryState { lines: Line[]; stop?: StopId; bg?: Parameters<typeof Story>[0]['bg']; cast?: CharId[]; talk?: string; use?: string; then?: () => void; title?: string }
type Pop =
  | { k: 'puzzle'; id: string; daily?: string } | { k: 'postcard'; code: string; then?: () => void } | { k: 'item'; id: ItemId } | { k: 'chest'; at: number }
  | { k: 'daily-done'; date: string } | { k: 'slots' } | { k: 'errands' } | { k: 'gym' } | { k: 'toys' } | { k: 'secret' } | { k: 'passport' }
  | { k: 'reward' } | { k: 'wyg'; list: string[] } | { k: 'settings' } | { k: 'maptask'; id: string } | { k: 'music' } | { k: 'where'; text: string; go?: string };
const ROUTE_NAME: Record<string, string> = { '/student/alchemy': 'Alchemy', '/student/cinema': 'Cinema', '/student/games': 'the Arcade' };

export default function HeistApp({ preview = false, onExit }: { preview?: boolean; onExit?: () => void }) {
  const navigate = useNavigate();
  const S = useHeistSession(preview);
  const cfg = S.cfg;
  const tracks = useMusicTracks();
  const videos = useStore((s) => s.cinemaVideos);
  const p: HeistProgress = S.p ?? newProgress();
  const pRef = useRef(p); pRef.current = p;
  const save = (n: HeistProgress) => { pRef.current = n; S.save(n); };
  const update = (f: (x: HeistProgress) => HeistProgress) => save(f(pRef.current));
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const closed = isClosed(cfg, now);
  const [tab, setTab] = useState<Tab>(p.pending ? 'map' : 'case');
  const [story, setStory] = useState<StoryState | null>(null);
  const [pop, setPop] = useState<Pop | null>(null);
  const [fx, setFx] = useState<'' | 'fireworks' | 'cane'>('');
  const [toast, setToast] = useState('');
  const [, force] = useState(0);
  const names = {
    game: (g: string) => g, song: (id: string) => tracks.find((t) => t.id === id)?.title ?? 'the new song', video: (id: string) => videos.find((v) => v.id === id)?.title ?? 'the video',
    app: (r: string) => ROUTE_NAME[r] ?? widgetDef(r)?.name ?? r,
  };
  const flash = (t: string) => { setToast(t); window.setTimeout(() => setToast(''), 2600); };

  // ---- on open: settle the streak, check the dashboard, play the intro or the "While you were gone" box
  useEffect(() => {
    let n = settle(pRef.current, cfg, today);
    if (!preview && S.sid) n = syncDashboard(n, cfg, loadLayout(S.sid).widgets.map((w) => w.key));
    if (n !== pRef.current) save(n);
    if (!n.started) {
      if (closed) return;
      hs('sleigh-bells');
      setStory({ lines: STOPS.np.intro, stop: 'np', then: () => update((x) => begin(x)) });
    } else if (n.wyg.length) { hs('festive-confirm'); setPop({ k: 'wyg', list: n.wyg }); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopLine(), []);
  // the quiet case-board fire (off unless the student turns it on)
  useEffect(() => (heistSettings().fire && tab === 'case' && !story ? loop('fire-crackle', 0.2) : undefined), [tab, story]);
  // Antarctica's wind
  useEffect(() => (p.stop === 'aq' && !story ? loop('windloopcalm', 0.25) : undefined), [p.stop, story]);

  // ---- a task's "after" lines play once, whether it ticked off here or in another app
  useEffect(() => {
    if (story || pop || !p.started) return;
    const playedList = heardOf(p, '__after');
    const due = Object.keys(p.tasks).filter((id) => p.tasks[id].done && ALL_TASKS[id]?.task.after && !playedList.includes(id));
    if (!due.length) return;
    const lines = due.flatMap((id) => ALL_TASKS[id].task.after ?? []);
    const stopOf = ALL_TASKS[due[0]].stop;
    update((x) => due.reduce((acc, id) => hear(acc, '__after', id), x));
    setStory({ lines, stop: stopOf });
  }, [p, story, pop]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the finale: after talking to Rudolph, the ending plays and the reward screen opens
  useEffect(() => {
    if (story || pop || p.finished || !isDone(p, 'st-rudolph')) return;
    setStory({ lines: [...ENDING, ...(p.bork > p.brain ? ENDING_BORK : ENDING_BRAIN)], stop: 'stable', cast: ['yoga', 'azalea', 'santa', 'rudolph', 'chief'], then: () => { hs('music-box'); update((x) => finish(x)); setFx('fireworks'); setPop({ k: 'reward' }); } });
  }, [p, story, pop]);

  const stop = STOPS[p.stop];
  const cast = (s: StopId) => STOPS[s].cast;

  // ---------------------------------------------------------------- tasks
  const goExternal = (t: Task) => {
    const o = cfg.tasks[t.id] ?? {};
    if (preview) { update((x) => completeTask(x, t.id, new Date().toISOString(), 'teacher')); flash('Preview: marked done.'); return; }
    const gameRoute = (g?: string) => NATIVE_GAME_CARDS.find((c) => c.title === g)?.route ?? '/student/games';
    if (t.kind === 'questions' || t.kind === 'game') return navigate(gameRoute(o.game));
    if (t.kind === 'time') return navigate(appOf(t, cfg) || '/student/home');
    if (t.kind === 'video') return navigate('/student/cinema');
    if (t.kind === 'ecard') return navigate('/student/ecards');
    if (t.kind === 'song') return setPop({ k: 'music' });
    if (t.kind === 'hidden') return t.hidden === 'paw' ? setPop({ k: 'music' }) : setPop({ k: 'where', text: 'Something is hidden somewhere on your dashboard. Go look around, then tap it!', go: '/student/home' });
    if (t.kind === 'app') return setPop({ k: 'where', text: `On your dashboard, tap Edit, then add ${names.app(appOf(t, cfg))} from the shelf.`, go: '/student/home' });
  };
  const openTask = (t: Task) => {
    if (closed) return flash('The quest is closed.');
    hs('festive-click', 0.6);
    if (t.kind === 'puzzle' && t.puzzle) return setPop({ k: 'puzzle', id: t.puzzle });
    if (t.kind === 'talk') return setStory({ lines: [], stop: p.stop, talk: t.id });
    if (t.kind === 'use') return setStory({ lines: [], stop: p.stop, use: t.id });
    if (t.kind === 'map') { if (t.map) sayLine(t.map.say, 'azalea', { force: true }); return setPop({ k: 'maptask', id: t.id }); }
    if (isExternal(t)) return goExternal(t);
  };

  const talkMode = (id: string): TalkMode | undefined => {
    const t = ALL_TASKS[id]?.task; if (!t?.talk) return undefined;
    return { talk: t.talk, heard: heardOf(p, id), shown: shownItem(p, id), done: isDone(p, id), onHear: (k) => update((x) => hear(x, id, k)), onShow: () => update((x) => hear(x, id, '__item')) };
  };
  const useMode = (id: string): UseMode | undefined => {
    const t = ALL_TASKS[id]?.task; if (!t?.use) return undefined;
    return { use: t.use, onUsed: () => update((x) => completeTask(x, id)) };
  };

  // ---------------------------------------------------------------- puzzles
  const solved = (pid: string, daily?: string) => {
    setPop(null);
    if (daily) { update((x) => solveDaily(x, daily)); hs('gifttada'); setPop({ k: 'daily-done', date: daily }); return; }
    if (pid === 'st-guess') return;
    update((x) => solvePuzzle(x, pid));
  };
  const onGuess = (who: CharId) => {
    setPop(null);
    update((x) => makeGuess(x, who));
    const lines = [...(who === 'rudolph' ? [{ who: 'azalea', text: 'Rudolph. I knew it. Let us see if you are right.' } as Line] : WRONG_GUESS[who] ?? []), ...REVEAL];
    setStory({ lines, stop: 'stable', cast: ['yoga', 'azalea', 'rudolph'] });
  };

  // ---------------------------------------------------------------- flights
  const pendingTo = p.pending?.to;
  const [flight, setFlight] = useState<{ from: string; to: string } | null>(null);
  const flyTo = () => {
    if (!p.pending) return;
    hs('sleigh-bells-2');
    const from = placeOf(p.stop), to = placeOf(p.pending.to);
    sayPlain(`Flying from ${COUNTRIES[from]?.name ?? 'here'} to ${p.pending.to === 'stable' ? 'the North Pole' : COUNTRIES[to]?.name}!`);
    setFlight({ from, to });
  };
  const landed = () => {
    setFlight(null);
    const r = land(pRef.current);
    save(r.p);
    hs('box-open');
    const playStory = () => {
      if (r.endedCases.length) { hs('jinglevictory'); setFx('fireworks'); }
      setStory({ lines: r.story, stop: r.p.stop, then: () => setTab('case') });
    };
    const code = placeOf(r.p.stop);
    if (r.p.stop !== 'stable' && COUNTRIES[code]) setPop({ k: 'postcard', code, then: playStory }); else playStory();
  };
  const tapMap = (code: string | null) => {
    if (!code) return;
    hs('glass-bauble-ting', 0.6);
    const c = COUNTRIES[code];
    if (!pendingTo) { if (c) sayPlain(c.name); setToast(c ? c.name : ''); window.setTimeout(() => setToast(''), 1600); return; }
    const want = placeOf(pendingTo);
    if (code === want) return flyTo();
    hs('snowball-throw', 0.6); setFx('');
    const hint = `Not there! Try ${directionTo(dotOf(code), dotOf(want))}.`;
    sayLine(hint, 'azalea', { force: true }); flash(`${c?.name ?? 'That place'}. ${hint}`);
  };

  // ---------------------------------------------------------------- dailies
  const playDaily = (date: string) => {
    const d = dailyFor(date); if (!d) return;
    if (closed) return flash('The quest is closed.');
    hs('festive-click', 0.6);
    if (d.free) { setStory({ lines: d.story, bg: 'agency', cast: ['yoga', 'azalea', 'santa'], then: () => setPop({ k: 'slots' }) }); return; }
    if (!canPlayDaily(p, date, today)) return;
    setStory({ lines: d.story, bg: 'agency', cast: ['yoga', 'azalea'], title: d.title, then: () => d.puzzle && setPop({ k: 'puzzle', id: d.puzzle, daily: date }) });
  };

  // ---------------------------------------------------------------- render pieces
  const streak = streakOf(p, cfg, today);
  const gate = stop.tasks.filter((t) => !t.optional);
  const doneCount = gate.filter((t) => isDone(p, t.id)).length;
  const header = (
    <header className="hh-top">
      <button type="button" className="hh-back" onClick={() => { stopLine(); hs('festive-click', 0.5); if (onExit) onExit(); else navigate('/student/home'); }} aria-label="Back to the dashboard">‹</button>
      <h1 className="hh-logo">HOLIDAY HEIST{preview ? ' (preview)' : ''}</h1>
      <span className="hh-tokens" aria-label={`${p.hints} hint tokens`}><Px src="/heist/items/item_hint_token.png" size={26} /> {p.hints}</span>
      <button type="button" className="hh-round" onClick={() => setPop({ k: 'settings' })} aria-label="Sound settings">♪</button>
      <Listen text={readTab()} label="Read this page" className="hh-round" />
    </header>
  );
  function readTab(): string {
    if (tab === 'case') return `Case ${Math.min(6, stop.caseNo)}. ${stop.title}. ${gate.map((t) => `${labelOf(t, cfg)}${isDone(p, t.id) ? ', done' : ''}`).join('. ')}.`;
    if (tab === 'calendar') return `The daily calendar. ${statusLine(p, cfg, now)}. Your streak is ${streak} days.`;
    if (tab === 'items') return `Your items: ${p.items.map((i) => ITEMS[i].name).join(', ') || 'none yet'}.`;
    if (tab === 'side') return 'Side quests: Snack Slots, Azalea\'s Errands, the Geography Gym, the Lost Toys and the Secret Files.';
    return pendingTo ? flightPrompt() : 'The world map. Tap any country to hear its name.';
  }
  function flightPrompt(): string {
    if (!pendingTo) return '';
    if (pendingTo === 'stable') return 'Tap the North Pole star at the top of the map.';
    if (pendingTo === 'aq') return 'Tap Antarctica, the ice at the bottom of the map.';
    const c = COUNTRIES[pendingTo];
    const cs = STOPS[pendingTo].caseNo;
    if (cs <= 2) return `Fly to ${c.name}, in ${CONTINENTS[c.continent]}. Tap it on the map.`;
    if (cs <= 4) return `Fly to ${c.name}. Tap it on the map.`;
    return `Fly to the country with this flag: ${c.name}. Tap it on the map.`;
  }

  const caseTab = () => {
    const choices = choicesOf(p);
    const cleared = suspectsCleared(p);
    const needsLetters = p.stop === 'aq' && !LETTER_DAYS.every((d) => hasLetter(p, d));
    return (
      <div className="hh-case">
        <section className="hh-postcard-mini">
          {p.stop === 'stable' || p.stop === 'np' ? <Px src="/heist/deco/decor_11_star.png" size={40} /> : <img src={FLAG(p.stop)} alt="" className="hh-flag" />}
          <div><small>Case {Math.min(6, stop.caseNo)}{stop.caseNo <= 6 ? `: ${CASES[stop.caseNo - 1].title}` : ': The finale'}</small><h2>{stop.title}</h2></div>
          <button type="button" className="hh-btn ghost small" onClick={() => setStory({ lines: stop.intro, stop: p.stop })}>Replay story</button>
        </section>
        {p.finished ? (
          <section className="hh-panel hh-trophy">
            <h3 className="hh-knit-title">Case closed!</h3>
            <p>Title: <b>{titleOf(p)}</b>. {teamOf(p)}: {p.bork} Bork Points and {p.brain} Big Brain Points.</p>
            <button type="button" className="hh-btn go" onClick={() => setPop({ k: 'reward' })}>See my reward</button>
          </section>
        ) : (
          <section className="hh-panel">
            <div className="hh-gate-head"><h3>To do here</h3><span>{doneCount} of {gate.length}</span></div>
            <CandyBar value={doneCount} max={gate.length} label="Tasks done at this stop" />
            <ul className="hh-gate">
              {stop.tasks.filter((t) => !t.optional).map((t) => {
                const done = isDone(p, t.id), ready = taskReady(p, t);
                const prog = p.tasks[t.id]?.prog ?? 0, target = targetOf(t, cfg);
                const det = detailOf(t, cfg, names);
                return (
                  <li key={t.id} className={`${done ? 'done' : ''}${ready ? '' : ' locked'}`}>
                    <span className="hh-check">{done ? '✓' : ''}</span>
                    <div className="hh-gate-text"><b>{labelOf(t, cfg)}</b><small>{ready ? det : 'Finish the task above first.'}</small>
                      {!done && target > 1 && <CandyBar value={t.kind === 'time' ? Math.floor(prog / 60) : prog} max={t.kind === 'time' ? target / 60 : target} label={labelOf(t, cfg)} />}
                    </div>
                    <Listen text={`${labelOf(t, cfg)}. ${det}`} />
                    {!done && ready && !closed && <button type="button" className="hh-btn go small" onClick={() => openTask(t)}>{preview && isExternal(t) ? 'Pretend done' : 'Go'}</button>}
                  </li>
                );
              })}
            </ul>
            {needsLetters && (
              <p className="hh-need">The Master Password needs all 21 letters. You have {lettersEarned(p)}. <button type="button" className="hh-btn small" onClick={() => setTab('calendar')}>Open the calendar</button></p>
            )}
            <p className="hh-azalea-tip"><Px src={CHARS.azalea.pic} size={30} /> {stop.azaleaTip}<Listen text={stop.azaleaTip} /></p>
          </section>
        )}
        {!p.finished && gateDone(p) && !p.pending && choices.length > 0 && (
          <section className="hh-choices">
            <h3 className="hh-knit-title">Choose your next stop!</h3>
            <div className="hh-choice-row">
              {choices.map((c) => (
                <button key={c.id} type="button" className={`hh-choice${c.detour ? ' detour' : ''}${c.secret ? ' secret' : ''}`} disabled={closed}
                  onClick={() => { hs('festive-confirm'); stopLine(); update((x) => choose(x, c)); if (c.say) setStory({ lines: c.say, stop: p.stop, then: () => setTab('map') }); else setTab('map'); }}>
                  <Px src={c.pic} size={64} />
                  <span>{c.label}</span>
                  <small>{c.points === 'bork' ? 'Yoga picks this' : 'Azalea picks this'}</small>
                  <Listen text={c.label} />
                </button>
              ))}
            </div>
          </section>
        )}
        <section className="hh-panel hh-board">
          <h3>Azalea's evidence board</h3>
          <div className="hh-suspects">
            {SUSPECTS.map((s) => <span key={s} className={`hh-suspect${cleared.includes(s) ? ' x' : ''}`}><Px src={CHARS[s].pic} size={48} /><small>{CHARS[s].name}</small></span>)}
            {p.finished && <span className="hh-suspect caught"><Px src={CHARS.rudolph.pic} size={56} /><small>Rudolph</small></span>}
          </div>
          <div className="hh-stickers">{p.stickers.map((s) => { const d = STICKERS.find((x) => x.id === s); return d ? <span key={s} title={d.name}><Px src={d.pic} size={32} /></span> : null; })}</div>
        </section>
      </div>
    );
  };

  const [labels, setLabels] = useState(false);
  const [grid, setGrid] = useState(false);
  const [zoom, setZoom] = useState(false);
  const mapTab = () => {
    const easy = pendingTo ? STOPS[pendingTo].caseNo <= 2 : true;
    const showFlag = pendingTo && STOPS[pendingTo].caseNo >= 5 && pendingTo !== 'aq' && pendingTo !== 'stable';
    return (
      <div className="hh-maptab">
        {pendingTo && (
          <div className="hh-flight-ask">
            {showFlag && <img src={FLAG(pendingTo)} alt="The flag to find" className="hh-bigflag" />}
            <p>{flightPrompt()}</p><Listen text={flightPrompt()} />
          </div>
        )}
        <WorldMap route={p.route.map(placeOf)} here={placeOf(p.stop)} labels={labels || (!!pendingTo && easy)} grid={grid} zoom={zoom}
          marks={p.postcards.filter((c) => c !== 'np')} onCountry={(c) => tapMap(c)} flight={flight ? { ...flight, onLanded: landed } : null} />
        <div className="hh-map-tools">
          <button type="button" className={`hh-btn small${labels ? ' on' : ''}`} onClick={() => setLabels((v) => !v)}>Labels</button>
          <button type="button" className={`hh-btn small${grid ? ' on' : ''}`} onClick={() => setGrid((v) => !v)}>Grid</button>
          <button type="button" className={`hh-btn small${zoom ? ' on' : ''}`} onClick={() => setZoom((v) => !v)}>{zoom ? 'Zoom out' : 'Zoom in'}</button>
          <button type="button" className="hh-btn small" onClick={() => setPop({ k: 'passport' })}>Passport</button>
          <span className="hh-soft">Map pieces: {Math.max(0, continentsVisited(p).length - 1)}</span>
        </div>
      </div>
    );
  };

  const calendarTab = () => {
    const done = dailiesDone(p);
    const missed = missedDays(p, today);
    return (
      <div className="hh-cal">
        <section className="hh-chests">
          {CHESTS.map((c) => { const ready = chestReady(p, c.at), open = p.chests.includes(c.at); return (
            <button key={c.at} type="button" className={`hh-chest${ready ? ' ready' : ''}${open ? ' open' : ''}`} onClick={() => { if (ready) { hs('gift-reveal'); update((x) => openChest(x, c.at)); setPop({ k: 'chest', at: c.at }); } else sayPlain(`${c.at} dailies: ${c.prize}`); }}>
              <Px src={open ? '/heist/deco/trinket_11_gift_green.png' : '/heist/deco/trinket_10_gift_red.png'} size={40} /><small>{c.at}</small>
            </button>
          ); })}
          <CandyBar value={done} max={27} label="Dailies done" />
        </section>
        <div className="hh-row"><span className="hh-pill">Streak: {streak} day{streak === 1 ? '' : 's'}</span><span className="hh-pill">Streak freezes: {p.freezes}</span><span className="hh-pill">Letters: {lettersEarned(p)} of 21</span>{missed.length > 0 && <span className="hh-pill warn">{missed.length} missed day{missed.length === 1 ? '' : 's'} waiting</span>}</div>
        <div className="hh-advent">
          {['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'].map((d) => <span key={d} className="hh-dow">{d}</span>)}
          {DAILIES.map((d) => {
            const st = dayState(p, d.date, today);
            const day = Number(d.date.slice(8));
            return (
              <button key={d.date} type="button" className={`hh-day ${st}`} disabled={st === 'locked'} onClick={() => playDaily(d.date)}
                aria-label={`${new Date(`${d.date}T12:00:00`).toLocaleDateString([], { month: 'long', day: 'numeric' })}: ${st === 'done' ? 'done' : st === 'today' ? "today's challenge" : st === 'missed' ? 'missed, play it now' : st === 'free' ? 'Christmas, a free day' : 'locked'}`}>
                <b>{day}</b>
                {st === 'done' && <span className="hh-day-ic ok">✓</span>}
                {st === 'free' && <Px src="/heist/deco/trinket_15_snowflake.png" size={22} />}
                {st === 'locked' && d.free && <Px src="/heist/deco/trinket_15_snowflake.png" size={22} />}
                {st === 'today' && <span className="hh-day-ic">Play</span>}
                {st === 'missed' && <span className="hh-day-ic">Catch up</span>}
              </button>
            );
          })}
        </div>
        <p className="hh-soft">Every daily gives a Master Password letter (from December 8 to 29), a helper, and a Snack Slots spin. Missed days stay open until January 4.</p>
      </div>
    );
  };

  const itemsTab = () => (
    <div className="hh-inv">
      <div className="hh-inv-grid">
        {p.items.map((i) => <button key={i} type="button" className={`hh-inv-slot${p.newItems.includes(i) ? ' new' : ''}`} onClick={() => { hs('festive-click', 0.6); setPop({ k: 'item', id: i }); if (p.newItems.includes(i)) update((x) => ({ ...x, newItems: x.newItems.filter((n) => n !== i) })); }} aria-label={ITEMS[i].name}><Px src={ITEMS[i].pic} size={48} /><small>{ITEMS[i].name}</small></button>)}
        {Array.from({ length: Math.max(0, 12 - p.items.length) }, (_, k) => <span key={k} className="hh-inv-slot empty" />)}
      </div>
      <div className="hh-row">
        <span className="hh-pill"><Px src="/heist/items/item_hint_token.png" size={22} /> {p.hints} hint tokens</span>
        <span className="hh-pill">{p.freeHints} bonus clues</span>
        <span className="hh-pill">{p.passes} Puzzle Passes</span>
        <span className="hh-pill">{p.freezes} streak freezes</span>
      </div>
      {p.items.includes('scroll') && (
        <section className="hh-panel">
          <h3>Password Scroll</h3>
          <div className="hh-scroll">{LETTER_DAYS.map((d) => <span key={d} className={hasLetter(p, d) ? 'set' : ''}>{hasLetter(p, d) ? letterOf(d) : ''}</span>)}</div>
        </section>
      )}
    </div>
  );

  const sideTab = () => (
    <div className="hh-side">
      {[
        { k: 'slots' as const, title: "Yoga's Snack Slots", note: `${spinsLeft(p, cfg)} spins left`, pic: '/heist/slots/cur_gold_coin.png' },
        { k: 'errands' as const, title: "Azalea's Errands", note: 'Hint tokens every week', pic: SPR('azalea') },
        { k: 'gym' as const, title: 'Geography Gym', note: `${p.gym.stickers.length} of 7 continent stickers`, pic: '/heist/items/item_map_piece.png' },
        { k: 'toys' as const, title: 'The Lost Toys', note: `${p.toys.length} of 15 found`, pic: TOYS.telephone.pic },
        { k: 'secret' as const, title: 'Secret Files', note: 'A sealed envelope', pic: '/heist/items/item_password_scroll.png' },
      ].map((c) => (
        <button key={c.k} type="button" className="hh-side-card" onClick={() => { hs('festive-click', 0.6); setPop({ k: c.k }); }}>
          <Px src={c.pic} size={48} /><b>{c.title}</b><small>{c.note}</small>
        </button>
      ))}
    </div>
  );

  // ---------------------------------------------------------------- pop-ups
  const popup = () => {
    if (!pop) return null;
    const close = () => setPop(null);
    switch (pop.k) {
      case 'puzzle': {
        const def = PUZZLES[pop.id]; if (!def) return null;
        return <Puzzle def={def} p={p} onClose={close} onSolved={() => solved(pop.id, pop.daily)} onWrong={() => update((x) => wrongTry(x, pop.id))}
          onHint={() => { const r = takeHint(pRef.current, pop.id); if (r.ok) save(r.p); else flash('No hint tokens. Earn more in Side Quests.'); return r.ok; }}
          onPass={() => { if (pop.daily) { update((x) => solveDaily({ ...x, passes: x.passes - 1 }, pop.daily!)); setPop({ k: 'daily-done', date: pop.daily }); } else { update((x) => usePass(x, pop.id)); close(); } }}
          onBuyLetter={(d) => update((x) => buyLetter(x, d))} onGuess={onGuess} onCalendar={() => { close(); setTab('calendar'); }} />;
      }
      case 'daily-done': {
        const d = dailyFor(pop.date)!;
        const letter = d.letter !== undefined ? letterOf(pop.date) : '';
        return (
          <Modal title="Daily solved!" onClose={close} listen={`${letter ? `You earned the letter ${letter}. ` : ''}${d.helper ? `You got ${HELPER_TEXT[d.helper]}. ` : ''}And a Snack Slots spin!`}>
            <Fx name="fireworks" size={120} />
            {letter && <p className="hh-big-say">Password letter: <b className="hh-letter">{letter}</b></p>}
            {d.helper && <p>Helper: {HELPER_TEXT[d.helper]}</p>}
            {d.bonus === 'badge' && <p>You earned the final badge!</p>}
            <p>You earned a Snack Slots spin!</p>
            <div className="hh-row center"><button type="button" className="hh-btn go big" onClick={() => setPop({ k: 'slots' })}>Spin Snack Slots</button><button type="button" className="hh-btn ghost" onClick={close}>Later</button></div>
          </Modal>
        );
      }
      case 'postcard': {
        const c = COUNTRIES[pop.code];
        const text = `${c.name}. Capital: ${c.capital}. Continent: ${CONTINENTS[c.continent]}. Hello: ${c.hello}. Food: ${c.food}. Fun fact: ${c.fun} At Christmas: ${c.christmas}`;
        return (
          <Modal title="Postcard" onClose={() => { close(); pop.then?.(); }} className="hh-postcard" listen={text}>
            <div className="hh-pc">
              <div className="hh-pc-front"><img src={c.flag} alt={`${c.name} flag`} className="hh-bigflag" /><h3>{c.name}</h3><span className="hh-stamp">{CONTINENTS[c.continent]}</span></div>
              <dl>
                <dt>Capital</dt><dd>{c.capital}</dd>
                <dt>Hello</dt><dd>{c.hello} {c.helloSay && <button type="button" className="hh-listen" aria-label="Hear hello" onClick={() => sayLine(c.helloSay!, 'narrator', { force: true, fr: c.helloLang?.startsWith('fr') })}>🔊</button>}</dd>
                <dt>Food</dt><dd>{c.food}</dd>
                <dt>Fun fact</dt><dd>{c.fun}</dd>
                <dt>At Christmas</dt><dd>{c.christmas}</dd>
              </dl>
            </div>
            <button type="button" className="hh-btn go big" onClick={() => { close(); pop.then?.(); }}>Let's go</button>
          </Modal>
        );
      }
      case 'item': {
        const it = ITEMS[pop.id];
        return <Modal title={it.name} onClose={close} listen={`${it.name}. ${it.desc} ${it.use}`}><div className="hh-item-big"><Px src={it.pic} size={128} /><p>{it.desc}</p><p className="hh-soft">{it.use}</p></div></Modal>;
      }
      case 'chest': {
        const c = CHESTS.find((x) => x.at === pop.at)!;
        return <Modal title={`${c.at} dailies chest`} onClose={close} listen={c.prize}><Fx name="fireworks" size={120} /><p className="hh-big-say">{c.prize}</p>{c.toy && <Px src={TOYS[c.toy].pic} size={72} />}{c.reward && <p>{cfg.reward || 'Your teacher will tell you about this reward!'}</p>}</Modal>;
      }
      case 'slots': return <Slots p={p} cfg={cfg} closed={closed} onClose={close} onSpin={() => { const r = spin(pRef.current, cfg); if (!r) return null; save(r.p); return { reels: r.reels, prize: r.prize }; }} />;
      case 'errands': return <Errands p={p} cfg={cfg} onClose={close} names={names} onGo={(kind, game) => {
        if (preview) return flash('Preview: errands tick off from the real apps.');
        if (kind === 'questions' || kind === 'game') return navigate(NATIVE_GAME_CARDS.find((c) => c.title === game)?.route ?? '/student/games');
        if (kind === 'labdays') return navigate('/student/alchemy');
        if (kind === 'video') return navigate('/student/cinema');
        if (kind === 'song') return setPop({ k: 'music' });
        if (kind === 'app') return navigate('/student/home');
      }} />;
      case 'gym': return <Gym p={p} update={update} onClose={close} />;
      case 'toys': return <Toys p={p} onClose={close} />;
      case 'secret': return <SecretFiles onClose={close} />;
      case 'music': return <div className="hh-music-wrap"><MusicPicker onClose={close} /></div>;
      case 'where': return <Modal title="Where to look" onClose={close} listen={pop.text}><p className="hh-big-say">{pop.text}</p>{pop.go && <button type="button" className="hh-btn go big" onClick={() => navigate(pop.go!)}>Go to my dashboard</button>}</Modal>;
      case 'wyg': return (
        <Modal title="While you were gone..." onClose={() => { update((x) => ({ ...x, wyg: [] })); close(); }} listen={`While you were gone: ${pop.list.join('. ')}.`}>
          <ul className="hh-wyg">{pop.list.map((w, i) => <li key={i}>✓ {w}</li>)}</ul>
          <button type="button" className="hh-btn go big" onClick={() => { update((x) => ({ ...x, wyg: [] })); close(); }}>Nice!</button>
        </Modal>
      );
      case 'passport': return (
        <Modal title="Passport" onClose={close} wide>
          <div className="hh-passport">
            {(['na', 'sa', 'eu', 'af', 'as', 'oc', 'an'] as const).map((ct) => {
              const here = p.postcards.filter((c) => COUNTRIES[c]?.continent === ct && c !== 'np');
              return (
                <section key={ct} className={`hh-pp-page${continentsVisited(p).includes(ct) ? ' badge' : ''}`}>
                  <h4>{CONTINENTS[ct]}</h4>
                  <div>{here.length ? here.map((c) => <button key={c} type="button" className="hh-pp-stamp" onClick={() => setPop({ k: 'postcard', code: c, then: () => setPop({ k: 'passport' }) })}><FlagChip code={c} /></button>) : <span className="hh-soft">No stamps yet</span>}</div>
                  {p.gym.stickers.includes(ct) && <Px src="/heist/deco/trinket_03_gold_bauble.png" size={28} />}
                </section>
              );
            })}
          </div>
        </Modal>
      );
      case 'reward': {
        const text = `You cleared Yoga's name! Your detective title: ${titleOf(p)}. ${teamOf(p)}. ${cfg.reward ? `Your reward: ${cfg.reward}` : 'Your teacher will tell you your reward!'}`;
        return (
          <Modal title="Case closed!" onClose={close} className="hh-reward" listen={text}>
            <Fx name="fireworks" size={160} />
            <div className="hh-reward-row"><Px src={SPR('yoga')} size={96} className="hh-dancing" /><Px src={SPR('azalea')} size={96} /><Px src={CHARS.rudolph.pic} size={120} /></div>
            <p className="hh-big-say">Detective title: <b>{titleOf(p)}</b></p>
            <p>{p.guess === 'rudolph' ? 'You guessed the real thief before the reveal!' : 'The real thief was Rudolph. What a twist!'}</p>
            <p>{teamOf(p)}: {p.bork} Bork Points, {p.brain} Big Brain Points.</p>
            <p className="hh-reward-text">{cfg.reward ? `Your reward: ${cfg.reward}` : 'Your teacher will tell you your reward!'}</p>
          </Modal>
        );
      }
      case 'settings': {
        const s = heistSettings();
        return (
          <Modal title="Sound" onClose={close}>
            <label className="hh-set">Sound effects <input type="range" min={0} max={100} value={Math.round(s.sfx * 100)} onChange={(e) => { setHeistSettings({ sfx: Number(e.target.value) / 100 }); force((n) => n + 1); }} /></label>
            <label className="hh-set"><input type="checkbox" checked={s.voice} onChange={(e) => { setHeistSettings({ voice: e.target.checked }); force((n) => n + 1); }} /> Read the story aloud by itself</label>
            <label className="hh-set"><input type="checkbox" checked={s.fire} onChange={(e) => { setHeistSettings({ fire: e.target.checked }); force((n) => n + 1); }} /> Crackling fire on the case board</label>
          </Modal>
        );
      }
      case 'maptask': {
        const t = ALL_TASKS[pop.id]?.task; if (!t?.map) return null;
        const got = heardOf(p, t.id);
        return (
          <Modal title={labelOf(t, cfg)} onClose={close} wide listen={t.map.say}>
            <p className="hh-prompt">{t.map.say} <span className="hh-pill">{got.length} of {t.map.targets.length}</span></p>
            <WorldMap mode={t.map.mode} labels={false} marks={t.map.mode === 'country' ? got : []}
              onCountry={(c) => { if (!c) return; const name = COUNTRIES[c]?.name ?? 'That place'; if (t.map!.targets.includes(c) && !got.includes(c)) { hs('glass-bauble-ting'); sayPlain(`${name}!`); const n = hear(pRef.current, t.id, c); save(n); if (isDone(n, t.id)) { flash('Map done!'); close(); } } else { hs(got.includes(c) ? 'festive-click' : 'snowball-throw', 0.5); sayPlain(got.includes(c) ? `You already found ${name}.` : `That is ${name}.`); } }}
              onContinent={(c) => { if (!c) return; hs('glass-bauble-ting'); sayPlain(CONTINENTS[c]); if (!got.includes(c)) { const n = hear(pRef.current, t.id, c); save(n); if (isDone(n, t.id)) { flash('All 7 continents!'); close(); } } }} />
            {t.map.mode === 'continent' && <div className="hh-row">{t.map.targets.map((c) => <span key={c} className={`hh-pill${got.includes(c) ? ' ok' : ''}`}>{CONTINENTS[c as keyof typeof CONTINENTS]}</span>)}</div>}
          </Modal>
        );
      }
      default: return null;
    }
  };

  // ---------------------------------------------------------------- not launched, or not this student's quest
  if (!preview && !isPlayer(cfg, S.sid)) {
    return (
      <div className="hh-root hh-empty">
        <p className="hh-big-say">No case right now. Check back soon!</p>
        <button type="button" className="hh-btn go" onClick={() => navigate('/student/home')}>Back to my dashboard</button>
      </div>
    );
  }

  const storyStop = story?.stop ? STOPS[story.stop] : undefined;
  return (
    <div className="hh-root">
      {header}
      {closed && <p className="hh-closed-banner">Case closed! The quest ended at 11:59 p.m. on January 4. Your case board stays here.</p>}
      <main className="hh-main">
        {tab === 'case' && caseTab()}
        {tab === 'map' && mapTab()}
        {tab === 'calendar' && calendarTab()}
        {tab === 'items' && itemsTab()}
        {tab === 'side' && sideTab()}
      </main>
      <nav className="hh-tabs" aria-label="Case File tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => { hs('festive-click', 0.5); stopLine(); setTab(t.id); }}>
            <Px src={t.pic} size={28} /><span>{t.label}</span>
            {t.id === 'calendar' && canPlayDaily(p, today, today) && !closed && <i className="hh-dot" aria-label="A daily is waiting" />}
            {t.id === 'items' && p.newItems.length > 0 && <i className="hh-dot" aria-label="New items" />}
            {t.id === 'map' && !!p.pending && <i className="hh-dot" aria-label="Time to fly" />}
          </button>
        ))}
      </nav>
      {popup()}
      {story && (
        <Story lines={story.lines} bg={story.bg ?? storyStop?.bg ?? 'agency'} props={storyStop?.props} cast={story.cast ?? (story.stop ? cast(story.stop) : ['yoga', 'azalea'])}
          title={story.title ?? storyStop?.title} items={p.items}
          talk={story.talk ? talkMode(story.talk) : undefined} use={story.use ? useMode(story.use) : undefined}
          onDone={() => { const then = story.then; setStory(null); then?.(); }} />
      )}
      {fx && <div className="hh-fx-layer" aria-hidden="true"><Fx name={fx} size={220} onDone={() => setFx('')} /></div>}
      {toast && <div className="hh-toast" role="status">{toast}</div>}
      {p.stop === 'aq' && tab === 'case' && !story && <div className="hh-blizzard" aria-hidden="true" />}
    </div>
  );
}
