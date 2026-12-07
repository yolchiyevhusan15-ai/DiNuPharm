import { z } from 'zod'

/* ---------- shared vocabularies ---------- */

export const RECORD_STATUSES = ['draft', 'in_review', 'published', 'archived'] as const
export const VERIFICATION_STATUSES = ['source_verified', 'citation_verified', 'unverified'] as const
export const EVIDENCE_LEVELS = [
  'traditional',
  'in_vitro',
  'animal',
  'case_report',
  'clinical_trial',
  'systematic_review',
  'narrative_review',
] as const
export const ORIGIN_STATUSES = ['native', 'endemic', 'cultivated', 'introduced', 'uncertain'] as const
export const SOURCE_TYPES = [
  'journal_article',
  'review',
  'systematic_review',
  'clinical_trial',
  'case_report',
  'database',
  'book',
  'official',
] as const
export const ADME_PHASES = ['absorption', 'distribution', 'metabolism', 'excretion'] as const
export const CLAIM_DOMAINS = ['pharmacology', 'safety', 'traditional_use'] as const
export const SAFETY_CATEGORIES = ['Adverse effect', 'Toxicity', 'Contraindication', 'Drug interaction'] as const
export const GAP_TYPES = [
  'understudied_plant',
  'missing_adme',
  'limited_toxicity',
  'compound_investigation',
  'clinical_evidence',
  'distribution',
] as const
export const COMPOUND_CLASSES = [
  'Flavonoid',
  'Alkaloid',
  'Saponin',
  'Glycoside',
  'Terpenoid',
  'Phenolic acid',
  'Naphthodianthrone',
  'Phloroglucinol',
  'Other',
] as const

export type RecordStatus = (typeof RECORD_STATUSES)[number]
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number]
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number]
export type OriginStatus = (typeof ORIGIN_STATUSES)[number]
export type AdmePhase = (typeof ADME_PHASES)[number]
export type ClaimDomain = (typeof CLAIM_DOMAINS)[number]
export type GapType = (typeof GAP_TYPES)[number]
export type Role = 'viewer' | 'curator' | 'admin'

/* ---------- field helpers ---------- */

const slug = z
  .string()
  .trim()
  .min(2, 'At least 2 characters')
  .max(80)
  .regex(/^[a-z0-9][a-z0-9-]*$/, 'Lowercase letters, digits and hyphens only')
/** Optional text: empty strings and missing keys become null so "missing" is always explicit. */
const optText = z
  .union([z.string(), z.null()])
  .transform((v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null))
  .default(null)
const optNumber = z
  .union([z.number(), z.string(), z.null()])
  .transform((v, ctx) => {
    if (v === null || v === '') return null
    const n = typeof v === 'number' ? v : Number(v)
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: 'custom', message: 'Must be a number' })
      return z.NEVER
    }
    return n
  })
  .default(null)
const textList = z
  .union([z.array(z.string()), z.string(), z.null()])
  .transform((v) => {
    const arr = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[;\n]/) : []
    return arr.map((s) => s.trim()).filter(Boolean)
  })
  .default([])
const isoDate = z
  .union([z.string(), z.null()])
  .transform((v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null))
  .default(null)
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Use the format YYYY-MM-DD')

const provenance = {
  status: z.enum(RECORD_STATUSES).default('draft'),
  verification_status: z.enum(VERIFICATION_STATUSES).default('unverified'),
  last_reviewed: isoDate,
}

/* ---------- entity schemas (column names match the database) ---------- */

export const sourceSchema = z.object({
  id: slug,
  source_type: z.enum(SOURCE_TYPES),
  title: z.string().trim().min(3, 'Title is required'),
  authors: textList,
  journal: optText,
  year: optNumber.refine((v) => v === null || (Number.isInteger(v) && v >= 1500 && v <= 2100), 'Enter a valid year'),
  publication_date: optText,
  volume: optText,
  issue: optText,
  pages: optText,
  doi: optText.refine((v) => v === null || /^10\.\d{4,9}\/\S+$/.test(v), 'A DOI looks like 10.1234/abc'),
  pmid: optText.refine((v) => v === null || /^\d{1,9}$/.test(v), 'A PMID contains digits only'),
  url: optText.refine((v) => v === null || /^https?:\/\/\S+$/.test(v), 'Enter a full http(s) URL'),
  accessed_date: isoDate,
  keywords: textList,
  metadata_verified_via: optText,
  notes: optText,
  ...provenance,
})

export const plantSchema = z.object({
  id: slug,
  latin_name: z.string().trim().min(3, 'Latin name is required'),
  author: optText,
  family: z.string().trim().min(2, 'Family is required'),
  genus: z.string().trim().min(2, 'Genus is required'),
  plant_order: optText,
  plant_class: optText,
  uz_name: optText,
  ru_name: optText,
  en_name: optText,
  synonyms: textList,
  category: optText,
  life_form: optText,
  description: optText,
  description_source_id: optText,
  habitat: optText,
  habitat_source_id: optText,
  origin_status: z.enum(ORIGIN_STATUSES).default('uncertain'),
  origin_note: optText,
  origin_source_id: optText,
  native_range: optText,
  parts_used: textList,
  parts_source_id: optText,
  conservation_status: optText,
  conservation_source_id: optText,
  powo_id: optText,
  gbif_key: optNumber,
  featured: z.boolean().default(false),
  ...provenance,
})

export const compoundSchema = z.object({
  id: slug,
  name: z.string().trim().min(2, 'Name is required'),
  compound_class: z.string().trim().min(2, 'Class is required'),
  subclass: optText,
  formula: optText.refine((v) => v === null || /^([A-Z][a-z]?\d*)+$/.test(v), 'Use a Hill formula such as C15H10O7'),
  molecular_weight: optNumber,
  pubchem_cid: optNumber,
  inchikey: optText.refine((v) => v === null || /^[A-Z]{14}-[A-Z]{10}-[A-Z]$/.test(v), 'Not a valid InChIKey'),
  synonyms: textList,
  description: optText,
  description_source_id: optText,
  ...provenance,
})

export const plantCompoundSchema = z.object({
  id: slug,
  plant_id: z.string().min(1, 'Choose a plant'),
  compound_id: z.string().min(1, 'Choose a compound'),
  plant_part: optText,
  concentration: optText,
  concentration_unit: optText,
  note: optText,
  source_id: z.string().min(1, 'A source is required'),
  ...provenance,
})

export const claimSchema = z
  .object({
    id: slug,
    subject_type: z.enum(['plant', 'compound']),
    plant_id: optText,
    compound_id: optText,
    domain: z.enum(CLAIM_DOMAINS),
    category: z.string().trim().min(2, 'Category is required'),
    statement: z.string().trim().min(10, 'Describe the finding'),
    mechanism: optText,
    evidence_level: z.enum(EVIDENCE_LEVELS),
    study_design: optText,
    limitations: optText,
    source_id: z.string().min(1, 'Every claim needs a source'),
    ...provenance,
  })
  .superRefine((v, ctx) => {
    if (v.subject_type === 'plant' && !v.plant_id) ctx.addIssue({ code: 'custom', path: ['plant_id'], message: 'Choose a plant' })
    if (v.subject_type === 'compound' && !v.compound_id)
      ctx.addIssue({ code: 'custom', path: ['compound_id'], message: 'Choose a compound' })
  })
  .transform((v) => ({
    ...v,
    plant_id: v.subject_type === 'plant' ? v.plant_id : null,
    compound_id: v.subject_type === 'compound' ? v.compound_id : null,
  }))

export const admeSchema = z
  .object({
    id: slug,
    compound_id: z.string().min(1, 'Choose a compound'),
    phase: z.enum(ADME_PHASES),
    parameter: z.string().trim().min(1, 'Parameter is required'),
    value: optText,
    unit: optText,
    finding: optText,
    species: optText,
    dose: optText,
    formulation: optText,
    route: optText,
    study_design: optText,
    data_type: z.enum(['experimental', 'predicted', 'review_summary']).default('experimental'),
    source_id: z.string().min(1, 'A source is required'),
    ...provenance,
  })
  .superRefine((v, ctx) => {
    if (!v.value && !v.finding)
      ctx.addIssue({ code: 'custom', path: ['finding'], message: 'Give a reported value or a qualitative finding' })
    if (v.value && !v.unit && !/^[^\d]*$/.test(v.value) && !/%/.test(v.value))
      ctx.addIssue({ code: 'custom', path: ['unit'], message: 'A numeric value needs a unit' })
  })

export const occurrenceSchema = z.object({
  id: slug,
  plant_id: z.string().min(1, 'Choose a plant'),
  gbif_id: optText,
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  coordinate_uncertainty_m: optNumber,
  event_date: optText,
  region_id: optText,
  locality: optText,
  basis_of_record: z.string().trim().min(2, 'Basis of record is required'),
  establishment_means: optText,
  institution: optText,
  dataset_key: optText,
  license: optText,
  source_url: optText,
  source_id: z.string().min(1, 'A source is required'),
  ...provenance,
})

export const researchQuestionSchema = z.object({
  id: slug,
  title: z.string().trim().min(5, 'Title is required'),
  rationale: z.string().trim().min(10, 'Explain the rationale'),
  gap_type: z.enum(GAP_TYPES),
  origin: z.enum(['ai_hypothesis', 'curator']),
  plant_id: optText,
  compound_id: optText,
  source_ids: textList,
  ...provenance,
})

export type Source = z.output<typeof sourceSchema>
/**
 * What a published species checklist and the GBIF API say about a plant. It is attached in
 * the browser to the plants read from the database (see `data/checklist`); it is never
 * stored with a curated record and no curator has reviewed it.
 */
export interface ChecklistInfo {
  source_id: string
  /** True when the species has no curated profile and is known from the checklist alone. */
  only: boolean
  /** The names as printed in the source, synonyms and subspecies included. */
  printed_names: string[]
  family_printed: string | null
  /** How GBIF matched the printed name: EXACT, FUZZY, or NONE when it found no species. */
  match: 'EXACT' | 'FUZZY' | 'NONE'
  confidence: number | null
  /** Key of the species in the GBIF Backbone Taxonomy; null without a match. */
  gbif_key: number | null
  /** Status of the species in the GBIF Backbone: ACCEPTED or DOUBTFUL; null without a match. */
  taxon_status: string | null
  /** GBIF occurrence records for Uzbekistan, in total and by region (ISO 3166-2). */
  gbif_records: number | null
  gbif_regions: Record<string, number>
  built: string
}
export type WcvpStatus = 'native' | 'introduced' | 'not_listed' | 'absent'
export interface DbPaper {
  title?: string
  doi?: string
  pmid?: string
  pmcid?: string
  year?: string
  journal?: string
  cited?: number
  license?: string
}
/**
 * What public databases returned for a species on the build date of the enrichment file
 * (see `scripts/checklist/enrich.py`). These are records found automatically: they are shown
 * with their source and are never treated as a curated finding or as evidence of an effect.
 */
export interface DbInfo {
  built: string
  /** Status of Uzbekistan in the range of the species in WCVP (Kew); null when unknown. */
  wcvp: WcvpStatus | null
  names: Partial<Record<'uz' | 'ru' | 'en', { name: string; source: string }>>
  wikidata: string | null
  /** LOTUS structure-organism pairs held in Wikidata. */
  lotus: { compounds: number; references: number } | null
  /** Europe PMC: papers naming the species in the title or abstract. */
  papers: { total: number; uzbekistan: number | null; oa_reviews: number | null; most_cited: DbPaper | null; oa_review: DbPaper | null } | null
  /** ClinicalTrials.gov: registered studies naming the species as an intervention. */
  trials: { total: number; studies: { nct: string; title?: string; phase?: string; status?: string }[] } | null
}
export type Plant = z.output<typeof plantSchema> & { checklist?: ChecklistInfo; db?: DbInfo }
export type Compound = z.output<typeof compoundSchema>
export type PlantCompound = z.output<typeof plantCompoundSchema>
export type Claim = z.output<typeof claimSchema>
export type AdmeRecord = z.output<typeof admeSchema>
export type Occurrence = z.output<typeof occurrenceSchema>
export type ResearchQuestion = z.output<typeof researchQuestionSchema>

export const TABLES = {
  sources: sourceSchema,
  plants: plantSchema,
  compounds: compoundSchema,
  plant_compounds: plantCompoundSchema,
  claims: claimSchema,
  adme_records: admeSchema,
  occurrences: occurrenceSchema,
  research_questions: researchQuestionSchema,
} as const
export type TableName = keyof typeof TABLES
export const TABLE_NAMES = Object.keys(TABLES) as TableName[]

export interface Dataset {
  sources: Source[]
  plants: Plant[]
  compounds: Compound[]
  plant_compounds: PlantCompound[]
  claims: Claim[]
  adme_records: AdmeRecord[]
  occurrences: Occurrence[]
  research_questions: ResearchQuestion[]
}
export type AnyRecord = Dataset[TableName][number]

export interface Revision {
  id: number | string
  entity_type: string
  entity_id: string
  action: 'insert' | 'update' | 'delete'
  actor_email: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  created_at: string
}

export interface Profile {
  id: string
  email: string
  full_name: string | null
  role: Role
}

export const emptyDataset = (): Dataset => ({
  sources: [],
  plants: [],
  compounds: [],
  plant_compounds: [],
  claims: [],
  adme_records: [],
  occurrences: [],
  research_questions: [],
})
