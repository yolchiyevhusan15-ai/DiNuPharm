import { cx } from '../ui'
import { tr } from '../../lib/i18n'

// Validated two-colour pair (CVD ΔE ≥ 8); shape differs too, so identity never rests on colour alone.
export const MARKER = { specimen: '#2E8B63', observation: '#C2872B' }

export function MapLegend({ className }: { className?: string }) {
  return (
    <ul className={cx('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-subtle', className)} aria-label={tr('Map legend')}>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-full" style={{ background: MARKER.specimen, boxShadow: '0 0 0 2px #fff, 0 0 0 3px #2E8B63' }} /> {tr('Herbarium specimen')}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-3 rounded-full border-[3px] bg-white" style={{ borderColor: MARKER.observation }} /> {tr('Field observation')}
      </li>
      <li className="flex items-center gap-1.5">
        <span className="h-3 w-4 rounded-sm border border-botanical/50 bg-botanical/15" /> {tr('Region with records')}
      </li>
    </ul>
  )
}
