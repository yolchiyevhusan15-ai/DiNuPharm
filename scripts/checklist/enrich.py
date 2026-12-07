"""Gather, for every species of the checklist, what public databases hold about it.

Input:  out/checklist.json (from build_checklist.py) or src/data/checklist/abduraimov-2023.json
Output: out/enrichment.json  - one entry per GBIF species key, shipped with the app
        out/abstracts.json   - abstracts of open-access reviews, for curators only (not shipped)

Sources, all through their public APIs (no web page is scraped):
- GBIF species API, distributions from the World Checklist of Vascular Plants (WCVP, Kew)
  and vernacular names
- Wikidata SPARQL endpoint: common names and LOTUS natural-product occurrences (P703)
- Europe PMC REST API: publication counts and the most-cited review
- ClinicalTrials.gov API v2: registered studies naming the species as an intervention

Counts are what each service returned on the build date. Nothing here is a finding: the
app shows these values as database records to be curated, never as evidence of an effect.
"""
import datetime, json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = 'DiNuPharm-curation/0.1 (https://github.com/yolchiyevhusan15-ai/DiNuPharm)'
EPMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search'


TIMES = {}


def get(url, data=None, headers=None, tries=4, timeout=45):
    last = None
    host = urllib.parse.urlparse(url).netloc
    for attempt in range(tries):
        t0 = time.time()
        try:
            req = urllib.request.Request(url, data=data, headers={'User-Agent': UA, 'Accept': 'application/json', **(headers or {})})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                out = json.loads(r.read())
            TIMES.setdefault(host, []).append(time.time() - t0)
            return out
        except Exception as e:  # noqa: BLE001
            TIMES.setdefault(host + ' (failed)', []).append(time.time() - t0)
            last = f'{type(e).__name__}: {e}'
            time.sleep(2 + 3 * attempt)
    return {'error': last}


def wcvp(key):
    """WCVP rows for Uzbekistan (TDWG level 3 code UZB) among the GBIF distributions."""
    rows, offset = [], 0
    while True:
        d = get(f'https://api.gbif.org/v1/species/{key}/distributions?limit=500&offset={offset}')
        if 'error' in d:
            return {'error': d['error']}
        rows += d.get('results', [])
        if d.get('endOfRecords', True) or offset > 3000:
            break
        offset += 500
    w = [r for r in rows if 'World Checklist of Vascular Plants' in str(r.get('source'))]
    uz = [r for r in w if str(r.get('locationId', '')).upper() == 'TDWG:UZB']
    col = [r for r in rows if r.get('source') == 'Catalogue of Life' and 'Uzbekistan' in str(r.get('locality', ''))]
    status = None
    if w:
        if not uz:
            status = 'not_listed'
        else:
            means = {str(r.get('establishmentMeans') or '').upper() for r in uz}
            absent = {str(r.get('status') or '').upper() for r in uz} & {'ABSENT', 'EXCLUDED'}
            status = 'absent' if absent else 'introduced' if means & {'INTRODUCED', 'NATURALISED', 'INVASIVE'} else 'native'
    return {
        'status': status,
        'wcvp_rows': len(w),
        'uz_rows': [{k: r.get(k) for k in ('locationId', 'establishmentMeans', 'status', 'threatStatus', 'source', 'sourceTaxonKey')} for r in uz],
        'col_uz': col[0].get('locality')[:400] if col else None,
    }


def vernacular(key):
    d = get(f'https://api.gbif.org/v1/species/{key}/vernacularNames?limit=300')
    out = {}
    for r in d.get('results', []):
        lang = r.get('language')
        if lang in ('uzb', 'rus', 'eng'):
            out.setdefault(lang, [])
            n = r.get('vernacularName', '').strip()
            if n and n not in out[lang]:
                out[lang].append(n)
    return {k: v[:6] for k, v in out.items()}


def epmc_count(query):
    d = get(f'{EPMC}?{urllib.parse.urlencode({"query": query, "format": "json", "pageSize": 1, "resultType": "idlist"})}')
    return d.get('hitCount') if 'error' not in d else None


def epmc(name):
    """Three Europe PMC calls: all papers (with the most-cited one), papers that also name
    Uzbekistan, and the most-cited open-access review (with its abstract, for curators)."""
    q = f'TITLE_ABS:"{name}"'
    search = lambda query, rt: get(f'{EPMC}?{urllib.parse.urlencode({"query": query, "format": "json", "pageSize": 1, "resultType": rt})}')
    top = search(q + ' sort_cited:y', 'lite')
    uz = search(f'{q} AND (Uzbekistan OR Uzbek)', 'idlist')
    oa = search(q + ' AND PUB_TYPE:review AND OPEN_ACCESS:y sort_cited:y', 'core')
    pick = lambda r: r and {
        'pmid': r.get('pmid'),
        'pmcid': r.get('pmcid'),
        'doi': r.get('doi'),
        'title': r.get('title'),
        'authors': r.get('authorString'),
        'journal': r.get('journalTitle') or (r.get('journalInfo') or {}).get('journal', {}).get('title'),
        'year': r.get('pubYear'),
        'cited': r.get('citedByCount'),
        'type': r.get('pubType'),
        'license': r.get('license'),
    }
    t = (top.get('resultList', {}).get('result') or [None])[0]
    o = (oa.get('resultList', {}).get('result') or [None])[0]
    return (
        {
            'total': top.get('hitCount'),
            'uzbekistan': uz.get('hitCount'),
            'oa_reviews': oa.get('hitCount'),
            'most_cited': pick(t),
            'oa_review': pick(o),
        },
        (o or {}).get('abstractText'),
    )


def ctgov(name):
    d = get('https://clinicaltrials.gov/api/v2/studies?' + urllib.parse.urlencode({'query.intr': f'"{name}"', 'countTotal': 'true', 'pageSize': 5, 'fields': 'NCTId,BriefTitle,Phase,OverallStatus,StartDate'}))
    if 'error' in d:
        return None
    studies = []
    for s in d.get('studies', []):
        p = s.get('protocolSection', {})
        studies.append({
            'nct': p.get('identificationModule', {}).get('nctId'),
            'title': p.get('identificationModule', {}).get('briefTitle'),
            'phase': (p.get('designModule', {}).get('phases') or [None])[0],
            'status': p.get('statusModule', {}).get('overallStatus'),
            'start': (p.get('statusModule', {}).get('startDateStruct') or {}).get('date'),
        })
    return {'total': d.get('totalCount', 0), 'studies': studies}


def sparql(query):
    d = get('https://query.wikidata.org/sparql', data=urllib.parse.urlencode({'query': query}).encode(),
            headers={'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/sparql-results+json'}, timeout=120)
    return d.get('results', {}).get('bindings', []) if 'error' not in d else None


def wikidata(keys):
    out = {}
    for i in range(0, len(keys), 60):
        chunk = ' '.join(f'"{k}"' for k in keys[i:i + 60])
        names = sparql(f'''SELECT ?key ?item ?lang ?name WHERE {{
          VALUES ?key {{ {chunk} }} ?item wdt:P846 ?key.
          {{ ?item wdt:P1843 ?name. BIND(LANG(?name) AS ?lang) FILTER(?lang IN ("uz","ru","en")) }}
          UNION {{ ?item rdfs:label ?name. BIND(CONCAT("label-", LANG(?name)) AS ?lang) FILTER(LANG(?name) IN ("uz","ru")) }}
        }}''')
        lotus = sparql(f'''SELECT ?key ?item (COUNT(DISTINCT ?compound) AS ?n) (COUNT(DISTINCT ?ref) AS ?refs) WHERE {{
          VALUES ?key {{ {chunk} }} ?item wdt:P846 ?key.
          OPTIONAL {{ ?compound p:P703 ?st. ?st ps:P703 ?item. OPTIONAL {{ ?st prov:wasDerivedFrom/pr:P248 ?ref }} }}
        }} GROUP BY ?key ?item''')
        for b in names or []:
            e = out.setdefault(b['key']['value'], {'qid': b['item']['value'].rsplit('/', 1)[-1], 'names': {}})
            e['names'].setdefault(b['lang']['value'], [])
            if b['name']['value'] not in e['names'][b['lang']['value']]:
                e['names'][b['lang']['value']].append(b['name']['value'])
        for b in lotus or []:
            e = out.setdefault(b['key']['value'], {'qid': b['item']['value'].rsplit('/', 1)[-1], 'names': {}})
            e['lotus_compounds'] = int(b['n']['value'])
            e['lotus_references'] = int(b['refs']['value'])
        if names is None or lotus is None:
            for k in keys[i:i + 60]:
                out.setdefault(str(k), {}).setdefault('error', 'Wikidata query failed')
        time.sleep(2)
    return out


def main():
    args = sys.argv[1:]
    part, parts = 0, 1
    if args[:1] == ['--part']:
        part, parts, args = int(args[1]), int(args[3]), args[4:]
    src = 'out/checklist.json' if os.path.exists('out/checklist.json') else 'src/data/checklist/abduraimov-2023.json'
    taxa = json.load(open(src, encoding='utf-8'))['taxa']
    if args:
        taxa = [t for t in taxa if t['name'] in set(args)]
    taxa = [t for i, t in enumerate(taxa) if i % parts == part]
    print('species', len(taxa), 'part', part, 'of', parts, 'from', src, flush=True)

    def one(t):
        e, abstract = epmc(t['name'])
        return t['key'], {'wcvp': wcvp(t['key']), 'vernacular': vernacular(t['key']), 'epmc': e, 'ctgov': ctgov(t['name'])}, abstract

    entries, abstracts = {}, {}
    done = 0
    with ThreadPoolExecutor(3) as pool:
        for key, entry, abstract in pool.map(one, taxa):
            entries[str(key)] = entry
            if abstract:
                abstracts[str(key)] = abstract
            done += 1
            if done % 25 == 0:
                print('done', done, flush=True)
    wd = wikidata([t['key'] for t in taxa])
    for k, e in entries.items():
        e['wikidata'] = wd.get(k)

    os.makedirs('out', exist_ok=True)
    json.dump({'built': datetime.date.today().isoformat(), 'species': entries}, open(f'out/enrichment-part-{part}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    json.dump(abstracts, open(f'out/abstracts-part-{part}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    s = list(entries.values())
    print('wcvp', {x: sum(1 for e in s if (e['wcvp'] or {}).get('status') == x) for x in ('native', 'introduced', 'not_listed', 'absent', None)})
    print('lotus>0', sum(1 for e in s if (e.get('wikidata') or {}).get('lotus_compounds')), 'epmc>0', sum(1 for e in s if (e['epmc'].get('total') or 0) > 0),
          'ctgov>0', sum(1 for e in s if (e['ctgov'] or {}).get('total')), 'oa abstracts', len(abstracts),
          'errors', sum(1 for e in s if 'error' in (e['wcvp'] or {}) or e['epmc'].get('total') is None or e['epmc'].get('uzbekistan') is None or e['ctgov'] is None))
    for host, ts in sorted(TIMES.items()):
        print(f'{host}: {len(ts)} calls, mean {sum(ts) / len(ts):.1f}s, max {max(ts):.1f}s')
    return 0


def merge():
    """Joins the parts into out/enrichment.json and out/abstracts.json."""
    import glob
    species, abstracts, built = {}, {}, None
    for f in sorted(glob.glob('parts/**/enrichment-part-*.json', recursive=True)):
        d = json.load(open(f, encoding='utf-8'))
        species.update(d['species'])
        built = d['built']
    for f in sorted(glob.glob('parts/**/abstracts-part-*.json', recursive=True)):
        abstracts.update(json.load(open(f, encoding='utf-8')))
    os.makedirs('out', exist_ok=True)
    json.dump({'built': built, 'sources': SOURCES, 'species': species}, open('out/enrichment.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(abstracts, open('out/abstracts.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('merged', len(species), 'species,', len(abstracts), 'abstracts')


SOURCES = {
    'wcvp': 'World Checklist of Vascular Plants (Royal Botanic Gardens, Kew), distributions read through the GBIF species API',
    'wikidata': 'Wikidata SPARQL endpoint: common names (P1843 and labels) and LOTUS natural-product occurrences (P703)',
    'epmc': 'Europe PMC REST API, search of titles and abstracts for the accepted name',
    'ctgov': 'ClinicalTrials.gov API v2, search of interventions for the accepted name',
}


if __name__ == '__main__':
    sys.exit(merge() if sys.argv[1:] == ['--merge'] else main())
