import { seedDataset } from '../data/seed'
import { isSupabaseConfigured, supabase } from './supabase'
import type { ImportBatch } from './importer'
import {
  TABLES,
  TABLE_NAMES,
  emptyDataset,
  type AnyRecord,
  type Dataset,
  type Profile,
  type RecordStatus,
  type Revision,
  type Role,
  type TableName,
} from './types'

/**
 * Data access layer with two interchangeable back ends:
 *  - Supabase/PostgreSQL when VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are set
 *  - a clearly labelled demo store (curated seed + edits kept in this browser's localStorage)
 */
export interface Actor {
  id: string
  email: string
  role: Role
}

export interface Repo {
  mode: 'supabase' | 'demo'
  /** Published records only, unless the actor is a curator/admin and asks for everything. */
  load(includeUnpublished: boolean): Promise<Dataset>
  save(table: TableName, record: AnyRecord, actor: Actor): Promise<AnyRecord>
  setStatus(table: TableName, id: string, status: RecordStatus, actor: Actor): Promise<void>
  revisions(limit?: number): Promise<Revision[]>
  profiles(): Promise<Profile[]>
  setRole(profileId: string, role: Role, actor: Actor): Promise<void>
  /** File imports, newest first. */
  importBatches(): Promise<ImportBatch[]>
  logImport(batch: Pick<ImportBatch, 'file_name' | 'table_name' | 'record_ids'>, actor: Actor): Promise<void>
  markImportRolledBack(id: string): Promise<void>
}

const isCurator = (a: Actor) => a.role === 'curator' || a.role === 'admin'

/* ------------------------------------------------------------------ demo */

const LS_DATA = 'dinupharm.demo.overlay.v1'
const LS_REV = 'dinupharm.demo.revisions.v1'
const LS_IMPORTS = 'dinupharm.demo.imports.v1'

type Overlay = Partial<Record<TableName, Record<string, AnyRecord>>>

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('This browser refused to store the change (storage is full or disabled).')
  }
}

function demoAll(): Dataset {
  const overlay = readJson<Overlay>(LS_DATA, {})
  const out = emptyDataset()
  for (const t of TABLE_NAMES) {
    const merged = new Map<string, AnyRecord>((seedDataset[t] as AnyRecord[]).map((r) => [r.id, r]))
    for (const [id, rec] of Object.entries(overlay[t] ?? {})) merged.set(id, rec)
    ;(out[t] as AnyRecord[]) = [...merged.values()]
  }
  return out
}

/** The same workflow rules the database enforces with triggers (see supabase/migrations). */
export function applyCurationRules(
  next: AnyRecord,
  previous: AnyRecord | undefined,
  actor: Actor,
): AnyRecord {
  if (!isCurator(actor)) throw new Error('Only curators and administrators can edit records.')
  if (actor.role === 'admin') return next
  const statusChanged = !previous || previous.status !== next.status
  if ((next.status === 'published' || next.status === 'archived') && statusChanged)
    throw new Error('Only an administrator can publish or archive a record.')
  if (previous?.status === 'published') return { ...next, status: 'in_review' }
  return next
}

const demoRepo: Repo = {
  mode: 'demo',
  async load(includeUnpublished) {
    const all = demoAll()
    if (includeUnpublished) return all
    const out = emptyDataset()
    for (const t of TABLE_NAMES) (out[t] as AnyRecord[]) = (all[t] as AnyRecord[]).filter((r) => r.status === 'published')
    return out
  },
  async save(table, record, actor) {
    const all = demoAll()
    const previous = (all[table] as AnyRecord[]).find((r) => r.id === record.id)
    const parsed = TABLES[table].parse(record) as AnyRecord
    const next = applyCurationRules(parsed, previous, actor)
    const overlay = readJson<Overlay>(LS_DATA, {})
    overlay[table] = { ...(overlay[table] ?? {}), [next.id]: next }
    writeJson(LS_DATA, overlay)
    logDemoRevision(table, next.id, previous ? 'update' : 'insert', actor, previous, next)
    return next
  },
  async setStatus(table, id, status, actor) {
    const all = demoAll()
    const previous = (all[table] as AnyRecord[]).find((r) => r.id === id)
    if (!previous) throw new Error('Record not found.')
    const next = applyCurationRules({ ...previous, status } as AnyRecord, previous, actor)
    const overlay = readJson<Overlay>(LS_DATA, {})
    overlay[table] = { ...(overlay[table] ?? {}), [id]: next }
    writeJson(LS_DATA, overlay)
    logDemoRevision(table, id, 'update', actor, previous, next)
  },
  async revisions(limit = 100) {
    return readJson<Revision[]>(LS_REV, []).slice(0, limit)
  },
  async profiles() {
    return DEMO_PROFILES
  },
  async setRole() {
    throw new Error('Roles are fixed in demo mode. Connect Supabase to manage real accounts.')
  },
  async importBatches() {
    return readJson<ImportBatch[]>(LS_IMPORTS, [])
  },
  async logImport(batch, actor) {
    const entry: ImportBatch = { ...batch, id: `import-${Date.now()}`, created_by_email: actor.email, created_at: new Date().toISOString(), rolled_back_at: null }
    writeJson(LS_IMPORTS, [entry, ...readJson<ImportBatch[]>(LS_IMPORTS, [])].slice(0, 100))
  },
  async markImportRolledBack(id) {
    writeJson(
      LS_IMPORTS,
      readJson<ImportBatch[]>(LS_IMPORTS, []).map((b) => (b.id === id ? { ...b, rolled_back_at: new Date().toISOString() } : b)),
    )
  },
}

export const DEMO_PROFILES: Profile[] = [
  { id: 'demo-viewer', email: 'viewer@demo.local', full_name: 'Demo viewer', role: 'viewer' },
  { id: 'demo-curator', email: 'curator@demo.local', full_name: 'Demo curator', role: 'curator' },
  { id: 'demo-admin', email: 'admin@demo.local', full_name: 'Demo administrator', role: 'admin' },
]

function logDemoRevision(
  table: TableName,
  id: string,
  action: Revision['action'],
  actor: Actor,
  before: AnyRecord | undefined,
  after: AnyRecord,
) {
  const list = readJson<Revision[]>(LS_REV, [])
  list.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    entity_type: table,
    entity_id: id,
    action,
    actor_email: actor.email,
    before: (before as Record<string, unknown> | undefined) ?? null,
    after: after as Record<string, unknown>,
    created_at: new Date().toISOString(),
  })
  writeJson(LS_REV, list.slice(0, 300))
}

export function resetDemoData() {
  localStorage.removeItem(LS_DATA)
  localStorage.removeItem(LS_REV)
  localStorage.removeItem(LS_IMPORTS)
}

/* -------------------------------------------------------------- supabase */

function fail(context: string, error: { message: string } | null): never {
  throw new Error(`${context}: ${error?.message ?? 'unknown database error'}`)
}

/** Strip server-managed columns so client payloads never try to set them. */
function toRow(record: AnyRecord): Record<string, unknown> {
  const { created_at: _c, updated_at: _u, updated_by: _b, ...row } = record as AnyRecord & Record<string, unknown>
  return row
}

const supabaseRepo: Repo = {
  mode: 'supabase',
  async load() {
    // Row level security decides which rows come back: published rows for the public,
    // every row for curators and administrators.
    const db = supabase!
    const out = emptyDataset()
    const results = await Promise.all(TABLE_NAMES.map((t) => db.from(t).select('*').order('id')))
    results.forEach((res, i) => {
      const t = TABLE_NAMES[i]
      if (res.error) fail(`Could not load ${t}`, res.error)
      ;(out[t] as AnyRecord[]) = (res.data ?? []) as AnyRecord[]
    })
    return out
  },
  async save(table, record) {
    const parsed = TABLES[table].parse(record) as AnyRecord
    const { data, error } = await supabase!.from(table).upsert(toRow(parsed)).select().single()
    if (error) fail('Could not save the record', error)
    return data as AnyRecord
  },
  async setStatus(table, id, status) {
    const { error } = await supabase!.from(table).update({ status }).eq('id', id)
    if (error) fail('Could not change the status', error)
  },
  async revisions(limit = 100) {
    const { data, error } = await supabase!
      .from('revisions')
      .select('id, entity_type, entity_id, action, actor_email, before, after, created_at')
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) fail('Could not load the revision history', error)
    return (data ?? []) as Revision[]
  },
  async profiles() {
    const { data, error } = await supabase!.from('profiles').select('id, email, full_name, role').order('email')
    if (error) fail('Could not load accounts', error)
    return (data ?? []) as Profile[]
  },
  async setRole(profileId, role) {
    const { error } = await supabase!.from('profiles').update({ role }).eq('id', profileId)
    if (error) fail('Could not change the role', error)
  },
  async importBatches() {
    const { data, error } = await supabase!.from('import_batches').select('*').order('created_at', { ascending: false }).limit(100)
    if (error) fail('Could not load the import history', error)
    return (data ?? []) as ImportBatch[]
  },
  async logImport(batch, actor) {
    const { error } = await supabase!.from('import_batches').insert({ ...batch, created_by_email: actor.email })
    if (error) fail('The records were saved, but the import could not be logged', error)
  },
  async markImportRolledBack(id) {
    const { error } = await supabase!.from('import_batches').update({ rolled_back_at: new Date().toISOString() }).eq('id', id)
    if (error) fail('Could not mark the import as rolled back', error)
  },
}

export const repo: Repo = isSupabaseConfigured ? supabaseRepo : demoRepo
