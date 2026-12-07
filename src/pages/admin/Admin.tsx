import { Check, History, Inbox, Pencil, Plus, RotateCcw, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LinkButton,
  Loading,
  Modal,
  Notice,
  PageHeader,
  SearchInput,
  SelectFilter,
  Stat,
  StatusBadge,
  TabPanel,
  Tabs,
  VerificationBadge,
  useToast,
} from '../../components/ui'
import { canCurate, useAuth } from '../../lib/auth'
import { ImportPanel } from './ImportPanel'
import { useData } from '../../lib/data'
import { useAsync } from '../../lib/hooks'
import { STATUS_LABEL, formatDate } from '../../lib/labels'
import { repo } from '../../lib/repo'
import { RECORD_STATUSES, type AnyRecord, type RecordStatus, type Role, type TableName } from '../../lib/types'
import { TABLE_LABEL, TABLE_ORDER, recordTitle } from './fields'
import { RecordForm } from './RecordForm'

type Editing = { table: TableName; record: AnyRecord | null } | null

export default function Admin() {
  const { user, loading: authLoading, mode } = useAuth()
  const { all, loading, error, reload } = useData()
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  const [editing, setEditing] = useState<Editing>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const isAdmin = user?.role === 'admin'

  const view = ['review', 'records', 'import', 'history', 'users'].includes(params.get('view') ?? '') ? (params.get('view') as string) : 'review'
  const table = (TABLE_ORDER.includes(params.get('table') as TableName) ? params.get('table') : 'plants') as TableName
  const status = params.get('status') ?? ''
  const q = params.get('q') ?? ''
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  const queue = useMemo(
    () =>
      TABLE_ORDER.flatMap((t) => (all[t] as AnyRecord[]).filter((r) => r.status === 'in_review' || r.status === 'draft').map((record) => ({ table: t, record }))).sort(
        (a, b) => Number(b.record.status === 'in_review') - Number(a.record.status === 'in_review'),
      ),
    [all],
  )
  const inReview = queue.filter((x) => x.record.status === 'in_review').length
  const rows = useMemo(() => {
    const nq = q.trim().toLowerCase()
    return (all[table] as AnyRecord[])
      .filter((r) => (!status || r.status === status) && (!nq || `${r.id} ${recordTitle(table, r, all)}`.toLowerCase().includes(nq)))
      .sort((a, b) => recordTitle(table, a, all).localeCompare(recordTitle(table, b, all)))
  }, [all, table, status, q])

  if (authLoading) return <Loading label="Checking your account" />
  if (!user || !canCurate(user))
    return (
      <>
        <PageHeader eyebrow="Admin & Curation" title="Curator access required" />
        <EmptyState
          title={user ? 'Your account can read but not edit' : 'Sign in to curate records'}
          action={
            <LinkButton to={user ? '/account' : '/login?next=/admin'} variant="primary">
              {user ? 'View my account' : 'Sign in'}
            </LinkButton>
          }
        >
          {user
            ? 'Adding, editing and reviewing records is limited to curators and administrators. Ask an administrator to change your role.'
            : mode === 'demo'
              ? 'In demo mode you can sign in as a sample curator or administrator to try the full workflow.'
              : 'Curator and administrator accounts are assigned by an administrator.'}
        </EmptyState>
      </>
    )

  const changeStatus = async (t: TableName, r: AnyRecord, next: RecordStatus) => {
    setBusy(r.id)
    try {
      await repo.setStatus(t, r.id, next, user)
      await reload()
      toast.success(`“${recordTitle(t, r, all).slice(0, 60)}” is now ${STATUS_LABEL[next].toLowerCase()}.`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'The status could not be changed.')
    } finally {
      setBusy(null)
    }
  }

  const actions = (t: TableName, r: AnyRecord) => (
    <div className="flex flex-wrap justify-end gap-1.5">
      <Button className="min-h-9 px-2.5 py-1" onClick={() => setEditing({ table: t, record: r })} aria-label={`Edit ${recordTitle(t, r, all)}`}>
        <Pencil aria-hidden className="size-3.5" /> Edit
      </Button>
      {r.status === 'draft' && (
        <Button className="min-h-9 px-2.5 py-1" disabled={busy === r.id} onClick={() => void changeStatus(t, r, 'in_review')}>
          Submit for review
        </Button>
      )}
      {isAdmin && r.status !== 'published' && (
        <Button variant="primary" className="min-h-9 px-2.5 py-1" disabled={busy === r.id} onClick={() => void changeStatus(t, r, 'published')}>
          <Check aria-hidden className="size-3.5" /> {r.status === 'archived' ? 'Restore and publish' : 'Approve and publish'}
        </Button>
      )}
      {isAdmin && r.status === 'in_review' && (
        <Button className="min-h-9 px-2.5 py-1" disabled={busy === r.id} onClick={() => void changeStatus(t, r, 'draft')}>
          Return to draft
        </Button>
      )}
      {isAdmin && r.status !== 'archived' && (
        <Button variant="danger" className="min-h-9 px-2.5 py-1" disabled={busy === r.id} onClick={() => void changeStatus(t, r, 'archived')}>
          Archive
        </Button>
      )}
    </div>
  )

  const tabs = [
    { id: 'review', label: 'Review queue', count: queue.length },
    { id: 'records', label: 'All records' },
    { id: 'import', label: 'Import a file' },
    { id: 'history', label: 'Revision history' },
    ...(isAdmin ? [{ id: 'users', label: 'Accounts and roles' }] : []),
  ]

  return (
    <>
      <PageHeader
        eyebrow="Admin & Curation"
        title="Curation workspace"
        lead="Add, edit, review, approve and archive records. Every change is written to the revision history."
        actions={
          <Button variant="primary" onClick={() => setEditing({ table, record: null })}>
            <Plus aria-hidden className="size-4" /> New {TABLE_LABEL[table].one.toLowerCase()}
          </Button>
        }
      />
      {mode === 'demo' && (
        <div className="mb-5">
          <Notice tone="gold" title="Demo mode">
            You are signed in as a sample {user.role}. Changes are stored in this browser only and can be reset from your account page.
          </Notice>
        </div>
      )}
      {error && (
        <div className="mb-5">
          <ErrorState title="Records could not be loaded" message={error} onRetry={() => void reload()} />
        </div>
      )}

      <Card className="mb-6">
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
          <Stat label="Awaiting review" value={inReview} hint="Submitted by curators" />
          <Stat label="Drafts" value={queue.length - inReview} />
          <Stat label="Published records" value={TABLE_ORDER.reduce((n, t) => n + (all[t] as AnyRecord[]).filter((r) => r.status === 'published').length, 0)} />
          <Stat
            label="Awaiting source check"
            value={TABLE_ORDER.reduce((n, t) => n + (all[t] as AnyRecord[]).filter((r) => r.status === 'published' && r.verification_status !== 'source_verified').length, 0)}
            hint="Published, not yet compared with the source"
          />
        </div>
      </Card>

      <Tabs label="Curation views" tabs={tabs} active={view} onChange={(v) => set({ view: v === 'review' ? '' : v })} />

      <TabPanel id="review" active={view}>
        {loading ? (
          <Loading />
        ) : queue.length === 0 ? (
          <EmptyState title="The review queue is empty">Drafts and records submitted for review appear here.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {queue.map(({ table: t, record: r }) => (
              <Card as="li" key={`${t}-${r.id}`} className="!p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <Inbox aria-hidden className="size-4 text-botanical" />
                      <Badge tone="gold">{TABLE_LABEL[t].one}</Badge>
                      <StatusBadge status={r.status} />
                      <VerificationBadge status={r.verification_status} />
                    </div>
                    <p className="text-sm font-medium text-ink">{recordTitle(t, r, all)}</p>
                    <p className="mt-0.5 font-mono text-xs text-muted">{r.id}</p>
                  </div>
                  {actions(t, r)}
                </div>
              </Card>
            ))}
          </ul>
        )}
        {!isAdmin && <p className="mt-4 text-sm text-subtle">Curators prepare and submit records. An administrator approves and publishes them.</p>}
      </TabPanel>

      <TabPanel id="records" active={view}>
        <Card className="mb-4" padded={false}>
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <SelectFilter label="Record type" value={table} onChange={(v) => set({ table: v || 'plants' })} options={TABLE_ORDER.filter((t) => t !== 'plants').map((t) => ({ value: t, label: TABLE_LABEL[t].many }))} allLabel="Plants" />
            <SelectFilter label="Workflow status" value={status} onChange={(v) => set({ status: v })} options={RECORD_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} allLabel="Any status" />
            <div className="sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-subtle">Search</span>
              <SearchInput value={q} onChange={(v) => set({ q: v })} label="Search records" placeholder="Identifier or title" />
            </div>
          </div>
        </Card>
        {loading ? (
          <Loading />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No record matches"
            action={
              <Button variant="primary" onClick={() => setEditing({ table, record: null })}>
                <Plus aria-hidden className="size-4" /> New {TABLE_LABEL[table].one.toLowerCase()}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-card border border-line bg-white">
            <table className="table-sci min-w-[52rem]">
              <caption className="sr-only">{TABLE_LABEL[table].many}</caption>
              <thead>
                <tr>
                  <th scope="col">{TABLE_LABEL[table].one}</th>
                  <th scope="col">Status</th>
                  <th scope="col">Verification</th>
                  <th scope="col">Reviewed</th>
                  <th scope="col" className="text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="max-w-md">
                      <p className="text-sm font-medium">{recordTitle(table, r, all)}</p>
                      <p className="font-mono text-xs text-muted">{r.id}</p>
                    </td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      <VerificationBadge status={r.verification_status} />
                    </td>
                    <td className="whitespace-nowrap">{formatDate(r.last_reviewed)}</td>
                    <td>{actions(table, r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-sm text-subtle">
          {rows.length} of {(all[table] as AnyRecord[]).length} {TABLE_LABEL[table].many.toLowerCase()}. Records are archived, never deleted, so the history stays intact.
        </p>
      </TabPanel>

      <TabPanel id="import" active={view}>
        <ImportPanel actor={user} />
      </TabPanel>

      <TabPanel id="history" active={view}>
        <RevisionHistory />
      </TabPanel>

      {isAdmin && (
        <TabPanel id="users" active={view}>
          <Accounts />
        </TabPanel>
      )}

      {editing && (
        <Modal title={editing.record ? `Edit ${TABLE_LABEL[editing.table].one.toLowerCase()}` : `New ${TABLE_LABEL[editing.table].one.toLowerCase()}`} onClose={() => setEditing(null)} wide>
          <RecordForm key={`${editing.table}-${editing.record?.id ?? 'new'}`} table={editing.table} record={editing.record} onDone={() => setEditing(null)} />
        </Modal>
      )}
    </>
  )
}

function changedFields(before: Record<string, unknown> | null, after: Record<string, unknown> | null): string[] {
  if (!before || !after) return []
  const skip = new Set(['updated_at', 'updated_by', 'created_at'])
  return Object.keys(after).filter((k) => !skip.has(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
}

function RevisionHistory() {
  const { all } = useData()
  // Reload whenever the dataset object changes, i.e. after every save.
  const state = useAsync(() => repo.revisions(100), [all])
  if (state.status === 'error') return <ErrorState title="The revision history could not be loaded" message={state.error} onRetry={state.retry} />
  if (state.status !== 'success') return <Loading label="Loading revision history" />
  if (state.data.length === 0)
    return <EmptyState title="No revision yet">Every insert, edit and status change is recorded here with the account that made it.</EmptyState>
  return (
    <div className="overflow-x-auto rounded-card border border-line bg-white">
      <table className="table-sci min-w-[48rem]">
        <caption className="sr-only">Revision history</caption>
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Account</th>
            <th scope="col">Record</th>
            <th scope="col">Action</th>
            <th scope="col">What changed</th>
          </tr>
        </thead>
        <tbody>
          {state.data.map((r) => {
            const fields = changedFields(r.before, r.after)
            const statusChange = r.before && r.after && r.before.status !== r.after.status ? `${String(r.before.status)} → ${String(r.after.status)}` : null
            return (
              <tr key={r.id}>
                <td className="whitespace-nowrap tabular-nums">
                  <History aria-hidden className="mr-1 inline size-3.5 text-muted" />
                  {new Date(r.created_at).toLocaleString()}
                </td>
                <td>{r.actor_email ?? 'System'}</td>
                <td>
                  <span className="text-xs text-subtle">{TABLE_LABEL[r.entity_type as TableName]?.one ?? r.entity_type}</span>
                  <p className="font-mono text-xs">{r.entity_id}</p>
                </td>
                <td>
                  <Badge tone={r.action === 'insert' ? 'green' : r.action === 'delete' ? 'danger' : 'neutral'}>{r.action === 'insert' ? 'Created' : r.action === 'delete' ? 'Deleted' : 'Edited'}</Badge>
                </td>
                <td className="text-sm">
                  {statusChange && <span className="mr-2 font-medium">Status: {statusChange}</span>}
                  {r.action === 'insert' ? 'New record' : fields.filter((f) => f !== 'status').join(', ') || (statusChange ? '' : 'No field changed')}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Accounts() {
  const { user, mode } = useAuth()
  const toast = useToast()
  const state = useAsync(() => repo.profiles(), [])
  const [busy, setBusy] = useState<string | null>(null)
  if (state.status === 'error') return <ErrorState title="Accounts could not be loaded" message={state.error} onRetry={state.retry} />
  if (state.status !== 'success') return <Loading label="Loading accounts" />
  const change = async (id: string, role: Role) => {
    if (!user) return
    setBusy(id)
    try {
      await repo.setRole(id, role, user)
      toast.success('Role updated.')
      state.retry()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'The role could not be changed.')
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      {mode === 'demo' && (
        <div className="mb-4">
          <Notice>These are the three built-in sample accounts. Roles can be changed once Supabase is connected.</Notice>
        </div>
      )}
      <div className="overflow-x-auto rounded-card border border-line bg-white">
        <table className="table-sci min-w-[36rem]">
          <caption className="sr-only">Accounts and roles</caption>
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Name</th>
              <th scope="col">Role</th>
            </tr>
          </thead>
          <tbody>
            {state.data.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.email} {p.id === user?.id && <Badge tone="green">You</Badge>}
                </td>
                <td>{p.full_name ?? 'Not given'}</td>
                <td>
                  <select
                    aria-label={`Role of ${p.email}`}
                    className="input max-w-44"
                    value={p.role}
                    disabled={mode === 'demo' || busy === p.id || p.id === user?.id}
                    onChange={(e) => void change(p.id, e.target.value as Role)}
                  >
                    <option value="viewer">Viewer</option>
                    <option value="curator">Curator</option>
                    <option value="admin">Administrator</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-sm text-subtle">
        <Users aria-hidden className="size-4" /> Viewers read published records. Curators draft and edit. Administrators publish, archive and assign roles. You cannot
        change your own role.
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-subtle">
        <RotateCcw aria-hidden className="size-4" /> Role checks are enforced in the database by row level security, not only in this interface.
      </p>
    </>
  )
}
