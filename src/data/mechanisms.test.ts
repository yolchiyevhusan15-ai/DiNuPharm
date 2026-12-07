import { describe, expect, it } from 'vitest'
import { buildIndex } from '../lib/data'
import { CONTENT_UZ } from '../locales/content.uz'
import { UZ } from '../locales/uz'
import { MECHANISMS } from './mechanisms'
import { seedDataset } from './seed'

const index = buildIndex(seedDataset)

describe('mechanisms', () => {
  it('rest on a published finding that states a mechanism', () => {
    expect(new Set(MECHANISMS.map((m) => m.id)).size).toBe(MECHANISMS.length)
    for (const m of MECHANISMS) {
      const claim = index.claim.get(m.claim_id)
      expect(claim?.mechanism, m.id).toBeTruthy()
      expect(index.plant.has(m.plant_id), m.id).toBe(true)
      for (const c of m.compound_ids) expect(index.compound.has(c), `${m.id}: ${c}`).toBe(true)
      for (const s of m.stages) if (s.claim) expect(index.claim.has(s.claim), `${m.id}: ${s.claim}`).toBe(true)
    }
  })

  it('call a mechanism established only when the finding is an observation, not a review', () => {
    for (const m of MECHANISMS) {
      const level = index.claim.get(m.claim_id)!.evidence_level
      if (m.certainty === 'established') expect(['in_vitro', 'animal', 'clinical_trial', 'systematic_review'], m.id).toContain(level)
      else expect(m.stages.some((s) => s.withCompound.startsWith('Proposed')), m.id).toBe(true)
    }
  })

  it('have an Uzbek version of every text', () => {
    const texts = MECHANISMS.flatMap((m) => [m.title, m.target, m.target_type, m.scope, m.action, ...m.stages.flatMap((s) => [s.title, s.normal, s.withCompound])])
    expect([...new Set(texts)].filter((t) => !(t in CONTENT_UZ) && !(t in UZ))).toEqual([])
  })
})
