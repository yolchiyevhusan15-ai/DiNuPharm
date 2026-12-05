import { describe, expect, it } from 'vitest'
import { seedDataset } from '../data/seed'
import { exportSources, formatCitation, sourceLink, toBibTeX, toRIS } from './citation'
import { sourceSchema, type Source } from './types'

const base: Source = sourceSchema.parse({
  id: 'doe-2020',
  source_type: 'journal_article',
  title: 'A study of 100% pure_extracts.',
  authors: ['Doe J', 'Roe AB'],
  journal: 'Journal of Tests',
  year: 2020,
  volume: '12',
  issue: '3',
  pages: '10-19',
  doi: '10.1000/test.1',
  pmid: '123456',
  status: 'published',
})

describe('citation formatting', () => {
  it('formats a Vancouver-style reference', () => {
    expect(formatCitation(base)).toBe('Doe J, Roe AB. A study of 100% pure_extracts. Journal of Tests. 2020;12(3):10-19. doi:10.1000/test.1')
  })

  it('abbreviates long author lists without a doubled full stop', () => {
    const many = { ...base, authors: ['A A', 'B B', 'C C', 'D D', 'E E', 'F F', 'G G'] }
    const text = formatCitation(many)
    expect(text).toContain('F F, et al. A study')
    expect(text).not.toContain('..')
  })

  it('falls back to the URL and access date for databases', () => {
    const db = { ...base, journal: null, doi: null, pmid: null, url: 'https://example.org/db', accessed_date: '2026-12-05', authors: [] }
    expect(formatCitation(db)).toContain('https://example.org/db (accessed 2026-12-05)')
    expect(sourceLink(db)).toBe('https://example.org/db')
  })

  it('writes BibTeX with escaped special characters and page ranges', () => {
    const bib = toBibTeX(base)
    expect(bib).toMatch(/^@article\{doe2020,/)
    expect(bib).toContain('author = {Doe, J and Roe, AB}')
    expect(bib).toContain('100\\% pure\\_extracts')
    expect(bib).toContain('pages = {10--19}')
  })

  it('writes RIS records', () => {
    const ris = toRIS(base)
    expect(ris.startsWith('TY  - JOUR')).toBe(true)
    expect(ris).toContain('AU  - Doe J')
    expect(ris).toContain('SP  - 10')
    expect(ris).toContain('EP  - 19')
    expect(ris.endsWith('ER  - ')).toBe(true)
  })

  it('exports the whole seed library in each format', () => {
    for (const f of ['bibtex', 'ris', 'text'] as const) {
      const out = exportSources(seedDataset.sources, f)
      expect(out.content.length).toBeGreaterThan(1000)
      expect(out.filename).toMatch(/^dinupharm-references\./)
    }
  })
})
