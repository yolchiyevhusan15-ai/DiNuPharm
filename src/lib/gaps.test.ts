import { describe, expect, it } from 'vitest'
import { searchAll } from '../components/layout/GlobalSearch'
import { seedDataset } from '../data/seed'
import { buildIndex } from './data'
import { compoundMaturity, deriveGaps, plantMaturity } from './gaps'
import type { Dataset } from './types'

const published: Dataset = Object.fromEntries(
  Object.entries(seedDataset).map(([k, rows]) => [k, (rows as { status: string }[]).filter((r) => r.status === 'published')]),
) as unknown as Dataset
const index = buildIndex(published)

describe('evidence maturity and gap detection', () => {
  it('counts claims of a plant together with those of its compounds', () => {
    const p = index.plant.get('glycyrrhiza-glabra')!
    const m = plantMaturity(p, index)
    const own = index.claimsOfPlant.get(p.id)?.length ?? 0
    expect(m.total).toBeGreaterThan(own)
    expect(m.hasHuman).toBe(true)
    expect(m.hasSafety).toBe(true)
  })

  it('reports ADME stages only when a record exists', () => {
    const m = compoundMaturity(index.compound.get('glycyrrhizin')!, index)
    expect(m.admePhases).toContain('absorption')
    expect(m.admePhases).not.toContain('distribution')
  })

  it('flags the uncertain origin of Hypericum perforatum and missing numeric PK data', () => {
    const gaps = deriveGaps(published, index)
    expect(gaps.some((g) => g.id === 'origin-hypericum-perforatum')).toBe(true)
    expect(gaps.some((g) => g.id === 'adme-values-glycyrrhizin')).toBe(true)
    expect(new Set(gaps.map((g) => g.id)).size).toBe(gaps.length)
  })

  it('does not report a gap for something that is recorded', () => {
    const gaps = deriveGaps(published, index)
    expect(gaps.some((g) => g.id === 'safety-none-glycyrrhiza-glabra')).toBe(false)
  })
})

describe('global search', () => {
  it('finds a plant by its Uzbek name, ignoring apostrophe variants and case', () => {
    expect(searchAll(published, 'shirinmiya')[0]).toMatchObject({ kind: 'plant', id: 'glycyrrhiza-glabra' })
  })
  it('finds a plant by its Russian name and a compound by a synonym', () => {
    expect(searchAll(published, 'солодка')[0]?.id).toBe('glycyrrhiza-glabra')
    expect(searchAll(published, 'galanthamine').some((s) => s.kind === 'compound' && s.id === 'galantamine')).toBe(true)
  })
  it('finds a reference by DOI and returns nothing for very short input', () => {
    const doi = published.sources.find((s) => s.doi)!.doi!
    expect(searchAll(published, doi).some((s) => s.kind === 'reference')).toBe(true)
    expect(searchAll(published, 'a')).toEqual([])
  })
})
