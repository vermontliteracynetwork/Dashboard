// Holiday Heist story screen (plan: "every story moment plays here first, like the Scratch game: a full-screen scene,
// characters, and one narration or speech bubble at a time, with Back and Next"). Every line is read aloud as it
// appears, with the word being read lit up. Talking to a witness and using items happen here too.
import { useEffect, useMemo, useState } from 'react';
import { CHARS, ITEMS } from '../../lib/heist/data';
import type { BgId, CharId, ItemId, Line, Talk, UseItem } from '../../lib/heist/types';
import { sayLine, stopLine } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { ItemTray, Px, useItemPick } from './ui';
import { Scene } from './scenes';

export interface TalkMode { talk: Talk; heard: string[]; shown: boolean; done: boolean; onHear: (key: string) => void; onShow: () => void }
export interface UseMode { use: UseItem; onUsed: () => void }

const N = (text: string): Line => ({ who: 'narrator', text });
const Z = (text: string): Line => ({ who: 'azalea', text });

export default function Story({ lines, bg, props, cast, title, onDone, talk, use, items = [], doneLabel = 'Back to the case' }: {
  lines: Line[]; bg: BgId; props?: string[]; cast: CharId[]; title?: string; onDone: () => void;
  talk?: TalkMode; use?: UseMode; items?: ItemId[]; doneLabel?: string;
}) {
  const interactive = !!talk || !!use;
  const [queue, setQueue] = useState<Line[]>(lines);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'lines' | 'act'>(lines.length ? 'lines' : interactive ? 'act' : 'lines');
  const [word, setWord] = useState(-1);
  const [picked, setPicked] = useItemPick();
  const [used, setUsed] = useState(false);
  const line = phase === 'lines' ? queue[idx] : undefined;

  useEffect(() => { if (!lines.length && !interactive) onDone(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!line) return;
    setWord(-1);
    sayLine(line.text, line.who, { fr: line.fr, onWord: setWord });
  }, [line, idx]);
  useEffect(() => () => stopLine(), []);

  const play = (ls: Line[]) => { if (!ls.length) return; setQueue(ls); setIdx(0); setPhase('lines'); };
  const next = () => {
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

  const words = line ? line.text.split(/\s+/) : [];
  const t = talk?.talk;
  return (
    <div className="hh-story" role="dialog" aria-label={title ?? 'Story'}>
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

      <div className="hh-bubble-wrap">
        {line ? (
          <div className={`hh-bubble${line.who === 'narrator' ? ' narr' : ''}`}>
            {line.who !== 'narrator' && <span className="hh-bubble-name">{CHARS[line.who].name}</span>}
            <p aria-live="polite">{words.map((w, i) => <span key={i} className={i === word ? 'hl' : ''}>{w} </span>)}</p>
            <button type="button" className="hh-listen" aria-label="Read it again" onClick={() => sayLine(line.text, line.who, { fr: line.fr, onWord: setWord, force: true })}>🔊</button>
          </div>
        ) : t ? (
          <div className="hh-bubble ask">
            <span className="hh-bubble-name">{CHARS[t.who].name}</span>
            {t.needs && !talk.shown ? (
              <>
                <p>{(t.gate ?? [{ who: t.who, text: 'Show me something first.' }]).map((g) => g.text).join(' ')}</p>
                <button type="button" className="hh-listen" aria-label="Listen" onClick={() => play(t.gate ?? [])}>🔊</button>
              </>
            ) : (
              <div className="hh-questions">
                {t.questions.map((q, i) => {
                  const heard = talk.heard.includes(String(i));
                  return (
                    <button key={i} type="button" className={`hh-q${heard ? ' heard' : ''}`} onClick={() => { hs('festive-click', 0.5); talk.onHear(String(i)); play(q.a); }}>
                      {heard ? '✓ ' : ''}{q.q}
                    </button>
                  );
                })}
              </div>
            )}
            {talk.done && <p className="hh-gotit">You got the clue!</p>}
          </div>
        ) : use ? (
          <div className="hh-bubble ask"><p>{use.use.target[0].toUpperCase() + use.use.target.slice(1)}: use the right item from your items.</p></div>
        ) : null}

        <div className="hh-story-nav">
          {phase === 'lines' ? (
            <>
              <button type="button" className="hh-btn ghost" onClick={back} disabled={idx === 0}>Back</button>
              <span className="hh-soft">{idx + 1} of {queue.length}</span>
              <button type="button" className="hh-btn go" onClick={next}>Next</button>
              {!interactive && queue.length > 2 && <button type="button" className="hh-btn ghost small" onClick={() => { stopLine(); onDone(); }}>Skip</button>}
            </>
          ) : (
            <button type="button" className={`hh-btn ${talk?.done || used ? 'go' : 'ghost'}`} onClick={() => { stopLine(); onDone(); }}>{doneLabel}</button>
          )}
        </div>
        {phase === 'act' && ((t?.needs && !talk?.shown) || (use && !used)) && (
          <ItemTray items={items} picked={picked} setPicked={setPicked} onDrop={drop}
            hint={use ? `Drag an item onto ${use.use.target}, or tap it and then tap the target.` : `Drag an item onto ${CHARS[t!.who].name}, or tap it and then tap them.`} />
        )}
      </div>
    </div>
  );
}
