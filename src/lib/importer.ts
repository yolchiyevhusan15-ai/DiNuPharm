import type { Dataset, Plant } from './types'
import { ORIGIN_STATUSES, plantSchema } from './types'

/**
 * Import of plant records from a CSV or JSON file.
 *
 * Nothing is written by this module. It reads a file, checks every row against the rules
 * a curator would apply by hand, and returns the rows that may be saved as "in review".
 * A row is refused when a required field is missing, when a stated fact has no reference,
 * when a reference is unknown, or when the species is already in the database under this
 * name or as a synonym. An existing record is never replaced by an import.
 */
export const IMPORT_COLUMNS = [
  'latin_name',
  'author',
  'family',
  'uz_name',
  'ru_name',
  'en_name',
  'synonyms',
  'life_form',
  'origin_status',
  'origin_note',
  'origin_source_id',
  'description',
  'description_source_id',
  'habitat',
  'habitat_source_id',
  'parts_used',
  'parts_source_id',
  'conservation_status',
  'conservation_source_id',
  'gbif_key',
  'powo_id',
] as const

export type RawRow = Record<string, unknown>
export interface ParsedFile {
  format: 'csv' | 'json'
  rows: RawRow[]
  /** Columns in the file that the importer does not know and will ignore. */
  unknownColumns: string[]
}

export type RowState = 'ready' | 'error' | 'duplicate'
export interface CheckedRow {
  line: number
  latin_name: string
  state: RowState
  errors: string[]
  notes: string[]
  /** The record that would be saved; null unless the row is ready. */
  record: Plant | null
}

/** Splits delimited text into rows of cells; quotes may hold the delimiter and line breaks. */
export function parseDelimited(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : first.includes('\t') && !first.includes(',') ? '\t' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"' && cell === '') quoted = true
    else if (ch === delimiter) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      cell = ''
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
    } else cell += ch
  }
  row.push(cell)
  if (row.some((c) => c.trim() !== '')) rows.push(row)
  return rows
}

export function parseImportFile(name: string, text: string): ParsedFile {
  const body = text.replace(/^﻿/, '')
  const known = new Set<string>(IMPORT_COLUMNS)
  let rows: RawRow[]
  let format: ParsedFile['format']
  if (/\.json$/i.test(name) || /^\s*[[{]/.test(body)) {
    format = 'json'
    let data: unknown
    try {
      data = JSON.parse(body)
    } catch {
      throw new Error('The file is not valid JSON.')
    }
    const list = Array.isArray(data) ? data : (data as { plants?: unknown })?.plants
    if (!Array.isArray(list)) throw new Error('A JSON file must hold a list of plants, or an object with a "plants" list.')
    rows = list.filter((r): r is RawRow => typeof r === 'object' && r !== null && !Array.isArray(r))
  } else {
    format = 'csv'
    const cells = parseDelimited(body)
    if (cells.length < 2) throw new Error('The file needs a header line and at least one row.')
    const header = cells[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'))
    rows = cells.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])))
  }
  if (rows.length === 0) throw new Error('The file holds no rows.')
  if (rows.length > 1000) throw new Error('A file may hold at most 1000 rows. Split it and import the parts one after another.')
  const columns = new Set(rows.flatMap((r) => Object.keys(r)))
  if (!columns.has('latin_name')) throw new Error('The file has no "latin_name" column.')
  return { format, rows, unknownColumns: [...columns].filter((c) => !known.has(c)).sort() }
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const text = (v: unknown): string | null => {
  if (v === null || v === undefined) return null
  const s = String(v).trim()
  return s === '' ? null : s
}
const list = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.map((x) => String(x).trim()).filter(Boolean)
    : (text(v) ?? '')
        .split(/[;|]/)
        .map((x) => x.trim())
        .filter(Boolean)
const binomial = (name: string) => name.match(/^[A-Z][a-z-]+ [a-z×-]+/)?.[0] ?? name

/** A stated fact and the reference it needs. */
const FACTS: [fact: string, source: string, label: string][] = [
  ['description', 'description_source_id', 'description'],
  ['habitat', 'habitat_source_id', 'habitat'],
  ['conservation_status', 'conservation_source_id', 'conservation status'],
]

/**
 * `existing` is every plant the curator can see, drafts and archived records included.
 * `checklist` holds the species known from the checklist alone: they are not duplicates,
 * an import is how such a species gets its profile, and its GBIF key is taken over.
 */
export function checkPlantRows(rows: RawRow[], data: Pick<Dataset, 'plants' | 'sources'>, checklist: Plant[], today: string): CheckedRow[] {
  const sources = new Set(data.sources.map((s) => s.id))
  const byName = new Map<string, Plant>()
  const bySynonym = new Map<string, Plant>()
  for (const p of data.plants) {
    byName.set(p.latin_name.toLowerCase(), p)
    for (const s of p.synonyms) bySynonym.set(binomial(s).toLowerCase(), p)
  }
  const listed = new Map(checklist.map((p) => [p.latin_name.toLowerCase(), p]))
  const listedSynonym = new Map(checklist.flatMap((p) => p.synonyms.map((s) => [binomial(s).toLowerCase(), p] as const)))
  const ids = new Set(data.plants.map((p) => p.id))
  const seen = new Map<string, number>()

  return rows.map((raw, i) => {
    const line = i + 2
    const errors: string[] = []
    const notes: string[] = []
    const latin = (text(raw.latin_name) ?? '').replace(/\s+/g, ' ')
    const key = latin.toLowerCase()
    const fail = (state: RowState): CheckedRow => ({ line, latin_name: latin || '(no name)', state, errors, notes, record: null })

    if (!latin) {
      errors.push('latin_name is required.')
      return fail('error')
    }
    if (!/^[A-Z][a-z-]+ [a-z×-]+$/.test(latin)) errors.push('latin_name must be a species name of two words, without the author: "Glycyrrhiza glabra".')

    const first = seen.get(key)
    if (first !== undefined) {
      errors.push(`The same name is on line ${first} of this file.`)
      return fail('duplicate')
    }
    seen.set(key, line)
    const same = byName.get(key)
    if (same) {
      errors.push(`Already in the database as "${same.id}" (${same.status}). An import never replaces an existing record; edit it instead.`)
      return fail('duplicate')
    }
    const accepted = bySynonym.get(key)
    if (accepted) {
      errors.push(`Recorded as a synonym of ${accepted.latin_name}. A synonym is not a separate species.`)
      return fail('duplicate')
    }
    const synonyms = list(raw.synonyms)
    const clash = synonyms.map((s) => byName.get(binomial(s).toLowerCase())).find((p): p is Plant => p !== undefined)
    if (clash) {
      errors.push(`Its synonym ${clash.latin_name} is already a species in the database.`)
      return fail('duplicate')
    }
    // A subspecies printed in the checklist shares its first two words with a species; the species itself is not a synonym.
    const viaSynonym = listed.has(key) ? undefined : listedSynonym.get(key)
    if (viaSynonym) {
      errors.push(`The checklist records this name as a synonym of ${viaSynonym.latin_name}. Import the accepted name.`)
      return fail('duplicate')
    }

    const origin = (text(raw.origin_status) ?? 'uncertain').toLowerCase()
    if (!(ORIGIN_STATUSES as readonly string[]).includes(origin)) errors.push(`origin_status must be one of: ${ORIGIN_STATUSES.join(', ')}.`)
    const originSource = text(raw.origin_source_id)
    if (origin !== 'uncertain' && !originSource) errors.push('An origin status other than "uncertain" needs origin_source_id.')
    for (const [fact, source, label] of FACTS)
      if (text(raw[fact]) && !text(raw[source])) errors.push(`A ${label} needs a reference: fill ${source} or leave the ${label} empty.`)
    const parts = list(raw.parts_used)
    if (parts.length > 0 && !text(raw.parts_source_id)) errors.push('parts_used needs a reference: fill parts_source_id.')
    for (const col of ['origin_source_id', 'description_source_id', 'habitat_source_id', 'parts_source_id', 'conservation_source_id'] as const) {
      const id = text(raw[col])
      if (id && !sources.has(id)) errors.push(`${col}: no reference with the id "${id}" exists. Add the reference first.`)
    }

    const inChecklist = listed.get(key)
    let gbif: number | null = null
    const givenKey = text(raw.gbif_key)
    if (givenKey) {
      if (/^\d+$/.test(givenKey)) gbif = Number(givenKey)
      else errors.push('gbif_key must be a number.')
    }
    if (inChecklist) {
      notes.push('In the checklist of Abduraimov et al. 2023; this import gives the species its curated profile.')
      if (!gbif && inChecklist.gbif_key) {
        gbif = inChecklist.gbif_key
        notes.push(`GBIF key ${gbif} taken from the checklist match.`)
      }
    }
    const family = text(raw.family) ?? inChecklist?.family ?? null
    if (!family) errors.push('family is required.')

    let id = slug(latin)
    if (ids.has(id)) id = `${id}-${line}`

    if (errors.length > 0) return fail('error')
    const parsed = plantSchema.safeParse({
      id,
      latin_name: latin,
      author: text(raw.author) ?? inChecklist?.author ?? null,
      family,
      genus: latin.split(' ')[0],
      plant_order: inChecklist?.plant_order ?? null,
      plant_class: inChecklist?.plant_class ?? null,
      uz_name: text(raw.uz_name),
      ru_name: text(raw.ru_name),
      en_name: text(raw.en_name),
      synonyms,
      category: null,
      life_form: text(raw.life_form),
      description: text(raw.description),
      description_source_id: text(raw.description_source_id),
      habitat: text(raw.habitat),
      habitat_source_id: text(raw.habitat_source_id),
      origin_status: origin,
      origin_note: text(raw.origin_note),
      origin_source_id: originSource,
      native_range: null,
      parts_used: parts,
      parts_source_id: text(raw.parts_source_id),
      conservation_status: text(raw.conservation_status),
      conservation_source_id: text(raw.conservation_source_id),
      powo_id: text(raw.powo_id),
      gbif_key: gbif,
      featured: false,
      // Every imported record waits for a curator: it is never published by the import.
      status: 'in_review',
      verification_status: 'unverified',
      last_reviewed: today,
    })
    if (!parsed.success) {
      errors.push(...parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`))
      return fail('error')
    }
    ids.add(id)
    return { line, latin_name: latin, state: 'ready', errors, notes, record: parsed.data as Plant }
  })
}

/** A header line and one example row, to be replaced by the curator's own rows. */
export function importTemplate(): string {
  const example: Partial<Record<(typeof IMPORT_COLUMNS)[number], string>> = {
    latin_name: 'Glycyrrhiza uralensis',
    author: 'Fisch. ex DC.',
    family: 'Fabaceae',
    origin_status: 'uncertain',
    origin_note: 'No source read yet',
  }
  return `${IMPORT_COLUMNS.join(',')}\n${IMPORT_COLUMNS.map((c) => example[c] ?? '').join(',')}\n`
}

/* ------------------------------------------------------------ batches */

export interface ImportBatch {
  id: string
  file_name: string
  table_name: 'plants'
  record_ids: string[]
  created_by_email: string | null
  created_at: string
  rolled_back_at: string | null
}
