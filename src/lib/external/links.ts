import type { Compound, Plant } from '../types'

export interface ReferenceLink {
  source: string
  label: string
  url: string
  /** How DiNuPharm uses the source: a live API, a curated value, or an outbound link only. */
  kind: 'live' | 'curated' | 'link'
  note: string
}

const q = encodeURIComponent

/**
 * Outbound links to the authoritative sources for a plant. FloraCA, FloraGridMap and
 * Kew MPNS offer no public API, so they are linked rather than queried.
 */
export function plantLinks(p: Plant): ReferenceLink[] {
  const links: ReferenceLink[] = [
    {
      source: 'FloraCA',
      label: 'Flora of Central Asia',
      url: 'https://floraca.uz/',
      kind: 'link',
      note: 'Institute of Botany, Academy of Sciences of Uzbekistan. Species pages, distribution and Red Book status (registration required).',
    },
    {
      source: 'FloraGridMap',
      label: 'Flora of Uzbekistan grid maps',
      url: 'https://floragridmap.uz/',
      kind: 'link',
      note: 'Grid-based distribution mapping for Uzbekistan.',
    },
  ]
  if (p.powo_id)
    links.push({
      source: 'Kew POWO',
      label: `${p.latin_name} on Plants of the World Online`,
      url: `https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:${p.powo_id}`,
      kind: 'curated',
      note: 'Accepted name, synonyms and native range. Curated into this profile by hand.',
    })
  links.push({
    source: 'Kew MPNS',
    label: 'Medicinal Plant Names Services',
    url: `https://mpns.science.kew.org/mpns-portal/searchName?searchTerm=${q(p.latin_name)}`,
    kind: 'link',
    note: 'Pharmacopoeial, drug and common names used for this plant.',
  })
  if (p.gbif_key)
    links.push({
      source: 'GBIF',
      label: `${p.latin_name} occurrences in Uzbekistan`,
      url: `https://www.gbif.org/occurrence/search?country=UZ&taxon_key=${p.gbif_key}`,
      kind: 'live',
      note: 'Herbarium specimens and observations, read through the GBIF API.',
    })
  links.push(
    {
      source: 'Europe PMC',
      label: 'Literature search',
      url: `https://europepmc.org/search?query=${q(`"${p.latin_name}"`)}`,
      kind: 'live',
      note: 'Publications mentioning the species.',
    },
    {
      source: 'PubMed',
      label: 'Literature search',
      url: `https://pubmed.ncbi.nlm.nih.gov/?term=${q(`"${p.latin_name}"`)}`,
      kind: 'live',
      note: 'Biomedical literature indexed by NCBI.',
    },
    {
      source: 'ClinicalTrials.gov',
      label: 'Registered clinical studies',
      url: `https://clinicaltrials.gov/search?term=${q(p.latin_name)}`,
      kind: 'live',
      note: 'Registered studies; a registration is not a result.',
    },
  )
  return links
}

export function compoundLinks(c: Compound): ReferenceLink[] {
  const links: ReferenceLink[] = [
    {
      source: 'PubChem',
      label: c.pubchem_cid ? `PubChem CID ${c.pubchem_cid}` : 'Search PubChem',
      url: c.pubchem_cid
        ? `https://pubchem.ncbi.nlm.nih.gov/compound/${c.pubchem_cid}`
        : `https://pubchem.ncbi.nlm.nih.gov/#query=${q(c.name)}`,
      kind: 'live',
      note: 'Identifiers, formula and structure, read through PUG REST.',
    },
    {
      source: 'LOTUS',
      label: 'Natural product occurrences',
      url: `https://lotus.naturalproducts.net/search/simple/${q(c.name)}`,
      kind: 'live',
      note: 'Organisms in which the compound has been reported (queried via Wikidata, CC0).',
    },
    {
      source: 'Europe PMC',
      label: 'Literature search',
      url: `https://europepmc.org/search?query=${q(`"${c.name}"`)}`,
      kind: 'live',
      note: 'Publications mentioning the compound.',
    },
    {
      source: 'ClinicalTrials.gov',
      label: 'Registered clinical studies',
      url: `https://clinicaltrials.gov/search?term=${q(c.name)}`,
      kind: 'live',
      note: 'Registered studies; a registration is not a result.',
    },
  ]
  return links
}
