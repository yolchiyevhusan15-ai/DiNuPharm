import type { AdmePhase, EvidenceLevel, GapType, OriginStatus, RecordStatus, VerificationStatus } from './types'
import { tr, trc } from './i18n'

export const NOT_ESTABLISHED = tr('Not yet established')

export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  traditional: tr('Traditional use'),
  in_vitro: tr('In vitro'),
  animal: tr('Animal study'),
  case_report: tr('Case reports'),
  clinical_trial: tr('Human clinical study'),
  systematic_review: tr('Systematic review'),
  narrative_review: tr('Narrative review'),
}
export const EVIDENCE_HELP: Record<EvidenceLevel, string> = {
  traditional: tr('Documented customary use. It shows how a plant has been used, not that it works or is safe.'),
  in_vitro: tr('Experiments on cells, enzymes or isolated tissue. Effects may not occur in a living organism.'),
  animal: tr('Experiments in live animals. Results do not automatically apply to humans.'),
  case_report: tr('Reports on individual patients or spontaneous adverse-event reports. No control group.'),
  clinical_trial: tr('A study carried out in human participants.'),
  systematic_review: tr('A structured synthesis of several human studies, with or without meta-analysis.'),
  narrative_review: tr('A secondary summary of published work, often dominated by preclinical studies.'),
}
/** Display order from weakest to strongest primary evidence; secondary reviews are shown separately. */
export const EVIDENCE_ORDER: EvidenceLevel[] = [
  'traditional',
  'in_vitro',
  'animal',
  'case_report',
  'clinical_trial',
  'systematic_review',
]
/** Short forms for the compact evidence indicator. */
export const EVIDENCE_SHORT: Record<EvidenceLevel, string> = {
  traditional: tr('Traditional'),
  in_vitro: tr('In vitro'),
  animal: tr('Animal'),
  case_report: trc('short', 'Case reports'),
  clinical_trial: tr('Clinical'),
  systematic_review: tr('Syst. review'),
  narrative_review: tr('Narrative review'),
}
export const HUMAN_EVIDENCE: EvidenceLevel[] = ['case_report', 'clinical_trial', 'systematic_review']

export const ORIGIN_LABEL: Record<OriginStatus, string> = {
  native: tr('Native'),
  endemic: tr('Endemic'),
  cultivated: tr('Cultivated'),
  introduced: tr('Introduced'),
  uncertain: tr('Status uncertain'),
}

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  source_verified: tr('Checked against source'),
  citation_verified: tr('Citation verified'),
  unverified: tr('Awaiting verification'),
}
export const VERIFICATION_HELP: Record<VerificationStatus, string> = {
  source_verified: tr('A curator compared this record with the cited source.'),
  citation_verified:
    tr('The citation was confirmed with a bibliographic service. The statement is a curator summary still to be checked against the full text.'),
  unverified: tr('Not yet checked by a curator. Treat with caution.'),
}

export const STATUS_LABEL: Record<RecordStatus, string> = {
  draft: tr('Draft'),
  in_review: tr('In review'),
  published: tr('Published'),
  archived: tr('Archived'),
}

export const PHASE_LABEL: Record<AdmePhase, string> = {
  absorption: tr('Absorption'),
  distribution: tr('Distribution'),
  metabolism: tr('Metabolism'),
  excretion: tr('Excretion'),
}
export const PHASE_HELP: Record<AdmePhase, string> = {
  absorption: tr('How the compound enters the bloodstream'),
  distribution: tr('Where it travels in the body'),
  metabolism: tr('How it is chemically transformed'),
  excretion: tr('How it leaves the body'),
}

export const GAP_LABEL: Record<GapType, string> = {
  understudied_plant: tr('Understudied plant'),
  missing_adme: tr('Missing ADME evidence'),
  limited_toxicity: tr('Limited toxicity research'),
  compound_investigation: tr('Compound needing investigation'),
  clinical_evidence: tr('Missing clinical evidence'),
  distribution: tr('Distribution and status'),
}

export const BASIS_LABEL: Record<string, string> = {
  PRESERVED_SPECIMEN: tr('Herbarium specimen'),
  HUMAN_OBSERVATION: tr('Field observation'),
  MATERIAL_CITATION: tr('Literature citation'),
  MATERIAL_SAMPLE: tr('Material sample'),
  OBSERVATION: tr('Observation'),
  LIVING_SPECIMEN: tr('Living specimen'),
  OCCURRENCE: tr('Occurrence'),
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return NOT_ESTABLISHED
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(iso)
  if (!m) return iso
  const months = tr('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split(' ')
  const [, y, mo, d] = m
  if (!mo) return y
  const name = months[Number(mo) - 1] ?? mo
  return d ? `${Number(d)} ${name} ${y}` : `${name} ${y}`
}

/** Renders a Hill formula with subscripts, e.g. C15H10O7 → C₁₅H₁₀O₇ parts. */
export function formulaParts(formula: string): { text: string; sub: boolean }[] {
  return formula
    .split(/(\d+)/)
    .filter(Boolean)
    .map((text) => ({ text, sub: /^\d+$/.test(text) }))
}
