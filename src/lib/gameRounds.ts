import type { Task } from '../types';

// Rounds and questions per round in every native game (teacher 2026-10-08: "in all native game,
// give kids the setting for rounds (if possible, obviously that cannot work for chess) and number
// of questions per rounds (this can be changed as a master, not changable setting if the
// acttivities have been explicitly assigned to the students, but if the kids are just playing,
// they can choose it)"). Kids' own choices are remembered per game on that iPad. When the game is
// being played for an assignment, the assignment's own numbers (set by the teacher in the plan
// builder) are used and the sliders lock.

export interface RoundRange { min: number; max: number; def: number }
const clamp = (n: number, r: RoundRange) => Math.min(r.max, Math.max(r.min, Math.round(n)));

// V2 (Build Queue 986, plan section 6): the numbers are fixed per game (each game's `def`); students no longer pick
// them. An assignment's own numbers still win. The setters stay so callers need no change, and do nothing.
export function useRoundSettings(_game: string, ranges: { rounds?: RoundRange; per: RoundRange }, assigned?: Task | null) {
  const rounds = ranges.rounds ? clamp(assigned?.gameRounds ?? ranges.rounds.def, ranges.rounds) : 0;
  const perRound = clamp(assigned?.gameQuestionsPerRound ?? ranges.per.def, ranges.per);
  return { rounds, perRound, locked: true, setRounds: (_n: number) => {}, setPerRound: (_n: number) => {} };
}
