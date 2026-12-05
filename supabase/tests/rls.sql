-- Row level security and curation workflow tests. Every check raises on failure.
\set ON_ERROR_STOP on
\set viewer  '00000000-0000-0000-0000-000000000001'
\set curator '00000000-0000-0000-0000-000000000002'
\set admin   '00000000-0000-0000-0000-000000000003'

insert into auth.users (id, email, raw_user_meta_data) values
  (:'viewer', 'viewer@test.local', '{"full_name":"Test Viewer","role":"admin"}'),
  (:'curator', 'curator@test.local', '{}'),
  (:'admin', 'admin@test.local', '{}');

do $$ begin
  assert (select count(*) from public.profiles) = 3, 'a profile is created for every new user';
  assert (select bool_and(role = 'viewer') from public.profiles), 'new accounts are viewers even if metadata claims otherwise';
end $$;
update public.profiles set role = 'curator' where email = 'curator@test.local';
update public.profiles set role = 'admin' where email = 'admin@test.local';

create function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    raise notice 'ok (refused): % — %', label, sqlerrm;
    return;
  end;
  raise exception 'NOT REFUSED: %', label;
end $$;
create function pg_temp.expect_rows(sql text, expected bigint, label text) returns void language plpgsql as $$
declare n bigint;
begin
  execute 'with x as (' || sql || ' returning 1) select count(*) from x' into n;
  if n <> expected then raise exception 'FAILED: % (expected % rows, got %)', label, expected, n; end if;
  raise notice 'ok: % (% rows)', label, n;
end $$;

-- ---------------------------------------------------------------- anonymous visitor
set role anon;
do $$ begin
  assert (select count(*) from public.plants) = 12, 'anon reads published plants';
  assert (select count(*) from public.claims where status <> 'published') = 0, 'anon never sees unpublished claims';
  assert (select count(*) from public.claims) = 34, 'anon sees the 34 published claims';
end $$;
select pg_temp.expect_error($$insert into public.plants (id, latin_name, family, genus) values ('x-anon', 'X anon', 'F', 'X')$$, 'anon insert');
select pg_temp.expect_error($$update public.plants set uz_name = 'hack'$$, 'anon update');
select pg_temp.expect_error($$delete from public.claims$$, 'anon delete');
select pg_temp.expect_error($$select * from public.profiles$$, 'anon reads profiles');
select pg_temp.expect_error($$select * from public.revisions$$, 'anon reads revisions');
reset role;

-- ---------------------------------------------------------------- viewer
set role authenticated;
set request.jwt.claim.sub = :'viewer';
do $$ begin
  assert (select count(*) from public.claims) = 34, 'viewer sees only published claims';
  assert (select count(*) from public.profiles) = 1, 'viewer sees only their own profile';
  assert (select count(*) from public.revisions) = 0, 'viewer cannot read the revision history';
end $$;
select pg_temp.expect_error($$insert into public.plants (id, latin_name, family, genus) values ('x-viewer', 'X viewer', 'F', 'X')$$, 'viewer insert');
select pg_temp.expect_rows($$update public.plants set uz_name = 'hack' where id = 'plantago-major'$$, 0, 'viewer update touches no row');
select pg_temp.expect_rows($$delete from public.claims where true$$, 0, 'viewer delete touches no row');
select pg_temp.expect_error($$update public.profiles set role = 'admin' where email = 'viewer@test.local'$$, 'viewer promotes themselves');
select pg_temp.expect_rows($$update public.profiles set role = 'viewer' where email = 'admin@test.local'$$, 0, 'viewer cannot touch another profile');

-- ---------------------------------------------------------------- curator
set request.jwt.claim.sub = :'curator';
do $$ begin
  assert (select count(*) from public.claims) = 35, 'curator also sees the claim in review';
end $$;
insert into public.claims (id, subject_type, plant_id, domain, category, statement, evidence_level, source_id)
  values ('test-draft', 'plant', 'plantago-major', 'pharmacology', 'Test', 'A draft created by the RLS test.', 'in_vitro', 'samuelsen-2000');
do $$ begin
  assert (select status from public.claims where id = 'test-draft') = 'draft', 'new records start as drafts';
  assert (select updated_by from public.claims where id = 'test-draft') = '00000000-0000-0000-0000-000000000002', 'updated_by is set by the server';
end $$;
update public.claims set status = 'in_review' where id = 'test-draft';
select pg_temp.expect_error($$update public.claims set status = 'published' where id = 'test-draft'$$, 'curator publishes');
select pg_temp.expect_error($$update public.claims set status = 'archived' where id = 'test-draft'$$, 'curator archives');
select pg_temp.expect_error($$insert into public.claims (id, subject_type, plant_id, domain, category, statement, evidence_level, source_id, status)
  values ('test-pub', 'plant', 'plantago-major', 'pharmacology', 'Test', 'Inserted directly as published.', 'in_vitro', 'samuelsen-2000', 'published')$$, 'curator inserts as published');
select pg_temp.expect_error($$insert into public.claims (id, subject_type, plant_id, domain, category, statement, evidence_level, source_id)
  values ('test-nosource', 'plant', 'plantago-major', 'pharmacology', 'Test', 'A claim without an existing source.', 'in_vitro', 'no-such-source')$$, 'claim without a real source');
select pg_temp.expect_error($$insert into public.adme_records (id, compound_id, phase, parameter, source_id) values ('test-adme-empty', 'rutin', 'absorption', 'Cmax', 'graefe-2001')$$, 'ADME record with neither value nor finding');
update public.plants set uz_name = 'Zubturum (edited)' where id = 'plantago-major';
do $$ begin
  assert (select status from public.plants where id = 'plantago-major') = 'in_review', 'editing a published record sends it back to review';
end $$;
select pg_temp.expect_rows($$delete from public.claims where id = 'test-draft'$$, 0, 'curator cannot delete');
select pg_temp.expect_error($$update public.profiles set role = 'admin' where email = 'curator@test.local'$$, 'curator promotes themselves');
select pg_temp.expect_error($$insert into public.revisions (entity_type, entity_id, action) values ('claims', 'x', 'insert')$$, 'forging a revision');
select pg_temp.expect_error($$update public.revisions set actor_email = 'forged' where true$$, 'editing the revision history');
do $$ begin
  assert (select count(*) from public.revisions where entity_id = 'test-draft') = 2, 'insert and status change are both logged';
  assert (select actor_email from public.revisions where entity_id = 'test-draft' order by id limit 1) = 'curator@test.local', 'revisions record the acting account';
end $$;

-- ---------------------------------------------------------------- admin
set request.jwt.claim.sub = :'admin';
update public.claims set status = 'published' where id = 'test-draft';
update public.plants set status = 'published' where id = 'plantago-major';
update public.profiles set role = 'curator' where email = 'viewer@test.local';
do $$ begin
  assert (select count(*) from public.profiles) = 3, 'admin sees all profiles';
  assert (select role from public.profiles where email = 'viewer@test.local') = 'curator', 'admin can change roles';
end $$;
select pg_temp.expect_error($$update public.profiles set email = 'x@y.z' where email = 'viewer@test.local'$$, 'changing profile identity');
reset role;
reset request.jwt.claim.sub;

set role anon;
do $$ begin
  assert (select count(*) from public.claims) = 35, 'the approved claim is now public';
  assert (select count(*) from public.plants) = 12, 'the re-approved plant is public again';
end $$;
reset role;
\echo ALL RLS AND WORKFLOW CHECKS PASSED
