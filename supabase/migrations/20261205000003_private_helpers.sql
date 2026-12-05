-- The role helpers exist only for row level security policies and triggers. In the public
-- schema they were also callable through the Data API (/rest/v1/rpc/is_admin and so on).
-- Moving them to a schema the API does not expose removes that surface. Policies keep
-- working because they reference the functions by object id, not by name.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

alter function public.current_app_role() set schema private;
alter function public.is_curator() set schema private;
alter function public.is_admin() set schema private;

create or replace function private.is_curator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_app_role() in ('curator', 'admin');
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_app_role() = 'admin';
$$;

-- Trigger functions call the helpers by name, so they are redefined against the new schema.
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
  if new.role is distinct from old.role and not private.is_admin() then
    raise exception 'Only an administrator can change roles';
  end if;
  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'Profile identity fields cannot be changed';
  end if;
  return new;
end;
$$;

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
  if not private.is_admin() then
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

revoke execute on function public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.guard_curation() from public, anon, authenticated;
