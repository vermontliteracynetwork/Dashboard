// Holiday Heist story screen (plan: "every story moment plays here first, like the Scratch game: a full-screen scene,
// characters, and one narration or speech bubble at a time, with Back and Next"). Every line is read aloud as it
// appears, with the word being read lit up. Interviews (in the chapters and on the Snow Globe Phone) happen here too,
// and each country's lost toy hides somewhere in its scene.
// Build Queue 907: read-aloud is always on, the words pop up as they are said, a tap anywhere shows the whole line,
// and there is no Skip: Next only comes once the whole line is showing.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARS, ITEMS } from '../../lib/heist/data';
import type { BgId, CharId, Line, Talk } from '../../lib/heist/types';
import { stopLine } from '../../lib/heist/voice';
import { useSpoken } from './useSpoken';
import { hs } from '../../lib/heist/sounds';
import { Px } from './ui';
import { Scene } from './scenes';

// keyOf maps a shown question to its saved key (phone questions keep their place in the full list as they open up).
export interface TalkMode { talk: Talk; heard: string[]; done: boolean; onHear: (key: string) => void; keyOf?: (i: number) => string }
export interface ToyMode { pic: string; name: string; onFind: () => void }
const COMMON = new Set(['narrator', 'security', 'snow', 'hint', 'token', 'fixed', 'torn', 'piece', 'hot', 'man', 'the', 'red', 'big']);
// Names and items show in blue, like the words you can use in a text adventure.
const KEYS = new Set([...Object.values(CHARS).map((c) => c.name), ...Object.values(ITEMS).map((i) => i.name)].flatMap((n) => n.split(/\s+/)).filter((w) => w.length > 2 && /^[A-Z]/.test(w)).map((w) => w.toLowerCase()).filter((w) => !COMMON.has(w)));
const isKey = (w: string) => KEYS.has(w.replace(/[^A-Za-z']/g, '').replace(/'s$/, '').toLowerCase());

export default function Story({ lines, bg, props, cast, title, onDone, talk, toy, doneLabel = 'Back to the case' }: {
  lines: Line[]; bg: BgId; props?: string[]; cast: CharId[]; title?: string; onDone: () => void;
  talk?: TalkMode; toy?: ToyMode; doneLabel?: string;
}) {
  const interactive = !!talk;
  const [queue, setQueue] = useState<Line[]>(lines);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'lines' | 'act'>(lines.length ? 'lines' : interactive ? 'act' : 'lines');
  const [toyFound, setToyFound] = useState(false);
  const [playId, setPlayId] = useState(0);
  const line = phase === 'lines' ? queue[idx] : undefined;
  const spoken = useSpoken(line?.text, line?.who ?? 'narrator', line?.fr, `${playId}-${idx}-${phase}`);
  const word = spoken.word;

  useEffect(() => { if (!lines.length && !interactive) onDone(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopLine(), []);

  const play = (ls: Line[]) => { if (!ls.length) return; setQueue(ls); setIdx(0); setPhase('lines'); setPlayId((n) => n + 1); };
  const next = () => {
    if (!spoken.full) { spoken.showAll(); return; }
    hs('festive-click', 0.5);
    if (idx < queue.length - 1) { setIdx(idx + 1); return; }
    stopLine();
    if (interactive) { setPhase('act'); return; }
    onDone();
  };
  const back = () => { hs('festive-click', 0.5); if (idx > 0) setIdx(idx - 1); };

  // who is on stage: the cast, plus whoever is talking now
  const stage = useMemo(() => {
    const s = cast.filter((c) => c !== 'narrator');
    const extra = [...queue.map((l) => l.who), talk?.talk.who].filter((c): c is CharId => !!c && c !== 'narrator' && !s.includes(c));
    return [...s, ...new Set(extra)].slice(0, 6);
  }, [cast, queue, talk]);
  const speaker = line?.who ?? talk?.talk.who;

  const t = talk?.talk;
  const log = phase === 'lines' ? queue.slice(0, idx + 1) : queue;
  const logRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight; }, [idx, phase, queue]);
  const say = (l: Line, i: number) => {
    const live = phase === 'lines' && i === idx;
    const show = live ? spoken.shown : Number.MAX_SAFE_INTEGER;
    return (
      <p key={`${i}-${l.text.slice(0, 12)}`} className={`hh-tale-line${live ? ' live' : ''}${l.who === 'narrator' ? '' : ' speech'}`} aria-live={live ? 'polite' : undefined}>
        {l.who !== 'narrator' && <b className="hh-tale-who">{CHARS[l.who].name}:</b>}{' '}
        {l.text.split(/\s+/).filter(Boolean).map((w, j) => <span key={j} className={`${live && j === word ? 'hl' : ''}${isKey(w) ? ' key' : ''}${j < show ? (live ? ' in' : '') : ' wait'}`}>{w} </span>)}
      </p>
    );
  };
  // her inspiration (902): a retro text adventure. A framed panel, the place name on top, the story so far as text,
  // names and items in blue, and a > prompt with what you can do next.
  return (
    <div className="hh-story" role="dialog" aria-label={title ?? 'Story'} onClick={() => { if (line && !spoken.full) spoken.showAll(); }}>
      <Scene bg={bg} props={props}>
        <div className="hh-stage">
          {stage.map((c) => (
            <span key={c} className={`hh-actor${speaker === c ? ' talking' : ''}${c === 'rudolph' ? ' big' : ''}`} aria-label={CHARS[c].name}>
              <Px src={CHARS[c].pic} />
              <span className="hh-actor-name">{CHARS[c].name}</span>
            </span>
          ))}
        </div>
        {toy && !toyFound && (
          <button type="button" className="hh-toyspot" aria-label="Something small is hiding here" onClick={(e) => { e.stopPropagation(); hs('gift-reveal'); setToyFound(true); toy.onFind(); play([{ who: 'yoga', text: `I found a lost toy! A ${toy.name.toLowerCase()}. Santa will want this back.` }]); }}>
            <Px src={toy.pic} size={30} />
          </button>
        )}
      </Scene>

      <div className="hh-tale">
        <div className="hh-tale-frame">
          <div className="hh-tale-head">
            <h2 className="hh-tale-title">{title ?? 'The Holiday Heist'}</h2>
            {line && <button type="button" className="hh-tale-listen" aria-label="Read it again" onClick={(e) => { e.stopPropagation(); spoken.replay(); }}>🔊</button>}
          </div>
          <div className="hh-tale-log" ref={logRef}>
            {log.map(say)}
            {phase === 'act' && t && (t.questions.length === 0 && t.gate
              ? t.gate.map((g, k) => <p key={k} className="hh-tale-line speech">{g.who !== 'narrator' && <b className="hh-tale-who">{CHARS[g.who].name}:</b>} {g.text}</p>)
              : <p className="hh-tale-line">{CHARS[t.who].name} is listening. What do you ask?</p>)}
            {talk?.done && phase === 'act' && <p className="hh-tale-line got">You heard everything. Check your notebook!</p>}
          </div>
          <div className="hh-tale-prompt">
            {phase === 'lines' ? (
              <>
                {spoken.full
                  ? <button type="button" className="hh-cmd go" onClick={(e) => { e.stopPropagation(); next(); }}><i>&gt;</i> {idx < queue.length - 1 ? 'Next' : interactive ? 'Ask questions' : 'Go on'}</button>
                  : <span className="hh-tale-wait">Listen... or tap to see it all</span>}
                <button type="button" className="hh-cmd" onClick={(e) => { e.stopPropagation(); back(); }} disabled={idx === 0}><i>&gt;</i> Back</button>
                <span className="hh-tale-count">{idx + 1} of {queue.length}</span>
              </>
            ) : (
              <>
                {t && t.questions.map((q, i) => {
                  const key = talk!.keyOf ? talk!.keyOf(i) : String(i);
                  const heard = talk!.heard.includes(key);
                  return <button key={key} type="button" className={`hh-cmd ask${heard ? ' heard' : ''}`} onClick={() => { hs('festive-click', 0.5); talk!.onHear(key); play(q.a); }}><i>&gt;</i> Ask: {q.q}{heard ? ' (asked)' : ''}</button>;
                })}
                <button type="button" className={`hh-cmd${talk?.done ? ' go' : ''}`} onClick={() => { stopLine(); onDone(); }}><i>&gt;</i> {doneLabel}</button>
              </>
            )}
            <span className="hh-cursor" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
