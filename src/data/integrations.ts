/**
 * The source integration matrix shown on the Methodology page. It records how each
 * external source is used today; details were checked on the access date given.
 */
export interface Integration {
  source: string
  url: string
  provider: string
  access: string
  auth: string
  licence: string
  limits: string
  modules: string
  mode: 'live' | 'curated' | 'link'
}

export const MATRIX_CHECKED = '2026-12-05'

export const INTEGRATIONS: Integration[] = [
  {
    source: 'FloraCA',
    url: 'https://floraca.uz/',
    provider: 'Institute of Botany, Academy of Sciences of Uzbekistan',
    access: 'Website only. No public API or bulk download was found.',
    auth: 'Registration approved by the site administrators',
    licence: 'No licence statement found. Reuse needs written permission.',
    limits: 'Not scraped. Linked from every plant profile; values are entered by curators once permission is obtained.',
    modules: 'Plant database, distribution, conservation status',
    mode: 'link',
  },
  {
    source: 'FloraGridMap',
    url: 'https://floragridmap.uz/',
    provider: 'Flora of Uzbekistan grid-mapping project',
    access: 'Website only. The site returned a server error on the access date, so it could not be assessed.',
    auth: 'Unknown',
    licence: 'Not established',
    limits: 'Not scraped. Linked for reference until access terms are confirmed.',
    modules: 'GeoPhyto map, distribution',
    mode: 'link',
  },
  {
    source: 'Kew POWO',
    url: 'https://powo.science.kew.org/',
    provider: 'Royal Botanic Gardens, Kew',
    access: 'No documented public API. The underlying checklist (WCVP) is published as a download.',
    auth: 'None for reading',
    licence: 'Attribution to POWO / RBG Kew required',
    limits: 'Accepted name, life form, native range and status are curated by hand from the taxon page, with the access date.',
    modules: 'Taxonomy, synonyms, native or introduced status',
    mode: 'curated',
  },
  {
    source: 'Kew MPNS',
    url: 'https://mpns.science.kew.org/',
    provider: 'Royal Botanic Gardens, Kew',
    access: 'Search portal. Data extracts are provided by agreement with Kew.',
    auth: 'Agreement needed for data delivery',
    licence: 'By agreement',
    limits: 'Linked from every plant profile. No data is copied.',
    modules: 'Pharmacopoeial and common names',
    mode: 'link',
  },
  {
    source: 'GBIF',
    url: 'https://www.gbif.org/',
    provider: 'Global Biodiversity Information Facility',
    access: 'REST API v1 (occurrence search, species match)',
    auth: 'None for search',
    licence: 'Per record: CC0, CC BY or CC BY-NC. The licence and holder are shown with each record.',
    limits: 'Requests are queued and cached. Only openly licensed photographs are shown.',
    modules: 'GeoPhyto map, distribution tab, plant photographs, name matching in the admin area',
    mode: 'live',
  },
  {
    source: 'PubChem',
    url: 'https://pubchem.ncbi.nlm.nih.gov/',
    provider: 'U.S. National Library of Medicine (NCBI)',
    access: 'PUG REST API',
    auth: 'None',
    licence: 'Open access; cite PubChem',
    limits: 'At most 5 requests per second. Stored identifiers are compared with PubChem each time a compound page opens.',
    modules: 'Compound identity, 2D and 3D structure',
    mode: 'live',
  },
  {
    source: 'LOTUS',
    url: 'https://lotus.naturalproducts.net/',
    provider: 'LOTUS initiative, hosted on Wikidata',
    access: 'Wikidata SPARQL endpoint',
    auth: 'None',
    licence: 'CC0',
    limits: 'One query per panel, at most 80 rows. Shown as reported occurrences, not as curated records.',
    modules: 'Natural products per species, organisms per compound',
    mode: 'live',
  },
  {
    source: 'PubMed',
    url: 'https://pubmed.ncbi.nlm.nih.gov/',
    provider: 'U.S. National Library of Medicine (NCBI)',
    access: 'E-utilities API (esearch, esummary)',
    auth: 'None; an API key raises the rate limit',
    licence: 'Citations are free to use; abstracts may be under publisher copyright and are not stored',
    limits: 'At most 3 requests per second without a key. Web pages are never scraped.',
    modules: 'Research library search, PMID links',
    mode: 'live',
  },
  {
    source: 'Europe PMC',
    url: 'https://europepmc.org/',
    provider: 'EMBL-EBI',
    access: 'RESTful web service',
    auth: 'None',
    licence: 'Metadata openly available; abstracts shown on request and not stored',
    limits: 'Requests are queued and cached per session.',
    modules: 'Research library search, abstracts, literature panels in profiles',
    mode: 'live',
  },
  {
    source: 'ClinicalTrials.gov',
    url: 'https://clinicaltrials.gov/',
    provider: 'U.S. National Library of Medicine',
    access: 'API v2',
    auth: 'None',
    licence: 'Public registry data; cite ClinicalTrials.gov',
    limits: 'Registrations are listed as registrations and never counted as clinical evidence.',
    modules: 'Registered studies in plant and compound profiles',
    mode: 'live',
  },
  {
    source: 'Crossref',
    url: 'https://www.crossref.org/',
    provider: 'Crossref',
    access: 'REST API',
    auth: 'None; a contact email gives access to the polite pool',
    licence: 'Bibliographic metadata is open',
    limits: 'One request per DOI. Used to verify every journal reference in the library.',
    modules: 'DOI verification and reference autofill in the admin area',
    mode: 'live',
  },
]
