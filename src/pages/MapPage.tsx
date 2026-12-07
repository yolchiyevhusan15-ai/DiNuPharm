import { Download } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge, Button, Card, EmptyState, ErrorState, ExternalLink, FilterBar, Loading, Notice, PageHeader, SectionTitle, SelectFilter, Skeleton } from '../components/ui'
import { MapLegend } from '../components/viz/MapLegend'
import { REGIONS, regionName } from '../data/regions'
import { download } from '../lib/citation'
import { useData } from '../lib/data'
import { searchOccurrences } from '../lib/external/gbif'
import { loadRegions, type RegionCollection } from '../lib/geo'
import { useAsync } from '../lib/hooks'
import { BASIS_LABEL, ORIGIN_LABEL, formatDate } from '../lib/labels'
import { curatedPoint, livePoint } from '../lib/mapPoints'
import { ORIGIN_STATUSES } from '../lib/types'
import { tr, trn } from '../lib/i18n'

const UzMap = lazy(() => import('../components/viz/UzMap'))
const KEYS = ['plant', 'region', 'basis', 'origin'] as const

export default function MapPage() {
  const { data, index, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const get = (k: (typeof KEYS)[number]) => params.get(k) ?? ''
  const set = (k: (typeof KEYS)[number], v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }
  const plantId = get('plant')
  const region = get('region')
  const basis = get('basis')
  const origin = get('origin')
  const plant = plantId ? index.plant.get(plantId) : undefined

  const [regions, setRegions] = useState<RegionCollection | null>(null)
  useEffect(() => {
    let on = true
    loadRegions().then((r) => on && setRegions(r))
    return () => {
      on = false
    }
  }, [])

  const [liveFor, setLiveFor] = useState<string | null>(null)
  const liveOn = Boolean(plant?.gbif_key) && liveFor === plantId
  const gbif = useAsync(() => searchOccurrences(plant!.gbif_key!, 300), [plant?.gbif_key], liveOn)

  const curated = useMemo(
    () => data.occurrences.flatMap((o) => (index.plant.get(o.plant_id) ? [curatedPoint(o, index.plant.get(o.plant_id)!)] : [])),
    [data.occurrences, index],
  )
  const all = useMemo(() => {
    if (!liveOn || gbif.status !== 'success' || !plant) return curated
    const have = new Set(curated.map((c) => c.id.replace('occ-', '')))
    return [...curated, ...gbif.data.records.filter((r) => !have.has(r.gbifId)).map((r) => livePoint(r, plant, regions))]
  }, [curated, gbif.status, gbif.data, liveOn, plant, regions])

  const points = useMemo(
    () =>
      all.filter(
        (p) => (!plantId || p.plantId === plantId) && (!region || p.regionId === region) && (!basis || p.basis === basis) && (!origin || p.origin === origin),
      ),
    [all, plantId, region, basis, origin],
  )
  const bases = useMemo(() => [...new Set(all.map((p) => p.basis))].sort(), [all])
  const plantsWithRecords = data.plants
    .filter((p) => index.occurrencesOfPlant.has(p.id) || (p.checklist?.gbif_records ?? 0) > 0)
    .sort((a, b) => a.latin_name.localeCompare(b.latin_name))
  /** Species with at least one record in each region: curated records, or GBIF's count for a checklist species. */
  const byRegion = useMemo(() => {
    const m = new Map<string, Set<string>>(REGIONS.map((r) => [r.id, new Set<string>()]))
    for (const o of data.occurrences) if (o.region_id && index.plant.has(o.plant_id)) m.get(o.region_id)?.add(o.plant_id)
    for (const p of data.plants) for (const r of Object.keys(p.checklist?.gbif_regions ?? {})) m.get(r)?.add(p.id)
    return m
  }, [data, index])
  const regionSpecies = region
    ? [...(byRegion.get(region) ?? [])]
        .map((id) => index.plant.get(id)!)
        .filter(Boolean)
        .sort((a, b) => a.latin_name.localeCompare(b.latin_name))
    : []
  const species = new Set(points.map((p) => p.plantId))
  const speciesList = [...species]
    .map((id) => ({ plant: index.plant.get(id)!, n: points.filter((p) => p.plantId === id).length }))
    .filter((x) => x.plant)
    .sort((a, b) => b.n - a.n)

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const header = ['species', 'species_status_in_uzbekistan', 'latitude', 'longitude', 'region', 'locality', 'date', 'record_type', 'holder', 'licence', 'curated', 'gbif_url']
    const lines = points.map((p) =>
      [p.plantName, ORIGIN_LABEL[p.origin], p.lat, p.lon, regionName(p.regionId), p.locality, p.date, BASIS_LABEL[p.basis] ?? p.basis, p.institution, p.license, p.curated ? 'yes' : 'no', p.url].map(esc).join(','),
    )
    download([header.join(','), ...lines].join('\n') + '\n', 'dinupharm-occurrences.csv', 'text/csv')
  }

  return (
    <>
      <PageHeader
        eyebrow={tr('GeoPhyto Map')}
        title={tr('Occurrence records across Uzbekistan')}
        lead={tr('Herbarium specimens and field observations with coordinates, date, holder and licence. Each point links to its GBIF record.')}
        actions={
          <Button onClick={exportCsv} disabled={points.length === 0}>
            <Download aria-hidden className="size-4" /> {tr('Export CSV')}
          </Button>
        }
      />
      <div className="mb-5">
        <Notice tone="gold" title={tr('A record is not proof of native status')}>
          {tr('Points show where a plant was collected or observed. Whether a species is native, cultivated or introduced is recorded per species from a taxonomic source and shown in every popup. When GBIF states how an individual plant got there (establishment means), that is shown too.')}
        </Notice>
      </div>

      <FilterBar activeCount={KEYS.filter((k) => get(k)).length} onReset={() => setParams({}, { replace: true })}>
        <div className="sm:col-span-2">
          <SelectFilter label={tr('Plant')} value={plantId} onChange={(v) => set('plant', v)} options={plantsWithRecords.map((p) => ({ value: p.id, label: `${p.latin_name}${p.uz_name ? ` · ${p.uz_name}` : ''}` }))} allLabel={tr('All plants')} />
        </div>
        <SelectFilter label={tr('Region')} value={region} onChange={(v) => set('region', v)} options={REGIONS.map((r) => ({ value: r.id, label: r.name }))} allLabel={tr('All regions')} />
        <SelectFilter label={tr('Record type')} value={basis} onChange={(v) => set('basis', v)} options={bases.map((b) => ({ value: b, label: BASIS_LABEL[b] ?? b }))} allLabel={tr('All types')} />
        <SelectFilter label={tr('Species status')} value={origin} onChange={(v) => set('origin', v)} options={ORIGIN_STATUSES.map((o) => ({ value: o, label: ORIGIN_LABEL[o] }))} allLabel={tr('Any status')} />
      </FilterBar>

      {error ? (
        <ErrorState title={tr('Occurrence records could not be loaded')} message={error} onRetry={() => void reload()} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,1.25fr)]">
          <div>
            {loading ? (
              <Skeleton className="h-[30rem] w-full lg:h-[38rem]" />
            ) : (
              <Suspense fallback={<Skeleton className="h-[30rem] w-full lg:h-[38rem]" />}>
                <UzMap points={points} selectedRegion={region || null} onSelectRegion={(id) => set('region', id ?? '')} className="h-[30rem] lg:h-[38rem]" />
              </Suspense>
            )}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <MapLegend />
              <p className="text-xs text-subtle" role="status">
                {trn('{0} record{1} · {2} species', points.length, points.length === 1 ? '' : 's', species.size)}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <Card>
              <SectionTitle hint={region ? regionName(region) : tr('All regions')}>{tr('Species on the map')}</SectionTitle>
              {speciesList.length === 0 ? (
                <EmptyState title={tr('No record matches')}>{tr('Remove a filter to see records.')}</EmptyState>
              ) : (
                <ul className="max-h-72 space-y-1 overflow-y-auto pr-1">
                  {speciesList.map(({ plant: p, n }) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                      <button type="button" onClick={() => set('plant', plantId === p.id ? '' : p.id)} aria-pressed={plantId === p.id} className="min-w-0 truncate rounded px-1 py-0.5 text-left text-botanical hover:bg-ivory hover:text-forest">
                        <i className="latin">{p.latin_name}</i>
                      </button>
                      <span className="flex shrink-0 items-center gap-2">
                        <Badge tone={p.origin_status === 'native' || p.origin_status === 'endemic' ? 'green' : p.origin_status === 'uncertain' ? 'warn' : 'info'}>{ORIGIN_LABEL[p.origin_status]}</Badge>
                        <span className="w-6 text-right text-subtle tabular-nums">{n}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <SectionTitle hint={tr('Curated records and GBIF occurrence counts; a record documents a collection or observation, not a medicinal effect')}>
                {region ? tr('Species documented in {0}', regionName(region)) : tr('Species documented by region')}
              </SectionTitle>
              {region ? (
                <>
                  <p className="mb-2 text-sm text-subtle">
                    {trn('{0} species', regionSpecies.length)} ·{' '}
                    <Link to={`/plants?region=${region}`} className="font-semibold text-botanical hover:text-forest">
                      {tr('Open in the catalog')}
                    </Link>
                  </p>
                  <ul className="max-h-72 space-y-1 overflow-y-auto pr-1 text-sm">
                    {regionSpecies.map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-2">
                        <Link to={`/plants/${p.id}`} className="min-w-0 truncate text-botanical hover:text-forest">
                          <i className="latin">{p.latin_name}</i>
                        </Link>
                        <span className="shrink-0 text-xs text-subtle">
                          {index.occurrencesOfPlant.get(p.id)?.some((o) => o.region_id === region) ? tr('curated') : trn('GBIF: {0}', p.checklist?.gbif_regions[region] ?? 0)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <ul className="space-y-1 text-sm">
                  {REGIONS.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <button type="button" onClick={() => set('region', r.id)} className="rounded px-1 py-0.5 text-left text-botanical hover:bg-ivory hover:text-forest">
                        {r.name}
                      </button>
                      <span className="text-subtle tabular-nums">{byRegion.get(r.id)?.size ?? 0}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold">
                {tr('Live GBIF records')} <Badge tone="green">{tr('Live · GBIF')}</Badge>
              </h2>
              {!plant ? (
                <p className="mt-1 text-sm text-subtle">{tr('Choose a plant to load its full set of georeferenced Uzbekistan records from the GBIF API.')}</p>
              ) : !plant.gbif_key ? (
                <p className="mt-1 text-sm text-subtle">{tr('No GBIF taxon key is recorded for this plant.')}</p>
              ) : !liveOn ? (
                <>
                  <p className="mt-1 text-sm text-subtle">
                    {tr('Add up to 300 uncurated records for')} <i className="latin">{plant.latin_name}</i> {tr('to the map.')}
                  </p>
                  <Button className="mt-3" onClick={() => setLiveFor(plantId)}>
                    {tr('Load live records')}
                  </Button>
                </>
              ) : gbif.status === 'error' ? (
                <div className="mt-3">
                  <ErrorState title={tr('GBIF could not be reached')} message={gbif.error} onRetry={gbif.retry} />
                </div>
              ) : gbif.status !== 'success' ? (
                <Loading label={tr('Contacting GBIF')} />
              ) : (
                <p className="mt-1 text-sm text-ink" role="status">
                  {tr('GBIF reports')} {gbif.data.total.toLocaleString()} {tr('georeferenced records for this species in Uzbekistan. Live records are shown as published and are not curated.')} <ExternalLink href={`https://www.gbif.org/occurrence/search?country=UZ&taxon_key=${plant.gbif_key}`}>{tr('Open in GBIF')}</ExternalLink>
                </p>
              )}
            </Card>

            <Card>
              <SectionTitle>{tr('Uzbekistan-specific sources')}</SectionTitle>
              <ul className="space-y-2 text-sm">
                <li>
                  <ExternalLink href="https://floraca.uz/">{tr('FloraCA')}</ExternalLink>
                  <p className="text-xs text-subtle">{tr('Flora of Central Asia, Institute of Botany. No public API; linked for reference.')}</p>
                </li>
                <li>
                  <ExternalLink href="https://floragridmap.uz/">{tr('FloraGridMap')}</ExternalLink>
                  <p className="text-xs text-subtle">{tr('Grid distribution maps of the flora of Uzbekistan. Linked for reference.')}</p>
                </li>
              </ul>
            </Card>
          </div>
        </div>
      )}

      {points.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-card border border-line bg-white">
          <table className="table-sci min-w-[56rem]">
            <caption className="sr-only">{tr('Occurrence records shown on the map')}</caption>
            <thead>
              <tr>
                <th scope="col">{tr('Species')}</th>
                <th scope="col">{tr('Date')}</th>
                <th scope="col">{tr('Region')}</th>
                <th scope="col">{tr('Locality')}</th>
                <th scope="col">{tr('Coordinates')}</th>
                <th scope="col">{tr('Record type')}</th>
                <th scope="col">{tr('Confidence')}</th>
                <th scope="col">{tr('Record')}</th>
              </tr>
            </thead>
            <tbody>
              {points.slice(0, 50).map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/plants/${p.plantId}?tab=distribution`} className="latin font-medium text-botanical hover:text-forest">
                      {p.plantName}
                    </Link>
                  </td>
                  <td>{p.date ? formatDate(p.date) : tr('Not recorded')}</td>
                  <td>{regionName(p.regionId)}</td>
                  <td className="max-w-xs text-sm">{p.locality ?? tr('Not recorded')}</td>
                  <td className="tabular-nums">
                    {p.lat.toFixed(4)}, {p.lon.toFixed(4)}
                  </td>
                  <td>{BASIS_LABEL[p.basis] ?? p.basis}</td>
                  <td>{p.curated ? <Badge tone="green">{tr('Curated')}</Badge> : <Badge>{tr('Live, not curated')}</Badge>}</td>
                  <td>{p.url && <ExternalLink href={p.url}>{tr('GBIF')}</ExternalLink>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {points.length > 50 && <p className="border-t border-line px-4 py-2 text-xs text-subtle">{trn('Showing the first 50 of {0} records. Export CSV for the full list.', points.length)}</p>}
        </div>
      )}
    </>
  )
}
