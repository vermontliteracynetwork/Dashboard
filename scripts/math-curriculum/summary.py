"""Write the concept order as Markdown (for review and the PDF)."""
import json, sys
d = json.load(open(sys.argv[1]))
L = d['lessons']
out = ['# Concept order draft', '']
for hi, h in enumerate(d['directory'], 1):
    out.append(f"## {hi}. {h['title']}")
    for t in h['topics']:
        ids = t['lessons'] + [i for s in t['strategies'] for i in s['lessons']]
        if not ids:
            continue
        srcs = {}
        for i in ids:
            k = 'B_INT' if L[i]['grade'] == 'INT' else f"{L[i]['c']}_G{L[i]['grade']}"
            srcs[k] = srcs.get(k, 0) + 1
        out.append(f"- **{t['title']}** ({', '.join(t['std'])}): {len(ids)} lessons ({', '.join(f'{k} {v}' for k, v in sorted(srcs.items()))})")
        for s in t['strategies']:
            out.append(f"  - Strategy: {s['title']}: {len(s['lessons'])}")
        sample = ids[:3] + ids[-2:] if len(ids) > 5 else ids
        out.append('  - e.g. ' + '; '.join(f"{L[i]['code']} {L[i]['title']}" for i in sample))
    out.append('')
print('\n'.join(out))
