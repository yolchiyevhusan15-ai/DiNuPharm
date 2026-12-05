import { afterEach, describe, expect, it } from 'vitest'
import { UZ } from '../locales/uz'
import { getLang, setLang, tr, trc, trn } from './i18n'

const sources = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** Strings that are deliberately the same in both languages (names, identifiers, units). */
const SAME = new Set([
  'DOI', 'PMID {0}', 'DOI {0}', 'CID {0}', 'PubChem CID', 'PubChem CID {0}', 'InChIKey', '(PubChem)', 'PhytoADME', 'ADME', 'ADME · {0}',
  '{0} g/mol', '{0} ({1})', 'GBIF', 'GBIF {0}', 'POWO {0}', 'In vitro', 'Formula', 'BibTeX', 'RIS', 'NCBI E-utilities', 'Europe PMC',
  'PubMed (NCBI)', 'FloraCA', 'FloraGridMap', 'Medicinal Plant Names Services',
])

function literalKeys(): Map<string, string> {
  const keys = new Map<string, string>()
  for (const [file, text] of Object.entries(sources)) {
    if (file.includes('.test.') || file.includes('/locales/')) continue
    for (const m of text.matchAll(/\btrn?\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.set(m[1].replace(/\\(['\\])/g, '$1').replace(/\\n/g, '\n'), file)
  }
  return keys
}

afterEach(() => setLang('en', { reload: false }))

describe('interface translation', () => {
  it('uses English as the source language and falls back to it', () => {
    expect(getLang()).toBe('en')
    expect(tr('Medicinal Plants')).toBe('Medicinal Plants')
    setLang('uz', { reload: false })
    expect(tr('Medicinal Plants')).toBe('Dorivor oʻsimliklar')
    expect(tr('A string nobody translated')).toBe('A string nobody translated')
  })

  it('fills placeholders and drops English plural suffixes in Uzbek', () => {
    expect(tr('{0} record{1}', 3, 's')).toBe('3 records')
    expect(tr('{0} record{1}', 1, '')).toBe('1 record')
    setLang('uz', { reload: false })
    expect(tr('{0} record{1}', 3, 's')).toBe('3 ta yozuv')
    expect(trn('{0} of {1} species', 2, 12)).toBe('12 ta turdan 2 tasi')
  })

  it('picks a context-specific translation when the same English word means two things', () => {
    expect(trc('geography', 'Distribution')).toBe('Distribution')
    setLang('uz', { reload: false })
    expect(tr('Distribution')).toBe('Taqsimlanish')
    expect(trc('geography', 'Distribution')).toBe('Tarqalish')
    expect(trc('no-such-context', 'Distribution')).toBe('Taqsimlanish')
  })

  it('has an Uzbek string for every interface string used in the code', () => {
    const missing = [...literalKeys()].filter(([key]) => !(key in UZ) && !SAME.has(key)).map(([key, file]) => `${file}: ${key}`)
    expect(missing).toEqual([])
  })

  it('never uses a placeholder the English string does not have', () => {
    const bad = Object.entries(UZ).filter(([key, value]) => (value.match(/\{\d+\}/g) ?? []).some((p) => !key.includes(p)))
    expect(bad).toEqual([])
  })
})
