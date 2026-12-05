-- DiNuPharm core schema.
-- Separate records for plants, compounds, sources (studies/publications),
-- pharmacology/safety claims, pharmacokinetic (ADME) parameters and occurrences.
-- Every scientific record carries provenance: a source, an evidence category,
-- a verification status and a last-reviewed date.

create type public.app_role as enum ('viewer', 'curator', 'admin');
create type public.record_status as enum ('draft', 'in_review', 'published', 'archived');
create type public.verification_status as enum ('source_verified', 'citation_verified', 'unverified');
create type public.evidence_level as enum (
  'traditional', 'in_vitro', 'animal', 'case_report', 'clinical_trial', 'systematic_review', 'narrative_review'
);
create type public.origin_status as enum ('native', 'endemic', 'cultivated', 'introduced', 'uncertain');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role public.app_role not null default 'viewer',
  created_at timestamptz not null default now()
);

create table public.sources (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  source_type text not null check (source_type in (
    'journal_article', 'review', 'systematic_review', 'clinical_trial', 'case_report', 'database', 'book', 'official')),
  title text not null,
  authors text[] not null default '{}',
  journal text,
  year int check (year between 1500 and 2100),
  publication_date text,
  volume text,
  issue text,
  pages text,
  doi text,
  pmid text,
  url text,
  accessed_date date,
  keywords text[] not null default '{}',
  metadata_verified_via text,
  notes text,
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id),
  -- A reference must be checkable.
  check (doi is not null or pmid is not null or url is not null)
);
create unique index sources_doi_key on public.sources (lower(doi)) where doi is not null;

create table public.plants (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  latin_name text not null unique,
  author text,
  family text not null,
  genus text not null,
  plant_order text,
  plant_class text,
  uz_name text,
  ru_name text,
  en_name text,
  synonyms text[] not null default '{}',
  category text,
  life_form text,
  description text,
  description_source_id text references public.sources (id),
  -- Occurrence in Uzbekistan never implies native status: it is recorded separately with its own source.
  origin_status public.origin_status not null default 'uncertain',
  origin_note text,
  origin_source_id text references public.sources (id),
  native_range text,
  parts_used text[] not null default '{}',
  parts_source_id text references public.sources (id),
  habitat text,
  habitat_source_id text references public.sources (id),
  conservation_status text,
  conservation_source_id text references public.sources (id),
  powo_id text,
  gbif_key bigint,
  featured boolean not null default false,
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

create table public.compounds (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  name text not null unique,
  compound_class text not null,
  subclass text,
  formula text,
  molecular_weight numeric,
  pubchem_cid bigint,
  inchikey text,
  synonyms text[] not null default '{}',
  description text,
  description_source_id text references public.sources (id),
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

create table public.plant_compounds (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  plant_id text not null references public.plants (id) on delete cascade,
  compound_id text not null references public.compounds (id) on delete cascade,
  plant_part text,
  -- Concentration is stored only when a publication reports a measured value.
  concentration text,
  concentration_unit text,
  note text,
  source_id text not null references public.sources (id),
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id),
  unique (plant_id, compound_id, source_id)
);

create table public.claims (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  subject_type text not null check (subject_type in ('plant', 'compound')),
  plant_id text references public.plants (id) on delete cascade,
  compound_id text references public.compounds (id) on delete cascade,
  domain text not null check (domain in ('pharmacology', 'safety', 'traditional_use')),
  category text not null,
  statement text not null,
  mechanism text,
  evidence_level public.evidence_level not null,
  study_design text,
  limitations text,
  source_id text not null references public.sources (id),
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id),
  check ((subject_type = 'plant' and plant_id is not null and compound_id is null)
      or (subject_type = 'compound' and compound_id is not null and plant_id is null))
);

create table public.adme_records (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  compound_id text not null references public.compounds (id) on delete cascade,
  phase text not null check (phase in ('absorption', 'distribution', 'metabolism', 'excretion')),
  parameter text not null,
  -- value stays null unless the cited study reports it; predictions must be flagged.
  value text,
  unit text,
  finding text,
  species text,
  dose text,
  formulation text,
  route text,
  study_design text,
  data_type text not null default 'experimental' check (data_type in ('experimental', 'predicted', 'review_summary')),
  source_id text not null references public.sources (id),
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id),
  -- A record must report something: a published value or a qualitative finding.
  check (value is not null or finding is not null)
);

create table public.occurrences (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  plant_id text not null references public.plants (id) on delete cascade,
  gbif_id text,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  coordinate_uncertainty_m numeric,
  event_date text,
  region_id text,
  locality text,
  basis_of_record text not null,
  establishment_means text,
  institution text,
  dataset_key text,
  license text,
  source_url text,
  source_id text not null references public.sources (id),
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

create table public.research_questions (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]*$'),
  title text not null,
  rationale text not null,
  gap_type text not null check (gap_type in (
    'understudied_plant', 'missing_adme', 'limited_toxicity', 'compound_investigation', 'clinical_evidence', 'distribution')),
  -- AI-generated entries are hypotheses and are always labelled as such in the interface.
  origin text not null check (origin in ('ai_hypothesis', 'curator')),
  plant_id text references public.plants (id) on delete set null,
  compound_id text references public.compounds (id) on delete set null,
  source_ids text[] not null default '{}',
  status public.record_status not null default 'draft',
  verification_status public.verification_status not null default 'unverified',
  last_reviewed date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id)
);

create table public.revisions (
  id bigint generated always as identity primary key,
  entity_type text not null,
  entity_id text not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  actor uuid,
  actor_email text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index revisions_entity_idx on public.revisions (entity_type, entity_id, created_at desc);

create index claims_plant_idx on public.claims (plant_id);
create index claims_compound_idx on public.claims (compound_id);
create index claims_source_idx on public.claims (source_id);
create index adme_compound_idx on public.adme_records (compound_id);
create index adme_source_idx on public.adme_records (source_id);
create index plant_compounds_plant_idx on public.plant_compounds (plant_id);
create index plant_compounds_compound_idx on public.plant_compounds (compound_id);
create index plant_compounds_source_idx on public.plant_compounds (source_id);
create index occurrences_plant_idx on public.occurrences (plant_id);
create index occurrences_source_idx on public.occurrences (source_id);
create index rq_plant_idx on public.research_questions (plant_id);
create index rq_compound_idx on public.research_questions (compound_id);
create index plants_origin_source_idx on public.plants (origin_source_id);
create index plants_description_source_idx on public.plants (description_source_id);
create index plants_parts_source_idx on public.plants (parts_source_id);
create index plants_conservation_source_idx on public.plants (conservation_source_id);
create index plants_habitat_source_idx on public.plants (habitat_source_id);
create index compounds_description_source_idx on public.compounds (description_source_id);
