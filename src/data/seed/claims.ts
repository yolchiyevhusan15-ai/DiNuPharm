import type { AdmeRecord, Claim, ResearchQuestion } from '../../lib/types'

/**
 * Verification convention used in this file
 *  - source_verified:   the statement was checked against the abstract of the cited paper.
 *  - citation_verified: the citation was confirmed via Crossref; the statement is a curator
 *                       summary that still has to be checked against the full text.
 * No numeric outcome is stored unless it was read in the source on the review date.
 */
type ClaimSeed = Pick<Claim, 'id' | 'domain' | 'category' | 'statement' | 'evidence_level' | 'source_id'> &
  Partial<Claim> &
  ({ plant: string } | { compound: string })

const claim = (c: ClaimSeed): Claim => {
  const { plant, compound, ...rest } = c as ClaimSeed & { plant?: string; compound?: string }
  return {
    subject_type: plant ? 'plant' : 'compound',
    plant_id: plant ?? null,
    compound_id: compound ?? null,
    mechanism: null,
    study_design: null,
    limitations: null,
    status: 'published',
    verification_status: 'citation_verified',
    last_reviewed: '2026-12-05',
    ...rest,
  }
}

export const claims: Claim[] = [
  /* ---------- Glycyrrhiza glabra ---------- */
  claim({
    id: 'glycyrrhiza-review-activities',
    plant: 'glycyrrhiza-glabra',
    domain: 'pharmacology',
    category: 'Anti-inflammatory',
    statement:
      'A phytochemical and pharmacological review summarises anti-inflammatory, antimicrobial, antiviral and antioxidant activities reported for liquorice extracts and their constituents.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review of published preclinical and clinical literature',
    limitations: 'Secondary source; most of the summarised activities come from in-vitro and animal experiments.',
    source_id: 'pastorino-2018',
  }),
  claim({
    id: 'glycyrrhiza-mineralocorticoid-excess',
    plant: 'glycyrrhiza-glabra',
    domain: 'safety',
    category: 'Adverse effect',
    statement:
      'Liquorice ingestion can produce a state of mineralocorticoid excess (sodium retention, potassium loss and raised blood pressure).',
    mechanism:
      'Inhibition of 11β-hydroxysteroid dehydrogenase by glycyrrhetinic acid, which allows cortisol to act on renal mineralocorticoid receptors.',
    evidence_level: 'clinical_trial',
    study_design: 'Clinical investigation in human subjects',
    limitations: 'Dose and duration thresholds are not captured in this record.',
    source_id: 'farese-1991',
  }),
  claim({
    id: 'glycyrrhizin-safety-assessment',
    compound: 'glycyrrhizin',
    domain: 'safety',
    category: 'Toxicity',
    statement:
      'A risk and safety assessment of liquorice root as a food ingredient reviews the pharmacology and toxicology of glycyrrhizin; the effects of concern relate to its mineralocorticoid-like activity.',
    evidence_level: 'narrative_review',
    study_design: 'Regulatory-style safety review of toxicological and clinical data',
    limitations: 'Intake limits proposed in the assessment have not yet been extracted into DiNuPharm.',
    source_id: 'isbrucker-2006',
  }),
  claim({
    id: 'glycyrrhizin-prednisolone-interaction',
    compound: 'glycyrrhizin',
    domain: 'safety',
    category: 'Drug interaction',
    statement:
      'Oral glycyrrhizin significantly increased plasma concentrations of total prednisolone at 6 and 8 hours and increased its area under the curve.',
    evidence_level: 'clinical_trial',
    study_design: 'Pharmacokinetic interaction study',
    limitations: 'The abstract gives no numeric effect size; the number of subjects is not captured in this record.',
    source_id: 'chen-1991',
    verification_status: 'source_verified',
  }),

  /* ---------- Peganum harmala ---------- */
  claim({
    id: 'peganum-mao-a-inhibition',
    plant: 'peganum-harmala',
    domain: 'pharmacology',
    category: 'Monoamine oxidase inhibition',
    statement:
      'Extracts of Peganum harmala seeds and roots inhibited human monoamine oxidase A in vitro; the activity was attributed to their β-carboline alkaloids.',
    mechanism: 'Reversible inhibition of MAO-A by harmaline and harmine.',
    evidence_level: 'in_vitro',
    study_design: 'In-vitro enzyme inhibition assay with human MAO and chromatographic alkaloid profiling',
    limitations: 'Enzyme assay only; no in-vivo or clinical confirmation in this record.',
    source_id: 'herraiz-2010',
  }),
  claim({
    id: 'peganum-review-activities',
    plant: 'peganum-harmala',
    domain: 'pharmacology',
    category: 'Multiple reported activities',
    statement:
      'A review of Peganum harmala and its main alkaloids summarises reported cardiovascular, nervous-system, antimicrobial and antitumour effects.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source dominated by preclinical studies.',
    source_id: 'moloudizargari-2013',
  }),
  claim({
    id: 'peganum-intoxication-case',
    plant: 'peganum-harmala',
    domain: 'safety',
    category: 'Toxicity',
    statement:
      'A case of β-carboline alkaloid intoxication has been documented after ingestion of a Peganum harmala seed extract.',
    evidence_level: 'case_report',
    study_design: 'Single case report with toxicological analysis',
    limitations: 'One patient; the ingested dose cannot be generalised.',
    source_id: 'frison-2008',
  }),

  /* ---------- Hypericum perforatum ---------- */
  claim({
    id: 'hypericum-major-depression',
    plant: 'hypericum-perforatum',
    domain: 'pharmacology',
    category: 'Antidepressant',
    statement:
      'A Cochrane systematic review of randomized trials concluded that the Hypericum extracts tested were superior to placebo in major depression, similarly effective as standard antidepressants and associated with fewer side effects.',
    evidence_level: 'systematic_review',
    study_design: 'Systematic review and meta-analysis of randomized double-blind trials',
    limitations:
      'Results were heterogeneous and more favourable in trials from German-speaking countries; findings apply to the specific extracts tested.',
    source_id: 'linde-2008',
  }),
  claim({
    id: 'hyperforin-pxr-activation',
    compound: 'hyperforin',
    domain: 'safety',
    category: 'Drug interaction',
    statement:
      "Hyperforin is a potent ligand of the pregnane X receptor, and St John's wort extract induced CYP3A4 expression in human hepatocytes.",
    mechanism: 'PXR activation increases transcription of CYP3A4 and other drug-metabolising genes.',
    evidence_level: 'in_vitro',
    study_design: 'Receptor activation assays and primary human hepatocytes',
    limitations: 'Mechanistic in-vitro work; clinical consequences are documented in separate records.',
    source_id: 'moore-2000',
  }),
  claim({
    id: 'hypericum-indinavir-interaction',
    plant: 'hypericum-perforatum',
    domain: 'safety',
    category: 'Drug interaction',
    statement: "St John's wort reduced plasma concentrations of the HIV protease inhibitor indinavir in healthy volunteers.",
    evidence_level: 'clinical_trial',
    study_design: 'Open-label pharmacokinetic study in healthy volunteers',
    limitations: 'Small study; the size of the reduction has not yet been extracted into DiNuPharm.',
    source_id: 'piscitelli-2000',
  }),
  claim({
    id: 'hypericum-ciclosporin-rejection',
    plant: 'hypericum-perforatum',
    domain: 'safety',
    category: 'Drug interaction',
    statement:
      "Acute heart-transplant rejection was reported in patients whose ciclosporin concentrations fell after they started taking St John's wort.",
    evidence_level: 'case_report',
    study_design: 'Case reports',
    limitations: 'Case-level evidence.',
    source_id: 'ruschitzka-2000',
  }),

  /* ---------- Ziziphora clinopodioides ---------- */
  claim({
    id: 'ziziphora-traditional-use',
    plant: 'ziziphora-clinopodioides',
    domain: 'traditional_use',
    category: 'Traditional medicine of Central Asia',
    statement:
      'A review of Ziziphora species describes their use in Central Asian traditional medicine and summarises their essential-oil constituents and reported bioactivities.',
    evidence_level: 'traditional',
    study_design: 'Ethnopharmacological and phytochemical review',
    limitations: 'Documents use, not efficacy. Based on Kazakhstan material; Uzbekistan-specific ethnobotanical records are not yet in DiNuPharm.',
    source_id: 'smejkal-2016',
  }),
  claim({
    id: 'ziziphora-antibacterial',
    plant: 'ziziphora-clinopodioides',
    domain: 'pharmacology',
    category: 'Antibacterial',
    statement: 'The essential oil of Ziziphora clinopodioides showed antibacterial activity in vitro.',
    evidence_level: 'in_vitro',
    study_design: 'In-vitro antibacterial testing with GC-MS analysis of the essential oil',
    limitations: 'Plant material was not collected in Uzbekistan; in-vitro activity does not establish clinical efficacy.',
    source_id: 'ozturk-2007',
  }),
  claim({
    id: 'ziziphora-vasorelaxation',
    plant: 'ziziphora-clinopodioides',
    domain: 'pharmacology',
    category: 'Vasorelaxant',
    statement: 'An extract of Ziziphora clinopodioides induced relaxation of isolated rat thoracic aorta.',
    evidence_level: 'in_vitro',
    study_design: 'Ex-vivo organ-bath study on isolated rat thoracic aorta',
    limitations: 'Isolated tissue only; no in-vivo blood-pressure data in this record.',
    source_id: 'senejoux-2010',
  }),

  /* ---------- Capparis spinosa (statements checked against abstracts) ---------- */
  claim({
    id: 'capparis-t2dm-rct',
    plant: 'capparis-spinosa',
    domain: 'pharmacology',
    category: 'Antihyperglycaemic',
    statement:
      'In a randomized, double-blind, placebo-controlled trial in 54 patients with type 2 diabetes, caper fruit extract (400 mg three times daily for two months) significantly decreased fasting blood glucose (p = 0.037) and glycosylated haemoglobin (p = 0.043).',
    evidence_level: 'clinical_trial',
    study_design: 'Randomized double-blind placebo-controlled trial, n = 54, 2 months',
    limitations:
      'Single small trial. The abstract describes the triglyceride decrease as significant while reporting p = 0.29, so that outcome is not recorded here.',
    source_id: 'huseini-2013',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'capparis-meta-analysis',
    plant: 'capparis-spinosa',
    domain: 'pharmacology',
    category: 'Metabolic effects',
    statement:
      'A systematic review and preliminary meta-analysis of five randomized controlled trials (178 adults) found significant changes only for ALT, HDL and body weight; pooled ALT change was −12.29 U/L (95% CI −24.47 to −0.11).',
    evidence_level: 'systematic_review',
    study_design: 'Systematic review and meta-analysis of 5 RCTs, 178 adults',
    limitations: 'The authors stress the paucity of available data; the analysis is described as preliminary.',
    source_id: 'perna-2023',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'capparis-antidiabetic-mechanisms',
    plant: 'capparis-spinosa',
    domain: 'pharmacology',
    category: 'Antihyperglycaemic',
    statement:
      'A review reports that several studies showed antihyperglycaemic and hypolipidaemic activity of Capparis spinosa.',
    mechanism:
      'Proposed mechanisms include reduced carbohydrate absorption from the small intestine and inhibition of hepatic gluconeogenesis.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'The authors state that well-designed clinical trials are still necessary.',
    source_id: 'vahid-2017',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'capparis-insufficient-evidence',
    plant: 'capparis-spinosa',
    domain: 'pharmacology',
    category: 'Evidence appraisal',
    statement:
      'A review concluded that evidence is insufficient to show that Capparis spinosa or its extracts improve the biomarkers studied, while limited evidence suggests possible health benefits.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source.',
    source_id: 'zhang-2018',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'capparis-adverse-effects-gap',
    plant: 'capparis-spinosa',
    domain: 'safety',
    category: 'Adverse effect',
    statement:
      'A 2016 review found negligible scientific evidence regarding adverse effects of Capparis spinosa. This reflects a lack of safety studies and must not be read as proof of safety.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Absence of evidence; dedicated toxicology and pharmacovigilance data are missing.',
    source_id: 'nabavi-2016',
    verification_status: 'source_verified',
  }),

  /* ---------- Hippophae rhamnoides ---------- */
  claim({
    id: 'hippophae-review-activities',
    plant: 'hippophae-rhamnoides',
    domain: 'pharmacology',
    category: 'Antioxidant',
    statement:
      'A review of sea buckthorn summarises antioxidant, immunomodulatory, cardioprotective, hepatoprotective and tissue-regenerating effects reported in experimental studies.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source; predominantly preclinical data.',
    source_id: 'suryakumar-2011',
  }),
  claim({
    id: 'hippophae-cardiovascular-review',
    plant: 'hippophae-rhamnoides',
    domain: 'pharmacology',
    category: 'Cardiovascular',
    statement:
      'A review discusses sea buckthorn as a source of bioactive compounds with potential relevance to cardiovascular disease.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source; clinical outcome data are limited.',
    source_id: 'olas-2016',
  }),
  claim({
    id: 'hippophae-infection-rct',
    plant: 'hippophae-rhamnoides',
    domain: 'pharmacology',
    category: 'Infections and inflammation',
    statement:
      'A double-blind, randomized, placebo-controlled trial tested sea buckthorn berry consumption for common infections and inflammatory markers.',
    evidence_level: 'clinical_trial',
    study_design: 'Double-blind randomized placebo-controlled trial',
    limitations: 'Trial outcomes have not yet been extracted and checked against the full text, so no result is stated here.',
    source_id: 'larmo-2008',
    status: 'in_review',
  }),

  /* ---------- Achillea millefolium ---------- */
  claim({
    id: 'achillea-traditional-use',
    plant: 'achillea-millefolium',
    domain: 'traditional_use',
    category: 'Wounds and digestive complaints',
    statement:
      'An ethnobotanical review documents widespread traditional use of yarrow, most often for wounds, digestive complaints, respiratory infections and skin conditions.',
    evidence_level: 'traditional',
    study_design: 'Review of ethnobotanical records and biomedical literature',
    limitations: 'Documents use, not efficacy; records are not specific to Uzbekistan.',
    source_id: 'applequist-2011',
  }),
  claim({
    id: 'achillea-review-activities',
    plant: 'achillea-millefolium',
    domain: 'pharmacology',
    category: 'Anti-inflammatory',
    statement:
      'A review of Achillea millefolium summarises anti-inflammatory, antioxidant and antimicrobial activities reported for its extracts.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source; mostly in-vitro and animal studies.',
    source_id: 'ali-2017',
  }),

  /* ---------- Ephedra ---------- */
  claim({
    id: 'ephedra-sympathomimetic',
    plant: 'ephedra-equisetina',
    domain: 'pharmacology',
    category: 'Sympathomimetic',
    statement:
      'A review of the genus Ephedra describes the sympathomimetic pharmacology of its ephedrine-type alkaloids and the safety concerns attached to them.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Genus-level review; not specific to Ephedra equisetina or to plants growing in Uzbekistan.',
    source_id: 'abourashed-2003',
  }),
  claim({
    id: 'ephedrine-adverse-events',
    compound: 'ephedrine',
    domain: 'safety',
    category: 'Adverse effect',
    statement:
      'An analysis of adverse-event reports linked dietary supplements containing ephedra alkaloids to cardiovascular and central-nervous-system events, including hypertension, stroke and seizures.',
    evidence_level: 'case_report',
    study_design: 'Review of spontaneous adverse-event reports',
    limitations: 'Spontaneous reports cannot give incidence. Products came mainly from other Ephedra species.',
    source_id: 'haller-2000',
  }),
  claim({
    id: 'ephedrine-weight-loss-meta',
    compound: 'ephedrine',
    domain: 'pharmacology',
    category: 'Weight loss',
    statement:
      'A meta-analysis found that ephedrine and ephedra promote modest short-term weight loss; evidence for athletic performance was insufficient.',
    evidence_level: 'systematic_review',
    study_design: 'Systematic review and meta-analysis of controlled trials',
    limitations: 'Short-term trials only; no long-term outcome data.',
    source_id: 'shekelle-2003',
  }),
  claim({
    id: 'ephedrine-adverse-meta',
    compound: 'ephedrine',
    domain: 'safety',
    category: 'Adverse effect',
    statement:
      'In the same meta-analysis, ephedrine and ephedra were associated with increased odds of psychiatric, autonomic and gastrointestinal symptoms and heart palpitations.',
    evidence_level: 'systematic_review',
    study_design: 'Systematic review and meta-analysis of controlled trials',
    limitations: 'Trials were too small to assess rare serious events.',
    source_id: 'shekelle-2003',
  }),

  /* ---------- Ungernia victoris / galantamine ---------- */
  claim({
    id: 'galantamine-cholinesterase-human',
    compound: 'galantamine',
    domain: 'pharmacology',
    category: 'Cholinesterase inhibition',
    statement: 'In humans, galanthamine produced cholinesterase inhibition that corresponded to its plasma concentrations.',
    mechanism: 'Reversible inhibition of acetylcholinesterase.',
    evidence_level: 'clinical_trial',
    study_design: 'Human pharmacokinetic and pharmacodynamic study',
    limitations: 'Pure compound, not a plant preparation.',
    source_id: 'bickel-1991',
  }),
  claim({
    id: 'galantamine-drug-development',
    compound: 'galantamine',
    domain: 'pharmacology',
    category: "Alzheimer's disease",
    statement:
      "A review traces the development of galanthamine from Amaryllidaceae plants into a modern drug used against Alzheimer's disease.",
    evidence_level: 'narrative_review',
    study_design: 'Historical and ethnopharmacological review',
    limitations: 'Secondary source; concerns the isolated compound.',
    source_id: 'heinrich-2004',
  }),

  /* ---------- Plantago major ---------- */
  claim({
    id: 'plantago-traditional-wound',
    plant: 'plantago-major',
    domain: 'traditional_use',
    category: 'Wound healing',
    statement:
      'Leaves of Plantago major have been used as a wound-healing remedy for centuries in many parts of the world.',
    evidence_level: 'traditional',
    study_design: 'Review of traditional uses',
    limitations: 'Documents use, not efficacy.',
    source_id: 'samuelsen-2000',
  }),
  claim({
    id: 'plantago-review-activities',
    plant: 'plantago-major',
    domain: 'pharmacology',
    category: 'Anti-inflammatory',
    statement:
      'The same review lists wound-healing, anti-inflammatory, analgesic, antioxidant, weak antibiotic, immunomodulating and anti-ulcerogenic activities found for plant extracts.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source; underlying studies are largely preclinical.',
    source_id: 'samuelsen-2000',
  }),

  /* ---------- Cichorium intybus ---------- */
  claim({
    id: 'cichorium-traditional-use',
    plant: 'cichorium-intybus',
    domain: 'traditional_use',
    category: 'Folk medicine',
    statement:
      'A review documents a long history of chicory use in folk medicine and notes that many of its constituents have not been explored pharmacologically.',
    evidence_level: 'traditional',
    study_design: 'Review of traditional uses, phytochemistry, pharmacology and toxicology',
    limitations: 'Documents use, not efficacy.',
    source_id: 'street-2013',
  }),
  claim({
    id: 'cichorium-toxicology-gap',
    plant: 'cichorium-intybus',
    domain: 'safety',
    category: 'Toxicity',
    statement: 'The same review states that toxicological data on Cichorium intybus are limited.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Statement of a knowledge gap, not a finding of safety.',
    source_id: 'street-2013',
  }),

  /* ---------- Origanum vulgare / carvacrol ---------- */
  claim({
    id: 'carvacrol-review-activities',
    compound: 'carvacrol',
    domain: 'pharmacology',
    category: 'Antimicrobial',
    statement:
      'A comprehensive review of carvacrol summarises antimicrobial, antioxidant and anticancer activities reported in in-vitro and in-vivo studies.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source; concerns the isolated compound rather than Origanum vulgare preparations.',
    source_id: 'sharifi-rad-2018',
  }),

  /* ---------- Tribulus terrestris (added 2026-12-05; statements checked against the abstracts) ---------- */
  claim({
    id: 'tribulus-traditional-use',
    plant: 'tribulus-terrestris',
    domain: 'traditional_use',
    category: 'Folk medicine',
    statement:
      'Tribulus terrestris has long been used in the Indian and Chinese systems of medicine for the treatment of various diseases.',
    evidence_level: 'traditional',
    study_design: 'Review of traditional uses',
    limitations: 'Documents use, not efficacy. No Uzbekistan-specific ethnobotanical record is in DiNuPharm yet.',
    source_id: 'chhatre-2014',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'tribulus-review-activities',
    plant: 'tribulus-terrestris',
    domain: 'pharmacology',
    category: 'Multiple reported activities',
    statement:
      'A review reports flavonoids, flavonol glycosides, steroidal saponins and alkaloids in the plant and lists diuretic, aphrodisiac, antiurolithic, immunomodulatory, antidiabetic, hypolipidaemic, cardiotonic, hepatoprotective, anti-inflammatory, analgesic and antibacterial activities described for its extracts.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source that lists reported activities without grading the underlying studies.',
    source_id: 'chhatre-2014',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'tribulus-androgens-young-men',
    plant: 'tribulus-terrestris',
    domain: 'pharmacology',
    category: 'Androgen levels',
    statement:
      'In a randomised controlled study in healthy young men, Tribulus terrestris extract taken at 10 or 20 mg/kg body weight per day for 4 weeks did not change serum testosterone, androstenedione or luteinising hormone compared with controls.',
    evidence_level: 'clinical_trial',
    study_design: 'Randomised controlled trial with two dose groups and a control group',
    limitations: 'Small groups, four weeks, healthy young men only; hormonal end points, not clinical outcomes.',
    source_id: 'neychev-2005',
    verification_status: 'source_verified',
  }),

  /* ---------- Mentha longifolia (added 2026-12-05; statements checked against the abstract) ---------- */
  claim({
    id: 'mentha-traditional-use',
    plant: 'mentha-longifolia',
    domain: 'traditional_use',
    category: 'Folk medicine',
    statement:
      'Mentha longifolia (wild mint) is a popular folk remedy; parts of the plant have been used in the traditional medicine of Iran and other countries.',
    evidence_level: 'traditional',
    study_design: 'Review of traditional uses',
    limitations: 'Documents use, not efficacy. No Uzbekistan-specific ethnobotanical record is in DiNuPharm yet.',
    source_id: 'mikaili-2013',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'mentha-review-activities',
    plant: 'mentha-longifolia',
    domain: 'pharmacology',
    category: 'Multiple reported activities',
    statement:
      'A review attributes antimicrobial, gastrointestinal and nervous-system effects to the plant, its extracts and its major compounds.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source; the underlying studies are not graded in the abstract.',
    source_id: 'mikaili-2013',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'mentha-dose-dependent-toxicity',
    plant: 'mentha-longifolia',
    domain: 'safety',
    category: 'Toxicity',
    statement: 'The same review notes that the plant may exert dose-dependent toxic effects in different systems of the body.',
    evidence_level: 'narrative_review',
    study_design: 'Narrative review',
    limitations: 'Secondary source; species, doses and preparations are not given in the abstract.',
    source_id: 'mikaili-2013',
    verification_status: 'source_verified',
  }),

  /* ---------- Melissa officinalis (added 2026-12-05) ---------- */
  claim({
    id: 'melissa-use-calming',
    plant: 'melissa-officinalis',
    domain: 'traditional_use',
    category: 'Folk medicine',
    statement: 'Melissa officinalis (lemon balm) is used as a mild sedative or calming agent.',
    evidence_level: 'traditional',
    study_design: 'Statement of current use in the introduction of a clinical study',
    limitations: 'Documents use, not efficacy. No Uzbekistan-specific ethnobotanical record is in DiNuPharm yet.',
    source_id: 'kennedy-2004',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'melissa-laboratory-stress',
    plant: 'melissa-officinalis',
    domain: 'pharmacology',
    category: 'Mood and stress',
    statement:
      'In a double-blind, placebo-controlled, randomised crossover experiment in 18 healthy volunteers, a single 600 mg dose of a standardised Melissa officinalis extract reduced the negative mood effects of a laboratory stressor, with higher self-rated calmness and lower self-rated alertness.',
    evidence_level: 'clinical_trial',
    study_design: 'Double-blind, placebo-controlled, randomised, balanced crossover experiment with single doses (300 mg, 600 mg)',
    limitations: 'Eighteen healthy volunteers, single doses and laboratory-induced stress; not a study in patients. The authors call for further investigation.',
    source_id: 'kennedy-2004',
    verification_status: 'source_verified',
  }),

  /* ---------- medicines and candidate medicines (added 2026-12-05; checked against the abstracts) ---------- */
  claim({
    id: 'galantamine-medical-use',
    compound: 'galantamine',
    domain: 'pharmacology',
    category: 'Medical use',
    statement:
      "A Cochrane review found that galantamine, at doses of 16 mg per day or more, improves global and cognitive symptoms in people with mild to moderate Alzheimer's disease.",
    evidence_level: 'systematic_review',
    study_design: 'Cochrane systematic review of randomised controlled trials',
    limitations: 'Longer-term use had not been assessed in a controlled way. A newer version of the review (2024) has not been curated yet.',
    source_id: 'loy-2006',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'galantamine-adverse-effects',
    compound: 'galantamine',
    domain: 'safety',
    category: 'Adverse effect',
    statement: 'In the same review the adverse effects of galantamine were dose related and similar to those of other cholinesterase inhibitors.',
    evidence_level: 'systematic_review',
    study_design: 'Cochrane systematic review of randomised controlled trials',
    source_id: 'loy-2006',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'lappaconitine-medical-use',
    compound: 'lappaconitine',
    domain: 'pharmacology',
    category: 'Medical use',
    statement:
      'Lappaconitine hydrobromide is the main component of the antiarrhythmic medicines Allapinin and Allaforte, which are described as class IC antiarrhythmic agents.',
    evidence_level: 'narrative_review',
    study_design: 'Statement in an analytical study of the pharmaceutical substance',
    limitations: 'The cited paper analyses the composition of the substance; it is not a clinical trial. No clinical trial of the medicine has been curated yet.',
    source_id: 'rogov-2024',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'ecdysterone-phase-1',
    compound: 'ecdysterone',
    domain: 'pharmacology',
    category: 'Investigational use',
    statement:
      'Purified 20-hydroxyecdysone (BIO101) is an investigational medicine studied for age-related loss of muscle (sarcopenia). In a Phase 1 study in healthy young and older adults it showed a good safety profile, with only mild to moderate adverse events.',
    evidence_level: 'clinical_trial',
    study_design: 'Phase 1 single and 14-day multiple ascending dose study',
    limitations: 'Healthy volunteers and small groups; a Phase 1 study does not show that the medicine works.',
    source_id: 'dioh-2023',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'ajuga-traditional-use',
    plant: 'ajuga-turkestanica',
    domain: 'traditional_use',
    category: 'Folk medicine',
    statement: 'Ajuga turkestanica is used in traditional medicine; the use is attributed to its high content of ecdysteroids, among them turkesterone.',
    evidence_level: 'traditional',
    study_design: 'Statement in the introduction of a phytochemical study',
    limitations: 'Documents use, not efficacy.',
    source_id: 'guibout-2015',
    verification_status: 'source_verified',
  }),
  /* ---------- checklist species given a curated profile (added 2026-12-07) ----------
     Entered from the abstract or from the parts of the full text named in each record. */
  claim({
    id: 'artemisinin-medical-use',
    compound: 'artemisinin',
    domain: 'pharmacology',
    category: 'Medical use',
    statement:
      'Artemisinin (qinghaosu), discovered by Youyou Tu and colleagues, is used for the treatment of malaria; the cited account calls it a medical advance that has saved millions of lives.',
    evidence_level: 'narrative_review',
    study_design: 'Historical account of the discovery, written for the 2011 Lasker-DeBakey award',
    limitations: 'Not a clinical study. Trials of artemisinin-based treatments have not been curated yet.',
    source_id: 'miller-2011',
    verification_status: 'citation_verified',
  }),
  claim({
    id: 'artemisia-annua-traditional-source',
    plant: 'artemisia-annua',
    domain: 'traditional_use',
    category: 'Folk medicine',
    statement:
      'Qinghao (Artemisia annua) was chosen for study after a systematic search of the literature and recipes of traditional Chinese medicine.',
    evidence_level: 'traditional',
    study_design: 'Historical account of the discovery of artemisinin',
    limitations: 'Documents use in Chinese medicine, not efficacy. No ethnobotanical record from Uzbekistan is held in DiNuPharm yet.',
    source_id: 'miller-2011',
    verification_status: 'citation_verified',
  }),
  claim({
    id: 'artemisia-annua-extract-animals',
    plant: 'artemisia-annua',
    domain: 'pharmacology',
    category: 'Antimalarial',
    statement:
      'In the work that led to artemisinin, extracting qinghao at a lower temperature gave a much more active extract, and its antimalarial effect was confirmed in infected animals, among them monkeys infected with Plasmodium cynomolgi.',
    evidence_level: 'animal',
    study_design: 'First-hand account of the extraction work and of the tests in infected animals',
    limitations: 'Entered from excerpts of the paper; doses and numbers of animals are not recorded here.',
    source_id: 'tu-2011',
    verification_status: 'citation_verified',
  }),
  claim({
    id: 'lagochilus-inebrians-traditional-use',
    plant: 'lagochilus-inebrians',
    domain: 'traditional_use',
    category: 'Folk medicine',
    statement:
      'A decoction of the herb and roots of Lagochilus inebrians is used as a styptic and for skin conditions and stomach pain, and as a tranquilliser; in Central Asia infusions of the dried leaves were drunk for their intoxicating and sedative effect.',
    evidence_level: 'traditional',
    study_design: 'Review of ethnobotany, phytochemistry and pharmacology of the genus',
    limitations: 'Documents use, not efficacy.',
    source_id: 'mamadalieva-2021',
    verification_status: 'source_verified',
  }),
  claim({
    id: 'lagochilin-hemostatic',
    compound: 'lagochilin',
    domain: 'pharmacology',
    category: 'Hemostatic',
    statement:
      'The review reports that Lagochilus preparations were tested for hemostatic activity in animal experiments and names the diterpene lagochilin and its derivatives among the promising hemostatic agents.',
    evidence_level: 'narrative_review',
    study_design: 'Review of ethnobotany, phytochemistry and pharmacology of the genus',
    limitations:
      'Secondary source. The species, doses and results of the experiments were not in the part of the review that was read. No human study is recorded.',
    source_id: 'mamadalieva-2021',
    verification_status: 'citation_verified',
  }),
  claim({
    id: 'urtica-dioica-bph-meta-analysis',
    plant: 'urtica-dioica',
    domain: 'pharmacology',
    category: 'Benign prostatic hyperplasia',
    statement:
      'A meta-analysis of randomised double-blind controlled trials concluded that Urtica dioica root extract was more effective than placebo or controls for lower urinary tract symptoms of benign prostatic hyperplasia; for prostate volume the pooled standardised mean difference was -3.63 (95% CI -4.67 to -2.57).',
    evidence_level: 'systematic_review',
    study_design: 'Systematic review and meta-analysis of randomised double-blind controlled trials',
    limitations:
      'Entered from the abstract. The pooled effect on prostate volume is unusually large; the number, size and quality of the trials have not been checked against the full text.',
    source_id: 'men-2016',
    verification_status: 'citation_verified',
  }),
  claim({
    id: 'rosa-canina-osteoarthritis-meta-analysis',
    plant: 'rosa-canina',
    domain: 'pharmacology',
    category: 'Osteoarthritis pain',
    statement:
      'A meta-analysis of three randomised placebo-controlled trials (287 patients) found that rosehip powder reduced pain in osteoarthritis, with an effect size of 0.37 (95% CI 0.13 to 0.60; p = 0.002).',
    evidence_level: 'systematic_review',
    study_design: 'Meta-analysis of randomised placebo-controlled trials',
    limitations: 'Three short trials of one preparation; the authors call for independent replication in a larger and longer trial.',
    source_id: 'christensen-2008',
    verification_status: 'citation_verified',
  }),
  claim({
    id: 'trifolium-pratense-hot-flushes-meta-analysis',
    plant: 'trifolium-pratense',
    domain: 'pharmacology',
    category: 'Menopausal symptoms',
    statement:
      'A meta-analysis of eight randomised trials (ten comparisons) found that red clover isoflavone extract reduced hot flushes by 1.73 per day compared with placebo (95% CI -3.28 to -0.18; p = 0.0292).',
    evidence_level: 'systematic_review',
    study_design: 'Systematic review and meta-analysis of randomised controlled trials',
    limitations:
      'High heterogeneity between trials (I² = 87%); few and small trials. The authors say that further well-designed studies are needed to confirm the finding.',
    source_id: 'kanadys-2021',
    verification_status: 'source_verified',
  }),
]

/* ---------- pharmacokinetic (ADME) records ---------- */

type AdmeSeed = Pick<AdmeRecord, 'id' | 'compound_id' | 'phase' | 'parameter' | 'source_id'> & Partial<AdmeRecord>
const adme = (a: AdmeSeed): AdmeRecord => ({
  // value stays null unless the number was read in the source; such records are marked source_verified.
  value: null,
  unit: null,
  finding: null,
  species: null,
  dose: null,
  formulation: null,
  route: null,
  study_design: null,
  data_type: 'experimental',
  status: 'published',
  verification_status: 'citation_verified',
  last_reviewed: '2026-12-05',
  ...a,
})

export const admeRecords: AdmeRecord[] = [
  adme({
    id: 'glycyrrhizin-bioavailability-extract',
    compound_id: 'glycyrrhizin',
    phase: 'absorption',
    parameter: 'Relative bioavailability',
    finding:
      'Plasma levels of glycyrrhizin and glycyrrhetic acid were significantly lower after liquorice extract than after pure glycyrrhizin, indicating reduced bioavailability of glycyrrhizin from the extract.',
    species: 'Rat; human',
    route: 'Oral',
    formulation: 'Aqueous liquorice root extract versus pure glycyrrhizin',
    study_design: 'Comparative pharmacokinetic study',
    source_id: 'cantelli-forti-1994',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'glycyrrhizin-presystemic-hydrolysis',
    compound_id: 'glycyrrhizin',
    phase: 'metabolism',
    parameter: 'Presystemic metabolism',
    finding:
      'After oral intake glycyrrhizic acid is hydrolysed by intestinal bacteria to glycyrrhetic acid, the form that is absorbed; glycyrrhetic acid is then conjugated in the liver.',
    species: 'Human; rat',
    route: 'Oral',
    study_design: 'Review with physiologically based pharmacokinetic modelling',
    data_type: 'review_summary',
    source_id: 'ploeger-2001',
  }),
  adme({
    id: 'glycyrrhizin-biliary-excretion',
    compound_id: 'glycyrrhizin',
    phase: 'excretion',
    parameter: 'Route of elimination',
    finding:
      'Glycyrrhetic acid conjugates are excreted in bile and undergo enterohepatic cycling, which delays terminal plasma clearance.',
    species: 'Human; rat',
    study_design: 'Review with physiologically based pharmacokinetic modelling',
    data_type: 'review_summary',
    source_id: 'ploeger-2001',
  }),
  adme({
    id: 'hyperforin-oral-bioavailability',
    compound_id: 'hyperforin',
    phase: 'absorption',
    parameter: 'Oral bioavailability',
    finding:
      'Hyperforin was measured in plasma after oral administration of Hypericum extract, showing that it is absorbed in rats and in human volunteers.',
    species: 'Rat; human',
    route: 'Oral',
    formulation: 'Hypericum extract',
    study_design: 'Single- and repeated-dose pharmacokinetic study',
    source_id: 'biber-1998',
  }),
  adme({
    id: 'ephedrine-mahuang-pk',
    compound_id: 'ephedrine',
    phase: 'absorption',
    parameter: 'Plasma pharmacokinetics',
    finding:
      'Ephedrine pharmacokinetics were characterised in normotensive adults after ingestion of ma-huang (Ephedra sinica) capsules.',
    species: 'Human',
    route: 'Oral',
    formulation: 'Ma-huang (Ephedra sinica) capsules',
    study_design: 'Clinical pharmacokinetic study in healthy adults',
    source_id: 'white-1997',
  }),
  adme({
    id: 'galantamine-human-pk',
    compound_id: 'galantamine',
    phase: 'absorption',
    parameter: 'Plasma pharmacokinetics',
    finding: 'The pharmacokinetics of galanthamine were characterised in humans together with cholinesterase inhibition.',
    species: 'Human',
    study_design: 'Human pharmacokinetic and pharmacodynamic study',
    source_id: 'bickel-1991',
  }),
  adme({
    id: 'rutin-quercetin-absorption',
    compound_id: 'rutin',
    phase: 'absorption',
    parameter: 'Rate of absorption',
    finding:
      'In healthy volunteers the plasma kinetics of quercetin depended on the sugar moiety: quercetin from rutin was absorbed more slowly than quercetin from glucosides.',
    species: 'Human',
    route: 'Oral',
    study_design: 'Crossover bioavailability study in healthy volunteers',
    source_id: 'graefe-2001',
  }),

  /* ---------- numeric values, added 2026-12-05 ----------
     Each value below was read in the abstract of the cited paper and is stored exactly as
     printed there, with the dose, formulation and species it belongs to. Nothing is converted
     or averaged; values from different studies are not comparable without reading the papers. */
  adme({
    id: 'hyperforin-human-cmax',
    compound_id: 'hyperforin',
    phase: 'absorption',
    parameter: 'Cmax',
    value: '150',
    unit: 'ng/mL',
    finding: 'Maximum plasma level of approximately 150 ng/mL (approx. 280 nM).',
    species: 'Human',
    dose: '300 mg Hypericum extract, representing 14.8 mg hyperforin',
    formulation: 'Film-coated tablets',
    route: 'Oral',
    study_design: 'Pharmacokinetic study in healthy volunteers',
    source_id: 'biber-1998',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'hyperforin-human-tmax',
    compound_id: 'hyperforin',
    phase: 'absorption',
    parameter: 'Tmax',
    value: '3.5',
    unit: 'h',
    finding: 'Maximum plasma levels were reached 3.5 h after administration.',
    species: 'Human',
    dose: '300 mg Hypericum extract, representing 14.8 mg hyperforin',
    formulation: 'Film-coated tablets',
    route: 'Oral',
    study_design: 'Pharmacokinetic study in healthy volunteers',
    source_id: 'biber-1998',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'hyperforin-human-half-life',
    compound_id: 'hyperforin',
    phase: 'excretion',
    parameter: 'Half-life',
    value: '9',
    unit: 'h',
    finding: 'Half-life 9 h and mean residence time 12 h. Pharmacokinetics were linear up to 600 mg of the extract.',
    species: 'Human',
    dose: '300 mg Hypericum extract, representing 14.8 mg hyperforin',
    formulation: 'Film-coated tablets',
    route: 'Oral',
    study_design: 'Pharmacokinetic study in healthy volunteers',
    source_id: 'biber-1998',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'hyperforin-rat-cmax',
    compound_id: 'hyperforin',
    phase: 'absorption',
    parameter: 'Cmax',
    value: '370',
    unit: 'ng/mL',
    finding: 'Maximum plasma level of approximately 370 ng/mL (approx. 690 nM).',
    species: 'Rat',
    dose: '300 mg/kg Hypericum extract',
    formulation: 'Extract WS 5572, containing 5% hyperforin',
    route: 'Oral',
    study_design: 'Pharmacokinetic study in rats',
    source_id: 'biber-1998',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'hyperforin-rat-tmax',
    compound_id: 'hyperforin',
    phase: 'absorption',
    parameter: 'Tmax',
    value: '3',
    unit: 'h',
    finding: 'Maximum plasma levels were reached after 3 h.',
    species: 'Rat',
    dose: '300 mg/kg Hypericum extract',
    formulation: 'Extract WS 5572, containing 5% hyperforin',
    route: 'Oral',
    study_design: 'Pharmacokinetic study in rats',
    source_id: 'biber-1998',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'hyperforin-rat-half-life',
    compound_id: 'hyperforin',
    phase: 'excretion',
    parameter: 'Half-life',
    value: '6',
    unit: 'h',
    finding: 'Estimated half-life 6 h; estimated clearance 70 mL/min/kg.',
    species: 'Rat',
    dose: '300 mg/kg Hypericum extract',
    formulation: 'Extract WS 5572, containing 5% hyperforin',
    route: 'Oral',
    study_design: 'Pharmacokinetic study in rats',
    source_id: 'biber-1998',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'rutin-human-cmax',
    compound_id: 'rutin',
    phase: 'absorption',
    parameter: 'Cmax',
    value: '0.3',
    unit: 'µg/mL',
    finding:
      'Peak plasma level 0.3 ± 0.3 µg/mL (mean ± SD). Only quercetin glucuronides, and no free quercetin, were detected in plasma.',
    species: 'Human',
    dose: 'Equivalent to 200 mg quercetin',
    formulation: 'Quercetin-3-O-rutinoside (rutin)',
    route: 'Oral',
    study_design: 'Four-way crossover study in 12 healthy volunteers',
    source_id: 'graefe-2001',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'rutin-human-tmax',
    compound_id: 'rutin',
    phase: 'absorption',
    parameter: 'Tmax',
    value: '7.0',
    unit: 'h',
    finding: 'Peak concentrations were reached 7.0 ± 2.9 h (mean ± SD) after ingestion of rutin.',
    species: 'Human',
    dose: 'Equivalent to 200 mg quercetin',
    formulation: 'Quercetin-3-O-rutinoside (rutin)',
    route: 'Oral',
    study_design: 'Four-way crossover study in 12 healthy volunteers',
    source_id: 'graefe-2001',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'rutin-human-half-life',
    compound_id: 'rutin',
    phase: 'excretion',
    parameter: 'Half-life',
    value: '11',
    unit: 'h',
    finding: 'The terminal elimination half-life was about 11 hours for all four treatments in the study.',
    species: 'Human',
    dose: 'Equivalent to 200 mg quercetin',
    formulation: 'Quercetin-3-O-rutinoside (rutin)',
    route: 'Oral',
    study_design: 'Four-way crossover study in 12 healthy volunteers',
    source_id: 'graefe-2001',
    verification_status: 'source_verified',
  }),
  adme({
    id: 'galantamine-human-half-life',
    compound_id: 'galantamine',
    phase: 'excretion',
    parameter: 'Half-life',
    value: '5.68',
    unit: 'h',
    finding:
      'Mean terminal half-life 5.68 h (95% confidence interval 5.17 to 6.25 h); first-order pharmacokinetics and complete oral bioavailability were reported.',
    species: 'Human',
    dose: '5 and 10 mg galanthamine hydrobromide',
    study_design: 'Human pharmacokinetic and pharmacodynamic study',
    source_id: 'bickel-1991',
    verification_status: 'source_verified',
  }),

  adme({
    id: 'ecdysterone-human-pk',
    compound_id: 'ecdysterone',
    phase: 'absorption',
    parameter: 'Plasma pharmacokinetics',
    finding:
      'Plasma pharmacokinetics were measured after single oral doses of 100 to 1400 mg. With 350 mg and 450 mg twice daily for 14 days there was a slight accumulation (mean accumulation ratio 1.31).',
    species: 'Human',
    dose: '100 to 1400 mg single dose; 350 or 450 mg twice daily for 14 days',
    formulation: 'Purified 20-hydroxyecdysone (BIO101)',
    route: 'Oral',
    study_design: 'Phase 1 single and 14-day multiple ascending dose study',
    source_id: 'dioh-2023',
    verification_status: 'source_verified',
  }),
]

/* ---------- research questions (AI-generated hypotheses, always labelled as such) ---------- */

type QSeed = Pick<ResearchQuestion, 'id' | 'title' | 'rationale' | 'gap_type'> & Partial<ResearchQuestion>
const question = (q: QSeed): ResearchQuestion => ({
  origin: 'ai_hypothesis',
  plant_id: null,
  compound_id: null,
  source_ids: [],
  status: 'published',
  verification_status: 'unverified',
  last_reviewed: '2026-12-05',
  ...q,
})

export const researchQuestions: ResearchQuestion[] = [
  question({
    id: 'q-ungernia-galantamine-variation',
    title: 'How does galanthamine content vary between Ungernia victoris populations in Surxondaryo?',
    rationale:
      'All curated occurrence records of this narrow-range species are from Surxondaryo region, and DiNuPharm holds no published concentration measurement for Uzbekistan material. Population-level phytochemical data would inform both sourcing and conservation.',
    gap_type: 'understudied_plant',
    plant_id: 'ungernia-victoris',
    compound_id: 'galantamine',
    source_ids: ['berkov-2009', 'gbif'],
  }),
  question({
    id: 'q-ziziphora-pulegone-exposure',
    title: 'What is the pulegone exposure from traditional Ziziphora clinopodioides infusions?',
    rationale:
      'DiNuPharm holds in-vitro pharmacology for this species but no toxicological or pharmacokinetic record. Quantifying pulegone in infusions prepared as used locally would be a first step toward a safety assessment.',
    gap_type: 'limited_toxicity',
    plant_id: 'ziziphora-clinopodioides',
    compound_id: 'pulegone',
    source_ids: ['ozturk-2007', 'smejkal-2016'],
  }),
  question({
    id: 'q-capparis-flavonoid-pk',
    title: 'Is flavonoid bioavailability from caper fruit preparations comparable to that from purified rutin?',
    rationale:
      'Clinical trials of caper fruit extract exist, but DiNuPharm contains no pharmacokinetic record for any Capparis spinosa preparation. Human data for rutin come from other dietary sources.',
    gap_type: 'missing_adme',
    plant_id: 'capparis-spinosa',
    compound_id: 'rutin',
    source_ids: ['huseini-2013', 'graefe-2001'],
  }),
  question({
    id: 'q-ephedra-uz-alkaloid-profile',
    title: 'What is the ephedrine-alkaloid profile of Ephedra equisetina growing in Uzbekistan?',
    rationale:
      'Pharmacological and safety evidence in DiNuPharm comes from ma-huang products based mainly on other Ephedra species. Species- and region-specific alkaloid content is not yet established.',
    gap_type: 'compound_investigation',
    plant_id: 'ephedra-equisetina',
    compound_id: 'ephedrine',
    source_ids: ['abourashed-2003', 'white-1997'],
  }),
  question({
    id: 'q-hypericum-origin-status',
    title: 'Is Hypericum perforatum native to Uzbekistan, and how widely is it distributed?',
    rationale:
      'GBIF holds occurrence records from several regions, yet the origin status could not be confirmed from POWO during curation. A check against FloraCA and the Flora of Uzbekistan is needed before any status is assigned.',
    gap_type: 'distribution',
    plant_id: 'hypericum-perforatum',
    source_ids: ['powo', 'gbif'],
  }),
  question({
    id: 'q-cichorium-toxicology',
    title: 'Which toxicological studies are missing for Cichorium intybus root preparations?',
    rationale:
      'A published review states that toxicological data on the species are limited. A structured gap analysis of acute, sub-chronic and reproductive toxicity studies would clarify research priorities.',
    gap_type: 'limited_toxicity',
    plant_id: 'cichorium-intybus',
    source_ids: ['street-2013'],
  }),
  question({
    id: 'q-peganum-clinical-interactions',
    title: 'Are clinically relevant drug interactions documented for Peganum harmala preparations?',
    rationale:
      'In-vitro inhibition of human MAO-A is recorded, together with a case of intoxication, but DiNuPharm holds no clinical interaction study. A systematic search of case literature and pharmacovigilance databases would establish whether the in-vitro signal translates into documented interactions.',
    gap_type: 'clinical_evidence',
    plant_id: 'peganum-harmala',
    source_ids: ['herraiz-2010', 'frison-2008'],
  }),

  question({
    id: 'q-lappaconitine-human-pk',
    title: 'What are the pharmacokinetics of lappaconitine hydrobromide and its metabolites in humans?',
    rationale:
      'Lappaconitine hydrobromide is the main component of marketed antiarrhythmic medicines, yet DiNuPharm holds no absorption, distribution, metabolism or excretion record for it.',
    gap_type: 'missing_adme',
    plant_id: 'aconitum-leucostomum',
    compound_id: 'lappaconitine',
    source_ids: ['rogov-2024', 'sadikov-1988'],
  }),
  question({
    id: 'q-turkesterone-human-exposure',
    title: 'Does turkesterone from Ajuga turkestanica reach measurable plasma levels in humans?',
    rationale:
      'A Phase 1 study describes the pharmacokinetics of purified 20-hydroxyecdysone, but DiNuPharm holds no pharmacokinetic record for turkesterone, the main ecdysteroid of the plant fraction studied.',
    gap_type: 'missing_adme',
    plant_id: 'ajuga-turkestanica',
    compound_id: 'turkesterone',
    source_ids: ['guibout-2015', 'dioh-2023'],
  }),
  question({
    id: 'q-aconitum-leucostomum-uzbekistan',
    title: 'Does Aconitum leucostomum grow in Uzbekistan, and where does the raw material for allapinin come from?',
    rationale:
      'The medicine was developed in Tashkent, but no source confirming that the species grows in Uzbekistan has been read, so its origin status is recorded as uncertain.',
    gap_type: 'distribution',
    plant_id: 'aconitum-leucostomum',
    source_ids: ['sadikov-1988'],
  }),
  question({
    id: 'q-lagochilin-human-evidence',
    title: 'Is there a controlled human study of the hemostatic effect of Lagochilus inebrians or lagochilin?',
    rationale:
      'The cited review names lagochilin and its derivatives as promising hemostatic agents on the basis of animal experiments, and DiNuPharm holds no human study and no pharmacokinetic record for lagochilin.',
    gap_type: 'clinical_evidence',
    plant_id: 'lagochilus-inebrians',
    compound_id: 'lagochilin',
    source_ids: ['mamadalieva-2021'],
  }),
]
