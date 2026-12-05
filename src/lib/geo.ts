export interface RegionFeature {
  type: 'Feature'
  properties: { id: string; name: string }
  geometry: { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] }
}
export interface RegionCollection {
  type: 'FeatureCollection'
  attribution: string
  features: RegionFeature[]
}

let cache: Promise<RegionCollection> | null = null
/** Region polygons are loaded on demand so they stay out of the initial bundle. */
export function loadRegions(): Promise<RegionCollection> {
  cache ??= import('../data/geo/uz-regions.json').then((m) => m.default as unknown as RegionCollection)
  return cache
}

function inRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Returns the region containing a coordinate, or null when it lies outside every polygon. */
export function regionOf(geo: RegionCollection, lat: number, lon: number): string | null {
  for (const f of geo.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    if (polys.some((p) => inRing(lon, lat, p[0]) && !p.slice(1).some((hole) => inRing(lon, lat, hole))))
      return f.properties.id
  }
  return null
}
