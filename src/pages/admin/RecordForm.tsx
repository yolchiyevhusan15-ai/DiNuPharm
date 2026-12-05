import { Wand2 } from 'lucide-react'
import { useId, useMemo, useState, type FormEvent } from 'react'
import { Button, Notice, cx, useToast } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { useData } from '../../lib/data'
import { matchName } from '../../lib/external/gbif'
import { crossrefByDoi } from '../../lib/external/literature'
import { compoundByCid, compoundByName } from '../../lib/external/pubchem'
import { STATUS_LABEL, VERIFICATION_HELP, VERIFICATION_LABEL } from '../../lib/labels'
import { repo } from '../../lib/repo'
import { RECORD_STATUSES, TABLES, VERIFICATION_STATUSES, type AnyRecord, type TableName } from '../../lib/types'
import { FIELDS, TABLE_LABEL, proposeId, type Field } from './fields'

type Values = Record<string, string | boolean>

function toValues(table: TableName, record: AnyRecord | null): Values {
  const v: Values = {}
  const rec = (record ?? {}) as Record<string, unknown>
  for (const f of FIELDS[table]) {
    const raw = rec[f.name]
    if (f.type === 'checkbox') v[f.name] = Boolean(raw)
    else if (f.type === 'list') v[f.name] = Array.isArray(raw) ? raw.join('\n') : ''
    else v[f.name] = raw === null || raw === undefined ? '' : String(raw)
  }
  v.id = record?.id ?? ''
  v.status = record?.status ?? 'draft'
  v.verification_status = record?.verification_status ?? 'unverified'
  v.last_reviewed = record?.last_reviewed ?? new Date().toISOString().slice(0, 10)
  if (!record) {
    if (table === 'claims') Object.assign(v, { subject_type: 'plant', domain: 'pharmacology' })
    if (table === 'adme_records') v.data_type = 'experimental'
    if (table === 'plants') v.origin_status = 'uncertain'
    if (table === 'research_questions') v.origin = 'curator'
    if (table === 'sources') v.source_type = 'journal_article'
  }
  return v
}

export function RecordForm({ table, record, onDone }: { table: TableName; record: AnyRecord | null; onDone: () => void }) {
  const { user } = useAuth()
  const { all, reload } = useData()
  const toast = useToast()
  const uid = useId()
  const [values, setValues] = useState<Values>(() => toValues(table, record))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [filling, setFilling] = useState(false)
  const isAdmin = user?.role === 'admin'
  const isNew = record === null
  const set = (name: string, value: string | boolean) => setValues((v) => ({ ...v, [name]: value }))

  const refOptions = useMemo(
    () => ({
      sources: [...all.sources].sort((a, b) => a.id.localeCompare(b.id)).map((s) => ({ value: s.id, label: `${s.id} — ${s.title.slice(0, 70)}` })),
      plants: [...all.plants].sort((a, b) => a.latin_name.localeCompare(b.latin_name)).map((p) => ({ value: p.id, label: p.latin_name })),
      compounds: [...all.compounds].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.id, label: c.name })),
    }),
    [all],
  )

  const fields = FIELDS[table].filter((f) => {
    if (table === 'claims' && f.name === 'plant_id') return values.subject_type === 'plant'
    if (table === 'claims' && f.name === 'compound_id') return values.subject_type === 'compound'
    return true
  })

  const autofill = async () => {
    setFilling(true)
    try {
      if (table === 'sources') {
        const doi = String(values.doi).trim().replace(/^https?:\/\/(dx\.)?doi\.org\//, '')
        if (!doi) throw new Error('Enter a DOI first.')
        const a = await crossrefByDoi(doi)
        setValues((v) => ({
          ...v,
          doi,
          title: a.title || v.title,
          authors: a.authors.join('\n') || v.authors,
          journal: a.journal ?? v.journal,
          year: a.year != null ? String(a.year) : v.year,
          publication_date: a.publicationDate ?? v.publication_date,
          volume: a.volume ?? v.volume,
          issue: a.issue ?? v.issue,
          pages: a.pages ?? v.pages,
          metadata_verified_via: 'Crossref',
        }))
        toast.success('Bibliographic metadata filled from Crossref. Check it before saving.')
      } else if (table === 'plants') {
        const name = String(values.latin_name).trim()
        if (!name) throw new Error('Enter the Latin name first.')
        const m = await matchName(name)
        if (!m.usageKey || m.matchType === 'NONE') throw new Error('GBIF found no match for this name.')
        setValues((v) => ({
          ...v,
          family: m.family ?? v.family,
          genus: m.genus ?? v.genus,
          plant_order: m.order ?? v.plant_order,
          plant_class: m.class ?? v.plant_class,
          gbif_key: String(m.usageKey),
        }))
        toast.success(`GBIF match: ${m.scientificName ?? name} (${(m.status ?? 'status unknown').toLowerCase()}, ${(m.matchType ?? '').toLowerCase()} match).`)
      } else if (table === 'compounds') {
        const cid = Number(values.pubchem_cid)
        const name = String(values.name).trim()
        if (!cid && !name) throw new Error('Enter a PubChem CID or a name first.')
        const c = cid ? await compoundByCid(cid) : await compoundByName(name)
        setValues((v) => ({
          ...v,
          name: v.name || c.title || '',
          pubchem_cid: String(c.cid),
          formula: c.formula ?? v.formula,
          molecular_weight: c.molecularWeight != null ? String(c.molecularWeight) : v.molecular_weight,
          inchikey: c.inchikey ?? v.inchikey,
        }))
        toast.success(`Identifiers filled from PubChem CID ${c.cid}${c.title ? ` (${c.title})` : ''}. Confirm it is the intended compound.`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'The lookup failed.')
    } finally {
      setFilling(false)
    }
  }
  const autofillLabel = table === 'sources' ? 'Fill from Crossref' : table === 'plants' ? 'Match in GBIF' : table === 'compounds' ? 'Fill from PubChem' : null

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    const candidate: Record<string, unknown> = { ...values }
    if (isNew && !String(values.id).trim()) candidate.id = proposeId(table, values)
    const parsed = TABLES[table].safeParse(candidate)
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        next[key] ??= issue.message
      }
      setErrors(next)
      toast.error('Please correct the highlighted fields.')
      const first = document.getElementById(`${uid}-${Object.keys(next)[0]}`)
      first?.focus()
      return
    }
    const rec = parsed.data as AnyRecord
    if (isNew && (all[table] as AnyRecord[]).some((r) => r.id === rec.id)) {
      setErrors({ id: 'A record with this identifier already exists.' })
      toast.error('A record with this identifier already exists.')
      return
    }
    if (table === 'sources') {
      const s = rec as { doi: string | null; pmid: string | null; url: string | null }
      if (!s.doi && !s.pmid && !s.url) {
        setErrors({ url: 'Give a DOI, a PMID or a URL so the source can be checked.' })
        toast.error('A reference needs a DOI, a PMID or a URL.')
        return
      }
    }
    setErrors({})
    setSaving(true)
    try {
      const saved = await repo.save(table, rec, user)
      await reload()
      toast.success(
        saved.status !== rec.status && saved.status === 'in_review'
          ? 'Saved. The record was sent for administrator review before it is published again.'
          : `${TABLE_LABEL[table].one} saved as ${STATUS_LABEL[saved.status].toLowerCase()}.`,
      )
      onDone()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The record could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const statusOptions = RECORD_STATUSES.filter((s) => isAdmin || s === 'draft' || s === 'in_review' || s === values.status)

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {!isNew && record?.status === 'published' && !isAdmin && (
        <Notice tone="gold">This record is published. Your changes will be sent for administrator review before they appear publicly.</Notice>
      )}
      {autofillLabel && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-ivory/60 px-4 py-3">
          <Button onClick={() => void autofill()} disabled={filling}>
            <Wand2 aria-hidden className="size-4" /> {filling ? 'Looking up…' : autofillLabel}
          </Button>
          <p className="min-w-0 flex-1 text-xs text-subtle">
            {table === 'sources'
              ? 'Reads title, authors, journal and year for the DOI from the Crossref API.'
              : table === 'plants'
                ? 'Matches the Latin name against the GBIF backbone and fills family, order, class and taxon key. Origin status is never filled automatically.'
                : 'Reads formula, molecular weight and InChIKey from PubChem by CID, or by name when no CID is given.'}
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <FieldInput
            key={f.name}
            id={`${uid}-${f.name}`}
            field={f}
            value={values[f.name]}
            error={errors[f.name]}
            onChange={(v) => set(f.name, v)}
            options={f.type === 'ref' && f.ref ? refOptions[f.ref] : f.options}
            suggestions={f.suggest ? [...new Set(f.suggest(all).filter(Boolean))].sort() : undefined}
          />
        ))}
      </div>

      <fieldset className="rounded-xl border border-line p-4">
        <legend className="px-1 text-sm font-semibold text-forest">Provenance and workflow</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldInput
            id={`${uid}-id`}
            field={{ name: 'id', label: 'Identifier', help: isNew ? 'Leave empty to generate one. Lowercase letters, digits and hyphens.' : 'Identifiers cannot be changed after creation.' }}
            value={values.id}
            error={errors.id}
            onChange={(v) => set('id', v)}
            disabled={!isNew}
          />
          <FieldInput
            id={`${uid}-status`}
            field={{ name: 'status', label: 'Workflow status', type: 'select', required: true, help: isAdmin ? undefined : 'Only an administrator can publish or archive.' }}
            value={values.status}
            error={errors.status}
            onChange={(v) => set('status', v)}
            options={statusOptions.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
          />
          <FieldInput
            id={`${uid}-verification_status`}
            field={{
              name: 'verification_status',
              label: 'Source verification',
              type: 'select',
              required: true,
              help: VERIFICATION_HELP[(values.verification_status as keyof typeof VERIFICATION_HELP) ?? 'unverified'],
            }}
            value={values.verification_status}
            error={errors.verification_status}
            onChange={(v) => set('verification_status', v)}
            options={VERIFICATION_STATUSES.map((s) => ({ value: s, label: VERIFICATION_LABEL[s] }))}
          />
          <FieldInput id={`${uid}-last_reviewed`} field={{ name: 'last_reviewed', label: 'Last reviewed', type: 'date' }} value={values.last_reviewed} error={errors.last_reviewed} onChange={(v) => set('last_reviewed', v)} />
        </div>
      </fieldset>

      <div className="sticky bottom-0 -mx-5 -mb-5 flex justify-end gap-2 border-t border-line bg-white px-5 py-3">
        <Button onClick={onDone} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? 'Saving…' : isNew ? `Create ${TABLE_LABEL[table].one.toLowerCase()}` : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}

function FieldInput({
  id,
  field,
  value,
  error,
  onChange,
  options,
  suggestions,
  disabled,
}: {
  id: string
  field: Field
  value: string | boolean
  error?: string
  onChange: (v: string | boolean) => void
  options?: { value: string; label: string }[]
  suggestions?: string[]
  disabled?: boolean
}) {
  const describedBy = [field.help ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined
  const common = { id, disabled, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy, 'aria-required': field.required || undefined }
  const inputClass = cx('input', error && '!border-danger')
  const type = field.type ?? 'text'
  if (type === 'checkbox')
    return (
      <div className={cx('flex items-center gap-2 self-end pb-2', field.wide && 'sm:col-span-2')}>
        <input type="checkbox" {...common} checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-[#173F32]" />
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {field.label}
        </label>
      </div>
    )
  return (
    <div className={cx('min-w-0', (field.wide || type === 'textarea') && 'sm:col-span-2')}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">
        {field.label}
        {field.required ? <span className="text-danger"> *</span> : <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {type === 'textarea' || type === 'list' ? (
        <textarea {...common} rows={type === 'list' ? 2 : 3} value={String(value)} onChange={(e) => onChange(e.target.value)} className={cx(inputClass, 'min-h-20 py-2')} />
      ) : type === 'select' || type === 'ref' ? (
        <select {...common} value={String(value)} onChange={(e) => onChange(e.target.value)} className={inputClass}>
          <option value="">{field.required ? 'Choose…' : 'None'}</option>
          {(options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <>
          <input
            {...common}
            type={type === 'date' ? 'date' : 'text'}
            inputMode={type === 'number' ? 'decimal' : undefined}
            list={suggestions ? `${id}-list` : undefined}
            value={String(value)}
            onChange={(e) => onChange(e.target.value)}
            className={inputClass}
          />
          {suggestions && (
            <datalist id={`${id}-list`}>
              {suggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          )}
        </>
      )}
      {type === 'list' && !field.help && <p className="mt-1 text-xs text-subtle">One per line.</p>}
      {field.help && (
        <p id={`${id}-help`} className="mt-1 text-xs text-subtle">
          {field.help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
