import { Plus, X } from 'lucide-react'
import { Fragment, useMemo, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Cite } from '../components/Cite'
import { Badge, Button, Card, EmptyState, ErrorState, Formula, NotEstablished, Notice, PageHeader, Skeleton, cx } from '../components/ui'
import { EvidenceLadder } from '../components/viz/EvidenceLadder'
import { useData, type DataIndex } from '../lib/data'
import { compoundMaturity, plantMaturity, type Maturity } from '../lib/gaps'
import { EVIDENCE_LABEL, EVIDENCE_ORDER, ORIGIN_LABEL, PHASE_LABEL } from '../lib/labels'
import { ADME_PHASES, type AdmeRecord, type Claim } from '../lib/types'

const MAX = 4

interface Column {
  id: string
  title: ReactNode
  to: string
  facts: { label: string; value: ReactNode }[]
  maturity: Maturity
  claims: Claim[]
  adme: AdmeRecord[]
}

function compoundColumn(id: string, index: DataIndex): Column | null {
  const c = index.compound.get(id)
  if (!c) return null
  const plants = (index.plantsOfCompound.get(id) ?? []).map((l) => index.plant.get(l.plant_id)?.latin_name).filter(Boolean)
  return {
    id,
    title: c.name,
    to: `/compounds/${id}`,
    facts: [
      { label: 'Chemical class', value: c.subclass ? `${c.compound_class} · ${c.subclass}` : c.compound_class },
      { label: 'Formula', value: <Formula value={c.formula} /> },
      { label: 'Molecular weight', value: c.molecular_weight != null ? `${c.molecular_weight} g/mol` : <NotEstablished /> },
      { label: 'Source plants', value: plants.length ? <i className="latin">{[...new Set(plants)].join(', ')}</i> : <NotEstablished /> },
    ],
    maturity: compoundMaturity(c, index),
    claims: index.claimsOfCompound.get(id) ?? [],
    adme: index.admeOfCompound.get(id) ?? [],
  }
}

function plantColumn(id: string, index: DataIndex): Column | null {
  const p = index.plant.get(id)
  if (!p) return null
  const links = index.compoundsOfPlant.get(id) ?? []
  const compoundIds = [...new Set(links.map((l) => l.compound_id))]
  return {
    id,
    title: <i className="latin">{p.latin_name}</i>,
    to: `/plants/${id}`,
    facts: [
      { label: 'Family', value: p.family },
      { label: 'Status in Uzbekistan', value: ORIGIN_LABEL[p.origin_status] },
      { label: 'Parts used', value: p.parts_used.length ? p.parts_used.join(', ') : <NotEstablished /> },
      { label: 'Linked compounds', value: compoundIds.length ? compoundIds.map((c) => index.compound.get(c)?.name ?? c).join(', ') : <NotEstablished /> },
    ],
    maturity: plantMaturity(p, index),
    claims: [...(index.claimsOfPlant.get(id) ?? []), ...compoundIds.flatMap((c) => index.claimsOfCompound.get(c) ?? [])],
    adme: compoundIds.flatMap((c) => index.admeOfCompound.get(c) ?? []),
  }
}

function Section({ children }: { children: ReactNode }) {
  return (
    <div className="col-span-full border-t border-line bg-forest px-3 py-2 text-xs font-semibold tracking-wider text-white uppercase">{children}</div>
  )
}

export default function Compare() {
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const mode = params.get('mode') === 'plants' ? 'plants' : 'compounds'
  const ids = (params.get('ids') ?? '').split(',').filter(Boolean).slice(0, MAX)
  const update = (nextIds: string[], nextMode = mode) => {
    const next = new URLSearchParams()
    if (nextMode === 'plants') next.set('mode', 'plants')
    if (nextIds.length) next.set('ids', nextIds.join(','))
    setParams(next, { replace: true })
  }

  const idsKey = ids.join(',')
  const columns = useMemo(
    () => idsKey.split(',').filter(Boolean).map((id) => (mode === 'plants' ? plantColumn(id, index) : compoundColumn(id, index))).filter((c): c is Column => c !== null),
    [idsKey, mode, index],
  )
  const candidates = (mode === 'plants' ? data.plants.map((p) => ({ id: p.id, label: p.latin_name })) : data.compounds.map((c) => ({ id: c.id, label: c.name })))
    .filter((c) => !ids.includes(c.id))
    .sort((a, b) => a.label.localeCompare(b.label))

  // Suggest the two best-documented records so the first comparison is informative.
  const suggestion = useMemo(() => {
    const weight = (id: string) =>
      mode === 'plants'
        ? plantMaturity(index.plant.get(id)!, index).total
        : (index.claimsOfCompound.get(id)?.length ?? 0) + (index.admeOfCompound.get(id)?.length ?? 0)
    return (mode === 'plants' ? data.plants.map((p) => ({ id: p.id, label: p.latin_name })) : data.compounds.map((c) => ({ id: c.id, label: c.name })))
      .map((c) => ({ ...c, w: weight(c.id) }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 2)
  }, [mode, data, index])

  const activityCategories = [...new Set(columns.flatMap((c) => c.claims.filter((x) => x.domain !== 'safety').map((x) => x.category)))].sort()
  const safetyCategories = [...new Set(columns.flatMap((c) => c.claims.filter((x) => x.domain === 'safety').map((x) => x.category)))].sort()
  const gridStyle = { gridTemplateColumns: `minmax(9rem, 12rem) repeat(${Math.max(columns.length, 1)}, minmax(13rem, 1fr))` }

  const cell = 'border-t border-line px-3 py-3 text-sm'
  const rowHead = cx(cell, 'bg-ivory/60 font-medium text-subtle')
  const findings = (rows: Claim[]) =>
    rows.length === 0 ? (
      <NotEstablished />
    ) : (
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-1.5">
            <Badge tone={r.evidence_level === 'clinical_trial' || r.evidence_level === 'systematic_review' ? 'green' : 'neutral'}>{EVIDENCE_LABEL[r.evidence_level]}</Badge>
            <Cite id={r.source_id} />
          </li>
        ))}
      </ul>
    )

  return (
    <>
      <PageHeader
        eyebrow="Compound Comparison"
        title="Compare evidence side by side"
        lead={`Put up to ${MAX} compounds or plants next to each other: activity, pharmacokinetic coverage, safety records and the maturity of the evidence.`}
      />

      <Card className="mb-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div role="group" aria-label="What to compare" className="flex gap-1 self-start rounded-lg border border-line p-0.5">
            {(['compounds', 'plants'] as const).map((m) => (
              <Button key={m} variant={mode === m ? 'primary' : 'ghost'} aria-pressed={mode === m} className="min-h-9 px-4 py-1.5 capitalize" onClick={() => update([], m)}>
                {m}
              </Button>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <label htmlFor="cmp-add" className="mb-1 block text-xs font-semibold text-subtle">
              Add a {mode === 'plants' ? 'plant' : 'compound'} ({ids.length}/{MAX})
            </label>
            <select
              id="cmp-add"
              className="input"
              value=""
              disabled={ids.length >= MAX || loading}
              onChange={(e) => e.target.value && update([...ids, e.target.value])}
            >
              <option value="">{ids.length >= MAX ? 'Remove one to add another' : `Choose a ${mode === 'plants' ? 'plant' : 'compound'}…`}</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          {ids.length > 0 && (
            <Button variant="ghost" onClick={() => update([])}>
              <X aria-hidden className="size-4" /> Clear
            </Button>
          )}
        </div>
        {columns.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {columns.map((c) => (
              <li key={c.id} className="inline-flex items-center gap-1 rounded-full border border-botanical/30 bg-botanical-tint py-1 pr-1 pl-3 text-sm font-medium text-forest">
                {c.title}
                <button type="button" aria-label="Remove from comparison" onClick={() => update(ids.filter((x) => x !== c.id))} className="flex size-6 items-center justify-center rounded-full hover:bg-botanical/20">
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {error ? (
        <ErrorState title="The comparison could not be loaded" message={error} onRetry={() => void reload()} />
      ) : loading ? (
        <Skeleton className="h-80 w-full" />
      ) : columns.length < 2 ? (
        <EmptyState
          title={columns.length === 0 ? `Choose two or more ${mode} to compare` : 'Add one more to start comparing'}
          action={
            columns.length === 0 && suggestion.length === 2 ? (
              <Button variant="primary" onClick={() => update(suggestion.map((s) => s.id))}>
                <Plus aria-hidden className="size-4" /> Try {suggestion.map((s) => s.label).join(' and ')}
              </Button>
            ) : undefined
          }
        >
          Use the selector above. The comparison can be shared through the page address.
        </EmptyState>
      ) : (
        <>
          <div className="mb-4">
            <Notice>
              The comparison shows what has been curated in DiNuPharm, with the evidence category of each record. More records do not mean a stronger effect,
              and an empty cell means “not yet established”, not “absent”.
            </Notice>
          </div>
          <div className="overflow-x-auto rounded-card border border-line bg-white shadow-card">
            <div className="grid min-w-max" style={gridStyle} role="table" aria-label="Evidence comparison">
              <div className="px-3 py-3" />
              {columns.map((c) => (
                <div key={c.id} className="border-l border-line px-3 py-3">
                  <Link to={c.to} className="font-display text-base font-semibold text-forest hover:underline">
                    {c.title}
                  </Link>
                </div>
              ))}

              <Section>Identity</Section>
              {columns[0].facts.map((f, i) => (
                <Fragment key={f.label}>
                  <div className={rowHead}>{f.label}</div>
                  {columns.map((c) => (
                    <div key={c.id} className={cx(cell, 'border-l')}>
                      {c.facts[i].value}
                    </div>
                  ))}
                </Fragment>
              ))}

              <Section>Evidence maturity</Section>
              <div className={rowHead}>Evidence by category</div>
              {columns.map((c) => (
                <div key={c.id} className={cx(cell, 'border-l')}>
                  <EvidenceLadder maturity={c.maturity} compact />
                </div>
              ))}
              {EVIDENCE_ORDER.map((level) => (
                <Fragment key={level}>
                  <div className={rowHead}>{EVIDENCE_LABEL[level]}</div>
                  {columns.map((c) => {
                    const n = c.maturity.counts[level]
                    const max = Math.max(1, ...columns.map((x) => x.maturity.counts[level]))
                    return (
                      <div key={c.id} className={cx(cell, 'border-l')}>
                        <div className="flex items-center gap-2">
                          <span className="h-2 flex-1 rounded-full bg-ivory-deep">
                            <span className="block h-2 rounded-full bg-botanical" style={{ width: `${(n / max) * 100}%`, minWidth: n ? 4 : 0 }} />
                          </span>
                          <span className="w-16 text-right text-xs text-subtle tabular-nums">
                            {n} record{n === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </Fragment>
              ))}

              <Section>Biological activity</Section>
              {activityCategories.length === 0 && <div className={cx(cell, 'col-span-full text-subtle italic')}>Not yet established for any selected item.</div>}
              {activityCategories.map((cat) => (
                <Fragment key={cat}>
                  <div className={rowHead}>{cat}</div>
                  {columns.map((c) => (
                    <div key={c.id} className={cx(cell, 'border-l')}>
                      {findings(c.claims.filter((x) => x.domain !== 'safety' && x.category === cat))}
                    </div>
                  ))}
                </Fragment>
              ))}

              <Section>ADME properties</Section>
              {ADME_PHASES.map((phase) => (
                <Fragment key={phase}>
                  <div className={rowHead}>{PHASE_LABEL[phase]}</div>
                  {columns.map((c) => {
                    const rows = c.adme.filter((a) => a.phase === phase)
                    return (
                      <div key={c.id} className={cx(cell, 'border-l')}>
                        {rows.length === 0 ? (
                          <NotEstablished />
                        ) : (
                          <ul className="space-y-2">
                            {rows.map((r) => (
                              <li key={r.id}>
                                <span className="font-medium">{r.parameter}</span>
                                {r.value ? `: ${r.value} ${r.unit ?? ''}` : ''}
                                <span className="block text-xs text-subtle">
                                  {[r.species, r.route].filter(Boolean).join(' · ') || 'Species not stated'} <Cite id={r.source_id} />
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )
                  })}
                </Fragment>
              ))}

              <Section>Safety</Section>
              {safetyCategories.length === 0 && <div className={cx(cell, 'col-span-full text-subtle italic')}>Not yet established for any selected item.</div>}
              {safetyCategories.map((cat) => (
                <Fragment key={cat}>
                  <div className={rowHead}>{cat}</div>
                  {columns.map((c) => (
                    <div key={c.id} className={cx(cell, 'border-l')}>
                      {findings(c.claims.filter((x) => x.domain === 'safety' && x.category === cat))}
                    </div>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  )
}
