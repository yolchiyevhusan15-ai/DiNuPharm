import { ChevronLeft, GitCompareArrows } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Cite, ReferenceItem } from '../components/Cite'
import { DrugOverview } from '../components/drugs'
import { LiteraturePanel, LotusTaxaPanel, TrialsPanel } from '../components/live'
import { AdmeTable, ClaimsByEvidence, SourceLinks } from '../components/records'
import {
  Badge,
  Button,
  Card,
  DefinitionList,
  EmptyState,
  ErrorState,
  ExternalLink,
  Formula,
  LinkButton,
  Loading,
  NotEstablished,
  Notice,
  SectionTitle,
  Skeleton,
  Value,
  VerificationBadge,
} from '../components/ui'
import { AdmeFlow } from '../components/viz/AdmeFlow'
import { EvidenceLadder } from '../components/viz/EvidenceLadder'
import { mechanismsOfCompound } from '../data/mechanisms'
import { useData } from '../lib/data'
import { compoundLinks } from '../lib/external/links'
import { compoundByCid, conformer3d, type PubChemCompound } from '../lib/external/pubchem'
import { summariseDrug } from '../lib/drugs'
import { compoundMaturity, deriveGaps } from '../lib/gaps'
import { useAsync } from '../lib/hooks'
import { formatDate } from '../lib/labels'
import type { Compound, Source } from '../lib/types'
import { tr, trd, trn } from '../lib/i18n'

const Molecule3D = lazy(() => import('../components/viz/Molecule3D'))

export default function CompoundProfile() {
  const { id = '' } = useParams()
  const { data, index, loading, error, reload } = useData()
  const compound = index.compound.get(id)

  useEffect(() => {
    if (compound) document.title = `${compound.name} · DiNuPharm`
    return () => {
      document.title = 'DiNuPharm'
    }
  }, [compound])

  const view = useMemo(() => {
    if (!compound) return null
    const links = index.plantsOfCompound.get(compound.id) ?? []
    const claims = index.claimsOfCompound.get(compound.id) ?? []
    const adme = index.admeOfCompound.get(compound.id) ?? []
    const ids = new Set<string>([...links.map((l) => l.source_id), ...claims.map((c) => c.source_id), ...adme.map((a) => a.source_id)])
    if (compound.description && compound.description_source_id) ids.add(compound.description_source_id)
    return {
      links,
      adme,
      pharmacology: claims.filter((c) => c.domain !== 'safety'),
      safety: claims.filter((c) => c.domain === 'safety'),
      sources: [...ids].map((s) => index.source.get(s)).filter((s): s is Source => Boolean(s)),
      maturity: compoundMaturity(compound, index),
      drug: summariseDrug(compound, data, index),
      gaps: deriveGaps(data, index)
        .filter((g) => g.compound?.id === compound.id)
        .map((g) => ({ id: g.id, title: g.title })),
    }
  }, [compound, data, index])

  if (error) return <ErrorState title={tr('This profile could not be loaded')} message={error} onRetry={() => void reload()} />
  if (loading)
    return (
      <div className="space-y-4" role="status" aria-label={tr('Loading compound profile')}>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  if (!compound || !view)
    return (
      <EmptyState title={tr('Compound not found')} action={<LinkButton to="/compounds" variant="primary">{tr('Back to medicines and compounds')}</LinkButton>}>
        {trn('No published compound has the identifier “{0}”.', id)}
      </EmptyState>
    )

  return (
    <article className="space-y-6">
      <Link to="/compounds" className="inline-flex items-center gap-1 text-sm font-medium text-botanical no-underline hover:text-forest">
        <ChevronLeft aria-hidden className="size-4" /> {tr('Medicines & Compounds')}
      </Link>

      <Card as="section">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="gold">{compound.compound_class}</Badge>
              {compound.subclass && <Badge>{trd(compound.subclass)}</Badge>}
              <VerificationBadge status={compound.verification_status} />
            </div>
            <h1 className="mt-3 text-2xl font-bold sm:text-[2rem]">{compound.name}</h1>
            {compound.synonyms.length > 0 && <p className="mt-1 text-sm text-subtle">{trn('Also known as {0}', compound.synonyms.join(', '))}</p>}
            <p className="mt-3 text-lg">
              <Formula value={compound.formula} />
              {compound.molecular_weight != null && <span className="ml-3 text-base text-subtle tabular-nums">{trn('{0} g/mol', compound.molecular_weight)}</span>}
            </p>
            <div className="mt-5 max-w-lg">
              <EvidenceLadder maturity={view.maturity} />
            </div>
          </div>
          <LinkButton to={`/compare?ids=${compound.id}`}>
            <GitCompareArrows aria-hidden className="size-4" /> {tr('Compare with another compound')}
          </LinkButton>
        </div>
      </Card>

      <DrugOverview drug={view.drug} gaps={view.gaps} />

      {mechanismsOfCompound(compound.id).map((m) => (
        <Link
          key={m.id}
          to={`/mechanisms?m=${m.id}`}
          className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-white p-4 no-underline shadow-card transition hover:border-botanical/60"
        >
          <span className="min-w-0">
            <span className="block text-xs font-semibold tracking-wide text-subtle uppercase">{tr('Mechanism of action')}</span>
            <span className="block font-display font-semibold text-forest">{trd(m.title)}</span>
          </span>
          <span className="shrink-0 text-sm font-semibold text-botanical">{tr('Open in the Mechanism Explorer')}</span>
        </Link>
      ))}

      <div className="grid gap-6 xl:grid-cols-2">
        <Identity compound={compound} />
        <Structure compound={compound} />
      </div>

      <Card as="section">
        <SectionTitle hint={tr('Plant–compound links, each with its own source')}>{tr('Source plants')}</SectionTitle>
        {view.links.length === 0 ? (
          <EmptyState title={tr('Not yet established')}>{tr('No source plant has been linked to this compound.')}</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-sci min-w-[40rem]">
              <thead>
                <tr>
                  <th scope="col">{tr('Plant')}</th>
                  <th scope="col">{tr('Plant part')}</th>
                  <th scope="col">{tr('Concentration')}</th>
                  <th scope="col">{tr('Source')}</th>
                </tr>
              </thead>
              <tbody>
                {view.links.map((l) => {
                  const p = index.plant.get(l.plant_id)
                  return (
                    <tr key={l.id}>
                      <td>
                        <Link to={`/plants/${l.plant_id}`} className="font-semibold text-botanical hover:text-forest">
                          <i className="latin">{p?.latin_name ?? l.plant_id}</i>
                        </Link>
                        {p?.uz_name && <span className="ml-2 text-subtle">{p.uz_name}</span>}
                        {l.note && <p className="mt-0.5 max-w-md text-xs text-subtle">{trd(l.note)}</p>}
                      </td>
                      <td>
                        <Value>{trd(l.plant_part)}</Value>
                      </td>
                      <td>{l.concentration ? `${l.concentration}${l.concentration_unit ? ` ${l.concentration_unit}` : ''}` : <NotEstablished />}</td>
                      <td>
                        <Cite id={l.source_id} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <section>
        <SectionTitle hint={tr('Grouped by evidence category')}>{tr('Pharmacological activity')}</SectionTitle>
        {view.pharmacology.length ? (
          <ClaimsByEvidence claims={view.pharmacology} showSubject={false} />
        ) : (
          <EmptyState title={tr('Not yet established')}>{tr('No pharmacological finding has been curated for this compound.')}</EmptyState>
        )}
      </section>

      <section id="pharmacokinetics" className="scroll-mt-20">
        <SectionTitle hint={tr('Absorption, distribution, metabolism and excretion')}>{tr('Pharmacokinetics (ADME)')}</SectionTitle>
        <AdmeFlow records={view.adme} />
        <div className="mt-4">
          {view.adme.length ? (
            <AdmeTable records={view.adme} showCompound={false} />
          ) : (
            <EmptyState title={tr('Not yet established')}>{tr('No pharmacokinetic record has been curated for this compound.')}</EmptyState>
          )}
        </div>
      </section>

      <section>
        <SectionTitle hint={tr('Toxicity, adverse effects, contraindications and interactions')}>{tr('Safety')}</SectionTitle>
        {view.safety.length ? (
          <ClaimsByEvidence claims={view.safety} showSubject={false} />
        ) : (
          <EmptyState title={tr('Not yet established')}>{tr('No safety record has been curated for this compound. That is a gap, not a finding of safety.')}</EmptyState>
        )}
      </section>

      {compound.pubchem_cid && <LotusTaxaPanel cid={compound.pubchem_cid} name={compound.name} />}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card as="section">
          <SectionTitle hint={tr('Where this profile’s information comes from')}>{tr('Sources and attribution')}</SectionTitle>
          <SourceLinks links={compoundLinks(compound)} />
        </Card>
        <Card as="section">
          <SectionTitle>{trn('Cited references ({0})', view.sources.length)}</SectionTitle>
          {view.sources.length ? (
            <ol className="divide-y divide-line">
              {view.sources.map((s) => (
                <li key={s.id} className="py-3 first:pt-0 last:pb-0">
                  <ReferenceItem source={s} compact />
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-subtle">{tr('No reference is cited in this profile yet.')}</p>
          )}
        </Card>
      </div>

      <LiteraturePanel query={`"${compound.name}"`} subject={compound.name} />
      <TrialsPanel term={compound.name} subject={compound.name} />
    </article>
  )
}

const same = (a: string | null | undefined, b: string | null | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase()

/** Stored identifiers next to what PubChem returns right now, so discrepancies are visible. */
function Identity({ compound }: { compound: Compound }) {
  const cid = compound.pubchem_cid
  const live = useAsync<PubChemCompound>(() => compoundByCid(cid!), [cid], Boolean(cid))
  const pc = live.status === 'success' ? live.data : null
  const mismatches: string[] = []
  if (pc) {
    if (compound.formula && pc.formula && !same(compound.formula, pc.formula)) mismatches.push(`formula (PubChem: ${pc.formula})`)
    if (compound.molecular_weight != null && pc.molecularWeight != null && Math.abs(compound.molecular_weight - pc.molecularWeight) > 0.6)
      mismatches.push(`molecular weight (PubChem: ${pc.molecularWeight})`)
    if (compound.inchikey && pc.inchikey && !same(compound.inchikey, pc.inchikey)) mismatches.push(`InChIKey (PubChem: ${pc.inchikey})`)
  }
  const status = (ok: boolean | null) =>
    ok === null ? null : ok ? <Badge tone="green">{tr('Matches PubChem')}</Badge> : <Badge tone="danger">{tr('Differs from PubChem')}</Badge>
  return (
    <Card as="section">
      <SectionTitle hint={tr('Stored record compared with the live PubChem entry')}>{tr('Chemical identity')}</SectionTitle>
      <DefinitionList
        items={[
          {
            term: tr('Molecular formula'),
            value: (
              <span className="flex flex-wrap items-center gap-2">
                <Formula value={compound.formula} /> {status(pc && compound.formula && pc.formula ? same(compound.formula, pc.formula) : null)}
              </span>
            ),
          },
          {
            term: tr('Molecular weight'),
            value: (
              <span className="flex flex-wrap items-center gap-2">
                {compound.molecular_weight != null ? tr('{0} g/mol', compound.molecular_weight) : <NotEstablished />}
                {status(pc && compound.molecular_weight != null && pc.molecularWeight != null ? Math.abs(compound.molecular_weight - pc.molecularWeight) <= 0.6 : null)}
              </span>
            ),
          },
          {
            term: tr('PubChem CID'),
            value: cid ? <ExternalLink href={`https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`}>{cid}</ExternalLink> : <NotEstablished />,
          },
          {
            term: tr('PubChem title'),
            value:
              live.status === 'loading' ? (
                <Skeleton className="h-4 w-32" />
              ) : pc?.title ? (
                <span className="flex flex-wrap items-center gap-2">
                  {pc.title}
                  {!same(pc.title, compound.name) && !compound.synonyms.some((s) => same(s, pc.title)) && <Badge tone="warn">{tr('Name differs from stored name')}</Badge>}
                </span>
              ) : (
                <NotEstablished label={cid ? tr('Not retrieved') : undefined} />
              ),
          },
          {
            term: tr('InChIKey'),
            value: compound.inchikey ? (
              <span className="font-mono text-xs break-all">{compound.inchikey}</span>
            ) : pc?.inchikey ? (
              <span>
                <span className="font-mono text-xs break-all">{pc.inchikey}</span> <span className="text-xs text-subtle">{tr('(from PubChem, not yet stored)')}</span>
              </span>
            ) : (
              <NotEstablished />
            ),
          },
          { term: tr('IUPAC name'), value: pc?.iupacName ? <span className="text-xs break-words">{pc.iupacName} <span className="text-subtle">{tr('(PubChem)')}</span></span> : <NotEstablished /> },
          {
            term: tr('Description'),
            value: compound.description ? (
              <span>
                {trd(compound.description)} <Cite id={compound.description_source_id} />
              </span>
            ) : (
              <NotEstablished />
            ),
          },
          { term: tr('Last reviewed'), value: formatDate(compound.last_reviewed) },
        ]}
      />
      <div className="mt-4 space-y-3">
        {live.status === 'error' && <ErrorState title={tr('PubChem could not be reached')} message={live.error} onRetry={live.retry} />}
        {mismatches.length > 0 && (
          <Notice tone="warn" title={tr('Stored values differ from PubChem')}>
            {trn('Check {0}. A curator should confirm the PubChem CID and correct the record.', mismatches.join('; '))}
          </Notice>
        )}
        {compound.verification_status === 'unverified' && (
          <Notice>
            {tr('The identifiers of this compound are awaiting curator verification. The comparison above is made against PubChem each time the page is opened.')}
          </Notice>
        )}
      </div>
    </Card>
  )
}

function Structure({ compound }: { compound: Compound }) {
  const cid = compound.pubchem_cid
  const [show3d, setShow3d] = useState(false)
  const [imgError, setImgError] = useState(false)
  const conformer = useAsync(() => conformer3d(cid!), [cid], show3d && Boolean(cid))
  useEffect(() => {
    setShow3d(false)
    setImgError(false)
  }, [cid])
  return (
    <Card as="section">
      <SectionTitle
        hint={tr('Rendered from PubChem data. No structure file is stored in DiNuPharm.')}
        action={
          cid ? (
            <div className="flex gap-1 rounded-lg border border-line p-0.5" role="group" aria-label={tr('Structure view')}>
              <Button variant={show3d ? 'ghost' : 'primary'} className="min-h-8 px-3 py-1" aria-pressed={!show3d} onClick={() => setShow3d(false)}>
                2D
              </Button>
              <Button variant={show3d ? 'primary' : 'ghost'} className="min-h-8 px-3 py-1" aria-pressed={show3d} onClick={() => setShow3d(true)}>
                3D
              </Button>
            </div>
          ) : undefined
        }
      >
        {tr('Structure')}
      </SectionTitle>
      <div className="flex aspect-square max-h-[24rem] w-full items-center justify-center overflow-hidden rounded-xl border border-line bg-ivory/50">
        {!cid ? (
          <NotEstablished label={tr('No PubChem CID recorded, so no structure can be shown')} />
        ) : !show3d ? (
          imgError ? (
            <p className="px-6 text-center text-sm text-subtle">{tr('The structure image could not be loaded from PubChem.')}</p>
          ) : (
            <img
              src={`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${cid}/PNG?image_size=400x400`}
              alt={tr('2D structural formula of {0} from PubChem', compound.name)}
              loading="lazy"
              onError={() => setImgError(true)}
              className="h-full w-full object-contain mix-blend-multiply"
            />
          )
        ) : conformer.status === 'success' ? (
          <Suspense fallback={<Loading label={tr('Preparing 3D view')} />}>
            <Molecule3D molecule={conformer.data} label={compound.name} />
          </Suspense>
        ) : conformer.status === 'error' ? (
          <div className="p-4">
            <ErrorState title={tr('No 3D conformer available')} message={conformer.error} onRetry={conformer.retry} />
          </div>
        ) : (
          <Loading label={tr('Loading 3D conformer from PubChem')} />
        )}
      </div>
      {cid && (
        <p className="mt-2 text-xs text-subtle">
          {show3d ? tr('Computed 3D conformer from PubChem (not a crystal structure). Drag to rotate.') : tr('2D depiction from PubChem.')}{' '}
          <ExternalLink href={`https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`}>{trn('PubChem CID {0}', cid)}</ExternalLink>
        </p>
      )}
    </Card>
  )
}
