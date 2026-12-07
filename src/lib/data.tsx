import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { canCurate, useAuth } from './auth'
import { repo } from './repo'
import { emptyDataset, type AdmeRecord, type Claim, type Compound, type Dataset, type Occurrence, type Plant, type PlantCompound, type Source } from './types'
import { tr } from './i18n'
import { mergeChecklist } from '../data/checklist'

interface DataState {
  /** Published records: what every visitor sees. */
  data: Dataset
  /** Everything the signed-in curator may see (drafts, records in review, archived). */
  all: Dataset
  loading: boolean
  error: string | null
  reload(): Promise<void>
  index: DataIndex
}

/** Lookup tables derived once per load so pages never scan arrays repeatedly. */
export interface DataIndex {
  plant: Map<string, Plant>
  compound: Map<string, Compound>
  source: Map<string, Source>
  claim: Map<string, Claim>
  compoundsOfPlant: Map<string, PlantCompound[]>
  plantsOfCompound: Map<string, PlantCompound[]>
  claimsOfPlant: Map<string, Claim[]>
  claimsOfCompound: Map<string, Claim[]>
  admeOfCompound: Map<string, AdmeRecord[]>
  occurrencesOfPlant: Map<string, Occurrence[]>
}

function group<T>(rows: T[], key: (r: T) => string | null | undefined): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const r of rows) {
    const k = key(r)
    if (!k) continue
    const list = m.get(k)
    if (list) list.push(r)
    else m.set(k, [r])
  }
  return m
}

export function buildIndex(d: Dataset): DataIndex {
  return {
    plant: new Map(d.plants.map((p) => [p.id, p])),
    compound: new Map(d.compounds.map((c) => [c.id, c])),
    source: new Map(d.sources.map((s) => [s.id, s])),
    compoundsOfPlant: group(d.plant_compounds, (l) => l.plant_id),
    plantsOfCompound: group(d.plant_compounds, (l) => l.compound_id),
    claim: new Map(d.claims.map((c) => [c.id, c])),
    claimsOfPlant: group(d.claims, (c) => c.plant_id),
    claimsOfCompound: group(d.claims, (c) => c.compound_id),
    admeOfCompound: group(d.adme_records, (a) => a.compound_id),
    occurrencesOfPlant: group(d.occurrences, (o) => o.plant_id),
  }
}

const Ctx = createContext<DataState | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [all, setAll] = useState<Dataset>(emptyDataset)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const curator = canCurate(user)

  const reload = useCallback(async () => {
    setError(null)
    try {
      setAll(await repo.load(curator))
    } catch (e) {
      setError(e instanceof Error ? e.message : tr('The database could not be reached.'))
    } finally {
      setLoading(false)
    }
  }, [curator])

  useEffect(() => {
    if (authLoading) return
    setLoading(true)
    void reload()
  }, [authLoading, reload])

  const value = useMemo<DataState>(() => {
    const published = emptyDataset()
    for (const k of Object.keys(all) as (keyof Dataset)[])
      (published[k] as { status: string }[]) = (all[k] as { status: string }[]).filter((r) => r.status === 'published')
    // The published checklist is added for readers only; `all`, which curators edit, stays as stored.
    published.plants = mergeChecklist(published.plants)
    return { data: published, all, loading: loading || authLoading, error, reload, index: buildIndex(published) }
  }, [all, loading, authLoading, error, reload])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData(): DataState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useData must be used inside <DataProvider>')
  return ctx
}
