"""Read each curriculum book's outline and text and list every lesson.

Usage: python3 scripts/math-curriculum/extract.py <books dir> <inventory dir> <out json>

<books dir> holds, for each book, <short>.outline.json (from outline.py) and
<short>.txt (pdftotext -layout, pages split by form feeds). <inventory dir>
holds the Drive listings (bridges.jsonl, im3..im6.jsonl) for file ids.

Output: {"files": {short: {"id", "title"}}, "lessons": [...]}. A lesson is
{cur, grade, unit, unitTitle, module, moduleTitle, session, title, std, links}
and a link is {kind, file, page, end, title}. Nothing is cut: page numbers
point into the full Drive file (her rule, 2026-12-01).
"""
import json, os, re, sys, glob

BOOKS, INV, OUT = sys.argv[1], sys.argv[2], sys.argv[3]

STD_RE = re.compile(r'\b([K1-8])\.(CC|OA|NBT|NF|MD|G|RP|NS|EE|SP)\.([A-D]\.)?(\d{1,2})(?:\.?([a-e]))?\b')


def clean(t):
    t = t.replace('\n', ' ').replace('￼', '').replace('‑', '-')
    return re.sub(r'\s+', ' ', t).strip()


def norm(t):
    t = clean(t).lower().replace('&', 'and').replace('’', "'")
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()


def stds(text):
    out = []
    for m in STD_RE.finditer(text):
        code = f'{m.group(1)}.{m.group(2)}.{m.group(4)}{m.group(5) or ""}'
        if code not in out:
            out.append(code)
    return out


def load(short):
    o = json.load(open(os.path.join(BOOKS, short + '.outline.json')))
    txt = open(os.path.join(BOOKS, short + '.txt'), errors='ignore').read().split('\f')
    for it in o['items']:
        it['title'] = clean(it['title'])
    return o, txt


def page_text(txt, a, b):
    return '\n'.join(txt[a - 1:b])


# Drive ids for every file we link to
files = {}
for f in glob.glob(os.path.join(INV, '*.jsonl')):
    for line in open(f):
        o = json.loads(line)
        t = o['title']
        if not t.endswith('.pdf'):
            continue
        short = None
        if re.match(r'^br[345]-(tg|sb|hc|tm|ag)\.pdf$', t):
            short = t[:-4]
        elif t.startswith('bir-v'):
            short = t.split(' ')[0].replace('.pdf', '')
        elif re.match(r'^br[34]-sb-\d+\.pdf$', t):
            short = t[:-4]
        elif m := re.match(r'^Grade(\d)-(\d)-Unit-(teacher-guide|unit-at-a-glance|family-support-materials|learning-targets)-\.pdf$', t):
            short = f'im{m.group(1)}-{m.group(2)}-' + {'teacher-guide': 'tg', 'unit-at-a-glance': 'glance', 'family-support-materials': 'family', 'learning-targets': 'targets'}[m.group(3)]
        elif m := re.match(r'^Grade(\d)-(\d)-(\d+)-Lesson-blackline-masters-\.pdf$', t):
            short = f'im{m.group(1)}-{m.group(2)}-{m.group(3)}-blm'
        if short:
            files[short] = {'id': o['id'], 'title': t}

lessons = []

# ---------- Bridges grade books ----------
for g in '345':
    short = f'br{g}-tg'
    if not os.path.exists(os.path.join(BOOKS, short + '.outline.json')):
        continue
    tg, ttxt = load(short)
    side = {}
    for k in ['sb', 'tm', 'hc']:
        p = os.path.join(BOOKS, f'br{g}-{k}.outline.json')
        side[k] = load(f'br{g}-{k}')[0]['items'] if os.path.exists(p) else []

    def side_find(kind, unit_title, title):
        """Page of a titled page in the standalone book, inside the same unit."""
        items = side[kind]
        unit_no = re.match(r'Unit (\d+)', unit_title)
        in_unit = False
        best = None
        for it in items:
            if it['depth'] == 1:
                in_unit = bool(unit_no) and it['title'].startswith(f'Unit {unit_no.group(1)} ')
                continue
            if in_unit and norm(it['title']) == norm(title):
                return it
            if best is None and norm(it['title']) == norm(title):
                best = it
        return best

    items = tg['items']
    unit = module = None
    for i, it in enumerate(items):
        t = it['title']
        if it['depth'] == 1 and t.startswith('Unit '):
            unit = it; module = None
        elif it['depth'] == 2 and t.startswith('Module ') and unit:
            module = it
            # this module's teacher masters, student book pages and home connections
            module['parts'] = {'tm': [], 'sb': [], 'hc': []}
            cur = None
            for j in range(i + 1, len(items)):
                jt = items[j]
                if jt['depth'] <= 2:
                    break
                if jt['depth'] == 3:
                    cur = {'Teacher Masters': 'tm', 'Student Book Pages': 'sb', 'Home Connections': 'hc'}.get(jt['title'])
                elif jt['depth'] == 4 and cur:
                    module['parts'][cur].append(jt)
        elif it['depth'] == 3 and module and (m := re.match(r'Session (\d+) (.+)', t)):
            body = page_text(ttxt, it['page'], min(it['end'], it['page'] + 2))
            low = norm(body)
            um = re.match(r'Unit (\d+) (.+)', unit['title'])
            mm = re.match(r'Module (\d+) (.+)', module['title'])
            links = [{'kind': 'Teacher lesson', 'file': short, 'page': it['page'], 'end': it['end'], 'title': m.group(2)}]
            for kind, label in [('sb', 'Student book page'), ('tm', 'Teacher master'), ('hc', 'Home connection')]:
                for part in module['parts'][kind]:
                    if len(norm(part['title'])) > 3 and norm(part['title']) in low:
                        hit = side_find(kind, unit['title'], part['title'])
                        if hit:
                            links.append({'kind': label, 'file': f'br{g}-{kind}', 'page': hit['page'], 'end': hit['end'], 'title': part['title']})
                        else:
                            links.append({'kind': label, 'file': short, 'page': part['page'], 'end': part['end'], 'title': part['title']})
            lessons.append({
                'cur': 'B', 'grade': g, 'unit': int(um.group(1)), 'unitTitle': um.group(2),
                'module': int(mm.group(1)), 'moduleTitle': mm.group(2), 'session': int(m.group(1)),
                'title': m.group(2), 'std': stds(body), 'links': links,
            })

# ---------- Bridges Intervention volumes ----------
for p in sorted(glob.glob(os.path.join(BOOKS, 'bir-v*.outline.json'))):
    short = os.path.basename(p).replace('.outline.json', '')
    vol, vtxt = load(short)
    vno = int(short.split('v')[1])
    vtitle = re.sub(r'^Bridges Intervention Volume \d+ - ', '', vol['items'][0]['title'])
    items = vol['items']
    # The introduction's "Major Instructional Targets" table lists each
    # module's standards; sessions without their own codes use these.
    intro = next((it for it in items if it['title'].startswith('Introduction')), None)
    mod_std = {}
    if intro:
        cur_mod = None
        for line in page_text(vtxt, intro['page'], intro['end']).splitlines():
            if mh := re.match(r'^\s{0,3}(\d{1,2})\s{2,}\S', line):
                cur_mod = int(mh.group(1))
            if cur_mod is not None:
                for c in stds(line):
                    mod_std.setdefault(cur_mod, [])
                    if c not in mod_std[cur_mod]:
                        mod_std[cur_mod].append(c)
    module = None
    for i, it in enumerate(items):
        t = it['title']
        if it['depth'] == 1 and (mm := re.match(r'Module (\d+) ?(.*)', t)):
            module = it
            module['no'] = int(mm.group(1)); module['name'] = mm.group(2)
            module['originals'] = []
            for j in range(i + 1, len(items)):
                if items[j]['depth'] <= 1:
                    break
                if items[j]['depth'] == 3:
                    module['originals'].append(items[j])
        elif it['depth'] == 2 and module and (m := re.match(r'Session (\d+) ?(.+)', t)):
            body = page_text(vtxt, it['page'], it['end'])
            low = norm(body)
            stitle = m.group(2)
            sno = int(m.group(1))
            if not re.search('[A-Za-z]', stitle):
                # a broken outline entry ("Session 4" / "4"): read the title off the page
                tm_ = re.search(r'Session (\d+)\n(.+?)\nMaterials', body, re.S)
                if tm_:
                    sno, stitle = int(tm_.group(1)), clean(tm_.group(2))
            links = [{'kind': 'Teacher lesson', 'file': short, 'page': it['page'], 'end': it['end'], 'title': stitle}]
            for orig in module['originals']:
                ot = re.sub(r'\s+(Version [A-Z]|page \d+ of \d+)$', '', orig['title']).strip()
                if len(norm(ot)) > 3 and norm(ot) in low and 'progress monitoring record' not in norm(ot):
                    links.append({'kind': 'Print original', 'file': short, 'page': orig['page'], 'end': orig['end'], 'title': orig['title']})
            lessons.append({
                'cur': 'B', 'grade': 'INT', 'unit': vno, 'unitTitle': vtitle,
                'module': module['no'], 'moduleTitle': module['name'], 'session': sno,
                'title': stitle, 'std': stds(body) or mod_std.get(module['no'], []), 'links': links,
            })

# ---------- Illustrative Mathematics unit teacher guides ----------
# Outline: "Unit 2: Area and Multiplication" > "Section A: ..." > lesson titles
# (plus the section checkpoint and practice problems). The lesson number and
# its "Addressing" standards come from the lesson's first page.
SKIP = re.compile(r'^(Section [A-Z] (Checkpoint|Practice Problems)|End-of-Unit Assessment|Center:|Throughout|Materials Needed|Standards|Goals|Narrative)')
for p in sorted(glob.glob(os.path.join(BOOKS, 'im[3456]-[0-9].outline.json'))):
    short = os.path.basename(p).replace('.outline.json', '')
    g, u = short[2], int(short.split('-')[1])
    book, btxt = load(short)
    items = book['items']
    m0 = re.match(r'Unit \d+:? (.+)', items[0]['title'])
    unit_title = m0.group(1) if m0 else items[0]['title']
    section = None
    extras = []
    for it in items:
        t = it['title']
        if it['depth'] == 1 and (m := re.match(r'Section ([A-Z]):? (.+)', t)):
            section = m.group(2)
            extras = []
            continue
        if it['depth'] == 1:
            section = None
            if t.startswith('End-of-Unit Assessment'):
                for l in lessons:
                    if l['cur'] == 'IM' and l['grade'] == g and l['unit'] == u:
                        l['links'].append({'kind': 'End of unit assessment', 'file': short + '-tg', 'page': it['page'], 'end': it['end'], 'title': unit_title})
            continue
        if it['depth'] != 2 or section is None:
            continue
        if m := re.match(r'Section [A-Z] (Checkpoint|Practice Problems)', t):
            extras.append({'kind': 'Section ' + m.group(1).lower(), 'file': short + '-tg', 'page': it['page'], 'end': it['end'], 'title': section})
            continue
        if SKIP.match(t):
            continue
        first = btxt[it['page'] - 1] if it['page'] - 1 < len(btxt) else ''
        ln = re.search(r'Unit \d+, Lesson (\d+)', first)
        if not ln:
            continue
        addr = re.search(r'Addressing\s+([^\n]+)', first)
        std = stds(addr.group(1)) if addr else stds(first)
        links = [{'kind': 'Teacher lesson', 'file': short + '-tg', 'page': it['page'], 'end': it['end'], 'title': t}]
        blm = f'im{g}-{u}-{int(ln.group(1))}-blm'
        if blm in files:
            links.append({'kind': 'Blackline master', 'file': blm, 'title': t})
        links.extend(extras)
        lessons.append({
            'cur': 'IM', 'grade': g, 'unit': u, 'unitTitle': unit_title, 'module': 0, 'moduleTitle': section,
            'session': int(ln.group(1)), 'title': t, 'std': std, 'links': links,
        })

# ---------- IM Grade 6 from its scope and sequence ----------
sys.path.insert(0, os.path.dirname(__file__))
from taxonomy import IM6_SECTION_STD
if os.path.exists(os.path.join(BOOKS, 'im6-ss.txt')):
    text = open(os.path.join(BOOKS, 'im6-ss.txt'), errors='ignore').read()
    unit = sec = None
    titles = {}
    for line in text.splitlines():
        line = line.strip()
        if m := re.match(r'^Unit (\d+): (.+)$', line):
            unit = int(m.group(1)); titles[unit] = m.group(2)
        elif m := re.match(r'^Section ([A-Z]): (.+)$', line):
            sec = (m.group(1), m.group(2))
        elif (m := re.match(r'^[\u2022•]\s*Lesson (\d+): (.+)$', line)) and unit and sec:
            n = int(m.group(1))
            if any(l['cur'] == 'IM' and l['grade'] == '6' and l['unit'] == unit and l['session'] == n for l in lessons):
                continue
            links = []
            blm = f'im6-{unit}-{n}-blm'
            if blm in files:
                links.append({'kind': 'Blackline master', 'file': blm, 'title': m.group(2)})
            for k, label in [('targets', 'Unit learning targets'), ('glance', 'Unit at a glance')]:
                if f'im6-{unit}-{k}' in files:
                    links.append({'kind': label, 'file': f'im6-{unit}-{k}', 'title': titles[unit]})
            lessons.append({
                'cur': 'IM', 'grade': '6', 'unit': unit, 'unitTitle': titles[unit], 'module': 0, 'moduleTitle': sec[1],
                'session': n, 'title': m.group(2), 'std': list(IM6_SECTION_STD.get((unit, sec[0]), [])), 'links': links,
            })

json.dump({'files': files, 'lessons': lessons}, open(OUT, 'w'), indent=1)
by = {}
for l in lessons:
    by[(l['cur'], l['grade'])] = by.get((l['cur'], l['grade']), 0) + 1
print(len(lessons), 'lessons', by, 'no standards:', sum(1 for l in lessons if not l['std']))
