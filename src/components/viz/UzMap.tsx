import 'leaflet/dist/leaflet.css'
import type { PathOptions } from 'leaflet'
import { useEffect, useMemo, useState } from 'react'
import { CircleMarker, GeoJSON, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { Link } from 'react-router'
import { regionName } from '../../data/regions'
import { loadRegions, type RegionCollection } from '../../lib/geo'
import { BASIS_LABEL, ORIGIN_LABEL, formatDate } from '../../lib/labels'
import type { OriginStatus } from '../../lib/types'
import { cx } from '../ui'
import { MARKER } from './MapLegend'
import { tr, trn } from '../../lib/i18n'

export interface MapPoint {
  id: string
  lat: number
  lon: number
  plantId: string
  plantName: string
  origin: OriginStatus
  basis: string
  date: string | null
  locality: string | null
  regionId: string | null
  institution: string | null
  license: string | null
  establishment: string | null
  url: string | null
  /** Curated records are stored in DiNuPharm; live records come straight from the GBIF API. */
  curated: boolean
}

const UZ_BOUNDS: [[number, number], [number, number]] = [
  [37.1, 55.9],
  [45.6, 73.2],
]

function Fit({ points }: { points: MapPoint[] }) {
  const map = useMap()
  const key = points.map((p) => p.id).join('|')
  useEffect(() => {
    if (points.length === 0) map.fitBounds(UZ_BOUNDS, { padding: [8, 8] })
    else if (points.length === 1) map.setView([points[0].lat, points[0].lon], 8)
    else map.fitBounds(points.map((p) => [p.lat, p.lon] as [number, number]), { padding: [36, 36], maxZoom: 9 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

/** Leaflet map of Uzbekistan with region outlines and occurrence markers. */
export default function UzMap({
  points,
  selectedRegion,
  onSelectRegion,
  className,
  interactive = true,
}: {
  points: MapPoint[]
  selectedRegion?: string | null
  onSelectRegion?: (id: string | null) => void
  className?: string
  interactive?: boolean
}) {
  const [regions, setRegions] = useState<RegionCollection | null>(null)
  useEffect(() => {
    let active = true
    loadRegions().then((r) => active && setRegions(r))
    return () => {
      active = false
    }
  }, [])

  const withRecords = useMemo(() => new Set(points.map((p) => p.regionId).filter(Boolean)), [points])

  const style = (id: string): PathOptions => ({
    color: id === selectedRegion ? '#173F32' : '#47745A',
    weight: id === selectedRegion ? 2.5 : 1,
    opacity: id === selectedRegion ? 1 : 0.55,
    fillColor: '#47745A',
    fillOpacity: id === selectedRegion ? 0.22 : withRecords.has(id) ? 0.1 : 0.02,
  })

  return (
    <div className={cx('relative isolate overflow-hidden rounded-card border border-line', className)}>
      <MapContainer
        bounds={UZ_BOUNDS}
        minZoom={5}
        maxZoom={14}
        scrollWheelZoom={interactive}
        dragging={interactive}
        doubleClickZoom={interactive}
        zoomControl={interactive}
        touchZoom={interactive}
        keyboard={interactive}
        attributionControl
        className="h-full w-full"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · regions: geoBoundaries (ODbL) · records: <a href="https://www.gbif.org/">GBIF</a>'
        />
        {regions && (
          <GeoJSON
            key={`${selectedRegion ?? 'all'}-${withRecords.size}`}
            data={regions as never}
            style={(f) => style((f?.properties as { id: string }).id)}
            onEachFeature={(f, layer) => {
              const id = (f.properties as { id: string }).id
              layer.bindTooltip(regionName(id), { sticky: true })
              if (onSelectRegion) layer.on('click', () => onSelectRegion(id === selectedRegion ? null : id))
            }}
          />
        )}
        {points.map((p) => {
          const specimen = p.basis === 'PRESERVED_SPECIMEN'
          const color = specimen ? MARKER.specimen : MARKER.observation
          return (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lon]}
              radius={specimen ? 7 : 6}
              pathOptions={{ color: specimen ? '#ffffff' : color, weight: specimen ? 2 : 3, fillColor: specimen ? color : '#ffffff', fillOpacity: 1, opacity: 1 }}
            >
              {interactive && (
                <Popup>
                  <p className="!m-0 text-sm font-semibold">
                    <Link to={`/plants/${p.plantId}`} className="latin text-forest">
                      {p.plantName}
                    </Link>
                  </p>
                  <dl className="!mt-1.5 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
                    <dt className="text-subtle">{tr('Record')}</dt>
                    <dd>{BASIS_LABEL[p.basis] ?? p.basis}</dd>
                    <dt className="text-subtle">{tr('Date')}</dt>
                    <dd>{p.date ? formatDate(p.date) : tr('Not recorded')}</dd>
                    <dt className="text-subtle">{tr('Region')}</dt>
                    <dd>{regionName(p.regionId)}</dd>
                    {p.locality && (
                      <>
                        <dt className="text-subtle">{tr('Locality')}</dt>
                        <dd>{p.locality}</dd>
                      </>
                    )}
                    <dt className="text-subtle">{tr('Coordinates')}</dt>
                    <dd className="tabular-nums">
                      {p.lat.toFixed(4)}, {p.lon.toFixed(4)}
                    </dd>
                    <dt className="text-subtle">{tr('Plant status')}</dt>
                    <dd>{trn('{0} (species level)', ORIGIN_LABEL[p.origin])}</dd>
                    <dt className="text-subtle">{tr('Establishment')}</dt>
                    <dd>{p.establishment ?? tr('Not stated in the record')}</dd>
                    <dt className="text-subtle">{tr('Source')}</dt>
                    <dd>
                      {p.institution ?? tr('GBIF')}
                      {p.license ? ` · ${p.license}` : ''}
                    </dd>
                    <dt className="text-subtle">{tr('Confidence')}</dt>
                    <dd>{p.curated ? tr('Curated record, region checked') : tr('Live GBIF record, not curated')}</dd>
                  </dl>
                  {p.url && (
                    <p className="!mt-2 !mb-0">
                      <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium text-botanical">
                        {tr('Open GBIF record ↗')}
                      </a>
                    </p>
                  )}
                </Popup>
              )}
            </CircleMarker>
          )
        })}
        <Fit points={points} />
      </MapContainer>
    </div>
  )
}
