-- Minimal stand-in for Supabase's auth schema and roles, for testing the migrations on a
-- plain local PostgreSQL. NEVER run this against a Supabase project.
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create role anon nologin;
create role authenticated nologin;
grant usage on schema auth to anon, authenticated;
