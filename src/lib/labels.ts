import type { AdmePhase, EvidenceLevel, GapType, OriginStatus, RecordStatus, VerificationStatus } from './types'

export const NOT_ESTABLISHED = 'Not yet established'

export const EVIDENCE_LABEL: Record<EvidenceLevel, string> = {
  traditional: 'Traditional use',
  in_vitro: 'In vitro',
  animal: 'Animal study',
  case_report: 'Case reports',
  clinical_trial: 'Human clinical study',
  systematic_review: 'Systematic review',
  narrative_review: 'Narrative review',
}
export const EVIDENCE_HELP: Record<EvidenceLevel, string> = {
  traditional: 'Documented customary use. It shows how a plant has been used, not that it works or is safe.',
  in_vitro: 'Experiments on cells, enzymes or isolated tissue. Effects may not occur in a living organism.',
  animal: 'Experiments in live animals. Results do not automatically apply to humans.',
  case_report: 'Reports on individual patients or spontaneous adverse-event reports. No control group.',
  clinical_trial: 'A study carried out in human participants.',
  systematic_review: 'A structured synthesis of several human studies, with or without meta-analysis.',
  narrative_review: 'A secondary summary of published work, often dominated by preclinical studies.',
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
export const HUMAN_EVIDENCE: EvidenceLevel[] = ['case_report', 'clinical_trial', 'systematic_review']

export const ORIGIN_LABEL: Record<OriginStatus, string> = {
  native: 'Native',
  endemic: 'Endemic',
  cultivated: 'Cultivated',
  introduced: 'Introduced',
  uncertain: 'Status uncertain',
}

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  source_verified: 'Checked against source',
  citation_verified: 'Citation verified',
  unverified: 'Awaiting verification',
}
export const VERIFICATION_HELP: Record<VerificationStatus, string> = {
  source_verified: 'A curator compared this record with the cited source.',
  citation_verified:
    'The citation was confirmed with a bibliographic service. The statement is a curator summary still to be checked against the full text.',
  unverified: 'Not yet checked by a curator. Treat with caution.',
}

export const STATUS_LABEL: Record<RecordStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  published: 'Published',
  archived: 'Archived',
}

export const PHASE_LABEL: Record<AdmePhase, string> = {
  absorption: 'Absorption',
  distribution: 'Distribution',
  metabolism: 'Metabolism',
  excretion: 'Excretion',
}
export const PHASE_HELP: Record<AdmePhase, string> = {
  absorption: 'How the compound enters the bloodstream',
  distribution: 'Where it travels in the body',
  metabolism: 'How it is chemically transformed',
  excretion: 'How it leaves the body',
}

export const GAP_LABEL: Record<GapType, string> = {
  understudied_plant: 'Understudied plant',
  missing_adme: 'Missing ADME evidence',
  limited_toxicity: 'Limited toxicity research',
  compound_investigation: 'Compound needing investigation',
  clinical_evidence: 'Missing clinical evidence',
  distribution: 'Distribution and status',
}

export const BASIS_LABEL: Record<string, string> = {
  PRESERVED_SPECIMEN: 'Herbarium specimen',
  HUMAN_OBSERVATION: 'Field observation',
  MATERIAL_CITATION: 'Literature citation',
  MATERIAL_SAMPLE: 'Material sample',
  OBSERVATION: 'Observation',
  LIVING_SPECIMEN: 'Living specimen',
  OCCURRENCE: 'Occurrence',
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return NOT_ESTABLISHED
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(iso)
  if (!m) return iso
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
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
