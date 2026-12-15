// Holiday Heist, version 2 (Build Queue 909): the quest's one home, the Case File, with 6 tabs (Story, Board, Notebook,
// Atlas, Calendar, Side Quests), plus the story screen and the pop-ups. `preview` is the teacher's test run (local only,
// every chapter and every daily open). One mystery in chapters; each chapter opens on its own day and every daily gives
// one clue (her rule: "sprinkled in throughout the whole quest over multiple days so nothing is all given at once").
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CHARS, CHESTS, CLUES, CONTINENTS, COUNTRIES, DAILIES, FLAG, GRINCH_NO_CARD, HELPER_TEXT, ITEMS, PLAYABLE_DAILIES, PUZZLES,
  QUEST_COUNTRIES, QUEST_LAST_DAY, REVEAL, SPR, STICKERS, STOPS, TOYS, TOY_ORDER, WRONG_LANDING, dailyFor,
} from '../../lib/heist/data';
import { HASHES } from '../../lib/heist/hashes';
import { checkAnswer } from '../../lib/heist/hash';
import {
  ALL_TASKS, accuse, accusationRight, begin, canAccuse, canFly, canPlayDaily, chapterOpen, chestReady, completeTask, dailiesDone, dayOf,
  dayState, finaleDone, findToy, grinchGated, hear, hearPhone, heardOf, isClosed, isDone, isPlayer, land, markOpening, missedDays,
  newProgress, nextKey, nextSolved, niceDate, openChest, openTasks, openedBoard, phoneAsks, phoneKey, sawOpening, seeNew, setNote, settle,
  solveDaily, solveNext, solvePuzzle, spin, spinsLeft, statusLine, stopDone, streakOf, takeHint, taskReady, toggleCross, togglePin,
  wrongNext, wrongTry,
} from '../../lib/heist/state';
import { useHeistSession } from '../../lib/heist/events';
import type { CharId, HeistConfig, HeistProgress, ItemId, Line, StopId, SuspectId, Task } from '../../lib/heist/types';
import { heistSettings, hs, setHeistSettings } from '../../lib/heist/sounds';
import { sayLine, sayPlain, stopLine } from '../../lib/heist/voice';
import Story, { type TalkMode, type ToyMode } from './Story';
import Puzzle from './Puzzle';
import WorldMap from './WorldMap';
import { Accuse, NotebookTab, SuspectBoard } from './Board';
import { Gym, HollyFile, Slots, Toys } from './Side';
import { CandyBar, Fx, Listen, Meme, Modal, Px } from './ui';
import './heist.css';

type Tab = 'story' | 'board' | 'notebook' | 'atlas' | 'calendar' | 'side';
const TABS: { id: Tab; label: string; pic: string }[] = [
  { id: 'story', label: 'Story', pic: '/heist/deco/trinket_01_red_bauble.png' },
  { id: 'board', label: 'Board', pic: '/heist/deco/trinket_02_green_bauble.png' },
  { id: 'notebook', label: 'Notebook', pic: '/heist/deco/trinket_03_gold_bauble.png' },
  { id: 'atlas', label: 'Atlas', pic: '/heist/deco/trinket_04_frost_bauble.png' },
  { id: 'calendar', label: 'Calendar', pic: '/heist/deco/trinket_10_gift_red.png' },
  { id: 'side', label: 'Side Quests', pic: '/heist/deco/trinket_11_gift_green.png' },
];
type Bg = Parameters<typeof Story>[0]['bg'];
interface StoryState { lines: Line[]; stop?: StopId; bg?: Bg; cast?: CharId[]; talk?: string; phone?: SuspectId; then?: () => void; title?: string }
type Pop =
  | { k: 'puzzle'; id: string; daily?: string } | { k: 'postcard'; code: string; then?: () => void } | { k: 'item'; id: ItemId } | { k: 'chest'; at: number }
  | { k: 'daily-done'; date: string } | { k: 'slots' } | { k: 'gym' } | { k: 'toys' } | { k: 'holly' } | { k: 'settings' }
  | { k: 'fly'; from: string; to: string } | { k: 'accuse' } | { k: 'sent' } | { k: 'result' } | { k: 'next-wrong'; code: string };
const placeName = (code: string) => (code === 'np' ? 'the North Pole' : COUNTRIES[code]?.name ?? code);

export default function HeistApp({ preview = false, onExit }: { preview?: boolean; onExit?: () => void }) {
  const navigate = useNavigate();
  const S = useHeistSession(preview);
  // The teacher's preview opens every chapter and every daily, so she can play the whole quest today.
  const cfg: HeistConfig = preview ? { ...S.cfg, openAll: true, reveal: S.cfg.reveal } : S.cfg;
  const p: HeistProgress = S.p ?? newProgress();
  const pRef = useRef(p); pRef.current = p;
  const save = (n: HeistProgress) => { pRef.current = n; S.save(n); };
  const update = (f: (x: HeistProgress) => HeistProgress) => save(f(pRef.current));
  const now = new Date();
  const today = dayOf(now);
  const dayNow = preview ? QUEST_LAST_DAY : today; // the calendar day the dailies are judged by
  const closed = isClosed(cfg, now);
  const [tab, setTab] = useState<Tab>('story');
  const [story, setStory] = useState<StoryState | null>(null);
  const [pop, setPop] = useState<Pop | null>(null);
  const [fx, setFx] = useState<'' | 'fireworks' | 'cane'>('');
  const [toast, setToast] = useState('');
  const [, force] = useState(0);
  const flash = (t: string) => { setToast(t); window.setTimeout(() => setToast(''), 2800); };
  const stop = STOPS[p.stop];

  // ---- on open: settle the streak, and play the very first story
  useEffect(() => {
    const n = settle(pRef.current, cfg, today);
    if (n !== pRef.current) save(n);
    if (!n.started && !closed) {
      hs('sleigh-bells');
      setStory({ lines: STOPS.np.intro, stop: 'np', then: () => update((x) => markOpening(begin(x), 'intro:np')) });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopLine(), []);

  // ---- a task's "after" lines play once (Holly's sneaky moments live here), then a chapter's outro once it is done
  useEffect(() => {
    if (story || pop || !p.started) return;
    const played = heardOf(p, '__after');
    const due = Object.keys(p.tasks).filter((id) => p.tasks[id].done && ALL_TASKS[id]?.task.after && !played.includes(id));
    if (due.length) {
      const lines = due.flatMap((id) => ALL_TASKS[id].task.after ?? []);
      const at = ALL_TASKS[due[0]].stop;
      update((x) => due.reduce((acc, id) => hear(acc, '__after', id), x));
      if (due.some((id) => ALL_TASKS[id].task.clues?.length)) hs('tinsel-shimmer');
      setStory({ lines, stop: at });
      return;
    }
    if (stopDone(p) && !sawOpening(p, `outro:${p.stop}`)) {
      update((x) => markOpening(x, `outro:${x.stop}`));
      hs('jinglevictory');
      setStory({ lines: stop.outro, stop: p.stop });
    }
  }, [p, story, pop]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- tasks
  const openTask = (t: Task) => {
    if (closed) return flash('The quest is closed.');
    hs('festive-click', 0.6);
    if (t.kind === 'puzzle' && t.puzzle) return setPop({ k: 'puzzle', id: t.puzzle });
    if (t.kind === 'talk') return setStory({ lines: [], stop: p.stop, talk: t.id });
    if (t.kind === 'board') { update((x) => openedBoard(x)); return setTab('board'); }
    if (t.kind === 'calls') return setTab('board');
    if (t.kind === 'ecard') {
      if (preview) { update((x) => completeTask(x, t.id, new Date().toISOString(), 'teacher')); return flash('Preview: the card counts as sent.'); }
      return navigate('/student/ecards');
    }
  };
  const talkMode = (id: string): TalkMode | undefined => {
    const t = ALL_TASKS[id]?.task; if (!t?.talk) return undefined;
    return { talk: t.talk, heard: heardOf(p, id), done: isDone(p, id), onHear: (k) => update((x) => hear(x, id, k)) };
  };
  const phoneMode = (sid: SuspectId): TalkMode => {
    const gated = grinchGated(p, sid);
    const asks = gated ? [] : phoneAsks(p, sid);
    return {
      talk: { who: sid, gate: gated ? GRINCH_NO_CARD : undefined, questions: asks.map((a) => a.ask) },
      heard: heardOf(p, phoneKey(sid)), done: false, keyOf: (i) => String(asks[i].i),
      onHear: (k) => update((x) => hearPhone(x, sid, Number(k))),
    };
  };
  const call = (sid: SuspectId) => {
    if (closed) return flash('The quest is closed.');
    hs('frostsparkle');
    setStory({ lines: [{ who: 'narrator', text: `You shake the Snow Globe Phone. The snow swirls into ${CHARS[sid].name}'s face.` }], bg: 'agency', cast: ['yoga', 'azalea', sid], phone: sid, title: 'The Snow Globe Phone' });
  };
  const toyHere = (s?: StopId): ToyMode | undefined => {
    const t = s ? STOPS[s].toy : undefined;
    if (!t || p.toys.includes(t) || s !== p.stop) return undefined;
    return { pic: TOYS[t].pic, name: TOYS[t].name, onFind: () => update((x) => findToy(x, t)) };
  };

  // ---------------------------------------------------------------- puzzles
  const solved = (pid: string, daily?: string) => {
    setPop(null);
    if (daily) { update((x) => solveDaily(x, daily)); hs('gifttada'); setPop({ k: 'daily-done', date: daily }); return; }
    update((x) => solvePuzzle(x, pid));
  };

  // ---------------------------------------------------------------- "Where next?" and flights
  const next = stop.next;
  const pickNext = (code: string) => {
    if (!next || closed) return;
    hs('festive-click', 0.6);
    if (checkAnswer(nextKey(p.stop), code, HASHES[nextKey(p.stop)])) {
      hs('festive-confirm');
      update((x) => solveNext(x));
      const to = next.to;
      if (chapterOpen(cfg, to, today)) startFlight();
      else flash(`Right! The trail to ${placeName(STOPS[to].place)} opens ${niceDate(STOPS[to].opens)}.`);
      return;
    }
    update((x) => wrongNext(x, code));
    hs('snowball-throw', 0.7);
    setPop({ k: 'next-wrong', code });
  };
  const startFlight = () => {
    const x = pRef.current;
    const to = STOPS[x.stop].next?.to; if (!to) return;
    hs('sleigh-bells-2');
    sayPlain(`Flying to ${placeName(STOPS[to].place)}!`);
    setPop({ k: 'fly', from: STOPS[x.stop].place, to: STOPS[to].place });
  };
  const landed = () => {
    const n = land(pRef.current, cfg, today);
    setPop(null);
    if (n === pRef.current) return;
    const to = n.stop;
    save(markOpening(n, `intro:${to}`));
    hs('box-open');
    const playIntro = () => setStory({ lines: STOPS[to].intro, stop: to, then: () => setTab('story') });
    const code = STOPS[to].place;
    if (COUNTRIES[code] && code !== 'np') setPop({ k: 'postcard', code, then: playIntro }); else playIntro();
  };

  // ---------------------------------------------------------------- dailies
  const playDaily = (date: string) => {
    const d = dailyFor(date); if (!d) return;
    if (closed) return flash('The quest is closed.');
    hs('festive-click', 0.6);
    if (d.free) { setStory({ lines: d.story, bg: 'agency', cast: ['yoga', 'azalea', 'santa'], then: () => setPop({ k: 'slots' }) }); return; }
    if (d.accuse) { setStory({ lines: d.story, bg: 'agency', cast: ['yoga', 'azalea', 'chief'], then: () => { setTab('board'); if (canAccuse(pRef.current, cfg)) setPop({ k: 'accuse' }); } }); return; }
    if (!canPlayDaily(p, date, dayNow)) return;
    setStory({ lines: d.story, bg: 'agency', cast: ['yoga', 'azalea'], title: d.title, then: () => d.puzzle && setPop({ k: 'puzzle', id: d.puzzle, daily: date }) });
  };

  // ---------------------------------------------------------------- the Grand Reveal (started by the teacher)
  const watchReveal = () => {
    hs('music-box');
    setStory({ lines: REVEAL, bg: 'stable', cast: ['yoga', 'azalea', 'rudolph', 'santa', 'holly', 'grinch', 'gracie'], title: 'The Grand Reveal',
      then: () => { update((x) => ({ ...markOpening(x, 'reveal'), revealSeen: x.revealSeen ?? new Date().toISOString(), items: [...new Set([...x.items, 'boots', 'hoofsocks'] as ItemId[])] })); setFx('fireworks'); setPop({ k: 'result' }); } });
  };

  // ---------------------------------------------------------------- render pieces
  const streak = streakOf(p, cfg, today);
  const done = stop.tasks.filter((t) => isDone(p, t.id)).length;
  const header = (
    <header className="hh-top">
      <button type="button" className="hh-back" onClick={() => { stopLine(); hs('festive-click', 0.5); if (onExit) onExit(); else navigate('/student/home'); }} aria-label="Back to the dashboard">‹</button>
      <h1 className="hh-logo">HOLIDAY HEIST{preview ? ' (preview)' : ''}</h1>
      <span className="hh-tokens" aria-label="Hints are free">Free hints</span>
      <button type="button" className="hh-round" onClick={() => setPop({ k: 'settings' })} aria-label="Sound settings">♪</button>
      <Listen text={readTab()} label="Read this page" className="hh-round" />
    </header>
  );
  function readTab(): string {
    if (tab === 'story') return `${stop.title}. ${stop.tasks.map((t) => `${t.label}${isDone(p, t.id) ? ', done' : ''}`).join('. ')}.`;
    if (tab === 'board') return 'The Suspect Board. Tap a card to read it. Call suspects on the Snow Globe Phone.';
    if (tab === 'notebook') return `Your Clue Notebook has ${p.clues.length} clues.`;
    if (tab === 'calendar') return `Yoga's Case Diary. ${statusLine(p, cfg, now)}. Your streak is ${streak} days.`;
    if (tab === 'side') return 'Side quests: Snack Slots, the Geography Gym, the Lost Toys and Holly\'s case file.';
    return 'The Atlas. Tap a country to read its flag, capital and Christmas traditions.';
  }

  const nextPanel = () => {
    if (!next || !stopDone(p)) return null;
    const to = next.to;
    if (nextSolved(p)) {
      const open = chapterOpen(cfg, to, today);
      return (
        <section className="hh-panel hh-next">
          <h3 className="hh-knit-title">Next stop: {placeName(STOPS[to].place)}</h3>
          {open ? <button type="button" className="hh-btn go big" disabled={closed || !canFly(p, cfg, today)} onClick={startFlight}>Fly the doghouse plane</button>
            : <p className="hh-big-say">The trail opens {niceDate(STOPS[to].opens)}. Solve the daily clues while you wait!<Listen text={`The trail opens ${niceDate(STOPS[to].opens)}. Solve the daily clues while you wait!`} /></p>}
        </section>
      );
    }
    const k = nextKey(p.stop);
    const seen = p.hintsSeen[k] ?? 0;
    return (
      <section className="hh-panel hh-next">
        <h3 className="hh-knit-title">Where next?</h3>
        <p className="hh-big-say">{next.riddle}<Listen text={next.riddle} /></p>
        <p className="hh-soft">Pick the right flag card. The Atlas tab tells you what every flag looks like.</p>
        <div className="hh-flagcards">
          {next.options.map((c) => (
            <button key={c} type="button" className="hh-flagcard" disabled={closed} onClick={() => pickNext(c)} aria-label={placeName(c)}>
              {c === 'np' ? <Px src="/heist/deco/decor_11_star.png" size={56} /> : <img src={FLAG(c)} alt="" className="hh-flag-card-img" />}
              <span>{c === 'np' ? 'North Pole' : COUNTRIES[c].name}</span>
            </button>
          ))}
        </div>
        <div className="hh-hints">
          <button type="button" className="hh-btn hint" disabled={seen >= 3} onClick={() => { const r = takeHint(pRef.current, k); if (r.ok) { save(r.p); hs('tinsel-shimmer'); } else flash('No hint tokens. Earn more from dailies and Snack Slots.'); }}>
            <Px src="/heist/items/item_hint_token.png" size={28} /> {seen >= 3 ? 'All 3 hints shown' : 'Get a free hint'}
          </button>
          {next.hints.slice(0, seen).map((h, i) => <p key={i} className="hh-hint"><Px src={CHARS.azalea.pic} size={28} /> {h}<button type="button" className="hh-listen" aria-label="Hear the hint" onClick={() => sayLine(h, 'azalea', { force: true })}>🔊</button></p>)}
        </div>
      </section>
    );
  };

  const storyTab = () => {
    const placeFlag = stop.place === 'np' ? <Px src="/heist/deco/decor_11_star.png" size={40} /> : <img src={FLAG(stop.place)} alt="" className="hh-flag" />;
    const atHome = p.stop === 'home';
    return (
      <div className="hh-case">
        {cfg.reveal && (
          <section className="hh-panel hh-reveal-call">
            <h3 className="hh-knit-title">The Grand Reveal is here!</h3>
            <p>Everyone is gathering at the Reindeer Stable. Who borrowed Santa's boots?</p>
            <div className="hh-row center">
              <button type="button" className="hh-btn go big" onClick={watchReveal}>{p.revealSeen ? 'Watch it again' : 'Watch the Grand Reveal'}</button>
              {p.revealSeen && <button type="button" className="hh-btn" onClick={() => setPop({ k: 'result' })}>My result</button>}
            </div>
          </section>
        )}
        <section className="hh-postcard-mini">
          {placeFlag}
          <div><small>{stop.chapter === 0 ? 'Prologue' : stop.chapter === 11 ? 'Finale' : `Chapter ${stop.chapter} of 10`}</small><h2>{stop.title}</h2></div>
          <button type="button" className="hh-btn ghost small" onClick={() => setStory({ lines: stop.intro, stop: p.stop })}>Replay story</button>
        </section>
        <section className="hh-panel">
          <div className="hh-gate-head"><h3>Detective steps</h3><span>{done} of {stop.tasks.length}</span></div>
          <CandyBar value={done} max={stop.tasks.length} label="Steps done in this chapter" />
          <ul className="hh-gate">
            {stop.tasks.map((t) => {
              const ok = isDone(p, t.id), ready = taskReady(p, t);
              const go = t.kind === 'ecard' ? (preview ? 'Pretend I sent it' : 'Open E-Cards') : t.kind === 'board' || t.kind === 'calls' ? 'Open the Board' : 'Go';
              return (
                <li key={t.id} className={`${ok ? 'done' : ''}${ready ? '' : ' locked'}`}>
                  <span className="hh-check">{ok ? '✓' : ''}</span>
                  <div className="hh-gate-text"><b>{t.label}</b><small>{ready ? t.detail : 'Finish the step above first.'}</small></div>
                  <Listen text={`${t.label}. ${t.detail}`} />
                  {!ok && ready && !closed && <button type="button" className="hh-btn go small" onClick={() => openTask(t)}>{go}</button>}
                  {ok && t.kind === 'talk' && <button type="button" className="hh-btn ghost small" onClick={() => openTask(t)}>Ask again</button>}
                </li>
              );
            })}
          </ul>
          <p className="hh-azalea-tip"><Px src={CHARS.azalea.pic} size={30} /> {stop.azaleaTip}<Listen text={stop.azaleaTip} /></p>
          {stop.toy && !p.toys.includes(stop.toy) && <p className="hh-soft">Psst. A lost toy is hiding somewhere in this chapter's story scene.</p>}
        </section>
        {nextPanel()}
        {atHome && stopDone(p) && (
          <section className="hh-panel hh-next">
            <h3 className="hh-knit-title">{p.accusation ? 'Accusation sent!' : 'Time to accuse!'}</h3>
            <p>{p.accusation ? `You accused ${CHARS[p.accusation.who].name}. You can change it until the Grand Reveal.` : 'Pick a suspect and your 3 best clue cards, then send your accusation before January 4.'}</p>
            {canAccuse(p, cfg, now) && <button type="button" className="hh-btn go big" onClick={() => setPop({ k: 'accuse' })}>{p.accusation ? 'Change my accusation' : 'Send my accusation'}</button>}
          </section>
        )}
        <section className="hh-panel">
          <h3>Stickers</h3>
          <div className="hh-stickers">{p.stickers.length ? p.stickers.map((s) => { const d = STICKERS.find((x) => x.id === s); return d ? <span key={s} title={d.name}><Px src={d.pic} size={32} /></span> : null; }) : <span className="hh-soft">None yet. Milestone chests and Snack Slots give stickers.</span>}</div>
        </section>
      </div>
    );
  };

  const atlasTab = () => (
    <div className="hh-maptab">
      <WorldMap mode="none" route={p.route.map((s) => STOPS[s].place)} here={stop.place} labels marks={p.postcards.filter((c) => c !== 'np')} />
      <div className="hh-atlas">
        {QUEST_COUNTRIES.map((c) => {
          const visited = p.postcards.includes(c);
          return (
            <button key={c} type="button" className={`hh-atlas-card${visited ? ' stamped' : ''}`} onClick={() => { hs('paper-crinkle', 0.5); setPop({ k: 'postcard', code: c }); }}>
              <img src={FLAG(c)} alt="" className="hh-flag-card-img" />
              <b>{COUNTRIES[c].name}</b><small>{CONTINENTS[COUNTRIES[c].continent]}</small>
              {visited && <span className="hh-stamp">Visited</span>}
            </button>
          );
        })}
      </div>
    </div>
  );

  const calendarTab = () => {
    const missed = missedDays(p, dayNow);
    return (
      <div className="hh-cal">
        <section className="hh-chests">
          {CHESTS.map((c) => { const ready = chestReady(p, c.at), open = p.chests.includes(c.at); return (
            <button key={c.at} type="button" className={`hh-chest${ready ? ' ready' : ''}${open ? ' open' : ''}`} onClick={() => { if (ready) { hs('gift-reveal'); update((x) => openChest(x, c.at)); setPop({ k: 'chest', at: c.at }); } else sayPlain(`${c.at} dailies: ${c.prize}`); }}>
              <Px src={open ? '/heist/deco/trinket_11_gift_green.png' : '/heist/deco/trinket_10_gift_red.png'} size={40} /><small>{c.at}</small>
            </button>
          ); })}
          <CandyBar value={dailiesDone(p)} max={PLAYABLE_DAILIES} label="Dailies done" />
        </section>
        <div className="hh-row"><span className="hh-pill">Streak: {streak} day{streak === 1 ? '' : 's'}</span><span className="hh-pill">Streak freezes: {p.freezes}</span>{missed.length > 0 && <span className="hh-pill warn">{missed.length} catch-up clue{missed.length === 1 ? '' : 's'} waiting</span>}</div>
        <div className="hh-advent">
          {['Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon'].map((d) => <span key={d} className="hh-dow">{d}</span>)}
          {DAILIES.map((d) => {
            const st = dayState(p, d.date, dayNow);
            const day = Number(d.date.slice(8));
            return (
              <button key={d.date} type="button" className={`hh-day ${st}${d.accuse ? ' accuse' : ''}`} disabled={st === 'locked'} onClick={() => playDaily(d.date)}
                aria-label={`${new Date(`${d.date}T12:00:00`).toLocaleDateString([], { month: 'long', day: 'numeric' })}: ${d.title}, ${st === 'done' ? 'done' : st === 'today' ? "today's clue" : st === 'missed' ? 'catch up now' : st === 'free' ? 'Christmas, a free day' : 'locked'}`}>
                <b>{day}</b>
                {st === 'done' && <span className="hh-day-ic ok">✓</span>}
                {(st === 'free' || (st === 'locked' && d.free)) && <Px src="/heist/deco/trinket_15_snowflake.png" size={22} />}
                {st === 'today' && <span className="hh-day-ic">Play</span>}
                {st === 'missed' && <span className="hh-day-ic">Catch up</span>}
              </button>
            );
          })}
        </div>
        <p className="hh-soft">Every daily gives one clue for your notebook, a helper, and a Snack Slots spin. Missed days stay open until January 4. January 4 is Accusation Day.</p>
      </div>
    );
  };

  const sideTab = () => (
    <div className="hh-side">
      {[
        { k: 'slots' as const, title: "Yoga's Snack Slots", note: `${spinsLeft(p, cfg)} ${spinsLeft(p, cfg) === 1 ? 'spin' : 'spins'} left`, pic: '/heist/slots/cur_gold_coin.png' },
        { k: 'gym' as const, title: 'Geography Gym', note: `${p.gym.found.length} of 10 passport stamps`, pic: '/heist/items/item_map_piece.png' },
        { k: 'toys' as const, title: 'The Lost Toys', note: `${p.toys.length} of ${TOY_ORDER.length} found`, pic: TOYS.telephone.pic },
        { k: 'holly' as const, title: "Holly's Case File", note: finaleDone(p) ? 'Open it!' : 'A sealed envelope', pic: SPR('holly') },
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
          onHint={() => { const r = takeHint(pRef.current, pop.id); if (r.ok) save(r.p); else flash('No hint tokens. Earn more from dailies and Snack Slots.'); return r.ok; }} />;
      }
      case 'daily-done': {
        const d = dailyFor(pop.date)!;
        const clue = d.clue ? CLUES[d.clue] : undefined;
        const say = `${clue ? `New clue: ${clue.title}. ${clue.text} ` : ''}${d.helper ? `You got ${HELPER_TEXT[d.helper]}. ` : ''}And a Snack Slots spin!`;
        return (
          <Modal title="Daily solved!" onClose={close} listen={say}>
            <Fx name="fireworks" size={120} />
            {clue && <div className="hh-newclue"><b>New clue in your notebook: {clue.title}</b><p>{clue.text}</p></div>}
            {d.helper && <p>Helper: {HELPER_TEXT[d.helper]}</p>}
            <p>You earned a Snack Slots spin!</p>
            <div className="hh-row center"><button type="button" className="hh-btn go big" onClick={() => setPop({ k: 'slots' })}>Spin Snack Slots</button><button type="button" className="hh-btn ghost" onClick={close}>Later</button></div>
          </Modal>
        );
      }
      case 'postcard': {
        const c = COUNTRIES[pop.code];
        const text = `${c.name}. Capital: ${c.capital}. Continent: ${CONTINENTS[c.continent]}. The flag: ${c.flagText} Hello: ${c.hello}. Food: ${c.food}. Fun fact: ${c.fun} At Christmas: ${c.christmas}`;
        const done = () => { close(); pop.then?.(); };
        return (
          <Modal title={pop.then ? 'Postcard' : 'Atlas'} onClose={done} className="hh-postcard" listen={text}>
            {QUEST_COUNTRIES.includes(pop.code) && (
              // Build Queue 917: a short country video (the flight, the flag, and hello with a Christmas fact).
              <video className="hh-pc-video" src={`/heist/video/${pop.code}.mp4`} poster={`/heist/video/${pop.code}.jpg`} autoPlay muted playsInline controls preload="auto" aria-label={`A short video about ${c.name}`} />
            )}
            <div className="hh-pc">
              <div className="hh-pc-front"><img src={c.flag} alt={`${c.name} flag`} className="hh-bigflag" /><h3>{c.name}</h3><span className="hh-stamp">{CONTINENTS[c.continent]}</span></div>
              <dl>
                <dt>Capital</dt><dd>{c.capital}</dd>
                <dt>The flag</dt><dd>{c.flagText}</dd>
                <dt>Hello</dt><dd>{c.hello} {c.helloSay && <button type="button" className="hh-listen" aria-label="Hear hello" onClick={() => sayLine(c.helloSay!, 'narrator', { force: true, fr: c.helloLang?.startsWith('fr') })}>🔊</button>}</dd>
                <dt>Food</dt><dd>{c.food}</dd>
                <dt>Fun fact</dt><dd>{c.fun}</dd>
                <dt>At Christmas</dt><dd>{c.christmas}</dd>
              </dl>
            </div>
            <button type="button" className="hh-btn go big" onClick={done}>{pop.then ? "Let's go" : 'Close'}</button>
          </Modal>
        );
      }
      case 'next-wrong': {
        const lines = WRONG_LANDING[pop.code] ?? [{ who: 'azalea', text: 'That does not fit the riddle. Read it again.' } as Line];
        return (
          <Modal title={`Oops! ${placeName(pop.code)}`} onClose={close} listen={lines.map((l) => l.text).join(' ')}>
            <Meme kind="detour" caption="Wrong country!" />
            {lines.map((l, i) => <p key={i}>{l.who !== 'narrator' && <b>{CHARS[l.who].name}: </b>}{l.text}</p>)}
            <button type="button" className="hh-btn go big" onClick={close}>Read the riddle again</button>
          </Modal>
        );
      }
      case 'fly': return (
        <Modal title={`Flying to ${placeName(pop.to)}`}>
          <WorldMap mode="none" route={p.route.map((s) => STOPS[s].place)} labels flight={{ from: pop.from, to: pop.to, onLanded: landed }} />
        </Modal>
      );
      case 'item': {
        const it = ITEMS[pop.id];
        return <Modal title={it.name} onClose={close} listen={`${it.name}. ${it.desc} ${it.use}`}><div className="hh-item-big"><Px src={it.pic} size={128} /><p>{it.desc}</p><p className="hh-soft">{it.use}</p></div></Modal>;
      }
      case 'chest': {
        const c = CHESTS.find((x) => x.at === pop.at)!;
        return <Modal title={`${c.at} dailies chest`} onClose={close} listen={c.prize}><Fx name="fireworks" size={120} /><p className="hh-big-say">{c.prize}</p>{c.toy && <Px src={TOYS[c.toy].pic} size={72} />}{c.reward && <p>{cfg.reward || 'Your teacher will tell you about this reward!'}</p>}</Modal>;
      }
      case 'slots': return <Slots p={p} cfg={cfg} closed={closed} onClose={close} onSpin={() => { const r = spin(pRef.current, cfg); if (!r) return null; save(r.p); return { reels: r.reels, prize: r.prize }; }} />;
      case 'gym': return <Gym p={p} update={update} onClose={close} />;
      case 'toys': return <Toys p={p} onClose={close} />;
      case 'holly': return <HollyFile open={finaleDone(p)} onClose={close} />;
      case 'accuse': return <Accuse p={p} onClose={close} onSend={(who, clues, why) => { update((x) => accuse(x, who, clues, why)); setFx('cane'); setPop({ k: 'sent' }); }} />;
      case 'sent': {
        const a = p.accusation;
        const text = a ? `Accusation sent! You accused ${CHARS[a.who].name}, with these clues: ${a.clues.map((c) => CLUES[c]?.title).join(', ')}. Your teacher will start the Grand Reveal.` : '';
        return <Modal title="Accusation sent!" onClose={close} listen={text}><p className="hh-big-say">{text}</p><button type="button" className="hh-btn go big" onClick={close}>Okay</button></Modal>;
      }
      case 'result': {
        const a = p.accusation, r = cfg.reveal;
        const right = accusationRight(p);
        const text = a ? (right ? `You solved it! You accused Rudolph, and you were right. Master Detective!` : `You accused ${CHARS[a.who].name}. The real boot taker was Rudolph. What a twist! Great detective work anyway.`) : 'The real boot taker was Rudolph. Next time, send an accusation!';
        return (
          <Modal title="Case closed!" onClose={close} className="hh-reward" listen={`${text}${r ? ` ${r.solved} of ${r.total} detectives in your class solved it.` : ''}`}>
            <Fx name="fireworks" size={160} />
            <div className="hh-reward-row"><Px src={SPR('yoga')} size={96} className="hh-dancing" /><Px src={SPR('azalea')} size={96} /><Px src={CHARS.rudolph.pic} size={110} /><Px src={CHARS.holly.pic} size={90} /></div>
            <p className="hh-big-say">{text}</p>
            {r && <p>{r.solved} of {r.total} detectives in your class solved it.</p>}
            <p className="hh-reward-text">{cfg.reward ? `Your reward: ${cfg.reward}` : 'Your teacher will tell you your reward!'}</p>
          </Modal>
        );
      }
      case 'settings': {
        const s = heistSettings();
        return (
          <Modal title="Sound" onClose={close}>
            <label className="hh-set">Sound effects <input type="range" min={0} max={100} value={Math.round(s.sfx * 100)} onChange={(e) => { setHeistSettings({ sfx: Number(e.target.value) / 100 }); force((n) => n + 1); }} /></label>
            {preview && <p className="hh-soft">Preview tools: this test run lives on this computer only. Every chapter and every daily is open.</p>}
            {preview && <button type="button" className="hh-btn" onClick={() => { S.reset(); close(); flash('Preview restarted.'); }}>Start the preview over</button>}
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
  const openCount = openTasks(p).length;
  const boardDot = openTasks(p).some((t) => t.kind === 'board' || t.kind === 'calls');
  return (
    <div className="hh-root">
      {header}
      {closed && <p className="hh-closed-banner">Case closed! The quest ended at 11:59 p.m. on January 4. Your board and notebook stay here.</p>}
      <main className="hh-main">
        {tab === 'story' && storyTab()}
        {tab === 'board' && <SuspectBoard p={p} closed={closed} canAccuse={canAccuse(p, cfg, now)} onPhone={call}
          onCross={(s) => update((x) => toggleCross(x, s))} onNote={(s, t) => { if ((pRef.current.notes?.[s] ?? '') !== t) update((x) => setNote(x, s, t)); }} onAccuse={() => setPop({ k: 'accuse' })}
          onPin={(c, s) => update((x) => togglePin(x, c, s))} onBoard={(b) => update((x) => ({ ...x, board: b }))} />}
        {tab === 'notebook' && <NotebookTab p={p} onPin={(c, s) => update((x) => togglePin(x, c, s))} onItem={(i) => { hs('festive-click', 0.6); setPop({ k: 'item', id: i }); }} />}
        {tab === 'atlas' && atlasTab()}
        {tab === 'calendar' && calendarTab()}
        {tab === 'side' && sideTab()}
      </main>
      <nav className="hh-tabs" aria-label="Case File tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => {
            hs('festive-click', 0.5); stopLine();
            if (tab === 'notebook' && t.id !== 'notebook') update((x) => seeNew(seeNew(x, 'clues'), 'items'));
            if (t.id === 'board') update((x) => openedBoard(x));
            setTab(t.id);
          }}>
            <Px src={t.pic} size={28} /><span>{t.label}</span>
            {t.id === 'story' && openCount > 0 && tab !== 'story' && <i className="hh-dot" aria-label="Steps waiting" />}
            {t.id === 'board' && boardDot && <i className="hh-dot" aria-label="The board needs you" />}
            {t.id === 'calendar' && canPlayDaily(p, dayNow, dayNow) && !closed && <i className="hh-dot" aria-label="A daily is waiting" />}
            {t.id === 'notebook' && (p.newClues.length > 0 || p.newItems.length > 0) && <i className="hh-dot" aria-label="New clues" />}
          </button>
        ))}
      </nav>
      {popup()}
      {story && (
        <Story lines={story.lines} bg={story.bg ?? storyStop?.bg ?? 'agency'} props={storyStop?.props} cast={story.cast ?? (story.stop ? STOPS[story.stop].cast : ['yoga', 'azalea'])}
          title={story.title ?? storyStop?.title}
          talk={story.talk ? talkMode(story.talk) : story.phone ? phoneMode(story.phone) : undefined}
          toy={story.phone ? undefined : toyHere(story.stop)}
          doneLabel={story.phone ? 'Hang up' : undefined}
          onDone={() => { const then = story.then; setStory(null); then?.(); }} />
      )}
      {fx && <div className="hh-fx-layer" aria-hidden="true"><Fx name={fx} size={220} onDone={() => setFx('')} /></div>}
      {toast && <div className="hh-toast" role="status">{toast}</div>}
    </div>
  );
}
