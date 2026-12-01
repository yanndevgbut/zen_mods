begin;

create table zen_private.maintenance_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  title text not null default 'ZEN MODS sedang dalam pemeliharaan',
  message text not null default 'Katalog dan unduhan sementara tidak tersedia. Silakan coba lagi nanti.',
  eta text,
  check (pg_catalog.char_length(pg_catalog.btrim(title)) between 1 and 100),
  check (pg_catalog.char_length(pg_catalog.btrim(message)) between 1 and 1000),
  check (eta is null or pg_catalog.char_length(pg_catalog.btrim(eta)) between 1 and 120)
);
alter table zen_private.maintenance_settings enable row level security;
revoke all on zen_private.maintenance_settings from public, anon, authenticated, service_role;
insert into zen_private.maintenance_settings default values;

-- Announcement text is intentionally public. No admin or audit data is exposed.
create function public.get_maintenance_status()
returns table (enabled boolean, title text, message text, eta text)
language sql stable security definer set search_path = '' as $$
  select s.enabled, s.title, s.message, s.eta
  from zen_private.maintenance_settings s where s.singleton;
$$;
revoke all on function public.get_maintenance_status() from public, anon, authenticated, service_role;
grant execute on function public.get_maintenance_status() to anon, authenticated;

create function public.set_maintenance_settings(maintenance_enabled boolean, maintenance_title text, maintenance_message text, maintenance_eta text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not zen_private.is_admin() then
    raise insufficient_privilege using message = 'Super Admin with MFA required';
  end if;

  -- Save the switch or the announcement without overwriting the other fields.
  if maintenance_enabled is not null then
    update zen_private.maintenance_settings s set enabled = maintenance_enabled where s.singleton;
  else
    update zen_private.maintenance_settings s
    set title = pg_catalog.btrim(maintenance_title),
        message = pg_catalog.btrim(maintenance_message),
        eta = nullif(pg_catalog.btrim(maintenance_eta), '')
    where s.singleton;
  end if;
  return found;
end;
$$;
revoke all on function public.set_maintenance_settings(boolean, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.set_maintenance_settings(boolean, text, text, text) to authenticated;

create function zen_private.store_is_open()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from zen_private.maintenance_settings s where s.singleton and not s.enabled);
$$;
revoke all on function zen_private.store_is_open() from public, anon, authenticated, service_role;
grant execute on function zen_private.store_is_open() to anon, authenticated;

-- Restrictive policies compose with existing catalog, ownership, and moderation rules.
create policy "Maintenance: anon app access" on public.apps as restrictive for select to anon
  using ((select zen_private.store_is_open()));
create policy "Maintenance: authenticated app access" on public.apps as restrictive for all to authenticated
  using ((select zen_private.store_is_open()) or (select zen_private.is_admin()))
  with check ((select zen_private.store_is_open()) or (select zen_private.is_admin()));

create policy "Maintenance: anon category access" on public.categories as restrictive for select to anon
  using ((select zen_private.store_is_open()));
create policy "Maintenance: authenticated category access" on public.categories as restrictive for all to authenticated
  using ((select zen_private.store_is_open()) or (select zen_private.is_admin()))
  with check ((select zen_private.store_is_open()) or (select zen_private.is_admin()));

create policy "Maintenance: request access" on public.requests as restrictive for all to authenticated
  using ((select zen_private.store_is_open()) or (select zen_private.is_admin()))
  with check ((select zen_private.store_is_open()) or (select zen_private.is_admin()));

create policy "Maintenance: rating access" on public.mod_ratings as restrictive for all to authenticated
  using ((select zen_private.store_is_open())) with check ((select zen_private.store_is_open()));

create policy "Maintenance: inbox access" on public.inbox_messages as restrictive for select to authenticated
  using ((select zen_private.store_is_open()));

-- Own profile SELECT stays available for role verification before MFA.
create policy "Maintenance: profile edits" on public.profiles as restrictive for update to authenticated
  using ((select zen_private.store_is_open()) or (select zen_private.is_admin()))
  with check ((select zen_private.store_is_open()) or (select zen_private.is_admin()));

-- Service-role inserts bypass RLS. Check the maintenance switch at the write boundary.
create function zen_private.require_open_store_for_request()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not zen_private.store_is_open() then
    raise insufficient_privilege using message = 'Store is under maintenance';
  end if;
  return new;
end;
$$;
revoke all on function zen_private.require_open_store_for_request() from public, anon, authenticated, service_role;
create trigger zen_require_open_store_for_request before insert on public.requests
  for each row execute function zen_private.require_open_store_for_request();

-- SECURITY DEFINER RPCs must gate explicitly because they bypass RLS.
create or replace function public.get_mod_ratings(app_ids uuid[])
returns table (app_id uuid, average_score numeric, vote_count bigint, own_score smallint)
language sql stable security definer set search_path = '' as $$
  select r.app_id, pg_catalog.round(pg_catalog.avg(r.score), 1), pg_catalog.count(*),
    pg_catalog.max(r.score) filter (where r.user_id = (select auth.uid()))
  from public.mod_ratings r
  join public.apps a on a.id = r.app_id and a.status = 'Live'
  where (select zen_private.store_is_open()) and r.app_id = any(app_ids)
  group by r.app_id;
$$;

create or replace function public.mark_inbox_message_read(message_id uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare marked_at timestamptz;
begin
  if not zen_private.store_is_open() then return null; end if;
  update public.inbox_messages m set read_at = coalesce(m.read_at, pg_catalog.now())
    where m.id = message_id and m.recipient_id = (select auth.uid())
    returning m.read_at into marked_at;
  return marked_at;
end;
$$;

create or replace function public.resolve_app_download(app_slug text, caller_id uuid)
returns table (plan public.plan_type, target_url text, object_path text)
language sql stable security definer set search_path = '' as $$
  select p.plan, case when p.plan = 'VIP' then l.vip_url else l.free_url end,
    case when coalesce(l.use_private_apk, true) then d.object_path end
  from public.apps a
  join public.profiles p on p.id = caller_id
  left join public.app_download_links l on l.app_id = a.id
  left join public.app_downloads d on d.app_id = a.id
  where (select zen_private.store_is_open()) and a.slug = app_slug and a.status = 'Live'
    and (a.access_plan = 'Free' or p.plan = 'VIP');
$$;

commit;
