import type { RoundRange } from '../lib/gameRounds';
import { LearnPlayAuto, useLearnPlayState } from '../lib/learnPlay';

// The two sliders every native game shows before play (the Space Bowling look). Locked, with a
// note, when the game is being played for an assignment.
// V2 (Build Queue 986, plan section 6): no sliders. Every game asks at its fixed rate, so this shows the Learn/Play
// switch and, in Learn mode, a plain line saying how many questions come.
export default function RoundSettings({ roundsLabel = 'Rounds', perLabel = 'Questions each round', ranges, rounds, perRound }: {
  roundsLabel?: string; perLabel?: string; ranges: { rounds?: RoundRange; per: RoundRange };
  rounds: number; perRound: number; onRounds?: (n: number) => void; onPerRound?: (n: number) => void; locked?: boolean;
}) {
  const lp = useLearnPlayState();
  const play = lp.active > 0 && !lp.locked && !lp.school && !lp.learn;
  return (
    <div className="round-settings">
      <LearnPlayAuto />
      {ranges.rounds && <p className="round-fixed">{roundsLabel}: <strong>{rounds}</strong></p>}
      {!play && <p className="round-fixed">{perLabel}: <strong>{perRound}</strong></p>}
    </div>
  );
}
