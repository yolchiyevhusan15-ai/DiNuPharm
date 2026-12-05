// Builds src/data/seed/occurrences.json from the curated GBIF table and assigns
// each record to an Uzbekistan region by point-in-polygon (geoBoundaries ADM1).
// Records falling outside every region polygon are dropped and reported.
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('..', import.meta.url)
const geo = JSON.parse(readFileSync(new URL('src/data/geo/uz-regions.json', root), 'utf8'))

function inRing(lon, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
function inPolygon(lon, lat, poly) {
  return inRing(lon, lat, poly[0]) && !poly.slice(1).some((hole) => inRing(lon, lat, hole))
}
function regionOf(lat, lon) {
  for (const f of geo.features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
    if (polys.some((p) => inPolygon(lon, lat, p))) return f.properties.id
  }
  return null
}

const [header, ...lines] = readFileSync(new URL('scripts/occurrences.raw.tsv', root), 'utf8').trim().split('\n')
const cols = header.split('\t')
const out = []
for (const line of lines) {
  const cells = line.split('\t')
  const r = Object.fromEntries(cols.map((c, i) => [c, (cells[i] ?? '').trim()]))
  const lat = Number(r.lat)
  const lon = Number(r.lon)
  const region = regionOf(lat, lon)
  if (!region) {
    console.warn(`dropped ${r.gbif_id} (${r.plant_id}): outside Uzbekistan region polygons`)
    continue
  }
  out.push({
    id: `occ-${r.gbif_id}`,
    plant_id: r.plant_id,
    gbif_id: r.gbif_id,
    latitude: lat,
    longitude: lon,
    coordinate_uncertainty_m: null,
    event_date: r.event_date || null,
    region_id: region,
    locality: r.locality || null,
    basis_of_record: r.basis,
    establishment_means: null,
    institution: r.institution || null,
    dataset_key: r.dataset_key || null,
    license: r.license || null,
    source_url: `https://www.gbif.org/occurrence/${r.gbif_id}`,
    source_id: 'gbif',
    status: 'published',
    verification_status: 'source_verified',
    last_reviewed: '2026-12-05',
  })
}
writeFileSync(new URL('src/data/seed/occurrences.json', root), JSON.stringify(out, null, 1) + '\n')
console.log(`wrote ${out.length} occurrences`)
