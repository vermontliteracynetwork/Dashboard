// V2 Phase 2 (Build Queue 976 and 986, plan section 6; her words: "fixed per game standard", not student options):
// how many questions each game asks and how often. Students cannot change these; an assignment's own numbers (set by
// the teacher in the plan builder) still win. Questions come from her starred sets (and, from Phase 3, the student's
// math pathway), never from a set the student picks.
export const GAME_STANDARD = {
  /** Shape Dash: seconds of running between question breaks. */
  shapeDashEverySec: 60,
  /** Sky Slap: seconds of play between questions. */
  skySlapEverySec: 60,
  /** Merge 'Em: seconds between questions, and questions each time. */
  mergeEmEverySec: 60,
  mergeEmPer: 1,
  /** Alchemy: one question after this many combinations. */
  alchemyEveryCombos: 3,
  alchemyPer: 1,
} as const;
