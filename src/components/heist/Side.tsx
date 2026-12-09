// Holiday Heist side quests: Yoga's Snack Slots, the Geography Gym, the Lost Toys shelf and Detective Holly's own case
// file (plan: "Side quests"). Each one opens with its own narration, read aloud.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARS, CONTINENTS, COUNTRIES, DECO, FLAG, HOLLY_FILE, QUEST_COUNTRIES, SIDE_NARRATION, SPR, TOYS, TOY_ORDER } from '../../lib/heist/data';
import { SLOT_SYMBOLS, gymRight, spinsLeft, type SlotPrize, type SlotSymbol } from '../../lib/heist/state';
import type { ContinentId, HeistConfig, HeistProgress, Line } from '../../lib/heist/types';
import { sayPlain } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { useSpoken, wordsOf } from './useSpoken';
import { Fx, Listen, Modal, Px, reducedMotion } from './ui';

function Narrate({ lines }: { lines: Line[] }) {
  // Build Queue 907: read aloud by itself, the words pop up as they are said, a tap shows them all.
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
const PRIZE_TEXT: Record<SlotPrize, string> = { hint: 'You won 1 hint token!', fog: 'Two of a kind! A Fog Clearer: your next hint is free.', freeze: 'Two of a kind! A streak freeze.', jackpot: 'SNACK JACKPOT! A sticker and 3 hint tokens!' };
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

// ---------------------------------------------------------------- the Geography Gym (the 10 quest countries, real facts only)
type Mode = 'flag' | 'capital' | 'sort' | 'xmas';
const MODES: { id: Mode; label: string; say: string }[] = [
  { id: 'flag', label: 'Flag Match', say: 'Match the flag to its country.' },
  { id: 'capital', label: 'Capital Quiz', say: 'Pick the capital city.' },
  { id: 'sort', label: 'Continent Sort', say: 'Put each country on its continent.' },
  { id: 'xmas', label: 'Christmas Around the World', say: 'Which country has this Christmas tradition?' },
];
const GYM_CONT: ContinentId[] = ['na', 'eu', 'af', 'as', 'oc'];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const shuffled = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5);
const capitalOf = (c: string) => COUNTRIES[c].capital.replace(/ \(.*\)/, '');
// The first sentence of each country's Christmas facts, with the country's own name hidden.
// One tradition per country that only that country has, so every question has exactly one right answer.
const TRADITION: Record<string, string> = {
  ca: 'In Newfoundland, people dress in silly disguises and visit their neighbors. That is called mummering.',
  mx: 'Las Posadas runs from December 16 to 24, and the walks end with a piñata party.',
  fr: 'In Provence, families set out 13 desserts on Christmas Eve.',
  de: 'The first printed Advent calendars were made here.',
  is: '13 Yule Lads visit on the 13 nights before Christmas.',
  it: 'On January 6, La Befana, a kind old woman on a broom, fills stockings with candy.',
  et: 'Christmas is called Genna and comes on January 7.',
  ph: 'The Christmas season starts in September, the longest in the world.',
  jp: 'Many families eat fried chicken and a strawberry shortcake at Christmas.',
  au: 'Christmas is in summer, so families go to the beach and sing carols outside.',
};
const traditionOf = (c: string) => TRADITION[c] ?? COUNTRIES[c].christmas;
export function Gym({ p, update, onClose }: { p: HeistProgress; update: (f: (p: HeistProgress) => HeistProgress) => void; onClose: () => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [q, setQ] = useState(0);
  const [round, setRound] = useState(0);
  const [first, setFirst] = useState(true);
  const [msg, setMsg] = useState('');
  const target = useMemo(() => pick(QUEST_COUNTRIES), [mode, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const choices = useMemo(() => shuffled([target, ...shuffled(QUEST_COUNTRIES.filter((c) => c !== target)).slice(0, 3)]), [target]);
  const [held, setHeld] = useState<string | null>(null);
  const [sorted, setSorted] = useState<string[]>([]);
  const sortSet = useMemo(() => shuffled(QUEST_COUNTRIES).slice(0, 6), [round, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const prompt = mode === 'flag' ? 'Which country has this flag?' : mode === 'capital' ? `What is the capital of ${COUNTRIES[target].name}?`
    : mode === 'xmas' ? `Which country is it? ${traditionOf(target)}` : 'Tap a country card, then tap its continent.';
  useEffect(() => { if (mode) sayPlain(prompt, 'azalea'); }, [mode, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const right = (code?: string) => {
    hs('glass-bauble-ting');
    if (first) update((x) => gymRight(x, code));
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
        <p className="hh-soft">Every 10 right answers on the first try earn 1 hint token. Get a country right on the first try for its passport stamp. All 10 stamps win the Puzzle Cube.</p>
        <div className="hh-gym-stickers">{QUEST_COUNTRIES.map((c) => <span key={c} className={p.gym.found.includes(c) ? 'got' : ''}><img src={FLAG(c)} alt="" className="hh-mini-flag" />{COUNTRIES[c].name}</span>)}</div>
        <p className="hh-pill">Right answers: {p.gym.right}. Stamps: {p.gym.found.length} of 10</p>
      </Modal>
    );
  }
  return (
    <Modal title={MODES.find((m) => m.id === mode)!.label} onClose={() => setMode(null)} wide listen={prompt}>
      <div className="hh-row"><span className="hh-pill">Question {inRound + 1} of 10</span><span className="hh-pill">Right answers: {p.gym.right}</span>{msg && <b className="hh-gym-msg">{msg}</b>}</div>
      <p className="hh-prompt">{prompt}</p>
      {mode === 'flag' && <div className="hh-gym-q"><img src={FLAG(target)} alt="A flag" className="hh-bigflag" /><div className="hh-options">{choices.map((c) => <button key={c} type="button" className="hh-option" onClick={() => (c === target ? right(c) : wrong('Not that one. Look at the colors again, or check the Atlas.'))}>{COUNTRIES[c].name}</button>)}</div></div>}
      {mode === 'capital' && <div className="hh-gym-q"><img src={FLAG(target)} alt="" className="hh-bigflag" /><div className="hh-options">{choices.map((c) => <button key={c} type="button" className="hh-option" onClick={() => (c === target ? right(c) : wrong(`${capitalOf(c)} is the capital of ${COUNTRIES[c].name}. Try again.`))}>{capitalOf(c)}</button>)}</div></div>}
      {mode === 'xmas' && <div className="hh-gym-q"><div className="hh-options">{choices.map((c) => <button key={c} type="button" className="hh-option" onClick={() => (c === target ? right(c) : wrong(`Not ${COUNTRIES[c].name}. Try again.`))}><img src={FLAG(c)} alt="" className="hh-mini-flag" /> {COUNTRIES[c].name}</button>)}</div></div>}
      {mode === 'sort' && (
        <div className="hh-gym-sort">
          <div className="hh-tiles">{sortSet.filter((c) => !sorted.includes(c)).map((c) => <button key={c} type="button" className={`hh-tile${held === c ? ' on' : ''}`} onClick={() => { setHeld(c); sayPlain(COUNTRIES[c].name); }}><img src={FLAG(c)} alt="" /> {COUNTRIES[c].name}</button>)}</div>
          <div className="hh-gym-conts">{GYM_CONT.map((c) => <button key={c} type="button" className="hh-btn" onClick={() => {
            if (!held) return sayPlain('Tap a country card first.', 'azalea');
            if (COUNTRIES[held].continent === c) { const s = [...sorted, held]; setSorted(s); const h = held; setHeld(null); right(h); if (s.length === sortSet.length) { setSorted([]); setRound((r) => r + 1); } }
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
      <p className="hh-pill">{p.toys.length} of {TOY_ORDER.length} found</p>
      <p className="hh-soft">Azalea's hint card: each country hides one toy somewhere in its story scene. Look closely and tap it.</p>
      {p.toyNote && <div className="hh-note-card"><Px src={CHARS.santa.pic} size={48} /><p>Dear detective, you found every one of my toys! Ho ho ho! Thank you. Here is a golden sleigh sticker. Love, Santa</p><Listen text="Dear detective, you found every one of my toys! Ho ho ho! Thank you. Here is a golden sleigh sticker. Love, Santa" /></div>}
    </Modal>
  );
}

// Detective Holly's own case file: what she was really doing at each sneaky moment. Sealed until the finale is done.
export function HollyFile({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal title="Holly's Case File" onClose={onClose}>
      <Narrate lines={SIDE_NARRATION.holly} />
      {open ? (
        <ul className="hh-hollyfile">
          {HOLLY_FILE.map((h) => (
            <li key={h.where}><b>{h.where}</b><span>What you saw: {h.seen}</span><span>What she was really doing: {h.real}</span><Listen text={`${h.where}. What you saw: ${h.seen} What she was really doing: ${h.real}`} /></li>
          ))}
        </ul>
      ) : (
        <>
          <div className="hh-envelope" aria-label="A sealed envelope"><span>TOP SECRET</span></div>
          <p className="hh-soft">The envelope is still sealed. It opens after the finale.</p>
        </>
      )}
      <p className="hh-soft"><Px src={CHARS.holly.pic} size={28} /> "Detectives don't explain themselves. Except in writing."</p>
    </Modal>
  );
}
