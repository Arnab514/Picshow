begin;
update storage.buckets set public = false where id = 'pose-library';
drop policy if exists "Read published pose images" on storage.objects;
create policy "Read published pose images" on storage.objects
  for select to anon, authenticated using (
    bucket_id = 'pose-library' and exists (
      select 1 from public.pose_uploads as pose
      where pose.id::text || '.webp' = storage.objects.name and pose.published
    )
  );
commit;
