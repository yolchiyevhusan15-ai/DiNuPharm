import { describe, expect, it } from 'vitest'
import { mergeChecklist } from '../data/checklist'
import { seedDataset } from '../data/seed'
import { buildIndex } from './data'
import { researchPriorities } from './priorities'

const data = { ...seedDataset, plants: mergeChecklist(seedDataset.plants) }
const index = buildIndex(data)
const byId = Object.fromEntries(researchPriorities(data.plants, index).map((p) => [p.id, p]))

describe('research priorities', () => {
  it('apply each rule exactly as it is written', () => {
    for (const p of byId['native-understudied'].plants) {
      expect(p.db?.wcvp).toBe('native')
      expect(p.checklist!.gbif_records).toBeGreaterThanOrEqual(20)
      expect(p.db!.papers!.total).toBeLessThan(10)
    }
    for (const p of byId['studied-elsewhere'].plants) {
      expect(p.db!.papers!.total).toBeGreaterThanOrEqual(100)
      expect(p.db!.papers!.uzbekistan).toBe(0)
    }
    for (const p of byId['trials-uncurated'].plants) {
      expect(p.db!.trials!.total).toBeGreaterThan(0)
      expect(index.claimsOfPlant.get(p.id) ?? []).toEqual([])
    }
  })

  it('never lists a curated species as lacking curated pharmacology', () => {
    expect(byId['chemistry-no-pharmacology'].plants.some((p) => p.id === 'glycyrrhiza-glabra')).toBe(false)
    expect(byId['trials-uncurated'].plants.some((p) => p.id === 'glycyrrhiza-glabra')).toBe(false)
  })
})
