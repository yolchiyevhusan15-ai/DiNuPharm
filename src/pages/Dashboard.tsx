import { lazy, Suspense, useMemo } from 'react'
import { Link } from 'react-router'
import { ReferenceItem } from '../components/Cite'
import { GlobalSearch } from '../components/layout/GlobalSearch'
import { NAV } from '../components/layout/nav'
import { MoreLink, PlantCard } from '../components/records'
import { Badge, Card, ErrorState, SectionTitle, Skeleton, SkeletonCards, Stat } from '../components/ui'
import { MapLegend } from '../components/viz/MapLegend'
import { BRAND } from '../config/brand'
import { useData } from '../lib/data'
import { deriveGaps } from '../lib/gaps'
import { recentPlants } from '../lib/hooks'
import { GAP_LABEL, HUMAN_EVIDENCE } from '../lib/labels'
import { curatedPoint } from '../lib/mapPoints'

const UzMap = lazy(() => import('../components/viz/UzMap'))

export default function Dashboard() {
  const { data, index, loading, error, reload } = useData()

  const points = useMemo(
    () => data.occurrences.flatMap((o) => (index.plant.get(o.plant_id) ? [curatedPoint(o, index.plant.get(o.plant_id)!)] : [])),
    [data.occurrences, index],
  )
  const gaps = useMemo(() => deriveGaps(data, index), [data, index])
  const featured = data.plants.filter((p) => p.featured).slice(0, 4)
  const shown = featured.length ? featured : data.plants.slice(0, 4)
  const recentIds = recentPlants()
  const recent = recentIds.map((id) => index.plant.get(id)).filter((p) => p !== undefined)
  const latest = [...data.sources]
    .filter((s) => s.source_type !== 'database')
    .sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
    .slice(0, 4)
  const human = data.claims.filter((c) => HUMAN_EVIDENCE.includes(c.evidence_level)).length
  const regions = new Set(data.occurrences.map((o) => o.region_id).filter(Boolean)).size

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-[1.25rem] bg-forest px-5 py-8 text-white shadow-card sm:px-10 sm:py-12">
        <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -top-10 -right-16 h-[28rem] w-[28rem] text-botanical/40">
          <path d="M200 380V150" stroke="currentColor" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M200 230c-90 0-140-60-140-140 90 0 140 60 140 140Z" fill="currentColor" opacity=".5" />
          <path d="M200 160c0-80 50-125 135-125 0 80-50 125-135 125Z" fill="currentColor" opacity=".7" />
          <path d="M200 320c55 0 90-32 90-80-55 0-90 32-90 80Z" fill="currentColor" opacity=".35" />
        </svg>
        <div className="relative max-w-3xl">
          <p className="mb-3 text-xs font-semibold tracking-[0.16em] text-gold uppercase">{BRAND.tagline}</p>
          <h1 className="text-[1.75rem] leading-tight font-bold text-white sm:text-4xl">Welcome to {BRAND.name}</h1>
          <p className="mt-3 max-w-2xl text-[0.98rem] text-white/85">
            Botany, phytochemistry, pharmacology, pharmacokinetics and safety of medicinal plants recorded in Uzbekistan. Every statement links to its
            source, and what is not known is shown as “Not yet established”.
          </p>
          <div className="mt-6 max-w-2xl">
            <GlobalSearch size="lg" />
          </div>
          <p className="mt-3 text-xs text-white/70">Try “Shirinmiya”, “Peganum”, “quercetin” or a DOI.</p>
        </div>
      </section>

      {error && <ErrorState title="The database could not be loaded" message={error} onRetry={() => void reload()} />}

      <section aria-label="Database statistics">
        <Card>
          {loading ? (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-6">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-3 xl:grid-cols-6">
              <Stat label="Plant species" value={data.plants.length} hint="Published profiles" />
              <Stat label="Compounds" value={data.compounds.length} hint={`${data.plant_compounds.length} plant links`} />
              <Stat label="Sourced findings" value={data.claims.length} hint={`${human} with human data`} />
              <Stat label="ADME records" value={data.adme_records.length} hint={`${data.adme_records.filter((a) => a.value).length} with numeric values`} />
              <Stat label="Occurrence records" value={data.occurrences.length} hint={`${regions} regions`} />
              <Stat label="References" value={data.sources.length} hint="With DOI, PMID or URL" />
            </div>
          )}
          <p className="mt-4 border-t border-line pt-3 text-xs text-subtle">
            Counts are computed from the records currently published in this database. They describe the database, not the state of world research.
          </p>
        </Card>
      </section>

      <section>
        <SectionTitle hint="Species with the most complete profiles so far" action={<MoreLink to="/plants">All plants</MoreLink>}>
          Featured plants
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
          <SectionTitle hint="Stored only in this browser">Recently viewed</SectionTitle>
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
        <SectionTitle hint="Ten connected modules, one evidence base">Explore the platform</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {NAV.filter((n) => n.to !== '/').map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="group flex items-start gap-3 rounded-card border border-line bg-white p-4 no-underline shadow-card transition hover:-translate-y-0.5 hover:border-botanical/50"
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

      <div className="grid gap-6 xl:grid-cols-[3fr_2fr]">
        <section>
          <SectionTitle hint={`${points.length} curated GBIF records with coordinates`} action={<MoreLink to="/map">Open the map</MoreLink>}>
            Where the records come from
          </SectionTitle>
          <Suspense fallback={<Skeleton className="h-80 w-full" />}>
            <UzMap points={points} interactive={false} className="h-80" />
          </Suspense>
          <MapLegend className="mt-2" />
          <p className="mt-1 text-xs text-subtle">
            A record shows that a plant was collected or observed at a place. It does not by itself show that the species is native there.
          </p>
        </section>

        <section>
          <SectionTitle hint={`${gaps.length} gaps detected in this database`} action={<MoreLink to="/opportunities">All opportunities</MoreLink>}>
            Research opportunities
          </SectionTitle>
          <div className="space-y-3">
            {data.research_questions.slice(0, 3).map((q) => (
              <Card key={q.id} className="!p-4">
                <div className="mb-2 flex flex-wrap gap-2">
                  <Badge tone="warn">{q.origin === 'ai_hypothesis' ? 'AI-suggested hypothesis' : 'Curator question'}</Badge>
                  <Badge>{GAP_LABEL[q.gap_type]}</Badge>
                </div>
                <Link to="/opportunities?view=hypotheses" className="font-display font-semibold text-forest no-underline hover:underline">
                  {q.title}
                </Link>
              </Card>
            ))}
            {!loading && data.research_questions.length === 0 && <p className="text-sm text-subtle">No research question has been published yet.</p>}
          </div>
        </section>
      </div>

      <section>
        <SectionTitle hint="Most recent publications among the curated references" action={<MoreLink to="/library">Research library</MoreLink>}>
          Recent research in the library
        </SectionTitle>
        <Card>
          <ul className="divide-y divide-line">
            {latest.map((s) => (
              <li key={s.id} className="py-3 first:pt-0 last:pb-0">
                <ReferenceItem source={s} compact />
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </div>
  )
}
