import { BookOpen } from 'lucide-react'
import { Link } from 'react-router'
import { useData } from '../lib/data'
import { formatCitation, sourceLink } from '../lib/citation'
import { formatDate } from '../lib/labels'
import type { Source } from '../lib/types'
import { ExternalLink, NotEstablished, VerificationBadge } from './ui'
import { tr, trn } from '../lib/i18n'

/** Short "Author Year" label used for inline citations. */
export function shortCite(s: Source): string {
  if (s.source_type === 'database') return s.title.replace(/\s*\(.+\)$/, '').split(':')[0]
  const first = s.authors[0]?.split(' ')[0] ?? s.title.split(' ').slice(0, 3).join(' ')
  const etAl = s.authors.length > 2 ? ' et al.' : s.authors.length === 2 ? ` & ${s.authors[1].split(' ')[0]}` : ''
  return `${first}${etAl} ${s.year ?? ''}`.trim()
}

/** Inline citation chip: every scientific statement in the interface carries one. */
export function Cite({ id }: { id: string | null | undefined }) {
  const { index } = useData()
  if (!id) return <NotEstablished label={tr('Source not yet linked')} />
  const s = index.source.get(id)
  if (!s) return <NotEstablished label={tr('Source unavailable')} />
  return (
    <Link
      to={`/library?ref=${s.id}`}
      title={formatCitation(s)}
      className="inline-flex items-center gap-1 rounded-md bg-ivory-deep px-1.5 py-0.5 text-xs font-medium text-forest no-underline transition-colors hover:bg-gold-tint"
    >
      <BookOpen aria-hidden className="size-3 text-botanical" />
      {shortCite(s)}
    </Link>
  )
}

/** Full reference entry with DOI/PMID links, used in reference lists. */
export function ReferenceItem({ source, compact }: { source: Source; compact?: boolean }) {
  const href = sourceLink(source)
  return (
    <div className="text-sm [overflow-wrap:anywhere]">
      <p className="text-ink">{formatCitation(source)}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
        {source.doi && <ExternalLink href={`https://doi.org/${source.doi}`}>{tr('DOI')}</ExternalLink>}
        {source.pmid && <ExternalLink href={`https://pubmed.ncbi.nlm.nih.gov/${source.pmid}/`}>{trn('PMID {0}', source.pmid)}</ExternalLink>}
        {!source.doi && href && <ExternalLink href={href}>{tr('Source website')}</ExternalLink>}
        {!compact && <VerificationBadge status={source.verification_status} />}
        {!compact && source.metadata_verified_via && <span className="text-subtle">{trn('Metadata via {0}', source.metadata_verified_via)}</span>}
        {!compact && <span className="text-subtle">{trn('Reviewed {0}', formatDate(source.last_reviewed))}</span>}
      </div>
    </div>
  )
}
