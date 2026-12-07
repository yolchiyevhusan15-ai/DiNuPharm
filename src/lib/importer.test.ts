import { describe, expect, it } from 'vitest'
import { mergeChecklist } from '../data/checklist'
import { seedDataset } from '../data/seed'
import { checkPlantRows, IMPORT_COLUMNS, importTemplate, parseDelimited, parseImportFile } from './importer'

const checklist = mergeChecklist(seedDataset.plants).filter((p) => p.checklist?.only)
const check = (rows: Record<string, unknown>[]) => checkPlantRows(rows, seedDataset, checklist, '2026-12-07')

describe('import file parsing', () => {
  it('reads quoted cells, both delimiters and a byte order mark', () => {
    expect(parseDelimited('a,b\n"x, y","say ""hi"""\n\n1,2\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['1', '2']])
    expect(parseDelimited('a;b\r\n1;2')).toEqual([['a', 'b'], ['1', '2']])
    const f = parseImportFile('plants.csv', '﻿Latin Name,Family,colour\nAlhagi maurorum,Fabaceae,green\n')
    expect(f.format).toBe('csv')
    expect(f.rows).toEqual([{ latin_name: 'Alhagi maurorum', family: 'Fabaceae', colour: 'green' }])
    expect(f.unknownColumns).toEqual(['colour'])
  })

  it('reads JSON and refuses what it cannot use', () => {
    expect(parseImportFile('p.json', '{"plants":[{"latin_name":"Alhagi maurorum"}]}').rows.length).toBe(1)
    expect(() => parseImportFile('p.json', '{oops')).toThrow('not valid JSON')
    expect(() => parseImportFile('p.csv', 'family\nFabaceae\n')).toThrow('latin_name')
    expect(() => parseImportFile('p.csv', 'latin_name\n')).toThrow('at least one row')
  })

  it('offers a template that passes its own checks', () => {
    const f = parseImportFile('template.csv', importTemplate())
    expect(Object.keys(f.rows[0])).toEqual([...IMPORT_COLUMNS])
    expect(f.unknownColumns).toEqual([])
    expect(check(f.rows)[0].state).toBe('ready')
  })
})

describe('import checks', () => {
  it('accepts a complete row as a record waiting for review', () => {
    const [r] = check([{ latin_name: 'Datura stramonium', uz_name: 'Bangidevona' }])
    expect(r.state).toBe('ready')
    expect(r.record?.status).toBe('in_review')
    expect(r.record?.verification_status).toBe('unverified')
    expect(r.record?.origin_status).toBe('uncertain')
    // the species is in the checklist: family and GBIF key come from its match
    expect(r.record?.family).toBe('Solanaceae')
    expect(r.record?.gbif_key).toBeGreaterThan(0)
    expect(r.notes.join(' ')).toContain('checklist')
  })

  it('never replaces an existing record and never counts a synonym as a species', () => {
    const rows = check([
      { latin_name: 'Glycyrrhiza glabra', family: 'Fabaceae' },
      { latin_name: 'Novum exemplum', family: 'Fabaceae' },
      { latin_name: 'Novum exemplum', family: 'Fabaceae' },
      { latin_name: 'Alia species', family: 'Fabaceae', synonyms: 'Peganum harmala L.' },
      { latin_name: 'Alhagi maurorum', family: 'Fabaceae' },
    ])
    expect(rows.map((r) => r.state)).toEqual(['duplicate', 'ready', 'duplicate', 'duplicate', 'ready'])
    expect(rows[0].errors[0]).toContain('never replaces')
    expect(rows[2].errors[0]).toContain('line 3')
    expect(rows.filter((r) => r.state !== 'ready').every((r) => r.record === null)).toBe(true)
  })

  it('refuses a fact without a reference and a reference that does not exist', () => {
    const rows = check([
      { latin_name: 'Novum exemplum', family: 'Fabaceae', description: 'A tall herb.' },
      { latin_name: 'Novum alterum', family: 'Fabaceae', origin_status: 'native' },
      { latin_name: 'Novum tertium', family: 'Fabaceae', habitat: 'Sandy desert', habitat_source_id: 'no-such-source' },
      { latin_name: 'Novum quartum', family: 'Fabaceae', habitat: 'Sandy desert', habitat_source_id: 'abduraimov-2023' },
      { latin_name: 'novum quintum', family: 'Fabaceae' },
      { latin_name: 'Novum sextum' },
      { family: 'Fabaceae' },
    ])
    expect(rows.map((r) => r.state)).toEqual(['error', 'error', 'error', 'ready', 'error', 'error', 'error'])
    expect(rows[0].errors[0]).toContain('needs a reference')
    expect(rows[1].errors[0]).toContain('origin_source_id')
    expect(rows[2].errors[0]).toContain('no-such-source')
    expect(rows[5].errors[0]).toContain('family is required')
  })
})
