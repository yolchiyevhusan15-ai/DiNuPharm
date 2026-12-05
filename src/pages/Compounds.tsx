import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { DrugCard, STAGE_LABEL } from '../components/drugs'
import { Button, EmptyState, ErrorState, FilterBar, PageHeader, SearchInput, SelectFilter, SkeletonCards, cx } from '../components/ui'
import { useData } from '../lib/data'
import { allDrugs, type DrugStage } from '../lib/drugs'
import { compoundMaturity } from '../lib/gaps'
import { tr, trn } from '../lib/i18n'

const KEYS = ['q', 'class', 'plant', 'evidence', 'stage'] as const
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
  const stage = get('stage') as DrugStage | ''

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

  const drugs = useMemo(() => {
    const keep = new Set(results.map((c) => c.id))
    return allDrugs(data, index).filter((d) => keep.has(d.compound.id))
  }, [results, data, index])
  const shown = stage ? drugs.filter((d) => d.stage === stage) : drugs
  const STAGES: DrugStage[] = ['medicine', 'investigational', 'studied']

  return (
    <>
      <PageHeader
        eyebrow={tr('Medicines & Compounds')}
        title={tr('Medicines and compounds from the plants')}
        lead={tr('For each compound isolated from these plants: which plant it comes from, what it is used for, how the body handles it and what is still unknown. A compound is called a medicine only when a sourced record says so.')}
      />
      <div role="group" aria-label={tr('Show')} className="mb-4 flex flex-wrap gap-2">
        {(['', ...STAGES] as const).map((s) => (
          <button
            key={s || 'all'}
            type="button"
            aria-pressed={stage === s}
            onClick={() => set('stage', s)}
            className={cx(
              'min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors',
              stage === s ? 'border-forest bg-forest text-white' : 'border-line bg-white text-forest hover:border-botanical',
            )}
          >
            {s ? STAGE_LABEL[s] : tr('All')} <span className={cx('ml-1 tabular-nums', stage === s ? 'text-white/80' : 'text-subtle')}>{s ? drugs.filter((d) => d.stage === s).length : drugs.length}</span>
          </button>
        ))}
      </div>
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
      ) : shown.length === 0 ? (
        <EmptyState
          title={tr('No compound matches these filters')}
          action={
            <Button variant="primary" onClick={() => setParams({}, { replace: true })}>
              {tr('Clear filters')}
            </Button>
          }
        >
          {trn('The database currently holds {0} compounds.', data.compounds.length)}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-subtle" role="status">
            {trn('{0} of {1} compounds', shown.length, data.compounds.length)}
          </p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((d) => (
              <DrugCard key={d.compound.id} drug={d} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
