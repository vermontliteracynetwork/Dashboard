#!/usr/bin/env python3
"""Build Queue 801: every check-in question is multiple choice, and word problems are tagged.

Runs on src/lib/mathCurriculum/placementBank.json in place (placement-bank.py calls it last).
- Number and text questions become multiple choice: the book's answer plus wrong answers
  built from common errors (digits swapped, off by ten or one, ten times too big or small,
  a flipped fraction, a changed numerator or denominator, an hour or ten minutes off).
  A wrong answer is never worth the same as the answer or anything the answer key accepts.
- Number choices are listed from smallest to largest.
- isWord marks story (word) problems, so the test can keep 1 word problem to 8 others.
"""
import json, os, re, hashlib, sys
from fractions import Fraction

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BANK = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'src', 'lib', 'mathCurriculum', 'placementBank.json')
PRACTICE = len(sys.argv) > 1  # Build Queue 845: the practice bank keeps the word problem tags from its items

# Story problems (a situation with people, things or places to read through). Graph, picture,
# model and plain number questions are not word problems.
WORD = set('''
addsub-1000-3 two-step-1 two-step-2 time-1 time-2 time-3 mult-meaning-1 div-meaning-1 div-meaning-2
md-story-100-1 md-story-100-2 frac-numberline-1 frac-numberline-2 frac-equiv-3-3 frac-compare-3-3
mass-volume-2 mass-volume-3 perimeter-1 addsub-million-1 addsub-million-3 pv-ten-times-2
mult-compare-1 mult-compare-2 md-story-1 md-story-2 factors-2 patterns-1 patterns-2 div-multi-2
frac-compare-1 frac-addsub-like-1 frac-times-whole-1 frac-times-whole-2 convert-units-1
measure-story-1 measure-story-2 area-perim-formulas-1 line-plots-frac-2 volume-meaning-3
div-2digit-1 div-2digit-2 write-expr-1 write-expr-2 patterns-5-2 frac-addsub-unlike-2 frac-story-1
frac-story-2 classify-shapes-2 coord-1-3 dec-powers-1 dec-pv-3 dec-ops-3 frac-as-division-1
frac-as-division-3 frac-mult-3 frac-scaling-1 frac-scaling-2 frac-div-unit-1 frac-div-unit-2
'''.split())

# Questions written as words, not numbers: wrong answers written by hand from the usual mistakes
HAND = {
    'div-multi-1': ['159 R 1', '158 R 5', '159 R 3', '160'],
    'write-expr-1': ['9 × 6', '9 × 2', '9 + 6', '9 × 4'],
    'write-expr-2': ['(100 × 50) − (3 × 50)', '(100 × 50) + (3 × 50)', '(100 × 50) − 3', '(97 × 50) − (3 × 50)'],
    'coord-1-1': ['(9, 3)', '(3, 9)', '(9, 4)', '(8, 3)'],
}


# Build Queue 831: each picture now shows only the one figure, so the words point to it by name, not by its label
PROMPTS = {
    'symmetry-1': 'Look at the square. How many lines of symmetry does a square have?',
    'symmetry-2': 'Look at the equilateral triangle. How many lines of symmetry does it have?',
    'lines-angles-1': 'Look at the lines. Which words describe them?',
    'perimeter-2': 'Find the perimeter of the figure. Each space between two dots is 1 unit.',
    'perimeter-3': 'Perimeter is the distance around a rectangle. What is the perimeter of the rectangle?',
    'lines-angles-2': 'Look at the square. What kind of angles does it have? Use the words zero, acute, right, obtuse, or straight.',
    'volume-formulas-2': 'Look at the box. Find the volume of the box, in cubic centimeters.',
}


# Build Queue 836 (her words: "average word count for questions that arent word problems should be short as possible
# with length of 2-6 words on average ... not incuding any of the actual numbers or formulas, just the direction istelf
# should be short"): short directions for every question that is not a word problem
PROMPTS.update({
    'addsub-1000-1': 'Solve: 472 − 155 =', 'addsub-1000-2': 'Solve: 372 + 165 =',
    'round-1': 'Round 346 to the nearest ten.', 'round-2': 'Round 452 to the nearest hundred.',
    'round-3': 'Best estimate for 78 − 29?', 'mult-meaning-2': 'How many squares?',
    'unit-fractions-1': 'What fraction is shaded?', 'unit-fractions-2': 'What fraction is shaded?',
    'frac-equiv-3-1': 'Are 2/3 and 4/6 equal?', 'frac-equiv-3-2': 'Is 88/8 a whole number?',
    'frac-compare-3-1': 'Pick > or <: 5/3 ___ 5/2', 'frac-compare-3-2': 'Pick > or <: 3/4 ___ 5/4',
    'graphs-1': 'How many more pistachios than walnuts?', 'graphs-2': 'How many more strawberry than vanilla?',
    'mass-volume-1': 'How many liters?', 'area-meaning-1': 'What is the area?',
    'area-meaning-2': 'What is the area, in square centimeters?', 'area-mult-1': 'What is the area, in square units?',
    'area-mult-2': 'What is the area, in square units?', 'perimeter-2': 'What is the perimeter? 1 space = 1 unit.',
    'perimeter-3': 'What is the perimeter?', 'addsub-million-2': 'Solve: 2,623 − 524 =',
    'pv-million-1': 'Value of the 6 in 16,803?',
    'pv-million-2': 'Write in numbers: two hundred fifty-three thousand, eight hundred eighteen',
    'pv-ten-times-1': 'How many hundreds in 8,500?', 'pv-ten-times-3': 'The 6 in 675,219 is ___ times the 6 in 165.',
    'round-big-1': 'Round 583,642 to the nearest 10,000.', 'round-big-2': 'Round 6,780 to the nearest thousand.',
    'factors-1': 'How many factors does 36 have?', 'mult-multi-1': 'Solve: 7 × 64 =',
    'mult-multi-2': 'Solve: 325 × 7 =', 'mult-multi-3': 'Solve: 15 × 21 =',
    'div-multi-1': 'Solve: 637 ÷ 4 =', 'div-multi-3': 'Solve: 3,420 ÷ 5 =',
    'frac-equiv-1': 'Which fraction is at the point?', 'frac-equiv-2': 'Pick the sign: 2/3 ◯ 4/6',
    'frac-compare-2': 'Which is greater: 2/3 or 3/5?', 'frac-addsub-like-2': 'Solve: 5/8 + 6/8 =',
    'frac-addsub-like-3': 'Solve: 1 3/8 − 2/8 =', 'lines-angles-1': 'Which words describe the lines?',
    'lines-angles-2': 'What kind of angles?', 'symmetry-1': 'How many lines of symmetry?',
    'symmetry-2': 'How many lines of symmetry?', 'angle-measure-1': 'How many 10° angles make a full circle?',
    'angle-measure-2': 'How many degrees is angle M?', 'angle-measure-3': 'How many degrees is a 3/4 turn?',
    'frac-tenths-1': 'Solve: 24/100 + 4/10 =', 'frac-tenths-2': 'Solve: 3/10 + 6/100 =',
    'frac-tenths-3': 'Compare 3/10 + 7/100 to 1.', 'dec-notation-1': 'Pick > or <: 0.6 ___ 0.35',
    'dec-notation-2': 'Write 7/100 as a decimal.', 'convert-units-2': 'How many ounces in 6 pounds?',
    'area-perim-formulas-2': 'Perimeter: 72 feet. One side: 30 feet. Other side?',
    'line-plots-frac-1': 'Longest toothpick minus shortest?', 'volume-meaning-1': 'Which has the greater volume?',
    'volume-meaning-2': 'What is the volume?', 'volume-formulas-1': 'What is the volume?', 'volume-formulas-2': 'What is the volume?',
    'mult-standard-1': 'Solve: 562 × 34 =', 'mult-standard-2': 'Solve: 43 × 27 =',
    'order-ops-1': 'Solve: 67 × (28 − 9) =', 'order-ops-2': 'True or false? 9 × 13 = (10 × 13) − (1 × 9)',
    'patterns-5-1': 'Pattern 1: start at 0, add 6. Pattern 2: start at 4, add 6. Pattern 1 is at 222. Pattern 2?',
    'frac-addsub-unlike-1': 'Solve: 2 3/4 − 1/3 =', 'frac-story-3': 'Best estimate for 2/3 + 1/4?',
    'classify-shapes-1': 'True or false? A rhombus is always a parallelogram.', 'coord-1-1': 'What point is plotted?',
    'coord-1-2': 'Point = length and width. What is the perimeter?', 'dec-powers-2': 'Solve: 6.8 × 10³ =',
    'dec-powers-3': 'Solve: 570 ÷ 1,000 =', 'dec-pv-1': 'Which is greater: 0.654 or 0.658?',
    'dec-pv-2': 'Round 0.374 to the nearest hundredth.', 'dec-ops-1': 'Solve: 215.7 + 64.94 =',
    'dec-ops-2': 'Solve: 9 × 0.45 =', 'frac-as-division-2': 'True or false? 3 ÷ 7 = 3/7',
    'frac-mult-1': 'Solve: 2/3 × 4/5 =', 'frac-mult-2': 'Solve: 8 × 2/3 =', 'frac-div-unit-3': 'Solve: 6 ÷ 1/3 =',
})


def val(s):
    t = s.strip().replace(',', '').lstrip('$').replace('°', '')
    t = re.sub(r'\s*[a-zA-Z][a-zA-Z.\s\d]*$', '', t).strip()
    m = re.match(r'^(\d+) (\d+)/(\d+)$', t)
    if m:
        return Fraction(int(m[1])) + Fraction(int(m[2]), int(m[3]))
    m = re.match(r'^(\d+)/(\d+)$', t)
    if m:
        return Fraction(int(m[1]), int(m[2])) if int(m[2]) else None
    if re.match(r'^\d*\.?\d+$', t):
        return Fraction(t)
    m = re.match(r'^(\d{1,2}):(\d{2})', t)
    if m:
        return ('time', int(m[1]) % 12, int(m[2]))
    return None


def fmt_int(n):
    return f'{n:,}'


def fmt_dec(x, places):
    return f'{x:.{places}f}'


def candidates(ans):
    # Build Queue 845: "$80" and "14,064" style answers (the dollar sign comes back on every choice)
    a = ans.strip()
    if a.startswith('$'):
        return ['$' + c for c in candidates(a[1:])]
    if re.match(r'^\d{1,3}(,\d{3})+$', a):
        a = a.replace(',', '')
    m = re.match(r'^(\d{1,2}):(\d{2})$', a)
    if m:
        h, mi = int(m[1]), int(m[2])
        def t(h2, m2):
            h2 += m2 // 60; m2 %= 60; h2 = (h2 - 1) % 12 + 1
            return f'{h2}:{m2:02d}'
        return [t(h, mi - 10), t(h, mi + 10), t(h + 1, mi), t(h - 1, mi)]
    m = re.match(r'^(\d+) (\d+)/(\d+)$', a)
    if m:
        w, n, d = map(int, m.groups())
        return [f'{w + 1} {n}/{d}', f'{w - 1} {n}/{d}' if w > 1 else f'{n}/{d}', f'{w} {n + 1}/{d}',
                f'{w} {n - 1}/{d}' if n > 1 else f'{w} {n}/{d * 2}', f'{w + n}/{d}']
    m = re.match(r'^(\d+)/(\d+)$', a)
    if m:
        n, d = map(int, m.groups())
        return [f'{d}/{n}', f'{n + 1}/{d}', f'{n}/{d + d}', f'{n - 1}/{d}' if n > 1 else f'{n}/{d + 1}', f'{n}/{d + 1}', f'{n + d}/{d}']
    m = re.match(r'^(\d*)\.(\d+)$', a)
    if m:
        p = len(m[2]); x = float(a); step = 10 ** -p
        return [fmt_dec(x * 10, max(p - 1, 1)), fmt_dec(x / 10, p + 1), fmt_dec(x + step, p),
                fmt_dec(x - step, p) if x - step > 0 else fmt_dec(x + 2 * step, p), fmt_dec(x + 1, p)]
    m = re.match(r'^\d+$', a)
    if m:
        n = int(a); out = []
        r = int(a[::-1]) if len(a) > 1 and a[::-1] != a and a[-1] != '0' else None
        if r: out.append(r)
        if n >= 20:
            out += [n + 10, n - 10, n * 10, n + 1, n - 1]
        else:
            out += [n + 1, n - 1, n + 2, n * 2, n + 3]
        return [fmt_int(c) for c in out if c > 0]
    raise ValueError('no rule for answer ' + a)


def order(item, choices):
    vs = [val(c) for c in choices]
    if all(isinstance(v, Fraction) for v in vs):
        return [c for _, c in sorted(zip(vs, choices))]
    if all(isinstance(v, tuple) for v in vs):
        return [c for _, c in sorted(zip(vs, choices))]
    h = int(hashlib.md5(item['id'].encode()).hexdigest(), 16)
    out = list(choices)
    for i in range(len(out) - 1, 0, -1):
        h, j = divmod(h, i + 1)
        out[i], out[j] = out[j], out[i]
    return out


def convert(it):
    if it['id'] in HAND:
        ch = HAND[it['id']]
        assert ch[0] == it['answer'], it['id']
        it['choices'] = order(it, ch)
    else:
        right = {val(x) for x in [it['answer'], *it.get('accept', [])]} - {None}
        shown = it['answer']
        if re.match(r'^\d{4,}$', shown):
            shown = f'{int(shown):,}'
        picked, seen = [], set(right)
        for c in candidates(it['answer']):
            v = val(c)
            if v is None or v in seen or c in picked:
                continue
            seen.add(v); picked.append(c)
            if len(picked) == 3:
                break
        assert len(picked) == 3, it['id']
        if shown != it['answer']:
            it['accept'] = [it['answer'], *[a for a in it.get('accept', []) if a != shown]]
            it['answer'] = shown
        it['choices'] = order(it, [shown, *picked])
    it['kind'] = 'mc'


def main():
    b = json.load(open(BANK))
    ids = {i['id'] for i in b['items']}
    missing = WORD - ids
    assert PRACTICE or not missing, missing
    keep = []
    for it in b['items']:
        if it['kind'] != 'mc':
            try:
                convert(it)
            except (ValueError, AssertionError) as e:
                if not PRACTICE:
                    raise
                print('left out (no multiple choice):', it['id'], it['answer'], e)
                continue
        it['isWord'] = bool(it.get('isWord')) if PRACTICE else it['id'] in WORD
        if not PRACTICE and it['id'] in PROMPTS:
            it['prompt'] = PROMPTS[it['id']]
        if PRACTICE and not (it['answer'] in it.get('choices', []) and len(it['choices']) >= 2):
            print('left out (answer not a choice):', it['id']); continue
        assert it['answer'] in it['choices'] and len(it['choices']) >= 2, it['id']
        keep.append(it)
    b['items'] = keep
    json.dump(b, open(BANK, 'w'), indent=1)
    words = sum(1 for i in b['items'] if i['isWord'])
    print('items', len(b['items']), 'all multiple choice; word problems', words)


if __name__ == '__main__':
    main()
