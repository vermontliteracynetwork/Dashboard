// Holiday Heist puzzle pop-up (plan: "the puzzle, big buttons, a hint lightbulb and Azalea's reaction. Wrong tries get
// a meme and a retry"). Hints cost hint tokens (a bonus clue makes the next one free); a Puzzle Pass skips a puzzle.
import { useState } from 'react';
import { CHARS, LETTER_DAYS, SUSPECTS } from '../../lib/heist/data';
import { checkAnswer } from '../../lib/heist/hash';
import { hasLetter, letterOf, passAllowed } from '../../lib/heist/state';
import type { CharId, HeistProgress, PuzzleDef } from '../../lib/heist/types';
import { sayLine } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { Fx, Meme, Modal, Px } from './ui';
import { Backward, Choice, Cipher, ClockPuzzle, CodeLock, Coords, Logic, Pairs, Recap, Ring, SillyPuzzle, Tiles, Unscramble, Warmup, type KitProps } from './kit1';
import { Jigsaw, Lights, MapListen, Match3, Maze, Memory, Nonogram, Pipes, Simon, Sliding, Spot, Symmetry, WordSearch } from './kit2';

export default function Puzzle({ def, p, onSolved, onWrong, onHint, onPass, onClose, onBuyLetter, onGuess, onCalendar }: {
  def: PuzzleDef; p: HeistProgress; onSolved: () => void; onWrong: () => void; onHint: () => boolean; onPass: () => void; onClose: () => void;
  onBuyLetter?: (date: string) => void; onGuess?: (who: CharId) => void; onCalendar?: () => void;
}) {
  const [warm, setWarm] = useState(!def.warmup);
  const [won, setWon] = useState(false);
  const [oops, setOops] = useState(0);
  const seen = p.hintsSeen[def.id] ?? 0;
  const win = () => { if (won) return; hs('festive-confirm'); setWon(true); };
  const tryAnswer = (a: string) => {
    if (checkAnswer(def.id, a, def.ans)) { win(); return true; }
    hs('ice-crack'); onWrong(); setOops((n) => n + 1); return false;
  };
  const kit: KitProps = { def, win, tryAnswer, items: p.items };
  const body = () => {
    switch (def.type) {
      case 'code': return <CodeLock {...kit} />;
      case 'choice': return <Choice {...kit} />;
      case 'clock': return <ClockPuzzle {...kit} />;
      case 'cipher': return <Cipher {...kit} />;
      case 'ring': return <Ring {...kit} />;
      case 'pairs': return <Pairs {...kit} />;
      case 'logic': return <Logic {...kit} />;
      case 'coords': return <Coords {...kit} />;
      case 'tiles': return <Tiles {...kit} />;
      case 'unscramble': return <Unscramble {...kit} />;
      case 'silly': return <SillyPuzzle {...kit} />;
      case 'recap': return <Recap {...kit} />;
      case 'backward': return <Backward {...kit} />;
      case 'lights': return <Lights {...kit} />;
      case 'pipes': return <Pipes {...kit} />;
      case 'memory': return <Memory {...kit} />;
      case 'simon': return <Simon {...kit} />;
      case 'nonogram': return <Nonogram {...kit} />;
      case 'sliding': return <Sliding {...kit} />;
      case 'spot': return <Spot {...kit} />;
      case 'jigsaw': return <Jigsaw {...kit} />;
      case 'maze': return <Maze {...kit} />;
      case 'ice': return <Maze {...kit} ice />;
      case 'wordsearch': return <WordSearch {...kit} />;
      case 'match3': return <Match3 {...kit} />;
      case 'symmetry': return <Symmetry {...kit} />;
      case 'maplisten': return <MapListen {...kit} />;
      case 'master': return <MasterLock p={p} tryAnswer={tryAnswer} onBuy={onBuyLetter} onCalendar={onCalendar} />;
      case 'guess': return <Guess onGuess={(w) => { hs('festive-confirm'); onGuess?.(w); }} />;
      default: return null;
    }
  };
  const hintLabel = seen >= 3 ? 'All 3 hints shown' : p.freeHints > 0 ? 'Free hint (bonus clue)' : p.hints > 0 ? `Hint: 1 token (you have ${p.hints})` : 'No hint tokens yet';
  return (
    <Modal title={def.title} onClose={onClose} wide className="hh-puzzle" listen={warm ? def.prompt : undefined}>
      {!warm ? <Warmup id={def.warmup!} onDone={() => setWarm(true)} /> : won ? (
        <div className="hh-won">
          <Fx name="cane" size={160} />
          <Meme kind="win" caption="Solved!" />
          <button type="button" className="hh-btn go big" onClick={onSolved}>Continue</button>
        </div>
      ) : (
        <>
          <p className="hh-prompt">{def.prompt}</p>
          <div className="hh-pz-body">{body()}</div>
          {oops > 0 && <div className="hh-oops" key={oops}><Meme kind="wrong" caption="Not quite. Try again!" /></div>}
          {def.type !== 'guess' && (
            <div className="hh-hints">
              <button type="button" className="hh-btn hint" disabled={seen >= 3 || (p.freeHints <= 0 && p.hints <= 0)} onClick={() => { if (onHint()) hs('tinsel-shimmer'); }}>
                <Px src="/heist/items/item_hint_token.png" size={28} /> {hintLabel}
              </button>
              {p.passes > 0 && passAllowed(def.id) && <button type="button" className="hh-btn ghost" onClick={onPass}>Use a Puzzle Pass ({p.passes})</button>}
              {def.hints.slice(0, seen).map((h, i) => (
                <p key={i} className="hh-hint"><Px src={CHARS.azalea.pic} size={28} /> {h}
                  <button type="button" className="hh-listen" aria-label="Hear the hint" onClick={() => sayLine(h, 'azalea', { force: true })}>🔊</button></p>
              ))}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

// The Master Password: 21 letter spaces. The Password Scroll fills in every letter earned.
function MasterLock({ p, tryAnswer, onBuy, onCalendar }: { p: HeistProgress; tryAnswer: (a: string) => boolean; onBuy?: (date: string) => void; onCalendar?: () => void }) {
  const words = [3, 5, 3, 4, 6];
  const [ask, setAsk] = useState<string | null>(null);
  let k = 0;
  const all = LETTER_DAYS.every((d) => hasLetter(p, d));
  const full = LETTER_DAYS.map((d) => letterOf(d)).join('');
  return (
    <div className="hh-master">
      <div className="hh-master-words">
        {words.map((n, w) => (
          <div key={w} className="hh-master-word">
            {Array.from({ length: n }, () => { const date = LETTER_DAYS[k++]; const has = hasLetter(p, date); return (
              <button key={date} type="button" className={`hh-master-box${has ? ' set' : ''}`} onClick={() => !has && setAsk(date)} aria-label={has ? letterOf(date) : 'Missing letter'}>{has ? letterOf(date) : '?'}</button>
            ); })}
          </div>
        ))}
      </div>
      <p className="hh-soft">{LETTER_DAYS.filter((d) => hasLetter(p, d)).length} of 21 letters</p>
      {ask && (
        <div className="hh-ask">
          <p>This letter comes from the {new Date(`${ask}T12:00:00`).toLocaleDateString([], { month: 'long', day: 'numeric' })} daily challenge.</p>
          <div className="hh-row">
            {onCalendar && <button type="button" className="hh-btn go" onClick={onCalendar}>Play it on the calendar</button>}
            {onBuy && <button type="button" className="hh-btn" disabled={p.hints < 2} onClick={() => { onBuy(ask); setAsk(null); }}>Use 2 hint tokens</button>}
          </div>
        </div>
      )}
      <button type="button" className="hh-btn go big" disabled={!all} onClick={() => tryAnswer(full)}>{all ? 'Open the frozen lock' : 'Collect every letter to open it'}</button>
    </div>
  );
}

function Guess({ onGuess }: { onGuess: (w: CharId) => void }) {
  const cards: CharId[] = [...SUSPECTS, 'rudolph'];
  return (
    <div className="hh-guess">
      {cards.map((c) => (
        <button key={c} type="button" className="hh-option guess" onClick={() => onGuess(c)}>
          <Px src={CHARS[c].pic} size={c === 'rudolph' ? 72 : 56} /><span>{CHARS[c].name}</span>
        </button>
      ))}
    </div>
  );
}
