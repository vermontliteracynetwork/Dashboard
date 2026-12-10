import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import { CHARS, COUNTRIES, FLAG, QUEST_COUNTRIES, SUSPECTS } from '../../lib/heist/data';
import { isInitiated, isLive } from '../../lib/heist/state';
import { saveConfig, useHeistConfig } from '../../lib/heist/events';
import { sayPlain, stopLine } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import './heistShow.css';

// Build Queue 910: the Holiday Heist launch show. She presents it full screen to the class from her teacher Home
// screen ("like a presentation almost with animations, motion, an intro to the quest that i can lead"): the story so
// far, the mission, the 10 countries, the suspects, the tools, the daily challenges, hints, the detective rules and the
// accusation. The last slide has Initiate Quest, the only thing that puts the quest on student dashboards.
const A = '/heist/';
const pic = (file: string) => `${A}${file}`;
const charPic = (id: keyof typeof CHARS) => CHARS[id].pic;

interface Slide { id: string; title: string; say: string; body: ReactNode; bg?: string }
const d = (i: number, step = 0.12): CSSProperties => ({ animationDelay: `${0.15 + i * step}s` });

const NARRATIVE = 'It was the night of the Jingle Bell Ball, and the North Pole was so sparkly that even the snow was showing off. At 9:00 p.m., Santa hung his famous boots in the sock closet so he could dance in his fuzzy slippers. At 9:15, he went back for them, and the hooks were empty! The Head Elf ran in with his clipboard and found a dog snoring in the sock pile with a sock on his head. That dog was Yoga. "Dog fur on the boot box!" said the Head Elf. "Yoga, you are Suspect Number One!" Then Azalea the cat stepped out from behind the coats. She knew Yoga had been asleep all night, because he snores like a tuba. And the closet floor was covered in clues. Now Yoga and Azalea need a team of real detectives to follow the clues around the world, find the real boot taker, and clear Yoga\'s name by January 4.';

const MISSION = [
  { t: 'Travel', s: 'Fly around the world to 10 real countries.', img: pic('deco/trinket_03_gold_bauble.png') },
  { t: 'Solve', s: 'Crack escape room puzzles to find clues.', img: pic('items/item_decoder_ring.png') },
  { t: 'Interview', s: 'Call the suspects and ask good questions.', img: pic('deco/trinket_16_snow_globe.png') },
  { t: 'Decide', s: 'Use your clues to figure out who did it.', img: pic('items/item_detective_badge.png') },
];
const TOOLS = [
  { t: 'Suspect Board', s: 'A card for every suspect. Pin clues to them, write notes, and cross someone out when a clue proves they could not have done it.', img: pic('items/item_map_piece.png') },
  { t: 'Clue Notebook', s: 'Every clue you find goes on a list. Tap one to hear it again.', img: pic('items/item_password_scroll.png') },
  { t: 'Snow Globe Phone', s: 'Call a suspect to hear their story. New questions appear as you find new clues.', img: pic('deco/trinket_16_snow_globe.png') },
  { t: 'Atlas', s: 'Real facts about every country: the flag, the capital, the food and how they celebrate.', img: pic('deco/trinket_03_gold_bauble.png') },
];
const RULES = [
  { t: 'Be a kind detective.', s: 'Everyone in this story is kind, even when they are grumpy or accused. You are too.' },
  { t: 'Read and listen closely.', s: 'Every clue matters. Some clues trick you, so check them twice.' },
  { t: 'Try, try again.', s: 'Wrong answers are part of being a detective. Think, change one thing, and try again.' },
  { t: 'Solve it yourself.', s: 'Keep your answers and your ideas secret, so every detective gets to crack the case.' },
  { t: 'Play every day.', s: 'Your daily challenge gives you a new clue. Missed a day? You can catch up.' },
];
const DAYS = 28; // Dec 8 to Jan 4

function Snow({ n = 40 }: { n?: number }) {
  const flakes = useMemo(() => Array.from({ length: n }, (_, i) => ({
    left: (i * 37) % 100, size: 6 + ((i * 13) % 12), dur: 7 + ((i * 7) % 9), delay: -((i * 11) % 14), drift: ((i % 5) - 2) * 18,
  })), [n]);
  return (
    <div className="hs-snow" aria-hidden="true">
      {flakes.map((f, i) => <span key={i} style={{ left: `${f.left}%`, width: f.size, height: f.size, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, ['--drift' as string]: `${f.drift}px` }} />)}
    </div>
  );
}

export default function HeistLaunchShow() {
  const navigate = useNavigate();
  const role = useStore((s) => s.role);
  const setRole = useStore((s) => s.setRole);
  const cfg = useHeistConfig();
  const [i, setI] = useState(0);
  const [full, setFull] = useState(false);
  const [launching, setLaunching] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const started = isInitiated(cfg);
  const live = isLive(cfg);

  useEffect(() => { if (role !== 'teacher') setRole('teacher'); }, [role, setRole]);

  const initiate = () => {
    if (launching) return;
    const now = new Date().toISOString();
    saveConfig({ initiatedAt: now, launchedAt: now, launched: true, hideWidget: false });
    setLaunching(true);
    hs('jinglevictory'); window.setTimeout(() => hs('gifttada'), 600);
  };

  const slides: Slide[] = [
    {
      id: 'title', title: 'The Holiday Heist', bg: 'night',
      say: "The Holiday Heist. The Mystery of Santa's Missing Boots.",
      body: (
        <div className="hs-title">
          <img className="hs-boots" src={pic('items/item_santas_boots.png')} alt="" />
          <h1 className="hs-big hs-in">The Holiday Heist</h1>
          <p className="hs-sub hs-in" style={d(3)}>The Mystery of Santa's Missing Boots</p>
          <div className="hs-duo hs-in" style={d(5)}>
            <img src={charPic('yoga')} alt="Yoga" />
            <img src={charPic('azalea')} alt="Azalea" />
          </div>
        </div>
      ),
    },
    {
      id: 'story', title: 'The night it happened', bg: 'ball',
      say: NARRATIVE,
      body: (
        <div className="hs-story">
          <div className="hs-cast">
            {(['santa', 'chief', 'yoga', 'azalea'] as const).map((c, k) => (
              <figure key={c} className="hs-pop" style={d(k, 0.25)}><img src={charPic(c)} alt="" /><figcaption>{CHARS[c].name}</figcaption></figure>
            ))}
          </div>
          <p className="hs-narr hs-in" style={d(4)}>{NARRATIVE}</p>
        </div>
      ),
    },
    {
      id: 'mission', title: 'Your mission, detectives',
      say: 'Your mission, detectives. ' + MISSION.map((m) => `${m.t}. ${m.s}`).join(' '),
      body: (
        <div className="hs-cards four">
          {MISSION.map((m, k) => (
            <div key={m.t} className="hs-card hs-pop" style={d(k, 0.3)}>
              <span className="hs-num">{k + 1}</span>
              <img src={m.img} alt="" />
              <b>{m.t}</b><span>{m.s}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'world', title: 'Around the world in 10 countries', bg: 'map',
      say: `Around the world in 10 countries: ${QUEST_COUNTRIES.map((c) => COUNTRIES[c].name).join(', ')}. You will learn real facts, like each country's flag, its capital and how it celebrates. After each chapter, a riddle tells you where to fly next. A new chapter opens every few days, from December 8 to January 2.`,
      body: (
        <div className="hs-world">
          <div className="hs-flags">
            {QUEST_COUNTRIES.map((c, k) => (
              <figure key={c} className="hs-flag hs-fly" style={d(k, 0.18)}><img src={FLAG(c)} alt="" /><figcaption>{COUNTRIES[c].name}</figcaption></figure>
            ))}
          </div>
          <img className="hs-plane" src={charPic('yoga')} alt="" />
          <p className="hs-line hs-in" style={d(11, 0.18)}>Real flags, capitals and traditions. A riddle tells you where to fly next. A new chapter opens every few days, December 8 to January 2.</p>
        </div>
      ),
    },
    {
      id: 'suspects', title: 'Meet the suspects',
      say: `Meet the suspects: ${SUSPECTS.map((s) => CHARS[s].name).join(', ')}. One of them borrowed the boots. Being a suspect does not mean they did it, and everyone in this story is kind to each other.`,
      body: (
        <div className="hs-suspects">
          <div className="hs-grid8">
            {SUSPECTS.map((s, k) => (
              <figure key={s} className="hs-sus hs-pop" style={d(k, 0.16)}><span className="hs-pin" /><img src={charPic(s)} alt="" /><figcaption>{CHARS[s].name}</figcaption></figure>
            ))}
          </div>
          <p className="hs-line hs-in" style={d(10, 0.16)}>One of them borrowed the boots. Being a suspect does not mean they did it.</p>
        </div>
      ),
    },
    {
      id: 'tools', title: 'Your detective tools',
      say: 'Your detective tools. ' + TOOLS.map((m) => `${m.t}: ${m.s}`).join(' '),
      body: (
        <div className="hs-cards four">
          {TOOLS.map((m, k) => (
            <div key={m.t} className="hs-card hs-pop" style={d(k, 0.3)}>
              <img src={m.img} alt="" />
              <b>{m.t}</b><span>{m.s}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'daily', title: 'A daily challenge every day',
      say: 'A daily challenge every day, from December 8 to January 4. Each one gives you a new clue and a helper, like a hint token or a streak freeze. Play every day to build your streak and spin Yoga\'s Snack Slots. Missed a day? You can catch up.',
      body: (
        <div className="hs-daily">
          <div className="hs-cal">
            {Array.from({ length: DAYS }, (_, k) => {
              const date = new Date(2026, 11, 8 + k);
              return <span key={k} className="hs-day hs-pop" style={d(k, 0.05)}><small>{date.toLocaleDateString([], { month: 'short' })}</small>{date.getDate()}</span>;
            })}
          </div>
          <ul className="hs-list">
            <li className="hs-in" style={d(6, 0.25)}>Every daily challenge gives you a new clue.</li>
            <li className="hs-in" style={d(7, 0.25)}>You also get a helper: a hint token, a fog that makes your next hint free, or a streak freeze.</li>
            <li className="hs-in" style={d(8, 0.25)}>Build a streak and spin Yoga's Snack Slots. Missed a day? You can catch up.</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'hints', title: 'Stuck? Hints are riddles',
      say: 'Stuck? Hints are riddles. A hint costs a hint token, and it will not just tell you the answer. It gives you a riddle to think about. The puzzles get harder as you go, so think like a detective, and try, try again.',
      body: (
        <div className="hs-hints">
          <img className="hs-token" src={pic('items/item_hint_token.png')} alt="" />
          <div className="hs-bubble hs-in" style={d(2)}>"I have hands but cannot clap. Look at me to know when the boots went missing."</div>
          <ul className="hs-list">
            <li className="hs-in" style={d(4, 0.25)}>A hint costs 1 hint token.</li>
            <li className="hs-in" style={d(5, 0.25)}>Hints never give the answer. They give you a riddle to think about.</li>
            <li className="hs-in" style={d(6, 0.25)}>The puzzles get harder as you go. Trial and error is part of the fun.</li>
          </ul>
        </div>
      ),
    },
    {
      id: 'rules', title: 'Detective rules',
      say: 'Detective rules. ' + RULES.map((r, k) => `${k + 1}. ${r.t} ${r.s}`).join(' '),
      body: (
        <ol className="hs-rules">
          {RULES.map((r, k) => <li key={r.t} className="hs-in" style={d(k, 0.35)}><b>{r.t}</b> <span>{r.s}</span></li>)}
        </ol>
      ),
    },
    {
      id: 'accuse', title: 'The big accusation',
      say: `The big accusation. When you have solved the case, by January 4, pick the suspect you think borrowed the boots, and choose your 3 best clue cards as your reasons. Send it to your teacher. Then your teacher starts the Grand Reveal, and everyone finds out who did it.${cfg.reward ? ` The reward: ${cfg.reward}` : ''}`,
      body: (
        <div className="hs-accuse">
          <div className="hs-steps">
            <div className="hs-step hs-pop" style={d(0, 0.35)}><b>1</b><span>Pick the suspect you think borrowed the boots.</span></div>
            <div className="hs-step hs-pop" style={d(1, 0.35)}><b>2</b><span>Choose your 3 best clue cards as your reasons.</span></div>
            <div className="hs-step hs-pop" style={d(2, 0.35)}><b>3</b><span>Send it to your teacher by January 4.</span></div>
          </div>
          <p className="hs-line hs-in" style={d(4, 0.35)}>Then comes the Grand Reveal, and everyone finds out who did it.</p>
          {cfg.reward && <p className="hs-reward hs-in" style={d(5, 0.35)}>The reward: {cfg.reward}</p>}
        </div>
      ),
    },
    {
      id: 'go', title: 'Ready, detectives?', bg: 'night',
      say: launching || started ? 'The quest is live! Open your Computer and tap the Holiday Heist widget to start.' : 'Ready, detectives? When your teacher presses Initiate Quest, the Holiday Heist appears on your dashboard.',
      body: (
        <div className="hs-go">
          {launching || started ? (
            <div className="hs-done">
              <div className="hs-burst" aria-hidden="true">{Array.from({ length: 18 }, (_, k) => <span key={k} style={{ ['--a' as string]: `${k * 20}deg`, animationDelay: `${(k % 3) * 0.12}s` }} />)}</div>
              <img className="hs-boots small" src={pic('items/item_santas_boots.png')} alt="" />
              <h2 className="hs-big">{live || launching ? 'The quest is live!' : 'The quest is paused'}</h2>
              <p className="hs-sub">{live || launching ? 'Open your Computer and tap the Holiday Heist widget to start.' : 'Turn it back on from the Holiday Heist page.'}</p>
            </div>
          ) : (
            <>
              <div className="hs-duo hs-in"><img src={charPic('yoga')} alt="Yoga" /><img src={charPic('azalea')} alt="Azalea" /></div>
              <p className="hs-sub hs-in" style={d(2)}>When I press the button, the Holiday Heist appears on your dashboard.</p>
              <button type="button" className="hs-initiate hs-in" style={d(4)} onClick={initiate}>Initiate Quest</button>
            </>
          )}
        </div>
      ),
    },
  ];
  const last = slides.length - 1;
  const slide = slides[Math.min(i, last)];

  const go = useCallback((n: number) => {
    stopLine();
    setI((cur) => { const to = Math.max(0, Math.min(last, n)); if (to !== cur) hs(to > cur ? 'sleigh-bells' : 'festive-click', 0.6); return to; });
  }, [last]);
  const enterFull = useCallback(() => { const el = rootRef.current; if (el && !document.fullscreenElement) void el.requestFullscreen?.().catch(() => undefined); }, []);
  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined); else enterFull(); };

  useEffect(() => {
    const onFs = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  useEffect(() => () => stopLine(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName) && e.key === ' ') return;
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); if (i < last) go(i + 1); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(i - 1); }
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(last);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [i, last, go]);

  return (
    <div ref={rootRef} className={`hs-root hs-bg-${slide.bg ?? 'pine'}`}>
      <Snow />
      <div key={slide.id} className="hs-slide">
        {slide.id !== 'title' && <h2 className="hs-h hs-in">{slide.title}</h2>}
        {slide.body}
      </div>
      <div className="hs-bar">
        <button type="button" className="hs-btn" onClick={() => { stopLine(); if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined); navigate('/teacher/holiday-heist'); }} title="Leave the show">Exit</button>
        <button type="button" className="hs-btn" onClick={toggleFull} title="Full screen for the class (Esc leaves it)">{full ? 'Leave full screen' : 'Full screen'}</button>
        <button type="button" className="hs-btn" onClick={() => sayPlain(slide.say, 'narrator')} title="Read this slide aloud">Read aloud</button>
        <span className="hs-dots">
          {slides.map((s, k) => <button key={s.id} type="button" className={`hs-dot${k === i ? ' on' : ''}`} onClick={() => go(k)} aria-label={`Slide ${k + 1}: ${s.title}`} title={s.title} />)}
        </span>
        <span className="hs-count">{i + 1} of {slides.length}</span>
        <button type="button" className="hs-btn" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
        <button type="button" className="hs-btn go" onClick={() => { if (i === 0) enterFull(); go(i + 1); }} disabled={i === last}>{i === 0 ? 'Start' : 'Next'}</button>
      </div>
    </div>
  );
}
