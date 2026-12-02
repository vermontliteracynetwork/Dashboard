"""Build the placement item bank (Build Queue 780).

Usage: python3 scripts/math-curriculum/placement-bank.py <scratchpad dir>

Reads the item files written from her pages (<scratchpad>/items/*.json),
crops each picture from the STUDENT version of the page (IM task statement
above "Solution"; Bridges student book, never the answer key), gives each
item a difficulty from the concept order, and writes
src/lib/mathCurriculum/placementBank.json and public/math-placement/*.png.
"""
import glob, json, os, re, subprocess, sys
from html import unescape
sys.path.insert(0, os.path.dirname(__file__))
from taxonomy import HEADERS, PLACEMENT_TOPICS

S = sys.argv[1]
# Build Queue 845: "practice" builds the bigger practice bank for concept assignments from <scratchpad>/items2,
# kept apart from the assessment bank (the assessment never changes when practice questions are added).
PRACTICE = len(sys.argv) > 2 and sys.argv[2] == 'practice'
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
IMG_SUB = 'math-practice' if PRACTICE else 'math-placement'
IMG_DIR = os.path.join(ROOT, 'public', IMG_SUB)
os.makedirs(IMG_DIR, exist_ok=True)

order = [t['id'] for h in HEADERS for t in h['topics']]
info = {t['id']: (t, h) for h in HEADERS for t in h['topics']}
grade_of = {p['id']: p['grade'] for p in PLACEMENT_TOPICS}
topics_out = []
diff_of = {}
for g in (3, 4, 5):
    ids = sorted([t for t in grade_of if grade_of[t] == g], key=order.index)
    for k, t in enumerate(ids):
        diff_of[t] = round(g + 0.9 * (k + 0.5) / len(ids), 3)
        tp, h = info[t]
        topics_out.append({'id': t, 'title': tp['title'], 'header': h['title'], 'grade': g, 'diff': diff_of[t], 'std': tp['std']})


def words_on(pdf, page):
    xml = subprocess.run(['pdftotext', '-bbox-layout', '-f', str(page), '-l', str(page), pdf, '-'], capture_output=True, text=True).stdout
    pm = re.search(r'<page width="([\d.]+)" height="([\d.]+)"', xml)
    W, H = float(pm.group(1)), float(pm.group(2))
    ws = [(unescape(m.group(5)), float(m.group(1)), float(m.group(2)), float(m.group(3)), float(m.group(4)))
          for m in re.finditer(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', xml)]
    return W, H, ws


def norm(w):
    return re.sub(r'[^a-z0-9]', '', w.lower())


def find(ws, phrase, after_y=-1):
    target = [norm(w) for w in phrase.split() if norm(w)][:5]
    if not target:
        return None
    toks = [(norm(w[0]), w) for w in ws]
    for i in range(len(toks)):
        if toks[i][1][2] <= after_y:
            continue
        j, k = i, 0
        while j < len(toks) and k < len(target):
            if not toks[j][0]:
                j += 1; continue
            if toks[j][0] != target[k]:
                break
            j += 1; k += 1
        if k == len(target):
            return toks[i][1]
    return None


def crop(item, out_png):
    if item['c'] == 'IM':
        pdf = os.path.join(S, 'pdf', item['book'] + '.pdf')
    else:
        pdf = os.path.join(S, 'pdf', item['book'].replace('key', '') + '.pdf')
    W, H, ws = words_on(pdf, item['page'])
    box = FIX.get(item['id'], {}).get('box')
    if box:
        # a reviewed crop, as fractions of the page: [left, top, right, bottom]
        x0, y0, x1, y1 = box[0] * W, box[1] * H, box[2] * W, box[3] * H
        CROPS[item['id']] = list(box)
        scale = 150 / 72
        subprocess.run(['pdftoppm', '-f', str(item['page']), '-l', str(item['page']), '-r', '150', '-png', '-singlefile',
                        '-x', str(int(x0 * scale)), '-y', str(int(y0 * scale)), '-W', str(int((x1 - x0) * scale)), '-H', str(int((y1 - y0) * scale)),
                        pdf, out_png[:-4]], check=True)
        return None
    top = find(ws, item.get('cropTop', ''))
    if not top:
        return 'top not found'
    bottom = find(ws, item.get('cropBottom', ''), after_y=top[2] + 2) if item.get('cropBottom') else None
    y0 = max(0, top[2] - 10)
    y1 = (bottom[2] - 4) if bottom else min(H - 40, y0 + 260)
    if y1 - y0 < 30:
        return 'region too small'
    x0, x1 = 30, W - 30
    CROPS[item['id']] = [x0 / W, y0 / H, x1 / W, y1 / H]
    scale = 150 / 72
    subprocess.run(['pdftoppm', '-f', str(item['page']), '-l', str(item['page']), '-r', '150', '-png', '-singlefile',
                    '-x', str(int(x0 * scale)), '-y', str(int(y0 * scale)), '-W', str(int((x1 - x0) * scale)), '-H', str(int((y1 - y0) * scale)),
                    pdf, out_png[:-4]], check=True)
    return None


def label(item):
    b = item['book']
    if item['c'] == 'IM':
        g, u = re.match(r'im(\d)-(\d+)', b).groups()
        return f"IM_G{g} Unit {u} Teacher Guide, practice problem {item.get('problem', '')}".strip(), f'im{g}-{u}-tg'
    g = re.match(r'br(\d)', b).group(1)
    if '-hc' in b:
        return f"B_G{g} Home Connections, page {item['page']}", f'br{g}-hc'
    return f"B_G{g} Student Book, page {item['page']}", f'br{g}-sb'


# Reviewed fixes (scripts/math-curriculum/placement-fixes.json):
# {id: {"box": [l, t, r, b]} | {"drop": "why"} | {"prompt": ..., "answer": ..., ...}}
FIX_PATH = os.path.join(os.path.dirname(__file__), 'placement-fixes.json')
FIX = json.load(open(FIX_PATH)) if os.path.exists(FIX_PATH) else {}
CROPS = {}

items = []
problems = []
seen = set()
if PRACTICE:
    # never the same problem as an assessment question
    for it in json.load(open(os.path.join(ROOT, 'src', 'lib', 'mathCurriculum', 'placementBank.json')))['items']:
        seen.add((it['source']['book'], it['source']['page'], str(it['answer'])))
for f in sorted(glob.glob(os.path.join(S, 'items2' if PRACTICE else 'items', '*.json'))):
    for it in json.load(open(f)):
        fx = FIX.get(it['id'], {})
        if PRACTICE:
            fx = {'box': it['figBox']} if it.get('figBox') else {}
            FIX[it['id']] = fx
            if it.get('kind') == 'text':
                problems.append(f"{it['id']}: typed answer, left out"); continue
            if (it['book'].replace('key', ''), it['page'], str(it['answer'])) in seen and str(it['answer']) not in ('Yes', 'No', 'True', 'False', '<', '>', '='):
                problems.append(f"{it['id']}: looks like an assessment question, left out"); continue
        if fx.get('drop'):
            continue
        it = {**it, **{k: v for k, v in fx.items() if k not in ('box', 'drop')}}
        key = (it['book'], it['page'], re.sub(r'\W', '', it['prompt'].lower()), str(it['answer']))
        if PRACTICE and it.get('needsPicture') and not it.get('figBox'):
            problems.append(f"{it['id']}: needs a picture but has no figure box, left out"); continue
        if key in seen:
            problems.append(f"{it['id']}: same problem as an earlier item, left out"); continue
        seen.add(key)
        t = it['topic']
        if t not in diff_of:
            problems.append(f"{it['id']}: unknown topic {t}"); continue
        lab, file_key = label(it)
        out = {
            'id': it['id'], 'topic': t, 'std': it.get('std', ''), 'diff': diff_of[t],
            'prompt': it['prompt'].strip(), 'kind': it['kind'], 'answer': str(it['answer']).strip(),
            'source': {'c': it['c'], 'label': lab, 'file': file_key, 'page': it['page'], 'book': it['book'].replace('key', '')},
        }
        if it.get('choices'):
            out['choices'] = [str(c) for c in it['choices']]
        if it.get('accept'):
            out['accept'] = [str(a) for a in it['accept']]
        if it.get('needsPicture'):
            png = os.path.join(IMG_DIR, it['id'] + '.png')
            err = crop(it, png)
            if err:
                problems.append(f"{it['id']}: picture {err} ({it.get('cropTop')!r} / {it.get('cropBottom')!r})"); continue
            out['image'] = f"/{IMG_SUB}/{it['id']}.png"
            out['imageAlt'] = f"The picture for this problem from {lab}."
        if out['kind'] == 'mc' and out['answer'] not in out.get('choices', []):
            problems.append(f"{it['id']}: answer not among choices"); continue
        # the check-in only asks for the answer: drop "explain" and "fill in the bubble" lines
        out['prompt'] = re.sub(r'\s*(Explain( or show)? (your|how)[^.?]*[.?]|Show (your|how)[^.?]*[.?]|How do you know\?|Fill in the bubble[^.?]*[.?])', '', out['prompt']).strip()
        if '—' in out['prompt']:
            out['prompt'] = out['prompt'].replace('—', ', ')
        if PRACTICE:
            out['isWord'] = bool(it.get('isWord'))
            if not out['isWord'] and (it.get('short') or '').strip():
                out['prompt'] = it['short'].strip().replace('—', ', ')
        items.append(out)

# small topic difficulty spread so two items of one topic are not identical
dst = os.path.join(ROOT, 'src', 'lib', 'mathCurriculum', 'practiceBank.json' if PRACTICE else 'placementBank.json')
json.dump({'items': items, 'topics': topics_out}, open(dst, 'w'), indent=1)
per = {}
for i in items:
    per[i['topic']] = per.get(i['topic'], 0) + 1
short = [t['id'] for t in topics_out if per.get(t['id'], 0) < 2]
json.dump(CROPS, open(os.path.join(S, 'crops-practice.json' if PRACTICE else 'crops.json'), 'w'))
print('items', len(items), 'topics with <2 items', short)
print('pictures', sum(1 for i in items if 'image' in i))
print('\n'.join(problems) or 'no problems')

# Build Queue 801: every question multiple choice, word problems tagged
import subprocess, sys
if PRACTICE:
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'placement-mc.py'), dst], check=True)
else:
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'placement-mc.py')], check=True)
    subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'placement-figures.py')], check=True)
