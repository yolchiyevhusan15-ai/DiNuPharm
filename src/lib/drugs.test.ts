import { describe, expect, it } from 'vitest'
import { seedDataset } from '../data/seed'
import { buildIndex } from './data'
import { allDrugs, knowledgeMap, MEDICAL_USE, summariseDrug } from './drugs'

const index = buildIndex(seedDataset)
const drug = (id: string) => summariseDrug(index.compound.get(id)!, seedDataset, index)

describe('medicine summaries', () => {
  it('calls a compound a medicine only when a sourced "Medical use" finding exists', () => {
    for (const d of allDrugs(seedDataset, index)) {
      const claims = index.claimsOfCompound.get(d.compound.id) ?? []
      expect(d.stage === 'medicine').toBe(claims.some((c) => c.category === MEDICAL_USE))
      if (d.stage !== 'studied') expect(d.use?.source_id).toBeTruthy()
    }
    expect(drug('galantamine').stage).toBe('medicine')
    expect(drug('lappaconitine').stage).toBe('medicine')
    expect(drug('ecdysterone').stage).toBe('investigational')
    expect(drug('glycyrrhizin').stage).toBe('studied')
  })

  it('marks a plant-level finding as such instead of attributing it to the compound', () => {
    const hyperforin = drug('hyperforin')
    expect(index.claimsOfCompound.get('hyperforin')?.some((c) => c.domain === 'pharmacology') ?? false).toBe(false)
    expect(hyperforin.usePlant?.id).toBe('hypericum-perforatum')
    expect(hyperforin.use?.plant_id).toBe('hypericum-perforatum')
    expect(drug('galantamine').usePlant).toBeNull()
  })

  it('takes key pharmacokinetic values from the records, preferring human data', () => {
    const facts = drug('hyperforin').pkFacts
    expect(facts.map((f) => f.parameter)).toEqual(['Cmax', 'Tmax', 'Half-life'])
    for (const f of facts) expect(f.record.species).toBe('Human')
    expect(drug('lappaconitine').pkFacts).toEqual([])
  })

  it('lists medicines first and covers every compound once', () => {
    const all = allDrugs(seedDataset, index)
    expect(all.length).toBe(seedDataset.compounds.length)
    const stages = all.map((d) => d.stage)
    expect(stages.indexOf('studied')).toBeGreaterThan(stages.lastIndexOf('medicine'))
  })

  it('reports as missing only what the database does not hold', () => {
    const rows = knowledgeMap(seedDataset, index)
    const lappaconitine = rows.find((r) => r.drug.compound.id === 'lappaconitine')!
    expect(lappaconitine.cells.sourcePlant).toBe(true)
    expect(lappaconitine.cells.humanPk).toBe(false)
    expect(lappaconitine.cells.content).toBe(false)
    const galantamine = rows.find((r) => r.drug.compound.id === 'galantamine')!
    expect(galantamine.cells.humanPk).toBe(true)
    expect(galantamine.cells.pkValues).toBe(true)
    for (const r of rows) expect(r.missing).toBe(Object.values(r.cells).filter((v) => !v).length)
  })
})
