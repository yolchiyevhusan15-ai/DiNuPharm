import { ArrowRight } from 'lucide-react'
import { PHASE_HELP, PHASE_LABEL } from '../../lib/labels'
import { ADME_PHASES, type AdmePhase, type AdmeRecord } from '../../lib/types'
import { cx } from '../ui'
import { tr } from '../../lib/i18n'

const GLYPH: Record<AdmePhase, string> = { absorption: 'A', distribution: 'D', metabolism: 'M', excretion: 'E' }

/**
 * ADME flow diagram. Each stage shows how many sourced records exist; stages without a
 * record are drawn as explicit gaps rather than left out.
 */
export function AdmeFlow({
  records,
  active,
  onSelect,
}: {
  records: AdmeRecord[]
  active?: AdmePhase | null
  onSelect?: (phase: AdmePhase | null) => void
}) {
  return (
    <ol className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={tr('ADME stages and available evidence')}>
      {ADME_PHASES.map((phase, i) => {
        const rows = records.filter((r) => r.phase === phase)
        const numeric = rows.filter((r) => r.value).length
        const has = rows.length > 0
        const selected = active === phase
        const body = (
          <>
            <div className="flex items-center justify-between">
              <span
                className={cx(
                  'flex size-9 items-center justify-center rounded-full font-display text-sm font-bold',
                  has ? 'bg-forest text-white' : 'border border-dashed border-muted/60 text-muted',
                )}
              >
                {GLYPH[phase]}
              </span>
              {i < ADME_PHASES.length - 1 && <ArrowRight aria-hidden className="hidden size-4 text-gold-ink/60 lg:block" />}
            </div>
            <p className="mt-3 font-display font-semibold text-forest">{PHASE_LABEL[phase]}</p>
            <p className="text-xs text-subtle">{PHASE_HELP[phase]}</p>
            <p className={cx('mt-3 text-sm font-semibold', has ? 'text-forest' : 'text-subtle italic')}>
              {has ? tr('{0} sourced record{1}', rows.length, rows.length === 1 ? '' : 's') : tr('Not yet established')}
            </p>
            {has && <p className="text-xs text-subtle">{numeric > 0 ? tr('{0} with a reported value', numeric) : tr('Qualitative findings only')}</p>}
          </>
        )
        const cls = cx(
          'block h-full w-full rounded-xl border p-4 text-left transition-colors',
          has ? 'border-line bg-white' : 'border-dashed border-line bg-ivory/50',
          selected && 'border-botanical ring-2 ring-botanical/25',
          onSelect && 'hover:border-botanical',
        )
        return (
          <li key={phase}>
            {onSelect ? (
              <button type="button" aria-pressed={selected} onClick={() => onSelect(selected ? null : phase)} className={cls}>
                {body}
              </button>
            ) : (
              <div className={cls}>{body}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
