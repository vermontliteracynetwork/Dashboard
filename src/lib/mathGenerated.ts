import type { PlacementItem, PlacementTopicInfo } from './mathPlacement';

// Build Queue 875 (her words: "a mix of making questions based on what the books do, but generating exact math
// questions", "use grade 6 material" and "below 3rd grade"): questions made from the same skills as the Bridges and IM
// pages, so every skill has many more questions, at three steps of difficulty inside the skill (easier numbers first),
// plus a few 2nd grade skills below the books' 3rd grade start and 6th grade skills above the 5th grade end.
// The same questions come out every time (a fixed seed per skill), so a student's history with each one keeps.

type Gen = { prompt: string; answer: string; wrong: string[]; isWord?: boolean };
type Maker = (r: Rng, step: 0 | 1 | 2) => Gen | null;

class Rng {
  private s: number;
  constructor(seed: string) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); this.s = h >>> 0; }
  next() { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  int(a: number, b: number) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick<T>(xs: readonly T[]): T { return xs[Math.floor(this.next() * xs.length)]; }
}

const fmt = (n: number) => n.toLocaleString('en-US');
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const frac = (n: number, d: number) => { const g = gcd(n, d) || 1; n /= g; d /= g; return d === 1 ? `${n}` : `${n}/${d}`; };
const mixed = (n: number, d: number) => { const g = gcd(n, d) || 1; n /= g; d /= g; if (d === 1) return `${n}`; const w = Math.floor(n / d); return w ? `${w} ${n % d}/${d}` : `${n}/${d}`; };
const dec = (n: number, places = 3) => `${Number(n.toFixed(places))}`;
const NAMES = ['Ava', 'Leo', 'Maya', 'Sam', 'Nora', 'Eli', 'Zoe', 'Max', 'Ivy', 'Jay'] as const;

const M: Record<string, Maker> = {
  // ----- below 3rd grade (2nd grade skills) -----
  'g2-addsub-100': (r, k) => {
    const a = r.int(10 + k * 15, 40 + k * 20), b = r.int(5 + k * 5, 30 + k * 10);
    if (r.next() < 0.5) return { prompt: `What is ${a} + ${b}?`, answer: `${a + b}`, wrong: [`${a + b + 10}`, `${a + b - 10}`, `${a + b + 1}`] };
    const [x, y] = a > b ? [a, b] : [b, a];
    return { prompt: `What is ${x} - ${y}?`, answer: `${x - y}`, wrong: [`${x - y + 10}`, `${x - y - 1}`, `${x + y}`] };
  },
  'g2-pv-1000': (r, k) => {
    const h = r.int(1, 9), t = r.int(0, 9), o = r.int(0, 9), n = h * 100 + t * 10 + o;
    if (k === 0) return { prompt: `How many hundreds are in ${n}?`, answer: `${h}`, wrong: [`${t}`, `${o}`, `${h + 1}`] };
    if (k === 1) return { prompt: `Which number is ${h} hundreds, ${t} tens and ${o} ones?`, answer: `${n}`, wrong: [`${h}${o}${t}`, `${o * 100 + t * 10 + h}`, `${n + 100}`] };
    return { prompt: `What is ${n} + 10?`, answer: `${n + 10}`, wrong: [`${n + 1}`, `${n + 100}`, `${n + 20}`] };
  },
  'g2-skip-count': (r, k) => {
    const by = r.pick(k === 0 ? [2, 5, 10] : k === 1 ? [5, 10, 100] : [3, 4, 25]), s = by * r.int(1, 6);
    const seq = [s, s + by, s + 2 * by];
    return { prompt: `Skip count by ${by}s: ${seq.join(', ')}, ___. What comes next?`, answer: `${s + 3 * by}`, wrong: [`${s + 3 * by + 1}`, `${s + 2 * by + 1}`, `${s + 4 * by}`] };
  },
  // ----- 3rd grade -----
  round: (r, k) => {
    const to = k === 0 ? 10 : 100, n = k === 2 ? r.int(101, 999) : r.int(11, 99 + k * 400);
    const ans = Math.round(n / to) * to;
    return { prompt: `Round ${n} to the nearest ${to}.`, answer: `${ans}`, wrong: [`${ans === Math.floor(n / to) * to ? ans + to : Math.floor(n / to) * to}`, `${Math.round(n / 10) * 10 === ans ? ans + 2 * to : Math.round(n / 10) * 10}`, `${n}`] };
  },
  'addsub-1000': (r, k) => {
    const a = r.int(100 + k * 150, 400 + k * 200), b = r.int(50 + k * 50, 300 + k * 100);
    if (r.next() < 0.5) return { prompt: `What is ${a} + ${b}?`, answer: `${a + b}`, wrong: [`${a + b - 10}`, `${a + b + 100}`, `${a + b - 100}`] };
    const [x, y] = a > b ? [a, b] : [b, a];
    return { prompt: `What is ${x} - ${y}?`, answer: `${x - y}`, wrong: [`${x - y + 10}`, `${x - y - 100}`, `${x - y + 100}`] };
  },
  'two-step': (r, k) => {
    const n = r.pick(NAMES), a = r.int(20 + k * 30, 60 + k * 60), b = r.int(5 + k * 10, 20 + k * 20), c = r.int(3 + k * 5, 15 + k * 15);
    return { prompt: `${n} had ${a} stickers. ${n} got ${b} more, then gave away ${c}. How many stickers does ${n} have now?`, answer: `${a + b - c}`, wrong: [`${a + b + c}`, `${a - b - c}`, `${a + b}`], isWord: true };
  },
  time: (r, k) => {
    const h = r.int(1, 10), m = r.pick([0, 15, 30, 45, 10, 20, 40, 50].slice(0, 4 + k * 2)), add = k === 0 ? r.pick([15, 30, 45]) : r.int(2 + k * 3, 11) * 5;
    const t = h * 60 + m + add, eh = Math.floor(t / 60), em = t % 60;
    const show = (H: number, Mi: number) => `${((H - 1) % 12) + 1}:${String(Mi).padStart(2, '0')}`;
    return { prompt: `It is ${show(h, m)}. What time will it be in ${add} minutes?`, answer: show(eh, em), wrong: [show(eh + 1, em), show(h, (m + add) % 60 === em ? (em + 10) % 60 : em), show(eh, (em + 30) % 60)] };
  },
  'mult-meaning': (r, k) => {
    const g = r.int(2, 4 + k * 2), n = r.int(2, 5 + k * 2);
    return { prompt: `There are ${g} groups with ${n} in each group. Which shows the total?`, answer: `${g} x ${n} = ${g * n}`, wrong: [`${g} + ${n} = ${g + n}`, `${g} x ${n} = ${g * n + n}`, `${g} - ${n} = ${Math.abs(g - n)}`] };
  },
  'div-meaning': (r, k) => {
    const g = r.int(2, 4 + k * 2), n = r.int(2, 5 + k * 2);
    return { prompt: `${g * n} apples are shared equally into ${g} bags. How many apples are in each bag?`, answer: `${n}`, wrong: [`${g}`, `${g * n - g}`, `${n + 1}`] };
  },
  'md-story-100': (r, k) => {
    const nm = r.pick(NAMES), a = r.int(3, 5 + k * 2), b = r.int(3, 6 + k * 2);
    if (r.next() < 0.5) return { prompt: `${nm} has ${a} boxes of crayons. Each box has ${b} crayons. How many crayons does ${nm} have?`, answer: `${a * b}`, wrong: [`${a + b}`, `${a * b - b}`, `${a * (b + 1)}`], isWord: true };
    return { prompt: `${nm} puts ${a * b} chairs in ${a} equal rows. How many chairs are in each row?`, answer: `${b}`, wrong: [`${a}`, `${b + 2}`, `${a * b - a}`], isWord: true };
  },
  'unit-fractions': (r, k) => {
    const d = r.pick(k === 0 ? [2, 3, 4] : k === 1 ? [4, 6, 8] : [3, 6, 8]), n = k === 0 ? 1 : r.int(1, d - 1);
    return { prompt: `A shape is cut into ${d} equal parts. ${n} part${n === 1 ? ' is' : 's are'} shaded. What fraction is shaded?`, answer: `${n}/${d}`, wrong: [`${d}/${n}`, `${n}/${d + n}`, `${d - n || 1}/${d}`] };
  },
  'frac-equiv-3': (r, k) => {
    const d = r.pick([2, 3, 4]), n = r.int(1, d - 1), m = k === 0 ? 2 : r.int(2, 4);
    if (k === 2) { const w = r.int(1, 4); return { prompt: `Which fraction is equal to ${w}?`, answer: `${w * d}/${d}`, wrong: [`${w}/${d}`, `${d}/${w * d}`, `${w + d}/${d}`] }; }
    return { prompt: `Which fraction is equal to ${n}/${d}?`, answer: `${n * m}/${d * m}`, wrong: [`${n + m}/${d + m}`, `${n * m}/${d}`, `${n}/${d * m}`] };
  },
  'frac-compare-3': (r, k) => {
    const d = r.pick([3, 4, 6, 8]);
    if (k < 2) { const a = r.int(1, d - 1); let b = r.int(1, d - 1); if (b === a) b = a === 1 ? 2 : a - 1; return { prompt: `Which is greater: ${a}/${d} or ${b}/${d}?`, answer: `${Math.max(a, b)}/${d}`, wrong: [`${Math.min(a, b)}/${d}`, 'They are equal', `${d}/${Math.max(a, b)}`] }; }
    const n = r.int(1, 3), d1 = r.pick([2, 3, 4]), d2 = d1 + r.int(1, 4);
    return { prompt: `Which is greater: ${n}/${d1} or ${n}/${d2}?`, answer: `${n}/${d1}`, wrong: [`${n}/${d2}`, 'They are equal', `${d1}/${n}`] };
  },
  'area-meaning': (r, k) => {
    const a = r.int(2, 4 + k), b = r.int(3, 5 + k * 2);
    return { prompt: `A rectangle is covered by square tiles in ${a} rows of ${b} tiles. How many square units is its area?`, answer: `${a * b}`, wrong: [`${a + b}`, `${2 * (a + b)}`, `${a * b + a}`] };
  },
  'area-mult': (r, k) => {
    const a = r.int(3, 6 + k * 2), b = r.int(2, 5 + k * 2);
    if (k < 2) return { prompt: `A rectangle is ${a} units long and ${b} units wide. What is its area?`, answer: `${a * b} square units`, wrong: [`${a + b} square units`, `${2 * (a + b)} square units`, `${a * b + b} square units`] };
    const c = r.int(2, 5), d = r.int(2, 4);
    return { prompt: `A shape is made of two rectangles: one is ${a} by ${b}, the other is ${c} by ${d}. What is the total area?`, answer: `${a * b + c * d} square units`, wrong: [`${a * b} square units`, `${(a + c) * (b + d)} square units`, `${a + b + c + d} square units`] };
  },
  perimeter: (r, k) => {
    const a = r.int(2, 6 + k * 3), b = r.int(2, 5 + k * 3);
    if (k === 2) { const c = r.int(3, 9); return { prompt: `A triangle has sides of ${a} cm, ${b} cm and ${c} cm. What is its perimeter?`, answer: `${a + b + c} cm`, wrong: [`${a * b} cm`, `${a + b} cm`, `${a + b + c + 1} cm`] }; }
    return { prompt: `A rectangle is ${a} cm long and ${b} cm wide. What is its perimeter?`, answer: `${2 * (a + b)} cm`, wrong: [`${a * b} cm`, `${a + b} cm`, `${2 * a + b} cm`] };
  },
  'mass-volume': (r, k) => {
    const a = r.int(2, 9 + k * 10), b = r.int(2, 9 + k * 10), u = r.pick(['liters', 'grams', 'kilograms']);
    return { prompt: `One jug holds ${a} ${u} and another holds ${b} ${u}. How many ${u} in all?`, answer: `${a + b} ${u}`, wrong: [`${Math.abs(a - b)} ${u}`, `${a * b} ${u}`, `${a + b + 1} ${u}`], isWord: k === 2 };
  },
  // ----- 4th grade -----
  'addsub-million': (r, k) => {
    const a = r.int(1000 * (1 + k * 4), 9999 * (1 + k * 9)), b = r.int(500 * (1 + k * 3), 4999 * (1 + k * 5));
    if (r.next() < 0.5) return { prompt: `What is ${fmt(a)} + ${fmt(b)}?`, answer: fmt(a + b), wrong: [fmt(a + b - 1000), fmt(a + b + 100), fmt(a + b - 10)] };
    const [x, y] = a > b ? [a, b] : [b, a];
    return { prompt: `What is ${fmt(x)} - ${fmt(y)}?`, answer: fmt(x - y), wrong: [fmt(x - y + 1000), fmt(x - y - 100), fmt(x - y + 10)] };
  },
  'area-perim-formulas': (r, k) => {
    const l = r.int(4, 9 + k * 5), w = r.int(2, 6 + k * 3);
    if (k === 2) { const A = l * w; return { prompt: `A rectangle has an area of ${A} square feet. It is ${w} feet wide. How long is it?`, answer: `${l} feet`, wrong: [`${A - w} feet`, `${l + w} feet`, `${l + 2} feet`] }; }
    if (r.next() < 0.5) return { prompt: `Use A = l x w. A rectangle is ${l} m long and ${w} m wide. What is the area?`, answer: `${l * w} square meters`, wrong: [`${2 * (l + w)} square meters`, `${l + w} square meters`, `${l * w + l} square meters`] };
    return { prompt: `Use P = 2 x l + 2 x w. A rectangle is ${l} m long and ${w} m wide. What is the perimeter?`, answer: `${2 * (l + w)} m`, wrong: [`${l * w} m`, `${l + w} m`, `${2 * l + w} m`] };
  },
  'pv-million': (r, k) => {
    const digits = 4 + k, n = r.int(10 ** (digits - 1), 10 ** digits - 1), s = String(n), pos = r.int(0, digits - 2), d = Number(s[pos]);
    if (!d) return null;
    const val = d * 10 ** (digits - 1 - pos);
    return { prompt: `What is the value of the digit ${d} in ${fmt(n)}?`, answer: fmt(val), wrong: [fmt(d), fmt(val * 10), fmt(val / 10 >= 1 ? val / 10 : val * 100)] };
  },
  'pv-ten-times': (r, k) => {
    const d = r.int(1, 9), p = r.int(1 + k, 2 + k), v = d * 10 ** p;
    return { prompt: `What is 10 times ${fmt(v)}?`, answer: fmt(v * 10), wrong: [fmt(v * 100), fmt(v + 10), fmt(v / 10)] };
  },
  'round-big': (r, k) => {
    const to = [1000, 10000, 100000][k], n = r.int(to + 1, to * 9 + to - 1);
    const ans = Math.round(n / to) * to, down = Math.floor(n / to) * to;
    return { prompt: `Round ${fmt(n)} to the nearest ${fmt(to)}.`, answer: fmt(ans), wrong: [fmt(ans === down ? down + to : down), fmt(Math.round(n / (to / 10)) * (to / 10) === ans ? ans + 2 * to : Math.round(n / (to / 10)) * (to / 10)), fmt(n)] };
  },
  'mult-compare': (r, k) => {
    const nm = r.pick(NAMES), a = r.int(2, 6 + k * 3), t = r.int(2, 5 + k * 2);
    return { prompt: `${nm} has ${a} marbles. Kai has ${t} times as many. How many marbles does Kai have?`, answer: `${a * t}`, wrong: [`${a + t}`, `${a * t + a}`, `${a * (t - 1)}`], isWord: true };
  },
  'md-story': (r, k) => {
    const p = r.int(3, 6 + k * 3), c = r.int(4, 9 + k * 4), extra = r.int(5, 20);
    return { prompt: `A class buys ${p} packs of pencils with ${c} in each pack, and ${extra} more pencils. How many pencils in all? (n = ${p} x ${c} + ${extra})`, answer: `${p * c + extra}`, wrong: [`${p * c}`, `${p + c + extra}`, `${p * (c + extra)}`], isWord: true };
  },
  factors: (r, k) => {
    if (k === 0) { const n = r.pick([12, 18, 20, 24, 16]), f = r.pick([...Array(n).keys()].slice(2).filter((x) => n % x === 0)), nf = r.pick([...Array(n).keys()].slice(2).filter((x) => n % x !== 0)); return { prompt: `Which number is a factor of ${n}?`, answer: `${f}`, wrong: [`${nf}`, `${n + f}`, `${n * 2}`] }; }
    const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47], comp = [4, 6, 8, 9, 10, 12, 14, 15, 21, 25, 27, 33, 35, 39, 49];
    if (k === 1) { const p = r.pick(primes), c = r.pick(comp.filter((x) => x !== p)); const cs = [...new Set([c, r.pick(comp), r.pick(comp)])]; while (cs.length < 3) cs.push(cs[cs.length - 1] + 2 === p ? 51 : 51 + cs.length); return { prompt: 'Which number is prime?', answer: `${p}`, wrong: cs.map(String) }; }
    const n = r.int(3, 9), m = r.int(3, 9);
    return { prompt: `Which number is a multiple of ${n}?`, answer: `${n * m}`, wrong: [`${n * m + 1}`, `${n + m}`, `${n * m - 1}`] };
  },
  'mult-multi': (r, k) => {
    const a = k === 0 ? r.int(12, 99) : k === 1 ? r.int(101, 999) : r.int(11, 99), b = k === 2 ? r.int(11, 99) : r.int(2, 9);
    return { prompt: `What is ${fmt(a)} x ${b}?`, answer: fmt(a * b), wrong: [fmt(a * b + 10), fmt(a * b - b), fmt(a * (b + 1))] };
  },
  'div-multi': (r, k) => {
    const d = r.int(2, 9), q = r.int(10 + k * 20, 40 + k * 50), rem = k === 0 ? 0 : r.int(1, d - 1), n = d * q + rem;
    return { prompt: `What is ${fmt(n)} divided by ${d}?`, answer: rem ? `${q} R${rem}` : `${q}`, wrong: rem ? [`${q} R${rem + 1 < d ? rem + 1 : rem - 1 || d}`, `${q + 1} R${rem}`, `${q - 1} R${rem}`] : [`${q + 1}`, `${q - 1}`, `${q + d}`] };
  },
  'frac-equiv': (r, k) => {
    const d = r.pick([2, 3, 4, 5, 6]), n = r.int(1, d - 1), m = r.int(2, 3 + k * 2);
    if (k === 2) return { prompt: `${n}/${d} = ?/${d * m}`, answer: `${n * m}`, wrong: [`${n + m}`, `${n * m + 1}`, `${d * m - n}`] };
    return { prompt: `Which fraction is equivalent to ${n}/${d}?`, answer: `${n * m}/${d * m}`, wrong: [`${n + m}/${d + m}`, `${n * m}/${d * m + 1}`, `${n}/${d * m}`] };
  },
  'frac-compare': (r) => {
    for (let i = 0; i < 20; i++) {
      const d1 = r.pick([2, 3, 4, 5, 6, 8, 10, 12]), d2 = r.pick([2, 3, 4, 5, 6, 8, 10, 12]), n1 = r.int(1, d1 - 1), n2 = r.int(1, d2 - 1);
      if (d1 === d2 || n1 * d2 === n2 * d1) continue;
      const big = n1 * d2 > n2 * d1 ? `${n1}/${d1}` : `${n2}/${d2}`, small = big === `${n1}/${d1}` ? `${n2}/${d2}` : `${n1}/${d1}`;
      return { prompt: `Which is greater: ${n1}/${d1} or ${n2}/${d2}?`, answer: big, wrong: [small, 'They are equal', `${n1 + n2}/${d1 + d2}`] };
    }
    return null;
  },
  'frac-addsub-like': (r, k) => {
    const d = r.pick([4, 5, 6, 8, 10, 12]);
    if (k === 2) { const w1 = r.int(1, 4), w2 = r.int(1, 3), a = r.int(1, d - 1), b = r.int(1, d - 1); const t = (w1 + w2) * d + a + b; return { prompt: `What is ${w1} ${a}/${d} + ${w2} ${b}/${d}?`, answer: mixed(t, d), wrong: [mixed(t + d, d), mixed(t - 1, d), `${w1 + w2} ${a + b}/${d + d}`] }; }
    const a = r.int(1, d - 2), b = r.int(1, d - 1 - a);
    if (k === 0) return { prompt: `What is ${a}/${d} + ${b}/${d}?`, answer: frac(a + b, d), wrong: [`${a + b}/${d * 2}`, frac(a + b + 1, d), frac(Math.abs(a - b) || 1, d) === frac(a + b, d) ? frac(a + b + 2, d) : frac(Math.abs(a - b) || 1, d)] };
    const x = a + b;
    return { prompt: `What is ${x}/${d} - ${b}/${d}?`, answer: frac(a, d), wrong: [`${a}/${d * 2}`, frac(x + b, d), frac(a + 1, d)] };
  },
  'frac-times-whole': (r, k) => {
    const d = r.pick([3, 4, 5, 6, 8]), n = r.int(1, k === 0 ? 1 : d - 1), w = r.int(2, 4 + k * 2);
    return { prompt: `What is ${w} x ${n}/${d}?`, answer: mixed(w * n, d), wrong: [`${w * n}/${w * d}`, mixed(w * n + 1, d), `${n}/${w * d}`] };
  },
  'frac-tenths': (r, k) => {
    const t = r.int(1, 9);
    if (k === 0) return { prompt: `${t}/10 = ?/100`, answer: `${t * 10}`, wrong: [`${t}`, `${t * 100}`, `${t + 10}`] };
    const h = r.int(1, 9);
    return { prompt: `What is ${t}/10 + ${h}/100?`, answer: `${t * 10 + h}/100`, wrong: [`${t + h}/110`, `${t + h}/100`, `${t + h}/10`] };
  },
  'dec-notation': (r, k) => {
    const n = r.int(1, 99);
    if (k === 0) { const t = r.int(1, 9); return { prompt: `Write ${t}/10 as a decimal.`, answer: `0.${t}`, wrong: [`0.0${t}`, `${t}.0`, `${t}0`] }; }
    if (k === 1) return { prompt: `Write ${n}/100 as a decimal.`, answer: dec(n / 100, 2), wrong: [dec(n / 10, 2), `${n}.0`, dec(n / 1000, 3)] };
    const a = r.int(1, 9), b = r.int(10, 99);
    return { prompt: `Which is greater: 0.${a} or 0.${b}?`, answer: a / 10 > b / 100 ? `0.${a}` : `0.${b}`, wrong: [a / 10 > b / 100 ? `0.${b}` : `0.${a}`, 'They are equal', `0.0${a}`] };
  },
  'convert-units': (r, k) => {
    const units = [['feet', 'inches', 12], ['yards', 'feet', 3], ['meters', 'centimeters', 100], ['kilograms', 'grams', 1000], ['hours', 'minutes', 60], ['pounds', 'ounces', 16]] as const;
    const [big, small, f] = r.pick(units.slice(0, 3 + k)), n = r.int(2, 6 + k * 3);
    return { prompt: `How many ${small} are in ${n} ${big}?`, answer: fmt(n * f), wrong: [fmt(n * f + f), fmt(n + f), fmt((n - 1) * f)] };
  },
  // ----- 5th grade -----
  'volume-meaning': (r, k) => {
    const a = r.int(2, 3 + k), b = r.int(2, 4 + k), c = r.int(1, 2 + k);
    return { prompt: `A box is filled with unit cubes: ${a} cubes long, ${b} cubes wide and ${c} layers high. How many cubes fill it?`, answer: `${a * b * c}`, wrong: [`${a + b + c}`, `${a * b}`, `${a * b * c + a}`] };
  },
  'volume-formulas': (r, k) => {
    const l = r.int(2, 6 + k * 3), w = r.int(2, 5 + k * 2), h = r.int(2, 4 + k * 3);
    if (k === 2) { const l2 = r.int(2, 5), w2 = r.int(2, 4), h2 = r.int(2, 4); return { prompt: `A shape is two boxes joined: ${l} x ${w} x ${h} and ${l2} x ${w2} x ${h2} (in cm). What is the total volume?`, answer: `${l * w * h + l2 * w2 * h2} cubic cm`, wrong: [`${l * w * h} cubic cm`, `${(l + l2) * (w + w2) * (h + h2)} cubic cm`, `${l * w * h + l2 * w2} cubic cm`] }; }
    return { prompt: `Use V = l x w x h. A box is ${l} cm by ${w} cm by ${h} cm. What is its volume?`, answer: `${l * w * h} cubic cm`, wrong: [`${l + w + h} cubic cm`, `${l * w} cubic cm`, `${2 * (l * w + w * h + l * h)} cubic cm`] };
  },
  'mult-standard': (r, k) => {
    const a = k === 0 ? r.int(100, 999) : r.int(1000, 9999), b = k === 2 ? r.int(11, 99) : r.int(11 + k * 10, 49 + k * 20);
    return { prompt: `What is ${fmt(a)} x ${b}?`, answer: fmt(a * b), wrong: [fmt(a * b + a), fmt(a * b - 10 * a), fmt(a * (b % 10) + a * Math.floor(b / 10))] };
  },
  'div-2digit': (r, k) => {
    const d = r.int(11, 25 + k * 20), q = r.int(5 + k * 10, 30 + k * 40), rem = k === 2 ? r.int(1, d - 1) : 0, n = d * q + rem;
    return { prompt: `What is ${fmt(n)} divided by ${d}?`, answer: rem ? `${q} R${rem}` : `${q}`, wrong: rem ? [`${q + 1} R${rem}`, `${q} R${rem + 1 < d ? rem + 1 : 1}`, `${q - 1} R${rem}`] : [`${q + 1}`, `${q - 1}`, `${q * 10}`] };
  },
  'order-ops': (r, k) => {
    const a = r.int(2, 9), b = r.int(2, 9), c = r.int(2, 9);
    if (k === 0) return { prompt: `What is ${a} + ${b} x ${c}?`, answer: `${a + b * c}`, wrong: [`${(a + b) * c}`, `${a * b + c}`, `${a + b + c}`] };
    if (k === 1) return { prompt: `What is (${a} + ${b}) x ${c}?`, answer: `${(a + b) * c}`, wrong: [`${a + b * c}`, `${a * c + b}`, `${(a + b) * c + c}`] };
    const d = r.int(2, 5);
    return { prompt: `What is ${a * d} ÷ ${d} + ${b} x ${c}?`, answer: `${a + b * c}`, wrong: [`${(a + b) * c}`, `${a * d + b * c}`, `${a + b + c}`] };
  },
  'write-expr': (r, k) => {
    const a = r.int(2, 9), b = r.int(2, 9);
    if (k === 0) return { prompt: `Which expression means "add ${a} and ${b}, then multiply by 3"?`, answer: `(${a} + ${b}) x 3`, wrong: [`${a} + ${b} x 3`, `${a} x 3 + ${b}`, `3 + ${a} x ${b}`] };
    return { prompt: `Which expression means "${a} times as much as ${b} + ${k + 2}"?`, answer: `${a} x (${b} + ${k + 2})`, wrong: [`${a} x ${b} + ${k + 2}`, `${a} + ${b} + ${k + 2}`, `(${a} + ${b}) x ${k + 2}`] };
  },
  'patterns-5': (r, k) => {
    const a = r.int(2, 4 + k), b = a * r.int(2, 3), n = r.int(3, 5);
    return { prompt: `Pattern A starts at 0 and adds ${a}. Pattern B starts at 0 and adds ${b}. When pattern A is at ${a * n}, where is pattern B?`, answer: `${b * n}`, wrong: [`${a * n + b}`, `${b * (n + 1)}`, `${a * n}`] };
  },
  'frac-addsub-unlike': (r, k) => {
    for (let i = 0; i < 20; i++) {
      const d1 = r.pick([2, 3, 4, 5, 6]), d2 = r.pick(k === 0 ? [d1 * 2] : [3, 4, 5, 6, 8, 10, 12]), n1 = r.int(1, d1 - 1), n2 = r.int(1, d2 - 1);
      if (d1 === d2) continue;
      const sub = k === 2 && n1 * d2 > n2 * d1;
      const num = sub ? n1 * d2 - n2 * d1 : n1 * d2 + n2 * d1, den = d1 * d2;
      const ans = mixed(num, den), wrongA = `${sub ? n1 - n2 : n1 + n2}/${sub ? Math.abs(d1 - d2) : d1 + d2}`;
      if (wrongA === ans) continue;
      return { prompt: `What is ${n1}/${d1} ${sub ? '-' : '+'} ${n2}/${d2}?`, answer: ans, wrong: [wrongA, mixed(num + 1, den), mixed(num, den * 2)] };
    }
    return null;
  },
  'frac-story': (r, k) => {
    const nm = r.pick(NAMES), d1 = r.pick([2, 4, 3]), d2 = r.pick([4, 8, 6].filter((x) => x !== d1)), n1 = r.int(1, d1 - 1), n2 = r.int(1, d2 - 1 - (k ? 0 : 0));
    const num = n1 * d2 + n2 * d1, den = d1 * d2;
    return { prompt: `${nm} walked ${n1}/${d1} mile in the morning and ${n2}/${d2} mile after lunch. How far did ${nm} walk in all?`, answer: `${mixed(num, den)} mile${num > den ? 's' : ''}`, wrong: [`${n1 + n2}/${d1 + d2} mile`, `${mixed(num + 1, den)} mile`, `${mixed(Math.abs(n1 * d2 - n2 * d1) || 1, den)} mile`], isWord: true };
  },
  'coord-1': (r, k) => {
    const x = r.int(0, 5 + k * 3), y = r.int(0, 5 + k * 3);
    if (x === y) return null;
    return { prompt: `Start at (0, 0). Go ${x} to the right and ${y} up. Which point is it?`, answer: `(${x}, ${y})`, wrong: [`(${y}, ${x})`, `(${x + 1}, ${y})`, `(${x}, ${y + 1})`] };
  },
  'dec-powers': (r, k) => {
    const n = r.int(11, 999) / (k === 0 ? 10 : 100), p = r.int(1, 2 + k), up = r.next() < 0.5;
    const ans = up ? n * 10 ** p : n / 10 ** p;
    return { prompt: `What is ${dec(n, 3)} ${up ? 'x' : '÷'} ${fmt(10 ** p)}?`, answer: dec(ans, 6), wrong: [dec(up ? n / 10 ** p : n * 10 ** p, 6), dec(up ? n * 10 ** (p + 1) : n / 10 ** (p + 1), 6), dec(up ? n * 10 ** (p - 1) : n / 10 ** Math.max(0, p - 1), 6)] };
  },
  'dec-pv': (r, k) => {
    if (k < 2) { const a = r.int(100, 999) / 1000, b = r.int(10, 99) / 100; if (a === b) return null; return { prompt: `Which is greater: ${dec(a)} or ${dec(b)}?`, answer: dec(Math.max(a, b)), wrong: [dec(Math.min(a, b)), 'They are equal', dec(Math.max(a, b) / 10)] }; }
    const n = r.int(1001, 9999) / 1000, t = Math.round(n * 100) / 100;
    return { prompt: `Round ${dec(n)} to the nearest hundredth.`, answer: t.toFixed(2), wrong: [(t + 0.01).toFixed(2) === t.toFixed(2) ? (t + 0.02).toFixed(2) : (Math.floor(n * 100) / 100 === t ? t + 0.01 : t - 0.01).toFixed(2), n.toFixed(1), Math.round(n).toFixed(0)] };
  },
  'dec-ops': (r, k) => {
    const a = r.int(11, 99) / 10, b = r.int(11, 99) / (k === 0 ? 10 : 100);
    if (k < 2) return { prompt: `What is ${dec(a)} + ${dec(b)}?`, answer: dec(a + b), wrong: [dec(a + b + 0.1), dec(a + b * 10), dec(Math.abs(a - b))] };
    const c = r.int(2, 9);
    return { prompt: `What is ${dec(a)} x ${c}?`, answer: dec(a * c), wrong: [dec(a * c * 10), dec(a * c / 10), dec(a + c)] };
  },
  'frac-as-division': (r, k) => {
    const n = r.int(1, 9 + k * 5), d = r.int(2, 6 + k);
    if (n % d === 0) return null;
    const nm = r.pick(NAMES);
    return { prompt: `${n} pizzas are shared equally by ${d} friends. How much pizza does each friend get?`, answer: `${mixed(n, d)} pizza${n > d ? 's' : ''}`, wrong: [`${mixed(d, n)} pizza`, `${frac(1, d)} pizza`, `${n - d > 0 ? n - d : n + d} pizza${Math.abs(n - d) === 1 && n > d ? '' : 's'}`], isWord: k === 2 && !!nm };
  },
  'frac-mult': (r, k) => {
    const d1 = r.pick([2, 3, 4, 5]), d2 = r.pick([2, 3, 4, 5, 6, 8]), n1 = r.int(1, d1 - 1 + (k === 2 ? 3 : 0)), n2 = r.int(1, d2 - 1);
    return { prompt: `What is ${n1}/${d1} x ${n2}/${d2}?`, answer: mixed(n1 * n2, d1 * d2), wrong: [`${n1 * n2}/${d1 + d2}`, mixed(n1 * d2 + n2 * d1, d1 * d2), mixed(n1 * d2, d1 * n2)].filter((x) => x !== mixed(n1 * n2, d1 * d2)).concat(['1']).slice(0, 3) };
  },
  'frac-scaling': (r, k) => {
    const n = r.int(6, 50 + k * 50), f = r.pick(k === 2 ? ['5/4', '3/2', '7/8'] : ['1/2', '3/4', '2/3', '4/3']);
    const [a, b] = f.split('/').map(Number);
    return { prompt: `Without working it out, is ${f} x ${n} greater than, less than or equal to ${n}?`, answer: a > b ? `Greater than ${n}` : `Less than ${n}`, wrong: [a > b ? `Less than ${n}` : `Greater than ${n}`, `Equal to ${n}`, `Equal to ${f}`] };
  },
  'frac-div-unit': (r, k) => {
    const d = r.int(2, 5 + k * 3), w = r.int(2, 6 + k * 2);
    if (r.next() < 0.5) return { prompt: `What is ${w} ÷ 1/${d}?`, answer: `${w * d}`, wrong: [frac(w, d), `${w + d}`, frac(1, w * d)] };
    return { prompt: `What is 1/${d} ÷ ${w}?`, answer: `1/${d * w}`, wrong: [`${d * w}`, frac(w, d), `1/${d + w}`] };
  },
  // ----- 6th grade -----
  'g6-ratio': (r, k) => {
    const a = r.int(1, 5), b = r.int(2, 7), m = r.int(2, 4 + k * 2);
    if (a === b) return null;
    return { prompt: `The ratio of red to blue beads is ${a} to ${b}. If there are ${a * m} red beads, how many blue beads are there?`, answer: `${b * m}`, wrong: [`${b + a * m - a}`, `${a * m + b}`, `${b * (m + 1)}`], isWord: k === 2 };
  },
  'g6-unit-rate': (r, k) => {
    const u = r.int(2, 9 + k * 3), n = r.int(3, 8), cost = u * n;
    return { prompt: `${n} notebooks cost $${cost}. What is the cost of 1 notebook?`, answer: `$${u}`, wrong: [`$${cost - n}`, `$${u + 1}`, `$${n}`], isWord: k === 2 };
  },
  'g6-percent': (r, k) => {
    const p = r.pick(k === 0 ? [10, 50, 25] : [20, 30, 75, 40, 60]), n = r.pick([20, 40, 60, 80, 100, 120, 200, 300].slice(0, 4 + k * 2));
    return { prompt: `What is ${p}% of ${n}?`, answer: `${(p * n) / 100}`, wrong: [`${p}`, `${(p * n) / 10}`, `${n - (p * n) / 100}`] };
  },
  'g6-frac-div': (r, k) => {
    const d1 = r.pick([2, 3, 4, 5, 6]), d2 = r.pick([2, 3, 4, 5, 8]), n1 = r.int(1, d1 - 1 + k * 2), n2 = r.int(1, d2 - 1);
    const ans = mixed(n1 * d2, d1 * n2), w1 = mixed(n1 * n2, d1 * d2), w2 = mixed(d1 * n2, n1 * d2);
    const wrong = [w1, w2, mixed(n1 * d2 + 1, d1 * n2)].filter((x) => x !== ans);
    if (wrong.length < 3) wrong.push(`${n1 + n2}/${d1 + d2}`);
    return { prompt: `What is ${n1}/${d1} ÷ ${n2}/${d2}?`, answer: ans, wrong };
  },
  'g6-integers': (r, k) => {
    const a = r.int(1, 9 + k * 5), b = r.int(1, 9 + k * 5);
    if (k === 0) return { prompt: `Which is greater: -${a} or -${a + b}?`, answer: `-${a}`, wrong: [`-${a + b}`, 'They are equal', `${-a - b - 1}`] };
    if (k === 1) return { prompt: `What is the opposite of -${a}?`, answer: `${a}`, wrong: [`-${a}`, '0', `${a + 1}`] };
    return { prompt: `What is the absolute value of -${a * b}?`, answer: `${a * b}`, wrong: [`-${a * b}`, '0', `${a * b + 1}`] };
  },
  'g6-exponents': (r, k) => {
    const b = r.int(2, 5 + k * 2), e = k === 0 ? 2 : r.int(2, 3 + (k === 2 ? 1 : 0));
    return { prompt: `What is ${b} to the power of ${e} (${b}^${e})?`, answer: fmt(b ** e), wrong: [fmt(b * e), fmt(b ** e + b), fmt(b + e)] };
  },
  'g6-expr': (r, k) => {
    const a = r.int(2, 6 + k), x = r.int(2, 9), c = r.int(1, 9);
    if (k === 2) return { prompt: `Solve for x: x + ${c} = ${x + c}`, answer: `x = ${x}`, wrong: [`x = ${x + 2 * c}`, `x = ${c}`, `x = ${x + 1}`] };
    return { prompt: `What is ${a}x + ${c} when x = ${x}?`, answer: `${a * x + c}`, wrong: [`${a + x + c}`, `${a * (x + c)}`, `${a * 10 + x + c}`] };
  },
};

/** The extra skills: 2nd grade below the books, 6th grade above them. */
export const EXTRA_TOPICS: (PlacementTopicInfo & { before?: string })[] = [
  { id: 'g2-skip-count', title: 'Skip counting by 2s, 5s, 10s and 100s', header: '2nd grade foundations', grade: 2, diff: 2.35, std: ['2.NBT.2'] },
  { id: 'g2-pv-1000', title: 'Place value to 1,000', header: '2nd grade foundations', grade: 2, diff: 2.55, std: ['2.NBT.1'], before: 'g2-skip-count' },
  { id: 'g2-addsub-100', title: 'Adding and subtracting within 100', header: '2nd grade foundations', grade: 2, diff: 2.75, std: ['2.NBT.5'], before: 'g2-pv-1000' },
  { id: 'g6-ratio', title: 'Ratios', header: '6th grade: ratios, numbers and expressions', grade: 6, diff: 6.05, std: ['6.RP.1'], before: 'frac-scaling' },
  { id: 'g6-unit-rate', title: 'Unit rates', header: '6th grade: ratios, numbers and expressions', grade: 6, diff: 6.15, std: ['6.RP.2'], before: 'g6-ratio' },
  { id: 'g6-percent', title: 'Percent of a number', header: '6th grade: ratios, numbers and expressions', grade: 6, diff: 6.3, std: ['6.RP.3c'], before: 'g6-unit-rate' },
  { id: 'g6-frac-div', title: 'Dividing fractions by fractions', header: '6th grade: ratios, numbers and expressions', grade: 6, diff: 6.4, std: ['6.NS.1'], before: 'frac-div-unit' },
  { id: 'g6-integers', title: 'Negative numbers, opposites and absolute value', header: '6th grade: ratios, numbers and expressions', grade: 6, diff: 6.5, std: ['6.NS.7'], before: 'coord-1' },
  { id: 'g6-exponents', title: 'Whole number exponents', header: '6th grade: ratios, numbers and expressions', grade: 6, diff: 6.6, std: ['6.EE.1'], before: 'order-ops' },
  { id: 'g6-expr', title: 'Expressions and one step equations with a letter', header: '6th grade: ratios, numbers and expressions', grade: 6, diff: 6.75, std: ['6.EE.2'], before: 'write-expr' },
];

/** The book skills that now step back to a 2nd grade skill. */
export const EXTRA_BEFORE: Record<string, string> = { 'addsub-1000': 'g2-addsub-100', round: 'g2-pv-1000', 'mult-meaning': 'g2-skip-count' };

/** A choice's number (3/4, 1 1/2, 0.25, 4,000, $5, 12 cm), so a wrong choice is never the same amount written another way. */
function valueOf(c: string): number | null {
  const m = c.replace(/[$,]/g, '').match(/^(-?\d+(?:\.\d+)?)(?: (\d+)\/(\d+))?(?:\/(\d+))?(?: [a-z ]+)?$/i);
  if (!m) return null;
  if (m[2]) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  if (m[4]) return Number(m[1]) / Number(m[4]);
  return Number(m[1]);
}

const PER_STEP = 8;
/** Every made question, for the given skills (the book topics and the extra ones). Same output every time. */
export function generatedItems(topics: { id: string; diff: number; std?: string[] }[]): PlacementItem[] {
  const out: PlacementItem[] = [];
  for (const t of topics) {
    const make = M[t.id]; if (!make) continue;
    const r = new Rng(`bq875:${t.id}`); const seen = new Set<string>();
    for (const step of [0, 1, 2] as const) {
      let made = 0;
      for (let tries = 0; made < PER_STEP && tries < PER_STEP * 8; tries++) {
        const g = make(r, step); if (!g || seen.has(g.prompt)) continue;
        const av = valueOf(g.answer);
        const wrong = [...new Set(g.wrong.filter((w) => w !== g.answer && w !== '' && (av === null || valueOf(w) === null || Math.abs((valueOf(w) as number) - av) > 1e-9)))];
        if (wrong.length < 3) continue;
        seen.add(g.prompt);
        const choices = [g.answer, ...wrong.slice(0, 3)];
        for (let i = choices.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [choices[i], choices[j]] = [choices[j], choices[i]]; }
        out.push({
          id: `gen:${t.id}:${step}:${made}`, topic: t.id, std: (t.std ?? []).join(', '), diff: Math.round((t.diff - 0.12 + step * 0.12) * 1000) / 1000,
          prompt: g.prompt, kind: 'mc', choices, answer: g.answer, ...(g.isWord ? { isWord: true } : {}),
          source: { c: 'B', label: 'Made from this skill in the scope and sequence', file: '', page: 0 },
        });
        made += 1;
      }
    }
  }
  return out;
}
