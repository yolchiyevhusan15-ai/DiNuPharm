import { useMemo } from 'react'
import { Link } from 'react-router'
import { Cite } from '../components/Cite'
import { ClaimExplorer } from '../components/ClaimExplorer'
import { SubjectLink } from '../components/records'
import { Card, EvidenceBadge, Notice, PageHeader, SectionTitle } from '../components/ui'
import { useData } from '../lib/data'
import { plantMaturity } from '../lib/gaps'
import { tr, trd, trn } from '../lib/i18n'

export default function Safety() {
  const { data, index } = useData()
  const claims = useMemo(() => data.claims.filter((c) => c.domain === 'safety'), [data.claims])
  const interactions = claims.filter((c) => c.category === 'Drug interaction')
  const without = data.plants.filter((p) => !plantMaturity(p, index).hasSafety)
  return (
    <>
      <PageHeader
        eyebrow={tr('Safety & Interactions')}
        title={tr('Toxicity, adverse effects and interactions')}
        lead={tr('Published reports of toxicity, adverse effects, contraindications and drug interactions, each with its evidence category and source.')}
      />
      <div className="mb-5 space-y-3">
        <Notice tone="warn" title={tr('Research reference, not medical advice')}>
          {tr('These records summarise the scientific literature. They are incomplete, and the absence of a record never means that a plant or compound is safe.')}
        </Notice>
      </div>

      {interactions.length > 0 && (
        <Card className="mb-5" padded={false}>
          <div className="p-5 pb-3">
            <SectionTitle hint={tr('Reported interactions between a plant or compound and medicines')}>{tr('Drug interactions on record')}</SectionTitle>
          </div>
          <div className="overflow-x-auto">
            <table className="table-sci min-w-[46rem]">
              <thead>
                <tr>
                  <th scope="col">{tr('Plant or compound')}</th>
                  <th scope="col">{tr('Reported interaction')}</th>
                  <th scope="col">{tr('Mechanism')}</th>
                  <th scope="col">{tr('Evidence')}</th>
                  <th scope="col">{tr('Source')}</th>
                </tr>
              </thead>
              <tbody>
                {interactions.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <SubjectLink claim={c} />
                    </td>
                    <td className="min-w-[18rem] text-sm">{trd(c.statement)}</td>
                    <td className="min-w-[12rem] text-sm">{trd(c.mechanism) ?? <span className="text-subtle italic">{tr('Not yet established')}</span>}</td>
                    <td>
                      <EvidenceBadge level={c.evidence_level} />
                    </td>
                    <td>
                      <Cite id={c.source_id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ClaimExplorer claims={claims} emptyNote={tr('No safety record has been published in this database yet.')} />

      {without.length > 0 && (
        <Card className="mt-8">
          <SectionTitle hint={tr('Neither the plant nor its linked compounds have a curated safety record')}>{trn('Plants without a safety record ({0})', without.length)}</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {without.map((p) => (
              <li key={p.id}>
                <Link to={`/plants/${p.id}?tab=safety`} className="inline-flex rounded-full border border-dashed border-muted/60 px-3 py-1.5 text-sm text-forest no-underline hover:border-botanical">
                  <i className="latin">{p.latin_name}</i>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-subtle">{tr('This is a gap in the database. It is not a statement about the safety of these plants.')}</p>
        </Card>
      )}
    </>
  )
}
