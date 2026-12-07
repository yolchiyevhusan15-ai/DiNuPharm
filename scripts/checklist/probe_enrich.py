"""One-off look at the shape of the answers the enrichment step will read."""
import json, os, urllib.parse, urllib.request

UA = 'DiNuPharm-curation/0.1 (https://github.com/yolchiyevhusan15-ai/DiNuPharm)'


def get(url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, headers={'User-Agent': UA, 'Accept': 'application/json', **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except Exception as e:  # noqa: BLE001
        return {'error': f'{type(e).__name__}: {e}'}


out = {}
for name, key in [('Glycyrrhiza glabra', 2965732), ('Lagochilus inebrians', 5608324), ('Datura stramonium', 2928751)]:
    d = get(f'https://api.gbif.org/v1/species/{key}/distributions?limit=300')
    rows = d.get('results', [])
    out[name] = {
        'distribution_total': len(rows),
        'distribution_uz': [r for r in rows if 'zbek' in json.dumps(r) or 'UZB' in json.dumps(r) or r.get('country') == 'UZ'][:6],
        'distribution_sample': rows[:2],
        'distribution_sources': sorted({str(r.get('source')) for r in rows})[:12],
    }
    q = urllib.parse.quote(f'TITLE_ABS:"{name}"')
    e = get(f'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query={q}&format=json&pageSize=1&resultType=lite')
    out[name]['epmc_total'] = e.get('hitCount', e)
    q = urllib.parse.quote(f'TITLE:"{name}" AND PUB_TYPE:review')
    e = get(f'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query={q}%20sort_cited:y&format=json&pageSize=2&resultType=lite')
    out[name]['epmc_reviews'] = {'hitCount': e.get('hitCount'), 'first': (e.get('resultList', {}).get('result') or [None])[0]}
    q = urllib.parse.quote(f'TITLE:"{name}" AND PUB_TYPE:review AND OPEN_ACCESS:y AND (LICENSE:"cc by" OR LICENSE:"cc0")')
    e = get(f'https://www.ebi.ac.uk/europepmc/webservices/rest/search?query={q}%20sort_cited:y&format=json&pageSize=1&resultType=core')
    r = (e.get('resultList', {}).get('result') or [{}])[0]
    out[name]['epmc_oa'] = {'hitCount': e.get('hitCount'), 'keys': sorted(r.keys()), 'license': r.get('license'), 'abstract': (r.get('abstractText') or '')[:300]}
    c = get('https://clinicaltrials.gov/api/v2/studies?' + urllib.parse.urlencode({'query.term': f'"{name}"', 'countTotal': 'true', 'pageSize': 1, 'fields': 'NCTId'}))
    out[name]['ctgov'] = {k: c.get(k) for k in ('totalCount', 'error')}

sparql = 'SELECT ?key (COUNT(DISTINCT ?compound) AS ?n) (COUNT(DISTINCT ?ref) AS ?refs) WHERE { VALUES ?key { "2965732" "5608324" "2928751" } ?taxon wdt:P846 ?key. ?compound p:P703 ?st. ?st ps:P703 ?taxon. OPTIONAL { ?st prov:wasDerivedFrom/pr:P248 ?ref } } GROUP BY ?key'
out['wikidata'] = get('https://query.wikidata.org/sparql', data=urllib.parse.urlencode({'query': sparql}).encode(), headers={'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/sparql-results+json'})
os.makedirs('out', exist_ok=True)
json.dump(out, open('out/probe-enrich.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(out, ensure_ascii=False)[:1500])
