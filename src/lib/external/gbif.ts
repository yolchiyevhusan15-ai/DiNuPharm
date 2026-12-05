import { z } from 'zod'
import { fetchExternal } from './http'

/** GBIF REST API v1 — https://techdocs.gbif.org/en/openapi/ — no authentication for search. */
const API = 'https://api.gbif.org/v1'
const opts = { source: 'GBIF', minIntervalMs: 250 }

const media = z.object({
  type: z.string().optional(),
  identifier: z.string().optional(),
  license: z.string().optional(),
  rightsHolder: z.string().optional(),
  creator: z.string().optional(),
  references: z.string().optional(),
})
const occurrence = z.object({
  key: z.number(),
  decimalLatitude: z.number().optional(),
  decimalLongitude: z.number().optional(),
  coordinateUncertaintyInMeters: z.number().optional(),
  eventDate: z.string().optional(),
  stateProvince: z.string().optional(),
  locality: z.string().optional(),
  verbatimLocality: z.string().optional(),
  basisOfRecord: z.string().optional(),
  establishmentMeans: z.string().optional(),
  institutionCode: z.string().optional(),
  datasetKey: z.string().optional(),
  datasetName: z.string().optional(),
  license: z.string().optional(),
  recordedBy: z.string().optional(),
  scientificName: z.string().optional(),
  media: z.array(media).optional(),
})
const searchResponse = z.object({
  count: z.number(),
  endOfRecords: z.boolean().optional(),
  results: z.array(occurrence),
})
export type GbifOccurrence = z.infer<typeof occurrence>

export function licenseLabel(url: string | undefined | null): string {
  if (!url) return 'Licence not stated'
  if (url.includes('publicdomain/zero')) return 'CC0 1.0'
  if (url.includes('licenses/by-nc')) return 'CC BY-NC 4.0'
  if (url.includes('licenses/by/')) return 'CC BY 4.0'
  return url
}

export interface LiveOccurrence {
  gbifId: string
  latitude: number
  longitude: number
  uncertaintyM: number | null
  eventDate: string | null
  locality: string | null
  basisOfRecord: string
  establishmentMeans: string | null
  institution: string | null
  datasetKey: string | null
  license: string
  url: string
}

export async function searchOccurrences(taxonKey: number, limit = 100, offset = 0): Promise<{ total: number; records: LiveOccurrence[] }> {
  const url = `${API}/occurrence/search?country=UZ&taxonKey=${taxonKey}&hasCoordinate=true&hasGeospatialIssue=false&limit=${limit}&offset=${offset}`
  const parsed = searchResponse.parse(await fetchExternal(url, opts))
  const records = parsed.results
    .filter((r) => typeof r.decimalLatitude === 'number' && typeof r.decimalLongitude === 'number')
    .map<LiveOccurrence>((r) => ({
      gbifId: String(r.key),
      latitude: r.decimalLatitude!,
      longitude: r.decimalLongitude!,
      uncertaintyM: r.coordinateUncertaintyInMeters ?? null,
      eventDate: r.eventDate ? r.eventDate.slice(0, 10) : null,
      locality: r.locality ?? r.verbatimLocality ?? null,
      basisOfRecord: r.basisOfRecord ?? 'OCCURRENCE',
      establishmentMeans: r.establishmentMeans ?? null,
      institution: r.institutionCode ?? null,
      datasetKey: r.datasetKey ?? null,
      license: licenseLabel(r.license),
      url: `https://www.gbif.org/occurrence/${r.key}`,
    }))
  return { total: parsed.count, records }
}

export interface PlantPhoto {
  url: string
  creator: string
  license: string
  recordUrl: string
}

const OPEN = ['publicdomain/zero', 'licenses/by/', 'licenses/by-nc/']

/**
 * First openly licensed photograph attached to a GBIF occurrence of the taxon.
 * Records from Uzbekistan are preferred; attribution and licence travel with the photo.
 */
export async function findPhoto(taxonKey: number): Promise<PlantPhoto | null> {
  for (const country of ['&country=UZ', '']) {
    const url = `${API}/occurrence/search?taxonKey=${taxonKey}&mediaType=StillImage&limit=12${country}`
    const parsed = searchResponse.parse(await fetchExternal(url, opts))
    for (const r of parsed.results)
      for (const m of r.media ?? []) {
        if (m.type !== 'StillImage' || !m.identifier?.startsWith('https://')) continue
        if (!m.license || !OPEN.some((l) => m.license!.includes(l))) continue
        return {
          url: m.identifier,
          creator: m.rightsHolder ?? m.creator ?? r.recordedBy ?? 'Unknown author',
          license: licenseLabel(m.license),
          recordUrl: `https://www.gbif.org/occurrence/${r.key}`,
        }
      }
  }
  return null
}

const match = z.object({
  usageKey: z.number().optional(),
  scientificName: z.string().optional(),
  status: z.string().optional(),
  matchType: z.string().optional(),
  family: z.string().optional(),
  order: z.string().optional(),
  class: z.string().optional(),
  genus: z.string().optional(),
})
export type GbifMatch = z.infer<typeof match>

/** Name matching against the GBIF backbone, used by curators when adding a plant. */
export async function matchName(name: string): Promise<GbifMatch> {
  return match.parse(await fetchExternal(`${API}/species/match?name=${encodeURIComponent(name)}`, opts))
}
