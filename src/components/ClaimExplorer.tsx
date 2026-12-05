import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useData } from '../lib/data'
import { EVIDENCE_HELP, EVIDENCE_LABEL, EVIDENCE_ORDER, VERIFICATION_LABEL } from '../lib/labels'
import { EVIDENCE_LEVELS, VERIFICATION_STATUSES, type Claim, type EvidenceLevel } from '../lib/types'
import { ClaimsByEvidence } from './records'
import { Button, Card, EmptyState, ErrorState, FilterBar, SearchInput, SelectFilter, SkeletonCards, cx } from './ui'
import { tr, trn } from '../lib/i18n'

const KEYS = ['q', 'evidence', 'category', 'plant', 'compound', 'verification'] as const

/**
 * Filterable list of sourced findings, shared by the Pharmacology and Safety modules.
 * The evidence summary doubles as a filter, so the reader always sees how much of the
 * material rests on each category of evidence.
 */
export function ClaimExplorer({ claims, emptyNote }: { claims: Claim[]; emptyNote: string }) {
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
  const evidence = get('evidence')
  const category = get('category')
  const plant = get('plant')
  const compound = get('compound')
  const verification = get('verification')

  const options = useMemo(
    () => ({
      categories: [...new Set(claims.map((c) => c.category))].sort(),
      plants: data.plants
        .filter((p) => claims.some((c) => c.plant_id === p.id) || (index.compoundsOfPlant.get(p.id) ?? []).some((l) => claims.some((c) => c.compound_id === l.compound_id)))
        .sort((a, b) => a.latin_name.localeCompare(b.latin_name)),
      compounds: data.compounds.filter((c) => claims.some((x) => x.compound_id === c.id)).sort((a, b) => a.name.localeCompare(b.name)),
    }),
    [claims, data, index],
  )

  const base = useMemo(() => {
    const nq = q.trim().toLowerCase()
    return claims.filter((c) => {
      if (category && c.category !== category) return false
      if (verification && c.verification_status !== verification) return false
      if (compound && c.compound_id !== compound) return false
      if (plant) {
        const viaCompound = c.compound_id && (index.compoundsOfPlant.get(plant) ?? []).some((l) => l.compound_id === c.compound_id)
        if (c.plant_id !== plant && !viaCompound) return false
      }
      if (nq) {
        const subject = c.plant_id ? index.plant.get(c.plant_id)?.latin_name : c.compound_id ? index.compound.get(c.compound_id)?.name : ''
        const hay = [c.statement, c.category, c.mechanism, c.study_design, subject].filter(Boolean).join(' ').toLowerCase()
        if (!nq.split(/\s+/).every((t) => hay.includes(t))) return false
      }
      return true
    })
  }, [claims, index, q, category, plant, compound, verification])

  const counts = useMemo(() => {
    const m = Object.fromEntries(EVIDENCE_LEVELS.map((l) => [l, 0])) as Record<EvidenceLevel, number>
    for (const c of base) m[c.evidence_level]++
    return m
  }, [base])
  const max = Math.max(1, ...Object.values(counts))
  const results = evidence ? base.filter((c) => c.evidence_level === evidence) : base
  const levels: EvidenceLevel[] = [...EVIDENCE_ORDER, 'narrative_review']

  if (error) return <ErrorState title={tr('Findings could not be loaded')} message={error} onRetry={() => void reload()} />

  return (
    <>
      <Card className="mb-5">
        <h2 className="text-base font-semibold">{tr('Evidence behind these records')}</h2>
        <p className="mt-0.5 text-sm text-subtle">{tr('Number of curated findings in each evidence category. Select a row to filter.')}</p>
        <ul className="mt-4 space-y-1.5">
          {levels.map((l) => (
            <li key={l}>
              <button
                type="button"
                aria-pressed={evidence === l}
                title={EVIDENCE_HELP[l]}
                onClick={() => set('evidence', evidence === l ? '' : l)}
                className={cx(
                  'grid w-full grid-cols-[9.5rem_1fr_2rem] items-center gap-3 rounded-md px-2 py-1 text-left text-sm transition-colors hover:bg-ivory sm:grid-cols-[12rem_1fr_2rem]',
                  evidence === l && 'bg-botanical-tint/60',
                )}
              >
                <span className={cx(evidence === l ? 'font-semibold text-forest' : 'text-ink')}>{EVIDENCE_LABEL[l]}</span>
                <span className="h-2.5 rounded-full bg-ivory-deep">
                  <span className="block h-2.5 rounded-full bg-botanical" style={{ width: `${(counts[l] / max) * 100}%`, minWidth: counts[l] ? 4 : 0 }} />
                </span>
                <span className="text-right text-subtle tabular-nums">{counts[l]}</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>

      <FilterBar activeCount={KEYS.filter((k) => get(k)).length} onReset={() => setParams({}, { replace: true })}>
        <div className="sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-subtle">{tr('Search')}</span>
          <SearchInput value={q} onChange={(v) => set('q', v)} label={tr('Search findings')} placeholder={tr('Effect, mechanism, plant or compound')} />
        </div>
        <SelectFilter label={tr('Category')} value={category} onChange={(v) => set('category', v)} options={options.categories.map((c) => ({ value: c, label: c }))} allLabel={tr('All categories')} />
        <SelectFilter label={tr('Plant')} value={plant} onChange={(v) => set('plant', v)} options={options.plants.map((p) => ({ value: p.id, label: p.latin_name }))} allLabel={tr('Any plant')} />
        <SelectFilter label={tr('Compound')} value={compound} onChange={(v) => set('compound', v)} options={options.compounds.map((c) => ({ value: c.id, label: c.name }))} allLabel={tr('Any compound')} />
        <SelectFilter
          label={tr('Verification')}
          value={verification}
          onChange={(v) => set('verification', v)}
          options={VERIFICATION_STATUSES.map((v) => ({ value: v, label: VERIFICATION_LABEL[v] }))}
          allLabel={tr('Any status')}
        />
      </FilterBar>

      {loading ? (
        <SkeletonCards count={4} />
      ) : results.length === 0 ? (
        <EmptyState
          title={claims.length === 0 ? tr('Not yet established') : tr('No finding matches these filters')}
          action={
            claims.length > 0 ? (
              <Button variant="primary" onClick={() => setParams({}, { replace: true })}>
                {tr('Clear filters')}
              </Button>
            ) : undefined
          }
        >
          {emptyNote}
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-sm text-subtle" role="status">
            {trn('{0} of {1} findings', results.length, claims.length)}
          </p>
          <ClaimsByEvidence claims={results} />
        </>
      )}
    </>
  )
}
