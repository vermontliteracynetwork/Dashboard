// Holiday Heist side quests: Yoga's Snack Slots, Azalea's Errands, the Geography Gym, the Lost Toys shelf and the
// Secret Files envelope (plan: "Side quests"). Each one opens with its own narration, read aloud.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARS, CONTINENTS, COUNTRIES, DECO, ERRANDS, FLAG, SIDE_NARRATION, SPR, TOYS, TOY_ORDER, WEEKS } from '../../lib/heist/data';
import { GYM_PLACES, SLOT_SYMBOLS, errandState, gymFound, gymRight, placesIn, spinsLeft, weekOf, type SlotPrize, type SlotSymbol } from '../../lib/heist/state';
import type { ContinentId, HeistConfig, HeistProgress, Line } from '../../lib/heist/types';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { useSpoken, wordsOf } from './useSpoken';
import { CandyBar, Fx, Listen, Modal, Px, reducedMotion } from './ui';
import WorldMap from './WorldMap';
import { MAP_W, MAP_H } from '../../lib/heist/map';

function Narrate({ lines }: { lines: Line[] }) {
  // Build Queue 905: read aloud by itself, the words pop up as they are said, a tap shows them all.
  const all = lines.map((l) => l.text).join(' ');
  const spoken = useSpoken(all, 'narrator', false, 'narrate');
  let at = 0;
  return (
    <div className="hh-narrate" onClick={spoken.showAll}>
      {lines.map((l, i) => {
        const ws = wordsOf(l.text); const from = at; at += ws.length;
        return <p key={i}>{l.who !== 'narrator' && <b>{CHARS[l.who].name}: </b>}{ws.map((w, j) => <span key={j} className={from + j < spoken.shown ? '' : 'wait'}>{w} </span>)}</p>;
      })}
      <Listen text={all} />
    </div>
  );
}

// ---------------------------------------------------------------- Snack Slots
const SYM_PIC: Record<SlotSymbol, string> = {
  cane: '/heist/slots/sym_candy_cane.png', holly: '/heist/slots/sym_holly.png', bell: '/heist/slots/sym_jingle_bell.png',
  cookie: DECO('trinket_18_star_cookie'), gift: DECO('trinket_10_gift_red'),
};
const PRIZE_TEXT: Record<SlotPrize, string> = { hint: 'You won 1 hint token!', clue: 'Two of a kind! A bonus clue: your next hint is free.', freeze: 'Two of a kind! A streak freeze.', jackpot: 'SNACK JACKPOT! A case-board sticker and 3 hint tokens!' };
export function Slots({ p, cfg, onSpin, onClose, closed }: { p: HeistProgress; cfg: HeistConfig; onSpin: () => { reels: SlotSymbol[]; prize: SlotPrize } | null; onClose: () => void; closed: boolean }) {
  const left = spinsLeft(p, cfg);
  const [reels, setReels] = useState<SlotSymbol[]>(['cane', 'holly', 'bell']);
  const [spinning, setSpinning] = useState<boolean[]>([false, false, false]);
  const [prize, setPrize] = useState<SlotPrize | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const go = () => {
    if (spinning.some(Boolean)) return;
    const r = onSpin(); if (!r) return;
    setPrize(null); hs('slot_lever_pull'); hs('slot_spin_button', 0.6);
    const quick = reducedMotion();
    setSpinning([true, true, true]);
    const spinningRef = { current: [true, true, true] };
    const spinTick = window.setInterval(() => setReels((cur) => cur.map((s, i) => (spinningRef.current[i] ? SLOT_SYMBOLS[(SLOT_SYMBOLS.indexOf(s) + 1) % 5] : s))), 90);
    timers.current.push(spinTick);
    [0, 1, 2].forEach((i) => timers.current.push(window.setTimeout(() => {
      spinningRef.current[i] = false; setSpinning([...spinningRef.current]);
      setReels((cur) => cur.map((s, j) => (j === i ? r.reels[i] : s))); hs('slot_reel_stop', 0.7);
      if (i === 2) {
        clearInterval(spinTick); setReels(r.reels); setPrize(r.prize);
        if (r.prize === 'jackpot') { hs('slot_jackpot_alarm'); hs('coin_payout_pour', 0.8); } else hs(r.prize === 'hint' ? 'slot_win_small' : 'slot_win_big');
        sayPlain(PRIZE_TEXT[r.prize]);
      }
    }, quick ? 200 + i * 150 : 900 + i * 600)));
  };
  return (
    <Modal title="Yoga's Snack Slots" onClose={onClose} className="hh-slots-modal">
      <Narrate lines={SIDE_NARRATION.slots} />
      <div className={`hh-slot-machine${prize === 'jackpot' ? ' jackpot' : ''}`}>
        <div className="hh-reels">
          {reels.map((s, i) => <span key={i} className={`hh-reel${spinning[i] ? ' spin' : ''}`}><Px src={SYM_PIC[s]} /></span>)}
        </div>
        <img src="/heist/slots/slots_fg.png" alt="" className="hh-slot-frame" />
      </div>
      {prize === 'jackpot' && <div className="hh-dance"><Fx name="fireworks" size={140} /><Px src={SPR('yoga')} size={96} className="hh-dancing" /><span>Yoga's victory dance!</span></div>}
      {prize && <p className="hh-prize">{PRIZE_TEXT[prize]}</p>}
      <div className="hh-row center">
        <button type="button" className="hh-spin-btn" disabled={closed || left <= 0 || spinning.some(Boolean)} onClick={go} aria-label="Spin">
          <img src="/heist/slots/btn_spin.png" alt="" /><span>Spin</span>
        </button>
        <span className="hh-pill"><Px src="/heist/slots/cur_gold_coin.png" size={22} /> {left} spin{left === 1 ? '' : 's'} left</span>
      </div>
      <p className="hh-soft">Every spin wins. Each daily challenge you solve gives 1 spin, and Christmas Day gives a free gift spin. Nothing is ever bet or lost.</p>
    </Modal>
  );
}

// ---------------------------------------------------------------- Azalea's Errands
export function Errands({ p, cfg, onClose, onGo, names }: { p: HeistProgress; cfg: HeistConfig; onClose: () => void; onGo: (kind: string, target?: string) => void; names: { song: (id: string) => string; video: (id: string) => string; app: (k: string) => string } }) {
  const today = new Date();
  const week = weekOf(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`);
  const w = WEEKS.find((x) => x.id === week)!;
  const we = cfg.errands[week] ?? {};
  const all = ERRANDS.every((e) => errandState(p, week, e.id).done);
  const detail = (id: string, d: string) => {
    if (id === 'tunes' && we.song) return `Open "${names.song(we.song)}" in Music`;
    if (id === 'movie' && we.video) return `Watch "${names.video(we.video)}" to the end`;
    if (id === 'champ' && we.game) return `Finish a round of ${we.game}`;
    if (id === 'upgrade' && we.app) return `Add ${names.app(we.app)} to your dashboard`;
    if (id === 'upgrade') return 'Add any new app to your dashboard';
    if (id === 'tunes') return 'Open a song in Music';
    if (id === 'movie') return 'Watch a video in Cinema to the end';
    if (id === 'champ') return 'Finish a round of any Arcade game';
    return d;
  };
  return (
    <Modal title="Azalea's Errands" onClose={onClose}>
      <Narrate lines={SIDE_NARRATION.errands} />
      <p className="hh-pill">This week: {w.label}. Errands start fresh every week.</p>
      <ul className="hh-errands">
        {ERRANDS.map((e) => {
          const st = errandState(p, week, e.id);
          return (
            <li key={e.id} className={st.done ? 'done' : ''}>
              <span className="hh-check">{st.done ? '✓' : ''}</span>
              <div><b>{e.title}</b><small>"{e.line}"</small><span>{detail(e.id, e.detail)}. Reward: {e.reward}.</span>
                {!st.done && e.target > 1 && <CandyBar value={st.prog ?? 0} max={e.target} label={e.title} />}</div>
              <Listen text={`${e.title}. ${detail(e.id, e.detail)}. Reward: ${e.reward}.`} />
              {!st.done && <button type="button" className="hh-btn go small" onClick={() => onGo(e.kind, e.kind === 'game' ? we.game : undefined)}>Go</button>}
            </li>
          );
        })}
      </ul>
      <p className={`hh-bonus${all ? ' got' : ''}`}><Px src={DECO('decor_04_gilded_wreath')} size={32} /> Finish all 6 this week for the gold "Azalea Approved" sticker.</p>
    </Modal>
  );
}

// ---------------------------------------------------------------- the Geography Gym
type Mode = 'name' | 'sort' | 'flag' | 'capital' | 'coord';
const MODES: { id: Mode; label: string; say: string }[] = [
  { id: 'name', label: 'Name It', say: 'Hear a country, then tap it on the map.' },
  { id: 'sort', label: 'Continent Sort', say: 'Put each country on its continent.' },
  { id: 'flag', label: 'Flag Match', say: 'Match the flag to its country.' },
  { id: 'capital', label: 'Capital Quiz', say: 'Pick the capital city.' },
  { id: 'coord', label: 'Coordinate Hunt', say: 'Tap the square on the map grid.' },
];
const ALL_CONT: ContinentId[] = ['na', 'sa', 'eu', 'af', 'as', 'oc', 'an'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const shuffled = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
export function Gym({ p, update, onClose }: { p: HeistProgress; update: (f: (p: HeistProgress) => HeistProgress) => void; onClose: () => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [q, setQ] = useState(0);
  const [round, setRound] = useState(0);
  const [first, setFirst] = useState(true);
  const [msg, setMsg] = useState('');
  const target = useMemo(() => pick(mode === 'name' ? GYM_PLACES.filter((c) => !p.gym.found.includes(c)).concat(GYM_PLACES).slice(0, 30) : GYM_PLACES), [mode, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const choices = useMemo(() => shuffled([target, ...shuffled(GYM_PLACES.filter((c) => c !== target)).slice(0, 2)]), [target]);
  const coord = useMemo(() => [1 + Math.floor(Math.random() * 8), 1 + Math.floor(Math.random() * 8)], [q]);
  const [held, setHeld] = useState<string | null>(null);
  const [sorted, setSorted] = useState<string[]>([]);
  const sortSet = useMemo(() => shuffled(GYM_PLACES.filter((c) => c !== 'aq')).slice(0, 6), [round, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const prompt = mode === 'name' ? `Tap ${COUNTRIES[target].name}.` : mode === 'flag' ? 'Which country has this flag?' : mode === 'capital' ? `What is the capital of ${COUNTRIES[target].name}?` : mode === 'coord' ? `Tap the square at (${coord[0]}, ${coord[1]}). Go across first, then up.` : 'Tap a country card, then tap its continent.';
  useEffect(() => { if (mode) sayPlain(prompt, 'azalea'); }, [mode, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const right = (code?: string) => {
    hs('glass-bauble-ting');
    if (first) update((x) => { let n = gymRight(x); if (code && mode === 'name') n = gymFound(n, code); return n; });
    setMsg('Yes!'); setFirst(true);
    window.setTimeout(() => { setMsg(''); setQ((v) => v + 1); }, 700);
  };
  const wrong = (said: string) => { hs('snowball-throw', 0.5); setFirst(false); setMsg(said); sayPlain(said, 'azalea'); };
  const inRound = q % 10;
  if (!mode) {
    return (
      <Modal title="Azalea's Geography Gym" onClose={onClose}>
        <Narrate lines={SIDE_NARRATION.gym} />
        <div className="hh-gym-modes">{MODES.map((m) => <button key={m.id} type="button" className="hh-option" onClick={() => { setMode(m.id); setQ(0); setSorted([]); }}><b>{m.label}</b><small>{m.say}</small></button>)}</div>
        <p className="hh-soft">Every 10 right answers on the first try earn 1 hint token. Find every quest country on a continent in Name It for its passport sticker.</p>
        <div className="hh-gym-stickers">{ALL_CONT.map((c) => <span key={c} className={p.gym.stickers.includes(c) ? 'got' : ''}><Px src={DECO('trinket_03_gold_bauble')} size={28} />{CONTINENTS[c]} <small>{placesIn(c).filter((x) => p.gym.found.includes(x)).length} of {placesIn(c).length}</small></span>)}</div>
        <p className="hh-pill">Right answers: {p.gym.right}</p>
      </Modal>
    );
  }
  return (
    <Modal title={MODES.find((m) => m.id === mode)!.label} onClose={() => setMode(null)} wide listen={prompt}>
      <div className="hh-row"><span className="hh-pill">Question {inRound + 1} of 10</span><span className="hh-pill">Right answers: {p.gym.right}</span>{msg && <b className="hh-gym-msg">{msg}</b>}</div>
      <p className="hh-prompt">{prompt}</p>
      {mode === 'name' && <WorldMap mode="country" labels={false} onCountry={(c) => { if (!c) return; if (c === target) right(c); else wrong(c === 'np' ? 'That is the North Pole.' : `That is ${COUNTRIES[c]?.name ?? 'another country'}. Try again.`); }} />}
      {mode === 'flag' && <div className="hh-gym-q"><img src={FLAG(target)} alt="A flag" className="hh-bigflag" /><div className="hh-options">{choices.map((c) => <button key={c} type="button" className="hh-option" onClick={() => (c === target ? right() : wrong('Not that one. Look at the colors again.'))}>{COUNTRIES[c].name}</button>)}</div></div>}
      {mode === 'capital' && <div className="hh-gym-q"><img src={FLAG(target)} alt="" className="hh-bigflag" /><div className="hh-options">{choices.map((c) => <button key={c} type="button" className="hh-option" onClick={() => (c === target ? right() : wrong(`${COUNTRIES[c].capital.split(':')[0]} is in ${COUNTRIES[c].name}. Try again.`))}>{COUNTRIES[c].capital.split(':')[0].replace(/ \(.*\)/, '')}</button>)}</div></div>}
      {mode === 'coord' && (
        <WorldMap mode="country" grid labels={false} onCountry={(_c, at) => {
          const x = Math.floor((at.x / MAP_W) * 10), y = Math.floor(((MAP_H - at.y) / MAP_H) * 10);
          if (x === coord[0] && y === coord[1]) right(); else wrong(`That square is (${x}, ${y}). Go across first, then up.`);
        }} />
      )}
      {mode === 'sort' && (
        <div className="hh-gym-sort">
          <div className="hh-tiles">{sortSet.filter((c) => !sorted.includes(c)).map((c) => <button key={c} type="button" className={`hh-tile${held === c ? ' on' : ''}`} onClick={() => { setHeld(c); sayPlain(COUNTRIES[c].name); }}><img src={FLAG(c)} alt="" /> {COUNTRIES[c].name}</button>)}</div>
          <div className="hh-gym-conts">{ALL_CONT.map((c) => <button key={c} type="button" className="hh-btn" onClick={() => {
            if (!held) return sayPlain('Tap a country card first.', 'azalea');
            if (COUNTRIES[held].continent === c) { const s = [...sorted, held]; setSorted(s); setHeld(null); right(); if (s.length === sortSet.length) { setSorted([]); setRound((r) => r + 1); } }
            else wrong(`${COUNTRIES[held].name} is not in ${CONTINENTS[c]}.`);
          }}>{CONTINENTS[c]}</button>)}</div>
        </div>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- the Lost Toys shelf
export function Toys({ p, onClose }: { p: HeistProgress; onClose: () => void }) {
  return (
    <Modal title="The Lost Toys" onClose={onClose}>
      <Narrate lines={SIDE_NARRATION.toys} />
      <div className="hh-shelf">
        {TOY_ORDER.map((t) => { const got = p.toys.includes(t); return (
          <button key={t} type="button" className={`hh-toy${got ? ' got' : ''}`} onClick={() => { if (got) { hs('hand-bell', 0.6); sayPlain(TOYS[t].name); } else sayPlain(`Still lost. Found in: ${TOYS[t].where}.`); }} aria-label={got ? TOYS[t].name : 'A lost toy'}>
            <Px src={TOYS[t].pic} /><small>{got ? TOYS[t].name : TOYS[t].where}</small>
          </button>
        ); })}
      </div>
      <p className="hh-pill">{p.toys.length} of 15 found</p>
      <p className="hh-soft">Azalea's hint card: some toys are hidden off the main path.</p>
      {p.toyNote && <div className="hh-note-card"><Px src={CHARS.santa.pic} size={48} /><p>Dear detective, you found every one of my toys! Ho ho ho! Thank you. Here is a golden sleigh sticker. Love, Santa</p><Listen text="Dear detective, you found every one of my toys! Ho ho ho! Thank you. Here is a golden sleigh sticker. Love, Santa" /></div>}
    </Modal>
  );
}

export function SecretFiles({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Secret Files" onClose={onClose}>
      <Narrate lines={SIDE_NARRATION.secret} />
      <div className="hh-envelope" aria-label="A sealed envelope"><span>TOP SECRET</span></div>
      <p className="hh-soft">The envelope is still sealed. Check back soon.</p>
    </Modal>
  );
}
