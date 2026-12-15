begin;
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles as p (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), '')
    )
  )
  on conflict (id) do update
    set display_name = excluded.display_name, updated_at = now()
    where nullif(trim(p.display_name), '') is null
      and excluded.display_name is not null;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function public.handle_new_user();

-- Fill missing profiles and blank names without overwriting custom names.
insert into public.profiles as p (id, display_name)
select id, coalesce(
  nullif(trim(raw_user_meta_data ->> 'display_name'), ''),
  nullif(trim(raw_user_meta_data ->> 'full_name'), ''),
  nullif(trim(raw_user_meta_data ->> 'name'), '')
)
from auth.users
on conflict (id) do update
  set display_name = excluded.display_name, updated_at = now()
  where nullif(trim(p.display_name), '') is null
    and excluded.display_name is not null;
commit;
