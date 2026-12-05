import { BookOpen, FlaskConical, Leaf, Search } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useData } from '../../lib/data'
import { useDebounced, useDismiss } from '../../lib/hooks'
import type { Dataset } from '../../lib/types'
import { cx } from '../ui'
import { tr, trn } from '../../lib/i18n'

export interface Suggestion {
  kind: 'plant' | 'compound' | 'reference'
  id: string
  title: string
  subtitle: string
  latin?: boolean
  to: string
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ʻʼ’`']/g, '')

/** Ranks records across plants, compounds and references for the global search box. */
export function searchAll(data: Dataset, query: string, limit = 8): Suggestion[] {
  const q = norm(query.trim())
  if (q.length < 2) return []
  const scored: { s: Suggestion; score: number }[] = []
  const score = (fields: (string | null | undefined)[]) => {
    let best = 0
    fields.forEach((f, i) => {
      if (!f) return
      const n = norm(f)
      const at = n.indexOf(q)
      if (at < 0) return
      const value = (at === 0 ? 100 : n.split(/\s+/).some((w) => w.startsWith(q)) ? 70 : 40) - i * 3
      if (value > best) best = value
    })
    return best
  }
  for (const p of data.plants) {
    const sc = score([p.latin_name, p.uz_name, p.ru_name, p.en_name, p.family, ...p.synonyms])
    if (sc)
      scored.push({
        score: sc + 5,
        s: { kind: 'plant', id: p.id, title: p.latin_name, latin: true, subtitle: [p.uz_name, p.ru_name, p.en_name].filter(Boolean).join(' · '), to: `/plants/${p.id}` },
      })
  }
  for (const c of data.compounds) {
    const sc = score([c.name, ...c.synonyms, c.formula, c.compound_class, c.subclass])
    if (sc)
      scored.push({
        score: sc + 3,
        s: { kind: 'compound', id: c.id, title: c.name, subtitle: [c.compound_class, c.formula].filter(Boolean).join(' · '), to: `/compounds/${c.id}` },
      })
  }
  for (const r of data.sources) {
    const sc = score([r.title, r.doi, r.pmid, r.authors.join(' '), r.journal, r.keywords.join(' ')])
    if (sc)
      scored.push({
        score: sc,
        s: { kind: 'reference', id: r.id, title: r.title, subtitle: [r.authors[0], r.journal, r.year].filter(Boolean).join(' · '), to: `/library?ref=${r.id}` },
      })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.s)
}

const ICON = { plant: Leaf, compound: FlaskConical, reference: BookOpen }
const KIND = { plant: tr('Plant'), compound: tr('Compound'), reference: tr('Reference') }

export function GlobalSearch({ size = 'md', autoFocus }: { size?: 'md' | 'lg'; autoFocus?: boolean }) {
  const { data } = useData()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const debounced = useDebounced(query, 120)
  const results = useMemo(() => searchAll(data, debounced), [data, debounced])
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const boxRef = useDismiss(open, () => setOpen(false))

  useEffect(() => setCursor(0), [debounced])

  const go = (s: Suggestion) => {
    setOpen(false)
    setQuery('')
    inputRef.current?.blur()
    navigate(s.to)
  }

  const showPanel = open && query.trim().length >= 2

  return (
    <div ref={boxRef} className="relative w-full">
      <Search aria-hidden className={cx('pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted', size === 'lg' ? 'left-4 size-5' : 'left-3 size-4')} />
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label={tr('Search plants, compounds and references')}
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showPanel && results[cursor] ? `${listId}-${cursor}` : undefined}
        autoFocus={autoFocus}
        value={query}
        placeholder={size === 'lg' ? tr('Search by Latin, Uzbek or Russian name, compound, DOI…') : tr('Search plants, compounds, DOI…')}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
            setCursor((c) => Math.min(c + 1, Math.max(results.length - 1, 0)))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setCursor((c) => Math.max(c - 1, 0))
          } else if (e.key === 'Enter') {
            if (showPanel && results[cursor]) go(results[cursor])
            else if (query.trim()) {
              setOpen(false)
              navigate(`/plants?q=${encodeURIComponent(query.trim())}`)
            }
          } else if (e.key === 'Escape') setOpen(false)
        }}
        className={cx('input', size === 'lg' ? 'min-h-14 rounded-xl pl-12 text-base shadow-card' : 'pl-9')}
      />
      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 animate-fade-in overflow-hidden rounded-xl border border-line bg-white shadow-pop">
          {results.length === 0 ? (
            <p className="px-4 py-4 text-sm text-subtle">
              {trn('No plant, compound or reference matches “{0}”. Try a Latin name, a compound name or a DOI.', query.trim())}
            </p>
          ) : (
            <ul id={listId} role="listbox" aria-label={tr('Search suggestions')} className="max-h-[60dvh] overflow-y-auto py-1">
              {results.map((s, i) => {
                const Icon = ICON[s.kind]
                return (
                  <li key={`${s.kind}-${s.id}`} id={`${listId}-${i}`} role="option" aria-selected={i === cursor}>
                    <button
                      type="button"
                      onMouseEnter={() => setCursor(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => go(s)}
                      className={cx('flex w-full items-center gap-3 px-4 py-2.5 text-left', i === cursor && 'bg-botanical-tint/60')}
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-ivory-deep text-botanical">
                        <Icon aria-hidden className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cx('block truncate text-sm font-semibold text-forest', s.latin && 'latin')}>{s.title}</span>
                        <span className="block truncate text-xs text-subtle">{s.subtitle}</span>
                      </span>
                      <span className="shrink-0 text-[0.7rem] font-semibold tracking-wide text-muted uppercase">{KIND[s.kind]}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
