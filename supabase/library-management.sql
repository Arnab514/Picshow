-- Run once after guided-poses.sql. Existing category paths keep their IDs.
begin;
create table if not exists public.pose_categories (
  id integer primary key check (id = 1),
  groups jsonb,
  version integer not null default 0
);
insert into public.pose_categories(id) values (1) on conflict do nothing;
alter table public.pose_categories enable row level security;
revoke all on public.pose_categories from anon, authenticated;
grant select on public.pose_categories to anon, authenticated;
grant update on public.pose_categories to authenticated;
drop policy if exists "Read category names" on public.pose_categories;
create policy "Read category names" on public.pose_categories for select using (true);
drop policy if exists "Administer category names" on public.pose_categories;
create policy "Administer category names" on public.pose_categories for update to authenticated
  using ((auth.jwt()->'app_metadata'->>'posely_admin') = 'true')
  with check ((auth.jwt()->'app_metadata'->>'posely_admin') = 'true');

alter table public.pose_uploads add column if not exists audience text not null default 'Auto'
  check (audience in ('Auto','Male','Female','Both','Unspecified'));
alter table public.builtin_edits add column if not exists audience text not null default 'Auto'
  check (audience in ('Auto','Male','Female','Both','Unspecified'));
alter table public.builtin_edits drop constraint if exists builtin_edits_state_check;
alter table public.builtin_edits add constraint builtin_edits_state_check
  check (state in ('live','hidden','trash','deleted'));
create or replace view public.builtin_catalog with (security_barrier = true) as
  select id, case when state = 'live' then jsonb_build_object(
    'id', id, 'title', title, 'tip', tip, 'description', description,
    'paths', paths, 'tags', tags, 'photo_id', photo_id, 'featured', featured,
    'guide', guide, 'audience', audience
  ) end as edit from public.builtin_edits;

-- Record files to remove in the same transaction as the catalog deletion.
create table if not exists public.pose_cleanup (photo_id uuid primary key);
alter table public.pose_cleanup enable row level security;
revoke all on public.pose_cleanup from anon, authenticated;
grant select, delete on public.pose_cleanup to authenticated;
drop policy if exists "Clean up pose files" on public.pose_cleanup;
create policy "Clean up pose files" on public.pose_cleanup for all to authenticated
  using ((auth.jwt()->'app_metadata'->>'posely_admin') = 'true');

create or replace function public.delete_library_pose(kind text, pose_id text, expected_version text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  asset uuid;
  previous uuid;
begin
  if (auth.jwt()->'app_metadata'->>'posely_admin') is distinct from 'true' then
    raise exception 'Administrator required';
  end if;
  if kind = 'upload' then
    delete from public.pose_uploads where id = pose_id::uuid returning id into asset;
    if not found then return false; end if;
  elsif kind in ('guided', 'original') then
    select version, photo_id into previous, asset from public.builtin_edits
      where id = pose_id for update;
    if coalesce(previous::text, '') is distinct from expected_version then return false; end if;
    if kind = 'guided' then
      if previous is null or pose_id not like 'library-%' then return false; end if;
      delete from public.builtin_edits where id = pose_id;
    else
      -- Keep only a suppression marker for an entry shipped in the application.
      if previous is not null then
        delete from public.builtin_edits where id = pose_id;
      end if;
      insert into public.builtin_edits(id, version, title, tip, description, paths, tags, state, featured)
        values (pose_id, gen_random_uuid(), '-', '-', '', array['-'], '{}', 'deleted', false);
    end if;
  else
    return false;
  end if;
  if asset is not null then
    insert into public.pose_cleanup values (asset) on conflict do nothing;
  end if;
  return true;
end;
$$;
revoke all on function public.delete_library_pose(text,text,text) from public, anon;
grant execute on function public.delete_library_pose(text,text,text) to authenticated;
commit;
