import type { Dataset, Occurrence } from '../../lib/types'
import { admeRecords, claims, researchQuestions } from './claims'
import { compounds, plantCompounds } from './compounds'
import occurrences from './occurrences.json'
import { plants } from './plants'
import { sources } from './sources'

/** Curated starter dataset. See docs/DATA_CURATION.md for how each field was sourced. */
export const seedDataset: Dataset = {
  sources,
  plants,
  compounds,
  plant_compounds: plantCompounds,
  claims,
  adme_records: admeRecords,
  occurrences: occurrences as Occurrence[],
  research_questions: researchQuestions,
}
