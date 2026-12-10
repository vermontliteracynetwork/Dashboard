// Build Queue 916 (her words: "further refine the Concept directory so it continues to be narrowed down to the main
// concepts, and then scaffolded by complexity (typically grade level) of the skils and subskils so we can really see
// the progression of the skills ranked by grade as determined by common core and the two curriculum"): the 10 main
// concepts every math skill belongs to, each skill's Common Core grade, and the order skills come in inside a concept.
// Shared by the Concept directory (Math Curriculum > Home), the adaptive engine and the learning pathway, so the
// directory, the pathway and practice all follow the same progression.
//
// A skill is a directory topic (and an adaptive engine skill). Its grade is the Common Core grade most of its standards
// sit in; on a tie, the grade Bridges and IM teach it in (the assessment bank's grade), else the lower one. The two
// curricula are Bridges in Mathematics (with Bridges Intervention) and Illustrative Mathematics.

export type ConceptId = 'numbers' | 'addsub' | 'muldiv' | 'fractions' | 'decimals' | 'measure' | 'data' | 'geometry' | 'algebra' | 'ratios';

export interface MainConcept { id: ConceptId; title: string; domains: string }

/** Easiest first: by the grade each concept starts in. */
export const MAIN_CONCEPTS: MainConcept[] = [
  { id: 'numbers', title: 'Numbers and place value', domains: 'Counting and Cardinality, Number and Operations in Base Ten, The Number System' },
  { id: 'addsub', title: 'Addition and subtraction', domains: 'Operations and Algebraic Thinking, Number and Operations in Base Ten' },
  { id: 'measure', title: 'Measurement: length, time, money, area and volume', domains: 'Measurement and Data, Geometry' },
  { id: 'geometry', title: 'Geometry: shapes, angles and the coordinate plane', domains: 'Geometry, Measurement and Data, The Number System' },
  { id: 'data', title: 'Data, graphs and statistics', domains: 'Measurement and Data, Statistics and Probability' },
  { id: 'muldiv', title: 'Multiplication and division', domains: 'Operations and Algebraic Thinking, Number and Operations in Base Ten, The Number System' },
  { id: 'fractions', title: 'Fractions', domains: 'Number and Operations: Fractions, The Number System' },
  { id: 'algebra', title: 'Patterns, expressions and equations', domains: 'Operations and Algebraic Thinking, Expressions and Equations' },
  { id: 'decimals', title: 'Decimals', domains: 'Number and Operations in Base Ten, Number and Operations: Fractions, The Number System' },
  { id: 'ratios', title: 'Ratios, rates and percents', domains: 'Ratios and Proportional Relationships' },
];

/** skill id -> [main concept, Common Core grade (0 is Kindergarten), the directory heading it came from]. */
export const SKILL_CONCEPT: Record<string, [ConceptId, number, string?]> = {
  'count-20': ['numbers', 0, 'count'],
  'break-apart-10': ['addsub', 0, 'count'],
  'count-100': ['numbers', 0, 'count'],
  'pv-tens': ['numbers', 2, 'count'],
  'length': ['measure', 2, 'measure-1'],
  'mass-volume': ['measure', 3, 'measure-1'],
  'equal-sign': ['addsub', 1, 'addsub-facts'],
  'add-facts': ['addsub', 1, 'addsub-facts'],
  'sub-facts': ['addsub', 1, 'addsub-facts'],
  'fact-patterns': ['addsub', 3, 'addsub-facts'],
  'addsub-100': ['addsub', 2, 'addsub-multi'],
  'round': ['numbers', 3, 'addsub-multi'],
  'addsub-1000': ['addsub', 3, 'addsub-multi'],
  'addsub-million': ['addsub', 4, 'addsub-multi'],
  'addsub-story': ['addsub', 1, 'addsub-problems'],
  'two-step': ['addsub', 3, 'addsub-problems'],
  'time': ['measure', 3, 'time-money'],
  'money': ['measure', 2, 'time-money'],
  'mult-meaning': ['muldiv', 2, 'muldiv-facts'],
  'div-meaning': ['muldiv', 3, 'muldiv-facts'],
  'mult-props': ['muldiv', 3, 'muldiv-facts'],
  'times-tens': ['muldiv', 3, 'muldiv-facts'],
  'md-story-100': ['muldiv', 3, 'muldiv-facts'],
  'mult-fluency': ['muldiv', 3, 'muldiv-facts'],
  'shapes-2d': ['geometry', 0, 'shapes'],
  'shapes-3d': ['geometry', 0, 'shapes'],
  'partition': ['geometry', 2, 'shapes'],
  'unit-fractions': ['fractions', 3, 'fractions-1'],
  'frac-numberline': ['fractions', 3, 'fractions-1'],
  'frac-equiv-3': ['fractions', 3, 'fractions-1'],
  'frac-compare-3': ['fractions', 3, 'fractions-1'],
  'graphs': ['data', 3, 'data-1'],
  'line-plots': ['data', 2, 'data-1'],
  'area-meaning': ['measure', 3, 'area-perimeter'],
  'area-mult': ['measure', 3, 'area-perimeter'],
  'perimeter': ['measure', 3, 'area-perimeter'],
  'area-perim-formulas': ['measure', 4, 'area-perimeter'],
  'volume-meaning': ['measure', 5, 'volume'],
  'volume-formulas': ['measure', 5, 'volume'],
  'pv-million': ['numbers', 4, 'pv-big'],
  'pv-ten-times': ['numbers', 4, 'pv-big'],
  'round-big': ['numbers', 4, 'pv-big'],
  'mult-compare': ['muldiv', 4, 'muldiv-problems'],
  'md-story': ['muldiv', 4, 'muldiv-problems'],
  'factors': ['muldiv', 4, 'muldiv-problems'],
  'patterns': ['algebra', 4, 'muldiv-problems'],
  'mult-multi': ['muldiv', 4, 'muldiv-multi'],
  'div-multi': ['muldiv', 4, 'muldiv-multi'],
  'mult-standard': ['muldiv', 5, 'muldiv-multi'],
  'div-2digit': ['muldiv', 5, 'muldiv-multi'],
  'div-fluent': ['muldiv', 6, 'muldiv-multi'],
  'order-ops': ['algebra', 5, 'expressions-5'],
  'write-expr': ['algebra', 5, 'expressions-5'],
  'patterns-5': ['algebra', 5, 'expressions-5'],
  'frac-equiv': ['fractions', 4, 'fractions-2'],
  'frac-compare': ['fractions', 4, 'fractions-2'],
  'frac-addsub-like': ['fractions', 4, 'fractions-3'],
  'frac-times-whole': ['fractions', 4, 'fractions-3'],
  'frac-addsub-unlike': ['fractions', 5, 'fractions-3'],
  'frac-story': ['fractions', 5, 'fractions-3'],
  'line-plots-frac': ['data', 4, 'fractions-3'],
  'lines-angles': ['geometry', 4, 'geometry'],
  'symmetry': ['geometry', 4, 'geometry'],
  'angle-measure': ['geometry', 4, 'geometry'],
  'classify-shapes': ['geometry', 5, 'geometry'],
  'coord-1': ['geometry', 5, 'coordinate'],
  'frac-tenths': ['decimals', 4, 'decimals'],
  'dec-notation': ['decimals', 4, 'decimals'],
  'dec-powers': ['decimals', 5, 'decimals'],
  'dec-pv': ['decimals', 5, 'decimals'],
  'dec-ops': ['decimals', 5, 'decimals'],
  'percent': ['ratios', 6, 'decimals'],
  'dec-ops-6': ['decimals', 6, 'decimals'],
  'convert-units': ['measure', 4, 'convert'],
  'measure-story': ['measure', 4, 'convert'],
  'frac-as-division': ['fractions', 5, 'fractions-4'],
  'frac-mult': ['fractions', 5, 'fractions-4'],
  'frac-scaling': ['fractions', 5, 'fractions-4'],
  'frac-div-unit': ['fractions', 5, 'fractions-4'],
  'volume-frac': ['measure', 6, 'fractions-4'],
  'frac-div': ['fractions', 6, 'fractions-4'],
  'ratio-unit': ['ratios', 6, 'ratios'],
  'ratio-tables': ['ratios', 6, 'ratios'],
  'ratio-units': ['ratios', 6, 'ratios'],
  'expr-6': ['algebra', 6, 'expressions-6'],
  'equiv-expr': ['algebra', 6, 'expressions-6'],
  'equations': ['algebra', 6, 'expressions-6'],
  'inequalities': ['algebra', 6, 'expressions-6'],
  'variables': ['algebra', 6, 'expressions-6'],
  'neg-meaning': ['numbers', 6, 'negatives'],
  'neg-numberline': ['numbers', 6, 'negatives'],
  'coord-4': ['geometry', 6, 'negatives'],
  'area-polygons': ['geometry', 6, 'geom-6'],
  'surface-area': ['geometry', 6, 'geom-6'],
  'stat-questions': ['data', 6, 'stats'],
  'center-spread': ['data', 6, 'stats'],
  'g2-skip-count': ['numbers', 2],
  'g2-pv-1000': ['numbers', 2],
  'g2-addsub-100': ['addsub', 2],
  'g6-ratio': ['ratios', 6],
  'g6-unit-rate': ['ratios', 6],
  'g6-percent': ['ratios', 6],
  'g6-frac-div': ['fractions', 6],
  'g6-integers': ['numbers', 6],
  'g6-exponents': ['algebra', 6],
  'g6-expr': ['algebra', 6],
};

export const conceptOf = (skill: string): ConceptId | undefined => SKILL_CONCEPT[skill]?.[0];
export const ccGradeOf = (skill: string): number | undefined => SKILL_CONCEPT[skill]?.[1];
export const gradeName = (g: number) => (g === 0 ? 'Kindergarten' : `${g}${g === 1 ? 'st' : g === 2 ? 'nd' : g === 3 ? 'rd' : 'th'} grade`);
export const gradeShort = (g: number) => (g === 0 ? 'K' : String(g));
/** "K.CC.4" -> 0, "3.NF.2a" -> 3 */
export const standardGrade = (code: string) => (code.startsWith('K') ? 0 : parseInt(code, 10) || 0);


/** Each concept's skills in progression order (lowest grade first), from any list of skills with a difficulty. */
export function progressions<T extends { id: string; diff: number }>(list: T[]): Map<ConceptId, T[]> {
  const out = new Map<ConceptId, T[]>();
  for (const k of list) { const c = conceptOf(k.id); if (!c) continue; (out.get(c) ?? out.set(c, []).get(c)!).push(k); }
  for (const arr of out.values()) arr.sort((a, b) => (ccGradeOf(a.id)! - ccGradeOf(b.id)!) || a.diff - b.diff);
  return out;
}
