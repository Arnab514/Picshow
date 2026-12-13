begin;
create table public.pose_uploads (
  id uuid primary key,
  title text not null check (length(trim(title)) between 1 and 80),
  tip text not null check (length(trim(tip)) between 1 and 300),
  path text not null check (path like '%/%'),
  tags text[] not null default '{}',
  published boolean not null default true,
  featured boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.pose_uploads enable row level security;
revoke all on public.pose_uploads from anon, authenticated;
grant select on public.pose_uploads to anon, authenticated;
grant insert, update on public.pose_uploads to authenticated;

create policy "Browse published poses" on public.pose_uploads
  for select to anon, authenticated using (published);
create policy "Admins manage poses" on public.pose_uploads
  for all to authenticated using (
    (auth.jwt() -> 'app_metadata' ->> 'posely_admin') = 'true'
  ) with check (
    (auth.jwt() -> 'app_metadata' ->> 'posely_admin') = 'true'
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pose-library','pose-library',false,5242880,array['image/webp']);

create policy "Admins manage pose images" on storage.objects
  for all to authenticated using (
    bucket_id = 'pose-library' and (auth.jwt() -> 'app_metadata' ->> 'posely_admin') = 'true'
  ) with check (
    bucket_id = 'pose-library' and (auth.jwt() -> 'app_metadata' ->> 'posely_admin') = 'true'
  );
commit;
