import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AdmeTable } from '../components/records'
import { Card, EmptyState, ErrorState, FilterBar, Notice, PageHeader, SectionTitle, SelectFilter, Skeleton, cx } from '../components/ui'
import { AdmeCompare } from '../components/viz/AdmeCompare'
import { AdmeFlow } from '../components/viz/AdmeFlow'
import { useData } from '../lib/data'
import { PHASE_LABEL } from '../lib/labels'
import { ADME_PHASES, type AdmePhase } from '../lib/types'
import { tr, trn } from '../lib/i18n'

const KEYS = ['compound', 'phase', 'species', 'design', 'type'] as const
/** URL value for records whose study design is not stated. */
const NO_DESIGN = '__none'
const TYPE_LABEL: Record<string, string> = { experimental: tr('Experimental'), predicted: tr('Predicted (in silico)'), review_summary: tr('Review summary') }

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
  const design = get('design')

  const speciesOptions = useMemo(
    () => [...new Set(data.adme_records.flatMap((r) => (r.species ?? '').split(';').map((s) => s.trim().toLowerCase())).filter(Boolean))].sort(),
    [data.adme_records],
  )
  const designOptions = useMemo(() => {
    const stated = [...new Set(data.adme_records.map((r) => r.study_design).filter((d): d is string => Boolean(d)))].sort()
    const options = stated.map((d) => ({ value: d, label: d }))
    return data.adme_records.some((r) => !r.study_design) ? [...options, { value: NO_DESIGN, label: tr('Design not stated') }] : options
  }, [data.adme_records])
  const scoped = useMemo(
    () =>
      data.adme_records.filter(
        (r) =>
          (!compound || r.compound_id === compound) &&
          (!species || (r.species ?? '').toLowerCase().includes(species)) &&
          (!design || (design === NO_DESIGN ? !r.study_design : r.study_design === design)) &&
          (!type || r.data_type === type),
      ),
    [data.adme_records, compound, species, design, type],
  )
  const rows = phase ? scoped.filter((r) => r.phase === phase) : scoped
  const withData = data.compounds.filter((c) => index.admeOfCompound.has(c.id)).sort((a, b) => a.name.localeCompare(b.name))
  const withoutData = data.compounds.filter((c) => !index.admeOfCompound.has(c.id)).sort((a, b) => a.name.localeCompare(b.name))
  const numeric = data.adme_records.filter((r) => r.value).length

  return (
    <>
      <PageHeader
        eyebrow={tr('PhytoADME')}
        title={tr('Pharmacokinetic evidence explorer')}
        lead={tr('Absorption, distribution, metabolism and excretion of plant compounds: species, dose, formulation, route, study design and reference for every record.')}
      />
      <div className="mb-5 space-y-3">
        <Notice tone="gold" title={tr('No value is ever estimated here')}>
          {trn('Numeric parameters (Cmax, Tmax, half-life, AUC, bioavailability) appear only when they have been extracted from a publication and checked. Predicted (in silico) values are labelled as predictions and never mixed with experimental results.{0}', !loading && numeric === 0 && tr(' At present all records are qualitative findings; no numeric value has been verified yet.'))}
        </Notice>
      </div>

      {error ? (
        <ErrorState title={tr('ADME records could not be loaded')} message={error} onRetry={() => void reload()} />
      ) : loading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <FilterBar activeCount={KEYS.filter((k) => get(k)).length} onReset={() => setParams({}, { replace: true })}>
            <div className="sm:col-span-2">
              <SelectFilter
                label={tr('Compound')}
                value={compound}
                onChange={(v) => set('compound', v)}
                options={[...withData.map((c) => ({ value: c.id, label: c.name })), ...withoutData.map((c) => ({ value: c.id, label: tr('{0} (no record yet)', c.name) }))]}
                allLabel={tr('All compounds')}
              />
            </div>
            <SelectFilter label={tr('Stage')} value={phase} onChange={(v) => set('phase', v)} options={ADME_PHASES.map((p) => ({ value: p, label: PHASE_LABEL[p] }))} allLabel={tr('All stages')} />
            <SelectFilter label={tr('Species studied')} value={species} onChange={(v) => set('species', v)} options={speciesOptions.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} allLabel={tr('Any species')} />
            <div className="sm:col-span-2">
              <SelectFilter label={tr('Study design')} value={design} onChange={(v) => set('design', v)} options={designOptions} allLabel={tr('Any study design')} />
            </div>
            <SelectFilter label={tr('Data type')} value={type} onChange={(v) => set('type', v)} options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))} allLabel={tr('Any type')} />
          </FilterBar>

          <section className="mb-6">
            <SectionTitle hint={compound ? tr('Records for {0}. Select a stage to filter.', index.compound.get(compound)?.name ?? compound) : tr('Across all compounds. Select a stage to filter.')}>
              {tr('ADME pathway')}
            </SectionTitle>
            <AdmeFlow records={scoped} active={phase || null} onSelect={(p) => set('phase', p ?? '')} />
          </section>

          {rows.length > 0 && (
            <Card className="mb-6">
              <SectionTitle hint={tr('Counted from the {0} sourced records that match the filters', rows.length)}>{tr('Study comparison')}</SectionTitle>
              <AdmeCompare records={rows} />
            </Card>
          )}

          {rows.length === 0 ? (
            <EmptyState title={tr('Not yet established')}>
              {compound
                ? tr('No pharmacokinetic record matching these filters has been curated for {0}.', index.compound.get(compound)?.name ?? 'this compound')
                : tr('No pharmacokinetic record matches these filters.')}
            </EmptyState>
          ) : (
            <>
              <p className="mb-3 text-sm text-subtle" role="status">
                {trn('{0} of {1} records', rows.length, data.adme_records.length)}
              </p>
              <AdmeTable records={rows} />
            </>
          )}

          <Card className="mt-8">
            <SectionTitle hint={tr('Stages with at least one sourced record, per compound')}>{tr('Coverage by compound')}</SectionTitle>
            <div className="overflow-x-auto">
              <table className="table-sci min-w-[36rem]">
                <thead>
                  <tr>
                    <th scope="col">{tr('Compound')}</th>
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
                                aria-label={`${c.name}, ${PHASE_LABEL[p]}: ${n ? tr('{0} record{1}', n, n === 1 ? '' : 's') : tr('not yet established')}`}
                              >
                                {n ? tr('{0} record{1}', n, n === 1 ? '' : 's') : tr('none')}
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
