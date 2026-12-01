"""Find real curriculum problems to use as placement items (Build Queue 780).

Usage: python3 scripts/math-curriculum/placement-candidates.py <books dir> <out json>

For each placement topic (PLACEMENT_TOPICS in taxonomy.py) it lists:
- IM practice problems from the unit teacher guides ("Section X Practice
  Problems"), each tied to its lesson by its "from Unit U, Lesson L" header
  (so to the lesson's topic), with the PDF page; the solution is printed
  right under each task.
- Bridges student book pages linked from that topic's sessions, with the
  matching answer key page.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from taxonomy import PLACEMENT_TOPICS

BOOKS, OUT = sys.argv[1], sys.argv[2]
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
d = json.load(open(os.path.join(ROOT, 'src', 'lib', 'mathCurriculum', 'data.json')))
topic_of_lesson = {}
for h in d['directory']:
    for t in h['topics']:
        for i in t['lessons'] + [x for s in t['strategies'] for x in s['lessons']]:
            topic_of_lesson[i] = t['id']
wanted = {t['id'] for t in PLACEMENT_TOPICS}
cands = {t: {'im': [], 'b': []} for t in wanted}

HEAD = re.compile(r'^\s{0,6}(\d{1,2})\s{2,}(?:from Unit (\d+), Lesson (\d+))\s*$')
for g in '345':
    for u in range(1, 10):
        short = f'im{g}-{u}'
        p = os.path.join(BOOKS, short + '.outline.json')
        if not os.path.exists(p):
            continue
        o = json.load(open(p))
        pages = open(os.path.join(BOOKS, short + '.txt'), errors='ignore').read().split('\f')
        for it in o['items']:
            if not re.match(r'Section [A-Z] Practice Problems', it['title'].strip()):
                continue
            for pg in range(it['page'], it['end'] + 1):
                for line in pages[pg - 1].splitlines():
                    m = HEAD.match(line)
                    if not m:
                        continue
                    lid = f'IM_G{g}_U{m.group(2)}_L{m.group(3)}'
                    t = topic_of_lesson.get(lid)
                    if t in wanted:
                        cands[t]['im'].append({'book': short, 'page': pg, 'problem': int(m.group(1)), 'lesson': lid, 'lessonTitle': d['lessons'][lid]['title']})

for lid, l in d['lessons'].items():
    t = topic_of_lesson.get(lid)
    if t not in wanted or l['c'] != 'B' or l['grade'] == 'INT':
        continue
    for k in l['links']:
        if k['k'] == 'Student book page' and k.get('p'):
            cands[t]['b'].append({'book': k['f'], 'page': k['p'], 'end': k.get('e', k['p']), 'title': k['t'], 'lesson': lid, 'lessonTitle': l['title']})

json.dump(cands, open(OUT, 'w'), indent=1)
for t in PLACEMENT_TOPICS:
    c = cands[t['id']]
    print(f"{t['id']:22s} IM {len(c['im']):3d}  B {len(c['b']):3d}")
