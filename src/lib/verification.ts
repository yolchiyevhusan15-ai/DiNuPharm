import type { DataIndex } from './data'
import { plantMaturity } from './gaps'
import { tr } from './i18n'
import type { Plant } from './types'

/**
 * Six separate statements about a species. Each is true only when a record in the database
 * supports it; none follows from another, and a higher one is never assumed from a lower.
 */
export const VERIFICATION_STEPS = ['taxonomy', 'occurrence', 'traditional', 'phytochemistry', 'experimental', 'clinical'] as const
export type VerificationStep = (typeof VERIFICATION_STEPS)[number]

export const STEP_LABEL: Record<VerificationStep, string> = {
  taxonomy: tr('Name checked against a taxonomic source'),
  occurrence: tr('Occurrence in Uzbekistan documented'),
  traditional: tr('Traditional medicinal use documented'),
  phytochemistry: tr('Chemical composition investigated'),
  experimental: tr('Pharmacological activity studied experimentally'),
  clinical: tr('Clinical evidence available'),
}

export interface StepResult {
  ok: boolean
  /** What the statement rests on, or what is missing. */
  basis: string
}

export function plantVerification(plant: Plant, index: DataIndex): Record<VerificationStep, StepResult> {
  const m = plantMaturity(plant, index)
  const c = plant.checklist
  const occurrences = index.occurrencesOfPlant.get(plant.id)?.length ?? 0
  const links = index.compoundsOfPlant.get(plant.id)?.length ?? 0
  const traditional = (index.claimsOfPlant.get(plant.id) ?? []).filter((x) => x.evidence_level === 'traditional').length
  const experimental = m.counts.in_vitro + m.counts.animal
  const clinical = m.counts.clinical_trial + m.counts.systematic_review

  const taxonomy: StepResult = plant.powo_id
    ? { ok: true, basis: tr('Accepted name read on the Plants of the World Online taxon page') }
    : plant.gbif_key && (!c || (c.match === 'EXACT' && c.taxon_status === 'ACCEPTED'))
      ? { ok: true, basis: tr('Exact match to an accepted species of the GBIF Backbone Taxonomy; not yet compared with Plants of the World Online') }
      : plant.gbif_key && c?.match === 'EXACT'
        ? { ok: false, basis: tr('GBIF lists this name as doubtful; a curator has to check it') }
        : plant.gbif_key
          ? { ok: false, basis: tr('GBIF matched the printed name only approximately; a curator has to confirm it') }
          : { ok: false, basis: tr('No match in the GBIF Backbone Taxonomy; the name is shown as printed in the source') }

  const wcvp = plant.db?.wcvp
  const lotus = plant.db?.lotus
  const occurrence: StepResult =
    occurrences > 0
      ? { ok: true, basis: tr('{0} curated occurrence records', occurrences) }
      : wcvp === 'native' || wcvp === 'introduced'
        ? {
            ok: true,
            basis:
              wcvp === 'native'
                ? tr('The World Checklist of Vascular Plants lists Uzbekistan in the native range')
                : tr('The World Checklist of Vascular Plants lists the species as introduced in Uzbekistan'),
          }
        : c
        ? {
            ok: true,
            basis:
              c.gbif_records === null
                ? tr('Listed for the arid regions of Uzbekistan in the checklist')
                : tr('Listed for the arid regions of Uzbekistan in the checklist; GBIF holds {0} occurrence records for Uzbekistan', c.gbif_records),
          }
        : plant.origin_source_id
          ? { ok: true, basis: tr('Stated by the source cited for its origin status') }
          : { ok: false, basis: tr('No source confirming that the species grows in Uzbekistan has been read') }

  return {
    taxonomy,
    occurrence,
    traditional:
      traditional > 0
        ? { ok: true, basis: tr('{0} sourced records of traditional use', traditional) }
        : c
          ? { ok: true, basis: tr('Counted among the medicinal plants in the checklist; the specific use is not recorded') }
          : { ok: false, basis: tr('No record of traditional use') },
    phytochemistry:
      links > 0
        ? { ok: true, basis: tr('{0} compounds linked with a source', links) }
        : lotus && lotus.compounds > 0 && lotus.references > 0
          ? { ok: true, basis: tr('LOTUS (Wikidata) lists {0} compounds with {1} references; not curated', lotus.compounds, lotus.references) }
          : { ok: false, basis: tr('No compound linked yet') },
    experimental:
      experimental > 0 ? { ok: true, basis: tr('{0} in-vitro or animal findings', experimental) } : { ok: false, basis: tr('No in-vitro or animal finding recorded') },
    clinical:
      clinical > 0
        ? { ok: true, basis: tr('{0} clinical trials or systematic reviews', clinical) }
        : { ok: false, basis: tr('No clinical trial or systematic review recorded') },
  }
}

export interface DatabaseStats {
  total: number
  curated: number
  checklistOnly: number
  awaiting: number
  steps: Record<VerificationStep, number>
  /** Species whose only record of traditional use is their place in the checklist. */
  traditionalChecklistOnly: number
}

/** Counted from the records on every call; nothing here is a stored number. */
export function databaseStats(plants: Plant[], index: DataIndex): DatabaseStats {
  const steps = Object.fromEntries(VERIFICATION_STEPS.map((s) => [s, 0])) as Record<VerificationStep, number>
  let awaiting = 0
  let traditionalChecklistOnly = 0
  for (const p of plants) {
    const v = plantVerification(p, index)
    for (const s of VERIFICATION_STEPS) if (v[s].ok) steps[s]++
    if (p.verification_status === 'unverified') awaiting++
    if (v.traditional.ok && !(index.claimsOfPlant.get(p.id) ?? []).some((x) => x.evidence_level === 'traditional')) traditionalChecklistOnly++
  }
  const checklistOnly = plants.filter((p) => p.checklist?.only).length
  return { total: plants.length, curated: plants.length - checklistOnly, checklistOnly, awaiting, steps, traditionalChecklistOnly }
}
