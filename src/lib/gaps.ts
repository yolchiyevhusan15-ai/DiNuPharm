import type { DataIndex } from './data'
import { HUMAN_EVIDENCE } from './labels'
import { ADME_PHASES, type AdmePhase, type Compound, type Dataset, type EvidenceLevel, type GapType, type Plant } from './types'

/**
 * Gaps are computed from what DiNuPharm currently holds. A gap therefore means
 * "no record in this database", which is not the same as "no study exists".
 */
export interface DerivedGap {
  id: string
  type: GapType
  title: string
  detail: string
  plant?: Plant
  compound?: Compound
}

export interface Maturity {
  counts: Record<EvidenceLevel, number>
  total: number
  hasHuman: boolean
  hasSafety: boolean
  admePhases: AdmePhase[]
}

const zeroCounts = (): Record<EvidenceLevel, number> => ({
  traditional: 0,
  in_vitro: 0,
  animal: 0,
  case_report: 0,
  clinical_trial: 0,
  systematic_review: 0,
  narrative_review: 0,
})

export function plantMaturity(plant: Plant, index: DataIndex): Maturity {
  const links = index.compoundsOfPlant.get(plant.id) ?? []
  const claims = [
    ...(index.claimsOfPlant.get(plant.id) ?? []),
    ...links.flatMap((l) => index.claimsOfCompound.get(l.compound_id) ?? []),
  ]
  const counts = zeroCounts()
  for (const c of claims) counts[c.evidence_level]++
  const phases = new Set<AdmePhase>()
  for (const l of links) for (const a of index.admeOfCompound.get(l.compound_id) ?? []) phases.add(a.phase)
  return {
    counts,
    total: claims.length,
    hasHuman: HUMAN_EVIDENCE.some((l) => counts[l] > 0),
    hasSafety: claims.some((c) => c.domain === 'safety'),
    admePhases: ADME_PHASES.filter((p) => phases.has(p)),
  }
}

export function compoundMaturity(compound: Compound, index: DataIndex): Maturity {
  const claims = index.claimsOfCompound.get(compound.id) ?? []
  const counts = zeroCounts()
  for (const c of claims) counts[c.evidence_level]++
  const phases = new Set((index.admeOfCompound.get(compound.id) ?? []).map((a) => a.phase))
  return {
    counts,
    total: claims.length,
    hasHuman: HUMAN_EVIDENCE.some((l) => counts[l] > 0),
    hasSafety: claims.some((c) => c.domain === 'safety'),
    admePhases: ADME_PHASES.filter((p) => phases.has(p)),
  }
}

export function deriveGaps(data: Dataset, index: DataIndex): DerivedGap[] {
  const gaps: DerivedGap[] = []
  for (const compound of data.compounds) {
    const records = index.admeOfCompound.get(compound.id) ?? []
    const present = new Set(records.map((r) => r.phase))
    const missing = ADME_PHASES.filter((p) => !present.has(p))
    if (missing.length === ADME_PHASES.length)
      gaps.push({
        id: `adme-none-${compound.id}`,
        type: 'missing_adme',
        title: `No pharmacokinetic record for ${compound.name}`,
        detail: 'DiNuPharm holds no absorption, distribution, metabolism or excretion record for this compound.',
        compound,
      })
    else if (missing.length > 0)
      gaps.push({
        id: `adme-partial-${compound.id}`,
        type: 'missing_adme',
        title: `Incomplete ADME coverage for ${compound.name}`,
        detail: `No record for: ${missing.join(', ')}.`,
        compound,
      })
    if (records.length > 0 && records.every((r) => !r.value))
      gaps.push({
        id: `adme-values-${compound.id}`,
        type: 'missing_adme',
        title: `No numeric pharmacokinetic parameters for ${compound.name}`,
        detail: 'Existing records are qualitative. Parameters such as Cmax, Tmax, half-life or AUC have not been extracted from the cited studies.',
        compound,
      })
    if ((index.claimsOfCompound.get(compound.id) ?? []).length === 0)
      gaps.push({
        id: `claims-none-${compound.id}`,
        type: 'compound_investigation',
        title: `No pharmacology or safety record for ${compound.name}`,
        detail: 'The compound is linked to a source plant, but no pharmacological or safety claim has been curated for it.',
        compound,
      })
  }
  for (const plant of data.plants) {
    const m = plantMaturity(plant, index)
    if (!m.hasSafety)
      gaps.push({
        id: `safety-none-${plant.id}`,
        type: 'limited_toxicity',
        title: `No safety record for ${plant.latin_name}`,
        detail: 'Neither the plant nor its linked compounds have a curated toxicity, adverse-effect or interaction record.',
        plant,
      })
    if (!m.hasHuman)
      gaps.push({
        id: `human-none-${plant.id}`,
        type: 'clinical_evidence',
        title: `No human evidence recorded for ${plant.latin_name}`,
        detail: 'Curated claims rest on traditional use, in-vitro or animal data, or secondary reviews only.',
        plant,
      })
    if (m.total <= 2)
      gaps.push({
        id: `understudied-${plant.id}`,
        type: 'understudied_plant',
        title: `${plant.latin_name} has ${m.total} curated claim${m.total === 1 ? '' : 's'}`,
        detail: 'Very few findings have been curated for this species and its compounds.',
        plant,
      })
    if (plant.origin_status === 'uncertain')
      gaps.push({
        id: `origin-${plant.id}`,
        type: 'distribution',
        title: `Origin status of ${plant.latin_name} in Uzbekistan is uncertain`,
        detail: plant.origin_note ?? 'No source confirming native, cultivated or introduced status has been recorded.',
        plant,
      })
    if (!plant.conservation_status)
      gaps.push({
        id: `conservation-${plant.id}`,
        type: 'distribution',
        title: `Conservation status of ${plant.latin_name} not recorded`,
        detail: 'No Red Book of Uzbekistan or IUCN assessment has been entered with a source.',
        plant,
      })
    const links = index.compoundsOfPlant.get(plant.id) ?? []
    if (links.length > 0 && links.every((l) => !l.concentration))
      gaps.push({
        id: `concentration-${plant.id}`,
        type: 'compound_investigation',
        title: `No measured compound concentrations for ${plant.latin_name}`,
        detail: 'Compounds are linked to this plant, but no published concentration has been recorded for any of them.',
        plant,
      })
  }
  return gaps
}
