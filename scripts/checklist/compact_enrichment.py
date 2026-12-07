"""Reduces out/enrichment.json to the fields the app shows: src/data/checklist/enrichment.json.

Usage: python3 scripts/checklist/compact_enrichment.py <enrichment.json> <checklist.json> <output>

Common names are chosen here: the Wikidata common-name statement (P1843) first, then the
Wikidata label, then GBIF's vernacular names. A name is dropped when it is only the Latin
name again, and a Russian name must be written in Cyrillic. The source of each name is kept.
"""
import json, re, sys

CYR = re.compile('[А-Яа-яЁё]')
# Names seen to be wrong in the source when the file was checked; they are left out.
WRONG = {('Aeluropus lagopoides', 'en', 'mamoncillo')}


def pick(lang, wd, vern, latin, genus):
    names = (wd or {}).get('names', {})
    gbif_lang = {'uz': 'uzb', 'ru': 'rus', 'en': 'eng'}[lang]
    # GBIF's English vernacular names mix many regional sources, and the first is often not
    # the usual name; English names are therefore taken from Wikidata only.
    gbif = (vern or {}).get(gbif_lang) if lang != 'en' else None
    for source, values in (('Wikidata', names.get(lang)), ('Wikidata', names.get(f'label-{lang}')), ('GBIF', gbif)):
        for v in values or []:
            # Wikidata labels may carry a disambiguation in brackets: "Machin (oʻt)"
            v = re.sub(r'\s*\([^)]*\)\s*$', '', v).strip()
            low = v.lower()
            if not v or low == latin.lower() or low.startswith(genus.lower() + ' '):
                continue
            if (latin, lang, low) in WRONG:
                continue
            if lang == 'ru' and not CYR.search(v):
                continue
            if lang != 'ru' and CYR.search(v):
                continue
            return {'name': v[0].upper() + v[1:] if lang != 'en' else v, 'source': source}
    return None


def paper(p, keep):
    if not p:
        return None
    out = {k: p.get(k) for k in keep if p.get(k)}
    if out.get('title'):
        out['title'] = re.sub(r'<[^>]+>', '', out['title']).strip()
    return out


def main(src, checklist, dest):
    data = json.load(open(src, encoding='utf-8'))
    names = {str(t['key']): t['name'] for t in json.load(open(checklist, encoding='utf-8'))['taxa']}
    out = {}
    for key, e in data['species'].items():
        latin = names.get(key)
        if not latin:
            continue
        genus = latin.split(' ')[0]
        wd, ep, ct, w = e.get('wikidata') or {}, e.get('epmc') or {}, e.get('ctgov'), e.get('wcvp') or {}
        entry = {
            'wcvp': w.get('status') if 'error' not in w else None,
            'names': {l: n for l in ('uz', 'ru', 'en') if (n := pick(l, wd, e.get('vernacular'), latin, genus))},
            'wikidata': wd.get('qid'),
            'lotus': None if 'lotus_compounds' not in wd else {'compounds': wd['lotus_compounds'], 'references': wd.get('lotus_references', 0)},
            'papers': None if ep.get('total') is None else {
                'total': ep.get('total'),
                'uzbekistan': ep.get('uzbekistan'),
                'oa_reviews': ep.get('oa_reviews'),
                'most_cited': paper(ep.get('most_cited'), ('title', 'doi', 'pmid', 'year', 'journal', 'cited')),
                'oa_review': paper(ep.get('oa_review'), ('title', 'doi', 'pmid', 'pmcid', 'year', 'journal', 'license')),
            },
            'trials': None if ct is None else {'total': ct.get('total', 0), 'studies': [
                {k: s.get(k) for k in ('nct', 'title', 'phase', 'status') if s.get(k)} for s in ct.get('studies', [])[:3]
            ]},
        }
        out[key] = entry
    json.dump({'built': data.get('built'), 'species': out}, open(dest, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('species', len(out))


if __name__ == '__main__':
    main(*sys.argv[1:4])
