import { REGIONS } from '../../data/regions'
import { EVIDENCE_LABEL, GAP_LABEL, ORIGIN_LABEL, PHASE_LABEL } from '../../lib/labels'
import {
  ADME_PHASES,
  CLAIM_DOMAINS,
  COMPOUND_CLASSES,
  EVIDENCE_LEVELS,
  GAP_TYPES,
  ORIGIN_STATUSES,
  SOURCE_TYPES,
  type AnyRecord,
  type Dataset,
  type TableName,
} from '../../lib/types'

export interface Field {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'select' | 'list' | 'date' | 'checkbox' | 'ref'
  options?: { value: string; label: string }[]
  /** Table whose records can be chosen for a reference field. */
  ref?: 'sources' | 'plants' | 'compounds'
  required?: boolean
  help?: string
  wide?: boolean
  /** Free-text field with suggestions taken from existing records. */
  suggest?: (d: Dataset) => string[]
}

const opt = (values: readonly string[], labels?: Record<string, string>) =>
  values.map((v) => ({ value: v, label: labels?.[v] ?? v.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) }))
const source = (name: string, label: string, required = false): Field => ({ name, label, type: 'ref', ref: 'sources', required })

export const TABLE_LABEL: Record<TableName, { one: string; many: string }> = {
  plants: { one: 'Plant', many: 'Plants' },
  compounds: { one: 'Compound', many: 'Compounds' },
  plant_compounds: { one: 'Plant–compound link', many: 'Plant–compound links' },
  claims: { one: 'Finding', many: 'Pharmacology & safety findings' },
  adme_records: { one: 'ADME record', many: 'ADME records' },
  occurrences: { one: 'Occurrence record', many: 'Occurrence records' },
  research_questions: { one: 'Research question', many: 'Research questions' },
  sources: { one: 'Reference', many: 'References' },
}
export const TABLE_ORDER: TableName[] = ['plants', 'compounds', 'plant_compounds', 'claims', 'adme_records', 'occurrences', 'research_questions', 'sources']

export const FIELDS: Record<TableName, Field[]> = {
  sources: [
    { name: 'doi', label: 'DOI', help: 'Enter the DOI first, then use “Fill from Crossref”.' },
    { name: 'pmid', label: 'PMID' },
    { name: 'title', label: 'Title', required: true, wide: true },
    { name: 'authors', label: 'Authors', type: 'list', help: 'One per line, e.g. “Linde K”.', wide: true },
    { name: 'source_type', label: 'Publication type', type: 'select', options: opt(SOURCE_TYPES), required: true },
    { name: 'journal', label: 'Journal or publisher' },
    { name: 'year', label: 'Year', type: 'number' },
    { name: 'publication_date', label: 'Publication date', help: 'YYYY, YYYY-MM or YYYY-MM-DD' },
    { name: 'volume', label: 'Volume' },
    { name: 'issue', label: 'Issue' },
    { name: 'pages', label: 'Pages' },
    { name: 'url', label: 'URL', help: 'Required when there is no DOI or PMID.' },
    { name: 'accessed_date', label: 'Accessed on', type: 'date' },
    { name: 'metadata_verified_via', label: 'Metadata verified via', help: 'For example Crossref or PubMed.' },
    { name: 'keywords', label: 'Keywords', type: 'list', wide: true },
    { name: 'notes', label: 'Curator note', type: 'textarea', wide: true },
  ],
  plants: [
    { name: 'latin_name', label: 'Accepted Latin name', required: true, help: 'Then use “Match in GBIF” to fill the classification.' },
    { name: 'author', label: 'Author citation' },
    { name: 'family', label: 'Family', required: true },
    { name: 'genus', label: 'Genus', required: true },
    { name: 'plant_order', label: 'Order' },
    { name: 'plant_class', label: 'Class' },
    { name: 'uz_name', label: 'Uzbek name' },
    { name: 'ru_name', label: 'Russian name' },
    { name: 'en_name', label: 'English name' },
    { name: 'synonyms', label: 'Synonyms', type: 'list', wide: true },
    { name: 'category', label: 'Plant category', suggest: (d) => d.plants.map((p) => p.category ?? '') },
    { name: 'life_form', label: 'Life form' },
    { name: 'description', label: 'Botanical description', type: 'textarea', wide: true },
    source('description_source_id', 'Source for the description'),
    { name: 'habitat', label: 'Habitat', type: 'textarea', wide: true },
    source('habitat_source_id', 'Source for the habitat'),
    {
      name: 'origin_status',
      label: 'Status in Uzbekistan',
      type: 'select',
      options: opt(ORIGIN_STATUSES, ORIGIN_LABEL),
      required: true,
      help: 'Choose “Status uncertain” unless a source states the status. Occurrence records are not proof of native status.',
    },
    source('origin_source_id', 'Source for the status'),
    { name: 'origin_note', label: 'Note on the status', type: 'textarea', wide: true },
    { name: 'native_range', label: 'Native range', wide: true },
    { name: 'parts_used', label: 'Medicinal parts', type: 'list' },
    source('parts_source_id', 'Source for the parts used'),
    { name: 'conservation_status', label: 'Conservation status', help: 'Leave empty when no assessment has been found.' },
    source('conservation_source_id', 'Source for conservation status'),
    { name: 'powo_id', label: 'POWO identifier', help: 'For example 496941-1' },
    { name: 'gbif_key', label: 'GBIF taxon key', type: 'number' },
    { name: 'featured', label: 'Show on the dashboard', type: 'checkbox' },
  ],
  compounds: [
    { name: 'name', label: 'Name', required: true },
    { name: 'pubchem_cid', label: 'PubChem CID', type: 'number', help: 'Enter the CID or the name, then use “Fill from PubChem”.' },
    { name: 'compound_class', label: 'Chemical class', type: 'select', options: opt(COMPOUND_CLASSES), required: true },
    { name: 'subclass', label: 'Subclass' },
    { name: 'formula', label: 'Molecular formula', help: 'Hill notation, e.g. C15H10O7' },
    { name: 'molecular_weight', label: 'Molecular weight (g/mol)', type: 'number' },
    { name: 'inchikey', label: 'InChIKey' },
    { name: 'synonyms', label: 'Synonyms', type: 'list' },
    { name: 'description', label: 'Description', type: 'textarea', wide: true },
    source('description_source_id', 'Source for the description'),
  ],
  plant_compounds: [
    { name: 'plant_id', label: 'Plant', type: 'ref', ref: 'plants', required: true },
    { name: 'compound_id', label: 'Compound', type: 'ref', ref: 'compounds', required: true },
    { name: 'plant_part', label: 'Plant part' },
    { name: 'concentration', label: 'Concentration', help: 'Only a published, measured value. Leave empty otherwise.' },
    { name: 'concentration_unit', label: 'Unit', help: 'e.g. mg/g dry weight' },
    source('source_id', 'Source', true),
    { name: 'note', label: 'Note', type: 'textarea', wide: true },
  ],
  claims: [
    { name: 'subject_type', label: 'Finding is about', type: 'select', options: [{ value: 'plant', label: 'A plant or its extract' }, { value: 'compound', label: 'A single compound' }], required: true },
    { name: 'domain', label: 'Module', type: 'select', options: opt(CLAIM_DOMAINS, { pharmacology: 'Pharmacology', safety: 'Safety & interactions', traditional_use: 'Traditional use' }), required: true },
    { name: 'plant_id', label: 'Plant', type: 'ref', ref: 'plants' },
    { name: 'compound_id', label: 'Compound', type: 'ref', ref: 'compounds' },
    {
      name: 'evidence_level',
      label: 'Evidence category',
      type: 'select',
      options: opt(EVIDENCE_LEVELS, EVIDENCE_LABEL),
      required: true,
      help: 'Choose the category of the study actually cited, not the strongest evidence that exists.',
    },
    { name: 'category', label: 'Category', required: true, suggest: (d) => d.claims.map((c) => c.category), help: 'e.g. Anti-inflammatory, Drug interaction, Toxicity' },
    { name: 'statement', label: 'Finding', type: 'textarea', required: true, wide: true, help: 'What the source reports, in neutral words. No numbers unless they are in the source.' },
    { name: 'mechanism', label: 'Mechanism', type: 'textarea', wide: true },
    { name: 'study_design', label: 'Study design', wide: true },
    { name: 'limitations', label: 'Limitations', type: 'textarea', wide: true },
    source('source_id', 'Source', true),
  ],
  adme_records: [
    { name: 'compound_id', label: 'Compound', type: 'ref', ref: 'compounds', required: true },
    { name: 'phase', label: 'Stage', type: 'select', options: opt(ADME_PHASES, PHASE_LABEL), required: true },
    { name: 'parameter', label: 'Parameter', required: true, help: 'e.g. Cmax, Tmax, half-life, AUC, bioavailability' },
    {
      name: 'data_type',
      label: 'Data type',
      type: 'select',
      options: [
        { value: 'experimental', label: 'Experimental' },
        { value: 'predicted', label: 'Predicted (in silico)' },
        { value: 'review_summary', label: 'Review summary' },
      ],
      required: true,
    },
    { name: 'value', label: 'Reported value', help: 'Exactly as published. Leave empty if only a qualitative finding is reported.' },
    { name: 'unit', label: 'Unit' },
    { name: 'finding', label: 'Qualitative finding', type: 'textarea', wide: true },
    { name: 'species', label: 'Species studied', help: 'e.g. Human; rat' },
    { name: 'route', label: 'Route of administration' },
    { name: 'dose', label: 'Dose' },
    { name: 'formulation', label: 'Formulation' },
    { name: 'study_design', label: 'Study design', wide: true },
    source('source_id', 'Source', true),
  ],
  occurrences: [
    { name: 'plant_id', label: 'Plant', type: 'ref', ref: 'plants', required: true },
    { name: 'gbif_id', label: 'GBIF occurrence ID' },
    { name: 'latitude', label: 'Latitude', type: 'number', required: true },
    { name: 'longitude', label: 'Longitude', type: 'number', required: true },
    { name: 'coordinate_uncertainty_m', label: 'Coordinate uncertainty (m)', type: 'number' },
    { name: 'event_date', label: 'Date of record', help: 'YYYY-MM-DD' },
    { name: 'region_id', label: 'Region', type: 'select', options: REGIONS.map((r) => ({ value: r.id, label: r.name })) },
    { name: 'locality', label: 'Locality', wide: true },
    {
      name: 'basis_of_record',
      label: 'Record type',
      type: 'select',
      options: [
        { value: 'PRESERVED_SPECIMEN', label: 'Herbarium specimen' },
        { value: 'HUMAN_OBSERVATION', label: 'Field observation' },
        { value: 'MATERIAL_CITATION', label: 'Literature citation' },
        { value: 'LIVING_SPECIMEN', label: 'Living specimen' },
      ],
      required: true,
    },
    { name: 'establishment_means', label: 'Establishment means', help: 'Only if the record states it (native, cultivated, introduced…).' },
    { name: 'institution', label: 'Record holder' },
    { name: 'license', label: 'Licence' },
    { name: 'dataset_key', label: 'GBIF dataset key' },
    { name: 'source_url', label: 'Record URL', wide: true },
    source('source_id', 'Source', true),
  ],
  research_questions: [
    { name: 'title', label: 'Question', required: true, wide: true },
    { name: 'rationale', label: 'Rationale', type: 'textarea', required: true, wide: true },
    { name: 'gap_type', label: 'Gap type', type: 'select', options: opt(GAP_TYPES, GAP_LABEL), required: true },
    {
      name: 'origin',
      label: 'Origin',
      type: 'select',
      options: [
        { value: 'curator', label: 'Curator question' },
        { value: 'ai_hypothesis', label: 'AI-suggested hypothesis' },
      ],
      required: true,
    },
    { name: 'plant_id', label: 'Plant', type: 'ref', ref: 'plants' },
    { name: 'compound_id', label: 'Compound', type: 'ref', ref: 'compounds' },
    { name: 'source_ids', label: 'Source identifiers', type: 'list', help: 'Identifiers of references in the library, one per line.', wide: true },
  ],
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)

/** Proposes a stable identifier for a new record from its most descriptive fields. */
export function proposeId(table: TableName, v: Record<string, unknown>): string {
  const s = (k: string) => (typeof v[k] === 'string' ? (v[k] as string) : v[k] != null ? String(v[k]) : '')
  const tail = Date.now().toString(36).slice(-4)
  switch (table) {
    case 'plants':
      return slugify(s('latin_name'))
    case 'compounds':
      return slugify(s('name'))
    case 'sources': {
      const first = s('authors').split(/[;\n]/)[0]?.trim().split(' ')[0] ?? ''
      return slugify(`${first || s('title').split(' ').slice(0, 2).join(' ')} ${s('year')}`)
    }
    case 'plant_compounds':
      return slugify(`${s('plant_id')}--${s('compound_id')}`) + `-${tail}`
    case 'claims':
      return slugify(`${s('plant_id') || s('compound_id')} ${s('category')}`) + `-${tail}`
    case 'adme_records':
      return slugify(`${s('compound_id')} ${s('parameter')}`) + `-${tail}`
    case 'occurrences':
      return s('gbif_id') ? `occ-${slugify(s('gbif_id'))}` : `occ-${slugify(s('plant_id'))}-${tail}`
    case 'research_questions':
      return `q-${slugify(s('title')).slice(0, 50)}`
  }
}

export function recordTitle(table: TableName, r: AnyRecord, d: Dataset): string {
  const rec = r as unknown as Record<string, string | number | null>
  const plant = (id: unknown) => d.plants.find((p) => p.id === id)?.latin_name ?? String(id ?? '')
  const compound = (id: unknown) => d.compounds.find((c) => c.id === id)?.name ?? String(id ?? '')
  switch (table) {
    case 'plants':
      return String(rec.latin_name)
    case 'compounds':
      return String(rec.name)
    case 'sources':
      return String(rec.title)
    case 'plant_compounds':
      return `${plant(rec.plant_id)} → ${compound(rec.compound_id)}`
    case 'claims':
      return `${rec.plant_id ? plant(rec.plant_id) : compound(rec.compound_id)}: ${String(rec.statement).slice(0, 110)}${String(rec.statement).length > 110 ? '…' : ''}`
    case 'adme_records':
      return `${compound(rec.compound_id)}: ${rec.parameter}`
    case 'occurrences':
      return `${plant(rec.plant_id)} at ${Number(rec.latitude).toFixed(3)}, ${Number(rec.longitude).toFixed(3)}`
    case 'research_questions':
      return String(rec.title)
  }
}
