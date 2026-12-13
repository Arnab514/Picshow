-- Run after library.sql and private-images.sql. No photo import required.
begin;
create table if not exists public.builtin_edits (
  id text primary key,
  version uuid not null,
  title text not null check (length(title) between 1 and 100),
  tip text not null check (length(tip) between 1 and 400),
  description text not null check (length(description) <= 500),
  paths text[] not null check (cardinality(paths) > 0),
  tags text[] not null,
  state text not null check (state in ('live','hidden','trash')),
  featured boolean not null,
  photo_id uuid unique
);
alter table public.builtin_edits enable row level security;
revoke all on public.builtin_edits from anon, authenticated;
grant select, insert, update, delete on public.builtin_edits to authenticated;
drop policy if exists "Manage built-in poses" on public.builtin_edits;
create policy "Manage built-in poses" on public.builtin_edits for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'posely_admin') = 'true')
  with check ((auth.jwt()->'app_metadata'->>'posely_admin') = 'true');

-- Owner view exposes only the ID for a suppressed pose.
create or replace view public.builtin_catalog with (security_barrier = true) as
  select id, case when state = 'live' then jsonb_build_object(
    'id', id, 'title', title, 'tip', tip, 'description', description,
    'paths', paths, 'tags', tags, 'photo_id', photo_id, 'featured', featured
  ) end as edit from public.builtin_edits;
revoke all on public.builtin_catalog from anon, authenticated;
grant select on public.builtin_catalog to anon, authenticated;

drop policy if exists "Read live replacement images" on storage.objects;
create policy "Read live replacement images" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'pose-library' and exists (
      select 1 from public.builtin_catalog as item
      where (item.edit->>'photo_id') || '.webp' = storage.objects.name
    )
  );
commit;
