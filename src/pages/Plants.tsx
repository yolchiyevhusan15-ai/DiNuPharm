import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { PlantCard } from '../components/records'
import { Button, EmptyState, ErrorState, FilterBar, PageHeader, SearchInput, SelectFilter, SkeletonCards } from '../components/ui'
import { REGIONS } from '../data/regions'
import { useData } from '../lib/data'
import { plantMaturity } from '../lib/gaps'
import { NOT_ESTABLISHED, ORIGIN_LABEL } from '../lib/labels'
import { ORIGIN_STATUSES, type Plant } from '../lib/types'
import { tr, trn } from '../lib/i18n'

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ʻʼ’`']/g, '')

const EVIDENCE_OPTIONS = [
  { value: 'human', label: tr('Has human evidence') },
  { value: 'preclinical', label: tr('Preclinical evidence only') },
  { value: 'safety', label: tr('Has a safety record') },
  { value: 'adme', label: tr('Has pharmacokinetic data') },
  { value: 'none', label: tr('No curated findings yet') },
]
const KEYS = ['q', 'region', 'family', 'category', 'compound', 'evidence', 'conservation', 'origin'] as const

export default function Plants() {
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const get = (k: (typeof KEYS)[number]) => params.get(k) ?? ''
  const set = (k: (typeof KEYS)[number], v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const active = KEYS.filter((k) => get(k)).length

  const options = useMemo(() => {
    const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => Boolean(x)))].sort()
    const regionIds = new Set(data.occurrences.map((o) => o.region_id))
    return {
      families: uniq(data.plants.map((p) => p.family)),
      categories: uniq(data.plants.map((p) => p.category)),
      conservation: uniq(data.plants.map((p) => p.conservation_status)),
      regions: REGIONS.filter((r) => regionIds.has(r.id)),
      compounds: data.compounds.filter((c) => index.plantsOfCompound.has(c.id)).sort((a, b) => a.name.localeCompare(b.name)),
    }
  }, [data, index])

  const q = get('q')
  const region = get('region')
  const family = get('family')
  const category = get('category')
  const compound = get('compound')
  const evidence = get('evidence')
  const conservation = get('conservation')
  const origin = get('origin')

  const results = useMemo(() => {
    const nq = norm(q.trim())
    const match = (p: Plant) => {
      if (nq) {
        const hay = norm([p.latin_name, p.uz_name, p.ru_name, p.en_name, p.family, ...p.synonyms].filter(Boolean).join(' '))
        if (!nq.split(/\s+/).every((t) => hay.includes(t))) return false
      }
      if (family && p.family !== family) return false
      if (category && p.category !== category) return false
      if (origin && p.origin_status !== origin) return false
      if (conservation === '__none' ? p.conservation_status : conservation && p.conservation_status !== conservation) return false
      if (region && !(index.occurrencesOfPlant.get(p.id) ?? []).some((o) => o.region_id === region)) return false
      if (compound && !(index.compoundsOfPlant.get(p.id) ?? []).some((l) => l.compound_id === compound)) return false
      if (evidence) {
        const m = plantMaturity(p, index)
        if (evidence === 'human' && !m.hasHuman) return false
        if (evidence === 'preclinical' && (m.hasHuman || m.total === 0)) return false
        if (evidence === 'safety' && !m.hasSafety) return false
        if (evidence === 'adme' && m.admePhases.length === 0) return false
        if (evidence === 'none' && m.total > 0) return false
      }
      return true
    }
    return data.plants.filter(match).sort((a, b) => a.latin_name.localeCompare(b.latin_name))
  }, [data.plants, index, q, region, family, category, compound, evidence, conservation, origin])

  return (
    <>
      <PageHeader
        eyebrow={tr('Medicinal plant database')}
        title={tr('Medicinal plants recorded in Uzbekistan')}
        lead={tr('Uzbek, Latin, Russian and English names, taxonomy, origin status, occurrence records and the evidence curated for each species.')}
      />
      <FilterBar activeCount={active} onReset={() => setParams({}, { replace: true })}>
        <div className="sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-subtle">{tr('Search')}</span>
          <SearchInput value={q} onChange={(v) => set('q', v)} label={tr('Search plants by name')} placeholder={tr('Latin, Uzbek, Russian or English name')} />
        </div>
        <SelectFilter label={tr('Region with records')} value={region} onChange={(v) => set('region', v)} options={options.regions.map((r) => ({ value: r.id, label: r.name }))} allLabel={tr('All regions')} />
        <SelectFilter label={tr('Family')} value={family} onChange={(v) => set('family', v)} options={options.families.map((f) => ({ value: f, label: f }))} allLabel={tr('All families')} />
        <SelectFilter label={tr('Plant category')} value={category} onChange={(v) => set('category', v)} options={options.categories.map((f) => ({ value: f, label: f }))} allLabel={tr('All categories')} />
        <SelectFilter label={tr('Bioactive compound')} value={compound} onChange={(v) => set('compound', v)} options={options.compounds.map((c) => ({ value: c.id, label: c.name }))} allLabel={tr('Any compound')} />
        <SelectFilter label={tr('Evidence availability')} value={evidence} onChange={(v) => set('evidence', v)} options={EVIDENCE_OPTIONS} allLabel={tr('Any evidence')} />
        <SelectFilter label={tr('Origin status in Uzbekistan')} value={origin} onChange={(v) => set('origin', v)} options={ORIGIN_STATUSES.map((o) => ({ value: o, label: ORIGIN_LABEL[o] }))} allLabel={tr('Any status')} />
        <SelectFilter
          label={tr('Conservation status')}
          value={conservation}
          onChange={(v) => set('conservation', v)}
          options={[...options.conservation.map((c) => ({ value: c, label: c })), { value: '__none', label: NOT_ESTABLISHED }]}
          allLabel={tr('Any status')}
        />
      </FilterBar>

      {error ? (
        <ErrorState title={tr('Plants could not be loaded')} message={error} onRetry={() => void reload()} />
      ) : loading ? (
        <SkeletonCards />
      ) : results.length === 0 ? (
        <EmptyState
          title={tr('No plant matches these filters')}
          action={
            <Button variant="primary" onClick={() => setParams({}, { replace: true })}>
              {tr('Clear filters')}
            </Button>
          }
        >
          {trn('Try a different name or remove a filter. The catalog currently holds {0} species.', data.plants.length)}
        </EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-subtle" role="status">
            {trn('{0} of {1} species', results.length, data.plants.length)}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {results.map((p) => (
              <PlantCard key={p.id} plant={p} />
            ))}
          </div>
        </>
      )}
    </>
  )
}
