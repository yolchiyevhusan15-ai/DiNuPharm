import { ArrowRight, Leaf, Lightbulb, Pill, Waypoints } from 'lucide-react'
import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router'
import { DrugCard } from '../components/drugs'
import { GlobalSearch } from '../components/layout/GlobalSearch'
import { NAV } from '../components/layout/nav'
import { MoreLink, PlantCard } from '../components/records'
import { Badge, Card, ErrorState, SectionTitle, Skeleton, SkeletonCards, Stat } from '../components/ui'
import { MapLegend } from '../components/viz/MapLegend'
import { BRAND } from '../config/brand'
import { useData } from '../lib/data'
import { allDrugs, knowledgeMap } from '../lib/drugs'
import { recentPlants } from '../lib/hooks'
import { tr, trd, trn } from '../lib/i18n'
import { GAP_LABEL, HUMAN_EVIDENCE } from '../lib/labels'
import { curatedPoint } from '../lib/mapPoints'

const UzMap = lazy(() => import('../components/viz/UzMap'))

interface Step {
  to: string
  icon: typeof Leaf
  title: string
  text: string
  count: string
}

export default function Dashboard() {
  const { data, index, loading, error, reload } = useData()

  const points = useMemo(
    () => data.occurrences.flatMap((o) => (index.plant.get(o.plant_id) ? [curatedPoint(o, index.plant.get(o.plant_id)!)] : [])),
    [data.occurrences, index],
  )
  const drugs = useMemo(() => allDrugs(data, index), [data, index])
  const knowledge = useMemo(() => knowledgeMap(data, index), [data, index])
  const medicines = drugs.filter((d) => d.stage !== 'studied')
  const lead = (medicines.length >= 3 ? medicines : drugs).slice(0, 3)
  const noHumanPk = knowledge.filter((k) => !k.cells.humanPk).length
  const noContent = knowledge.filter((k) => !k.cells.content).length
  const featured = data.plants.filter((p) => p.featured).slice(0, 4)
  const shown = featured.length ? featured : data.plants.filter((p) => !p.checklist?.only).slice(0, 4)
  const recent = recentPlants()
    .map((id) => index.plant.get(id))
    .filter((p) => p !== undefined)
  const human = data.claims.filter((c) => HUMAN_EVIDENCE.includes(c.evidence_level)).length
  const regions = new Set(data.occurrences.map((o) => o.region_id).filter(Boolean)).size

  const steps: Step[] = [
    { to: '/plants', icon: Leaf, title: tr('Choose a plant'), text: tr('Plants recorded in Uzbekistan, with their origin status and where they were found.'), count: tr('{0} species', data.plants.length) },
    { to: '/compounds', icon: Pill, title: tr('See the medicine or compound'), text: tr('What is isolated from the plant and what it is used for, with the strength of the evidence.'), count: tr('{0} compounds', data.compounds.length) },
    { to: '/adme', icon: Waypoints, title: tr('See how the body handles it'), text: tr('Absorption, peak level, half-life and removal, only where a paper reports them.'), count: tr('{0} records', data.adme_records.length) },
    { to: '/opportunities', icon: Lightbulb, title: tr('Find what is still unknown'), text: tr('Missing studies and open questions that could become future research.'), count: tr('{0} open questions', data.research_questions.length) },
  ]

  return (
    <div className="space-y-9">
      <section className="relative overflow-hidden rounded-[1.25rem] bg-forest px-5 py-8 text-white shadow-card sm:px-10 sm:py-12">
        <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -top-10 -right-16 h-[28rem] w-[28rem] text-botanical/40">
          <path d="M200 380V150" stroke="currentColor" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M200 230c-90 0-140-60-140-140 90 0 140 60 140 140Z" fill="currentColor" opacity=".5" />
          <path d="M200 160c0-80 50-125 135-125 0 80-50 125-135 125Z" fill="currentColor" opacity=".7" />
          <path d="M200 320c55 0 90-32 90-80-55 0-90 32-90 80Z" fill="currentColor" opacity=".35" />
        </svg>
        <div className="relative max-w-3xl">
          <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-gold uppercase">{BRAND.name}</p>
          <h1 className="text-[1.75rem] leading-tight font-bold text-white sm:text-4xl">{tr('Medicines from the plants of Uzbekistan')}</h1>
          <p className="mt-3 max-w-2xl text-[0.98rem] text-white/85">
            {tr('Which plant, which compound, what it is used for, how the body handles it and what still has to be studied. Every statement carries its source, and what is not known is shown as “Not yet established”.')}
          </p>
          <div className="mt-6 max-w-2xl">
            <GlobalSearch size="lg" />
          </div>
          <p className="mt-3 text-xs text-white/70">{tr('Try “Shirinmiya”, “galantamine”, “Peganum” or a DOI.')}</p>
        </div>
      </section>

      {error && <ErrorState title={tr('The database could not be loaded')} message={error} onRetry={() => void reload()} />}

      <section aria-labelledby="path-title">
        <SectionTitle hint={tr('Four steps, in the order a researcher needs them')}>
          <span id="path-title">{tr('From plant to medicine')}</span>
        </SectionTitle>
        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.to}>
              <Link
                to={s.to}
                className="group flex h-full flex-col rounded-card border border-line bg-white p-4 no-underline shadow-card transition hover:-translate-y-0.5 hover:border-botanical/50 hover:shadow-pop sm:p-5"
              >
                <span className="flex items-center gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-botanical-tint text-forest transition-colors group-hover:bg-forest group-hover:text-white">
                    <s.icon aria-hidden className="size-5" />
                  </span>
                  <span className="text-xs font-semibold tracking-wide text-subtle uppercase">{trn('Step {0}', i + 1)}</span>
                </span>
                <span className="mt-3 block font-display text-[1.05rem] font-semibold text-forest">{s.title}</span>
                <span className="mt-1 block text-sm text-ink">{s.text}</span>
                <span className="mt-auto flex items-center justify-between pt-4 text-sm">
                  <span className="font-semibold text-forest tabular-nums">{loading ? '…' : s.count}</span>
                  <ArrowRight aria-hidden className="size-4 text-botanical group-hover:text-forest" />
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <SectionTitle
          hint={tr('Compounds that a sourced record describes as a medicine in use or under trial')}
          action={<MoreLink to="/compounds">{tr('All medicines and compounds')}</MoreLink>}
        >
          {tr('Medicines isolated from these plants')}
        </SectionTitle>
        {loading ? (
          <SkeletonCards count={3} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {lead.map((d) => (
              <DrugCard key={d.compound.id} drug={d} />
            ))}
          </div>
        )}
      </section>

      <section>
        <SectionTitle hint={tr('Computed from the records in this database')} action={<MoreLink to="/opportunities">{tr('All promising directions')}</MoreLink>}>
          {tr('Promising directions for future study')}
        </SectionTitle>
        <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
          <Card>
            <dl className="grid grid-cols-2 gap-4">
              <Stat label={tr('No human pharmacokinetic record')} value={loading ? '…' : `${noHumanPk} / ${knowledge.length}`} hint={tr('compounds')} />
              <Stat label={tr('Content in the plant not measured')} value={loading ? '…' : `${noContent} / ${knowledge.length}`} hint={tr('compounds')} />
            </dl>
            <p className="mt-4 border-t border-line pt-3 text-xs text-subtle">
              {tr('“No record” means nothing has been entered in DiNuPharm. It does not prove that no study exists.')}
            </p>
            <Link to="/opportunities" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-botanical no-underline hover:text-forest">
              {tr('Open the knowledge map')} <ArrowRight aria-hidden className="size-4" />
            </Link>
          </Card>
          <ul className="space-y-3">
            {data.research_questions.slice(-3).reverse().map((q) => (
              <li key={q.id}>
                <Link
                  to="/opportunities?view=hypotheses"
                  className="block rounded-card border border-dashed border-line bg-white p-4 no-underline transition-colors hover:border-botanical/60"
                >
                  <span className="mb-1.5 flex flex-wrap gap-2">
                    <Badge tone="warn">{q.origin === 'ai_hypothesis' ? tr('AI-suggested hypothesis') : tr('Curator question')}</Badge>
                    <Badge>{GAP_LABEL[q.gap_type]}</Badge>
                  </span>
                  <span className="font-display font-semibold text-forest">{trd(q.title)}</span>
                </Link>
              </li>
            ))}
            {!loading && data.research_questions.length === 0 && <li className="text-sm text-subtle">{tr('No research question has been published yet.')}</li>}
          </ul>
        </div>
      </section>

      <section>
        <SectionTitle hint={tr('Species with the most complete profiles so far')} action={<MoreLink to="/plants">{tr('All plants')}</MoreLink>}>
          {tr('Featured plants')}
        </SectionTitle>
        {loading ? (
          <SkeletonCards count={4} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {shown.map((p) => (
              <PlantCard key={p.id} plant={p} />
            ))}
          </div>
        )}
      </section>

      {recent.length > 0 && (
        <section>
          <SectionTitle hint={tr('Stored only in this browser')}>{tr('Recently viewed')}</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {recent.map((p) => (
              <li key={p.id}>
                <Link
                  to={`/plants/${p.id}`}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-medium text-forest no-underline transition-colors hover:border-botanical"
                >
                  <i className="latin">{p.latin_name}</i>
                  {p.uz_name && <span className="text-subtle">{p.uz_name}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <SectionTitle hint={tr('{0} curated GBIF records with coordinates', points.length)} action={<MoreLink to="/map">{tr('Open the map')}</MoreLink>}>
          {tr('Where the records come from')}
        </SectionTitle>
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <UzMap points={points} interactive={false} className="h-72" />
        </Suspense>
        <MapLegend className="mt-2" />
        <p className="mt-1 text-xs text-subtle">
          {tr('A record shows that a plant was collected or observed at a place. It does not by itself show that the species is native there.')}
        </p>
      </section>

      <section>
        <SectionTitle hint={tr('Reference sections for deeper work')}>{tr('More sections')}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {NAV.filter((n) => n.group === 'more').map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="group flex items-start gap-3 rounded-card border border-line bg-white p-4 no-underline shadow-card transition hover:border-botanical/50"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-botanical-tint text-forest transition-colors group-hover:bg-forest group-hover:text-white">
                <n.icon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-display font-semibold text-forest">{n.label}</span>
                <span className="block text-sm text-subtle">{n.description}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label={tr('Database statistics')}>
        <Card>
          <h2 className="mb-4 text-base font-semibold">{tr('What the database holds today')}</h2>
          {loading ? (
            <Skeleton className="h-14" />
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3 xl:grid-cols-6">
              <Stat label={tr('Plant species')} value={data.plants.length} hint={tr('{0} with a curated profile', data.plants.filter((p) => !p.checklist?.only).length)} />
              <Stat label={tr('Compounds')} value={data.compounds.length} hint={tr('{0} plant links', data.plant_compounds.length)} />
              <Stat label={tr('Sourced findings')} value={data.claims.length} hint={tr('{0} with human data', human)} />
              <Stat label={tr('ADME records')} value={data.adme_records.length} hint={tr('{0} with numeric values', data.adme_records.filter((a) => a.value).length)} />
              <Stat label={tr('Occurrence records')} value={data.occurrences.length} hint={tr('{0} regions', regions)} />
              <Stat label={tr('References')} value={data.sources.length} hint={tr('With DOI, PMID or URL')} />
            </div>
          )}
          <p className="mt-4 border-t border-line pt-3 text-xs text-subtle">
            {tr('Counts are computed from the records currently published in this database. They describe the database, not the state of world research.')}
          </p>
        </Card>
      </section>
    </div>
  )
}
