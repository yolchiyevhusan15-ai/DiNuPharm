import { z } from 'zod'
import { fetchExternal } from './http'

/** ClinicalTrials.gov API v2 — https://clinicaltrials.gov/data-api/api — no authentication. */
const API = 'https://clinicaltrials.gov/api/v2/studies'

const study = z.object({
  protocolSection: z.object({
    identificationModule: z.object({ nctId: z.string(), briefTitle: z.string().optional() }),
    statusModule: z
      .object({ overallStatus: z.string().optional(), startDateStruct: z.object({ date: z.string().optional() }).optional() })
      .optional(),
    designModule: z
      .object({
        studyType: z.string().optional(),
        phases: z.array(z.string()).optional(),
        enrollmentInfo: z.object({ count: z.number().optional() }).optional(),
      })
      .optional(),
    conditionsModule: z.object({ conditions: z.array(z.string()).optional() }).optional(),
    armsInterventionsModule: z
      .object({ interventions: z.array(z.object({ name: z.string().optional(), type: z.string().optional() })).optional() })
      .optional(),
  }),
  hasResults: z.boolean().optional(),
})
const response = z.object({ studies: z.array(study).default([]), totalCount: z.number().optional() })

export interface RegisteredTrial {
  nctId: string
  title: string
  status: string | null
  phases: string[]
  studyType: string | null
  enrollment: number | null
  startDate: string | null
  conditions: string[]
  interventions: string[]
  hasResults: boolean
  url: string
}

const pretty = (s: string | undefined | null) => (s ? s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : null)

/**
 * Registered studies mentioning a plant or compound. A registration is a plan,
 * not a result: the interface never presents these rows as clinical evidence.
 */
export async function searchTrials(term: string, pageSize = 10): Promise<{ total: number; trials: RegisteredTrial[] }> {
  const url = `${API}?query.term=${encodeURIComponent(term)}&pageSize=${pageSize}&countTotal=true&format=json`
  const parsed = response.parse(await fetchExternal(url, { source: 'ClinicalTrials.gov', minIntervalMs: 1300 }))
  const trials = parsed.studies.map<RegisteredTrial>((s) => {
    const p = s.protocolSection
    return {
      nctId: p.identificationModule.nctId,
      title: p.identificationModule.briefTitle ?? 'Untitled study',
      status: pretty(p.statusModule?.overallStatus),
      phases: (p.designModule?.phases ?? []).map((ph) => ph.replace('PHASE', 'Phase ').replace('NA', 'Not applicable')),
      studyType: pretty(p.designModule?.studyType),
      enrollment: p.designModule?.enrollmentInfo?.count ?? null,
      startDate: p.statusModule?.startDateStruct?.date ?? null,
      conditions: p.conditionsModule?.conditions ?? [],
      interventions: (p.armsInterventionsModule?.interventions ?? []).map((i) => i.name ?? '').filter(Boolean),
      hasResults: s.hasResults ?? false,
      url: `https://clinicaltrials.gov/study/${p.identificationModule.nctId}`,
    }
  })
  return { total: parsed.totalCount ?? trials.length, trials }
}
