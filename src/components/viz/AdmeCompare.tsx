import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useData } from '../../lib/data'
import { tr, trd, trn } from '../../lib/i18n'
import type { AdmeRecord } from '../../lib/types'
import { shortCite } from '../Cite'
import { NotEstablished } from '../ui'

interface Group {
  parameter: string
  unit: string
  rows: Row[]
}

interface Row {
  key: string
  label: ReactNode
  text: string
  value: number
}

/** A value is plotted only when it is one plain number; ranges and qualified values stay in the table. */
export function plainNumber(value: string | null): number | null {
  if (!value) return null
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*$/.exec(value)
  return m ? Number(m[1].replace(',', '.')) : null
}

export const speciesOf = (r: AdmeRecord): string[] =>
  (r.species ?? '')
    .split(';')
    .map((s: string) => s.trim().toLowerCase())
    .filter(Boolean)

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

/** One series, one hue: bar length is the only encoding, and every value is written out. */
function Bars({ rows, unit, label }: { rows: Row[]; unit?: string; label: string }) {
  const max = Math.max(1e-9, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-2" aria-label={label}>
      {rows.map((r) => {
        const shown = `${r.value}${unit ? ` ${unit}` : ''}`
        return (
          <li key={r.key} title={`${r.text}: ${shown}`} className="grid grid-cols-[minmax(6.5rem,11rem)_1fr_auto] items-center gap-3 rounded-md px-1 py-0.5 text-sm hover:bg-ivory">
            <span className="min-w-0 truncate text-ink">{r.label}</span>
            <span className="h-2 rounded-full bg-ivory-deep">
              <span className="block h-2 rounded-full bg-botanical" style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 4 : 0 }} />
            </span>
            <span className="text-right text-subtle tabular-nums">{shown}</span>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Study comparison for the PhytoADME explorer. Everything is counted or read from the
 * sourced records passed in. Numeric values are compared only when at least two records
 * report the same parameter in the same unit; otherwise the gap is stated.
 */
export function AdmeCompare({ records }: { records: AdmeRecord[] }) {
  const { index } = useData()

  const bySpecies = new Map<string, number>()
  for (const r of records) {
    const list = speciesOf(r)
    for (const s of list.length ? list : ['']) bySpecies.set(s, (bySpecies.get(s) ?? 0) + 1)
  }
  const speciesRows: Row[] = [...bySpecies]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([s, n]) => {
      const text = s ? tr(capital(s)) : tr('Species not stated')
      return { key: s || '-', label: text, text, value: n }
    })

  const TYPES: [AdmeRecord['data_type'], string][] = [
    ['experimental', tr('Experimental')],
    ['review_summary', tr('Review summary')],
    ['predicted', tr('Predicted (in silico)')],
  ]
  const typeRows: Row[] = TYPES.map(([id, text]) => ({ key: id, label: text, text, value: records.filter((r) => r.data_type === id).length }))

  const groups = new Map<string, Group>()
  for (const r of records) {
    const n = plainNumber(r.value)
    if (n === null || !r.unit) continue
    const id = `${r.parameter.toLowerCase()}|${r.unit}`
    const name = index.compound.get(r.compound_id)?.name ?? r.compound_id
    const source = index.source.get(r.source_id)
    const context = [r.species, r.route, source ? shortCite(source) : null].filter(Boolean).join(' · ')
    const group: Group = groups.get(id) ?? { parameter: r.parameter, unit: r.unit, rows: [] }
    group.rows.push({
      key: r.id,
      text: `${name} (${context})`,
      label: (
        <span title={context}>
          <Link to={`/compounds/${r.compound_id}`} className="font-medium text-botanical hover:text-forest">
            {name}
          </Link>
          {speciesOf(r).length > 0 && <span className="text-subtle"> · {speciesOf(r).map((x) => tr(capital(x))).join(', ')}</span>}
        </span>
      ),
      value: n,
    })
    groups.set(id, group)
  }
  const comparable = [...groups.values()].filter((g) => g.rows.length >= 2)

  return (
    <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
      <div>
        <h3 className="text-sm font-semibold">{tr('Records by study population')}</h3>
        <p className="mb-3 text-xs text-subtle">{tr('A record that covers two species is counted under each.')}</p>
        <Bars rows={speciesRows} label={tr('Records by study population')} />
      </div>
      <div>
        <h3 className="text-sm font-semibold">{tr('Records by data type')}</h3>
        <p className="mb-3 text-xs text-subtle">{tr('Predicted values are never mixed with experimental results.')}</p>
        <Bars rows={typeRows} label={tr('Records by data type')} />
      </div>
      <div className="lg:col-span-2">
        <h3 className="text-sm font-semibold">{tr('Reported values for the same parameter')}</h3>
        {comparable.length === 0 ? (
          <p className="mt-2 text-sm text-subtle">
            <NotEstablished />{' '}
            {tr('No two of these records report the same numeric parameter in the same unit, so no value comparison can be drawn.')}
          </p>
        ) : (
          <div className="mt-3 grid gap-6 lg:grid-cols-2">
            {comparable.map((g) => (
              <div key={`${trd(g.parameter)}|${g.unit}`}>
                <p className="mb-2 text-sm font-medium text-ink">{trn('{0} ({1})', trd(g.parameter), g.unit)}</p>
                <Bars rows={g.rows} unit={g.unit} label={`${trd(g.parameter)} (${g.unit})`} />
              </div>
            ))}
            <p className="text-xs text-subtle lg:col-span-2">
              {tr('Values come from different studies, species, doses and formulations. Read each source before comparing them.')}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
