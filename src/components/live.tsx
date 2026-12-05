import { CloudDownload } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useData } from '../lib/data'
import { searchEuropePmc, type ExternalArticle } from '../lib/external/literature'
import { compoundsInTaxon, taxaForCompound } from '../lib/external/lotus'
import { searchTrials } from '../lib/external/trials'
import { useAsync } from '../lib/hooks'
import { formatDate } from '../lib/labels'
import { Badge, Button, Card, EmptyState, ErrorState, ExternalLink, Skeleton } from './ui'
import { tr, trn } from '../lib/i18n'

/**
 * Wrapper for data read live from an external scientific API. Nothing is requested until the
 * reader asks for it, which keeps the platform within each provider's rate limits.
 */
export function LivePanel<T>({
  title,
  source,
  description,
  loader,
  deps,
  isEmpty,
  emptyText,
  children,
  auto = false,
}: {
  title: string
  source: string
  description: ReactNode
  loader: () => Promise<T>
  deps: unknown[]
  isEmpty: (data: T) => boolean
  emptyText: string
  children: (data: T) => ReactNode
  auto?: boolean
}) {
  const [requested, setRequested] = useState(auto)
  const state = useAsync(loader, deps, requested)
  return (
    <Card as="section">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold">
            {title}
            <Badge tone="green">{trn('Live · {0}', source)}</Badge>
          </h3>
          <p className="mt-1 max-w-3xl text-sm text-subtle">{description}</p>
        </div>
        {!requested && (
          <Button onClick={() => setRequested(true)}>
            <CloudDownload aria-hidden className="size-4" /> {tr('Load from')} {source}
          </Button>
        )}
      </div>
      {requested && (
        <div className="mt-4" aria-live="polite">
          {state.status === 'loading' || state.status === 'idle' ? (
            <div role="status" aria-label={tr('Loading from {0}', source)} className="space-y-2">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-3/5" />
            </div>
          ) : state.status === 'error' ? (
            <ErrorState title={tr('{0} could not be reached', source)} message={state.error} onRetry={state.retry} />
          ) : isEmpty(state.data) ? (
            <EmptyState title={tr('No records returned')}>{emptyText}</EmptyState>
          ) : (
            children(state.data)
          )}
        </div>
      )}
    </Card>
  )
}

export function ArticleRow({ a }: { a: ExternalArticle }) {
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <p className="text-sm font-medium text-ink">{a.title}</p>
      <p className="mt-0.5 text-xs text-subtle">
        {a.authors.slice(0, 4).join(', ')}
        {a.authors.length > 4 ? tr(', et al.') : ''}
        {a.journal ? ` · ${a.journal}` : ''}
        {a.year ? ` · ${a.year}` : ''}
        {a.type ? ` · ${a.type}` : ''}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        <ExternalLink href={a.url}>{a.provider}</ExternalLink>
        {a.doi && <ExternalLink href={`https://doi.org/${a.doi}`}>{trn('DOI {0}', a.doi)}</ExternalLink>}
        {a.pmid && <ExternalLink href={`https://pubmed.ncbi.nlm.nih.gov/${a.pmid}/`}>{trn('PMID {0}', a.pmid)}</ExternalLink>}
      </div>
    </li>
  )
}

export function LiteraturePanel({ query, subject }: { query: string; subject: string }) {
  return (
    <LivePanel
      title={tr('Latest indexed publications')}
      source="Europe PMC"
      description={
        <>
          {tr('Search results for')} {subject}{tr(', straight from the Europe PMC API. These are')} <strong>{tr('not curated')}</strong>{tr(': appearing here does not mean a paper supports any claim.')}
        </>
      }
      loader={() => searchEuropePmc(query, 8)}
      deps={[query]}
      isEmpty={(d) => d.articles.length === 0}
      emptyText={tr('Europe PMC returned no publications for this query.')}
    >
      {(d) => (
        <>
          <p className="mb-3 text-xs text-subtle">
            {d.total.toLocaleString()} {tr('publications indexed; showing the first')} {d.articles.length}.{' '}
            <ExternalLink href={`https://europepmc.org/search?query=${encodeURIComponent(query)}`}>{tr('See all on Europe PMC')}</ExternalLink>
          </p>
          <ul className="divide-y divide-line">
            {d.articles.map((a) => (
              <ArticleRow key={a.url} a={a} />
            ))}
          </ul>
        </>
      )}
    </LivePanel>
  )
}

export function TrialsPanel({ term, subject }: { term: string; subject: string }) {
  return (
    <LivePanel
      title={tr('Registered clinical studies')}
      source="ClinicalTrials.gov"
      description={
        <>
          {tr('Studies registered for')} {subject}{tr('. A registration describes a planned or running study. It is')} <strong>{tr('not a result')}</strong> {tr('and is never counted as clinical evidence here.')}
        </>
      }
      loader={() => searchTrials(term, 8)}
      deps={[term]}
      isEmpty={(d) => d.trials.length === 0}
      emptyText={tr('No registered study mentions this term.')}
    >
      {(d) => (
        <>
          <p className="mb-3 text-xs text-subtle">
            {trn('{0} registered; showing {1}.', d.total.toLocaleString(), d.trials.length)}
          </p>
          <div className="overflow-x-auto">
            <table className="table-sci min-w-[44rem]">
              <thead>
                <tr>
                  <th scope="col">{tr('Study')}</th>
                  <th scope="col">{tr('Status')}</th>
                  <th scope="col">{tr('Phase')}</th>
                  <th scope="col">{tr('Participants')}</th>
                  <th scope="col">{tr('Start')}</th>
                  <th scope="col">{tr('Results posted')}</th>
                </tr>
              </thead>
              <tbody>
                {d.trials.map((t) => (
                  <tr key={t.nctId}>
                    <td className="min-w-[16rem]">
                      <ExternalLink href={t.url}>{t.nctId}</ExternalLink>
                      <p className="text-sm">{t.title}</p>
                      {t.conditions.length > 0 && <p className="text-xs text-subtle">{t.conditions.slice(0, 3).join('; ')}</p>}
                    </td>
                    <td>{t.status ?? tr('Not stated')}</td>
                    <td>{t.phases.length ? t.phases.join(', ') : tr('Not applicable')}</td>
                    <td className="tabular-nums">{t.enrollment ?? tr('Not stated')}</td>
                    <td>{t.startDate ? formatDate(t.startDate) : tr('Not stated')}</td>
                    <td>{t.hasResults ? tr('Yes') : tr('No')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </LivePanel>
  )
}

/** Compounds reported for a taxon in LOTUS (through Wikidata). Each row keeps its literature reference. */
export function LotusCompoundsPanel({ latinName }: { latinName: string }) {
  const { data } = useData()
  const byCid = new Map(data.compounds.filter((c) => c.pubchem_cid).map((c) => [c.pubchem_cid as number, c]))
  return (
    <LivePanel
      title={tr('Natural products reported for this species')}
      source="LOTUS / Wikidata"
      description={
        <>
          {tr('Structure–organism pairs from the LOTUS initiative (CC0), queried through Wikidata. They are reported occurrences from the literature, not measurements on Uzbekistan material, and are')} <strong>{tr('not curated')}</strong> {tr('by DiNuPharm.')}
        </>
      }
      loader={() => compoundsInTaxon(latinName)}
      deps={[latinName]}
      isEmpty={(d) => d.length === 0}
      emptyText={tr('LOTUS holds no compound linked to this taxon name.')}
    >
      {(rows) => (
        <>
          <p className="mb-3 text-xs text-subtle">{trn('{0} compounds returned (limit 60).', rows.length)}</p>
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
            {rows.map((r) => {
              const local = r.pubchemCid ? byCid.get(r.pubchemCid) : undefined
              return (
                <li key={r.wikidataId} className="min-w-0 text-sm">
                  {local ? (
                    <Link to={`/compounds/${local.id}`} className="font-medium text-botanical hover:text-forest">
                      {r.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink">{r.name}</span>
                  )}
                  <span className="ml-2 inline-flex flex-wrap gap-x-2 text-xs">
                    {r.pubchemCid && <ExternalLink href={`https://pubchem.ncbi.nlm.nih.gov/compound/${r.pubchemCid}`}>{trn('CID {0}', r.pubchemCid)}</ExternalLink>}
                    {r.referenceDoi && <ExternalLink href={`https://doi.org/${r.referenceDoi}`}>{tr('reference')}</ExternalLink>}
                  </span>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </LivePanel>
  )
}

export function LotusTaxaPanel({ cid, name }: { cid: number; name: string }) {
  const { data } = useData()
  const byName = new Map(data.plants.map((p) => [p.latin_name.toLowerCase(), p]))
  return (
    <LivePanel
      title={tr('Organisms in which this compound is reported')}
      source="LOTUS / Wikidata"
      description={
        <>
          {trn('Taxa linked to {0} in the LOTUS natural-products resource (CC0). Species already in DiNuPharm are linked. Presence in this list does not show that the species grows in Uzbekistan.', name)}
        </>
      }
      loader={() => taxaForCompound(cid)}
      deps={[cid]}
      isEmpty={(d) => d.length === 0}
      emptyText={tr('LOTUS holds no organism linked to this PubChem CID.')}
    >
      {(rows) => (
        <>
          <p className="mb-3 text-xs text-subtle">{trn('{0} taxa returned (limit 80).', rows.length)}</p>
          <ul className="flex flex-wrap gap-2">
            {rows.map((r) => {
              const local = byName.get(r.name.toLowerCase())
              return (
                <li key={r.wikidataId}>
                  {local ? (
                    <Link to={`/plants/${local.id}`} className="inline-flex rounded-full border border-botanical/30 bg-botanical-tint px-2.5 py-1 text-xs font-semibold text-forest no-underline">
                      <i className="latin">{r.name}</i>{tr(' · in DiNuPharm')}
                    </Link>
                  ) : (
                    <span className="inline-flex rounded-full border border-line bg-ivory px-2.5 py-1 text-xs text-ink">
                      <i className="latin">{r.name}</i>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </LivePanel>
  )
}
