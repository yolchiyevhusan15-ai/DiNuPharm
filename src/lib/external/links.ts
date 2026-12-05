import type { Compound, Plant } from '../types'
import { tr } from '../i18n'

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
      label: tr('Flora of Central Asia'),
      url: 'https://floraca.uz/',
      kind: 'link',
      note: tr('Institute of Botany, Academy of Sciences of Uzbekistan. Species pages, distribution and Red Book status (registration required).'),
    },
    {
      source: 'FloraGridMap',
      label: tr('Flora of Uzbekistan grid maps'),
      url: 'https://floragridmap.uz/',
      kind: 'link',
      note: tr('Grid-based distribution mapping for Uzbekistan.'),
    },
  ]
  if (p.powo_id)
    links.push({
      source: 'Kew POWO',
      label: tr('{0} on Plants of the World Online', p.latin_name),
      url: `https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:${p.powo_id}`,
      kind: 'curated',
      note: tr('Accepted name, synonyms and native range. Curated into this profile by hand.'),
    })
  links.push({
    source: 'Kew MPNS',
    label: tr('Medicinal Plant Names Services'),
    url: `https://mpns.science.kew.org/mpns-portal/searchName?searchTerm=${q(p.latin_name)}`,
    kind: 'link',
    note: tr('Pharmacopoeial, drug and common names used for this plant.'),
  })
  if (p.gbif_key)
    links.push({
      source: 'GBIF',
      label: tr('{0} occurrences in Uzbekistan', p.latin_name),
      url: `https://www.gbif.org/occurrence/search?country=UZ&taxon_key=${p.gbif_key}`,
      kind: 'live',
      note: tr('Herbarium specimens and observations, read through the GBIF API.'),
    })
  links.push(
    {
      source: 'Europe PMC',
      label: tr('Literature search'),
      url: `https://europepmc.org/search?query=${q(`"${p.latin_name}"`)}`,
      kind: 'live',
      note: tr('Publications mentioning the species.'),
    },
    {
      source: 'PubMed',
      label: tr('Literature search'),
      url: `https://pubmed.ncbi.nlm.nih.gov/?term=${q(`"${p.latin_name}"`)}`,
      kind: 'live',
      note: tr('Biomedical literature indexed by NCBI.'),
    },
    {
      source: 'ClinicalTrials.gov',
      label: tr('Registered clinical studies'),
      url: `https://clinicaltrials.gov/search?term=${q(p.latin_name)}`,
      kind: 'live',
      note: tr('Registered studies; a registration is not a result.'),
    },
  )
  return links
}

export function compoundLinks(c: Compound): ReferenceLink[] {
  const links: ReferenceLink[] = [
    {
      source: 'PubChem',
      label: c.pubchem_cid ? tr('PubChem CID {0}', c.pubchem_cid) : tr('Search PubChem'),
      url: c.pubchem_cid
        ? `https://pubchem.ncbi.nlm.nih.gov/compound/${c.pubchem_cid}`
        : `https://pubchem.ncbi.nlm.nih.gov/#query=${q(c.name)}`,
      kind: 'live',
      note: tr('Identifiers, formula and structure, read through PUG REST.'),
    },
    {
      source: 'LOTUS',
      label: tr('Natural product occurrences'),
      url: `https://lotus.naturalproducts.net/search/simple/${q(c.name)}`,
      kind: 'live',
      note: tr('Organisms in which the compound has been reported (queried via Wikidata, CC0).'),
    },
    {
      source: 'Europe PMC',
      label: tr('Literature search'),
      url: `https://europepmc.org/search?query=${q(`"${c.name}"`)}`,
      kind: 'live',
      note: tr('Publications mentioning the compound.'),
    },
    {
      source: 'ClinicalTrials.gov',
      label: tr('Registered clinical studies'),
      url: `https://clinicaltrials.gov/search?term=${q(c.name)}`,
      kind: 'live',
      note: tr('Registered studies; a registration is not a result.'),
    },
  ]
  return links
}
