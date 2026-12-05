import { ArrowRight, FlaskConical, HelpCircle, Leaf, Pill, Timer } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { DrugStage, DrugSummary } from '../lib/drugs'
import { tr, trd, trn } from '../lib/i18n'
import { Cite } from './Cite'
import { Badge, Card, EvidenceBadge, NotEstablished, cx } from './ui'

export const STAGE_LABEL: Record<DrugStage, string> = {
  medicine: tr('Medicine in use'),
  investigational: tr('Medicine under trial'),
  studied: tr('Compound under study'),
}
const STAGE_HELP: Record<DrugStage, string> = {
  medicine: tr('A sourced record describes it as a medicine used in practice.'),
  investigational: tr('It is being tested in people; it is not an approved medicine.'),
  studied: tr('Studied in the laboratory or in people, but no record describes it as a medicine.'),
}

export function StageBadge({ stage }: { stage: DrugStage }) {
  return (
    <Badge tone={stage === 'medicine' ? 'solid' : stage === 'investigational' ? 'gold' : 'neutral'} title={STAGE_HELP[stage]}>
      {stage === 'medicine' && <Pill aria-hidden className="size-3" />}
      {STAGE_LABEL[stage]}
    </Badge>
  )
}

function PlantNames({ drug, links }: { drug: DrugSummary; links?: boolean }) {
  if (drug.plants.length === 0) return <NotEstablished />
  return (
    <>
      {drug.plants.map((p, i) => (
        <span key={p.id}>
          {i > 0 && ', '}
          {links ? (
            <Link to={`/plants/${p.id}`} className="font-medium text-botanical hover:text-forest">
              <i className="latin">{p.latin_name}</i>
            </Link>
          ) : (
            <i className="latin">{p.latin_name}</i>
          )}
          {p.uz_name && <span className="text-subtle"> ({p.uz_name})</span>}
        </span>
      ))}
    </>
  )
}

const PK_SHORT: Record<string, string> = { Cmax: 'Cmax', Tmax: 'Tmax', 'Half-life': 'T½' }
const PK_FULL: Record<string, string> = { Cmax: tr('Peak level'), Tmax: tr('Time to peak'), 'Half-life': tr('Half-life') }

/** The three numbers a reader looks for first, each with the species it was measured in. */
export function PkFacts({ drug, className }: { drug: DrugSummary; className?: string }) {
  if (drug.pkFacts.length === 0)
    return (
      <p className={cx('text-sm text-subtle', className)}>
        {drug.pk.length > 0 ? trn('{0} descriptive record{1}, no measured value yet', drug.pk.length, drug.pk.length === 1 ? '' : 's') : tr('No pharmacokinetic record yet')}
      </p>
    )
  return (
    <dl className={cx('grid grid-cols-3 gap-2', className)}>
      {drug.pkFacts.map(({ parameter, record }) => (
        <div key={parameter} className="rounded-lg bg-ivory px-2.5 py-2">
          <dt className="text-[0.7rem] font-medium text-subtle" title={PK_FULL[parameter] ?? parameter}>
            {PK_SHORT[parameter] ?? parameter}
          </dt>
          <dd className="font-display text-[0.95rem] font-bold text-forest tabular-nums">
            {record.value} <span className="text-xs font-semibold">{record.unit}</span>
          </dd>
          <dd className="text-[0.7rem] text-subtle">{trd(record.species) ?? tr('Species not stated')}</dd>
        </div>
      ))}
    </dl>
  )
}

function Row({ icon: Icon, label, children }: { icon: typeof Leaf; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-botanical" />
      <div className="min-w-0 text-sm">
        <p className="text-xs font-semibold tracking-wide text-subtle uppercase">{label}</p>
        <div className="mt-0.5 text-ink">{children}</div>
      </div>
    </div>
  )
}

/** Says plainly when the finding shown is about the plant preparation, not the pure compound. */
function PlantLevelNote({ drug }: { drug: DrugSummary }) {
  if (!drug.usePlant) return null
  return (
    <span className="mt-1 block text-xs text-subtle">
      {trn('Finding for preparations of {0}, not for the pure compound.', <i className="latin">{drug.usePlant.latin_name}</i>)}
    </span>
  )
}

/** One medicine or compound at a glance: source plant, use, pharmacokinetics, open questions. */
export function DrugCard({ drug }: { drug: DrugSummary }) {
  const { compound } = drug
  return (
    <Link
      to={`/compounds/${compound.id}`}
      className="group flex h-full flex-col rounded-card border border-line bg-white p-4 no-underline shadow-card transition hover:-translate-y-0.5 hover:border-botanical/50 hover:shadow-pop sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-display text-lg font-bold text-forest">{compound.name}</p>
        <StageBadge stage={drug.stage} />
      </div>
      <div className="mt-3 space-y-3">
        <Row icon={Leaf} label={tr('Source plant')}>
          <PlantNames drug={drug} />
        </Row>
        <Row icon={Pill} label={tr('Use')}>
          {drug.use ? (
            <>
              <span className="line-clamp-3">{trd(drug.use.statement)}</span>
              <PlantLevelNote drug={drug} />
            </>
          ) : (
            <NotEstablished />
          )}
        </Row>
        <Row icon={Timer} label={tr('In the body')}>
          <PkFacts drug={drug} />
        </Row>
      </div>
      <div className="mt-auto pt-4">
        <p className="flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
          <span className="text-subtle">
            {drug.questions.length > 0 ? trn('{0} open question{1}', drug.questions.length, drug.questions.length === 1 ? '' : 's') : tr('No open question recorded')}
          </span>
          <span className="flex items-center gap-1 font-semibold text-botanical group-hover:text-forest">
            {tr('Details')} <ArrowRight aria-hidden className="size-4" />
          </span>
        </p>
      </div>
    </Link>
  )
}

/** The four questions a reader asks about a compound, answered at the top of its profile. */
export function DrugOverview({ drug, gaps }: { drug: DrugSummary; gaps: { id: string; title: string }[] }) {
  const open = [...drug.questions.map((q) => ({ id: q.id, title: trd(q.title), hypothesis: true })), ...gaps.map((g) => ({ ...g, hypothesis: false }))].slice(0, 4)
  return (
    <Card as="section">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">{tr('At a glance')}</h2>
        <StageBadge stage={drug.stage} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Row icon={Leaf} label={tr('Where it comes from')}>
          <PlantNames drug={drug} links />
        </Row>
        <Row icon={Pill} label={tr('What it is used for')}>
          {drug.use ? (
            <>
              <p>{trd(drug.use.statement)}</p>
              <PlantLevelNote drug={drug} />
              <p className="mt-1.5 flex flex-wrap items-center gap-2">
                <EvidenceBadge level={drug.use.evidence_level} />
                <Cite id={drug.use.source_id} />
              </p>
            </>
          ) : (
            <p className="text-subtle">
              <NotEstablished /> {tr('No sourced record of a medical use has been entered.')}
            </p>
          )}
        </Row>
        <Row icon={Timer} label={tr('How the body handles it')}>
          <PkFacts drug={drug} />
          {drug.pk.length > 0 && (
            <a href="#pharmacokinetics" className="mt-1.5 inline-block text-sm font-semibold text-botanical hover:text-forest">
              {trn('All {0} pharmacokinetic record{1}', drug.pk.length, drug.pk.length === 1 ? '' : 's')}
            </a>
          )}
        </Row>
        <Row icon={HelpCircle} label={tr('What still has to be studied')}>
          {open.length === 0 ? (
            <p className="text-subtle">{tr('No open question recorded')}</p>
          ) : (
            <ul className="space-y-1.5">
              {open.map((o) => (
                <li key={o.id} className="flex gap-1.5">
                  <FlaskConical aria-hidden className="mt-0.5 size-3.5 shrink-0 text-gold-ink" />
                  <span>
                    {o.title}
                    {o.hypothesis && <span className="text-subtle"> · {tr('hypothesis')}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/opportunities" className="mt-1.5 inline-block text-sm font-semibold text-botanical hover:text-forest">
            {tr('All promising directions')}
          </Link>
        </Row>
      </div>
    </Card>
  )
}

/** A compact line for lists inside other pages (plant profile, home). */
export function DrugRow({ drug }: { drug: DrugSummary }) {
  return (
    <Link
      to={`/compounds/${drug.compound.id}`}
      className="group flex items-start justify-between gap-3 rounded-xl border border-line bg-white p-3.5 no-underline transition-colors hover:border-botanical/60"
    >
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-display font-semibold text-forest">{drug.compound.name}</span>
          <StageBadge stage={drug.stage} />
        </span>
        <span className="mt-1 line-clamp-2 block text-sm text-ink">{drug.use ? trd(drug.use.statement) : tr('No sourced record of a medical use has been entered.')}</span>
        <PlantLevelNote drug={drug} />
        <span className="mt-1 block text-xs text-subtle">
          {drug.pkFacts.length > 0
            ? drug.pkFacts.map((f) => `${PK_SHORT[f.parameter] ?? f.parameter} ${f.record.value} ${f.record.unit ?? ''}`.trim()).join(' · ')
            : drug.pk.length > 0
              ? tr('Pharmacokinetics described, no measured value yet')
              : tr('No pharmacokinetic record yet')}
        </span>
      </span>
      <ArrowRight aria-hidden className="mt-1 size-4 shrink-0 text-botanical group-hover:text-forest" />
    </Link>
  )
}
