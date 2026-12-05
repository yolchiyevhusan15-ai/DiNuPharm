import { EVIDENCE_LABEL, EVIDENCE_ORDER, EVIDENCE_SHORT } from '../../lib/labels'
import type { Maturity } from '../../lib/gaps'
import { cx } from '../ui'
import { tr } from '../../lib/i18n'

/**
 * Evidence-level indicator: one segment per category of primary evidence, filled when
 * DiNuPharm holds at least one record of that category. Counts are written out, so the
 * indicator never relies on colour alone.
 */
export function EvidenceLadder({ maturity, compact }: { maturity: Maturity; compact?: boolean }) {
  const summary = EVIDENCE_ORDER.map((l) => `${EVIDENCE_LABEL[l]}: ${maturity.counts[l]}`).join('; ')
  if (!compact)
    return (
      <div>
        <p className="mb-1.5 text-xs font-semibold tracking-wide text-subtle uppercase">{tr('Findings on record by evidence category')}</p>
        <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          {EVIDENCE_ORDER.map((level) => {
            const n = maturity.counts[level]
            return (
              <li key={level} title={EVIDENCE_LABEL[level]} className={cx('rounded-lg border px-2 py-1.5', n > 0 ? 'border-botanical/40 bg-botanical-tint/70' : 'border-line bg-white')}>
                <span className={cx('block font-display text-base leading-tight font-bold tabular-nums', n > 0 ? 'text-forest' : 'text-muted')}>{n}</span>
                <span className={cx('block text-[0.7rem] leading-tight', n > 0 ? 'text-forest' : 'text-subtle')}>{EVIDENCE_SHORT[level]}</span>
              </li>
            )
          })}
        </ul>
      </div>
    )
  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={tr('Curated evidence — {0}; narrative reviews: {1}', summary, maturity.counts.narrative_review)}>
        {EVIDENCE_ORDER.map((level) => {
          const n = maturity.counts[level]
          return (
            <div key={level} className="min-w-0 flex-1" title={tr('{0}: {1} record{2}', EVIDENCE_LABEL[level], n, n === 1 ? '' : 's')}>
              <div className={cx('h-1.5 rounded-full', n > 0 ? 'bg-botanical' : 'bg-line')} />
              {!compact && (
                <p className={cx('mt-1 truncate text-[0.65rem] leading-tight', n > 0 ? 'font-semibold text-forest' : 'text-muted')}>
                  {EVIDENCE_SHORT[level]}
                  <span className="tabular-nums"> · {n}</span>
                </p>
              )}
            </div>
          )
        })}
      </div>
      {compact && (
        <p className="mt-1.5 text-xs text-subtle">
          {maturity.total === 0
            ? tr('No curated findings yet')
            : tr('{0} curated finding{1}{2}', maturity.total, maturity.total === 1 ? '' : 's', maturity.hasHuman ? tr(', incl. human data') : tr(', no human data'))}
        </p>
      )}
    </div>
  )
}
