"""Build app data files.
python -I build_data.py <wp_parsed.json> <hdx_admin1.geojson> <hdx_admin2.geojson> <outdir>
Writes ghana.json, regions_raw.geojson, districts_raw.geojson (unsimplified) to outdir."""
import json, re, sys, difflib

wp_path, a1_path, a2_path, outdir = sys.argv[1:5]
wp = json.load(open(wp_path, encoding='utf-8'))
a1 = json.load(open(a1_path, encoding='utf-8'))
a2 = json.load(open(a2_path, encoding='utf-8'))

REGION_INFO = {  # name -> (capital)
    'Ahafo': 'Goaso', 'Ashanti': 'Kumasi', 'Bono': 'Sunyani', 'Bono East': 'Techiman',
    'Central': 'Cape Coast', 'Eastern': 'Koforidua', 'Greater Accra': 'Accra',
    'North East': 'Nalerigu', 'Northern': 'Tamale', 'Oti': 'Dambai', 'Savannah': 'Damongo',
    'Upper East': 'Bolgatanga', 'Upper West': 'Wa', 'Volta': 'Ho', 'Western': 'Sekondi-Takoradi',
    'Western North': 'Sefwi Wiawso',
}
HDX_REGION = {'Northern East': 'North East'}

# --- Corrections to the Wikipedia data (verified against EC naming) ---
CONST_RENAME = {
    'Damango': 'Damongo', 'Evalue Gwira': 'Evalue Ajomoro Gwira', 'Ayawaso West': 'Ayawaso West Wuogon',
    'Dade Kotopon': 'La Dadekotopon', 'Bortianor-Ngleshie-Amanfrom': 'Bortianor-Ngleshie-Amanfro',
    'New Edubease': 'New Edubiase', 'Akwapim South': 'Akuapem South', 'Akropong': 'Akuapem North',
    'Twifo-Atii Morkwaa': 'Twifo-Atti Morkwa', 'Juabeso': 'Juaboso',
}
MMDA_RENAME = {
    'Dormaa East District': 'Dormaa East', 'Nsawam Adoagyire Municipal': 'Nsawam Adoagyiri Municipal', 'Suhum Municipal District': 'Suhum Municipal',
    'Adaklu District': 'Adaklu', 'Guan District': 'Guan', 'Akrofuom': 'Adansi Akrofuom',
}
# 2026 audit (MoFEP budgets, Wikipedia/Wikidata): Wikipedia's list swaps the Ekumfi and Gomoa West
# capitals, and names old seats for Ga North (now Ofankor) and Ahafo Ano South East (Adugyama).
CAPITAL_FIX = {'Tease, Ghana': 'Tease', 'Kuntanse': 'Kuntanase', 'Apam': 'Essarkyir', 'Esakyir': 'Apam',
               'Amomole': 'Ofankor', 'Dwinyame / Adugyama': 'Adugyama'}
# Wikipedia swaps these two Ashanti rows: Effiduase-Asokore is Sekyere East (Effiduase);
# Afigya Sekyere East is Sekyere South (Agona).
SWAP_FIX = {'Sekyere East': ['Effiduase-Asokore'], 'Sekyere South': ['Afigya Sekyere East']}

# MMDA (after rename) -> HDX adm2_name, when normalisation is not enough
# HDX keeps the 2008-2012 names in Sekyere: its "Sekyere Afram Plains" is today's Sekyere Kumawu
# (Kumawu inside), and "Sekyere Afram Plains North" is today's Sekyere Afram Plains (Drobonso inside).
ALIAS = {
    'Sekyere South': 'Afigya Sekyere', 'Sekyere Kumawu': 'Sekyere Afram Plains',
    'Sekyere Afram Plains': 'Sekyere Afram Plains North',
    'Kwabre East Municipal': 'Kwabre', 'Atwima Nwabiagya Municipal': 'Atwima Nwabiagya South',
    'Dormaa Central Municipal': 'Dormaa Municipal', 'Abura Asebu Kwamankese': 'Abura',
    'Asikuma Odoben Brakwa': 'Asikuma', 'Assin Central Municipal': 'Assin Fosu',
    'Komenda-Edina-Eguafo-Abirem Municipal': 'Komenda Edna Eguafo',
    'Twifo/Heman/Lower Denkyira': 'Twifo Lower Denkyira', 'Akuapim North Municipal': 'Akwapem North',
    'Akuapim South': 'Akwapem South', 'Akyemansa': 'Akyem Mansa', 'Asene Manso Akroso': 'Asene Akroso Manso',
    'Lower Manya Krobo Municipal': 'Lower Manya', 'Upper Manya Krobo': 'Upper Manya',
    'Accra Metropolitan Assembly': 'Accra Metropolis', 'Shai Osudoku': 'Shai Osu Doku',
    'Tamale Metropolitan': 'Tamale North Sub Metro', 'Tatale Sanguli': 'Tatale',
    'East Mamprusi Municipal': 'Mamprusi East', 'Bunkpurugu Nyankpanduri': 'Bunkpurugu Nakpanduri',
    'Central Gonja': 'Gonja Central', 'Sawla-Tuna-Kalba': 'Sawla', 'Bolgatanga East': 'Bolga East',
    'Kassena Nankana Municipal': 'Kasena Nankana East', 'Kassena Nankana West': 'Kasena Nankana West',
    'Daffiama Bussie Issa': 'Daffiama Bussie', 'Prestea-Huni Valley Municipal': 'Prestea',
    'Sekondi Takoradi Metropolitan': 'Sekondi Takoradi Metropolis', 'Amenfi Central': 'Wassa Amenfi Central',
    'Amenfi West Municipal': 'Wassa Amenfi West', 'Bibiani Anhwiaso Bekwai Municipal': 'Sefwi Bibiani-Anhwiaso Bekwai',
    'Gushegu Municipal': 'Gushiegu', 'Kumbungu': 'Kumbumgu', 'Sagnarigu Municipal': 'Sagnerigu',
    'Juaboso': 'Juabeso', 'Ajumako Enyan Essiam': 'Ajumako-Enyan-Esiam', 'Twifo Atti Morkwa': 'Twifo Ati-Morkwa',
    'Ejura Sekyedumase Municipal': 'Ejura Sekye Dumase',
    'Nsawam Adoagyiri Municipal': 'Nsawam Adoagyiri', 'Ayawaso West Wuogon Municipal Assembly': 'Ayawaso West',
}
NO_POLYGON = {'Guan'}  # created 2021; not in HDX boundaries

STOP = r'\b(municipal|metropolitan|metropolis|metro|district|assembly)\b'


def norm(s):
    s = re.sub(STOP, '', s.lower())
    return re.sub(r'[^a-z]', '', s)


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def mtype(name):
    if 'Metropolitan' in name: return 'Metropolitan'
    if 'Municipal' in name: return 'Municipal'
    return 'District'


def display(name):
    return re.sub(r'\s+Assembly$', '', name)


hdx_by_region = {}
for f in a2['features']:
    p = f['properties']
    r = HDX_REGION.get(p['adm1_name'], p['adm1_name'])
    hdx_by_region.setdefault(r, {})[p['adm2_name']] = f

out_regions, district_feats, problems = [], [], []
for r in wp['regions']:
    rname = r['name']
    rid = slug(rname)
    hdx = dict(hdx_by_region[rname])
    mmdas = []
    for m in r['mmdas']:
        name = display(MMDA_RENAME.get(m['name'], m['name']))
        cons = [CONST_RENAME.get(c, c) for c in m['constituencies']]
        if name in SWAP_FIX: cons = SWAP_FIX[name]
        cap = CAPITAL_FIX.get(m['capital'], m['capital'])
        mid = slug(name.replace(' Municipal', '').replace(' Metropolitan', ''))
        # match polygon
        key = ALIAS.get(m['name']) or ALIAS.get(name)
        feat = None
        if key and key in hdx:
            feat = hdx.pop(key)
        else:
            for hn in list(hdx):
                if norm(hn) == norm(name):
                    feat = hdx.pop(hn); break
        if feat is None and name not in NO_POLYGON:
            guess = difflib.get_close_matches(name, list(hdx), 1, 0.5)
            problems.append(f'{rname}: no polygon for {name!r} (closest: {guess})')
        if feat is not None:
            district_feats.append({'type': 'Feature', 'geometry': feat['geometry'],
                                   'properties': {'id': mid, 'region': rid, 'name': name,
                                                  'hdx_name': feat['properties']['adm2_name']}})
        mmdas.append({'id': mid, 'name': name, 'type': mtype(name), 'capital': cap,
                      'constituencies': cons, 'hasShape': feat is not None})
    for left in hdx:
        problems.append(f'{rname}: unmatched HDX polygon {left!r}')
    mmdas.sort(key=lambda x: x['name'])
    out_regions.append({'id': rid, 'name': rname, 'capital': REGION_INFO[rname], 'mmdas': mmdas})

# HDX gives Awutu Senya East a detached coastal piece around Senya Beraku, which is in
# Awutu Senya West (Senya Urban Council). Move that piece whole; no boundary is redrawn.
_by_id = {f['properties']['id']: f for f in district_feats}
_ase, _asw = _by_id.get('awutu-senya-east'), _by_id.get('awutu-senya-west')
if _ase and _asw and _ase['geometry']['type'] == 'MultiPolygon':
    parts = _ase['geometry']['coordinates']
    coast = [p for p in parts if max(c[1] for c in p[0]) < 5.45]
    if len(coast) == 1:
        rest = [p for p in parts if p is not coast[0]]
        _ase['geometry'] = {'type': 'Polygon', 'coordinates': rest[0]} if len(rest) == 1 else {'type': 'MultiPolygon', 'coordinates': rest}
        g = _asw['geometry']
        _asw['geometry'] = {'type': 'MultiPolygon', 'coordinates': ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']) + coast}

region_feats = []
for f in a1['features']:
    n = HDX_REGION.get(f['properties']['adm1_name'], f['properties']['adm1_name'])
    region_feats.append({'type': 'Feature', 'geometry': f['geometry'],
                         'properties': {'id': slug(n), 'name': n}})

meta = {'title': 'Ghana: Regions, MMDAs and Parliamentary Constituencies',
        'sources': ['Electoral Commission of Ghana constituency list (2024 general election, 276 seats)',
                    'Wikipedia: List of parliamentary constituencies of Ghana',
                    'OCHA HDX cod-ab-gha administrative boundaries'],
        'notes': ['Guan District (Oti, created 2021) has no boundary polygon in the source data.']}
json.dump({'meta': meta, 'regions': out_regions}, open(f'{outdir}/ghana.json', 'w', encoding='utf-8'),
          indent=1, ensure_ascii=False)
json.dump({'type': 'FeatureCollection', 'features': region_feats}, open(f'{outdir}/regions_raw.geojson', 'w'))
json.dump({'type': 'FeatureCollection', 'features': district_feats}, open(f'{outdir}/districts_raw.geojson', 'w'))
print('\n'.join(problems) or 'all matched')
print('districts with shapes:', len(district_feats))
