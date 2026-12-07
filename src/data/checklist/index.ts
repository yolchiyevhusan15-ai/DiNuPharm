import type { ChecklistInfo, Plant } from '../../lib/types'
import raw from './abduraimov-2023.json'

/**
 * The checklist of medicinal plants of the arid regions of Uzbekistan (Abduraimov et al.
 * 2023, Table S1, CC BY 4.0), with each printed name matched in the GBIF Backbone Taxonomy
 * and the number of GBIF occurrence records for Uzbekistan. The file is built by
 * `scripts/checklist` and is not edited by hand.
 *
 * The checklist says that a species is counted among the medicinal plants of that area. It
 * says nothing about uses, compounds or effects, so none are attached here.
 */
interface PrintedName {
  no: number
  printed: string
  family_printed: string | null
  match?: string
  confidence?: number | null
}
interface Taxon {
  key: number
  name: string
  author: string | null
  taxon_status: string | null
  family: string | null
  genus: string | null
  order: string | null
  class: string | null
  match: 'EXACT' | 'FUZZY'
  confidence: number | null
  uz_records: number | null
  regions: Record<string, number>
  printed: PrintedName[]
}
interface ChecklistFile {
  source: { id: string }
  built: string
  printed_names: number
  taxa: Taxon[]
  unmatched: PrintedName[]
}

const FILE = raw as unknown as ChecklistFile
export const CHECKLIST_SOURCE_ID = FILE.source.id
export const CHECKLIST_BUILT = FILE.built
export const CHECKLIST_PRINTED_NAMES = FILE.printed_names

export const CHECKLIST_ORIGIN_NOTE =
  'Listed for the arid regions of Uzbekistan in the cited checklist. Whether the species is native, cultivated or introduced there has not been checked yet.'

const slug = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const binomial = (name: string) => name.match(/^[A-Z][a-z-]+ [a-z×-]+/)?.[0] ?? name

function blank(id: string, latin: string, info: ChecklistInfo): Plant {
  return {
    id,
    latin_name: latin,
    author: null,
    family: info.family_printed ?? 'Not recorded',
    genus: latin.split(' ')[0],
    plant_order: null,
    plant_class: null,
    uz_name: null,
    ru_name: null,
    en_name: null,
    synonyms: [],
    category: null,
    life_form: null,
    description: null,
    description_source_id: null,
    habitat: null,
    habitat_source_id: null,
    origin_status: 'uncertain',
    origin_note: CHECKLIST_ORIGIN_NOTE,
    origin_source_id: info.source_id,
    native_range: null,
    parts_used: [],
    parts_source_id: null,
    conservation_status: null,
    conservation_source_id: null,
    powo_id: null,
    gbif_key: null,
    featured: false,
    status: 'published',
    verification_status: 'unverified',
    last_reviewed: info.built,
    checklist: info,
  }
}

/**
 * Adds the checklist to the plants read from the database. A species that already has a
 * curated record keeps that record and only gains the checklist details; every other
 * species becomes a record of its own, marked as coming from the checklist alone.
 */
export function mergeChecklist(curated: Plant[]): Plant[] {
  const byKey = new Map(curated.filter((p) => p.gbif_key).map((p) => [p.gbif_key, p]))
  const byName = new Map(curated.flatMap((p) => [p.latin_name, ...p.synonyms.map(binomial)].map((n) => [n.toLowerCase(), p] as const)))
  const enriched = new Map<string, ChecklistInfo>()
  const added: Plant[] = []
  const ids = new Set(curated.map((p) => p.id))

  const info = (printed: PrintedName[], t?: Taxon): ChecklistInfo => ({
    source_id: CHECKLIST_SOURCE_ID,
    only: true,
    printed_names: printed.map((p) => p.printed),
    family_printed: printed[0]?.family_printed ?? null,
    match: t ? t.match : 'NONE',
    confidence: t ? t.confidence : null,
    taxon_status: t ? t.taxon_status : null,
    gbif_key: t ? t.key : null,
    gbif_records: t ? t.uz_records : null,
    gbif_regions: t ? t.regions : {},
    built: CHECKLIST_BUILT,
  })

  for (const t of FILE.taxa) {
    const existing = byKey.get(t.key) ?? byName.get(t.name.toLowerCase()) ?? t.printed.map((p) => byName.get(binomial(p.printed).toLowerCase())).find(Boolean)
    if (existing) {
      enriched.set(existing.id, { ...info(t.printed, t), only: false })
      continue
    }
    let id = slug(t.name)
    if (ids.has(id)) id = `${id}-${t.key}`
    ids.add(id)
    const i = info(t.printed, t)
    added.push({
      ...blank(id, t.name, i),
      author: t.author,
      family: t.family ?? i.family_printed ?? 'Not recorded',
      genus: t.genus ?? t.name.split(' ')[0],
      plant_order: t.order,
      plant_class: t.class,
      // A printed name that differs from the accepted one is kept as a synonym, never as a species.
      synonyms: t.printed.map((p) => p.printed).filter((p) => binomial(p) !== t.name),
      gbif_key: t.key,
    })
  }
  for (const u of FILE.unmatched) {
    const latin = binomial(u.printed)
    const existing = byName.get(latin.toLowerCase())
    if (existing) {
      if (!enriched.has(existing.id)) enriched.set(existing.id, { ...info([u]), only: false })
      continue
    }
    let id = slug(latin)
    if (ids.has(id)) id = `${id}-${u.no}`
    ids.add(id)
    added.push({ ...blank(id, latin, info([u])), author: u.printed.slice(latin.length).trim() || null })
  }
  // A curated record without a GBIF key takes the key of its checklist match, which turns on the live GBIF panels.
  return [...curated.map((p) => (enriched.has(p.id) ? { ...p, gbif_key: p.gbif_key ?? enriched.get(p.id)!.gbif_key, checklist: enriched.get(p.id) } : p)), ...added]
}
