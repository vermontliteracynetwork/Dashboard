// Build Queue 772 (her words: "assignments are optional on weekends. though money earned should be double on saturday
// and sunday"), replaced by Build Queue 995 (her words, 2026-12-17: "streak freeze automatically. questions answered on
// weekends earn $0.25 otherwise"): Saturday and Sunday keep the streak safe on their own, right answers pay the weekend
// rate (Economy Settings, $0.25), and nothing is doubled any more. Assignments are still optional on the weekend.
export const isWeekend = (d: Date = new Date()) => d.getDay() === 0 || d.getDay() === 6;
/** Pay for one right answer in a game: the weekend rate on Saturday and Sunday, else the game's own rate. */
export const answerRateCents = (weekdayCents: number, weekendCents: number, d: Date = new Date()) => (isWeekend(d) ? weekendCents : weekdayCents);
