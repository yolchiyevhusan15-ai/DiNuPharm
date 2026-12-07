/**
 * Mechanisms of action shown in the Mechanism Explorer.
 *
 * Each entry is tied to a finding in the database (`claim_id`) whose record states the
 * mechanism, and is only an ordered, readable form of that record. The "with the compound"
 * column repeats what the cited finding (or another finding named by `claim`) says. The
 * "without the compound" column is general textbook background, shown so the change can be
 * seen, and is labelled as such in the interface. No interaction is listed here that a
 * finding in the database does not state.
 */
export interface MechanismStage {
  title: string
  /** General background: what happens without the compound. */
  normal: string
  /** What the cited finding says happens with the compound. */
  withCompound: string
  /** Another finding this stage rests on, when it is not the mechanism's own. */
  claim?: string
}

export interface Mechanism {
  id: string
  claim_id: string
  compound_ids: string[]
  plant_id: string
  title: string
  target: string
  target_type: 'Enzyme' | 'Nuclear receptor' | 'Metabolic process'
  action: 'Inhibition' | 'Activation'
  /** `established`: observed in the cited study. `proposed`: suggested, not demonstrated. */
  certainty: 'established' | 'proposed'
  /** How far the evidence for the mechanism itself goes. */
  scope: string
  stages: MechanismStage[]
}

export const MECHANISMS: Mechanism[] = [
  {
    id: 'glycyrrhetinic-acid-11b-hsd',
    claim_id: 'glycyrrhiza-mineralocorticoid-excess',
    compound_ids: ['glycyrrhetinic-acid', 'glycyrrhizin'],
    plant_id: 'glycyrrhiza-glabra',
    title: 'Glycyrrhetinic acid and 11β-hydroxysteroid dehydrogenase',
    target: '11β-hydroxysteroid dehydrogenase in the kidney',
    target_type: 'Enzyme',
    action: 'Inhibition',
    certainty: 'established',
    scope: 'Observed in a clinical study in humans.',
    stages: [
      {
        title: 'Enzyme',
        normal: 'In the kidney the enzyme converts cortisol into an inactive form.',
        withCompound: 'Glycyrrhetinic acid inhibits 11β-hydroxysteroid dehydrogenase.',
      },
      {
        title: 'Receptor',
        normal: 'Cortisol does not act on the mineralocorticoid receptor of the kidney.',
        withCompound: 'Cortisol is free to act on the renal mineralocorticoid receptors.',
      },
      {
        title: 'Kidney',
        normal: 'Sodium and potassium are handled as usual.',
        withCompound: 'Sodium is retained and potassium is lost.',
      },
      {
        title: 'Whole body',
        normal: 'Blood pressure is not changed by this pathway.',
        withCompound: 'Blood pressure rises: a state of mineralocorticoid excess.',
      },
    ],
  },
  {
    id: 'beta-carbolines-mao-a',
    claim_id: 'peganum-mao-a-inhibition',
    compound_ids: ['harmine', 'harmaline'],
    plant_id: 'peganum-harmala',
    title: 'Harmine, harmaline and monoamine oxidase A',
    target: 'Monoamine oxidase A (MAO-A)',
    target_type: 'Enzyme',
    action: 'Inhibition',
    certainty: 'established',
    scope: 'Observed in an enzyme assay with human MAO-A; not confirmed in the living body.',
    stages: [
      {
        title: 'Enzyme',
        normal: 'Monoamine oxidase A breaks down monoamine neurotransmitters.',
        withCompound: 'Harmaline and harmine inhibit MAO-A reversibly.',
      },
      {
        title: 'Enzyme assay',
        normal: 'The enzyme works at its full rate.',
        withCompound: 'Seed and root extracts of Peganum harmala inhibited human MAO-A in vitro.',
      },
      {
        title: 'Whole body',
        normal: 'Not applicable.',
        withCompound: 'What follows in the body is not recorded: no in-vivo or clinical confirmation is held in DiNuPharm.',
      },
    ],
  },
  {
    id: 'hyperforin-pxr-cyp3a4',
    claim_id: 'hyperforin-pxr-activation',
    compound_ids: ['hyperforin'],
    plant_id: 'hypericum-perforatum',
    title: 'Hyperforin, the pregnane X receptor and CYP3A4',
    target: 'Pregnane X receptor (PXR)',
    target_type: 'Nuclear receptor',
    action: 'Activation',
    certainty: 'established',
    scope: 'Mechanism shown in receptor assays and human liver cells; the fall in drug levels was measured in people.',
    stages: [
      {
        title: 'Receptor',
        normal: 'The pregnane X receptor is not activated.',
        withCompound: 'Hyperforin binds the pregnane X receptor as a potent ligand.',
      },
      {
        title: 'Gene expression',
        normal: 'CYP3A4 is produced at its usual level.',
        withCompound: 'The activated receptor increases transcription of CYP3A4 and other drug-metabolising genes.',
      },
      {
        title: 'Drug levels',
        normal: 'Medicines cleared by CYP3A4 keep their expected plasma concentrations.',
        withCompound: "In healthy volunteers St John's wort lowered the plasma concentrations of indinavir.",
        claim: 'hypericum-indinavir-interaction',
      },
      {
        title: 'Patients',
        normal: 'Immunosuppression with ciclosporin is maintained.',
        withCompound: "Ciclosporin concentrations fell after St John's wort was started, and heart transplant rejection was reported.",
        claim: 'hypericum-ciclosporin-rejection',
      },
    ],
  },
  {
    id: 'galantamine-acetylcholinesterase',
    claim_id: 'galantamine-cholinesterase-human',
    compound_ids: ['galantamine'],
    plant_id: 'ungernia-victoris',
    title: 'Galantamine and acetylcholinesterase',
    target: 'Acetylcholinesterase',
    target_type: 'Enzyme',
    action: 'Inhibition',
    certainty: 'established',
    scope: 'Enzyme inhibition was measured in humans.',
    stages: [
      {
        title: 'Enzyme',
        normal: 'Acetylcholinesterase breaks down acetylcholine.',
        withCompound: 'Galantamine inhibits acetylcholinesterase reversibly.',
      },
      {
        title: 'In people',
        normal: 'Cholinesterase activity is not reduced.',
        withCompound: 'Cholinesterase inhibition followed the plasma concentration of galantamine.',
      },
      {
        title: 'Clinical finding',
        normal: 'Not applicable.',
        withCompound: "A Cochrane review found improved global and cognitive symptoms in mild to moderate Alzheimer's disease.",
        claim: 'galantamine-medical-use',
      },
    ],
  },
  {
    id: 'capparis-glucose-proposed',
    claim_id: 'capparis-antidiabetic-mechanisms',
    compound_ids: [],
    plant_id: 'capparis-spinosa',
    title: 'Capparis spinosa and blood glucose',
    target: 'Carbohydrate absorption and hepatic gluconeogenesis',
    target_type: 'Metabolic process',
    action: 'Inhibition',
    certainty: 'proposed',
    scope: 'Suggested in a review; not demonstrated for a single compound or target.',
    stages: [
      {
        title: 'Small intestine',
        normal: 'Carbohydrates are absorbed from the small intestine.',
        withCompound: 'Proposed: less carbohydrate is absorbed from the small intestine.',
      },
      {
        title: 'Liver',
        normal: 'The liver produces glucose by gluconeogenesis.',
        withCompound: 'Proposed: hepatic gluconeogenesis is inhibited.',
      },
      {
        title: 'Reported effect',
        normal: 'Not applicable.',
        withCompound: 'Several studies reported antihyperglycaemic and hypolipidaemic activity of the plant.',
      },
    ],
  },
]

export const mechanismsOfCompound = (id: string) => MECHANISMS.filter((m) => m.compound_ids.includes(id))
export const mechanismsOfPlant = (id: string) => MECHANISMS.filter((m) => m.plant_id === id)
