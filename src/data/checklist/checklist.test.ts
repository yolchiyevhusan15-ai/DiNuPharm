import { describe, expect, it } from 'vitest'
import { CONTENT_UZ } from '../../locales/content.uz'
import { seedDataset } from '../seed'
import { CHECKLIST_ORIGIN_NOTE, CHECKLIST_PRINTED_NAMES, CHECKLIST_SOURCE_ID, mergeChecklist, WCVP_NOTE, WCVP_SOURCE_ID } from './index'

const curated = seedDataset.plants
const merged = mergeChecklist(curated)
const added = merged.filter((p) => p.checklist?.only)

describe('species checklist', () => {
  it('keeps every curated record as it is and adds the checklist species after them', () => {
    expect(merged.slice(0, curated.length).map((p) => p.id)).toEqual(curated.map((p) => p.id))
    for (const p of curated) {
      const copy = { ...merged.find((m) => m.id === p.id)! }
      const key = copy.checklist?.gbif_key ?? null
      delete copy.checklist
      delete copy.db
      // the only field a curated record may gain is a GBIF key it did not have
      expect(copy).toEqual({ ...p, gbif_key: p.gbif_key ?? key })
    }
    expect(added.length).toBe(merged.length - curated.length)
    expect(added.length).toBeGreaterThan(400)
  })

  it('never counts a species twice: ids, accepted names and GBIF keys are unique', () => {
    expect(new Set(merged.map((p) => p.id)).size).toBe(merged.length)
    expect(new Set(merged.map((p) => p.latin_name.toLowerCase())).size).toBe(merged.length)
    const keys = merged.map((p) => p.gbif_key).filter(Boolean)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('accounts for every printed name once, as a species or as a synonym of one', () => {
    const printed = merged.flatMap((p) => p.checklist?.printed_names ?? [])
    expect(printed.length).toBe(CHECKLIST_PRINTED_NAMES)
    expect(new Set(printed).size).toBe(printed.length)
    // fewer species than printed names: synonyms and subspecies were merged, not counted
    expect(merged.filter((p) => p.checklist).length).toBeLessThanOrEqual(CHECKLIST_PRINTED_NAMES)
  })

  it('attaches nothing the checklist does not say', () => {
    expect(seedDataset.sources.some((s) => s.id === CHECKLIST_SOURCE_ID)).toBe(true)
    expect(seedDataset.sources.some((s) => s.id === WCVP_SOURCE_ID)).toBe(true)
    for (const note of [CHECKLIST_ORIGIN_NOTE, ...Object.values(WCVP_NOTE)]) expect(note in CONTENT_UZ, note).toBe(true)
    for (const p of added) {
      // native or introduced only where WCVP says so; otherwise uncertain
      if (p.origin_status === 'uncertain') expect(p.origin_source_id).toBe(CHECKLIST_SOURCE_ID)
      else {
        expect(['native', 'introduced']).toContain(p.origin_status)
        expect(p.db?.wcvp).toBe(p.origin_status)
        expect(p.origin_source_id).toBe(WCVP_SOURCE_ID)
      }
      // a common name is filled only from a named database, and never repeats the Latin name
      expect(p.en_name).toBeNull()
      for (const l of ['uz', 'ru'] as const) {
        const name = p[`${l}_name`]
        if (name) {
          expect(p.db?.names[l]?.name).toBe(name)
          expect(name.toLowerCase()).not.toBe(p.latin_name.toLowerCase())
        }
      }
      if (p.ru_name) expect(p.ru_name).toMatch(/[А-Яа-яЁё]/)
      expect(p.verification_status).toBe('unverified')
      expect([p.description, p.habitat, p.life_form, p.native_range, p.conservation_status, p.powo_id]).toEqual(Array(6).fill(null))
      expect(p.parts_used).toEqual([])
      expect(p.latin_name).toMatch(/^[A-Z][a-z-]+ [a-z×-]+$/)
      if (p.checklist!.match === 'NONE') expect(p.gbif_key).toBeNull()
      else expect(p.gbif_key).toBeGreaterThan(0)
    }
  })

  it('reports GBIF regions only with ISO codes of Uzbekistan', () => {
    for (const p of merged) for (const r of Object.keys(p.checklist?.gbif_regions ?? {})) expect(r).toMatch(/^UZ-[A-Z]{2}$/)
  })
})
