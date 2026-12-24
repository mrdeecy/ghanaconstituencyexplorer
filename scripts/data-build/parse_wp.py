"""Parse Wikipedia 'List of parliamentary constituencies of Ghana' wikitext into
region -> district -> constituencies. Usage: python -I parse_wp.py wp_const.json out.json"""
import json, re, sys

src, out = sys.argv[1], sys.argv[2]
t = json.load(open(src, encoding='utf-8'))['parse']['wikitext']['*']
t = t.split('==Defunct')[0]


def clean(cell):
    cell = re.sub(r'<ref[^>]*/>', '', cell)
    cell = re.sub(r'<ref.*?</ref>', '', cell, flags=re.S)
    cell = re.sub(r'\{\{.*?\}\}', '', cell)
    cell = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', cell)
    cell = re.sub(r'\[https?://\S+\s+([^\]]*)\]', r'\1', cell)
    cell = re.sub(r"'''?|<[^>]+>", '', cell)
    return re.sub(r'\s+', ' ', cell).strip()


def span(cell):
    m = re.match(r'\s*rowspan\s*=\s*"?(\d+)"?\s*\|(.*)', cell, re.S)
    return (int(m.group(1)), m.group(2)) if m else (1, cell)


regions = []
sections = re.split(r'^==(\[\[[^=]*\]\])==\s*$', t, flags=re.M)
for i in range(1, len(sections), 2):
    name = clean(sections[i]).replace(' Region', '').replace(', Ghana', '')
    body = sections[i + 1]
    tbl = body[body.find('{|'):body.find('|}', body.find('{|'))]
    rows = tbl.split('\n|-')
    header = None
    districts = []
    pending = []  # list of [remaining, value] for spanned cols
    for row in rows:
        row = row.strip()
        if row.startswith('!'):
            header = [clean(h) for h in re.split(r'!!|\n!', row.lstrip('!'))]
            continue
        if not row.startswith('|') or row.startswith('|}') or row.startswith('{|'):
            continue
        cells = re.split(r'\|\||\n\|', row[1:])
        # rebuild full row with spanned cells
        full = []
        ci = 0
        ncols = len(header)
        for col in range(ncols):
            if col < len(pending) and pending[col] and pending[col][0] > 0:
                full.append(pending[col][1]); pending[col][0] -= 1
                continue
            if ci < len(cells):
                n, v = span(cells[ci]); ci += 1
                v = clean(v)
                while len(pending) <= col: pending.append(None)
                pending[col] = [n - 1, v] if n > 1 else None
                full.append(v)
            else:
                full.append('')
        d, cap, con = full[0], full[1], full[2]
        if not districts or districts[-1]['name'] != d:
            districts.append({'name': d, 'capital': cap, 'constituencies': []})
        for c in re.split(r'\s*<br\s*/?>\s*|\n', con):
            c = clean(c)
            if c and c not in districts[-1]['constituencies']:
                districts[-1]['constituencies'].append(c)
    regions.append({'name': name, 'mmdas': districts})

json.dump({'regions': regions}, open(out, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
tot_c = sum(len(m['constituencies']) for r in regions for m in r['mmdas'])
tot_d = sum(len(r['mmdas']) for r in regions)
for r in regions:
    print(f"{r['name']:15} mmdas={len(r['mmdas']):3} const={sum(len(m['constituencies']) for m in r['mmdas'])}")
print('TOTAL mmdas', tot_d, 'constituencies', tot_c)
