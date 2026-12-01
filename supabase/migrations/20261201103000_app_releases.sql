begin;

-- Empty string means no banner; preserve the column's non-null API contract.
alter table public.apps drop constraint apps_banner_check;
alter table public.apps add constraint apps_banner_check check (
  banner = '' or pg_catalog.char_length(pg_catalog.btrim(banner)) between 1 and 2048
);

-- Keep destination URLs and private Storage paths outside the exposed schema.
create table zen_private.app_releases (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  app_id uuid not null references public.apps (id) on delete cascade,
  version text not null check (pg_catalog.char_length(pg_catalog.btrim(version)) between 1 and 64),
  label text not null check (pg_catalog.char_length(label) between 1 and 40),
  published_at timestamptz not null,
  is_initial boolean not null default false,
  free_url text check (pg_catalog.char_length(free_url) <= 2048 and free_url ~ '^https://'),
  vip_url text check (pg_catalog.char_length(vip_url) <= 2048 and vip_url ~ '^https://(www\.)?mediafire\.com/'),
  object_path text check (object_path is null or is_initial),
  check (is_initial or (free_url is not null and vip_url is not null))
);
create unique index app_releases_one_initial_idx on zen_private.app_releases (app_id) where is_initial;
create index app_releases_latest_idx on zen_private.app_releases (app_id, published_at desc, is_initial, id desc);
alter table zen_private.app_releases enable row level security;
revoke all on zen_private.app_releases from public, anon, authenticated, service_role;

insert into zen_private.app_releases (app_id, version, label, published_at, is_initial, free_url, vip_url, object_path)
select a.id, a.version, 'Versi awal', a.created_at, true, l.free_url, l.vip_url,
  case when coalesce(l.use_private_apk, true) then d.object_path end
from public.apps a
left join public.app_download_links l on l.app_id = a.id
left join public.app_downloads d on d.app_id = a.id;

-- Creation (including trusted seed inserts) starts an initial release. Keep its
-- version editable until the first update. After that, only publishing advances it.
create function zen_private.track_app_release_version()
returns trigger language plpgsql security definer set search_path = '' as $$
declare latest_version text;
begin
  if tg_op = 'INSERT' then
    insert into zen_private.app_releases (app_id, version, label, published_at, is_initial)
      values (new.id, new.version, 'Versi awal', new.created_at, true);
  else
    select r.version into latest_version from zen_private.app_releases r
      where r.app_id = old.id and not r.is_initial
      order by r.published_at desc, r.id desc limit 1;
    if found then
      new.version := latest_version;
    else
      update zen_private.app_releases r set version = new.version where r.app_id = old.id and r.is_initial;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function zen_private.track_app_release_version() from public, anon, authenticated, service_role;
create trigger zen_create_initial_app_release after insert on public.apps
  for each row execute function zen_private.track_app_release_version();
create trigger zen_track_app_release_version before update of version on public.apps
  for each row execute function zen_private.track_app_release_version();

-- Existing editor can still edit metadata. Legacy settings are writable only
-- while there is one release; publication and this edit lock the same app row.
create or replace function public.save_catalog_app(target_app_id uuid, app_fields jsonb, free_link text, vip_link text, use_private_apk boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  fields public.apps;
  saved_id uuid;
begin
  if target_app_id is null or not zen_private.is_admin() then raise insufficient_privilege; end if;
  select a.id into saved_id from public.apps a where a.id = target_app_id for no key update;
  if not found then return null; end if;
  fields := pg_catalog.jsonb_populate_record(null::public.apps, app_fields);
  update public.apps a set (name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan, featured, editor, popular) =
    (fields.name, fields.developer, fields.kind, fields.category, fields.version, fields.size_mb, fields.highlight, fields.description, fields.icon, fields.banner, fields.features, fields.status, fields.access_plan, fields.featured, fields.editor, fields.popular)
  where a.id = saved_id;
  if not exists (select 1 from zen_private.app_releases r where r.app_id = saved_id and not r.is_initial) then
    insert into public.app_download_links as links (app_id, free_url, vip_url, use_private_apk)
      values (saved_id, free_link, vip_link, coalesce($5, true))
      on conflict on constraint app_download_links_pkey do update
      set free_url = excluded.free_url, vip_url = excluded.vip_url, use_private_apk = coalesce($5, links.use_private_apk);
  end if;
  return saved_id;
end;
$$;

create function public.publish_app_release(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, target_app_id uuid, release_version text, release_label text, free_link text, vip_link text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  checked_at timestamptz;
  version_value text := pg_catalog.btrim($6);
  label_value text := pg_catalog.btrim($7);
begin
  -- Backend supplies a fresh verified AAL2 session and the same actor/code tag
  -- used for creation. Match existing Auth-then-profile lock order.
  perform 1 from auth.users u where u.id = $1 for share;
  if not found then raise insufficient_privilege; end if;
  perform 1 from public.profiles p where p.id = $1 and p.role = 'Super Admin' for no key update;
  if not found or not zen_private.account_session_is_active($1, $2) then raise insufficient_privilege; end if;
  checked_at := pg_catalog.clock_timestamp();
  if $4 is null or $4 > checked_at + interval '5 seconds' or $4 <= checked_at - interval '30 seconds' then
    return 'expired';
  end if;
  if $3 is null or $3 !~ '^[0-9a-f]{64}$' then return 'failed'; end if;

  delete from zen_private.catalog_totp_uses u where u.actor_id = $1 and u.expires_at <= checked_at;
  insert into zen_private.catalog_totp_uses values ($1, $3, checked_at + interval '120 seconds')
    on conflict do nothing;
  if not found then return 'reused'; end if;

  -- A failed publication rolls back release changes, not the consumed code.
  begin
    if $8 is null or $9 is null
      or version_value is null or pg_catalog.char_length(version_value) not between 1 and 64 or version_value ~ '[[:cntrl:]]'
      or label_value is null or pg_catalog.char_length(label_value) not between 1 and 40 or label_value ~ '[[:cntrl:]]'
    then return 'failed'; end if;

    perform 1 from public.apps a where a.id = $5 for no key update;
    if not found then return 'not_found'; end if;

    -- Until the first update, initial downloads use editable legacy settings.
    -- Freeze their current values now, including any allowed private APK mapping.
    if not exists (select 1 from zen_private.app_releases r where r.app_id = $5 and not r.is_initial) then
      update zen_private.app_releases r
        set free_url = l.free_url, vip_url = l.vip_url,
          object_path = case when coalesce(l.use_private_apk, true) then d.object_path end
        from public.apps a
        left join public.app_download_links l on l.app_id = a.id
        left join public.app_downloads d on d.app_id = a.id
        where a.id = $5 and r.app_id = a.id and r.is_initial;
    end if;

    insert into zen_private.app_releases (app_id, version, label, published_at, free_url, vip_url)
      select $5, version_value, label_value,
        greatest(pg_catalog.clock_timestamp(), pg_catalog.max(r.published_at) + interval '1 microsecond'), $8, $9
      from zen_private.app_releases r where r.app_id = $5;
    update public.apps a set version = version_value where a.id = $5;
  exception when others then return 'failed';
  end;
  return 'saved';
end;
$$;
revoke all on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text) to service_role;

create function public.has_app_release_updates(target_app_id uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not zen_private.is_admin() then raise insufficient_privilege; end if;
  return exists (select 1 from zen_private.app_releases r where r.app_id = target_app_id and not r.is_initial);
end;
$$;
revoke all on function public.has_app_release_updates(uuid) from public, anon, authenticated, service_role;
grant execute on function public.has_app_release_updates(uuid) to authenticated;

create function public.list_app_releases()
returns table (app_id uuid, id uuid, version text, label text, published_at timestamptz, is_initial boolean)
language sql stable security definer set search_path = '' as $$
  select r.app_id, r.id, r.version, r.label, r.published_at, r.is_initial
  from zen_private.app_releases r
  join public.apps a on a.id = r.app_id and a.status = 'Live'
  where (select zen_private.store_is_open())
    and ((select auth.uid()) is null or (select zen_private.current_account_is_active()))
  order by r.published_at desc, r.is_initial, r.id desc;
$$;
revoke all on function public.list_app_releases() from public, anon, authenticated, service_role;
grant execute on function public.list_app_releases() to anon, authenticated;

create function public.resolve_app_release_download(app_slug text, release_id uuid, caller_id uuid, caller_session_id uuid)
returns table (plan public.plan_type, allowed boolean, target_url text, object_path text)
language sql stable security definer set search_path = '' as $$
  select p.plan, entitlement.allowed,
    case when entitlement.allowed then
      case when p.plan = 'VIP' then case when initial_editable.value then l.vip_url else r.vip_url end
        else case when initial_editable.value then l.free_url else r.free_url end end
    end,
    case when entitlement.allowed then
      case when not initial_editable.value then r.object_path
        when coalesce(l.use_private_apk, true) then d.object_path end
    end
  from public.apps a
  join public.profiles p on p.id = caller_id
  join lateral (
    select ar.* from zen_private.app_releases ar
    where ar.app_id = a.id and (release_id is null or ar.id = release_id)
    order by ar.published_at desc, ar.is_initial, ar.id desc limit 1
  ) r on true
  cross join lateral (select a.access_plan = 'Free' or p.plan = 'VIP' as allowed) entitlement
  cross join lateral (select r.is_initial and not exists (
    select 1 from zen_private.app_releases ar where ar.app_id = a.id and not ar.is_initial
  ) as value) initial_editable
  left join public.app_download_links l on initial_editable.value and l.app_id = a.id
  left join public.app_downloads d on initial_editable.value and d.app_id = a.id
  where (select zen_private.store_is_open())
    and (select zen_private.account_session_is_active(caller_id, caller_session_id))
    and a.slug = app_slug and a.status = 'Live';
$$;
revoke all on function public.resolve_app_release_download(text, uuid, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.resolve_app_release_download(text, uuid, uuid, uuid) to service_role;

-- Keep old backend callers working during rollout; bare downloads select latest.
create or replace function public.resolve_app_download(app_slug text, caller_id uuid, caller_session_id uuid)
returns table (plan public.plan_type, target_url text, object_path text)
language sql stable security definer set search_path = '' as $$
  select r.plan, r.target_url, r.object_path
  from public.resolve_app_release_download(app_slug, null, caller_id, caller_session_id) r
  where r.allowed;
$$;

commit;
