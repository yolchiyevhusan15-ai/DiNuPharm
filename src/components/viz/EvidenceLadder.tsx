import { EVIDENCE_LABEL, EVIDENCE_ORDER } from '../../lib/labels'
import type { Maturity } from '../../lib/gaps'
import { cx } from '../ui'

/**
 * Evidence-level indicator: one segment per category of primary evidence, filled when
 * DiNuPharm holds at least one record of that category. Counts are written out, so the
 * indicator never relies on colour alone.
 */
export function EvidenceLadder({ maturity, compact }: { maturity: Maturity; compact?: boolean }) {
  const summary = EVIDENCE_ORDER.map((l) => `${EVIDENCE_LABEL[l]}: ${maturity.counts[l]}`).join('; ')
  return (
    <div>
      <div className="flex gap-1" role="img" aria-label={`Curated evidence — ${summary}; narrative reviews: ${maturity.counts.narrative_review}`}>
        {EVIDENCE_ORDER.map((level) => {
          const n = maturity.counts[level]
          return (
            <div key={level} className="min-w-0 flex-1" title={`${EVIDENCE_LABEL[level]}: ${n} record${n === 1 ? '' : 's'}`}>
              <div className={cx('h-1.5 rounded-full', n > 0 ? 'bg-botanical' : 'bg-line')} />
              {!compact && (
                <p className={cx('mt-1 truncate text-[0.65rem] leading-tight', n > 0 ? 'font-semibold text-forest' : 'text-muted')}>
                  {EVIDENCE_LABEL[level].replace('Human clinical study', 'Clinical').replace('Systematic review', 'Syst. review').replace('Traditional use', 'Traditional').replace('Animal study', 'Animal')}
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
            ? 'No curated findings yet'
            : `${maturity.total} curated finding${maturity.total === 1 ? '' : 's'}${maturity.hasHuman ? ', incl. human data' : ', no human data'}`}
        </p>
      )}
    </div>
  )
}
