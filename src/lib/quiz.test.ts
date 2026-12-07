import { describe, expect, it } from 'vitest'
import { mergeChecklist } from '../data/checklist'
import { seedDataset } from '../data/seed'
import { buildIndex } from './data'
import { buildQuestions, emptyProgress, LEVELS, record, score, session, TOPICS, weakTopics } from './quiz'

const data = { ...seedDataset, plants: mergeChecklist(seedDataset.plants) }
const index = buildIndex(data)
const all = buildQuestions(data, index)

describe('learning questions', () => {
  it('are well formed and cover every level and topic', () => {
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length)
    for (const l of LEVELS) expect(all.some((q) => q.level === l), l).toBe(true)
    for (const t of TOPICS) expect(all.some((q) => q.topic === t), t).toBe(true)
    for (const q of all) {
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(3)
      expect(new Set(q.options).size, q.id).toBe(q.options.length)
      expect(q.options[q.answer], q.id).toBeTruthy()
      expect(q.explanation, q.id).toBeTruthy()
      if (q.source_id) expect(index.source.has(q.source_id), q.id).toBe(true)
    }
  })

  it('take the correct answer from the record', () => {
    const galantamine = all.find((q) => q.id.startsWith('source-') && q.prompt.includes('Galantamine'))!
    expect(galantamine.options[galantamine.answer]).toBe('Ungernia victoris')
    const family = all.find((q) => q.id === 'family-glycyrrhiza-glabra')!
    expect(family.options[family.answer]).toBe('Fabaceae')
    for (const c of data.claims) {
      const q = all.find((x) => x.id === `evidence-${c.id}`)!
      expect(q.source_id).toBe(c.source_id)
    }
  })

  it('never let a laboratory, animal, traditional or review finding count as proof of efficacy', () => {
    for (const c of data.claims.filter((x) => x.domain === 'pharmacology')) {
      const q = all.find((x) => x.id === `reading-${c.id}`)!
      expect(q.answer, c.id).not.toBe(0)
      expect(q.answer === 2, c.id).toBe(['clinical_trial', 'systematic_review'].includes(c.evidence_level))
    }
  })

  it('build a repeatable session of the asked size', () => {
    const a = session(all, 'advanced', 8, 42)
    expect(a.map((q) => q.id)).toEqual(session(all, 'advanced', 8, 42).map((q) => q.id))
    expect(a.length).toBe(8)
    expect(a.every((q) => q.level === 'advanced')).toBe(true)
    const mixed = session(all, 'mixed', 12, 7)
    expect(mixed.length).toBe(12)
    expect(new Set(mixed.map((q) => q.level)).size).toBe(LEVELS.length)
  })

  it('score by level with a bonus from the third correct answer in a row', () => {
    const s = score([
      { level: 'beginner', correct: true },
      { level: 'intermediate', correct: true },
      { level: 'advanced', correct: true },
      { level: 'research', correct: false },
      { level: 'research', correct: true },
    ])
    expect(s).toEqual({ points: 10 + 20 + 35 + 40, correct: 4, bestStreak: 3 })
  })

  it('name a topic as weak only after three answers with under 60% correct', () => {
    let p = emptyProgress()
    p = record(record(p, 'evidence', false), 'evidence', false)
    expect(weakTopics(p)).toEqual([])
    p = record(p, 'evidence', true)
    expect(weakTopics(p)).toEqual(['evidence'])
    p = record(record(p, 'evidence', true), 'evidence', true)
    expect(weakTopics(p)).toEqual([])
  })
})
