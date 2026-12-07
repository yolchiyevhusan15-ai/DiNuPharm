"""Build the species checklist from Table S1 of Abduraimov et al. 2023 and the GBIF API.

Input:  scripts/checklist/source/table-s1.txt (see the README beside it)
Output: out/checklist.json

For every printed name the GBIF Backbone Taxonomy is asked for a match (species/match).
Names are grouped by the accepted species GBIF resolves them to, so a synonym or a
subspecies never becomes a second species. For each species GBIF is then asked how many
occurrence records it holds for Uzbekistan and in which regions (GADM level 1).

Nothing is inferred: a name GBIF cannot match confidently stays as printed and is marked
as not verified. Uses, compounds and effects are not part of this file.
"""
import datetime, json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = 'DiNuPharm-curation/0.1 (https://github.com/yolchiyevhusan15-ai/DiNuPharm)'
API = 'https://api.gbif.org/v1'
# Cyrillic letters that look like Latin ones and slipped into the printed table.
HOMOGLYPHS = str.maketrans('АВСЕНКМОРТХаеорсух', 'ABCEHKMOPTXaeopcyx')
GADM_TO_ISO = {
    'UZB.1_1': 'UZ-AN', 'UZB.2_1': 'UZ-BU', 'UZB.3_1': 'UZ-FA', 'UZB.4_1': 'UZ-JI', 'UZB.5_1': 'UZ-QR',
    'UZB.6_1': 'UZ-QA', 'UZB.7_1': 'UZ-XO', 'UZB.8_1': 'UZ-NG', 'UZB.9_1': 'UZ-NW', 'UZB.10_1': 'UZ-SA',
    'UZB.11_1': 'UZ-SI', 'UZB.12_1': 'UZ-SU', 'UZB.13_1': 'UZ-TK', 'UZB.14_1': 'UZ-TO',
}


def get(path, **params):
    url = f'{API}{path}' + ('?' + urllib.parse.urlencode(params) if params else '')
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read())
        except Exception as e:  # noqa: BLE001
            if attempt == 3:
                return {'error': f'{type(e).__name__}: {e}'}
            time.sleep(2 + 3 * attempt)


def parse_rows(path):
    """Returns [(number, family as printed, name as printed)]."""
    out, family, pending = [], None, None
    for raw in open(path, encoding='utf-8'):
        s = ' '.join(raw.split()).translate(HOMOGLYPHS)
        if not s or s.startswith('Table S1') or s.startswith('№') or re.fullmatch(r'\d+', s):
            continue
        m = re.match(r'^(\d+)\.\s*(.*)$', s)
        num, rest = (int(m.group(1)), m.group(2).strip()) if m else (None, s)
        first = rest.split(' ')[0].rstrip('.') if rest else ''
        if re.fullmatch(r'[A-Z]{5,}', first):
            family = first.capitalize()
            if num is not None:
                pending = num
            continue
        if num is None:
            if pending is not None:
                out.append([pending, family, rest])
                pending = None
            elif out:
                out[-1][2] += ' ' + rest  # an author citation wrapped onto the next line
        elif rest:
            out.append([num, family, rest])
        else:
            pending = num
    return out


def clean(name):
    name = re.sub(r'\s+', ' ', name).strip()
    name = re.sub(r'\b(subsp|var|f)\.(?=\S)', r'\1. ', name)
    parts = name.split(' ')
    if len(parts) > 1 and re.fullmatch(r'[A-Z][a-z-]+', parts[1]) and not parts[1].endswith('.'):
        # "Bassia Pilosa": an epithet printed with a capital letter
        nxt = parts[2] if len(parts) > 2 else ''
        if not nxt or nxt.startswith('(') or re.match(r'[A-Z]', nxt):
            parts[1] = parts[1].lower()
    return ' '.join(parts)


def binomial(name):
    m = re.match(r'^([A-Z][a-z-]+) ([a-z×-]+)', name)
    return f'{m.group(1)} {m.group(2)}' if m else name


def match(name):
    r = get('/species/match', kingdom='Plantae', name=name)
    if r.get('matchType') in (None, 'NONE', 'HIGHERRANK') or 'error' in r:
        r2 = get('/species/match', kingdom='Plantae', name=binomial(name))
        if r2.get('matchType') not in (None, 'NONE', 'HIGHERRANK'):
            r2['_matchedOn'] = 'binomial'
            return r2
    return r


def merge_same_name(taxa):
    """GBIF can hold one species under two author citations (an accepted and a doubtful
    entry). They are one species: keep the accepted entry and move the printed names to it."""
    by_name = {}
    for t in taxa:
        by_name.setdefault(t['name'], []).append(t)
    out = []
    for group in by_name.values():
        group.sort(key=lambda t: (t['taxon_status'] != 'ACCEPTED', -(t['uz_records'] or 0)))
        keep = group[0]
        for other in group[1:]:
            keep['printed'].extend(other['printed'])
        out.append(keep)
    return sorted(out, key=lambda t: t['name'] or '')


def main():
    if len(sys.argv) == 3 and sys.argv[1] == '--remerge':
        with open(sys.argv[2], encoding='utf-8') as f:
            data = json.load(f)
        data['taxa'] = merge_same_name(data['taxa'])
        with open(sys.argv[2], 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        print('species', len(data['taxa']))
        return 0
    os.makedirs('out', exist_ok=True)
    rows = parse_rows(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'source', 'table-s1.txt'))
    names = [(n, fam, clean(name)) for n, fam, name in rows]
    print('printed names', len(names), 'families', len({f for _, f, _ in names}))
    with ThreadPoolExecutor(4) as pool:
        matches = list(pool.map(lambda x: match(x[2]), names))

    groups, unmatched = {}, []
    for (num, fam, name), m in zip(names, matches):
        ok = m.get('matchType') in ('EXACT', 'FUZZY') and m.get('speciesKey') and m.get('kingdom') == 'Plantae'
        entry = {'no': num, 'printed': name, 'family_printed': fam}
        if not ok:
            unmatched.append({**entry, 'gbif': {k: m.get(k) for k in ('matchType', 'status', 'confidence', 'scientificName', 'rank', 'error') if m.get(k) is not None}})
            continue
        g = groups.setdefault(m['speciesKey'], {'key': m['speciesKey'], 'names': [], 'm': m})
        g['names'].append({**entry, 'match': m['matchType'], 'status': m.get('status'), 'confidence': m.get('confidence'),
                           'matched_name': m.get('scientificName'), 'rank': m.get('rank'), 'on': m.get('_matchedOn', 'full name')})

    keys = list(groups)
    with ThreadPoolExecutor(4) as pool:
        species = list(pool.map(lambda k: get(f'/species/{k}'), keys))
        occ = list(pool.map(lambda k: get('/occurrence/search', country='UZ', taxonKey=k, limit=0, facet='gadmLevel1Gid', facetLimit=40), keys))

    taxa = []
    for k, sp, oc in zip(keys, species, occ):
        g = groups[k]
        m = g['m']
        regions = {}
        for f in oc.get('facets', []):
            for c in f.get('counts', []):
                if c['name'] in GADM_TO_ISO:
                    regions[GADM_TO_ISO[c['name']]] = c['count']
        best = max(g['names'], key=lambda n: (n['match'] == 'EXACT', n['confidence'] or 0))
        taxa.append({
            'key': k,
            'name': sp.get('canonicalName') or m.get('species'),
            'author': sp.get('authorship') or None,
            'taxon_status': sp.get('taxonomicStatus'),
            'family': sp.get('family') or m.get('family'),
            'genus': sp.get('genus') or m.get('genus'),
            'order': sp.get('order') or m.get('order'),
            'class': sp.get('class') or m.get('class'),
            'match': best['match'],
            'confidence': best['confidence'],
            'uz_records': oc.get('count') if 'error' not in oc else None,
            'regions': regions,
            'printed': g['names'],
        })
    taxa = merge_same_name(taxa)
    out = {
        'source': {'id': 'abduraimov-2023', 'doi': '10.3390/plants12162950', 'table': 'Table S1', 'license': 'CC BY 4.0',
                   'file': 'Europe PMC supplementary files, PMC10458710'},
        'taxonomy': 'GBIF Backbone Taxonomy, species/match and species/{key} of api.gbif.org v1',
        'occurrences': 'GBIF occurrence search, country=UZ, facet gadmLevel1Gid',
        'built': datetime.date.today().isoformat(),
        'printed_names': len(names),
        'taxa': taxa,
        'unmatched': unmatched,
    }
    with open('out/checklist.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    exact = sum(1 for t in taxa if t['match'] == 'EXACT')
    print('species', len(taxa), 'exact', exact, 'fuzzy', len(taxa) - exact, 'unmatched', len(unmatched),
          'with UZ records', sum(1 for t in taxa if t['uz_records']), 'errors', sum(1 for t in taxa if t['uz_records'] is None))
    return 0


if __name__ == '__main__':
    sys.exit(main())
