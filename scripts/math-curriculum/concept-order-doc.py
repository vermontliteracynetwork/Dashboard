"""Write docs/math-curriculum/CONCEPT_ORDER.md from the built data (Build Queue 779).

Usage: python3 scripts/math-curriculum/concept-order-doc.py
Then render it to PDF with scripts/math-curriculum/md-to-pdf.cjs.
"""
import json, os

HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, '..', '..')
d = json.load(open(os.path.join(ROOT, 'src', 'lib', 'mathCurriculum', 'data.json')))
L = d['lessons']

out = []
w = out.append
w('# Math Concept Order: Bridges and Illustrative Mathematics')
w('')
w('Beth and Claudia, for the Math Curriculum tab in Academics. December 1, 2026.')
w('')
w('## What this is')
w('')
w(f"Every lesson from Bridges in Mathematics (grades 3 to 5 and the Intervention kit, volumes 1 to 9) and Illustrative Mathematics (grades 3 to 6) in one list, {len(L):,} lessons in all, ordered from the easiest concept to the hardest. Grades are never used to order the list. They only appear inside the resource names (B_G5, IM_G4, B_INT), so you can tell where a page comes from.")
w('')
w('Each concept (header) opens into topics, some topics open into strategies, and each lesson lists its own pages: the teacher lesson, student book pages, teacher masters, home connections, print originals and blackline masters. For now every link opens the full Drive file at the page numbers shown. Pages get cut into their own PDFs later, only for what each student\'s plan needs after the placement assessment.')
w('')
w('## How the order was set')
w('')
w('- **Standards first.** Every Bridges session lists its standards under Skills & Concepts, every IM lesson lists the standards it is "Addressing", and each Intervention volume lists the standards for each module. Each lesson is filed under the topic of its main standard. When a session lists a review standard first (for example a perimeter session that starts with an addition standard), the lesson is filed by what its own title says it teaches.')
w('- **Concepts in learning progression order.** The headers follow the Common Core progressions: number sense and counting, measuring, facts, multi-digit adding and subtracting, story problems, multiplication and division, fractions, area and volume, place value, multi-digit multiplying and dividing, fractions operations, geometry, decimals, and then the 6th grade topics in their own band at the end.')
w('- **Intervention where it fits.** Bridges Intervention sessions sit next to the grade level lessons for the same concept, not in a separate list, so you can step down to a more concrete lesson on the same idea.')
w('- **Inside a topic, easiest first.** Lessons are ordered by the grade of their main standard, then Bridges before IM, then unit and lesson number, so the more concrete lesson usually comes first.')
w('- **Strategies.** When a topic has a named strategy (make ten, arrays, area models and partial products, partial quotients, common denominators), lessons whose titles use that strategy are grouped under it.')
w('')
w('## What Beth and Claudia changed in review')
w('')
w('- Volume moved right after area and perimeter (it needs area and multiplication, not fractions), which also keeps your November and December concepts side by side.')
w('- Multiplication story problems, times as many, factors and patterns now come before the multi-digit multiplying and dividing methods.')
w('- Measuring length moved near the start: the ruler is where the number line comes from, and fractions on a number line build on it.')
w('- Decimals now follow fractions with denominators 10 and 100 (3/10 = 30/100 first), and converting units comes after decimals, because metric conversion uses times 10, 100 and 1,000.')
w('- Order of operations and expressions with whole numbers moved before fractions.')
w('- New topics: what the equal sign means, breaking apart numbers to 10, naming 3D shapes, line plots with fractions, and percent means out of 100.')
w('- Very large topics were split, and story problems are grouped by problem type (adding to and taking from, part and whole, comparing), as the What Works Clearinghouse guide recommends.')
w('- About ten misfiled lessons were fixed (for example perimeter, liquid volume, doubling and standard algorithm sessions).')
w('')
w('## Known gaps')
w('')
w('- **3D shapes and the equal sign.** No lessons in these grades teach them on their own (they are kindergarten and first grade standards). The topics are ready if you add lessons later.')
w('- **Multi-step equations (May and June).** At this level that means multi-step story problems with a letter for the unknown (4.OA.3) and order of operations (5.OA.1). Equations as such are a 6th grade topic (6.EE.7, six IM lessons, shown as a stretch).')
w('- **Percent (February).** Only IM Grade 6 teaches percent (6.RP.3c), so those lessons are a stretch. February leans on tenths, hundredths and decimals.')
w('- **IM Grade 6.** Its teacher guides are only inside zip files in your Drive, so its lessons come from the Grade 6 scope and sequence, with standards set by section. They link to the blackline masters, learning targets and unit at a glance, not to page numbers.')
w('- **IM student pages and practice.** The student task statements, cool downs and practice problem sets are only inside zip files too. Each IM lesson links its section checkpoint and practice problems pages in the unit teacher guide instead.')
w('')
w('## Your Math At A Glance')
w('')
w('The repeated top block for each month is left out, as you said. Each month on the progression bar opens these topics:')
w('')
topic_title = {t['id']: t['title'] for h in d['directory'] for t in h['topics']}
for h in d['directory']:
    for t in h['topics']:
        for s in t['strategies']:
            topic_title[f"{t['id']}/{s['id']}"] = f"{t['title']} ({s['title']} only)"
for m in d['glance']:
    w(f"- **{m['month']}**")
    for it in m['items']:
        w(f"  - {it['title']}: {'; '.join(topic_title.get(x, x) for x in it['topics'])}")
w('')
w('## The concept order')
w('')
band = ''
n = 0
for h in d['directory']:
    topics = [t for t in h['topics'] if t['lessons'] or t['strategies']]
    if not topics:
        continue
    if h.get('band') and h['band'] != band:
        band = h['band']
        w(f'### {band}')
        w('')
    n += 1
    w(f"**{n}. {h['title']}**")
    w('')
    for t in topics:
        ids = [i for s in t['strategies'] for i in s['lessons']] + t['lessons']
        srcs = {}
        for i in ids:
            k = 'B_INT' if L[i]['grade'] == 'INT' else f"{L[i]['c']}_G{L[i]['grade']}"
            srcs[k] = srcs.get(k, 0) + 1
        w(f"- {t['title']} ({', '.join(t['std'])}): {len(ids)} lessons, {', '.join(f'{k} {v}' for k, v in sorted(srcs.items()))}")
        for s in t['strategies']:
            w(f"  - Strategy: {s['title']}, {len(s['lessons'])} lessons")
    w('')
w('## Sources')
w('')
w('- What Works Clearinghouse, *Assisting Students Struggling with Mathematics: Intervention in the Elementary Grades* (Fuchs et al., 2021): systematic instruction, math language, concrete and semi-concrete representations, number lines, word problems taught by type, timed fluency practice. https://ies.ed.gov/ncee/WWC/Docs/PracticeGuide/WWC2021006-Math-PG.pdf')
w('- Progressions for the Common Core State Standards in Mathematics (University of Arizona Institute for Mathematics and Education). https://webnew.ped.state.nm.us/wp-content/uploads/2025/04/Progressions-for-the-Common-Core-State-Standards-Math_05.23-version.pdf')
w('- The Bridges and Illustrative Mathematics scope and sequences and teacher guides in your Drive folders.')
w('')
text = '\n'.join(out)
assert '—' not in text, 'no em dashes'
open(os.path.join(ROOT, 'docs', 'math-curriculum', 'CONCEPT_ORDER.md'), 'w').write(text)
print('wrote', len(text), 'chars')
