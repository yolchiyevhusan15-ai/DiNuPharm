import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Badge, Card, EvidenceBadge, ExternalLink, NotEstablished, Notice, PageHeader, SectionTitle, VerificationBadge } from '../components/ui'
import { BRAND } from '../config/brand'
import { INTEGRATIONS, MATRIX_CHECKED } from '../data/integrations'
import { useAuth } from '../lib/auth'
import { EVIDENCE_HELP, ORIGIN_LABEL, VERIFICATION_HELP, formatDate } from '../lib/labels'
import { EVIDENCE_LEVELS, ORIGIN_STATUSES, VERIFICATION_STATUSES } from '../lib/types'
import { tr, trd, trn } from '../lib/i18n'

const MODE = { live: { label: tr('Live API'), tone: 'green' }, curated: { label: tr('Curated by hand'), tone: 'gold' }, link: { label: tr('Link only'), tone: 'neutral' } } as const

const ORIGIN_HELP: Record<string, string> = {
  native: tr('A taxonomic source states that the species occurs naturally in Uzbekistan.'),
  endemic: tr('Native, and found nowhere outside the stated area.'),
  cultivated: tr('Grown by people; not known to maintain itself in the wild.'),
  introduced: tr('Brought by people and now growing outside cultivation.'),
  uncertain: tr('No source confirming the status has been recorded. This is the default for new plants.'),
}

export default function About() {
  const { hash } = useLocation()
  const { mode } = useAuth()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <div className="space-y-8">
      <PageHeader eyebrow={tr('About · Methodology · Data sources')} title={tr('How {0} works', BRAND.name)} lead={BRAND.description} />

      <Notice tone="warn" title={tr('What this platform is not')}>
        {trn('{0} is a research reference under construction. It has not been scientifically or clinically validated, it is not medical advice, and it must not be used to choose a treatment. Records can be incomplete or wrong; every one links to its source so you can check it.', BRAND.name)}
      </Notice>

      <section id="principles" className="scroll-mt-24">
        <SectionTitle>{tr('Four rules behind every record')}</SectionTitle>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            [tr('Every claim has a source'), tr('A statement cannot be saved without a reference that has a DOI, PMID or URL. Bibliographic metadata is checked against Crossref or PubMed.')],
            [tr('Nothing is invented'), tr('No plant, location, concentration, clinical outcome or pharmacokinetic value is entered unless it was read in a source. Predicted values are labelled as predictions.')],
            [tr('Gaps stay visible'), tr('Where information is missing the interface says “Not yet established” instead of leaving the field out.')],
            [tr('Evidence categories are kept apart'), tr('Traditional use, in-vitro work, animal studies and human studies are never merged into one statement of effect.')],
          ].map(([t, d]) => (
            <Card key={t}>
              <p className="font-display font-semibold text-forest">{t}</p>
              <p className="mt-1 text-sm text-ink">{d}</p>
            </Card>
          ))}
        </div>
      </section>

      <section id="evidence" className="scroll-mt-24">
        <SectionTitle hint={tr('Shown as a label on every finding')}>{tr('Evidence categories')}</SectionTitle>
        <Card>
          <dl className="divide-y divide-line">
            {EVIDENCE_LEVELS.map((l) => (
              <div key={l} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[13rem_1fr] sm:gap-4">
                <dt>
                  <EvidenceBadge level={l} />
                </dt>
                <dd className="text-sm text-ink">{EVIDENCE_HELP[l]}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </section>

      <section id="verification" className="scroll-mt-24">
        <SectionTitle hint={tr('How far a record has been checked')}>{tr('Verification status')}</SectionTitle>
        <Card>
          <dl className="divide-y divide-line">
            {VERIFICATION_STATUSES.map((v) => (
              <div key={v} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[13rem_1fr] sm:gap-4">
                <dt>
                  <VerificationBadge status={v} />
                </dt>
                <dd className="text-sm text-ink">{VERIFICATION_HELP[v]}</dd>
              </div>
            ))}
            <div className="grid gap-1 py-3 last:pb-0 sm:grid-cols-[13rem_1fr] sm:gap-4">
              <dt>
                <NotEstablished />
              </dt>
              <dd className="text-sm text-ink">{tr('No sourced value has been entered. It does not mean that no study exists.')}</dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-line pt-3 text-sm text-subtle">
            {tr('Most findings in the starting dataset are “Citation verified”: the reference was confirmed with Crossref, and the statement is a curator summary that still has to be compared with the full text. Numeric pharmacokinetic values are entered only where the abstract of the cited paper states them; no compound concentration has been entered yet.')}
          </p>
        </Card>
      </section>

      <section id="origin" className="scroll-mt-24">
        <SectionTitle hint={tr('Growing in Uzbekistan is not the same as being native to Uzbekistan')}>{tr('Native, cultivated, introduced, uncertain')}</SectionTitle>
        <Card>
          <dl className="divide-y divide-line">
            {ORIGIN_STATUSES.map((o) => (
              <div key={o} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[13rem_1fr] sm:gap-4">
                <dt className="text-sm font-semibold text-forest">{ORIGIN_LABEL[o]}</dt>
                <dd className="text-sm text-ink">{ORIGIN_HELP[o]}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 border-t border-line pt-3 text-sm text-subtle">
            {tr('The status is recorded per species from a taxonomic source (currently Plants of the World Online) and is never inferred from occurrence records. FloraCA and the Flora of Uzbekistan will take priority once permission to use them is in place.')}
          </p>
        </Card>
      </section>

      <section id="sources" className="scroll-mt-24">
        <SectionTitle hint={tr('Access terms as checked on {0}. Official APIs or permitted downloads are used; websites are not scraped.', formatDate(MATRIX_CHECKED))}>
          {tr('Data sources and how they are integrated')}
        </SectionTitle>
        <div className="overflow-x-auto rounded-card border border-line bg-white">
          <table className="table-sci min-w-[70rem]">
            <caption className="sr-only">{tr('Source integration matrix')}</caption>
            <thead>
              <tr>
                <th scope="col">{tr('Source')}</th>
                <th scope="col">{tr('Used as')}</th>
                <th scope="col">{tr('Access')}</th>
                <th scope="col">{tr('Authentication')}</th>
                <th scope="col">{tr('Licence and attribution')}</th>
                <th scope="col">{tr('Limits and safeguards')}</th>
                <th scope="col">{tr('Platform modules')}</th>
              </tr>
            </thead>
            <tbody>
              {INTEGRATIONS.map((s) => (
                <tr key={s.source}>
                  <th scope="row" className="text-left align-top">
                    <ExternalLink href={s.url}>{s.source}</ExternalLink>
                    <p className="mt-0.5 max-w-44 text-xs font-normal text-subtle">{trd(s.provider)}</p>
                  </th>
                  <td className="align-top">
                    <Badge tone={MODE[s.mode].tone}>{MODE[s.mode].label}</Badge>
                  </td>
                  <td className="max-w-56 align-top text-sm">{trd(s.access)}</td>
                  <td className="max-w-40 align-top text-sm">{trd(s.auth)}</td>
                  <td className="max-w-52 align-top text-sm">{trd(s.licence)}</td>
                  <td className="max-w-60 align-top text-sm">{trd(s.limits)}</td>
                  <td className="max-w-48 align-top text-sm">{trd(s.modules)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-subtle">
          {tr('Region outlines come from geoBoundaries (ODbL). Base map tiles are © OpenStreetMap contributors. Attribution for every external source is repeated inside each plant and compound profile.')}
        </p>
      </section>

      <section id="workflow" className="scroll-mt-24">
        <SectionTitle>{tr('Curation workflow')}</SectionTitle>
        <Card>
          <ol className="grid gap-4 md:grid-cols-4">
            {[
              [tr('Draft'), tr('A curator enters a record with its source. Forms validate identifiers, DOIs, units and required fields.')],
              [tr('In review'), tr('The curator submits it. Editing a published record sends it back to review automatically.')],
              [tr('Published'), tr('An administrator compares it with the source and publishes it. Only published records are public.')],
              [tr('Archived'), tr('Outdated records are archived, never deleted. Every change is kept in the revision history.')],
            ].map(([t, d], i) => (
              <li key={t} className="rounded-xl border border-line bg-ivory/50 p-4">
                <span className="flex size-7 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">{i + 1}</span>
                <p className="mt-2 font-display font-semibold text-forest">{t}</p>
                <p className="mt-1 text-sm text-ink">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-subtle">
            {tr('Roles (viewer, curator, administrator) are enforced in the PostgreSQL database with row level security, so the rules hold even outside this interface.')}
          </p>
        </Card>
      </section>

      <section id="demo" className="scroll-mt-24">
        <SectionTitle>{tr('Demo mode and live data')}</SectionTitle>
        <Card>
          <div className="mb-3">
            <Badge tone={mode === 'demo' ? 'gold' : 'green'}>{mode === 'demo' ? tr('This site is running in demo mode') : tr('This site is connected to Supabase')}</Badge>
          </div>
          <p className="text-sm text-ink">
            {tr('Without a database connection the platform runs on its built-in curated dataset. The plants, references and findings are real and sourced; what is “demo” is the storage: sample accounts replace real sign-in, and edits are kept only in your browser. When Supabase is configured, the same interface reads and writes the PostgreSQL database.')}
          </p>
          <p className="mt-3 text-sm text-ink">
            {tr('Panels marked “Live” call an external scientific API from your browser when you ask for them. If a provider is unreachable the panel says so and the rest of the page keeps working.')}
          </p>
        </Card>
      </section>
    </div>
  )
}
