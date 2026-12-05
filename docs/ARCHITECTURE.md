# Architecture

## Overview

DiNuPharm is a single-page application (React 19, TypeScript, Vite, Tailwind CSS 4) that
talks to two kinds of back end:

1. **Curated data** in Supabase (PostgreSQL), or in a built-in demo store when Supabase is
   not configured.
2. **Live scientific APIs** (GBIF, PubChem, Wikidata/LOTUS, Europe PMC, NCBI E-utilities,
   Crossref, ClinicalTrials.gov), called from the browser on demand.

There is no custom server. Access control lives in the database.

```
Browser
 ├─ pages / components
 ├─ lib/data.tsx      loads the dataset once, builds lookup indexes
 ├─ lib/repo.ts       Repo interface ── Supabase back end ──► PostgreSQL (RLS, triggers)
 │                                  └─ demo back end ──────► seed + localStorage
 └─ lib/external/*    per-source queue + cache ───────────► public scientific APIs
```

## Data model

Eight curated tables share the same curation columns (`status`, `verification_status`,
`last_reviewed`, `updated_at`, `updated_by`):

| Table | Holds |
| --- | --- |
| `sources` | References: authors, journal, year, DOI, PMID, URL, publication and access dates |
| `plants` | Names (Latin, Uzbek, Russian, English), taxonomy, origin status with its own source, native range, parts used, conservation status |
| `compounds` | Name, class, formula, PubChem CID, InChIKey |
| `plant_compounds` | Which compound is reported in which plant part, with a source |
| `claims` | One statement each: domain (traditional use, pharmacology, safety), evidence level, study design, limitations, source |
| `adme_records` | One pharmacokinetic finding each: phase, parameter, species, dose, formulation, route, study design, data type (experimental, predicted, review summary), source |
| `occurrences` | Georeferenced records: coordinates, date, region, basis of record, institution, licence, GBIF link |
| `research_questions` | Open questions: curated, or AI hypotheses labelled as such |

Plus `profiles` (one row per account, with a role) and `revisions` (append-only history).

The TypeScript types in `src/lib/types.ts` are zod schemas. Records are validated when they
are loaded and before they are saved, in both back ends. Database constraints repeat the
important rules: a source must have a DOI, PMID or URL; an ADME record must have a value or
a finding; enumerations are PostgreSQL enums.

Origin status is one of `native`, `endemic`, `cultivated`, `introduced`, `uncertain`, and is
stored with the source that supports it. An occurrence record never changes a plant's
origin status.

## Security

- The browser only ever holds the Supabase **publishable** key.
- Row level security is enabled on every table. Visitors read published rows. Curators read
  everything and write drafts. Only admins publish, archive, delete and change roles.
- Workflow rules run in triggers (`guard_curation`, `guard_profile_update`), so they hold
  even for a client that bypasses the interface.
- New accounts are always viewers, whatever metadata the sign-up request carries.
- Role helper functions live in the `private` schema, which the Data API does not expose.
- `supabase/tests/rls.sql` exercises these rules for visitor, viewer, curator and admin.

## External API layer

`src/lib/external/http.ts` gives every source its own queue with a minimum interval between
requests, a timeout, an in-memory cache and readable error messages (rate limit, network,
unexpected format). Responses are parsed with zod before use. Panels that depend on live
data load on demand and show loading, empty and error states. Results from live sources are
displayed as external results and are not written into the curated tables automatically.
A curator can use them to prefill a form in Admin, then review and save.

## Front end

- Routing: `src/routes.tsx`, lazy-loaded pages under one `AppShell` (collapsible sidebar,
  compact top bar with global search, bottom navigation with five destinations on phones).
- Design tokens: `src/index.css` (`@theme`), palette `#173F32`, `#47745A`, `#F5F4EC`,
  `#D8C99E`, white; Inter for text and Manrope for headings.
- Visualisations: Leaflet map (`UzMap`), Three.js molecule viewer (`Molecule3D`), evidence
  ladder, ADME flow diagram, taxonomy tree. Leaflet and Three.js are loaded only on the
  pages that use them.
- Languages: `src/lib/i18n.tsx` (`tr`, `trn`) with the Uzbek dictionary in `src/locales/uz.ts`.
  English strings are the keys; a missing translation falls back to English. Switching the
  language reloads the page, because navigation and vocabulary labels are module constants.
- Gap analysis: `src/lib/gaps.ts` derives "what is missing" from the data itself, for
  example a plant with pharmacology claims but no pharmacokinetic record.
