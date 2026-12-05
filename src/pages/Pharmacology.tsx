import { useMemo } from 'react'
import { ClaimExplorer } from '../components/ClaimExplorer'
import { Notice, PageHeader } from '../components/ui'
import { useData } from '../lib/data'

export default function Pharmacology() {
  const { data } = useData()
  const claims = useMemo(() => data.claims.filter((c) => c.domain !== 'safety'), [data.claims])
  return (
    <>
      <PageHeader
        eyebrow="Pharmacology"
        title="Pharmacological findings by evidence category"
        lead="Reported effects, mechanisms, study designs and limitations. Traditional use, in-vitro work, animal studies and human studies are always kept apart."
      />
      <div className="mb-5">
        <Notice tone="gold" title="How to read this page">
          An effect seen in cells or animals is a lead for research. It is not evidence that a plant treats a disease in people. Only the categories “Human
          clinical study” and “Systematic review” describe human data.
        </Notice>
      </div>
      <ClaimExplorer claims={claims} emptyNote="No pharmacological finding has been published in this database yet." />
    </>
  )
}
