import { beforeEach, describe, expect, it } from 'vitest'
import { applyCurationRules, repo, resetDemoData, type Actor } from './repo'
import type { Claim } from './types'

const viewer: Actor = { id: 'v', email: 'viewer@demo.local', role: 'viewer' }
const curator: Actor = { id: 'c', email: 'curator@demo.local', role: 'curator' }
const admin: Actor = { id: 'a', email: 'admin@demo.local', role: 'admin' }

const draft = (over: Partial<Claim> = {}): Claim =>
  ({
    id: 'test-claim',
    subject_type: 'plant',
    plant_id: 'glycyrrhiza-glabra',
    compound_id: null,
    domain: 'pharmacology',
    category: 'Test category',
    statement: 'A statement used only by the automated tests.',
    mechanism: null,
    evidence_level: 'in_vitro',
    study_design: null,
    limitations: null,
    source_id: 'pastorino-2018',
    status: 'draft',
    verification_status: 'unverified',
    last_reviewed: '2026-12-05',
    ...over,
  }) as Claim

describe('curation rules (mirrors the database triggers)', () => {
  it('refuses edits from viewers', () => {
    expect(() => applyCurationRules(draft(), undefined, viewer)).toThrow(/Only curators/)
  })
  it('lets curators draft and submit, but not publish or archive', () => {
    expect(applyCurationRules(draft(), undefined, curator).status).toBe('draft')
    expect(applyCurationRules(draft({ status: 'in_review' }), draft(), curator).status).toBe('in_review')
    expect(() => applyCurationRules(draft({ status: 'published' }), draft(), curator)).toThrow(/administrator/)
    expect(() => applyCurationRules(draft({ status: 'archived' }), draft(), curator)).toThrow(/administrator/)
  })
  it('sends a published record back to review when a curator edits it', () => {
    const published = draft({ status: 'published' })
    expect(applyCurationRules({ ...published, statement: 'An edited statement for the tests.' }, published, curator).status).toBe('in_review')
  })
  it('lets administrators publish', () => {
    expect(applyCurationRules(draft({ status: 'published' }), draft(), admin).status).toBe('published')
  })
})

describe('demo repository', () => {
  beforeEach(() => resetDemoData())

  it('shows only published records to the public and everything to curators', async () => {
    const pub = await repo.load(false)
    const all = await repo.load(true)
    expect(pub.claims.every((c) => c.status === 'published')).toBe(true)
    expect(all.claims.length).toBeGreaterThan(pub.claims.length)
  })

  it('runs the full workflow: draft → review → publish, with revisions', async () => {
    await repo.save('claims', draft(), curator)
    expect((await repo.load(false)).claims.some((c) => c.id === 'test-claim')).toBe(false)
    await repo.setStatus('claims', 'test-claim', 'in_review', curator)
    await expect(repo.setStatus('claims', 'test-claim', 'published', curator)).rejects.toThrow(/administrator/)
    await repo.setStatus('claims', 'test-claim', 'published', admin)
    expect((await repo.load(false)).claims.some((c) => c.id === 'test-claim')).toBe(true)
    const revisions = await repo.revisions()
    expect(revisions.map((r) => r.action)).toEqual(['update', 'update', 'insert'])
    expect(revisions[0].actor_email).toBe('admin@demo.local')
    expect(revisions[0].before?.status).toBe('in_review')
  })

  it('rejects a record that fails validation', async () => {
    await expect(repo.save('claims', draft({ source_id: '' }), curator)).rejects.toThrow()
    await expect(repo.save('claims', draft({ plant_id: null }), curator)).rejects.toThrow()
  })

  it('restores the seed on reset', async () => {
    await repo.save('claims', draft(), curator)
    resetDemoData()
    expect((await repo.load(true)).claims.some((c) => c.id === 'test-claim')).toBe(false)
    expect(await repo.revisions()).toEqual([])
  })
})
