"""Download Table S1 of Abduraimov et al. 2023 (Plants 12:2950, CC BY 4.0) and dump its cells.

The file is taken from the Europe PMC supplementary-files web service, falling back to the
publisher. Nothing is scraped from a web page. Output: out/raw/* (the files as received)
and out/s1-rows.tsv (one line per table row or text line, cells separated by tabs).
"""
import io, json, os, re, subprocess, sys, urllib.request, zipfile
from xml.etree import ElementTree as ET

UA = 'DiNuPharm-curation/0.1 (https://github.com/yolchiyevhusan15-ai/DiNuPharm)'
SOURCES = [
    'https://www.ebi.ac.uk/europepmc/webservices/rest/PMC10458710/supplementaryFiles?includeInlineImage=false',
    'https://www.mdpi.com/article/10.3390/plants12162950/s1',
]
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=90) as r:
        return r.read(), r.headers.get('Content-Type', ''), r.geturl()


def docx_rows(data):
    root = ET.fromstring(zipfile.ZipFile(io.BytesIO(data)).read('word/document.xml'))
    rows = []
    body = root.find(W + 'body')
    for el in body:
        if el.tag == W + 'tbl':
            for tr in el.iter(W + 'tr'):
                cells = []
                for tc in tr.findall(W + 'tc'):
                    paras = [''.join(t.text or '' for t in p.iter(W + 't')) for p in tc.iter(W + 'p')]
                    cells.append(' / '.join(x.strip() for x in paras if x.strip()))
                rows.append(cells)
        elif el.tag == W + 'p':
            text = ''.join(t.text or '' for t in el.iter(W + 't')).strip()
            if text:
                rows.append(['#TEXT', text])
    return rows


def xlsx_rows(data):
    z = zipfile.ZipFile(io.BytesIO(data))
    ns = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall(ns + 'si'):
            shared.append(''.join(t.text or '' for t in si.iter(ns + 't')))
    rows = []
    for name in sorted(n for n in z.namelist() if n.startswith('xl/worksheets/sheet')):
        rows.append(['#SHEET', name])
        for row in ET.fromstring(z.read(name)).iter(ns + 'row'):
            cells = []
            for c in row.findall(ns + 'c'):
                v = c.find(ns + 'v')
                inline = c.find(ns + 'is')
                if c.get('t') == 's' and v is not None:
                    cells.append(shared[int(v.text)])
                elif inline is not None:
                    cells.append(''.join(t.text or '' for t in inline.iter(ns + 't')))
                else:
                    cells.append(v.text if v is not None else '')
            rows.append(cells)
    return rows


def pdf_rows(path):
    text = subprocess.run(['pdftotext', '-layout', path, '-'], capture_output=True, text=True).stdout
    return [['#PDF', line] for line in text.splitlines() if line.strip()]


def rows_of(name, data, path):
    low = name.lower()
    if low.endswith('.docx'):
        return docx_rows(data)
    if low.endswith('.xlsx'):
        return xlsx_rows(data)
    if low.endswith('.pdf'):
        return pdf_rows(path)
    if low.endswith(('.csv', '.txt', '.tsv')):
        return [[line] for line in data.decode('utf-8', 'replace').splitlines()]
    return [['#UNREAD', name, str(len(data))]]


def main():
    os.makedirs('out/raw', exist_ok=True)
    log = []
    files = {}
    for url in SOURCES:
        try:
            data, ctype, final = get(url)
        except Exception as e:  # noqa: BLE001
            log.append({'url': url, 'error': f'{type(e).__name__}: {e}'})
            continue
        log.append({'url': url, 'final': final, 'type': ctype, 'bytes': len(data), 'magic': data[:8].hex()})
        if data[:2] == b'PK' and b'word/document.xml' not in data and b'xl/workbook.xml' not in data:
            z = zipfile.ZipFile(io.BytesIO(data))
            for n in z.namelist():
                if not n.endswith('/'):
                    files[os.path.basename(n)] = z.read(n)
        elif data[:2] == b'PK':
            files['table-s1.docx' if b'word/document.xml' in data else 'table-s1.xlsx'] = data
        elif data[:4] == b'%PDF':
            files['table-s1.pdf'] = data
        else:
            files['unknown.bin'] = data
        if files:
            break
    out = []
    for name, data in files.items():
        path = os.path.join('out/raw', name)
        with open(path, 'wb') as f:
            f.write(data)
        out.append(['#FILE', name, str(len(data))])
        try:
            out.extend(rows_of(name, data, path))
        except Exception as e:  # noqa: BLE001
            out.append(['#ERROR', name, f'{type(e).__name__}: {e}'])
    with open('out/s1-rows.tsv', 'w', encoding='utf-8') as f:
        for r in out:
            f.write('\t'.join(re.sub(r'\s+', ' ', c).strip() for c in r) + '\n')
    # Two small probes so the next step knows the exact shape of the GBIF answers.
    probes = {}
    for key, url in {
        'match': 'https://api.gbif.org/v1/species/match?kingdom=Plantae&name=Glycyrrhiza%20glabra',
        'facet': 'https://api.gbif.org/v1/occurrence/search?country=UZ&taxonKey=2965732&limit=0&facet=gadmLevel1Gid&facetLimit=30',
        'gadm': 'https://api.gbif.org/v1/geocode/gadm/UZB/subdivisions',
        'vern': 'https://api.gbif.org/v1/species/2965732/vernacularNames?limit=200',
    }.items():
        try:
            probes[key] = json.loads(get(url)[0])
        except Exception as e:  # noqa: BLE001
            probes[key] = {'error': f'{type(e).__name__}: {e}'}
    if isinstance(probes.get('vern'), dict) and 'results' in probes['vern']:
        probes['vern']['results'] = [v for v in probes['vern']['results'] if v.get('language') in ('eng', 'rus', 'uzb')][:12]
    with open('out/probe.json', 'w', encoding='utf-8') as f:
        json.dump({'log': log, 'probes': probes}, f, ensure_ascii=False, indent=1)
    print(json.dumps(log, indent=1))
    print('rows', len(out))
    return 0 if files else 1


if __name__ == '__main__':
    sys.exit(main())
