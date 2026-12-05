import type { Source } from './types'

const year = (s: Source) => (s.year ? String(s.year) : 'n.d.')

function authorList(authors: string[], max = 6): string {
  if (authors.length === 0) return ''
  if (authors.length <= max) return authors.join(', ')
  return `${authors.slice(0, max).join(', ')}, et al.`
}

/** Vancouver-style reference string. */
export function formatCitation(s: Source): string {
  const parts: string[] = []
  const a = authorList(s.authors)
  if (a) parts.push(a.endsWith('.') ? a : `${a}.`)
  parts.push(`${s.title.replace(/\.$/, '')}.`)
  if (s.journal) {
    let j = `${s.journal}. ${year(s)}`
    if (s.volume) j += `;${s.volume}`
    if (s.issue) j += `(${s.issue})`
    if (s.pages) j += `:${s.pages}`
    parts.push(`${j}.`)
  } else if (s.year) parts.push(`${s.year}.`)
  if (s.doi) parts.push(`doi:${s.doi}`)
  else if (s.url) parts.push(s.url)
  if (s.accessed_date && !s.doi) parts.push(`(accessed ${s.accessed_date})`)
  return parts.join(' ')
}

const bibEscape = (v: string) => v.replace(/([{}%&#_$])/g, '\\$1')

function bibAuthor(name: string): string {
  // "Linde K" → "Linde, K"; institutional names are wrapped in braces.
  const m = /^(.+?)\s+([A-Z][A-Za-z]{0,3}(?:\s[A-Z][a-z]?)?)$/.exec(name)
  return m ? `${m[1]}, ${m[2]}` : `{${name}}`
}

export function toBibTeX(s: Source): string {
  const type = s.journal ? 'article' : 'misc'
  const fields: [string, string | null][] = [
    ['author', s.authors.length ? s.authors.map(bibAuthor).join(' and ') : null],
    ['title', `{${s.title}}`],
    ['journal', s.journal],
    ['year', s.year ? String(s.year) : null],
    ['volume', s.volume],
    ['number', s.issue],
    ['pages', s.pages ? s.pages.replace(/-/g, '--') : null],
    ['doi', s.doi],
    ['pmid', s.pmid],
    ['url', s.url],
    ['urldate', s.accessed_date],
  ]
  const body = fields
    .filter((f): f is [string, string] => Boolean(f[1]))
    .map(([k, v]) => `  ${k} = {${k === 'title' ? v.slice(1, -1) && `{${bibEscape(v.slice(1, -1))}}` : bibEscape(v)}}`)
    .join(',\n')
  return `@${type}{${s.id.replace(/[^a-z0-9]/gi, '')},\n${body}\n}`
}

const RIS_TYPE: Record<Source['source_type'], string> = {
  journal_article: 'JOUR',
  review: 'JOUR',
  systematic_review: 'JOUR',
  clinical_trial: 'JOUR',
  case_report: 'JOUR',
  database: 'DBASE',
  book: 'BOOK',
  official: 'GOVDOC',
}

export function toRIS(s: Source): string {
  const lines: string[] = [`TY  - ${RIS_TYPE[s.source_type]}`]
  for (const a of s.authors) lines.push(`AU  - ${a}`)
  lines.push(`TI  - ${s.title}`)
  if (s.journal) lines.push(`JO  - ${s.journal}`)
  if (s.year) lines.push(`PY  - ${s.year}`)
  if (s.volume) lines.push(`VL  - ${s.volume}`)
  if (s.issue) lines.push(`IS  - ${s.issue}`)
  if (s.pages) {
    const [sp, ep] = s.pages.split('-')
    lines.push(`SP  - ${sp}`)
    if (ep) lines.push(`EP  - ${ep}`)
  }
  if (s.doi) lines.push(`DO  - ${s.doi}`)
  if (s.pmid) lines.push(`AN  - ${s.pmid}`)
  if (s.url) lines.push(`UR  - ${s.url}`)
  for (const k of s.keywords) lines.push(`KW  - ${k}`)
  lines.push('ER  - ')
  return lines.join('\n')
}

export type ExportFormat = 'bibtex' | 'ris' | 'text'

export function exportSources(list: Source[], format: ExportFormat): { content: string; filename: string; mime: string } {
  if (format === 'bibtex')
    return { content: list.map(toBibTeX).join('\n\n') + '\n', filename: 'dinupharm-references.bib', mime: 'application/x-bibtex' }
  if (format === 'ris')
    return { content: list.map(toRIS).join('\n\n') + '\n', filename: 'dinupharm-references.ris', mime: 'application/x-research-info-systems' }
  return { content: list.map(formatCitation).join('\n\n') + '\n', filename: 'dinupharm-references.txt', mime: 'text/plain' }
}

export function download(content: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function sourceLink(s: Source): string | null {
  if (s.doi) return `https://doi.org/${s.doi}`
  if (s.url) return s.url
  if (s.pmid) return `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/`
  return null
}
