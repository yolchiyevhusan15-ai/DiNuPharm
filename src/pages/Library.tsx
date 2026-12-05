import { Download, Search } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { ReferenceItem } from '../components/Cite'
import { ArticleRow } from '../components/live'
import { SubjectLink } from '../components/records'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  EvidenceBadge,
  FilterBar,
  Loading,
  Modal,
  Notice,
  PageHeader,
  SearchInput,
  SelectFilter,
  SkeletonCards,
  TabPanel,
  Tabs,
  useToast,
} from '../components/ui'
import { download, exportSources, formatCitation, toBibTeX, type ExportFormat } from '../lib/citation'
import { useData } from '../lib/data'
import { abstractFor, searchEuropePmc, searchPubMed } from '../lib/external/literature'
import { useAsync } from '../lib/hooks'
import { VERIFICATION_LABEL, formatDate } from '../lib/labels'
import { SOURCE_TYPES, VERIFICATION_STATUSES, type Source } from '../lib/types'
import { tr, trd, trn } from '../lib/i18n'

const TYPE_LABEL: Record<Source['source_type'], string> = {
  journal_article: tr('Journal article'),
  review: tr('Review'),
  systematic_review: tr('Systematic review'),
  clinical_trial: tr('Clinical trial'),
  case_report: tr('Case report'),
  database: tr('Database'),
  book: tr('Book'),
  official: tr('Official document'),
}
const KEYS = ['q', 'type', 'from', 'to', 'verification'] as const

export default function Library() {
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const view = params.get('view') === 'search' ? 'search' : 'curated'
  const get = (k: string) => params.get(k) ?? ''
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const q = get('q')
  const type = get('type')
  const from = get('from')
  const to = get('to')
  const verification = get('verification')
  const ref = get('ref')
  const opened = ref ? index.source.get(ref) : undefined
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const usage = useMemo(() => {
    const m = new Map<string, number>()
    const add = (id: string | null | undefined) => id && m.set(id, (m.get(id) ?? 0) + 1)
    data.claims.forEach((c) => add(c.source_id))
    data.adme_records.forEach((a) => add(a.source_id))
    data.plant_compounds.forEach((l) => add(l.source_id))
    return m
  }, [data])

  const years = useMemo(() => [...new Set(data.sources.map((s) => s.year).filter((y): y is number => y != null))].sort((a, b) => b - a), [data.sources])

  const results = useMemo(() => {
    const nq = q.trim().toLowerCase()
    return data.sources
      .filter((s) => {
        if (type && s.source_type !== type) return false
        if (verification && s.verification_status !== verification) return false
        if (from && (s.year ?? 0) < Number(from)) return false
        if (to && (s.year ?? 9999) > Number(to)) return false
        if (nq) {
          const hay = [s.title, s.journal, s.doi, s.pmid, String(s.year ?? ''), ...s.authors, ...s.keywords].filter(Boolean).join(' ').toLowerCase()
          if (!nq.split(/\s+/).every((t) => hay.includes(t))) return false
        }
        return true
      })
      .sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title))
  }, [data.sources, q, type, from, to, verification])

  const doExport = (format: ExportFormat) => {
    const list = selected.size ? results.filter((s) => selected.has(s.id)) : results
    const e = exportSources(list, format)
    download(e.content, e.filename, e.mime)
    toast.success(tr('Exported {0} reference{1} as {2}.', list.length, list.length === 1 ? '' : 's', format === 'text' ? 'plain text' : format === 'bibtex' ? 'BibTeX' : 'RIS'))
  }
  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  return (
    <>
      <PageHeader
        eyebrow={tr('Research Library')}
        title={tr('References behind every record')}
        lead={tr('Search by title, author, DOI, PMID or keyword. Bibliographic metadata was confirmed with Crossref or PubMed. Export any selection as BibTeX, RIS or plain text.')}
      />
      <Tabs
        label={tr('Library views')}
        active={view}
        onChange={(v) => set('view', v === 'curated' ? '' : v)}
        tabs={[
          { id: 'curated', label: tr('Curated references'), count: data.sources.length },
          { id: 'search', label: tr('Search Europe PMC and PubMed') },
        ]}
      />

      <TabPanel id="curated" active={view}>
        <FilterBar
          activeCount={KEYS.filter((k) => get(k)).length}
          onReset={() => {
            const next = new URLSearchParams()
            if (ref) next.set('ref', ref)
            setParams(next, { replace: true })
          }}
        >
          <div className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-subtle">{tr('Search')}</span>
            <SearchInput value={q} onChange={(v) => set('q', v)} label={tr('Search references')} placeholder={tr('Title, author, journal, DOI, PMID or keyword')} />
          </div>
          <SelectFilter label={tr('Publication type')} value={type} onChange={(v) => set('type', v)} options={SOURCE_TYPES.map((t) => ({ value: t, label: TYPE_LABEL[t] }))} allLabel={tr('All types')} />
          <SelectFilter label={tr('Published from')} value={from} onChange={(v) => set('from', v)} options={years.map((y) => ({ value: String(y), label: String(y) }))} allLabel={tr('Any year')} />
          <SelectFilter label={tr('Published until')} value={to} onChange={(v) => set('to', v)} options={years.map((y) => ({ value: String(y), label: String(y) }))} allLabel={tr('Any year')} />
          <SelectFilter label={tr('Verification')} value={verification} onChange={(v) => set('verification', v)} options={VERIFICATION_STATUSES.map((v) => ({ value: v, label: VERIFICATION_LABEL[v] }))} allLabel={tr('Any status')} />
        </FilterBar>

        {error ? (
          <ErrorState title={tr('References could not be loaded')} message={error} onRetry={() => void reload()} />
        ) : loading ? (
          <SkeletonCards count={3} />
        ) : results.length === 0 ? (
          <EmptyState title={tr('No reference matches these filters')}>{trn('The library currently holds {0} references.', data.sources.length)}</EmptyState>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-subtle" role="status">
                {trn('{0} of {1} references{2}', results.length, data.sources.length, selected.size ? tr(' · {0} selected', selected.size) : '')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-subtle">{trn('Export {0}:', selected.size ? tr('selected') : tr('all shown'))}</span>
                {(['bibtex', 'ris', 'text'] as const).map((f) => (
                  <Button key={f} onClick={() => doExport(f)}>
                    <Download aria-hidden className="size-4" /> {f === 'bibtex' ? tr('BibTeX') : f === 'ris' ? tr('RIS') : tr('Text')}
                  </Button>
                ))}
              </div>
            </div>
            <ul className="space-y-3">
              {results.map((s) => (
                <Card as="li" key={s.id} className="!p-4">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected.has(s.id)}
                      onChange={() => toggle(s.id)}
                      aria-label={tr('Select “{0}” for export', s.title)}
                      className="mt-1 size-4 shrink-0 accent-[#173F32]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex flex-wrap items-center gap-2">
                        <Badge tone="gold">{TYPE_LABEL[s.source_type]}</Badge>
                        {(usage.get(s.id) ?? 0) > 0 && <Badge>{trn('Cited by {0} record{1}', usage.get(s.id), usage.get(s.id) === 1 ? '' : 's')}</Badge>}
                      </div>
                      <ReferenceItem source={s} />
                    </div>
                    <Button className="shrink-0" onClick={() => set('ref', s.id)}>
                      {tr('Details')}
                    </Button>
                  </div>
                </Card>
              ))}
            </ul>
          </>
        )}
      </TabPanel>

      <TabPanel id="search" active={view}>
        <ExternalSearch />
      </TabPanel>

      {opened && <SourceDetail source={opened} onClose={() => set('ref', '')} />}
      {ref && !opened && !loading && (
        <Modal title={tr('Reference not found')} onClose={() => set('ref', '')}>
          <p className="text-sm">{trn('No published reference has the identifier “{0}”.', ref)}</p>
        </Modal>
      )}
    </>
  )
}

function SourceDetail({ source, onClose }: { source: Source; onClose: () => void }) {
  const { data } = useData()
  const toast = useToast()
  const canFetch = Boolean(source.doi || source.pmid)
  const [wanted, setWanted] = useState(false)
  const abstract = useAsync(() => abstractFor({ doi: source.doi, pmid: source.pmid }), [source.id], wanted && canFetch)
  const claims = data.claims.filter((c) => c.source_id === source.id)
  const adme = data.adme_records.filter((a) => a.source_id === source.id)
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(tr('{0} copied to the clipboard.', what))
    } catch {
      toast.error(tr('The browser blocked clipboard access. Use an export button instead.'))
    }
  }
  return (
    <Modal title={tr('Reference')} onClose={onClose} wide>
      <div className="space-y-5">
        <ReferenceItem source={source} />
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-subtle">{tr('Type')}</dt>
          <dd>{TYPE_LABEL[source.source_type]}</dd>
          <dt className="text-subtle">{tr('Published')}</dt>
          <dd>{source.publication_date ? formatDate(source.publication_date) : (source.year ?? tr('Not recorded'))}</dd>
          {source.accessed_date && (
            <>
              <dt className="text-subtle">{tr('Accessed')}</dt>
              <dd>{formatDate(source.accessed_date)}</dd>
            </>
          )}
          {source.keywords.length > 0 && (
            <>
              <dt className="text-subtle">{tr('Keywords')}</dt>
              <dd>{source.keywords.join(', ')}</dd>
            </>
          )}
          {source.notes && (
            <>
              <dt className="text-subtle">{tr('Curator note')}</dt>
              <dd>{source.notes}</dd>
            </>
          )}
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void copy(formatCitation(source), 'Citation')}>{tr('Copy citation')}</Button>
          <Button onClick={() => void copy(toBibTeX(source), 'BibTeX entry')}>{tr('Copy BibTeX')}</Button>
          <Button
            onClick={() => {
              const e = exportSources([source], 'ris')
              download(e.content, `${source.id}.ris`, e.mime)
            }}
          >
            <Download aria-hidden className="size-4" /> {tr('RIS')}
          </Button>
        </div>

        <section>
          <h3 className="mb-2 flex flex-wrap items-center gap-2 text-sm font-semibold">
            {tr('Abstract')} <Badge tone="green">{tr('Live · Europe PMC')}</Badge>
          </h3>
          {!canFetch ? (
            <p className="text-sm text-subtle">{tr('This source has no DOI or PMID, so no abstract can be retrieved.')}</p>
          ) : !wanted ? (
            <>
              <p className="mb-2 text-sm text-subtle">{tr('Abstracts are not stored in DiNuPharm for copyright reasons. They are read from Europe PMC on request.')}</p>
              <Button onClick={() => setWanted(true)}>{tr('Load abstract')}</Button>
            </>
          ) : abstract.status === 'error' ? (
            <ErrorState title={tr('Europe PMC could not be reached')} message={abstract.error} onRetry={abstract.retry} />
          ) : abstract.status !== 'success' ? (
            <Loading label={tr('Loading abstract')} />
          ) : abstract.data?.abstract ? (
            <p className="text-sm leading-relaxed text-ink">{abstract.data.abstract}</p>
          ) : (
            <p className="text-sm text-subtle">{tr('Europe PMC holds no abstract for this record. Use the DOI link to read it at the publisher.')}</p>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold">{trn('Records citing this source ({0})', claims.length + adme.length)}</h3>
          {claims.length + adme.length === 0 ? (
            <p className="text-sm text-subtle">{tr('No finding or pharmacokinetic record cites this source.')}</p>
          ) : (
            <ul className="space-y-2">
              {claims.map((c) => (
                <li key={c.id} className="rounded-lg border border-line p-3 text-sm">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <EvidenceBadge level={c.evidence_level} />
                    <SubjectLink claim={c} />
                  </div>
                  {trd(c.statement)}
                </li>
              ))}
              {adme.map((a) => (
                <li key={a.id} className="rounded-lg border border-line p-3 text-sm">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge>{trn('ADME · {0}', a.parameter)}</Badge>
                    <SubjectLink claim={{ plant_id: null, compound_id: a.compound_id }} />
                  </div>
                  {a.finding ?? `${a.value ?? ''} ${a.unit ?? ''}`}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Modal>
  )
}

function ExternalSearch() {
  const [params, setParams] = useSearchParams()
  const term = params.get('term') ?? ''
  const provider = params.get('provider') === 'pubmed' ? 'pubmed' : 'epmc'
  const [draft, setDraft] = useState(term)
  const state = useAsync(() => (provider === 'pubmed' ? searchPubMed(term, 15) : searchEuropePmc(term, 15)), [term, provider], term.trim().length > 2)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = new URLSearchParams(params)
    if (draft.trim()) next.set('term', draft.trim())
    else next.delete('term')
    setParams(next, { replace: true })
  }
  const setProvider = (p: string) => {
    const next = new URLSearchParams(params)
    if (p === 'pubmed') next.set('provider', 'pubmed')
    else next.delete('provider')
    setParams(next, { replace: true })
  }
  return (
    <div className="space-y-4">
      <Notice>
        {tr('Results come directly from the official')} {provider === 'pubmed' ? tr('NCBI E-utilities') : tr('Europe PMC')} {tr('API and are')} <strong>{tr('not curated')}</strong>{tr('. A curator can add a relevant paper to the library from the admin area, where its DOI is checked against Crossref.')}
      </Notice>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="ext-term" className="mb-1 block text-xs font-semibold text-subtle">
              {tr('Search term')}
            </label>
            <input id="ext-term" className="input" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={tr('e.g. "Ferula" Uzbekistan, or a compound name')} />
          </div>
          <div className="w-full sm:w-52">
            <SelectFilter label={tr('Provider')} value={provider} onChange={(v) => setProvider(v || 'epmc')} options={[{ value: 'pubmed', label: tr('PubMed (NCBI)') }]} allLabel={tr('Europe PMC')} />
          </div>
          <Button type="submit" variant="primary" disabled={draft.trim().length < 3}>
            <Search aria-hidden className="size-4" /> {tr('Search')}
          </Button>
        </form>
      </Card>
      {term.trim().length <= 2 ? (
        <EmptyState title={tr('Search the biomedical literature')}>{tr('Enter at least three characters, for example a Latin plant name in quotation marks.')}</EmptyState>
      ) : state.status === 'error' ? (
        <ErrorState title={tr('{0} could not be reached', provider === 'pubmed' ? 'PubMed' : 'Europe PMC')} message={state.error} onRetry={state.retry} />
      ) : state.status !== 'success' ? (
        <Loading label={tr('Searching')} />
      ) : state.data.articles.length === 0 ? (
        <EmptyState title={tr('No publication found')}>{tr('Try fewer or different words.')}</EmptyState>
      ) : (
        <Card>
          <p className="mb-3 text-xs text-subtle" role="status">
            {trn('{0} publications found; showing the first {1}.', state.data.total.toLocaleString(), state.data.articles.length)}
          </p>
          <ul className="divide-y divide-line">
            {state.data.articles.map((a) => (
              <ArticleRow key={a.url} a={a} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
