import { z } from 'zod'
import { fetchExternal } from './http'

/**
 * LOTUS natural-product occurrences are published on Wikidata under CC0
 * (Rutz et al., eLife 2022, doi:10.7554/eLife.70780) and are read here through the
 * public Wikidata Query Service. Rows are external records, not DiNuPharm curation.
 */
const ENDPOINT = 'https://query.wikidata.org/sparql'
const opts = { source: 'LOTUS / Wikidata', minIntervalMs: 1000, timeoutMs: 45000, headers: { Accept: 'application/sparql-results+json' } }

const cell = z.object({ value: z.string() }).optional()
const bindings = z.object({ results: z.object({ bindings: z.array(z.record(z.string(), cell)) }) })

const literal = (s: string) => `"${s.replace(/["\\]/g, '')}"`

async function query(sparql: string) {
  const url = `${ENDPOINT}?format=json&query=${encodeURIComponent(sparql)}`
  return bindings.parse(await fetchExternal(url, opts)).results.bindings
}

export interface LotusCompound {
  wikidataId: string
  name: string
  inchikey: string | null
  pubchemCid: number | null
  referenceTitle: string | null
  referenceDoi: string | null
}

/** Compounds recorded in LOTUS/Wikidata as found in a taxon (property P703). */
export async function compoundsInTaxon(latinName: string, limit = 60): Promise<LotusCompound[]> {
  const rows = await query(`
SELECT ?c ?cLabel ?key ?cid (SAMPLE(?t) AS ?title) (SAMPLE(?d) AS ?doi) WHERE {
  ?taxon wdt:P225 ${literal(latinName)} .
  ?c p:P703 ?st . ?st ps:P703 ?taxon .
  OPTIONAL { ?c wdt:P235 ?key }
  OPTIONAL { ?c wdt:P662 ?cid }
  OPTIONAL { ?st prov:wasDerivedFrom/pr:P248 ?ref . OPTIONAL { ?ref wdt:P1476 ?t } OPTIONAL { ?ref wdt:P356 ?d } }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en" }
} GROUP BY ?c ?cLabel ?key ?cid LIMIT ${limit}`)
  return rows
    .map<LotusCompound>((r) => ({
      wikidataId: (r.c?.value ?? '').split('/').pop() ?? '',
      name: r.cLabel?.value ?? '',
      inchikey: r.key?.value ?? null,
      pubchemCid: r.cid?.value ? Number(r.cid.value) : null,
      referenceTitle: r.title?.value ?? null,
      referenceDoi: r.doi?.value ?? null,
    }))
    .filter((r) => r.name && !/^Q\d+$/.test(r.name))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export interface LotusTaxon {
  wikidataId: string
  name: string
  referenceDoi: string | null
}

/** Taxa in which a compound has been reported, looked up by PubChem CID. */
export async function taxaForCompound(pubchemCid: number, limit = 80): Promise<LotusTaxon[]> {
  const rows = await query(`
SELECT ?taxon ?name (SAMPLE(?d) AS ?doi) WHERE {
  ?c wdt:P662 ${literal(String(pubchemCid))} .
  ?c p:P703 ?st . ?st ps:P703 ?taxon .
  ?taxon wdt:P225 ?name .
  OPTIONAL { ?st prov:wasDerivedFrom/pr:P248 ?ref . ?ref wdt:P356 ?d }
} GROUP BY ?taxon ?name LIMIT ${limit}`)
  return rows
    .map<LotusTaxon>((r) => ({
      wikidataId: (r.taxon?.value ?? '').split('/').pop() ?? '',
      name: r.name?.value ?? '',
      referenceDoi: r.doi?.value ?? null,
    }))
    .filter((r) => r.name)
    .sort((a, b) => a.name.localeCompare(b.name))
}
