import { ExternalLink as ExternalIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { tr, trn } from '../lib/i18n'
import type { DbPaper, Plant, WcvpStatus } from '../lib/types'
import { Badge, Card, NotEstablished, SectionTitle } from './ui'

const WCVP_LABEL: Record<WcvpStatus, string> = {
  native: tr('Native in Uzbekistan'),
  introduced: tr('Introduced in Uzbekistan'),
  not_listed: tr('Uzbekistan not listed'),
  absent: tr('Marked absent in Uzbekistan'),
}
const PHASE: Record<string, string> = { EARLY_PHASE1: 'Early phase 1', PHASE1: 'Phase 1', PHASE2: 'Phase 2', PHASE3: 'Phase 3', PHASE4: 'Phase 4', NA: tr('Not applicable') }

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-botanical hover:text-forest">
      {children}
      <ExternalIcon aria-hidden className="size-3.5 shrink-0" />
    </a>
  )
}
const paperHref = (p: DbPaper) =>
  p.doi ? `https://doi.org/${p.doi}` : p.pmcid ? `https://europepmc.org/article/PMC/${p.pmcid}` : p.pmid ? `https://europepmc.org/article/MED/${p.pmid}` : null

function Paper({ p }: { p: DbPaper }) {
  const href = paperHref(p)
  const label = (
    <>
      {p.title ?? tr('Untitled')} <span className="text-subtle">{[p.journal, p.year].filter(Boolean).join(', ')}</span>
    </>
  )
  return href ? <Out href={href}>{label}</Out> : <span>{label}</span>
}

function Row({ label, source, children }: { label: string; source: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-line py-3 first:border-t-0 sm:grid-cols-[12rem_1fr] sm:gap-4">
      <dt>
        <span className="block text-sm font-semibold text-forest">{label}</span>
        <span className="block text-xs text-subtle">{source}</span>
      </dt>
      <dd className="min-w-0 text-sm text-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  )
}

/**
 * What public databases returned for a species. Every line names its source, and the panel
 * says plainly that none of it has been curated or counts as evidence of an effect.
 */
export function DatabasePanel({ plant }: { plant: Plant }) {
  const db = plant.db
  if (!db) return null
  const q = encodeURIComponent(`TITLE_ABS:"${plant.latin_name}"`)
  return (
    <Card>
      <SectionTitle hint={tr('Found automatically on {0}; not curated', db.built)}>{tr('What public databases hold')}</SectionTitle>
      <p className="mb-2 text-sm text-subtle">
        {tr('A count of papers or registered studies shows how much the species has been studied. It is not evidence that it works.')}
      </p>
      <dl>
        <Row label={tr('Range in Uzbekistan')} source={tr('World Checklist of Vascular Plants (Kew)')}>
          {db.wcvp ? <Badge tone={db.wcvp === 'native' ? 'green' : db.wcvp === 'introduced' ? 'info' : 'warn'}>{WCVP_LABEL[db.wcvp]}</Badge> : <NotEstablished />}
        </Row>
        <Row label={tr('Common names')} source={tr('Wikidata and GBIF; not checked by a curator')}>
          {Object.keys(db.names).length === 0 ? (
            <NotEstablished />
          ) : (
            <ul className="space-y-0.5">
              {(['uz', 'ru', 'en'] as const).map((l) =>
                db.names[l] ? (
                  <li key={l}>
                    <span className="text-subtle">{{ uz: tr('Uzbek'), ru: tr('Russian'), en: tr('English') }[l]}:</span> {db.names[l]!.name}{' '}
                    <span className="text-xs text-subtle">({db.names[l]!.source})</span>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </Row>
        <Row label={tr('Reported compounds')} source={tr('LOTUS natural products, held in Wikidata')}>
          {db.lotus && db.lotus.compounds > 0 ? (
            <>
              {trn('{0} compounds, with {1} references', db.lotus.compounds, db.lotus.references)}{' '}
              {db.wikidata && <Out href={`https://www.wikidata.org/wiki/${db.wikidata}`}>{tr('Open in Wikidata')}</Out>}
            </>
          ) : db.lotus ? (
            tr('No compound reported')
          ) : (
            <NotEstablished />
          )}
        </Row>
        <Row label={tr('Scientific papers')} source={tr('Europe PMC, name in title or abstract')}>
          {db.papers ? (
            <div className="space-y-1.5">
              <p>
                {trn('{0} papers', db.papers.total)}
                {db.papers.uzbekistan !== null && ` · ${tr('{0} also name Uzbekistan', db.papers.uzbekistan)}`}{' '}
                <Out href={`https://europepmc.org/search?query=${q}`}>{tr('Search Europe PMC')}</Out>
              </p>
              {db.papers.most_cited?.title && (
                <p>
                  <span className="text-subtle">{tr('Most cited:')}</span> <Paper p={db.papers.most_cited} />
                </p>
              )}
              {db.papers.oa_review?.title && (
                <p>
                  <span className="text-subtle">{tr('Most cited open-access review:')}</span> <Paper p={db.papers.oa_review} />
                </p>
              )}
            </div>
          ) : (
            <NotEstablished />
          )}
        </Row>
        <Row label={tr('Registered clinical studies')} source={tr('ClinicalTrials.gov, species named as an intervention')}>
          {db.trials ? (
            db.trials.total === 0 ? (
              tr('None registered')
            ) : (
              <div className="space-y-1">
                <p>
                  {trn('{0} studies', db.trials.total)}{' '}
                  <Out href={`https://clinicaltrials.gov/search?intr=${encodeURIComponent(`"${plant.latin_name}"`)}`}>{tr('Search ClinicalTrials.gov')}</Out>
                </p>
                <ul className="space-y-0.5">
                  {db.trials.studies.map((s) => (
                    <li key={s.nct}>
                      <Out href={`https://clinicaltrials.gov/study/${s.nct}`}>{s.nct}</Out> {s.title}{' '}
                      <span className="text-xs text-subtle">{[s.phase && (PHASE[s.phase] ?? s.phase), s.status?.toLowerCase().replace(/_/g, ' ')].filter(Boolean).join(' · ')}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-subtle">{tr('A registered study is not a result: the record may be planned, stopped or unpublished, and some test homeopathic preparations.')}</p>
              </div>
            )
          ) : (
            <NotEstablished />
          )}
        </Row>
      </dl>
      <p className="mt-2 border-t border-line pt-3 text-xs text-subtle">
        {tr('Searches use the accepted name only; papers that use a synonym are not counted.')}{' '}
        <Link to="/about" className="font-medium text-botanical">
          {tr('How these data are gathered')}
        </Link>
      </p>
    </Card>
  )
}
