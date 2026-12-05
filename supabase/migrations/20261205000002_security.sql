-- Roles, row level security, curation workflow and revision history.

create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select role from public.profiles where id = (select auth.uid())), 'viewer'::public.app_role);
$$;

create or replace function public.is_curator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_app_role() in ('curator', 'admin');
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_app_role() = 'admin';
$$;

revoke execute on function public.current_app_role() from public, anon;
revoke execute on function public.is_curator() from public;
revoke execute on function public.is_admin() from public;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.is_curator() to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- A profile row is created for every new auth user, always as a viewer.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only admins may change roles; nobody can promote themselves from the client.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new; -- service role / SQL editor
  end if;
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only an administrator can change roles';
  end if;
  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'Profile identity fields cannot be changed';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_profile_update() from public, anon, authenticated;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Curation workflow: curators draft and submit for review; only admins publish or archive.
create or replace function public.guard_curation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  new.updated_at := now();
  if uid is null then
    return new; -- service role / migrations / seed
  end if;
  new.updated_by := uid;
  if not public.is_admin() then
    if new.status in ('published', 'archived')
       and (tg_op = 'INSERT' or new.status is distinct from old.status) then
      raise exception 'Only an administrator can publish or archive a record';
    end if;
    if tg_op = 'UPDATE' and old.status = 'published' then
      -- Editing a published record sends it back to review.
      new.status := 'in_review';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_curation() from public, anon, authenticated;

create or replace function public.log_revision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  mail text;
begin
  if uid is not null then
    select email into mail from public.profiles where id = uid;
  end if;
  insert into public.revisions (entity_type, entity_id, action, actor, actor_email, before, after)
  values (
    tg_table_name,
    case when tg_op = 'DELETE' then old.id else new.id end,
    lower(tg_op),
    uid,
    mail,
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;
revoke execute on function public.log_revision() from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['sources', 'plants', 'compounds', 'plant_compounds', 'claims',
                           'adme_records', 'occurrences', 'research_questions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "published readable by everyone" on public.%I for select to anon, authenticated using (status = ''published'' or (select public.is_curator()))', t);
    execute format(
      'create policy "curators insert" on public.%I for insert to authenticated with check ((select public.is_curator()))', t);
    execute format(
      'create policy "curators update" on public.%I for update to authenticated using ((select public.is_curator())) with check ((select public.is_curator()))', t);
    execute format(
      'create policy "admins delete" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.guard_curation()', t || '_guard', t);
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function public.log_revision()', t || '_revision', t);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
create policy "own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "own profile or admin update" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

alter table public.revisions enable row level security;
create policy "curators read revisions" on public.revisions for select to authenticated
  using ((select public.is_curator()));
-- No insert/update/delete policies: the history is written only by the trigger and cannot be edited.

-- Explicit privileges: nothing is left to platform defaults. Row level security above
-- still decides which rows each role can see or change.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.sources, public.plants, public.compounds, public.plant_compounds, public.claims,
  public.adme_records, public.occurrences, public.research_questions to anon, authenticated;
grant insert, update, delete on public.sources, public.plants, public.compounds, public.plant_compounds, public.claims,
  public.adme_records, public.occurrences, public.research_questions to authenticated;
grant select on public.profiles, public.revisions to authenticated;
grant update (full_name, role) on public.profiles to authenticated;
