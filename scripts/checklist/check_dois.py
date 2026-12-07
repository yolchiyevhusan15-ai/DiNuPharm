"""Looks up every DOI cited in src/data/seed/sources.ts in the Crossref REST API and writes
out/doi-check.json with the registered title, journal, year and any update notices
(corrections, retractions), so that each citation can be compared with its record."""
import json, os, re, time, urllib.parse, urllib.request

UA = 'DiNuPharm-curation/0.1 (https://github.com/yolchiyevhusan15-ai/DiNuPharm)'
out = {}
DOIS = sorted(set(re.findall(r"doi: '([^']+)'", open('src/data/seed/sources.ts', encoding='utf-8').read())))
for doi in DOIS:
    url = 'https://api.crossref.org/works/' + urllib.parse.quote(doi)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
                m = json.loads(r.read())['message']
            out[doi] = {
                'title': (m.get('title') or [None])[0],
                'journal': (m.get('container-title') or [None])[0],
                'year': ((m.get('issued') or {}).get('date-parts') or [[None]])[0][0],
                'volume': m.get('volume'),
                'issue': m.get('issue'),
                'page': m.get('page') or m.get('article-number'),
                'first_author': ((m.get('author') or [{}])[0]).get('family'),
                'updated_by': [{'type': u.get('type'), 'doi': u.get('DOI')} for u in m.get('updated-by', [])],
            }
            break
        except urllib.error.HTTPError as e:
            out[doi] = {'error': f'HTTP {e.code}'}
            if e.code == 404:
                break
        except Exception as e:  # noqa: BLE001
            out[doi] = {'error': f'{type(e).__name__}: {e}'}
        time.sleep(2 + 3 * attempt)
    time.sleep(0.3)
os.makedirs('out', exist_ok=True)
json.dump(out, open('out/doi-check.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('checked', len(out), 'errors', sum(1 for v in out.values() if 'error' in v))
