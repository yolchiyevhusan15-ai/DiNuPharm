import { ArrowDown, ArrowRight, Ban, Pause, Play, RotateCcw, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Cite } from '../components/Cite'
import { Badge, Button, Card, EmptyState, EvidenceBadge, Notice, PageHeader, cx } from '../components/ui'
import { MECHANISMS, type Mechanism } from '../data/mechanisms'
import { useData } from '../lib/data'
import { tr, trd, trn } from '../lib/i18n'

const CERTAINTY: Record<Mechanism['certainty'], string> = {
  established: tr('Observed in the cited study'),
  proposed: tr('Proposed, not demonstrated'),
}
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function Mechanisms() {
  const { index, loading } = useData()
  const [params, setParams] = useSearchParams()
  const available = MECHANISMS.filter((m) => index.claim.has(m.claim_id))
  const current = available.find((m) => m.id === params.get('m')) ?? available[0]
  const [withCompound, setWith] = useState(true)
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    setStage(0)
    setPlaying(false)
  }, [current?.id])
  useEffect(() => {
    if (!playing || !current) return
    if (stage >= current.stages.length - 1) {
      setPlaying(false)
      return
    }
    const t = window.setTimeout(() => setStage((s) => s + 1), 2200)
    return () => window.clearTimeout(t)
  }, [playing, stage, current])

  if (!loading && !current)
    return (
      <>
        <PageHeader eyebrow={tr('Mechanism Explorer')} title={tr('How the compounds act')} />
        <EmptyState title={tr('No mechanism is on record yet')}>{tr('A mechanism appears here once a published finding states it.')}</EmptyState>
      </>
    )
  if (!current) return null

  const claim = index.claim.get(current.claim_id)!
  const active = current.stages[stage]
  const stageClaim = index.claim.get(active.claim ?? current.claim_id) ?? claim
  const compounds = current.compound_ids.map((id) => index.compound.get(id)).filter((c) => c !== undefined)
  const plant = index.plant.get(current.plant_id)
  const ActionIcon = current.action === 'Inhibition' ? Ban : Zap

  return (
    <>
      <PageHeader
        eyebrow={tr('Mechanism Explorer')}
        title={tr('How the compounds act')}
        lead={tr('Step through each mechanism that a finding in the database states: the target, what the compound does to it, and what follows. Nothing is shown that a cited finding does not say.')}
      />
      <div className="mb-5">
        <Notice>
          {tr('In every step the left side is general textbook background, shown for comparison. Only the right side comes from the cited finding.')}
        </Notice>
      </div>

      <div className="grid gap-6 xl:grid-cols-[19rem_1fr]">
        <nav aria-label={tr('Mechanisms on record')}>
          <ul className="flex gap-2 overflow-x-auto pb-1 xl:flex-col xl:overflow-visible">
            {available.map((m) => (
              <li key={m.id} className="shrink-0 xl:shrink">
                <button
                  type="button"
                  aria-current={m.id === current.id}
                  onClick={() => setParams({ m: m.id }, { replace: true })}
                  className={cx(
                    'w-64 rounded-card border p-3.5 text-left transition-colors xl:w-full',
                    m.id === current.id ? 'border-forest bg-forest text-white shadow-card' : 'border-line bg-white text-forest hover:border-botanical',
                  )}
                >
                  <span className="block font-display text-sm leading-snug font-semibold">{trd(m.title)}</span>
                  <span className={cx('mt-1 block text-xs', m.id === current.id ? 'text-white/80' : 'text-subtle')}>
                    {trd(m.action)} · {CERTAINTY[m.certainty]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-5">
          <Card as="section">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-xl font-semibold">{trd(current.title)}</h2>
                <p className="mt-2 flex flex-wrap gap-2">
                  <Badge tone="gold">{current.target_type}</Badge>
                  <Badge tone="info">
                    <ActionIcon aria-hidden className="size-3" /> {trd(current.action)}
                  </Badge>
                  <Badge tone={current.certainty === 'established' ? 'green' : 'warn'}>{CERTAINTY[current.certainty]}</Badge>
                </p>
              </div>
              <div role="group" aria-label={tr('Show the pathway')} className="flex rounded-full border border-line bg-ivory p-1">
                {[false, true].map((w) => (
                  <button
                    key={String(w)}
                    type="button"
                    aria-pressed={withCompound === w}
                    onClick={() => setWith(w)}
                    className={cx('min-h-9 rounded-full px-3.5 text-sm font-semibold transition-colors', withCompound === w ? 'bg-forest text-white' : 'text-forest')}
                  >
                    {w ? tr('With the compound') : tr('Without it')}
                  </button>
                ))}
              </div>
            </div>

            <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-subtle uppercase">{tr('Biological target')}</dt>
                <dd className="text-ink">{trd(current.target)}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-subtle uppercase">{tr('Compound and source plant')}</dt>
                <dd className="text-ink">
                  {compounds.map((c, i) => (
                    <span key={c.id}>
                      {i > 0 && ', '}
                      <Link to={`/compounds/${c.id}`} className="font-medium text-botanical hover:text-forest">
                        {c.name}
                      </Link>
                    </span>
                  ))}
                  {compounds.length > 0 && plant && ' · '}
                  {plant && (
                    <Link to={`/plants/${plant.id}`} className="font-medium text-botanical hover:text-forest">
                      <i className="latin">{plant.latin_name}</i>
                    </Link>
                  )}
                </dd>
              </div>
            </dl>

            <ol className="mt-5 flex flex-col gap-2 lg:flex-row lg:items-stretch" aria-label={tr('Steps of the pathway')}>
              {current.stages.map((s, i) => {
                const reached = i <= stage
                const changed = withCompound && reached
                return (
                  <li key={s.title} className="flex flex-1 flex-col items-stretch gap-2 lg:flex-row lg:items-center">
                    <button
                      type="button"
                      aria-current={i === stage ? 'step' : undefined}
                      onClick={() => {
                        setPlaying(false)
                        setStage(i)
                      }}
                      className={cx(
                        'flex-1 rounded-xl border-2 p-3 text-left transition-all duration-500',
                        i === stage && 'ring-2 ring-gold ring-offset-2',
                        changed
                          ? current.certainty === 'proposed'
                            ? 'border-dashed border-gold-ink bg-gold-tint'
                            : 'border-forest bg-botanical-tint'
                          : 'border-line bg-white',
                        !reached && 'opacity-55',
                      )}
                    >
                      <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-subtle uppercase">
                        <span className={cx('flex size-6 items-center justify-center rounded-full text-[0.7rem] text-white', changed ? 'bg-forest' : 'bg-muted')}>{i + 1}</span>
                        {trd(s.title)}
                      </span>
                      <span className="mt-1.5 block text-sm text-ink">{trd(withCompound ? s.withCompound : s.normal)}</span>
                    </button>
                    {i < current.stages.length - 1 && (
                      <span aria-hidden className={cx('flex justify-center transition-colors duration-500', i < stage ? 'text-forest' : 'text-line')}>
                        <ArrowDown className="size-5 lg:hidden" />
                        <ArrowRight className="hidden size-5 lg:block" />
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button
                variant="primary"
                onClick={() => {
                  if (stage >= current.stages.length - 1) setStage(0)
                  setWith(true)
                  setPlaying((p) => !p)
                }}
              >
                {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4" />}
                {playing ? tr('Pause') : tr('Play the steps')}
              </Button>
              <Button onClick={() => setStage((s) => Math.max(0, s - 1))} disabled={stage === 0}>
                {tr('Previous step')}
              </Button>
              <Button onClick={() => setStage((s) => Math.min(current.stages.length - 1, s + 1))} disabled={stage === current.stages.length - 1}>
                {tr('Next step')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setPlaying(false)
                  setStage(0)
                }}
              >
                <RotateCcw aria-hidden className="size-4" /> {tr('Start again')}
              </Button>
              <span className="text-sm text-subtle" role="status">
                {trn('Step {0} of {1}', stage + 1, current.stages.length)}
              </span>
            </div>
            {reducedMotion() && <p className="mt-2 text-xs text-subtle">{tr('Motion is reduced on this device; use the step buttons.')}</p>}
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <p className="text-xs font-semibold tracking-wide text-subtle uppercase">{tr('Without the compound · general background')}</p>
              <p className="mt-2 text-ink">{trd(active.normal)}</p>
              <p className="mt-3 text-xs text-subtle">{tr('Textbook background, not a result of the cited study.')}</p>
            </Card>
            <Card className={current.certainty === 'proposed' ? '!border-dashed !border-gold-ink/60' : '!border-forest/40'}>
              <p className="text-xs font-semibold tracking-wide text-subtle uppercase">{tr('With the compound · from the cited finding')}</p>
              <p className="mt-2 font-medium text-forest">{trd(active.withCompound)}</p>
              <p className="mt-3 flex flex-wrap items-center gap-2">
                <EvidenceBadge level={stageClaim.evidence_level} />
                <Cite id={stageClaim.source_id} />
              </p>
            </Card>
          </div>

          <Card as="section">
            <h2 className="text-base font-semibold">{tr('The finding this mechanism rests on')}</h2>
            <p className="mt-2 text-ink">{trd(claim.statement)}</p>
            {claim.mechanism && <p className="mt-1.5 text-sm text-subtle">{trd(claim.mechanism)}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-2">
              <EvidenceBadge level={claim.evidence_level} />
              <Cite id={claim.source_id} />
            </p>
            <dl className="mt-3 grid gap-3 border-t border-line pt-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold text-forest">{tr('How far the evidence goes')}</dt>
                <dd className="text-ink">{trd(current.scope)}</dd>
              </div>
              <div>
                <dt className="font-semibold text-forest">{tr('Limitations')}</dt>
                <dd className="text-ink">{trd(claim.limitations) ?? tr('None recorded')}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </>
  )
}
