-- Run after builtins.sql. Existing uploads and edits are preserved.
begin;
alter table public.pose_uploads add column if not exists description text
  not null default '' check (length(description) <= 500);
alter table public.builtin_edits add column if not exists guide jsonb;

-- Owner view exposes only the ID for a suppressed pose.
create or replace view public.builtin_catalog with (security_barrier = true) as
  select id, case when state = 'live' then jsonb_build_object(
    'id', id, 'title', title, 'tip', tip, 'description', description,
    'paths', paths, 'tags', tags, 'photo_id', photo_id, 'featured', featured, 'guide', guide
  ) end as edit from public.builtin_edits;
revoke all on public.builtin_catalog from anon, authenticated;
grant select on public.builtin_catalog to anon, authenticated;

drop policy if exists "Read live replacement images" on storage.objects;
create policy "Read live replacement images" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'pose-library' and exists (
      select 1 from public.builtin_catalog as item
      where storage.objects.name in (
        (item.edit->>'photo_id') || '.webp',
        (item.edit->>'photo_id') || '-cutout.webp',
        (item.edit->>'photo_id') || '-outline.webp'
      )
    )
  );
commit;
