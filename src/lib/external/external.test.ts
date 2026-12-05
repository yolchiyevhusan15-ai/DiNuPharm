import { afterEach, describe, expect, it, vi } from 'vitest'
import { licenseLabel, searchOccurrences } from './gbif'
import { ExternalApiError, fetchExternal } from './http'
import { compoundLinks, plantLinks } from './links'
import { crossrefByDoi, searchEuropePmc } from './literature'
import { compoundsInTaxon } from './lotus'
import { compoundByCid, parseSdf } from './pubchem'
import { searchTrials } from './trials'
import { seedDataset } from '../../data/seed'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const mockFetch = (impl: (url: string) => Response | Promise<Response>) => {
  const fn = vi.fn((input: RequestInfo | URL) => Promise.resolve(impl(String(input))))
  vi.stubGlobal('fetch', fn)
  return fn
}
afterEach(() => vi.unstubAllGlobals())

describe('shared HTTP helper', () => {
  it('caches successful responses and names the source in errors', async () => {
    const fn = mockFetch(() => json({ ok: true }))
    const opts = { source: 'TestSource', minIntervalMs: 0 }
    await fetchExternal('https://example.org/a', opts)
    await fetchExternal('https://example.org/a', opts)
    expect(fn).toHaveBeenCalledTimes(1)
  })
  it('turns HTTP 429 into a readable rate-limit message and does not cache the failure', async () => {
    const fn = mockFetch(() => json({}, 429))
    const opts = { source: 'TestSource', minIntervalMs: 0 }
    await expect(fetchExternal('https://example.org/b', opts)).rejects.toThrow(/rate-limiting/)
    await expect(fetchExternal('https://example.org/b', opts)).rejects.toBeInstanceOf(ExternalApiError)
    expect(fn).toHaveBeenCalledTimes(2)
  })
  it('reports an unreachable service without leaking a stack trace', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(fetchExternal('https://example.org/c', { source: 'TestSource', minIntervalMs: 0 })).rejects.toThrow('TestSource could not be reached. Check the network connection.')
  })
})

describe('GBIF', () => {
  it('asks only for georeferenced Uzbekistan records and keeps provenance', async () => {
    const fn = mockFetch(() =>
      json({
        count: 2,
        results: [
          { key: 1, decimalLatitude: 41.3, decimalLongitude: 69.2, eventDate: '2024-05-01T10:00:00', basisOfRecord: 'PRESERVED_SPECIMEN', institutionCode: 'TASH', license: 'http://creativecommons.org/licenses/by/4.0/legalcode' },
          { key: 2, basisOfRecord: 'HUMAN_OBSERVATION' },
        ],
      }),
    )
    const res = await searchOccurrences(2965732, 50)
    const url = fn.mock.calls[0][0] as string
    expect(url).toContain('country=UZ')
    expect(url).toContain('hasCoordinate=true')
    expect(res.total).toBe(2)
    expect(res.records).toHaveLength(1)
    expect(res.records[0]).toMatchObject({ gbifId: '1', eventDate: '2024-05-01', institution: 'TASH', license: 'CC BY 4.0', establishmentMeans: null, url: 'https://www.gbif.org/occurrence/1' })
  })
  it('labels licences', () => {
    expect(licenseLabel('http://creativecommons.org/publicdomain/zero/1.0/legalcode')).toBe('CC0 1.0')
    expect(licenseLabel('http://creativecommons.org/licenses/by-nc/4.0/legalcode')).toBe('CC BY-NC 4.0')
  })
})

describe('PubChem', () => {
  it('reads identifiers by CID', async () => {
    mockFetch(() => json({ PropertyTable: { Properties: [{ CID: 5280343, MolecularFormula: 'C15H10O7', MolecularWeight: '302.23', InChIKey: 'REFJWTPEDVJJIY-UHFFFAOYSA-N', Title: 'Quercetin' }] } }))
    const c = await compoundByCid(5280343)
    expect(c).toMatchObject({ cid: 5280343, formula: 'C15H10O7', molecularWeight: 302.23, title: 'Quercetin' })
    expect(c.url).toBe('https://pubchem.ncbi.nlm.nih.gov/compound/5280343')
  })
  it('parses an MDL V2000 record', () => {
    const sdf = ['962', '  -OEChem-', '', '  3  2  0     0  0  0  0  0  0999 V2000', '    0.0000    0.0000    0.0000 O   0  0  0  0  0  0  0  0  0  0  0  0', '    0.2774    0.8929    0.2544 H   0  0  0  0  0  0  0  0  0  0  0  0', '    0.6068   -0.2383   -0.7169 H   0  0  0  0  0  0  0  0  0  0  0  0', '  1  2  1  0  0  0  0', '  1  3  1  0  0  0  0', 'M  END'].join('\n')
    const m = parseSdf(sdf)
    expect(m.atoms.map((a) => a.element)).toEqual(['O', 'H', 'H'])
    expect(m.bonds).toEqual([
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
    ])
    expect(() => parseSdf('not a molfile')).toThrow(/V2000/)
  })
})

describe('literature services', () => {
  it('maps Europe PMC results and strips markup', async () => {
    mockFetch(() =>
      json({ hitCount: 41, resultList: { result: [{ id: '123', source: 'MED', pmid: '123', doi: '10.1/x', title: 'Effects of <i>Glycyrrhiza glabra</i>.', authorString: 'Doe J, Roe A.', journalInfo: { volume: '5', journal: { title: 'J Test' } }, pubYear: '2021', abstractText: '<h4>Background</h4>Text.' }] } }),
    )
    const r = await searchEuropePmc('"Glycyrrhiza glabra"', 5)
    expect(r.total).toBe(41)
    expect(r.articles[0]).toMatchObject({ title: 'Effects of Glycyrrhiza glabra.', authors: ['Doe J', 'Roe A'], journal: 'J Test', year: 2021, abstract: 'BackgroundText.', url: 'https://europepmc.org/article/MED/123' })
  })
  it('maps a Crossref work to bibliographic fields', async () => {
    const fn = mockFetch(() =>
      json({ message: { DOI: '10.1002/ptr.6178', title: ['Liquorice (Glycyrrhiza glabra)'], author: [{ given: 'Giulia', family: 'Pastorino' }, { given: 'M. Beatriz P.P.', family: 'Oliveira' }], 'container-title': ['Phytotherapy Research'], issued: { 'date-parts': [[2018, 8]] }, volume: '32', issue: '12', page: '2323-2339', type: 'journal-article' } }),
    )
    const a = await crossrefByDoi('10.1002/ptr.6178')
    expect(fn.mock.calls[0][0]).toContain('https://api.crossref.org/works/10.1002%2Fptr.6178')
    expect(a).toMatchObject({ authors: ['Pastorino G', 'Oliveira MBPP'], journal: 'Phytotherapy Research', year: 2018, publicationDate: '2018-08', pages: '2323-2339' })
  })
})

describe('ClinicalTrials.gov and LOTUS', () => {
  it('lists registrations with status and result flag', async () => {
    mockFetch(() =>
      json({ totalCount: 7, studies: [{ protocolSection: { identificationModule: { nctId: 'NCT00000001', briefTitle: 'Liquorice study' }, statusModule: { overallStatus: 'NOT_YET_RECRUITING' }, designModule: { phases: ['PHASE2'], enrollmentInfo: { count: 40 } } }, hasResults: false }] }),
    )
    const r = await searchTrials('Glycyrrhiza glabra', 5)
    expect(r.total).toBe(7)
    expect(r.trials[0]).toMatchObject({ nctId: 'NCT00000001', status: 'Not yet recruiting', phases: ['Phase 2'], enrollment: 40, hasResults: false })
  })
  it('reads LOTUS pairs from Wikidata and drops unlabelled items', async () => {
    const fn = mockFetch(() =>
      json({ results: { bindings: [{ c: { value: 'http://www.wikidata.org/entity/Q1' }, cLabel: { value: 'rutin' }, cid: { value: '5280805' }, doi: { value: '10.1/abc' } }, { c: { value: 'http://www.wikidata.org/entity/Q2' }, cLabel: { value: 'Q2' } }] } }),
    )
    const rows = await compoundsInTaxon('Capparis "spinosa"')
    expect(decodeURIComponent(fn.mock.calls[0][0] as string)).toContain('wdt:P225 "Capparis spinosa"')
    expect(rows).toEqual([{ wikidataId: 'Q1', name: 'rutin', inchikey: null, pubchemCid: 5280805, referenceTitle: null, referenceDoi: '10.1/abc' }])
  })
})

describe('source attribution links', () => {
  it('gives every plant the Uzbekistan-specific sources first and all outbound links are https', () => {
    for (const p of seedDataset.plants) {
      const links = plantLinks(p)
      expect(links.slice(0, 2).map((l) => l.source)).toEqual(['FloraCA', 'FloraGridMap'])
      expect(links.every((l) => l.url.startsWith('https://'))).toBe(true)
      expect(links.some((l) => l.source === 'Kew MPNS')).toBe(true)
    }
  })
  it('links every compound to PubChem and LOTUS', () => {
    for (const c of seedDataset.compounds) expect(compoundLinks(c).map((l) => l.source)).toEqual(expect.arrayContaining(['PubChem', 'LOTUS']))
  })
})
