import type { QuestionSet } from '../types';

// Direct teacher instruction (V1): students could pick a random mix or one starred set for a game's questions.
// V2 (Build Queue 986, plan section 6): students no longer pick where questions come from, so this shows nothing and
// every game keeps its default (her starred sets, or the assignment). Kept as a no-op so the games need no change.
export type QuestionSourceMode = { mode: 'random' } | { mode: 'set'; setId: string };

export default function QuestionSourcePicker(_props: {
  questionSets: QuestionSet[];
  value: QuestionSourceMode;
  onChange: (mode: QuestionSourceMode) => void;
}) {
  return null;
}
