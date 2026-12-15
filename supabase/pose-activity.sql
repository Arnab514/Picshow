-- Run once in the Picshow project's SQL editor.
create table if not exists public.pose_activity (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete cascade,
  pose_id text not null check (pose_id ~ '^[a-zA-Z0-9_-]{1,100}$'),
  event text not null check (event in
    ('try_click','pose_open','favorite','unfavorite','capture','download','share'))
);
create index if not exists pose_activity_user_time on public.pose_activity(user_id, created_at desc);
alter table public.pose_activity enable row level security;
revoke all on public.pose_activity from public, anon, authenticated;
grant insert (user_id, pose_id, event) on public.pose_activity to anon, authenticated;
grant select on public.pose_activity to authenticated;

drop policy if exists "Guest library actions" on public.pose_activity;
create policy "Guest library actions" on public.pose_activity for insert to anon
  with check (user_id is null and event in ('try_click','favorite','unfavorite'));
drop policy if exists "Own activity" on public.pose_activity;
create policy "Own activity" on public.pose_activity for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "Admin activity report" on public.pose_activity;
create policy "Admin activity report" on public.pose_activity for select to authenticated
  using ((select auth.jwt()) -> 'app_metadata' -> 'posely_admin' = 'true'::jsonb);
