-- Run after private-images.sql and guided-poses.sql.
begin;

drop policy if exists "Read published pose images" on storage.objects;
create policy "Read published pose images" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'pose-library' and exists (
      select 1 from public.pose_uploads as pose
      where pose.published and storage.objects.name in (
        pose.id::text || '.webp',
        pose.id::text || '-thumb-200.webp',
        pose.id::text || '-thumb-280.webp',
        pose.id::text || '-thumb-360.webp',
        pose.id::text || '-thumb-480.webp'
      )
    )
  );

drop policy if exists "Read live replacement images" on storage.objects;
create policy "Read live replacement images" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'pose-library' and exists (
      select 1 from public.builtin_catalog as item
      where storage.objects.name in (
        (item.edit->>'photo_id') || '.webp',
        (item.edit->>'photo_id') || '-cutout.webp',
        (item.edit->>'photo_id') || '-outline.webp',
        (item.edit->>'photo_id') || '-thumb-200.webp',
        (item.edit->>'photo_id') || '-thumb-280.webp',
        (item.edit->>'photo_id') || '-thumb-360.webp',
        (item.edit->>'photo_id') || '-thumb-480.webp'
      )
    )
  );

commit;
