import { ArrowRight, FlaskConical, Leaf, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { REGIONS } from '../data/regions'
import { useData } from '../lib/data'
import type { ReferenceLink } from '../lib/external/links'
import { compoundMaturity, plantMaturity, type Maturity } from '../lib/gaps'
import { EVIDENCE_LABEL, EVIDENCE_ORDER, PHASE_LABEL, formatDate } from '../lib/labels'
import type { AdmeRecord, Claim, Compound, EvidenceLevel, Plant } from '../lib/types'
import { Cite } from './Cite'
import { PlantPhoto } from './PlantPhoto'
import { Badge, Card, EvidenceBadge, ExternalLink, Formula, Latin, NotEstablished, OriginBadge, Value, VerificationBadge } from './ui'
import { EvidenceLadder } from './viz/EvidenceLadder'
import { tr, trd, trn } from '../lib/i18n'

/* ------------------------------------------------------------- cards */

/** How far the evidence for a plant or compound goes, in one plain phrase. */
export function evidenceSummary(m: Maturity): string {
  if (m.total === 0) return tr('No findings entered yet')
  if (m.hasHuman) return tr('Studied in people')
  if (m.counts.animal + m.counts.in_vitro > 0) return tr('Laboratory and animal studies only')
  if (m.counts.narrative_review > 0) return tr('Described in reviews only')
  return tr('Traditional use only')
}

export function PlantCard({ plant, photo = true }: { plant: Plant; photo?: boolean }) {
  const { index } = useData()
  const m = plantMaturity(plant, index)
  const compounds = index.compoundsOfPlant.get(plant.id)?.length ?? 0
  const regionIds = new Set((index.occurrencesOfPlant.get(plant.id) ?? []).map((o) => o.region_id))
  const regions = REGIONS.filter((r) => regionIds.has(r.id)).map((r) => r.name)
  const listed = plant.checklist?.only ? plant.checklist : null
  const gbifRegions = listed ? REGIONS.filter((r) => listed.gbif_regions[r.id]).map((r) => r.name) : []
  return (
    <Link
      to={`/plants/${plant.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-white no-underline shadow-card transition hover:-translate-y-0.5 hover:border-botanical/50 hover:shadow-pop"
    >
      {photo && !listed && <PlantPhoto plant={plant} credit={false} className="aspect-[16/10] w-full" />}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 font-display text-[1.02rem] leading-snug font-semibold text-forest">
            <i className="latin">{plant.latin_name}</i>
          </p>
          <OriginBadge status={plant.origin_status} />
        </div>
        <p className="mt-0.5 text-sm text-subtle">
          {[plant.uz_name, plant.ru_name, plant.en_name].filter(Boolean).join(' · ') || tr('Common name not recorded')}
        </p>
        {plant.life_form && <p className="mt-2 line-clamp-2 text-sm text-ink">{trd(plant.life_form)}</p>}
        <p className="mt-2 text-xs text-muted">
          {trn('{0} · {1} compound{2} linked', plant.family, compounds, compounds === 1 ? '' : 's')}
        </p>
        <p className="mt-1 flex items-start gap-1 text-xs text-muted">
          <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {regions.length
              ? tr('Records in: {0}', regions.slice(0, 2).join(', ') + (regions.length > 2 ? tr(' and {0} more', regions.length - 2) : ''))
              : listed
                ? listed.gbif_records
                  ? tr('GBIF: {0} records in Uzbekistan', listed.gbif_records) +
                    (gbifRegions.length ? ` (${gbifRegions.slice(0, 2).join(', ')}${gbifRegions.length > 2 ? tr(' and {0} more', gbifRegions.length - 2) : ''})` : '')
                  : tr('GBIF: no record for Uzbekistan')
                : tr('No curated occurrence record yet')}
          </span>
        </p>
        <p className="mt-auto pt-4">
          {listed ? <Badge tone="gold">{tr('Checklist record')}</Badge> : <Badge tone={m.hasHuman ? 'green' : m.total > 0 ? 'info' : 'neutral'}>{evidenceSummary(m)}</Badge>}
        </p>
        <p className="mt-3 flex items-center gap-1 border-t border-line pt-3 text-sm font-semibold text-botanical group-hover:text-forest">
          {tr('Open profile')}
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
        </p>
      </div>
    </Link>
  )
}

export function CompoundCard({ compound }: { compound: Compound }) {
  const { index } = useData()
  const m = compoundMaturity(compound, index)
  const plants = (index.plantsOfCompound.get(compound.id) ?? []).map((l) => index.plant.get(l.plant_id)).filter(Boolean) as Plant[]
  return (
    <Link
      to={`/compounds/${compound.id}`}
      className="group flex h-full flex-col rounded-card border border-line bg-white p-4 no-underline shadow-card transition hover:-translate-y-0.5 hover:border-botanical/50 hover:shadow-pop"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-display text-[1.02rem] font-semibold text-forest">{compound.name}</p>
        <Badge tone="gold">{compound.compound_class}</Badge>
      </div>
      <p className="mt-1 text-sm text-ink">
        <Formula value={compound.formula} />
        {compound.molecular_weight != null && <span className="ml-2 text-subtle tabular-nums">{trn('{0} g/mol', compound.molecular_weight)}</span>}
      </p>
      <p className="mt-2 line-clamp-2 text-xs text-muted">
        {plants.length ? (
          <>
            {tr('Source plants:')} <i className="latin">{[...new Set(plants.map((p) => p.latin_name))].join(', ')}</i>
          </>
        ) : (
          tr('No source plant linked')
        )}
      </p>
      <div className="mt-auto pt-4">
        <EvidenceLadder maturity={m} compact />
        <p className="mt-1 text-xs text-subtle">
          {trn('ADME coverage: {0}', m.admePhases.length ? m.admePhases.map((p) => PHASE_LABEL[p]).join(', ') : tr('not yet established'))}
        </p>
      </div>
    </Link>
  )
}

/* ------------------------------------------------------------ claims */

export function SubjectLink({ claim }: { claim: Pick<Claim, 'plant_id' | 'compound_id'> }) {
  const { index } = useData()
  if (claim.plant_id) {
    const p = index.plant.get(claim.plant_id)
    return (
      <Link to={`/plants/${claim.plant_id}`} className="inline-flex items-center gap-1 font-medium text-botanical hover:text-forest">
        <Leaf aria-hidden className="size-3.5" />
        <i className="latin">{p?.latin_name ?? claim.plant_id}</i>
      </Link>
    )
  }
  if (claim.compound_id) {
    const c = index.compound.get(claim.compound_id)
    return (
      <Link to={`/compounds/${claim.compound_id}`} className="inline-flex items-center gap-1 font-medium text-botanical hover:text-forest">
        <FlaskConical aria-hidden className="size-3.5" />
        {c?.name ?? claim.compound_id}
      </Link>
    )
  }
  return null
}

/** One sourced finding. Statement, evidence category, provenance and limits always travel together. */
export function ClaimCard({ claim, showSubject = true }: { claim: Claim; showSubject?: boolean }) {
  return (
    <Card as="article" className="!p-4 sm:!p-5">
      <div className="flex flex-wrap items-center gap-2">
        <EvidenceBadge level={claim.evidence_level} />
        <Badge>{claim.category}</Badge>
        {showSubject && (
          <span className="text-sm">
            <SubjectLink claim={claim} />
          </span>
        )}
      </div>
      <p className="mt-3 text-[0.95rem] leading-relaxed text-ink">{trd(claim.statement)}</p>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[8.5rem_1fr]">
        <dt className="font-medium text-subtle">{tr('Mechanism')}</dt>
        <dd>
          <Value>{trd(claim.mechanism)}</Value>
        </dd>
        <dt className="font-medium text-subtle">{tr('Study design')}</dt>
        <dd>
          <Value>{trd(claim.study_design)}</Value>
        </dd>
        {claim.limitations && (
          <>
            <dt className="font-medium text-subtle">{tr('Limitations')}</dt>
            <dd>{trd(claim.limitations)}</dd>
          </>
        )}
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3 text-xs text-subtle">
        <span>{tr('Source')}</span>
        <Cite id={claim.source_id} />
        <VerificationBadge status={claim.verification_status} />
        <span>{trn('Reviewed {0}', formatDate(claim.last_reviewed))}</span>
      </div>
    </Card>
  )
}

/** Claims grouped by evidence category, weakest to strongest, with secondary reviews last. */
export function ClaimsByEvidence({ claims, showSubject }: { claims: Claim[]; showSubject?: boolean }) {
  const order: EvidenceLevel[] = [...EVIDENCE_ORDER, 'narrative_review']
  const groups = order.map((level) => ({ level, rows: claims.filter((c) => c.evidence_level === level) })).filter((g) => g.rows.length > 0)
  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <section key={g.level} aria-label={EVIDENCE_LABEL[g.level]}>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold tracking-wide text-forest uppercase">
            {EVIDENCE_LABEL[g.level]}
            <span className="rounded-full bg-ivory-deep px-2 py-0.5 text-xs text-subtle normal-case">{g.rows.length}</span>
          </h3>
          <div className="grid gap-3 xl:grid-cols-2">
            {g.rows.map((c) => (
              <ClaimCard key={c.id} claim={c} showSubject={showSubject} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/* -------------------------------------------------------------- ADME */

export function AdmeTable({ records, showCompound = true }: { records: AdmeRecord[]; showCompound?: boolean }) {
  const { index } = useData()
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-white">
      <table className="table-sci min-w-[56rem]">
        <thead>
          <tr>
            {showCompound && <th scope="col">{tr('Compound')}</th>}
            <th scope="col">{tr('Stage')}</th>
            <th scope="col">{tr('Parameter')}</th>
            <th scope="col">{tr('Value')}</th>
            <th scope="col">{tr('Finding')}</th>
            <th scope="col">{tr('Species · route')}</th>
            <th scope="col">{tr('Dose · formulation')}</th>
            <th scope="col">{tr('Data type')}</th>
            <th scope="col">{tr('Source')}</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r) => (
            <tr key={r.id}>
              {showCompound && (
                <td>
                  <Link to={`/compounds/${r.compound_id}`} className="font-medium text-botanical hover:text-forest">
                    {index.compound.get(r.compound_id)?.name ?? r.compound_id}
                  </Link>
                </td>
              )}
              <td>{PHASE_LABEL[r.phase]}</td>
              <td className="font-medium">{trd(r.parameter)}</td>
              <td className="tabular-nums">{r.value ? `${r.value}${r.unit ? ` ${r.unit}` : ''}` : <NotEstablished />}</td>
              <td className="min-w-[18rem] text-sm">{r.finding ? trd(r.finding) : <NotEstablished />}</td>
              <td>
                <Value>{[r.species, r.route].filter(Boolean).map((x) => trd(x)).join(' · ')}</Value>
              </td>
              <td>
                <Value>{[r.dose, r.formulation].filter(Boolean).map((x) => trd(x)).join(' · ')}</Value>
              </td>
              <td>
                <Badge tone={r.data_type === 'predicted' ? 'warn' : r.data_type === 'experimental' ? 'green' : 'neutral'}>
                  {r.data_type === 'predicted' ? tr('Predicted (in silico)') : r.data_type === 'experimental' ? tr('Experimental') : tr('Review summary')}
                </Badge>
              </td>
              <td>
                <div className="flex flex-col items-start gap-1">
                  <Cite id={r.source_id} />
                  <VerificationBadge status={r.verification_status} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------ source links */

const KIND_LABEL: Record<ReferenceLink['kind'], string> = { live: tr('Live API'), curated: tr('Curated from source'), link: tr('External link') }

/** Attribution block shown in every plant and compound profile. */
export function SourceLinks({ links }: { links: ReferenceLink[] }) {
  return (
    <ul className="divide-y divide-line">
      {links.map((l) => (
        <li key={`${l.source}-${l.url}`} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-forest">{l.source}</span>
            <Badge tone={l.kind === 'live' ? 'green' : l.kind === 'curated' ? 'gold' : 'neutral'}>{KIND_LABEL[l.kind]}</Badge>
          </div>
          <p className="mt-1 text-sm">
            <ExternalLink href={l.url}>{l.label}</ExternalLink>
          </p>
          <p className="mt-0.5 text-xs text-subtle">{trd(l.note)}</p>
        </li>
      ))}
    </ul>
  )
}

export function MoreLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold whitespace-nowrap text-botanical no-underline hover:text-forest">
      {children}
      <ArrowRight aria-hidden className="size-4" />
    </Link>
  )
}

export { Latin }
