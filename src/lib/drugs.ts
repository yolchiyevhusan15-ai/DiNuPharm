import type { DataIndex } from './data'
import type { AdmeRecord, Claim, Compound, Dataset, EvidenceLevel, Plant, ResearchQuestion } from './types'

/**
 * The reader's view of a compound: where it comes from, what it is used for, how the body
 * handles it and what is still open. Everything is derived from the curated records; a
 * compound counts as a medicine only when a sourced "Medical use" finding says so.
 */
export type DrugStage = 'medicine' | 'investigational' | 'studied'

export const MEDICAL_USE = 'Medical use'
export const INVESTIGATIONAL_USE = 'Investigational use'

export interface PkFact {
  parameter: string
  record: AdmeRecord
}

export interface DrugSummary {
  compound: Compound
  stage: DrugStage
  plants: Plant[]
  /** The finding that best says what the compound is used or studied for. */
  use: Claim | null
  /**
   * Set when no finding names the compound itself and `use` is a finding about a
   * preparation of this source plant. It must be shown as such, never as a property
   * of the pure compound.
   */
  usePlant: Plant | null
  pk: AdmeRecord[]
  pkFacts: PkFact[]
  safety: Claim[]
  questions: ResearchQuestion[]
}

const RANK: Record<EvidenceLevel, number> = {
  systematic_review: 6,
  clinical_trial: 5,
  case_report: 4,
  animal: 3,
  in_vitro: 2,
  narrative_review: 1,
  traditional: 0,
}

const KEY_PARAMETERS = ['Cmax', 'Tmax', 'Half-life']

export function summariseDrug(compound: Compound, data: Dataset, index: DataIndex): DrugSummary {
  const claims = index.claimsOfCompound.get(compound.id) ?? []
  const pharmacology = claims.filter((c) => c.domain === 'pharmacology')
  const medical = pharmacology.find((c) => c.category === MEDICAL_USE)
  const investigational = pharmacology.find((c) => c.category === INVESTIGATIONAL_USE)
  const strongest = [...pharmacology].sort((a, b) => RANK[b.evidence_level] - RANK[a.evidence_level])[0]
  const plants = [...new Set((index.plantsOfCompound.get(compound.id) ?? []).map((l) => l.plant_id))]
    .map((id) => index.plant.get(id))
    .filter((p): p is Plant => Boolean(p))
  const ofPlants = plants
    .flatMap((p) => index.claimsOfPlant.get(p.id) ?? [])
    .filter((c) => c.domain !== 'safety' && !c.compound_id)
    .sort((a, b) => RANK[b.evidence_level] - RANK[a.evidence_level])[0]
  const own = medical ?? investigational ?? strongest ?? null
  const pk = index.admeOfCompound.get(compound.id) ?? []
  const numeric = pk.filter((r) => r.value)
  const pkFacts = KEY_PARAMETERS.flatMap((parameter) => {
    const rows = numeric.filter((r) => r.parameter === parameter)
    const record = rows.find((r) => (r.species ?? '').toLowerCase() === 'human') ?? rows[0]
    return record ? [{ parameter, record }] : []
  })
  return {
    compound,
    stage: medical ? 'medicine' : investigational ? 'investigational' : 'studied',
    plants,
    use: own ?? ofPlants ?? null,
    usePlant: !own && ofPlants ? (index.plant.get(ofPlants.plant_id ?? '') ?? null) : null,
    pk,
    pkFacts,
    safety: claims.filter((c) => c.domain === 'safety'),
    questions: data.research_questions.filter((q) => q.compound_id === compound.id),
  }
}

const STAGE_ORDER: Record<DrugStage, number> = { medicine: 0, investigational: 1, studied: 2 }

export function allDrugs(data: Dataset, index: DataIndex): DrugSummary[] {
  return data.compounds
    .map((c) => summariseDrug(c, data, index))
    .sort((a, b) => STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || b.pkFacts.length - a.pkFacts.length || a.compound.name.localeCompare(b.compound.name))
}

/** What the database holds, and does not hold, about one compound. */
export interface KnowledgeRow {
  drug: DrugSummary
  cells: Record<KnowledgeKey, boolean>
  missing: number
}

export const KNOWLEDGE_KEYS = ['sourcePlant', 'content', 'humanUse', 'humanPk', 'pkValues', 'safety'] as const
export type KnowledgeKey = (typeof KNOWLEDGE_KEYS)[number]

const HUMAN_LEVELS: EvidenceLevel[] = ['systematic_review', 'clinical_trial', 'case_report']
const isHuman = (species: string | null) => (species ?? '').toLowerCase().includes('human')

export function knowledgeMap(data: Dataset, index: DataIndex): KnowledgeRow[] {
  return allDrugs(data, index)
    .map((drug) => {
      const links = index.plantsOfCompound.get(drug.compound.id) ?? []
      const claims = index.claimsOfCompound.get(drug.compound.id) ?? []
      const cells: Record<KnowledgeKey, boolean> = {
        sourcePlant: links.length > 0,
        content: links.some((l) => Boolean(l.concentration)),
        humanUse: claims.some((c) => c.domain === 'pharmacology' && HUMAN_LEVELS.includes(c.evidence_level)),
        humanPk: drug.pk.some((r) => isHuman(r.species)),
        pkValues: drug.pk.some((r) => Boolean(r.value)),
        safety: drug.safety.length > 0,
      }
      return { drug, cells, missing: KNOWLEDGE_KEYS.filter((k) => !cells[k]).length }
    })
    .sort((a, b) => STAGE_ORDER[a.drug.stage] - STAGE_ORDER[b.drug.stage] || a.missing - b.missing || a.drug.compound.name.localeCompare(b.drug.compound.name))
}
