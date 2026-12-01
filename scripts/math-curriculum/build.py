"""Build the Math Curriculum data the teacher page reads.

Usage: python3 scripts/math-curriculum/build.py <lessons.json from extract.py>
Writes src/lib/mathCurriculum/data.json and prints a coverage report.

Each lesson goes into one topic: the topic of its main standard (the first
code at the lesson's own grade, else its first code; IM lists its
"Addressing" codes first). Inside a topic, a lesson goes under a strategy
when its title or module/section title has one of the strategy's words.
Lessons are ordered easiest first: by the grade of their main standard, then
Bridges before IM, then grade, unit and lesson number.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from taxonomy import HEADERS, AT_A_GLANCE, INTERVENTION_STD

src = json.load(open(sys.argv[1]))
files, lessons = src['files'], src['lessons']

topic_of = {}
topic_kw = {}
for h in HEADERS:
    for t in h['topics']:
        for c in t['std']:
            topic_of.setdefault(c, t['id'])
        words = set(t.get('kw', []))
        for s_ in t.get('strategies', []):
            words.update(s_['words'])
        topic_kw[t['id']] = [w.lower() for w in words if len(w) > 2]


def kw_score(topic_id, text):
    return sum(1 for w in topic_kw.get(topic_id, []) if w in text)


def grade_rank(code):
    g = code.split('.')[0]
    return 0 if g == 'K' else int(g)


def lookup(code):
    if code in topic_of:
        return topic_of[code]
    base = re.sub(r'[a-e]$', '', code)
    return topic_of.get(base)


def code_name(l):
    if l['cur'] == 'B' and l['grade'] == 'INT':
        return f"B_INT V{l['unit']} M{l['module']} S{l['session']}"
    if l['cur'] == 'B':
        return f"B_G{l['grade']} U{l['unit']} M{l['module']} S{l['session']}"
    return f"IM_G{l['grade']} U{l['unit']} L{l['session']}"


# fill missing standards: intervention table above, else the module's other sessions
for l in lessons:
    if not l['std'] and l['cur'] == 'B' and l['grade'] == 'INT':
        l['std'] = list(INTERVENTION_STD.get((l['unit'], l['module']), []))
mods = {}
for l in lessons:
    mods.setdefault((l['cur'], l['grade'], l['unit'], l['module'], l['moduleTitle']), []).append(l)
for l in lessons:
    if not l['std']:
        sib = [c for o in mods[(l['cur'], l['grade'], l['unit'], l['module'], l['moduleTitle'])] for c in o['std']]
        l['std'] = sib[:3]

# IM section checkpoints and practice problems belong to a whole section:
# keep them on the section's first lesson only, not repeated on every lesson.
seen_section_links = set()
for l in sorted(lessons, key=lambda x: (x['cur'], x['grade'], x['unit'], x['session'])):
    keep = []
    for x in l['links']:
        if x['kind'].startswith('Section '):
            key = (x['file'], x['page'])
            if key in seen_section_links:
                continue
            seen_section_links.add(key)
        keep.append(x)
    l['links'] = keep

out_lessons = {}
placed = {}
unplaced = []
for l in lessons:
    lid = code_name(l).replace(' ', '_')
    if lid in out_lessons:
        lid += f"_{len(out_lessons)}"
    codes = [c for c in l['std'] if '.MP.' not in c]
    main = None
    if l['grade'] != 'INT':
        main = next((c for c in codes if c.startswith(l['grade'] + '.') and lookup(c)), None)
    main = main or next((c for c in codes if lookup(c)), None)
    # A session often lists review standards first. When the lesson's own
    # title clearly names another listed standard's topic (perimeter,
    # liquid volume, dividing...), file it there instead.
    text = (l['title'] + ' ' + (l['moduleTitle'] or '')).lower()
    cands = [c for c in codes if lookup(c)]
    if cands:
        best = max(cands, key=lambda c: (kw_score(lookup(c), text), c == main))
        if kw_score(lookup(best), text) > kw_score(lookup(main), text):
            main = best
    out_lessons[lid] = {
        'c': l['cur'], 'code': code_name(l), 'title': l['title'], 'grade': l['grade'],
        'unit': l['unit'], 'unitTitle': l['unitTitle'], 'module': l['module'], 'moduleTitle': l['moduleTitle'] or '',
        'n': l['session'], 'std': codes[:6], 'main': main,
        'links': [{k: v for k, v in [('k', x['kind']), ('f', x['file']), ('p', x.get('page')), ('e', x.get('end')), ('t', x['title'])] if v is not None} for x in l['links'] if x['file'] in files or x['file'].endswith('-tg') or x['file'].startswith(('br', 'bir'))],
    }
    if main:
        placed.setdefault(lookup(main), []).append(lid)
    else:
        unplaced.append(lid)


def sort_key(lid):
    o = out_lessons[lid]
    g = 0 if o['grade'] == 'INT' else int(o['grade'])
    return (grade_rank(o['main']), 0 if o['c'] == 'B' else 1, g, o['unit'], o['module'], o['n'])


directory = []
for h in HEADERS:
    topics = []
    for t in h['topics']:
        ids = sorted(placed.get(t['id'], []), key=sort_key)
        strategies = []
        taken = set()
        for s in t.get('strategies', []):
            hit = [i for i in ids if i not in taken and any(w in (out_lessons[i]['title'] + ' ' + out_lessons[i]['moduleTitle']).lower() for w in s['words'])]
            taken.update(hit)
            if hit:
                strategies.append({'id': s['id'], 'title': s['title'], 'lessons': hit})
        rest = [i for i in ids if i not in taken]
        topics.append({'id': t['id'], 'title': t['title'], 'std': t['std'], 'lessons': rest, 'strategies': strategies})
    directory.append({'id': h['id'], 'title': h['title'], 'band': h.get('band', ''), 'topics': topics})

# publisher order
publisher = {'B': [], 'IM': []}
for cur in ['B', 'IM']:
    grades = sorted({o['grade'] for o in out_lessons.values() if o['c'] == cur}, key=lambda g: (g == 'INT', g))
    for g in grades:
        units = {}
        for lid, o in out_lessons.items():
            if o['c'] != cur or o['grade'] != g:
                continue
            u = units.setdefault(o['unit'], {'n': o['unit'], 'title': o['unitTitle'], 'modules': {}})
            mkey = (o['module'], o['moduleTitle'])
            u['modules'].setdefault(mkey, {'n': o['module'], 'title': o['moduleTitle'], 'lessons': []})['lessons'].append(lid)
        ulist = []
        for u in sorted(units.values(), key=lambda u: u['n']):
            ms = []
            for m in u['modules'].values():
                m['lessons'].sort(key=lambda i: out_lessons[i]['n'])
                ms.append(m)
            ms.sort(key=lambda m: (m['n'], out_lessons[m['lessons'][0]]['n']))
            ufiles = []
            if cur == 'IM':
                for k, label in [('tg', 'Unit teacher guide'), ('glance', 'Unit at a glance'), ('targets', 'Learning targets'), ('family', 'Family support materials')]:
                    if f"im{g}-{u['n']}-{k}" in files:
                        ufiles.append({'k': label, 'f': f"im{g}-{u['n']}-{k}"})
            ulist.append({'n': u['n'], 'title': u['title'], 'modules': ms, 'files': ufiles})
        gfiles = []
        if cur == 'B' and g != 'INT':
            for k, label in [('tg', 'Teacher guide'), ('sb', 'Student book'), ('tm', 'Teacher masters'), ('hc', 'Home connections'), ('ag', 'Assessment guide')]:
                if f'br{g}-{k}' in files:
                    gfiles.append({'k': label, 'f': f'br{g}-{k}'})
        publisher[cur].append({'grade': g, 'units': ulist, 'files': gfiles})

data = {
    'files': {k: v['id'] for k, v in files.items()},
    'fileTitles': {k: v['title'] for k, v in files.items()},
    'lessons': out_lessons,
    'directory': directory,
    'glance': AT_A_GLANCE,
    'publisher': publisher,
    'unplaced': unplaced,
}
dst = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'lib', 'mathCurriculum', 'data.json')
os.makedirs(os.path.dirname(dst), exist_ok=True)
json.dump(data, open(dst, 'w'), separators=(',', ':'))
print('lessons', len(out_lessons), 'placed', sum(len(v) for v in placed.values()), 'unplaced', len(unplaced))
empty = [t['title'] for h in directory for t in h['topics'] if not t['lessons'] and not t['strategies']]
print('empty topics', len(empty), empty)
miss = {}
for lid in unplaced:
    for c in out_lessons[lid]['std']:
        miss[c] = miss.get(c, 0) + 1
print('unplaced codes', sorted(miss.items(), key=lambda x: -x[1])[:40])
print('size KB', os.path.getsize(dst) // 1024)
