import { Sparkles } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Cite } from '../components/Cite'
import { Badge, Card, EmptyState, ErrorState, Notice, PageHeader, SelectFilter, SkeletonCards, TabPanel, Tabs, VerificationBadge, cx } from '../components/ui'
import { useData } from '../lib/data'
import { deriveGaps } from '../lib/gaps'
import { GAP_LABEL } from '../lib/labels'
import { GAP_TYPES, type GapType } from '../lib/types'
import { tr, trn } from '../lib/i18n'

export default function Opportunities() {
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'hypotheses' ? 'hypotheses' : 'gaps'
  const type = (params.get('type') ?? '') as GapType | ''
  const plant = params.get('plant') ?? ''
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const gaps = useMemo(() => deriveGaps(data, index), [data, index])
  const counts = useMemo(() => {
    const m = Object.fromEntries(GAP_TYPES.map((t) => [t, 0])) as Record<GapType, number>
    for (const g of gaps) m[g.type]++
    return m
  }, [gaps])
  const shownGaps = gaps.filter(
    (g) =>
      (!type || g.type === type) &&
      (!plant || g.plant?.id === plant || (g.compound && (index.plantsOfCompound.get(g.compound.id) ?? []).some((l) => l.plant_id === plant))),
  )
  const questions = data.research_questions.filter((q) => (!type || q.gap_type === type) && (!plant || q.plant_id === plant))
  const max = Math.max(1, ...Object.values(counts))

  return (
    <>
      <PageHeader
        eyebrow={tr('Research Opportunities')}
        title={tr('Where the evidence runs out')}
        lead={tr('Understudied plants, missing pharmacokinetic data, limited toxicity research and missing clinical evidence, found by analysing the records in this database.')}
      />
      {error ? (
        <ErrorState title={tr('Research opportunities could not be loaded')} message={error} onRetry={() => void reload()} />
      ) : loading ? (
        <SkeletonCards count={4} />
      ) : (
        <>
          <Card className="mb-5">
            <h2 className="text-base font-semibold">{tr('Gaps by type')}</h2>
            <p className="mt-0.5 text-sm text-subtle">{tr('Computed from published records. Select a row to filter both tabs.')}</p>
            <ul className="mt-4 space-y-1.5">
              {GAP_TYPES.map((t) => (
                <li key={t}>
                  <button
                    type="button"
                    aria-pressed={type === t}
                    onClick={() => set('type', type === t ? '' : t)}
                    className={cx('grid w-full grid-cols-[11rem_1fr_2rem] items-center gap-3 rounded-md px-2 py-1 text-left text-sm hover:bg-ivory sm:grid-cols-[15rem_1fr_2rem]', type === t && 'bg-botanical-tint/60')}
                  >
                    <span className={type === t ? 'font-semibold text-forest' : 'text-ink'}>{GAP_LABEL[t]}</span>
                    <span className="h-2.5 rounded-full bg-ivory-deep">
                      <span className="block h-2.5 rounded-full bg-botanical" style={{ width: `${(counts[t] / max) * 100}%`, minWidth: counts[t] ? 4 : 0 }} />
                    </span>
                    <span className="text-right text-subtle tabular-nums">{counts[t]}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-4 max-w-xs">
              <SelectFilter label={tr('Plant')} value={plant} onChange={(v) => set('plant', v)} options={data.plants.map((p) => ({ value: p.id, label: p.latin_name }))} allLabel={tr('All plants')} />
            </div>
          </Card>

          <Tabs
            label={tr('Research opportunity views')}
            active={view}
            onChange={(v) => set('view', v === 'gaps' ? '' : v)}
            tabs={[
              { id: 'gaps', label: tr('Gaps in this database'), count: shownGaps.length },
              { id: 'hypotheses', label: tr('Suggested research questions'), count: questions.length },
            ]}
          />

          <TabPanel id="gaps" active={view}>
            <div className="mb-4">
              <Notice>
                {tr('A gap here means “no record in DiNuPharm”. It does not prove that no study exists. Check the literature before designing a study.')}
              </Notice>
            </div>
            {shownGaps.length === 0 ? (
              <EmptyState title={tr('No gap matches these filters')} />
            ) : (
              <ul className="grid gap-3 lg:grid-cols-2">
                {shownGaps.map((g) => (
                  <Card as="li" key={g.id} className="!p-4">
                    <Badge>{GAP_LABEL[g.type]}</Badge>
                    <p className="mt-2 font-display font-semibold text-forest">{g.title}</p>
                    <p className="mt-1 text-sm text-ink">{g.detail}</p>
                    <p className="mt-3 text-sm">
                      {g.plant && (
                        <Link to={`/plants/${g.plant.id}`} className="font-medium text-botanical hover:text-forest">
                          {tr('Open')} <i className="latin">{g.plant.latin_name}</i>
                        </Link>
                      )}
                      {g.compound && (
                        <Link to={`/compounds/${g.compound.id}`} className="font-medium text-botanical hover:text-forest">
                          {trn('Open {0}', g.compound.name)}
                        </Link>
                      )}
                    </p>
                  </Card>
                ))}
              </ul>
            )}
          </TabPanel>

          <TabPanel id="hypotheses" active={view}>
            <div className="mb-4">
              <Notice tone="warn" title={tr('Hypotheses, not findings')}>
                {tr('The questions below were drafted with AI assistance from gaps in the curated records. They are proposals for future research. None of them is a confirmed result, and none should be cited as evidence.')}
              </Notice>
            </div>
            {questions.length === 0 ? (
              <EmptyState title={tr('No research question matches these filters')} />
            ) : (
              <ul className="grid gap-3 lg:grid-cols-2">
                {questions.map((q) => (
                  <Card as="li" key={q.id} className="!border-dashed !p-5">
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="warn">
                        <Sparkles aria-hidden className="size-3" />
                        {q.origin === 'ai_hypothesis' ? tr('AI-suggested hypothesis') : tr('Curator question')}
                      </Badge>
                      <Badge>{GAP_LABEL[q.gap_type]}</Badge>
                      <VerificationBadge status={q.verification_status} />
                    </div>
                    <p className="mt-3 font-display text-[1.05rem] font-semibold text-forest">{q.title}</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink">{q.rationale}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-subtle">
                      {q.plant_id && (
                        <Link to={`/plants/${q.plant_id}`} className="font-medium text-botanical hover:text-forest">
                          <i className="latin">{index.plant.get(q.plant_id)?.latin_name ?? q.plant_id}</i>
                        </Link>
                      )}
                      {q.compound_id && (
                        <Link to={`/compounds/${q.compound_id}`} className="font-medium text-botanical hover:text-forest">
                          {index.compound.get(q.compound_id)?.name ?? q.compound_id}
                        </Link>
                      )}
                    </div>
                    <p className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-subtle">
                      {tr('Records it builds on')}
                      {q.source_ids.length ? q.source_ids.map((s) => <Cite key={s} id={s} />) : <span className="italic">{tr('none linked')}</span>}
                    </p>
                  </Card>
                ))}
              </ul>
            )}
          </TabPanel>
        </>
      )}
    </>
  )
}
