-- A log of file imports made in the curation workspace. The imported records themselves
-- live in their own tables, as "in review"; this table only remembers which records one
-- file brought in, so that an import can be shown in the history and rolled back.

create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  table_name text not null check (table_name in ('plants')),
  record_ids text[] not null default '{}',
  created_by uuid references auth.users (id) default auth.uid(),
  created_by_email text,
  created_at timestamptz not null default now(),
  rolled_back_at timestamptz
);

alter table public.import_batches enable row level security;

create policy "curators read imports" on public.import_batches for select to authenticated
  using ((select private.is_curator()));
create policy "curators log imports" on public.import_batches for insert to authenticated
  with check ((select private.is_curator()));
create policy "curators mark rollback" on public.import_batches for update to authenticated
  using ((select private.is_curator())) with check ((select private.is_curator()));

grant select, insert, update on public.import_batches to authenticated;
