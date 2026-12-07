import type { DataIndex } from './data'
import { tr } from './i18n'
import type { Plant } from './types'

/**
 * Research priorities computed from the database counts of each species. They point at
 * where a literature check is worth doing; they are not conclusions about the plants.
 */
export interface Priority {
  id: string
  title: string
  rule: string
  plants: Plant[]
  /** The number shown for each plant, with its label. */
  measure: (p: Plant) => string
}

const papers = (p: Plant) => p.db?.papers?.total ?? 0
const gbif = (p: Plant) => Math.max(p.checklist?.gbif_records ?? 0, 0)

export function researchPriorities(plants: Plant[], index: DataIndex): Priority[] {
  const curatedFindings = (p: Plant) =>
    (index.claimsOfPlant.get(p.id)?.length ?? 0) + (index.compoundsOfPlant.get(p.id) ?? []).reduce((n, l) => n + (index.claimsOfCompound.get(l.compound_id)?.length ?? 0), 0)
  const withDb = plants.filter((p) => p.db?.papers)
  return [
    {
      id: 'native-understudied',
      title: tr('Native and common in Uzbekistan, but rarely studied'),
      rule: tr('WCVP lists the species as native, GBIF holds at least 20 records from Uzbekistan, and Europe PMC finds fewer than 10 papers naming it.'),
      plants: withDb.filter((p) => p.db?.wcvp === 'native' && gbif(p) >= 20 && papers(p) < 10).sort((a, b) => gbif(b) - gbif(a)),
      measure: (p) => tr('{0} GBIF records · {1} papers', gbif(p), papers(p)),
    },
    {
      id: 'studied-elsewhere',
      title: tr('Well studied elsewhere, hardly at all in Uzbekistan'),
      rule: tr('At least 100 papers name the species, and none of them also names Uzbekistan.'),
      plants: withDb.filter((p) => papers(p) >= 100 && p.db?.papers?.uzbekistan === 0).sort((a, b) => papers(b) - papers(a)),
      measure: (p) => tr('{0} papers, none naming Uzbekistan', papers(p)),
    },
    {
      id: 'chemistry-no-pharmacology',
      title: tr('Many reported compounds, no curated pharmacology'),
      rule: tr('LOTUS lists at least 20 compounds for the species, and DiNuPharm holds no curated finding for it or its compounds.'),
      plants: plants.filter((p) => (p.db?.lotus?.compounds ?? 0) >= 20 && curatedFindings(p) === 0).sort((a, b) => (b.db!.lotus!.compounds) - (a.db!.lotus!.compounds)),
      measure: (p) => tr('{0} compounds in LOTUS', p.db!.lotus!.compounds),
    },
    {
      id: 'trials-uncurated',
      title: tr('Registered clinical studies not yet curated'),
      rule: tr('ClinicalTrials.gov names the species as an intervention, and DiNuPharm holds no curated finding for it.'),
      plants: plants.filter((p) => (p.db?.trials?.total ?? 0) > 0 && curatedFindings(p) === 0).sort((a, b) => b.db!.trials!.total - a.db!.trials!.total),
      measure: (p) => tr('{0} registered studies', p.db!.trials!.total),
    },
  ]
}
