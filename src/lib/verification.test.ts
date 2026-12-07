import { describe, expect, it } from 'vitest'
import { mergeChecklist } from '../data/checklist'
import { seedDataset } from '../data/seed'
import { buildIndex } from './data'
import { deriveGaps } from './gaps'
import { databaseStats, plantVerification, VERIFICATION_STEPS } from './verification'

const data = { ...seedDataset, plants: mergeChecklist(seedDataset.plants) }
const index = buildIndex(data)
const v = (id: string) => plantVerification(index.plant.get(id)!, index)

describe('verification statements', () => {
  it('grants a statement only when a record supports it', () => {
    const licorice = v('glycyrrhiza-glabra')
    expect(licorice.taxonomy.ok && licorice.occurrence.ok && licorice.phytochemistry.ok).toBe(true)
    // no source read so far confirms that this species grows in Uzbekistan
    expect(v('aconitum-leucostomum').occurrence.ok).toBe(false)
    expect(v('aconitum-leucostomum').phytochemistry.ok).toBe(true)
  })

  it('never gives a checklist species more than the checklist says', () => {
    for (const p of data.plants.filter((x) => x.checklist?.only)) {
      const s = plantVerification(p, index)
      expect(s.experimental.ok || s.clinical.ok).toBe(false)
      // chemistry only from LOTUS records that carry references
      expect(s.phytochemistry.ok).toBe((p.db?.lotus?.compounds ?? 0) > 0 && (p.db?.lotus?.references ?? 0) > 0)
      expect(s.occurrence.ok && s.traditional.ok).toBe(true)
      expect(s.taxonomy.ok).toBe(p.checklist!.match === 'EXACT' && p.checklist!.taxon_status === 'ACCEPTED')
    }
  })

  it('counts the statistics from the records', () => {
    const s = databaseStats(data.plants, index)
    expect(s.total).toBe(data.plants.length)
    expect(s.curated + s.checklistOnly).toBe(s.total)
    expect(s.curated).toBe(seedDataset.plants.length)
    for (const step of VERIFICATION_STEPS) expect(s.steps[step]).toBe(data.plants.filter((p) => plantVerification(p, index)[step].ok).length)
    expect(s.steps.clinical).toBeLessThan(s.steps.experimental + s.steps.traditional)
    expect(s.awaiting).toBeGreaterThanOrEqual(s.checklistOnly)
  })

  it('reports the uncurated checklist species as one gap, not one per species', () => {
    const gaps = deriveGaps(data, index)
    expect(gaps.filter((g) => g.id === 'checklist-uncurated').length).toBe(1)
    expect(gaps.some((g) => g.plant?.checklist?.only)).toBe(false)
  })
})
