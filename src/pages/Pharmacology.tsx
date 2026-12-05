import { useMemo } from 'react'
import { ClaimExplorer } from '../components/ClaimExplorer'
import { Notice, PageHeader } from '../components/ui'
import { useData } from '../lib/data'
import { tr } from '../lib/i18n'

export default function Pharmacology() {
  const { data } = useData()
  const claims = useMemo(() => data.claims.filter((c) => c.domain !== 'safety'), [data.claims])
  return (
    <>
      <PageHeader
        eyebrow={tr('Pharmacology')}
        title={tr('Pharmacological findings by evidence category')}
        lead={tr('Reported effects, mechanisms, study designs and limitations. Traditional use, in-vitro work, animal studies and human studies are always kept apart.')}
      />
      <div className="mb-5">
        <Notice tone="gold" title={tr('How to read this page')}>
          {tr('An effect seen in cells or animals is a lead for research. It is not evidence that a plant treats a disease in people. Only the categories “Human clinical study” and “Systematic review” describe human data.')}
        </Notice>
      </div>
      <ClaimExplorer claims={claims} emptyNote={tr('No pharmacological finding has been published in this database yet.')} />
    </>
  )
}
