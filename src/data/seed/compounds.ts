import type { Compound, PlantCompound } from '../../lib/types'

/**
 * Compound identity fields (formula, molecular weight, PubChem CID) are curated values
 * that have NOT yet been cross-checked against PubChem from the build environment.
 * They are therefore marked "unverified"; the compound profile compares them with the
 * live PubChem record and reports any mismatch.
 */
type Seed = Partial<Compound> & Pick<Compound, 'id' | 'name' | 'compound_class'>
const compound = (c: Seed): Compound => ({
  subclass: null,
  formula: null,
  molecular_weight: null,
  pubchem_cid: null,
  inchikey: null,
  synonyms: [],
  description: null,
  description_source_id: null,
  status: 'published',
  verification_status: 'unverified',
  last_reviewed: '2026-12-05',
  ...c,
})

export const compounds: Compound[] = [
  compound({ id: 'glycyrrhizin', name: 'Glycyrrhizin', compound_class: 'Saponin', subclass: 'Triterpenoid saponin', formula: 'C42H62O16', molecular_weight: 822.9, pubchem_cid: 14982, synonyms: ['Glycyrrhizic acid', 'Glycyrrhizinic acid'] }),
  compound({ id: 'glycyrrhetinic-acid', name: '18β-Glycyrrhetinic acid', compound_class: 'Terpenoid', subclass: 'Pentacyclic triterpenoid', formula: 'C30H46O4', molecular_weight: 470.7, pubchem_cid: 10114, synonyms: ['Enoxolone', 'Glycyrrhetic acid'] }),
  compound({ id: 'harmine', name: 'Harmine', compound_class: 'Alkaloid', subclass: 'β-Carboline', formula: 'C13H12N2O', molecular_weight: 212.25, pubchem_cid: 5280953 }),
  compound({ id: 'harmaline', name: 'Harmaline', compound_class: 'Alkaloid', subclass: 'Dihydro-β-carboline', formula: 'C13H14N2O', molecular_weight: 214.26, pubchem_cid: 3564 }),
  compound({ id: 'hyperforin', name: 'Hyperforin', compound_class: 'Phloroglucinol', subclass: 'Prenylated phloroglucinol', formula: 'C35H52O4', molecular_weight: 536.8, pubchem_cid: 441298 }),
  compound({ id: 'pulegone', name: 'Pulegone', compound_class: 'Terpenoid', subclass: 'Monoterpene ketone', formula: 'C10H16O', molecular_weight: 152.23, pubchem_cid: 442495 }),
  compound({ id: 'rutin', name: 'Rutin', compound_class: 'Flavonoid', subclass: 'Flavonol glycoside', formula: 'C27H30O16', molecular_weight: 610.5, pubchem_cid: 5280805, synonyms: ['Quercetin-3-O-rutinoside'] }),
  compound({ id: 'quercetin', name: 'Quercetin', compound_class: 'Flavonoid', subclass: 'Flavonol', formula: 'C15H10O7', molecular_weight: 302.23, pubchem_cid: 5280343 }),
  compound({ id: 'isorhamnetin', name: 'Isorhamnetin', compound_class: 'Flavonoid', subclass: 'O-methylated flavonol', formula: 'C16H12O7', molecular_weight: 316.26, pubchem_cid: 5281654 }),
  compound({ id: 'ephedrine', name: 'Ephedrine', compound_class: 'Alkaloid', subclass: 'Phenethylamine alkaloid', formula: 'C10H15NO', molecular_weight: 165.23, pubchem_cid: 9294 }),
  compound({ id: 'pseudoephedrine', name: 'Pseudoephedrine', compound_class: 'Alkaloid', subclass: 'Phenethylamine alkaloid', formula: 'C10H15NO', molecular_weight: 165.23, pubchem_cid: 7028 }),
  compound({ id: 'galantamine', name: 'Galantamine', compound_class: 'Alkaloid', subclass: 'Amaryllidaceae alkaloid', formula: 'C17H21NO3', molecular_weight: 287.35, pubchem_cid: 9651, synonyms: ['Galanthamine'] }),
  compound({ id: 'aucubin', name: 'Aucubin', compound_class: 'Glycoside', subclass: 'Iridoid glycoside', formula: 'C15H22O9', molecular_weight: 346.33, pubchem_cid: 91458 }),
  compound({ id: 'chicoric-acid', name: 'Chicoric acid', compound_class: 'Phenolic acid', subclass: 'Hydroxycinnamic acid derivative', formula: 'C22H18O12', molecular_weight: 474.4, pubchem_cid: 5281764, synonyms: ['Cichoric acid'] }),
  compound({ id: 'carvacrol', name: 'Carvacrol', compound_class: 'Terpenoid', subclass: 'Monoterpenoid phenol', formula: 'C10H14O', molecular_weight: 150.22, pubchem_cid: 10364 }),
  compound({ id: 'chamazulene', name: 'Chamazulene', compound_class: 'Terpenoid', subclass: 'Azulene sesquiterpenoid', formula: 'C14H16', molecular_weight: 184.28, pubchem_cid: 10719 }),
  compound({ id: 'lappaconitine', name: 'Lappaconitine', compound_class: 'Alkaloid', subclass: 'Diterpenoid alkaloid', formula: 'C32H44N2O8', molecular_weight: 584.7, synonyms: ['Allapinin (hydrobromide)', 'Allapinine'] }),
  compound({ id: 'ecdysterone', name: '20-Hydroxyecdysone', compound_class: 'Terpenoid', subclass: 'Ecdysteroid', formula: 'C27H44O7', molecular_weight: 480.6, pubchem_cid: 5459840, synonyms: ['Ecdysterone', 'BIO101', 'β-Ecdysone'] }),
  compound({ id: 'turkesterone', name: 'Turkesterone', compound_class: 'Terpenoid', subclass: 'Ecdysteroid', formula: 'C27H44O8', molecular_weight: 496.6 }),
  compound({ id: 'artemisinin', name: 'Artemisinin', compound_class: 'Terpenoid', subclass: 'Sesquiterpene lactone', formula: 'C15H22O5', molecular_weight: 282.33, synonyms: ['Qinghaosu'] }),
  compound({ id: 'lagochilin', name: 'Lagochilin', compound_class: 'Terpenoid', subclass: 'Diterpenoid', formula: 'C20H36O5', molecular_weight: 356.5, synonyms: ['Lagochiline'] }),
  compound({ id: 'formononetin', name: 'Formononetin', compound_class: 'Flavonoid', subclass: 'Isoflavone', formula: 'C16H12O4', molecular_weight: 268.26 }),
  compound({ id: 'biochanin-a', name: 'Biochanin A', compound_class: 'Flavonoid', subclass: 'Isoflavone', formula: 'C16H12O5', molecular_weight: 284.26 }),
]

type LinkSeed = Pick<PlantCompound, 'plant_id' | 'compound_id' | 'source_id'> & Partial<PlantCompound>
const link = (l: LinkSeed): PlantCompound => ({
  id: `${l.plant_id}--${l.compound_id}--${l.source_id}`.slice(0, 80),
  plant_part: null,
  // No measured concentration is stored: none has been extracted and checked against a publication yet.
  concentration: null,
  concentration_unit: null,
  note: null,
  status: 'published',
  verification_status: 'citation_verified',
  last_reviewed: '2026-12-05',
  ...l,
})

export const plantCompounds: PlantCompound[] = [
  link({ plant_id: 'glycyrrhiza-glabra', compound_id: 'glycyrrhizin', source_id: 'pastorino-2018', plant_part: 'Root' }),
  link({ plant_id: 'glycyrrhiza-glabra', compound_id: 'glycyrrhetinic-acid', source_id: 'ploeger-2001', plant_part: 'Root', note: 'Aglycone of glycyrrhizin; formed from glycyrrhizin by intestinal bacteria after oral intake.' }),
  link({ plant_id: 'peganum-harmala', compound_id: 'harmine', source_id: 'herraiz-2010', plant_part: 'Seed; root' }),
  link({ plant_id: 'peganum-harmala', compound_id: 'harmaline', source_id: 'herraiz-2010', plant_part: 'Seed' }),
  link({ plant_id: 'hypericum-perforatum', compound_id: 'hyperforin', source_id: 'biber-1998', plant_part: 'Flowering aerial parts (extract)' }),
  link({ plant_id: 'ziziphora-clinopodioides', compound_id: 'pulegone', source_id: 'ozturk-2007', plant_part: 'Aerial parts (essential oil)' }),
  link({ plant_id: 'capparis-spinosa', compound_id: 'rutin', source_id: 'zhang-2018' }),
  link({ plant_id: 'capparis-spinosa', compound_id: 'quercetin', source_id: 'zhang-2018' }),
  link({ plant_id: 'hippophae-rhamnoides', compound_id: 'isorhamnetin', source_id: 'suryakumar-2011', plant_part: 'Fruit; leaf' }),
  link({ plant_id: 'hippophae-rhamnoides', compound_id: 'quercetin', source_id: 'suryakumar-2011', plant_part: 'Fruit; leaf' }),
  link({ plant_id: 'achillea-millefolium', compound_id: 'chamazulene', source_id: 'ali-2017', plant_part: 'Flowering aerial parts (essential oil)' }),
  link({ plant_id: 'ephedra-equisetina', compound_id: 'ephedrine', source_id: 'abourashed-2003', plant_part: 'Green stem', note: 'Reported for Ephedra species used as ma huang. Alkaloid content of Uzbekistan populations: not yet established.' }),
  link({ plant_id: 'ephedra-equisetina', compound_id: 'pseudoephedrine', source_id: 'abourashed-2003', plant_part: 'Green stem', note: 'Reported for Ephedra species used as ma huang. Alkaloid content of Uzbekistan populations: not yet established.' }),
  link({ plant_id: 'ungernia-victoris', compound_id: 'galantamine', source_id: 'berkov-2009', plant_part: 'Leaf' }),
  link({ plant_id: 'plantago-major', compound_id: 'aucubin', source_id: 'samuelsen-2000', plant_part: 'Leaf' }),
  link({ plant_id: 'cichorium-intybus', compound_id: 'chicoric-acid', source_id: 'street-2013' }),
  link({ plant_id: 'origanum-vulgare', compound_id: 'carvacrol', source_id: 'sharifi-rad-2018', plant_part: 'Aerial parts (essential oil)' }),
  link({
    plant_id: 'mentha-longifolia',
    compound_id: 'pulegone',
    source_id: 'mikaili-2013',
    note: 'The cited review names pulegone as the main compound of the plant. No plant part or concentration is stated in its abstract.',
    verification_status: 'source_verified',
  }),
  link({ plant_id: 'aconitum-leucostomum', compound_id: 'lappaconitine', source_id: 'sadikov-1988', plant_part: 'Aerial parts', note: 'The paper describes the industrial process for obtaining lappaconitine hydrobromide (allapinine) from this plant.', verification_status: 'source_verified' }),
  link({ plant_id: 'ajuga-turkestanica', compound_id: 'turkesterone', source_id: 'guibout-2015', note: 'Turkesterone was the main ecdysteroid of the plant fraction studied.', verification_status: 'source_verified' }),
  link({ plant_id: 'ajuga-turkestanica', compound_id: 'ecdysterone', source_id: 'guibout-2015', verification_status: 'source_verified' }),
  link({ plant_id: 'artemisia-annua', compound_id: 'artemisinin', source_id: 'tu-2011', note: 'Isolated from qinghao by a low-temperature extraction.', verification_status: 'citation_verified' }),
  link({
    plant_id: 'lagochilus-inebrians',
    compound_id: 'lagochilin',
    source_id: 'mamadalieva-2021',
    // The value is kept in the note, not as a concentration: only a measurement that was read may be stored as a number.
    note: 'The review cites 2.3% lagochilin for a sample from Samarkand province. The original measurement has not been read, so no concentration is stored.',
    verification_status: 'citation_verified',
  }),
  link({ plant_id: 'trifolium-pratense', compound_id: 'formononetin', source_id: 'kanadys-2021', note: 'One of the two main isoflavone aglycones of red clover.', verification_status: 'source_verified' }),
  link({ plant_id: 'trifolium-pratense', compound_id: 'biochanin-a', source_id: 'kanadys-2021', note: 'One of the two main isoflavone aglycones of red clover.', verification_status: 'source_verified' }),
]
