import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AdmeTable } from '../components/records'
import { Card, EmptyState, ErrorState, FilterBar, Notice, PageHeader, SectionTitle, SelectFilter, Skeleton, cx } from '../components/ui'
import { AdmeFlow } from '../components/viz/AdmeFlow'
import { useData } from '../lib/data'
import { PHASE_LABEL } from '../lib/labels'
import { ADME_PHASES, type AdmePhase } from '../lib/types'

const KEYS = ['compound', 'phase', 'species', 'type'] as const
const TYPE_LABEL: Record<string, string> = { experimental: 'Experimental', predicted: 'Predicted (in silico)', review_summary: 'Review summary' }

export default function Adme() {
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const get = (k: (typeof KEYS)[number]) => params.get(k) ?? ''
  const set = (k: (typeof KEYS)[number], v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const compound = get('compound')
  const phase = get('phase') as AdmePhase | ''
  const species = get('species')
  const type = get('type')

  const speciesOptions = useMemo(
    () => [...new Set(data.adme_records.flatMap((r) => (r.species ?? '').split(';').map((s) => s.trim().toLowerCase())).filter(Boolean))].sort(),
    [data.adme_records],
  )
  const scoped = useMemo(
    () =>
      data.adme_records.filter(
        (r) =>
          (!compound || r.compound_id === compound) &&
          (!species || (r.species ?? '').toLowerCase().includes(species)) &&
          (!type || r.data_type === type),
      ),
    [data.adme_records, compound, species, type],
  )
  const rows = phase ? scoped.filter((r) => r.phase === phase) : scoped
  const withData = data.compounds.filter((c) => index.admeOfCompound.has(c.id)).sort((a, b) => a.name.localeCompare(b.name))
  const withoutData = data.compounds.filter((c) => !index.admeOfCompound.has(c.id)).sort((a, b) => a.name.localeCompare(b.name))
  const numeric = data.adme_records.filter((r) => r.value).length

  return (
    <>
      <PageHeader
        eyebrow="PhytoADME"
        title="Pharmacokinetic evidence explorer"
        lead="Absorption, distribution, metabolism and excretion of plant compounds: species, dose, formulation, route, study design and reference for every record."
      />
      <div className="mb-5 space-y-3">
        <Notice tone="gold" title="No value is ever estimated here">
          Numeric parameters (Cmax, Tmax, half-life, AUC, bioavailability) appear only when they have been extracted from a publication and checked.
          Predicted (in silico) values are labelled as predictions and never mixed with experimental results.
          {!loading && numeric === 0 && ' At present all records are qualitative findings; no numeric value has been verified yet.'}
        </Notice>
      </div>

      {error ? (
        <ErrorState title="ADME records could not be loaded" message={error} onRetry={() => void reload()} />
      ) : loading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <FilterBar activeCount={KEYS.filter((k) => get(k)).length} onReset={() => setParams({}, { replace: true })}>
            <div className="sm:col-span-2">
              <SelectFilter
                label="Compound"
                value={compound}
                onChange={(v) => set('compound', v)}
                options={[...withData.map((c) => ({ value: c.id, label: c.name })), ...withoutData.map((c) => ({ value: c.id, label: `${c.name} (no record yet)` }))]}
                allLabel="All compounds"
              />
            </div>
            <SelectFilter label="Stage" value={phase} onChange={(v) => set('phase', v)} options={ADME_PHASES.map((p) => ({ value: p, label: PHASE_LABEL[p] }))} allLabel="All stages" />
            <SelectFilter label="Species studied" value={species} onChange={(v) => set('species', v)} options={speciesOptions.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} allLabel="Any species" />
            <SelectFilter label="Data type" value={type} onChange={(v) => set('type', v)} options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} allLabel="Any type" />
          </FilterBar>

          <section className="mb-6">
            <SectionTitle hint={compound ? `Records for ${index.compound.get(compound)?.name ?? compound}. Select a stage to filter.` : 'Across all compounds. Select a stage to filter.'}>
              ADME pathway
            </SectionTitle>
            <AdmeFlow records={scoped} active={phase || null} onSelect={(p) => set('phase', p ?? '')} />
          </section>

          {rows.length === 0 ? (
            <EmptyState title="Not yet established">
              {compound
                ? `No pharmacokinetic record matching these filters has been curated for ${index.compound.get(compound)?.name ?? 'this compound'}.`
                : 'No pharmacokinetic record matches these filters.'}
            </EmptyState>
          ) : (
            <>
              <p className="mb-3 text-sm text-subtle" role="status">
                {rows.length} of {data.adme_records.length} records
              </p>
              <AdmeTable records={rows} />
            </>
          )}

          <Card className="mt-8">
            <SectionTitle hint="Stages with at least one sourced record, per compound">Coverage by compound</SectionTitle>
            <div className="overflow-x-auto">
              <table className="table-sci min-w-[36rem]">
                <thead>
                  <tr>
                    <th scope="col">Compound</th>
                    {ADME_PHASES.map((p) => (
                      <th key={p} scope="col" className="text-center">
                        {PHASE_LABEL[p]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...withData, ...withoutData].map((c) => {
                    const recs = index.admeOfCompound.get(c.id) ?? []
                    return (
                      <tr key={c.id}>
                        <th scope="row" className="text-left font-medium">
                          <Link to={`/compounds/${c.id}`} className="text-botanical hover:text-forest">
                            {c.name}
                          </Link>
                        </th>
                        {ADME_PHASES.map((p) => {
                          const n = recs.filter((r) => r.phase === p).length
                          return (
                            <td key={p} className="text-center">
                              <button
                                type="button"
                                onClick={() => setParams({ compound: c.id, phase: p }, { replace: true })}
                                className={cx(
                                  'inline-flex min-w-16 justify-center rounded-md px-2 py-1 text-xs font-semibold',
                                  n ? 'bg-botanical-tint text-forest hover:bg-botanical/25' : 'border border-dashed border-muted/50 font-normal text-muted italic',
                                )}
                                aria-label={`${c.name}, ${PHASE_LABEL[p]}: ${n ? `${n} record${n === 1 ? '' : 's'}` : 'not yet established'}`}
                              >
                                {n ? `${n} record${n === 1 ? '' : 's'}` : 'none'}
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  )
}
