import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { CompoundCard } from '../components/records'
import { Button, EmptyState, ErrorState, FilterBar, PageHeader, SearchInput, SelectFilter, SkeletonCards } from '../components/ui'
import { useData } from '../lib/data'
import { compoundMaturity } from '../lib/gaps'
import { tr, trn } from '../lib/i18n'

const KEYS = ['q', 'class', 'plant', 'evidence'] as const
const EVIDENCE_OPTIONS = [
  { value: 'human', label: tr('Has human evidence') },
  { value: 'adme', label: tr('Has pharmacokinetic data') },
  { value: 'safety', label: tr('Has a safety record') },
  { value: 'none', label: tr('No curated findings yet') },
]

export default function Compounds() {
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const get = (k: (typeof KEYS)[number]) => params.get(k) ?? ''
  const set = (k: (typeof KEYS)[number], v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const q = get('q')
  const cls = get('class')
  const plant = get('plant')
  const evidence = get('evidence')

  const classes = useMemo(() => [...new Set(data.compounds.map((c) => c.compound_class))].sort(), [data.compounds])
  const plants = useMemo(
    () => data.plants.filter((p) => index.compoundsOfPlant.has(p.id)).sort((a, b) => a.latin_name.localeCompare(b.latin_name)),
    [data.plants, index],
  )

  const results = useMemo(() => {
    const nq = q.trim().toLowerCase()
    return data.compounds
      .filter((c) => {
        if (nq) {
          const hay = [c.name, c.compound_class, c.subclass, c.formula, c.inchikey, c.pubchem_cid ? String(c.pubchem_cid) : '', ...c.synonyms]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!nq.split(/\s+/).every((t) => hay.includes(t))) return false
        }
        if (cls && c.compound_class !== cls) return false
        if (plant && !(index.plantsOfCompound.get(c.id) ?? []).some((l) => l.plant_id === plant)) return false
        if (evidence) {
          const m = compoundMaturity(c, index)
          if (evidence === 'human' && !m.hasHuman) return false
          if (evidence === 'adme' && m.admePhases.length === 0) return false
          if (evidence === 'safety' && !m.hasSafety) return false
          if (evidence === 'none' && m.total > 0) return false
        }
        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [data.compounds, index, q, cls, plant, evidence])

  return (
    <>
      <PageHeader
        eyebrow={tr('Phytochemistry')}
        title={tr('Bioactive compounds')}
        lead={tr('Flavonoids, alkaloids, saponins, glycosides, terpenoids and phenolic compounds linked to their source plants. Identifiers are compared live with PubChem on each compound page.')}
      />
      <FilterBar activeCount={KEYS.filter((k) => get(k)).length} onReset={() => setParams({}, { replace: true })}>
        <div className="sm:col-span-2 xl:col-span-3">
          <span className="mb-1 block text-xs font-semibold text-subtle">{tr('Search')}</span>
          <SearchInput value={q} onChange={(v) => set('q', v)} label={tr('Search compounds')} placeholder={tr('Name, synonym, formula, InChIKey or PubChem CID')} />
        </div>
        <SelectFilter label={tr('Chemical class')} value={cls} onChange={(v) => set('class', v)} options={classes.map((c) => ({ value: c, label: c }))} allLabel={tr('All classes')} />
        <SelectFilter label={tr('Source plant')} value={plant} onChange={(v) => set('plant', v)} options={plants.map((p) => ({ value: p.id, label: p.latin_name }))} allLabel={tr('Any plant')} />
        <SelectFilter label={tr('Evidence availability')} value={evidence} onChange={(v) => set('evidence', v)} options={EVIDENCE_OPTIONS} allLabel={tr('Any evidence')} />
      </FilterBar>
      {error ? (
        <ErrorState title={tr('Compounds could not be loaded')} message={error} onRetry={() => void reload()} />
      ) : loading ? (
        <SkeletonCards />
      ) : results.length === 0 ? (
        <EmptyState
          title={tr('No compound matches these filters')}
          action={
            <Button variant="primary" onClick={() => setParams({}, { replace: true })}>
              Clear filters
            </Button>
          }
        >
          {trn('The database currently holds {0} compounds.', data.compounds.length)}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-subtle" role="status">
            {trn('{0} of {1} compounds', results.length, data.compounds.length)}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {results.map((c) => (
              <CompoundCard key={c.id} compound={c} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
