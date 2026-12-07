import { Check, Minus } from 'lucide-react'
import { Link } from 'react-router'
import { CHECKLIST_PRINTED_NAMES } from '../data/checklist'
import { useData } from '../lib/data'
import { tr, trn } from '../lib/i18n'
import type { Plant } from '../lib/types'
import { databaseStats, plantVerification, STEP_LABEL, VERIFICATION_STEPS } from '../lib/verification'
import { Cite } from './Cite'
import { Card, Notice, SectionTitle, Stat } from './ui'

/** The six statements about one species, each with what it rests on. */
export function VerificationCard({ plant }: { plant: Plant }) {
  const { index } = useData()
  const v = plantVerification(plant, index)
  const done = VERIFICATION_STEPS.filter((s) => v[s].ok).length
  return (
    <Card>
      <SectionTitle hint={tr('Each line is true only when a record supports it; none is assumed from another')}>
        {trn('Verification: {0} of {1}', done, VERIFICATION_STEPS.length)}
      </SectionTitle>
      <ol className="space-y-2.5">
        {VERIFICATION_STEPS.map((s) => (
          <li key={s} className="flex gap-2.5 text-sm">
            <span
              className={
                v[s].ok
                  ? 'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-forest text-white'
                  : 'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-dashed border-gold-ink/60 text-gold-ink'
              }
            >
              {v[s].ok ? <Check aria-hidden className="size-3.5" /> : <Minus aria-hidden className="size-3.5" />}
            </span>
            <span className="min-w-0">
              <span className={v[s].ok ? 'font-semibold text-forest' : 'font-semibold text-ink'}>{STEP_LABEL[s]}</span>
              <span className="sr-only">{v[s].ok ? tr('On record') : tr('Missing')}</span>
              <span className="block text-subtle">{v[s].basis}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  )
}

/** Says plainly that a species is known here from the checklist alone. */
export function ChecklistNotice({ plant }: { plant: Plant }) {
  const c = plant.checklist
  if (!c) return null
  return (
    <Notice tone={c.only ? 'warn' : 'info'} title={c.only ? tr('Checklist record, not a curated profile') : tr('Also listed in the checklist of arid-region medicinal plants')}>
      {c.only
        ? tr('This species is included because a published checklist counts it among the medicinal plants of the arid regions of Uzbekistan. No curator has built its profile yet, so uses, compounds, effects and safety are not documented here.')
        : tr('The same species appears in the published checklist of medicinal plants of the arid regions of Uzbekistan.')}{' '}
      <Cite id={c.source_id} />
      <span className="mt-1 block text-sm">
        {trn('Name in the source: {0}', <i className="latin">{c.printed_names.join('; ')}</i>)}
      </span>
    </Notice>
  )
}

/** Counts for the whole database, computed from the records each time the page is drawn. */
export function DatabaseStatistics() {
  const { data, index } = useData()
  const s = databaseStats(data.plants, index)
  const link = (step: string) => `/plants?verified=${step}`
  return (
    <Card as="section" className="mb-5">
      <SectionTitle hint={tr('Counted from the records in the database each time this page opens')}>{tr('Database statistics')}</SectionTitle>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-4">
        <Stat label={tr('Registered species')} value={s.total} hint={tr('{0} curated profiles, {1} from the checklist only', s.curated, s.checklistOnly)} />
        {VERIFICATION_STEPS.map((step) => (
          <Link key={step} to={link(step)} className="rounded-lg no-underline hover:bg-ivory">
            <Stat
              label={STEP_LABEL[step]}
              value={s.steps[step]}
              hint={step === 'traditional' && s.traditionalChecklistOnly > 0 ? tr('{0} of them at checklist level only', s.traditionalChecklistOnly) : undefined}
            />
          </Link>
        ))}
        <Link to="/plants?verified=awaiting" className="rounded-lg no-underline hover:bg-ivory">
          <Stat label={tr('Awaiting curator review')} value={s.awaiting} />
        </Link>
      </dl>
      {CHECKLIST_PRINTED_NAMES > 0 && (
        <p className="mt-4 border-t border-line pt-3 text-xs text-subtle">
          {tr('The checklist prints {0} names. Synonyms and subspecies of one species are counted once, so the number of species is lower.', CHECKLIST_PRINTED_NAMES)}
        </p>
      )}
    </Card>
  )
}
