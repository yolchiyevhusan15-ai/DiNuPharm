import type { DataIndex } from './data'
import { HUMAN_EVIDENCE, PHASE_LABEL } from './labels'
import { ADME_PHASES, type AdmePhase, type Compound, type Dataset, type EvidenceLevel, type GapType, type Plant } from './types'
import { tr, trd } from './i18n'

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
        title: tr('No pharmacokinetic record for {0}', compound.name),
        detail: tr('DiNuPharm holds no absorption, distribution, metabolism or excretion record for this compound.'),
        compound,
      })
    else if (missing.length > 0)
      gaps.push({
        id: `adme-partial-${compound.id}`,
        type: 'missing_adme',
        title: tr('Incomplete ADME coverage for {0}', compound.name),
        detail: tr('No record for: {0}.', missing.map((p) => PHASE_LABEL[p].toLowerCase()).join(', ')),
        compound,
      })
    if (records.length > 0 && records.every((r) => !r.value))
      gaps.push({
        id: `adme-values-${compound.id}`,
        type: 'missing_adme',
        title: tr('No numeric pharmacokinetic parameters for {0}', compound.name),
        detail: tr('Existing records are qualitative. Parameters such as Cmax, Tmax, half-life or AUC have not been extracted from the cited studies.'),
        compound,
      })
    if ((index.claimsOfCompound.get(compound.id) ?? []).length === 0)
      gaps.push({
        id: `claims-none-${compound.id}`,
        type: 'compound_investigation',
        title: tr('No pharmacology or safety record for {0}', compound.name),
        detail: tr('The compound is linked to a source plant, but no pharmacological or safety claim has been curated for it.'),
        compound,
      })
  }
  const uncurated = data.plants.filter((p) => p.checklist?.only)
  if (uncurated.length > 0)
    gaps.push({
      id: 'checklist-uncurated',
      type: 'understudied_plant',
      title: tr('{0} checklist species have no curated profile yet', uncurated.length),
      detail: tr('They are known here only from a published checklist and the GBIF name match. Uses, compounds and effects have not been curated for any of them.'),
    })
  for (const plant of data.plants) {
    if (plant.checklist?.only) continue
    const m = plantMaturity(plant, index)
    if (!m.hasSafety)
      gaps.push({
        id: `safety-none-${plant.id}`,
        type: 'limited_toxicity',
        title: tr('No safety record for {0}', plant.latin_name),
        detail: tr('Neither the plant nor its linked compounds have a curated toxicity, adverse-effect or interaction record.'),
        plant,
      })
    if (!m.hasHuman)
      gaps.push({
        id: `human-none-${plant.id}`,
        type: 'clinical_evidence',
        title: tr('No human evidence recorded for {0}', plant.latin_name),
        detail: tr('Curated claims rest on traditional use, in-vitro or animal data, or secondary reviews only.'),
        plant,
      })
    if (m.total <= 2)
      gaps.push({
        id: `understudied-${plant.id}`,
        type: 'understudied_plant',
        title: tr('{0} has {1} curated claim{2}', plant.latin_name, m.total, m.total === 1 ? '' : 's'),
        detail: tr('Very few findings have been curated for this species and its compounds.'),
        plant,
      })
    if (plant.origin_status === 'uncertain')
      gaps.push({
        id: `origin-${plant.id}`,
        type: 'distribution',
        title: tr('Origin status of {0} in Uzbekistan is uncertain', plant.latin_name),
        detail: trd(plant.origin_note) ?? tr('No source confirming native, cultivated or introduced status has been recorded.'),
        plant,
      })
    if (!plant.conservation_status)
      gaps.push({
        id: `conservation-${plant.id}`,
        type: 'distribution',
        title: tr('Conservation status of {0} not recorded', plant.latin_name),
        detail: tr('No Red Book of Uzbekistan or IUCN assessment has been entered with a source.'),
        plant,
      })
    const links = index.compoundsOfPlant.get(plant.id) ?? []
    if (links.length > 0 && links.every((l) => !l.concentration))
      gaps.push({
        id: `concentration-${plant.id}`,
        type: 'compound_investigation',
        title: tr('No measured compound concentrations for {0}', plant.latin_name),
        detail: tr('Compounds are linked to this plant, but no published concentration has been recorded for any of them.'),
        plant,
      })
  }
  return gaps
}
