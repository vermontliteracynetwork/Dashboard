// Holiday Heist story screen (plan: "every story moment plays here first, like the Scratch game: a full-screen scene,
// characters, and one narration or speech bubble at a time, with Back and Next"). Every line is read aloud as it
// appears, with the word being read lit up. Talking to a witness and using items happen here too.
// Build Queue 907: read-aloud is always on, the words pop up as they are said, a tap anywhere shows the whole line,
// and there is no Skip: Next only comes once the whole line is showing.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CHARS, ITEMS } from '../../lib/heist/data';
import type { BgId, CharId, ItemId, Line, Talk, UseItem } from '../../lib/heist/types';
import { stopLine } from '../../lib/heist/voice';
import { useSpoken } from './useSpoken';
import { hs } from '../../lib/heist/sounds';
import { ItemTray, Px, useItemPick } from './ui';
import { Scene } from './scenes';

export interface TalkMode { talk: Talk; heard: string[]; shown: boolean; done: boolean; onHear: (key: string) => void; onShow: () => void }
export interface UseMode { use: UseItem; onUsed: () => void }

const N = (text: string): Line => ({ who: 'narrator', text });
const COMMON = new Set(['narrator', 'security', 'snow', 'hint', 'token', 'fixed', 'torn', 'piece', 'hot', 'man', 'the', 'red', 'big']);
// Names and items show in blue, like the words you can use in a text adventure.
const KEYS = new Set([...Object.values(CHARS).map((c) => c.name), ...Object.values(ITEMS).map((i) => i.name)].flatMap((n) => n.split(/\s+/)).filter((w) => w.length > 2 && /^[A-Z]/.test(w)).map((w) => w.toLowerCase()).filter((w) => !COMMON.has(w)));
const isKey = (w: string) => KEYS.has(w.replace(/[^A-Za-z']/g, '').replace(/'s$/, '').toLowerCase());
const Z = (text: string): Line => ({ who: 'azalea', text });

export default function Story({ lines, bg, props, cast, title, onDone, talk, use, items = [], doneLabel = 'Back to the case' }: {
  lines: Line[]; bg: BgId; props?: string[]; cast: CharId[]; title?: string; onDone: () => void;
  talk?: TalkMode; use?: UseMode; items?: ItemId[]; doneLabel?: string;
}) {
  const interactive = !!talk || !!use;
  const [queue, setQueue] = useState<Line[]>(lines);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'lines' | 'act'>(lines.length ? 'lines' : interactive ? 'act' : 'lines');
  const [picked, setPicked] = useItemPick();
  const [used, setUsed] = useState(false);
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
    if (interactive && !used) { setPhase('act'); return; }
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

  const drop = (item: ItemId, target: string) => {
    setPicked(null);
    if (talk && target === 'who') {
      if (talk.shown) return play([N(`${CHARS[talk.talk.who].name} already saw it.`)]);
      if (item === talk.talk.needs) { hs('festive-confirm'); talk.onShow(); return play([N(`You showed the ${ITEMS[item].name}.`), ...(item === 'cane' ? [{ who: talk.talk.who, text: 'Ooh, a candy cane! Merci! Okay, okay, I will talk.' } as Line] : [{ who: talk.talk.who, text: 'Oh! A real detective. Ask me anything.' } as Line])]); }
      hs('snowball-throw', 0.6);
      return play(item === 'hotsauce' ? [{ who: 'yoga', text: 'Hot sauce?' }, N('Nobody wants the hot sauce.')] : [Z(`The ${ITEMS[item].name} is not what they want.`)]);
    }
    if (use && target === 'use') {
      if (item === use.use.item) { hs('festive-confirm'); setUsed(true); use.onUsed(); return play(use.use.result); }
      hs('snowball-throw', 0.6);
      return play(item === 'hotsauce' ? [{ who: 'yoga', text: 'Hot sauce?' }, N('Nobody wants the hot sauce.')] : [Z(`The ${ITEMS[item].name} does not fit there. Try another item.`)]);
    }
  };
  const tapTarget = (target: string) => { if (picked) drop(picked, target); };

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
          {stage.map((c) => {
            const target = talk && c === talk.talk.who ? 'who' : use?.use.who === c ? 'use' : '';
            return (
              <button key={c} type="button" className={`hh-actor${speaker === c ? ' talking' : ''}${target ? ' droppable' : ''}${c === 'rudolph' ? ' big' : ''}`}
                data-hh-drop={target || undefined} onClick={() => target && tapTarget(target)} aria-label={CHARS[c].name} tabIndex={target ? 0 : -1}>
                <Px src={CHARS[c].pic} />
                <span className="hh-actor-name">{CHARS[c].name}</span>
              </button>
            );
          })}
          {use && !use.use.who && (
            <button type="button" className="hh-actor droppable prop" data-hh-drop="use" onClick={() => tapTarget('use')} aria-label={use.use.target}>
              {use.use.prop && <Px src={use.use.prop} />}
              <span className="hh-actor-name">{use.use.target}</span>
            </button>
          )}
        </div>
      </Scene>

      <div className="hh-tale">
        <div className="hh-tale-frame">
          <div className="hh-tale-head">
            <h2 className="hh-tale-title">{title ?? 'The Holiday Heist'}</h2>
            {line && <button type="button" className="hh-tale-listen" aria-label="Read it again" onClick={(e) => { e.stopPropagation(); spoken.replay(); }}>🔊</button>}
          </div>
          <div className="hh-tale-log" ref={logRef}>
            {log.map(say)}
            {phase === 'act' && t && (t.needs && !talk!.shown
              ? <p className="hh-tale-line live speech"><b className="hh-tale-who">{CHARS[t.who].name}:</b> {(t.gate ?? [{ who: t.who, text: 'Show me something first.' }]).map((g) => g.text).join(' ')}</p>
              : <p className="hh-tale-line">{CHARS[t.who].name} is listening. What do you ask?</p>)}
            {phase === 'act' && use && !used && <p className="hh-tale-line">{use.use.target[0].toUpperCase() + use.use.target.slice(1)} is here. Use the right item.</p>}
            {talk?.done && phase === 'act' && <p className="hh-tale-line got">You got the clue!</p>}
          </div>
          <div className="hh-tale-prompt">
            {phase === 'lines' ? (
              <>
                {spoken.full
                  ? <button type="button" className="hh-cmd go" onClick={(e) => { e.stopPropagation(); next(); }}><i>&gt;</i> {idx < queue.length - 1 ? 'Next' : interactive && !used ? 'Look around' : 'Go on'}</button>
                  : <span className="hh-tale-wait">Listen... or tap to see it all</span>}
                <button type="button" className="hh-cmd" onClick={(e) => { e.stopPropagation(); back(); }} disabled={idx === 0}><i>&gt;</i> Back</button>
                <span className="hh-tale-count">{idx + 1} of {queue.length}</span>
              </>
            ) : (
              <>
                {t && !(t.needs && !talk!.shown) && t.questions.map((q, i) => {
                  const heard = talk!.heard.includes(String(i));
                  return <button key={i} type="button" className={`hh-cmd ask${heard ? ' heard' : ''}`} onClick={() => { hs('festive-click', 0.5); talk!.onHear(String(i)); play(q.a); }}><i>&gt;</i> Ask: {q.q}{heard ? ' (asked)' : ''}</button>;
                })}
                {t?.needs && !talk!.shown && <button type="button" className="hh-cmd" onClick={() => play(t.gate ?? [])}><i>&gt;</i> Listen again</button>}
                <button type="button" className={`hh-cmd${talk?.done || used ? ' go' : ''}`} onClick={() => { stopLine(); onDone(); }}><i>&gt;</i> {doneLabel}</button>
              </>
            )}
            <span className="hh-cursor" aria-hidden="true" />
          </div>
        </div>
        {phase === 'act' && ((t?.needs && !talk?.shown) || (use && !used)) && (
          <ItemTray items={items} picked={picked} setPicked={setPicked} onDrop={drop}
            hint={use ? `Drag an item onto ${use.use.target}, or tap it and then tap the target.` : `Drag an item onto ${CHARS[t!.who].name}, or tap it and then tap them.`} />
        )}
      </div>
    </div>
  );
}
