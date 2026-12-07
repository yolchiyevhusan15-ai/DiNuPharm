# Data curation and provenance

## Rules

1. **Nothing is invented.** A value is stored only if a cited source states it. Missing
   information is shown as "Not yet established".
2. **Every claim keeps its provenance**: source, DOI or URL, publication date, evidence
   category, study design and limitations.
3. **Evidence levels are never merged.** Traditional use, in vitro, animal, case report,
   clinical trial, systematic review and narrative review are separate categories and are
   displayed separately.
4. **Growing in Uzbekistan is not the same as native to Uzbekistan.** Origin status
   (native, endemic, cultivated, introduced, uncertain) is recorded with its own source.
   If the sources disagree or are silent, the status is `uncertain`.
5. **Predictions are not experiments.** ADME records carry a data type (experimental,
   predicted, review summary) that is always shown.
6. **AI suggestions are hypotheses.** They are labelled as such and never counted as
   evidence.
7. **No scraping** where an official API or permitted download exists. Sources without
   either are linked, not copied, until permission is obtained.

## Verification status

| Status | Meaning |
| --- | --- |
| Checked against source (`source_verified`) | A curator compared the record with the abstract or page of the cited source |
| Citation verified (`citation_verified`) | The reference exists and its metadata was confirmed (Crossref), but the statement has not yet been compared with the full text |
| Awaiting verification (`unverified`) | Not yet checked. Shown with a caution label |

## State of the initial dataset (2026-12-05)

- 17 plant species, 19 compounds, 54 sources, 48 claims, 18 pharmacokinetic findings,
  72 occurrence records, 10 research questions.
- A compound is presented as a medicine only when a finding with the category
  `Medical use` and its own source says so (galantamine: Cochrane review; lappaconitine
  hydrobromide: the active ingredient of Allapinin). `Investigational use` marks a compound
  under clinical trial (20-hydroxyecdysone, phase 1). Every other compound is shown as
  "under study". When no finding names a compound itself, its card shows the strongest
  finding about a preparation of the source plant and says so in words.
- *Aconitum leucostomum* is stored with origin status `uncertain`: no source read so far
  confirms that it grows in Uzbekistan. *Ajuga turkestanica* is stored as native on the
  statement of the cited paper; its POWO page has not been read yet.
- Journal references were confirmed through the Crossref API. Most claims are therefore
  `citation_verified`; those compared with an abstract are `source_verified`.
- Ten numeric pharmacokinetic values are stored (hyperforin in rats and humans, rutin and
  galantamine in humans). Each was read in the abstract of the cited paper and is stored as
  printed, with its dose, formulation and species. The other eight records are qualitative.
  No compound concentration is stored yet.
- One conservation status is stored: *Tribulus terrestris*, Least Concern in the global IUCN
  Red List, read on the POWO taxon page. No Red Book of Uzbekistan status has been entered.
- Compound identifiers (PubChem CID, formula, molecular weight) are marked `unverified`.
  The compound page compares the stored values with PubChem live each time it opens and
  shows any mismatch.
- Origin status follows the POWO taxon pages read on 2026-12-05. Fourteen species list
  Uzbekistan as native there. *Hypericum perforatum* is stored as `uncertain` and has an open
  research question.
- Occurrence records come from GBIF (iNaturalist research-grade observations and herbarium
  specimens, among them datasets of the Academy of Sciences of Uzbekistan). Each keeps its
  GBIF identifier, dataset key, licence and link. Regions were assigned by point-in-polygon
  against geoBoundaries ADM1 polygons (`scripts/build-occurrences.mjs`).
- Habitat is empty for all species, and conservation status for fourteen of them: no
  permitted source has been curated yet.

- Three species were added later on 2026-12-05: *Tribulus terrestris*, *Mentha longifolia* and
  *Melissa officinalis*. POWO lists Uzbekistan under "Native to" for all three. Their eight
  findings were compared with the abstracts of the cited papers; reference metadata was read
  on PubMed and PubMed Central rather than through the Crossref API, and
  `metadata_verified_via` says so. One review (Shakeri 2016) is stored as
  `citation_verified` with no finding taken from it, because its abstract was not read.
  Still open for these three species: GBIF taxon key (so no photograph and no live GBIF
  panel yet), curated occurrence records, parts used, compound links for *Tribulus* and
  *Melissa*, and an Uzbek common name for *Mentha longifolia*. A curator can fill the GBIF
  key in Admin with the GBIF prefill.

## Sources that need a decision or permission

| Source | Situation | What is needed |
| --- | --- | --- |
| FloraCA | No public API or licence statement; registration is approved by the administrators | Written permission from the Institute of Botany to reuse data |
| FloraGridMap | The site did not load on the access date | Access terms, once reachable |
| Kew MPNS | Data extracts are delivered by agreement | Contact with Kew |
| Kew POWO | No documented API; WCVP is available as a download | Decide whether to import the WCVP checklist |
| Crossref, NCBI | Ask API users for a contact address | Set `VITE_CONTACT_EMAIL` |

## Adding or changing records

In the application: Admin → choose the record type → New. Forms validate every field, and
references can be prefilled from Crossref by DOI, taxa from GBIF, and compounds from
PubChem. A curator saves a draft and submits it for review; an admin publishes it. Every
change is stored in the revision history with the previous and new version.

In bulk: edit `src/data/seed`, run `npm test` (the seed tests check that every record
points to an existing source, plant and compound, and that every source has a DOI, PMID or
URL), then `npm run seed:sql` and load `supabase/seed.sql`.

## Attribution

Each plant and compound profile lists the sources used on that page with links, and names
the external services (GBIF, POWO, PubChem, LOTUS/Wikidata, Europe PMC, PubMed, Crossref,
ClinicalTrials.gov) next to the data they supply. Photographs are shown only when GBIF
reports an open licence, with the author and licence beside the image. Map tiles are
© OpenStreetMap contributors.

## The species checklist (500+ species)

The catalog combines two kinds of record, and the interface always says which is which.

- **Curated profiles** (51): written by hand from sources that were read, as described above.
- **Checklist records** (481): species of Table S1 of Abduraimov et al. 2023
  (doi:10.3390/plants12162950, CC BY 4.0), a checklist of medicinal plants of the arid
  regions of Uzbekistan built on field studies in 2012-2022. The table prints 529 names in
  70 families and nothing else: no uses, plant parts or regions per species.

How the checklist is built (`scripts/checklist`, run by the "Checklist data" workflow):

1. The text of Table S1 is kept in `scripts/checklist/source/table-s1.txt`, unchanged.
2. Every printed name is sent to the GBIF Backbone Taxonomy (`species/match`). Names are
   grouped by the accepted species GBIF resolves them to, so a synonym or a subspecies never
   becomes a second species: 529 printed names give 522 species. Seven of them already had a
   curated profile, which is kept.
3. For each species GBIF is asked for its occurrence records in Uzbekistan, by region.
4. The result is `src/data/checklist/abduraimov-2023.json`. It is merged with the database
   records in the browser (`src/data/checklist/index.ts`) and is never written to the
   curated tables.

What a checklist record does and does not claim:

- It claims that the source counts the species among the medicinal plants of the arid regions
  of Uzbekistan. It claims no use, compound, effect or safety property.
- The checklist does not say whether a species is native. Origin status is taken from the
  World Checklist of Vascular Plants (Kew), read through the GBIF species API: `native` or
  `introduced` where WCVP lists Uzbekistan with that status (source `govaerts-2021`), and
  `uncertain` where WCVP does not list Uzbekistan, marks the species absent, or has no
  record. The note on each record says which; none of it has been checked by a curator.
- "Name checked against a taxonomic source" is granted only for an exact match to an accepted
  GBIF species (494 of 515). Fifteen names matched only approximately (misprints in the
  table) and six are listed by GBIF as doubtful; these wait for a curator. No name has been
  compared with Plants of the World Online by DiNuPharm; the authors of the checklist report
  having done so.
- GBIF occurrence counts are shown as GBIF's, with the build date. 63 checklist species have
  no GBIF record for Uzbekistan; the checklist remains their only evidence of occurrence.

The six verification statements (`src/lib/verification.ts`) and the database statistics are
computed from the records each time a page is drawn. A statement is never inferred from
another one.

## Profiles added from the checklist (2026-12-07)

Five checklist species were given a curated profile: *Artemisia annua*, *Lagochilus
inebrians*, *Urtica dioica*, *Rosa canina* and *Trifolium pratense*. Each finding names how
far its source was read:

- `source_verified`: the full text, or the part of it named in the reference's note, was read
  (the Lagochilus review up to its table of hemostatic experiments; the red clover
  meta-analysis).
- `citation_verified`: entered from the abstract or from excerpts (artemisinin history,
  nettle and rosehip meta-analyses). Their limitations say so.

Rules that were applied and should be kept:

- A number cited second-hand is not stored as a number. The Lagochilus review cites 2.3%
  lagochilin for a sample from Samarkand province; the value is kept in the note of the
  link and `concentration` stays empty until the original measurement has been read.
- A finding belongs to the plant or to the compound, never to both.
- Origin status stays `uncertain` when the source lists the species for Uzbekistan without
  saying that it is native.
- No PubChem CID was entered for the four new compounds; their formulas and masses still have
  to be compared with PubChem.

## What public databases hold for each species (2026-12-07)

`scripts/checklist/enrich.py`, run by the "Species enrichment" workflow in six parallel parts,
asks for each checklist species: the WCVP distribution (through GBIF), names on Wikidata
(Uzbek and Russian labels; English from Wikidata only), the number of LOTUS structure-organism
pairs held on Wikidata with their references, Europe PMC counts (papers naming the species in
the title or abstract, those also naming Uzbekistan, open-access reviews) and studies in
ClinicalTrials.gov that name the species as an intervention. `compact_enrichment.py` writes
`src/data/checklist/enrichment.json`. The profile shows these as the databases' counts, with
links; a count is not a finding. Phytochemistry is marked as reported only where LOTUS holds
referenced compounds. Nine species have a Europe PMC count missing because the API timed out.
Names from Wikidata have not been checked by a curator.

## Profiles added from open-access reviews (2026-12-08)

29 checklist species were given a curated profile with 47 findings. For each species the
most-cited open-access review in Europe PMC whose title names the genus was read in the
abstract (for *Lythrum salicaria* and *Prosopis farcta*, an experimental study). Rules:

- Traditional uses are entered as `traditional`; activities summarised by a review as
  `narrative_review`; the Lythrum cell study as `in_vitro`; the Prosopis rat study as `animal`.
  No review summary is entered as a clinical result.
- Every finding is `citation_verified` and its limitations say that only the abstract was read.
- All 26 DOIs, and those of WCVP and LOTUS, were resolved in the Crossref REST API on
  2026-12-08: titles and first authors match and none is marked retracted. The Descurainia
  review has no DOI in Europe PMC or Crossref and is cited by PMID and PMC link.
- Abstracts that were not about pharmacology or use (Cynanchum acutum, Imperata cylindrica,
  Lactuca serriola, Phragmites australis, Populus euphratica) gave no finding. A statement
  about the whole genus (Rubia) says so in its limitations.
- Origin status follows WCVP as for checklist records; Uzbek and Russian names are Wikidata
  labels.

## Mechanisms and learning questions

`src/data/mechanisms.ts` holds an ordered form of each mechanism that a finding states. An
entry must point at a published finding with a `mechanism`; "established" is allowed only
when that finding is an observation (in vitro, animal or human), and a mechanism suggested in
a review is "proposed". The "without the compound" column is textbook background and is
labelled as such on the page.

The questions of the Learning Centre are generated by `src/lib/quiz.ts` from the records, so
a wrong record gives a wrong question: correct the record, not the question.
