import { z } from 'zod'
import { CONTACT_EMAIL, TOOL_NAME, fetchExternal } from './http'

/** A publication found in an external bibliographic service (not yet curated in DiNuPharm). */
export interface ExternalArticle {
  provider: 'Europe PMC' | 'PubMed' | 'Crossref'
  title: string
  authors: string[]
  journal: string | null
  year: number | null
  publicationDate: string | null
  volume: string | null
  issue: string | null
  pages: string | null
  doi: string | null
  pmid: string | null
  abstract: string | null
  type: string | null
  url: string
}

const clean = (s: string | undefined | null) => (s ? s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : null)

/* ---------------- Europe PMC RESTful API (no key) ---------------- */

const epmcResult = z.object({
  id: z.string().optional(),
  source: z.string().optional(),
  pmid: z.string().optional(),
  doi: z.string().optional(),
  title: z.string().optional(),
  authorString: z.string().optional(),
  journalTitle: z.string().optional(),
  journalInfo: z
    .object({ volume: z.string().optional(), issue: z.string().optional(), journal: z.object({ title: z.string().optional() }).optional() })
    .optional(),
  pubYear: z.string().optional(),
  pageInfo: z.string().optional(),
  abstractText: z.string().optional(),
  firstPublicationDate: z.string().optional(),
  pubTypeList: z.object({ pubType: z.array(z.string()) }).optional(),
})
const epmcResponse = z.object({
  hitCount: z.number().optional(),
  resultList: z.object({ result: z.array(epmcResult) }).optional(),
})

const EPMC = 'https://www.ebi.ac.uk/europepmc/webservices/rest'
const epmcOpts = { source: 'Europe PMC', minIntervalMs: 200 }

function fromEpmc(r: z.infer<typeof epmcResult>): ExternalArticle {
  return {
    provider: 'Europe PMC',
    title: clean(r.title) ?? 'Untitled record',
    authors: (r.authorString ?? '').replace(/\.$/, '').split(', ').filter(Boolean),
    journal: r.journalInfo?.journal?.title ?? r.journalTitle ?? null,
    year: r.pubYear ? Number(r.pubYear) : null,
    publicationDate: r.firstPublicationDate ?? null,
    volume: r.journalInfo?.volume ?? null,
    issue: r.journalInfo?.issue ?? null,
    pages: r.pageInfo ?? null,
    doi: r.doi ?? null,
    pmid: r.pmid ?? null,
    abstract: clean(r.abstractText),
    type: r.pubTypeList?.pubType?.[0] ?? null,
    url: r.source && r.id ? `https://europepmc.org/article/${r.source}/${r.id}` : 'https://europepmc.org/',
  }
}

export async function searchEuropePmc(query: string, pageSize = 10): Promise<{ total: number; articles: ExternalArticle[] }> {
  const url = `${EPMC}/search?query=${encodeURIComponent(query)}&format=json&resultType=core&pageSize=${pageSize}`
  const parsed = epmcResponse.parse(await fetchExternal(url, epmcOpts))
  return { total: parsed.hitCount ?? 0, articles: (parsed.resultList?.result ?? []).map(fromEpmc) }
}

/** Abstracts are never stored in DiNuPharm; they are fetched from Europe PMC when a reader asks. */
export async function abstractFor(ref: { doi?: string | null; pmid?: string | null }): Promise<ExternalArticle | null> {
  const query = ref.pmid ? `EXT_ID:${ref.pmid} AND SRC:MED` : ref.doi ? `DOI:"${ref.doi}"` : null
  if (!query) return null
  const { articles } = await searchEuropePmc(query, 1)
  return articles[0] ?? null
}

/* ---------------- NCBI E-utilities (PubMed) ---------------- */

const EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils'
// Without an API key NCBI allows 3 requests per second. A key must never be placed in
// browser code; route requests through a server-side function if higher limits are needed.
const ncbiOpts = { source: 'PubMed', minIntervalMs: 400 }
const ncbiParams = `&tool=${TOOL_NAME}${CONTACT_EMAIL ? `&email=${encodeURIComponent(CONTACT_EMAIL)}` : ''}`

const esearch = z.object({ esearchresult: z.object({ count: z.string().optional(), idlist: z.array(z.string()).default([]) }) })
const esummaryDoc = z.object({
  uid: z.string(),
  title: z.string().optional(),
  authors: z.array(z.object({ name: z.string() })).optional(),
  fulljournalname: z.string().optional(),
  source: z.string().optional(),
  pubdate: z.string().optional(),
  volume: z.string().optional(),
  issue: z.string().optional(),
  pages: z.string().optional(),
  pubtype: z.array(z.string()).optional(),
  articleids: z.array(z.object({ idtype: z.string(), value: z.string() })).optional(),
})

export async function searchPubMed(term: string, max = 10): Promise<{ total: number; articles: ExternalArticle[] }> {
  const s = esearch.parse(
    await fetchExternal(`${EUTILS}/esearch.fcgi?db=pubmed&retmode=json&retmax=${max}&sort=relevance&term=${encodeURIComponent(term)}${ncbiParams}`, ncbiOpts),
  )
  const ids = s.esearchresult.idlist
  if (ids.length === 0) return { total: Number(s.esearchresult.count ?? 0), articles: [] }
  const raw = await fetchExternal<{ result?: Record<string, unknown> }>(
    `${EUTILS}/esummary.fcgi?db=pubmed&retmode=json&id=${ids.join(',')}${ncbiParams}`,
    ncbiOpts,
  )
  const articles: ExternalArticle[] = []
  for (const id of ids) {
    const doc = esummaryDoc.safeParse(raw.result?.[id])
    if (!doc.success) continue
    const d = doc.data
    const yearMatch = /\d{4}/.exec(d.pubdate ?? '')
    articles.push({
      provider: 'PubMed',
      title: clean(d.title) ?? 'Untitled record',
      authors: (d.authors ?? []).map((a) => a.name),
      journal: d.fulljournalname ?? d.source ?? null,
      year: yearMatch ? Number(yearMatch[0]) : null,
      publicationDate: d.pubdate ?? null,
      volume: d.volume || null,
      issue: d.issue || null,
      pages: d.pages || null,
      doi: d.articleids?.find((a) => a.idtype === 'doi')?.value ?? null,
      pmid: d.uid,
      abstract: null,
      type: d.pubtype?.[0] ?? null,
      url: `https://pubmed.ncbi.nlm.nih.gov/${d.uid}/`,
    })
  }
  return { total: Number(s.esearchresult.count ?? ids.length), articles }
}

/* ---------------- Crossref REST API ---------------- */

const crossrefWork = z.object({
  message: z.object({
    DOI: z.string(),
    title: z.array(z.string()).optional(),
    author: z.array(z.object({ given: z.string().optional(), family: z.string().optional(), name: z.string().optional() })).optional(),
    'container-title': z.array(z.string()).optional(),
    issued: z.object({ 'date-parts': z.array(z.array(z.number().nullable())).optional() }).optional(),
    volume: z.string().optional(),
    issue: z.string().optional(),
    page: z.string().optional(),
    type: z.string().optional(),
    URL: z.string().optional(),
  }),
})

function initials(given: string | undefined): string {
  return (given ?? '')
    .split(/[\s.-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase())
    .join('')
}

/** Looks a DOI up in Crossref so curators can verify bibliographic metadata before saving a source. */
export async function crossrefByDoi(doi: string): Promise<ExternalArticle> {
  const mailto = CONTACT_EMAIL ? `?mailto=${encodeURIComponent(CONTACT_EMAIL)}` : ''
  const parsed = crossrefWork.parse(
    await fetchExternal(`https://api.crossref.org/works/${encodeURIComponent(doi)}${mailto}`, { source: 'Crossref', minIntervalMs: 300 }),
  )
  const m = parsed.message
  const parts = (m.issued?.['date-parts']?.[0] ?? []).filter((n): n is number => typeof n === 'number')
  return {
    provider: 'Crossref',
    title: clean(m.title?.[0]) ?? 'Untitled record',
    authors: (m.author ?? []).map((a) => (a.family ? `${a.family} ${initials(a.given)}`.trim() : (a.name ?? ''))).filter(Boolean),
    journal: m['container-title']?.[0] ?? null,
    year: parts[0] ?? null,
    publicationDate: parts.length ? parts.map((n, i) => (i === 0 ? String(n) : String(n).padStart(2, '0'))).join('-') : null,
    volume: m.volume ?? null,
    issue: m.issue ?? null,
    pages: m.page ?? null,
    doi: m.DOI,
    pmid: null,
    abstract: null,
    type: m.type ?? null,
    url: m.URL ?? `https://doi.org/${m.DOI}`,
  }
}
