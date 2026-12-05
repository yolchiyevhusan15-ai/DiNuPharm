import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { CompoundCard } from '../components/records'
import { Button, EmptyState, ErrorState, FilterBar, PageHeader, SearchInput, SelectFilter, SkeletonCards } from '../components/ui'
import { useData } from '../lib/data'
import { compoundMaturity } from '../lib/gaps'

const KEYS = ['q', 'class', 'plant', 'evidence'] as const
const EVIDENCE_OPTIONS = [
  { value: 'human', label: 'Has human evidence' },
  { value: 'adme', label: 'Has pharmacokinetic data' },
  { value: 'safety', label: 'Has a safety record' },
  { value: 'none', label: 'No curated findings yet' },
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
        eyebrow="Phytochemistry"
        title="Bioactive compounds"
        lead="Flavonoids, alkaloids, saponins, glycosides, terpenoids and phenolic compounds linked to their source plants. Identifiers are compared live with PubChem on each compound page."
      />
      <FilterBar activeCount={KEYS.filter((k) => get(k)).length} onReset={() => setParams({}, { replace: true })}>
        <div className="sm:col-span-2 xl:col-span-3">
          <span className="mb-1 block text-xs font-semibold text-subtle">Search</span>
          <SearchInput value={q} onChange={(v) => set('q', v)} label="Search compounds" placeholder="Name, synonym, formula, InChIKey or PubChem CID" />
        </div>
        <SelectFilter label="Chemical class" value={cls} onChange={(v) => set('class', v)} options={classes.map((c) => ({ value: c, label: c }))} allLabel="All classes" />
        <SelectFilter label="Source plant" value={plant} onChange={(v) => set('plant', v)} options={plants.map((p) => ({ value: p.id, label: p.latin_name }))} allLabel="Any plant" />
        <SelectFilter label="Evidence availability" value={evidence} onChange={(v) => set('evidence', v)} options={EVIDENCE_OPTIONS} allLabel="Any evidence" />
      </FilterBar>
      {error ? (
        <ErrorState title="Compounds could not be loaded" message={error} onRetry={() => void reload()} />
      ) : loading ? (
        <SkeletonCards />
      ) : results.length === 0 ? (
        <EmptyState
          title="No compound matches these filters"
          action={
            <Button variant="primary" onClick={() => setParams({}, { replace: true })}>
              Clear filters
            </Button>
          }
        >
          The database currently holds {data.compounds.length} compounds.
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-subtle" role="status">
            {results.length} of {data.compounds.length} compounds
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
