import type { MapPoint } from '../components/viz/UzMap'
import type { LiveOccurrence } from './external/gbif'
import { regionOf, type RegionCollection } from './geo'
import type { Occurrence, Plant } from './types'

/** Curated occurrence stored in DiNuPharm → map marker. */
export function curatedPoint(o: Occurrence, plant: Plant): MapPoint {
  return {
    id: o.id,
    lat: o.latitude,
    lon: o.longitude,
    plantId: plant.id,
    plantName: plant.latin_name,
    origin: plant.origin_status,
    basis: o.basis_of_record,
    date: o.event_date,
    locality: o.locality,
    regionId: o.region_id,
    institution: o.institution,
    license: o.license,
    establishment: o.establishment_means,
    url: o.source_url,
    curated: true,
  }
}

/** Live GBIF API record → map marker. The region is computed from the coordinates. */
export function livePoint(o: LiveOccurrence, plant: Plant, regions: RegionCollection | null): MapPoint {
  return {
    id: `live-${o.gbifId}`,
    lat: o.latitude,
    lon: o.longitude,
    plantId: plant.id,
    plantName: plant.latin_name,
    origin: plant.origin_status,
    basis: o.basisOfRecord,
    date: o.eventDate,
    locality: o.locality,
    regionId: regions ? regionOf(regions, o.latitude, o.longitude) : null,
    institution: o.institution,
    license: o.license,
    establishment: o.establishmentMeans,
    url: o.url,
    curated: false,
  }
}
