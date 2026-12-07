# DiNuPharm

A research platform on medicinal plants recorded in Uzbekistan: botany, phytochemistry,
pharmacology, pharmacokinetics (ADME), safety, distribution maps and a research library.
Every scientific statement carries its source, a DOI or URL, a publication date and an
evidence category. Where nothing has been curated the interface says
**"Not yet established"** instead of filling the gap.

> DiNuPharm is a research and curation tool. It is not medical advice, and no record in it
> has been validated by a regulatory or clinical body.

## What is in the application

| Area | Route | What it does |
| --- | --- | --- |
| Dashboard | `/` | Counts, evidence overview, featured species, open research gaps |
| Medicinal Plants | `/plants`, `/plants/:id` | Search and filter; profile with eight tabs (overview, botany, distribution, phytochemistry, pharmacology, pharmacokinetics, safety, references) |
| Medicines & Compounds | `/compounds`, `/compounds/:id` | For each compound: source plant, use, key pharmacokinetic values and open questions; then identity, 3D structure from PubChem, LOTUS occurrences |
| Pharmacology | `/pharmacology` | Claims separated into traditional use, in vitro, animal, case report, clinical trial and review |
| PhytoADME | `/adme` | Pharmacokinetic findings by phase, with species, route, formulation and study design; filters for compound, stage, species, study design and data type; study comparison charts |
| Safety & Interactions | `/safety` | Adverse effects, toxicity, drug interactions |
| GeoPhyto Map | `/map` | Curated GBIF occurrences on a Leaflet map, with live GBIF search |
| Promising Directions | `/opportunities` | Knowledge map (what is on record and what is missing per compound), gaps computed from the data, AI suggestions labelled as hypotheses |
| Mechanism Explorer | `/mechanisms` | Step-by-step view of each mechanism that a finding in the database states, with the comparison column labelled as textbook background |
| Learning Centre | `/learn` | Quiz at four levels, flashcards, matching, sorting by evidence and a scored challenge; every question is generated from a record |
| Research Library | `/library` | References with DOI, PMID, citation export (BibTeX, RIS), live Europe PMC and PubMed search |
| Compound Comparison | `/compare` | Side-by-side comparison of up to four compounds |
| Methodology | `/about` | Evidence rules and the source integration matrix |
| Admin & Curation | `/admin` | Add, edit, review, approve and archive records; revision history; roles |


### 500+ species

The catalog holds 532 species: 51 curated profiles and 481 species of a published checklist
(Abduraimov et al. 2023, Table S1, CC BY 4.0), matched in the GBIF Backbone Taxonomy by
`scripts/checklist`. A checklist record states only that the species is counted among the
medicinal plants of the arid regions of Uzbekistan; uses, compounds and effects are added
only by curation. For every checklist species, what public databases hold (WCVP status in
Uzbekistan, Wikidata names, LOTUS compound counts, Europe PMC paper counts, registered
studies in ClinicalTrials.gov) is fetched by the "Species enrichment" workflow and shown as
the database's own data. See `docs/DATA_CURATION.md`, "The species checklist".

### Importing plants from a file

Curators can upload a CSV or JSON file under **Admin → Import a file**. Every row is checked
(required fields, a reference for each stated fact, unknown references, duplicates and
synonyms) and the rows that pass are saved as "in review". Nothing is published by an import
and no existing record is replaced. Each import is logged and can be rolled back, which
archives its records that are still waiting for review. The log is the table
`import_batches` (migration `20261207000004`), or the browser in demo mode.

## Interface languages

The interface is available in English and Uzbek (Latin script). The switch is in the top bar
(globe button) and at the top of the mobile menu; the choice is kept in the browser. A browser
set to Uzbek starts in Uzbek, every other browser in English.

- English is the source language. Wrap any new interface string in `tr('…')` (or `trn('…', …)`
  when it contains React nodes) from `src/lib/i18n.tsx` and add its Uzbek text to
  `src/locales/uz.ts`. Placeholders are written `{0}`, `{1}`.
- `npm test` fails if a string used in the code has no Uzbek entry (`src/lib/i18n.test.ts`).
- Curated scientific records (findings, limitations, pharmacokinetic notes, research
  questions, plant notes) of the starting dataset have Uzbek versions in
  `src/locales/content.uz.ts`, keyed by the English text and shown through `trd()`. The
  English text stays the reference; a record added later without an entry there is shown
  as written. `npm test` fails if a text of the starting dataset has no Uzbek version.
  Reference titles stay in their original language.
- The curation workspace under `/admin` is still English only.

## Requirements

- Node.js 22 or newer, npm 10 or newer
- Optional: a Supabase project (PostgreSQL) for shared data and sign-in
- Optional, for the database tests only: PostgreSQL 15+ binaries (`initdb`, `pg_ctl`, `psql`)

## Quick start

```bash
npm install
cp .env.example .env      # leave the values empty to run in demo mode
npm run dev               # http://localhost:5173
```

With no Supabase variables set the application runs in **demo mode**: it reads the curated
seed in `src/data/seed`, keeps edits in the browser's local storage, and offers sample
viewer, curator and admin accounts on the sign-in page. A "Demo data" badge in the top bar
shows that demo mode is active. The scientific records are the same real, cited records in
both modes.

## Environment variables

All variables are read by Vite at build time. Only values that are safe in a browser belong
here, because everything prefixed with `VITE_` ends up in the client bundle.

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | for Supabase mode | Project URL, for example `https://<ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | for Supabase mode | The **publishable** key (`sb_publishable_…`). Row level security decides what it may do. |
| `VITE_CONTACT_EMAIL` | no | Contact address sent to Crossref (`mailto`) and NCBI (`email`), which both ask API users to identify themselves |

Never put a Supabase **secret** or `service_role` key, or any other private key, in a
`VITE_` variable or in this repository. The application does not need one. `.env` files are
ignored by git; `.env.example` holds placeholders only.

## Database setup (Supabase)

1. Create a Supabase project.
2. Apply the migrations in `supabase/migrations` in order. With the Supabase CLI:
   ```bash
   supabase link --project-ref <ref>
   supabase db push
   ```
   or paste each file into the SQL editor.
3. Load the seed: run `supabase/seed.sql` in the SQL editor. The file is idempotent, so
   running it twice changes nothing.
4. Put the project URL and publishable key in `.env` and restart `npm run dev`.
5. Create your account on the sign-in page, then make it an administrator once, in the
   SQL editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.org';
   ```
   After that, roles are managed in the application under Admin → Accounts.

`supabase/seed.sql` is generated from the TypeScript seed, so demo mode and the database
start from the same records. Regenerate it after changing `src/data/seed`:

```bash
npm run seed:sql
```

### Roles and the curation workflow

| Role | Can do |
| --- | --- |
| Visitor (not signed in) | Read published records |
| Viewer | Same as a visitor, plus a profile |
| Curator | Create drafts, edit, submit for review, read unpublished records and the revision history |
| Admin | Everything a curator can do, plus publish, archive, delete and change roles |

The rules are enforced in PostgreSQL (row level security and triggers), not only in the
interface: a curator who edits a published record sends it back to review, new accounts are
always viewers, and every insert, update and delete is written to `revisions`.

## External data sources

Live sources are called from the browser through official, documented APIs. No website is
scraped. Each source has its own request queue and cache in `src/lib/external/http.ts`.

| Source | How it is used | Code |
| --- | --- | --- |
| GBIF | Live API: taxon match, occurrences in Uzbekistan, openly licensed photographs | `gbif.ts` |
| PubChem | Live PUG REST: identifiers, properties, 3D conformers | `pubchem.ts` |
| LOTUS | Live, through the Wikidata SPARQL endpoint (CC0) | `lotus.ts` |
| Europe PMC | Live REST search | `literature.ts` |
| PubMed | Live NCBI E-utilities | `literature.ts` |
| Crossref | Live REST: reference metadata by DOI | `literature.ts` |
| ClinicalTrials.gov | Live API v2: registrations, never counted as evidence | `trials.ts` |
| Kew POWO | Curated by hand from the taxon page, with the access date | seed |
| Kew MPNS | Outbound link only; data is delivered by agreement with Kew | `links.ts` |
| FloraCA | Outbound link only until permission is obtained | `links.ts` |
| FloraGridMap | Outbound link only until access terms are confirmed | `links.ts` |

The full matrix (access method, authentication, licence, limits, modules) is in
`src/data/integrations.ts` and is shown on the Methodology page. Details are in
[docs/DATA_CURATION.md](docs/DATA_CURATION.md).

## Tests and checks

```bash
npm run lint         # oxlint
npm run typecheck    # tsc -b
npm test             # unit tests (vitest): seed integrity, citations, gap analysis, repository rules, API clients with mocked responses
npm run build        # production build into dist/
bash scripts/test-db.sh   # migrations + seed + row level security tests on a throw-away local PostgreSQL
```

Browser flows (desktop, tablet and mobile) are in `e2e/flows.cjs`. They need Playwright with
Chromium and run against the production preview:

```bash
npm run build && npm run preview -- --port 4173 &
node e2e/flows.cjs
```

## Deployment

The build output in `dist/` is a static single-page application and can be hosted on any
static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, nginx).

- Build command: `npm run build`. Publish directory: `dist`.
- Netlify reads these settings from `netlify.toml`: link the repository to a Netlify project
  (Project configuration → Build & deploy → Link repository) and every push to the
  production branch is built and published.
- Set the `VITE_…` variables in the host's build settings.
- Serve `index.html` for unknown paths. `public/_redirects` does this on Netlify and
  Cloudflare Pages; other hosts need the equivalent rewrite rule.
- In Supabase → Authentication → URL configuration, set the site URL to the deployed
  address so that confirmation emails link back to it.

## Project layout

```
src/
  pages/            route components (one per module) and admin/
  components/       UI kit, layout shell, record cards, live API panels, visualisations
  lib/              types (zod schemas), repository (Supabase or demo store), auth, citation, gap analysis
  lib/external/     clients for the external scientific APIs
  data/seed/        the curated seed: sources, plants, compounds, claims, ADME, occurrences
  data/geo/         region polygons for Uzbekistan
supabase/
  migrations/       schema, security, private helpers
  seed.sql          generated from src/data/seed
  tests/            row level security and workflow tests
scripts/            seed and occurrence builders, local database test runner
e2e/                browser flows
docs/               architecture and data curation notes
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
