// Holiday Heist puzzle pop-up (plan: "the puzzle, big buttons, a hint lightbulb and Azalea's reaction. Wrong tries get
// a meme and a retry"). Hints are riddles (her answer 5) and cost a hint token; a Fog Clearer makes the next one free.
import { useState } from 'react';
import { CHARS } from '../../lib/heist/data';
import { checkAnswer } from '../../lib/heist/hash';
import type { HeistProgress, PuzzleDef } from '../../lib/heist/types';
import { sayLine } from '../../lib/heist/voice';
import { hs } from '../../lib/heist/sounds';
import { Fx, Meme, Modal, Px } from './ui';
import { Choice, Cipher, ClockPuzzle, CodeLock, Coords, Logic, Pairs, Recap, Tiles, type KitProps } from './kit1';
import { Jigsaw, Lights, Maze, Memory, Nonogram, Sliding } from './kit2';
import { Notebook, Order, Search, Spot2, Word } from './kit3';

export default function Puzzle({ def, p, onSolved, onWrong, onHint, onClose }: {
  def: PuzzleDef; p: HeistProgress; onSolved: () => void; onWrong: () => void; onHint: () => boolean; onClose: () => void;
}) {
  const [won, setWon] = useState(false);
  const [oops, setOops] = useState(0);
  const seen = p.hintsSeen[def.id] ?? 0;
  const win = () => { if (won) return; hs('festive-confirm'); setWon(true); };
  const miss = () => { hs('ice-crack'); onWrong(); setOops((n) => n + 1); };
  const tryAnswer = (a: string) => {
    if (checkAnswer(def.id, a, def.ans)) { win(); return true; }
    miss(); return false;
  };
  const kit: KitProps = { def, win, tryAnswer, items: p.items, clues: p.clues, miss };
  const body = () => {
    switch (def.type) {
      case 'code': return <CodeLock {...kit} />;
      case 'choice': return <Choice {...kit} />;
      case 'clock': return <ClockPuzzle {...kit} />;
      case 'cipher': return <Cipher {...kit} />;
      case 'pairs': return <Pairs {...kit} />;
      case 'logic': return <Logic {...kit} />;
      case 'coords': return <Coords {...kit} />;
      case 'tiles': return <Tiles {...kit} />;
      case 'recap': return <Recap {...kit} />;
      case 'lights': return <Lights {...kit} />;
      case 'memory': return <Memory {...kit} />;
      case 'nonogram': return <Nonogram {...kit} />;
      case 'sliding': return <Sliding {...kit} />;
      case 'jigsaw': return <Jigsaw {...kit} />;
      case 'maze': return <Maze {...kit} />;
      case 'search': return <Search {...kit} />;
      case 'word': return <Word {...kit} />;
      case 'order': return <Order {...kit} />;
      case 'spot2': return <Spot2 {...kit} />;
      case 'notebook': return <Notebook {...kit} />;
      default: return null;
    }
  };
  // Build Queue 916: hints are free and unlimited, and the first one is already showing ("more hints that are given").
  const shown = Math.max(1, seen);
  const hintLabel = shown >= def.hints.length ? 'All hints shown' : 'Show another hint';
  return (
    <Modal title={def.title} onClose={onClose} wide className="hh-puzzle" listen={won ? undefined : def.prompt}>
      {won ? (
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
          <div className="hh-hints">
            <button type="button" className="hh-btn hint" disabled={shown >= def.hints.length} onClick={() => { if (seen === 0) onHint(); if (onHint()) hs('tinsel-shimmer'); }}>
              <Px src="/heist/items/item_hint_token.png" size={28} /> {hintLabel}
            </button>
            {def.hints.slice(0, shown).map((h, i) => (
              <p key={i} className="hh-hint"><Px src={CHARS.azalea.pic} size={28} /> {h}
                <button type="button" className="hh-listen" aria-label="Hear the hint" onClick={() => sayLine(h, 'azalea', { force: true })}>🔊</button></p>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
