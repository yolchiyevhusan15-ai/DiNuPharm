import { ChevronLeft, Download } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Cite, ReferenceItem } from '../components/Cite'
import { DatabasePanel } from '../components/DatabasePanel'
import { ChecklistNotice, VerificationCard } from '../components/verification'
import { DrugRow } from '../components/drugs'
import { LiteraturePanel, LotusCompoundsPanel, TrialsPanel } from '../components/live'
import { PlantPhoto } from '../components/PlantPhoto'
import { AdmeTable, ClaimCard, ClaimsByEvidence, PlantCard, SourceLinks } from '../components/records'
import {
  Badge,
  Button,
  Card,
  DefinitionList,
  EmptyState,
  ErrorState,
  ExternalLink,
  Formula,
  Latin,
  LinkButton,
  Loading,
  NotEstablished,
  Notice,
  OriginBadge,
  SectionTitle,
  Skeleton,
  TabPanel,
  Tabs,
  Value,
  VerificationBadge,
} from '../components/ui'
import { AdmeFlow } from '../components/viz/AdmeFlow'
import { EvidenceLadder } from '../components/viz/EvidenceLadder'
import { MapLegend } from '../components/viz/MapLegend'
import { TaxonomyTree } from '../components/viz/TaxonomyTree'
import type { MapPoint } from '../components/viz/UzMap'
import { REGIONS, regionName } from '../data/regions'
import { download, exportSources } from '../lib/citation'
import { useData } from '../lib/data'
import { searchOccurrences } from '../lib/external/gbif'
import { plantLinks } from '../lib/external/links'
import { summariseDrug } from '../lib/drugs'
import { plantMaturity } from '../lib/gaps'
import { loadRegions, type RegionCollection } from '../lib/geo'
import { recordRecentPlant, useAsync } from '../lib/hooks'
import { BASIS_LABEL, GAP_LABEL, ORIGIN_LABEL, formatDate } from '../lib/labels'
import { curatedPoint, livePoint } from '../lib/mapPoints'
import type { AdmePhase, Plant, Source } from '../lib/types'
import { tr, trc, trd, trn } from '../lib/i18n'

const UzMap = lazy(() => import('../components/viz/UzMap'))

const TAB_IDS = ['overview', 'botany', 'distribution', 'phytochemistry', 'pharmacology', 'pharmacokinetics', 'safety', 'references'] as const
type TabId = (typeof TAB_IDS)[number]

export default function PlantProfile() {
  const { id = '' } = useParams()
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const plant = index.plant.get(id)
  const tab = (TAB_IDS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as TabId) : 'overview'

  useEffect(() => {
    if (plant) {
      recordRecentPlant(plant.id)
      document.title = `${plant.latin_name} · DiNuPharm`
    }
    return () => {
      document.title = 'DiNuPharm'
    }
  }, [plant])

  const view = useMemo(() => {
    if (!plant) return null
    const links = index.compoundsOfPlant.get(plant.id) ?? []
    const compoundIds = [...new Set(links.map((l) => l.compound_id))]
    const own = index.claimsOfPlant.get(plant.id) ?? []
    const viaCompounds = compoundIds.flatMap((c) => index.claimsOfCompound.get(c) ?? [])
    const all = [...own, ...viaCompounds]
    const adme = compoundIds.flatMap((c) => index.admeOfCompound.get(c) ?? [])
    const occurrences = index.occurrencesOfPlant.get(plant.id) ?? []
    const questions = data.research_questions.filter((q) => q.plant_id === plant.id)
    const sourceIds = new Set<string>()
    for (const sid of [plant.origin_source_id, plant.description ? plant.description_source_id : null, plant.habitat_source_id, plant.parts_source_id, plant.conservation_source_id]) if (sid) sourceIds.add(sid)
    links.forEach((l) => sourceIds.add(l.source_id))
    all.forEach((c) => sourceIds.add(c.source_id))
    adme.forEach((a) => sourceIds.add(a.source_id))
    occurrences.forEach((o) => sourceIds.add(o.source_id))
    questions.forEach((q) => q.source_ids.forEach((s) => sourceIds.add(s)))
    const sources = [...sourceIds].map((s) => index.source.get(s)).filter((s): s is Source => Boolean(s))
    sources.sort((a, b) => (a.authors[0] ?? a.title).localeCompare(b.authors[0] ?? b.title))
    const related = data.plants.filter(
      (p) =>
        p.id !== plant.id &&
        (p.family === plant.family || (index.compoundsOfPlant.get(p.id) ?? []).some((l) => compoundIds.includes(l.compound_id))),
    )
    return {
      links,
      compoundIds,
      own,
      viaCompounds,
      pharmacology: all.filter((c) => c.domain === 'pharmacology'),
      traditional: all.filter((c) => c.domain === 'traditional_use'),
      safety: all.filter((c) => c.domain === 'safety'),
      adme,
      occurrences,
      questions,
      sources,
      related,
      maturity: plantMaturity(plant, index),
      drugs: compoundIds.flatMap((c) => (index.compound.get(c) ? [summariseDrug(index.compound.get(c)!, data, index)] : [])),
    }
  }, [plant, index, data])

  if (error) return <ErrorState title={tr('This profile could not be loaded')} message={error} onRetry={() => void reload()} />
  if (loading)
    return (
      <div className="space-y-4" role="status" aria-label={tr('Loading plant profile')}>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  if (!plant || !view)
    return (
      <EmptyState title={tr('Plant not found')} action={<LinkButton to="/plants" variant="primary">{tr('Back to the catalog')}</LinkButton>}>
        {trn('No published plant has the identifier “{0}”. It may have been archived or is still in review.', id)}
      </EmptyState>
    )

  const setTab = (t: string) => {
    const next = new URLSearchParams(params)
    if (t === 'overview') next.delete('tab')
    else next.set('tab', t)
    setParams(next, { replace: true })
  }

  const tabs = [
    { id: 'overview', label: tr('Overview') },
    { id: 'botany', label: tr('Botanical Description') },
    { id: 'distribution', label: trc('geography', 'Distribution'), count: view.occurrences.length },
    { id: 'phytochemistry', label: tr('Phytochemistry'), count: view.compoundIds.length },
    { id: 'pharmacology', label: tr('Pharmacology'), count: view.pharmacology.length + view.traditional.length },
    { id: 'pharmacokinetics', label: tr('Pharmacokinetics'), count: view.adme.length },
    { id: 'safety', label: tr('Safety'), count: view.safety.length },
    { id: 'references', label: tr('Scientific References'), count: view.sources.length },
  ]

  return (
    <article>
      <Link to="/plants" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-botanical no-underline hover:text-forest">
        <ChevronLeft aria-hidden className="size-4" /> {tr('Medicinal plants')}
      </Link>

      <header className="mb-6 overflow-hidden rounded-card border border-line bg-white shadow-card md:grid md:grid-cols-[minmax(0,22rem)_1fr]">
        <PlantPhoto plant={plant} eager className="aspect-[16/10] w-full md:aspect-auto md:h-full md:min-h-64" />
        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <OriginBadge status={plant.origin_status} />
            {plant.category && <Badge>{plant.category}</Badge>}
            <VerificationBadge status={plant.verification_status} />
          </div>
          <h1 className="mt-3 text-2xl font-bold sm:text-[2rem]">
            <Latin author={plant.author}>{plant.latin_name}</Latin>
          </h1>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-subtle">{tr('Uzbek')}</dt>
            <dd className="font-medium">
              <Value>{plant.uz_name}</Value>
            </dd>
            <dt className="text-subtle">{tr('Russian')}</dt>
            <dd className="font-medium" lang="ru">
              <Value>{plant.ru_name}</Value>
            </dd>
            <dt className="text-subtle">{tr('English')}</dt>
            <dd className="font-medium">
              <Value>{plant.en_name}</Value>
            </dd>
            <dt className="text-subtle">{tr('Family')}</dt>
            <dd className="font-medium">{plant.family}</dd>
          </dl>
          <div className="mt-5 max-w-lg">
            <EvidenceLadder maturity={view.maturity} />
          </div>
          <p className="mt-3 text-xs text-subtle">{trn('Last reviewed {0}', formatDate(plant.last_reviewed))}</p>
        </div>
      </header>

      <Tabs tabs={tabs} active={tab} onChange={setTab} label={tr('Plant profile sections')} />

      <TabPanel id="overview" active={tab}>
        <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
          <div className="space-y-6">
            <ChecklistNotice plant={plant} />
            <Card>
              <SectionTitle>{tr('Key facts')}</SectionTitle>
              <DefinitionList
                items={[
                  {
                    term: tr('Status in Uzbekistan'),
                    value: (
                      <span className="flex flex-wrap items-center gap-2">
                        <OriginBadge status={plant.origin_status} /> <Cite id={plant.origin_source_id} />
                      </span>
                    ),
                  },
                  { term: tr('Native range'), value: <Value>{trd(plant.native_range)}</Value> },
                  { term: tr('Life form'), value: <Value>{trd(plant.life_form)}</Value> },
                  {
                    term: tr('Parts used'),
                    value: plant.parts_used.length ? (
                      <span className="flex flex-wrap items-center gap-2">
                        {plant.parts_used.map((x: string) => tr(x)).join(', ')} <Cite id={plant.parts_source_id} />
                      </span>
                    ) : (
                      <NotEstablished />
                    ),
                  },
                  {
                    term: tr('Conservation status'),
                    value: plant.conservation_status ? (
                      <span className="flex flex-wrap items-center gap-2">
                        {trd(plant.conservation_status)} <Cite id={plant.conservation_source_id} />
                      </span>
                    ) : (
                      <NotEstablished />
                    ),
                  },
                  { term: tr('Regions with records'), value: regionSummary(view.occurrences.map((o) => o.region_id)) },
                ]}
              />
            </Card>
            <VerificationCard plant={plant} />
            <DatabasePanel plant={plant} />
            <Card>
              <SectionTitle hint={tr('What it is used for and how the body handles it')}>{tr('Medicines and compounds from this plant')}</SectionTitle>
              {view.drugs.length === 0 ? (
                <p className="text-sm text-subtle">
                  <NotEstablished /> {tr('No compound has been linked to this plant yet.')}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {view.drugs.map((d) => (
                    <DrugRow key={d.compound.id} drug={d} />
                  ))}
                </div>
              )}
            </Card>
            <Card>
              <SectionTitle hint={tr('What DiNuPharm currently holds for this species and its linked compounds')}>{tr('Evidence at a glance')}</SectionTitle>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Glance label={tr('Compounds')} value={view.compoundIds.length} onClick={() => setTab('phytochemistry')} />
                <Glance label={tr('Pharmacology findings')} value={view.pharmacology.length + view.traditional.length} onClick={() => setTab('pharmacology')} />
                <Glance label={tr('ADME records')} value={view.adme.length} onClick={() => setTab('pharmacokinetics')} />
                <Glance label={tr('Safety records')} value={view.safety.length} onClick={() => setTab('safety')} />
              </div>
              {!view.maturity.hasHuman && (
                <div className="mt-4">
                  <Notice tone="warn">{tr('No human study has been curated for this species. Preclinical findings do not establish clinical benefit.')}</Notice>
                </div>
              )}
            </Card>
          </div>
          <div className="space-y-6">
            <Card>
              <SectionTitle hint={tr('Where this profile’s information comes from')}>{tr('Sources and attribution')}</SectionTitle>
              <SourceLinks links={plantLinks(plant)} />
            </Card>
          </div>
        </div>
        {view.related.length > 0 && (
          <section className="mt-8">
            <SectionTitle hint={tr('Same family, or sharing a linked compound')}>{tr('Related plants')}</SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {view.related.slice(0, 4).map((p) => (
                <PlantCard key={p.id} plant={p} photo={false} />
              ))}
            </div>
          </section>
        )}
      </TabPanel>

      <TabPanel id="botany" active={tab}>
        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <SectionTitle hint={tr('Classification follows the GBIF backbone taxonomy')}>{tr('Taxonomy')}</SectionTitle>
            <TaxonomyTree plants={[plant, ...data.plants.filter((p) => p.id !== plant.id && p.family === plant.family)]} highlight={plant.id} />
          </Card>
          <Card>
            <SectionTitle>{tr('Description')}</SectionTitle>
            <DefinitionList
              items={[
                { term: tr('Accepted name'), value: <Latin author={plant.author}>{plant.latin_name}</Latin> },
                {
                  term: tr('Synonyms'),
                  value: plant.synonyms.length ? <i className="latin">{plant.synonyms.join('; ')}</i> : <NotEstablished label={tr('None recorded yet')} />,
                },
                { term: tr('Life form'), value: <Value>{trd(plant.life_form)}</Value> },
                {
                  term: tr('Morphology'),
                  value: plant.description ? (
                    <span>
                      {trd(plant.description)} <Cite id={plant.description_source_id} />
                    </span>
                  ) : (
                    <NotEstablished />
                  ),
                },
                {
                  term: tr('Habitat'),
                  value: plant.habitat ? (
                    <span>
                      {plant.habitat} <Cite id={plant.habitat_source_id} />
                    </span>
                  ) : (
                    <NotEstablished />
                  ),
                },
                {
                  term: tr('Identifiers'),
                  value: (
                    <span className="flex flex-wrap gap-x-4 gap-y-1">
                      {plant.powo_id && <ExternalLink href={`https://powo.science.kew.org/taxon/${plant.powo_id}`}>{trn('POWO {0}', plant.powo_id)}</ExternalLink>}
                      {plant.gbif_key && <ExternalLink href={`https://www.gbif.org/species/${plant.gbif_key}`}>{trn('GBIF {0}', plant.gbif_key)}</ExternalLink>}
                    </span>
                  ),
                },
              ]}
            />
            <div className="mt-4">
              <Notice>
                {tr('A full morphological and habitat description from the Flora of Uzbekistan has not been entered yet. Curators can add one with its source in the admin area.')}
              </Notice>
            </div>
          </Card>
        </div>
      </TabPanel>

      <TabPanel id="distribution" active={tab}>
        <Distribution plant={plant} curated={view.occurrences.map((o) => curatedPoint(o, plant))} />
      </TabPanel>

      <TabPanel id="phytochemistry" active={tab}>
        {view.links.length === 0 ? (
          <EmptyState title={tr('No compound linked yet')}>{tr('No sourced plant–compound record has been curated for this species.')}</EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line bg-white">
            <table className="table-sci min-w-[52rem]">
              <thead>
                <tr>
                  <th scope="col">{tr('Compound')}</th>
                  <th scope="col">{tr('Class')}</th>
                  <th scope="col">{tr('Formula')}</th>
                  <th scope="col">{tr('Plant part')}</th>
                  <th scope="col">{tr('Concentration')}</th>
                  <th scope="col">{tr('Source')}</th>
                </tr>
              </thead>
              <tbody>
                {view.links.map((l) => {
                  const c = index.compound.get(l.compound_id)
                  return (
                    <tr key={l.id}>
                      <td>
                        <Link to={`/compounds/${l.compound_id}`} className="font-semibold text-botanical hover:text-forest">
                          {c?.name ?? l.compound_id}
                        </Link>
                        {l.note && <p className="mt-0.5 max-w-sm text-xs text-subtle">{trd(l.note)}</p>}
                      </td>
                      <td>{c?.compound_class ?? <NotEstablished />}</td>
                      <td>
                        <Formula value={c?.formula ?? null} />
                      </td>
                      <td>
                        <Value>{trd(l.plant_part)}</Value>
                      </td>
                      <td>{l.concentration ? `${l.concentration}${l.concentration_unit ? ` ${l.concentration_unit}` : ''}` : <NotEstablished />}</td>
                      <td>
                        <div className="flex flex-col items-start gap-1">
                          <Cite id={l.source_id} />
                          <VerificationBadge status={l.verification_status} />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-sm text-subtle">
          {tr('Concentrations are shown only when a published measurement has been extracted and checked. None has been verified for this species yet.')}
        </p>
        <div className="mt-6">
          <LotusCompoundsPanel latinName={plant.latin_name} />
        </div>
      </TabPanel>

      <TabPanel id="pharmacology" active={tab}>
        <div className="space-y-8">
          <section>
            <SectionTitle hint={tr('Customary use is recorded separately. It is not evidence of efficacy or safety.')}>{tr('Traditional use')}</SectionTitle>
            {view.traditional.length ? (
              <div className="grid gap-3 xl:grid-cols-2">
                {view.traditional.map((c) => (
                  <ClaimCard key={c.id} claim={c} />
                ))}
              </div>
            ) : (
              <EmptyState title={tr('Not yet established')}>{tr('No sourced record of traditional use has been curated for this species.')}</EmptyState>
            )}
          </section>
          <section>
            <SectionTitle hint={tr('Grouped by evidence category, from laboratory work to human studies')}>{tr('Experimental and clinical findings')}</SectionTitle>
            {view.pharmacology.length ? (
              <ClaimsByEvidence claims={view.pharmacology} />
            ) : (
              <EmptyState title={tr('Not yet established')}>{tr('No pharmacological finding has been curated for this species or its compounds.')}</EmptyState>
            )}
          </section>
          {view.questions.length > 0 && (
            <section>
              <SectionTitle hint={tr('Open questions. These are not findings.')}>{tr('Hypotheses for future research')}</SectionTitle>
              <div className="grid gap-3 xl:grid-cols-2">
                {view.questions.map((q) => (
                  <Card key={q.id} className="!border-dashed !p-4">
                    <div className="mb-2 flex flex-wrap gap-2">
                      <Badge tone="warn">{q.origin === 'ai_hypothesis' ? tr('AI-suggested hypothesis') : tr('Curator question')}</Badge>
                      <Badge>{GAP_LABEL[q.gap_type]}</Badge>
                    </div>
                    <p className="font-display font-semibold text-forest">{trd(q.title)}</p>
                    <p className="mt-1 text-sm text-ink">{trd(q.rationale)}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-subtle">
                      {tr('Based on')}
                      {q.source_ids.map((s) => (
                        <Cite key={s} id={s} />
                      ))}
                    </p>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      </TabPanel>

      <TabPanel id="pharmacokinetics" active={tab}>
        <Pharmacokinetics records={view.adme} hasCompounds={view.compoundIds.length > 0} />
      </TabPanel>

      <TabPanel id="safety" active={tab}>
        <Notice tone="warn" title={tr('Research reference, not medical advice')}>
          {tr('Records summarise published reports. Absence of a record does not mean a plant is safe.')}
        </Notice>
        <div className="mt-5">
          {view.safety.length ? (
            <ClaimsByEvidence claims={view.safety} />
          ) : (
            <EmptyState title={tr('Not yet established')}>
              {tr('No toxicity, adverse-effect, contraindication or interaction record has been curated for this species or its compounds.')}
            </EmptyState>
          )}
        </div>
      </TabPanel>

      <TabPanel id="references" active={tab}>
        <div className="space-y-6">
          <Card>
            <SectionTitle
              hint={tr('Every source cited anywhere in this profile')}
              action={
                <div className="flex gap-2">
                  {(['bibtex', 'ris'] as const).map((f) => (
                    <Button
                      key={f}
                      onClick={() => {
                        const e = exportSources(view.sources, f)
                        download(e.content, `${plant.id}-references.${f === 'bibtex' ? 'bib' : 'ris'}`, e.mime)
                      }}
                    >
                      <Download aria-hidden className="size-4" /> {f === 'bibtex' ? tr('BibTeX') : tr('RIS')}
                    </Button>
                  ))}
                </div>
              }
            >
              {trn('Cited references ({0})', view.sources.length)}
            </SectionTitle>
            <ol className="divide-y divide-line">
              {view.sources.map((s) => (
                <li key={s.id} className="py-3 first:pt-0 last:pb-0">
                  <ReferenceItem source={s} />
                </li>
              ))}
            </ol>
          </Card>
          <LiteraturePanel query={`"${plant.latin_name}"`} subject={plant.latin_name} />
          <TrialsPanel term={plant.latin_name} subject={plant.latin_name} />
        </div>
      </TabPanel>
    </article>
  )
}

function Glance({ label, value, onClick }: { label: string; value: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-xl border border-line bg-ivory/60 p-3 text-left transition-colors hover:border-botanical">
      <span className="block font-display text-2xl font-bold text-forest tabular-nums">{value}</span>
      <span className="block text-xs font-medium text-subtle">{value === 0 ? tr('{0}: not yet established', label) : label}</span>
    </button>
  )
}

function regionSummary(ids: (string | null)[]) {
  const names = REGIONS.filter((r) => ids.includes(r.id)).map((r) => r.name)
  return names.length ? names.join(', ') : <NotEstablished />
}

function Pharmacokinetics({ records, hasCompounds }: { records: import('../lib/types').AdmeRecord[]; hasCompounds: boolean }) {
  const [phase, setPhase] = useState<AdmePhase | null>(null)
  const rows = phase ? records.filter((r) => r.phase === phase) : records
  return (
    <div className="space-y-5">
      <AdmeFlow records={records} active={phase} onSelect={setPhase} />
      {records.length === 0 ? (
        <EmptyState title={tr('Not yet established')}>
          {hasCompounds
            ? tr('No pharmacokinetic record has been curated for the compounds linked to this plant.')
            : tr('No compound is linked to this plant yet, so no pharmacokinetic record can be shown.')}
        </EmptyState>
      ) : (
        <>
          <Notice>
            {tr('Records describe individual compounds, in the species, dose and formulation stated. They do not describe the whole plant, and animal results do not transfer directly to humans.')}
          </Notice>
          {rows.length ? <AdmeTable records={rows} /> : <EmptyState title={tr('Not yet established')}>{tr('No record for this stage.')}</EmptyState>}
        </>
      )}
    </div>
  )
}

function Distribution({ plant, curated }: { plant: Plant; curated: MapPoint[] }) {
  const [live, setLive] = useState(false)
  const [regions, setRegions] = useState<RegionCollection | null>(null)
  const [region, setRegion] = useState<string | null>(null)
  useEffect(() => {
    let on = true
    loadRegions().then((r) => on && setRegions(r))
    return () => {
      on = false
    }
  }, [])
  const gbif = useAsync(() => searchOccurrences(plant.gbif_key!, 200), [plant.gbif_key], live && Boolean(plant.gbif_key))
  const curatedIds = new Set(curated.map((c) => c.id.replace('occ-', '')))
  const livePoints = gbif.status === 'success' ? gbif.data.records.filter((r) => !curatedIds.has(r.gbifId)).map((r) => livePoint(r, plant, regions)) : []
  const all = [...curated, ...livePoints]
  const points = region ? all.filter((p) => p.regionId === region) : all
  const byRegion = REGIONS.map((r) => ({ region: r, n: all.filter((p) => p.regionId === r.id).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)
  const max = Math.max(1, ...byRegion.map((x) => x.n))

  return (
    <div className="space-y-6">
      <Card>
        <SectionTitle>{tr('Origin status in Uzbekistan')}</SectionTitle>
        <div className="flex flex-wrap items-center gap-2">
          <OriginBadge status={plant.origin_status} />
          <Cite id={plant.origin_source_id} />
        </div>
        <p className="mt-2 text-sm text-ink">
          {trd(plant.origin_note) ??
            (plant.origin_status === 'uncertain'
              ? tr('No source confirming native, cultivated or introduced status has been recorded.')
              : tr('Recorded as {0} in Uzbekistan according to the cited source.', ORIGIN_LABEL[plant.origin_status].toLowerCase()))}
        </p>
        <p className="mt-2 text-sm text-subtle">
          {tr('Native range:')} <Value>{trd(plant.native_range)}</Value>
        </p>
        <p className="mt-3 text-xs text-subtle">
          {tr('Native, cultivated, introduced and uncertain are recorded separately. An occurrence record alone is never treated as proof of native status.')}
        </p>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <div>
          <Suspense fallback={<Skeleton className="h-[26rem] w-full" />}>
            <UzMap points={points} selectedRegion={region} onSelectRegion={setRegion} className="h-[26rem]" />
          </Suspense>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <MapLegend />
            {region && (
              <Button variant="ghost" className="min-h-8 px-2 py-1" onClick={() => setRegion(null)}>
                {tr('Show all regions')}
              </Button>
            )}
          </div>
        </div>
        <div className="space-y-4">
          <Card>
            <SectionTitle hint={tr('{0} georeferenced record{1} shown', all.length, all.length === 1 ? '' : 's')}>{tr('Records by region')}</SectionTitle>
            {byRegion.length === 0 ? (
              <p className="text-sm text-subtle">{tr('No georeferenced record has been curated for this species yet.')}</p>
            ) : (
              <ul className="space-y-2">
                {byRegion.map(({ region: r, n }) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-pressed={region === r.id}
                      onClick={() => setRegion(region === r.id ? null : r.id)}
                      className="grid w-full grid-cols-[9rem_1fr_2rem] items-center gap-2 rounded-md px-1 py-0.5 text-left text-sm hover:bg-ivory"
                    >
                      <span className={region === r.id ? 'font-semibold text-forest' : 'text-ink'}>{r.name}</span>
                      <span className="h-2 rounded-full bg-ivory-deep">
                        <span className="block h-2 rounded-full bg-botanical" style={{ width: `${(n / max) * 100}%` }} />
                      </span>
                      <span className="text-right text-subtle tabular-nums">{n}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold">
              {tr('More records')} <Badge tone="green">{tr('Live · GBIF')}</Badge>
            </h3>
            <p className="mt-1 text-sm text-subtle">
              {tr('Load up to 200 georeferenced records for Uzbekistan directly from the GBIF API. Live records are not curated: coordinates and identifications are shown as published by the data holder.')}
            </p>
            {!plant.gbif_key ? (
              <p className="mt-3 text-sm text-subtle">{tr('No GBIF taxon key is recorded for this plant.')}</p>
            ) : !live ? (
              <Button className="mt-3" onClick={() => setLive(true)}>
                {tr('Load live GBIF records')}
              </Button>
            ) : gbif.status === 'loading' || gbif.status === 'idle' ? (
              <Loading label={tr('Contacting GBIF')} />
            ) : gbif.status === 'error' ? (
              <div className="mt-3">
                <ErrorState title={tr('GBIF could not be reached')} message={gbif.error} onRetry={gbif.retry} />
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink" role="status">
                {tr('GBIF reports {0} georeferenced records in Uzbekistan; {1} additional record{2} added to the map.', gbif.data.total.toLocaleString(), livePoints.length, livePoints.length === 1 ? '' : 's')}{' '}
                <ExternalLink href={`https://www.gbif.org/occurrence/search?country=UZ&taxon_key=${plant.gbif_key}`}>{tr('Open in GBIF')}</ExternalLink>
              </p>
            )}
          </Card>
        </div>
      </div>

      {points.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-line bg-white">
          <table className="table-sci min-w-[52rem]">
            <caption className="sr-only">{trn('Occurrence records for {0}', plant.latin_name)}</caption>
            <thead>
              <tr>
                <th scope="col">{tr('Date')}</th>
                <th scope="col">{tr('Region')}</th>
                <th scope="col">{tr('Locality')}</th>
                <th scope="col">{tr('Coordinates')}</th>
                <th scope="col">{tr('Record type')}</th>
                <th scope="col">{tr('Holder · licence')}</th>
                <th scope="col">{tr('Confidence')}</th>
                <th scope="col">{tr('Record')}</th>
              </tr>
            </thead>
            <tbody>
              {points.slice(0, 60).map((p) => (
                <tr key={p.id}>
                  <td>{p.date ? formatDate(p.date) : <NotEstablished label={tr('Not recorded')} />}</td>
                  <td>{regionName(p.regionId)}</td>
                  <td className="max-w-xs text-sm">{p.locality ?? <NotEstablished label={tr('Not recorded')} />}</td>
                  <td className="tabular-nums">
                    {p.lat.toFixed(4)}, {p.lon.toFixed(4)}
                  </td>
                  <td>{BASIS_LABEL[p.basis] ?? p.basis}</td>
                  <td>{[p.institution, p.license].filter(Boolean).join(' · ') || tr('GBIF')}</td>
                  <td>{p.curated ? <Badge tone="green">{tr('Curated')}</Badge> : <Badge>{tr('Live, not curated')}</Badge>}</td>
                  <td>{p.url && <ExternalLink href={p.url}>{tr('GBIF')}</ExternalLink>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {points.length > 60 && <p className="border-t border-line px-4 py-2 text-xs text-subtle">{trn('Showing the first 60 of {0} records.', points.length)}</p>}
        </div>
      )}
    </div>
  )
}
