import { Download, FileUp, RotateCcw, Upload } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, Notice, SectionTitle, useToast } from '../../components/ui'
import { mergeChecklist } from '../../data/checklist'
import type { Actor } from '../../lib/repo'
import { repo } from '../../lib/repo'
import { download } from '../../lib/citation'
import { useData } from '../../lib/data'
import { matchName } from '../../lib/external/gbif'
import { checkPlantRows, importTemplate, parseImportFile, type CheckedRow, type ImportBatch, type ParsedFile } from '../../lib/importer'
import { formatDate } from '../../lib/labels'

const STATE_LABEL = { ready: 'Ready', error: 'Has errors', duplicate: 'Duplicate' } as const
const STATE_TONE = { ready: 'green', error: 'warn', duplicate: 'gold' } as const
type GbifNote = { text: string; ok: boolean }

/** Upload, preview, checks, import as "in review", history and rollback for plant files. */
export function ImportPanel({ actor }: { actor: Actor }) {
  const { all, reload } = useData()
  const toast = useToast()
  const [file, setFile] = useState<{ name: string; parsed: ParsedFile } | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [gbif, setGbif] = useState<Record<number, GbifNote>>({})
  const [checking, setChecking] = useState(false)
  const [batches, setBatches] = useState<ImportBatch[]>([])

  const loadBatches = () =>
    repo
      .importBatches()
      .then(setBatches)
      .catch((e: unknown) => toast.error(e instanceof Error ? e.message : 'The import history could not be loaded.'))
  useEffect(() => {
    void loadBatches()
    // The history is loaded once when the tab opens and again after each import or rollback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const checklist = useMemo(() => mergeChecklist(all.plants).filter((p) => p.checklist?.only), [all.plants])
  const rows: CheckedRow[] = useMemo(
    () => (file ? checkPlantRows(file.parsed.rows, all, checklist, new Date().toISOString().slice(0, 10)) : []),
    [file, all, checklist],
  )
  const ready = rows.filter((r) => r.state === 'ready')

  const onFile = async (f: File | undefined) => {
    setProblem(null)
    setGbif({})
    setFile(null)
    if (!f) return
    try {
      if (f.size > 2_000_000) throw new Error('The file is larger than 2 MB.')
      setFile({ name: f.name, parsed: parseImportFile(f.name, await f.text()) })
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The file could not be read.')
    }
  }

  const checkNames = async () => {
    setChecking(true)
    const out: Record<number, GbifNote> = {}
    for (const r of ready) {
      try {
        const m = await matchName(r.latin_name)
        const exact = m.matchType === 'EXACT'
        out[r.line] =
          exact && m.status === 'ACCEPTED'
            ? { ok: true, text: `GBIF: accepted name (${m.scientificName})` }
            : exact
              ? { ok: false, text: `GBIF: ${String(m.status).toLowerCase()} name; matched ${m.scientificName}` }
              : { ok: false, text: `GBIF: no exact match (${m.matchType ?? 'none'})` }
      } catch (e) {
        out[r.line] = { ok: false, text: e instanceof Error ? e.message : 'GBIF could not be reached.' }
      }
      setGbif({ ...out })
    }
    setChecking(false)
  }

  const run = async () => {
    if (!file || ready.length === 0) return
    setBusy(true)
    const saved: string[] = []
    try {
      for (const r of ready) {
        await repo.save('plants', r.record!, actor)
        saved.push(r.record!.id)
      }
      await repo.logImport({ file_name: file.name, table_name: 'plants', record_ids: saved }, actor)
      toast.success(`${saved.length} records imported and waiting in the review queue.`)
      setFile(null)
    } catch (e) {
      // what was saved before the failure is still logged, so it can be rolled back
      if (saved.length > 0) await repo.logImport({ file_name: file.name, table_name: 'plants', record_ids: saved }, actor).catch(() => undefined)
      toast.error(`${saved.length} of ${ready.length} records were imported. ${e instanceof Error ? e.message : ''}`)
    } finally {
      setBusy(false)
      await reload()
      await loadBatches()
    }
  }

  const rollback = async (b: ImportBatch) => {
    setBusy(true)
    try {
      // Only records still waiting for review are withdrawn; a published record is left alone.
      const pending = all.plants.filter((p) => b.record_ids.includes(p.id) && (p.status === 'in_review' || p.status === 'draft'))
      for (const p of pending) await repo.setStatus('plants', p.id, 'archived', actor)
      await repo.markImportRolledBack(b.id)
      toast.success(`${pending.length} of ${b.record_ids.length} records archived. Published records were not touched.`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'The rollback failed.')
    } finally {
      setBusy(false)
      await reload()
      await loadBatches()
    }
  }

  return (
    <div className="space-y-5">
      <Notice title="How an import works">
        Upload a CSV or JSON file of plants. Every row is checked: required fields, a reference for every stated fact, and duplicates or synonyms of species already in the database. Rows that pass are
        saved as "in review" and appear in the review queue; nothing is published by an import, and an existing record is never replaced.
      </Notice>

      <Card>
        <SectionTitle hint="CSV with a header line, or a JSON list of objects. At most 1000 rows and 2 MB.">1. Choose a file</SectionTitle>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-forest hover:border-botanical">
            <FileUp aria-hidden className="size-4" /> Choose a CSV or JSON file
            <input type="file" accept=".csv,.json,.tsv,text/csv,application/json" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          <Button onClick={() => download(importTemplate(), 'dinupharm-plants-template.csv', 'text/csv')}>
            <Download aria-hidden className="size-4" /> Download the template
          </Button>
        </div>
        {problem && (
          <p role="alert" className="mt-3 text-sm font-medium text-warn">
            {problem}
          </p>
        )}
      </Card>

      {file && (
        <Card padded={false}>
          <div className="p-4">
            <SectionTitle hint={`${file.name} · ${file.parsed.format.toUpperCase()} · ${rows.length} rows`}>2. Preview and checks</SectionTitle>
            <p className="flex flex-wrap gap-2 text-sm">
              <Badge tone="green">{ready.length} ready</Badge>
              <Badge tone="warn">{rows.filter((r) => r.state === 'error').length} with errors</Badge>
              <Badge tone="gold">{rows.filter((r) => r.state === 'duplicate').length} duplicates</Badge>
            </p>
            {file.parsed.unknownColumns.length > 0 && <p className="mt-2 text-sm text-subtle">Ignored columns: {file.parsed.unknownColumns.join(', ')}</p>}
          </div>
          <div className="overflow-x-auto">
            <table className="table-sci min-w-[44rem]">
              <caption className="sr-only">Rows of the file with the result of the checks</caption>
              <thead>
                <tr>
                  <th scope="col">Line</th>
                  <th scope="col">Species</th>
                  <th scope="col">Result</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 300).map((r) => (
                  <tr key={r.line}>
                    <td className="tabular-nums">{r.line}</td>
                    <td>
                      <i className="latin">{r.latin_name}</i>
                    </td>
                    <td>
                      <Badge tone={STATE_TONE[r.state]}>{STATE_LABEL[r.state]}</Badge>
                    </td>
                    <td className="text-sm">
                      {r.errors.map((e) => (
                        <p key={e} className="text-ink">
                          {e}
                        </p>
                      ))}
                      {r.notes.map((n) => (
                        <p key={n} className="text-subtle">
                          {n}
                        </p>
                      ))}
                      {gbif[r.line] && <p className={gbif[r.line].ok ? 'text-forest' : 'font-medium text-warn'}>{gbif[r.line].text}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 300 && <p className="px-4 pt-2 text-sm text-subtle">Showing the first 300 rows; all {rows.length} are checked.</p>}
          <div className="flex flex-wrap items-center gap-3 p-4">
            <Button onClick={() => void checkNames()} disabled={checking || ready.length === 0}>
              {checking ? 'Checking names…' : 'Check the names with GBIF'}
            </Button>
            <Button variant="primary" onClick={() => void run()} disabled={busy || ready.length === 0}>
              <Upload aria-hidden className="size-4" /> Import {ready.length} {ready.length === 1 ? 'record' : 'records'} for review
            </Button>
            <span className="text-sm text-subtle">Rows with errors and duplicates are left out.</span>
          </div>
        </Card>
      )}

      <Card padded={false}>
        <div className="p-4">
          <SectionTitle hint="A rollback archives the records of an import that are still waiting for review">Import history</SectionTitle>
        </div>
        {batches.length === 0 ? (
          <div className="px-4 pb-4">
            <EmptyState title="No file has been imported yet">Imports appear here with the records they brought in.</EmptyState>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-sci min-w-[40rem]">
              <caption className="sr-only">Imports</caption>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">File</th>
                  <th scope="col">Records</th>
                  <th scope="col">By</th>
                  <th scope="col">State</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => {
                  const pending = all.plants.filter((p) => b.record_ids.includes(p.id) && (p.status === 'in_review' || p.status === 'draft')).length
                  return (
                    <tr key={b.id}>
                      <td className="whitespace-nowrap">{formatDate(b.created_at.slice(0, 10))}</td>
                      <td>{b.file_name}</td>
                      <td className="tabular-nums">
                        {b.record_ids.length} ({pending} waiting)
                      </td>
                      <td>{b.created_by_email ?? 'Unknown'}</td>
                      <td>
                        {b.rolled_back_at ? (
                          <Badge>Rolled back</Badge>
                        ) : (
                          <Button className="min-h-9 px-2.5 py-1" disabled={busy || pending === 0} onClick={() => void rollback(b)}>
                            <RotateCcw aria-hidden className="size-4" /> Roll back
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
