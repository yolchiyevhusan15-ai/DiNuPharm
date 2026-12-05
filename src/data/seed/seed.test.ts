import { describe, expect, it } from 'vitest'
import { TABLES, TABLE_NAMES, type AnyRecord } from '../../lib/types'
import { REGION_BY_ID } from '../regions'
import { seedDataset as seed } from './index'

describe('seed dataset', () => {
  it('holds 10–15 plants as the specification asks', () => {
    expect(seed.plants.length).toBeGreaterThanOrEqual(10)
    expect(seed.plants.length).toBeLessThanOrEqual(15)
  })

  it.each(TABLE_NAMES)('%s: every record passes its schema and ids are unique', (table) => {
    const rows = seed[table] as AnyRecord[]
    expect(rows.length).toBeGreaterThan(0)
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
    for (const r of rows) {
      const res = TABLES[table].safeParse(r)
      expect(res.success, `${table}/${r.id}: ${res.success ? '' : JSON.stringify(res.error.issues)}`).toBe(true)
    }
  })

  const sourceIds = new Set(seed.sources.map((s) => s.id))
  const plantIds = new Set(seed.plants.map((p) => p.id))
  const compoundIds = new Set(seed.compounds.map((c) => c.id))

  it('every claim, link, ADME record and occurrence cites an existing source', () => {
    const cited = [
      ...seed.claims.map((c) => c.source_id),
      ...seed.plant_compounds.map((l) => l.source_id),
      ...seed.adme_records.map((a) => a.source_id),
      ...seed.occurrences.map((o) => o.source_id),
      ...seed.research_questions.flatMap((q) => q.source_ids),
      ...seed.plants.flatMap((p) => [p.origin_source_id, p.description_source_id, p.parts_source_id, p.conservation_source_id, p.habitat_source_id]),
    ].filter((x): x is string => Boolean(x))
    expect(cited.filter((id) => !sourceIds.has(id))).toEqual([])
  })

  it('every reference can be checked: DOI, PMID or URL', () => {
    expect(seed.sources.filter((s) => !s.doi && !s.pmid && !s.url).map((s) => s.id)).toEqual([])
  })

  it('foreign keys point at existing plants and compounds', () => {
    const bad: string[] = []
    for (const l of seed.plant_compounds) if (!plantIds.has(l.plant_id) || !compoundIds.has(l.compound_id)) bad.push(l.id)
    for (const c of seed.claims) if ((c.plant_id && !plantIds.has(c.plant_id)) || (c.compound_id && !compoundIds.has(c.compound_id))) bad.push(c.id)
    for (const a of seed.adme_records) if (!compoundIds.has(a.compound_id)) bad.push(a.id)
    for (const o of seed.occurrences) if (!plantIds.has(o.plant_id)) bad.push(o.id)
    for (const q of seed.research_questions)
      if ((q.plant_id && !plantIds.has(q.plant_id)) || (q.compound_id && !compoundIds.has(q.compound_id))) bad.push(q.id)
    expect(bad).toEqual([])
  })

  it('never stores an unverified number: PK values and concentrations need a source check', () => {
    expect(seed.adme_records.filter((a) => a.value && a.verification_status !== 'source_verified').map((a) => a.id)).toEqual([])
    expect(seed.plant_compounds.filter((l) => l.concentration && l.verification_status !== 'source_verified').map((l) => l.id)).toEqual([])
    expect(seed.adme_records.filter((a) => a.data_type === 'predicted' && !a.finding?.toLowerCase().includes('predict')).map((a) => a.id)).toEqual([])
  })

  it('origin status always has a source unless it is recorded as uncertain', () => {
    expect(seed.plants.filter((p) => p.origin_status !== 'uncertain' && !p.origin_source_id).map((p) => p.id)).toEqual([])
  })

  it('occurrences lie inside Uzbekistan, have a known region and a GBIF link', () => {
    for (const o of seed.occurrences) {
      expect(o.latitude, o.id).toBeGreaterThan(37)
      expect(o.latitude, o.id).toBeLessThan(45.7)
      expect(o.longitude, o.id).toBeGreaterThan(55.9)
      expect(o.longitude, o.id).toBeLessThan(73.2)
      expect(REGION_BY_ID.has(o.region_id ?? ''), o.id).toBe(true)
      expect(o.source_url, o.id).toMatch(/^https:\/\/www\.gbif\.org\/occurrence\/\d+$/)
    }
  })

  it('AI-suggested questions are labelled as hypotheses and never marked as verified', () => {
    for (const q of seed.research_questions.filter((x) => x.origin === 'ai_hypothesis')) expect(q.verification_status, q.id).toBe('unverified')
  })
})
