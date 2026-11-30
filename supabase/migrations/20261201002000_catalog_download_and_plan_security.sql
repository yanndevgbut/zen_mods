-- Keep owner reads and admin management; catalog writes are admin-only.
drop policy "Apps: owners submit without publishing or promotion" on public.apps;
drop policy "Apps: owners edit unpublished entries" on public.apps;
drop policy "Apps: owners delete drafts" on public.apps;

revoke execute on function public.get_download_path(text) from public, anon, authenticated, service_role;
drop function public.get_download_path(text);
drop function public.resolve_app_download(text);

-- Only the backend can supply a caller ID, taken from its verified Auth user.
create function public.resolve_app_download(app_slug text, caller_id uuid)
returns table (plan public.plan_type, target_url text, object_path text)
language sql stable security definer set search_path = '' as $$
  select p.plan, case when p.plan = 'VIP' then l.vip_url else l.free_url end,
    case when coalesce(l.use_private_apk, true) then d.object_path end
  from public.apps a
  join public.profiles p on p.id = caller_id
  left join public.app_download_links l on l.app_id = a.id
  left join public.app_downloads d on d.app_id = a.id
  where a.slug = app_slug and a.status = 'Live' and (a.access_plan = 'Free' or p.plan = 'VIP');
$$;
revoke all on function public.resolve_app_download(text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.resolve_app_download(text, uuid) to service_role;

-- Keep audit IDs after accounts are deleted. No client access to the log.
create table zen_private.user_plan_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  target_user_id uuid not null,
  old_plan public.plan_type not null,
  new_plan public.plan_type not null,
  changed_at timestamptz not null default pg_catalog.clock_timestamp(),
  check (old_plan <> new_plan)
);
alter table zen_private.user_plan_audit enable row level security;
revoke all on zen_private.user_plan_audit from public, anon, authenticated, service_role;

create or replace function public.set_user_plan(target_user_id uuid, new_plan public.plan_type)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  previous_plan public.plan_type;
begin
  if actor is null or not zen_private.is_admin() then
    raise insufficient_privilege using message = 'Super Admin required';
  end if;

  select p.plan into previous_plan from public.profiles p where p.id = $1 for update;
  if not found then return false; end if;
  if previous_plan is distinct from $2 then
    update public.profiles set plan = $2 where id = $1;
    insert into zen_private.user_plan_audit (actor_id, target_user_id, old_plan, new_plan)
    values (actor, $1, previous_plan, $2);
  end if;
  return true;
end;
$$;
