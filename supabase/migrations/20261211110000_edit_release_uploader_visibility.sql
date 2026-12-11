begin;

alter table zen_private.app_releases add column uploader_name_snapshot text
  check (pg_catalog.char_length(uploader_name_snapshot) between 1 and 100 and uploader_name_snapshot !~ '[[:cntrl:]]');

create function zen_private.release_uploader_name(uploader_id uuid)
returns text language sql stable set search_path = '' as $$
  select pg_catalog.btrim(p.display_name)
  from public.profiles p
  where p.id = $1 and pg_catalog.char_length(pg_catalog.btrim(p.display_name)) between 1 and 100
    and p.display_name !~ '[[:cntrl:]]';
$$;
revoke all on function zen_private.release_uploader_name(uuid) from public, anon, authenticated, service_role;

-- Only initial releases have a recorded creator in apps.owner_id.
update zen_private.app_releases r
set uploader_name_snapshot = coalesce(r.uploader_display_name, case when r.is_initial then zen_private.release_uploader_name(a.owner_id) end)
from public.apps a where a.id = r.app_id;

create function zen_private.snapshot_initial_uploader()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select zen_private.release_uploader_name(a.owner_id) into new.uploader_name_snapshot
    from public.apps a where a.id = new.app_id;
  return new;
end;
$$;
revoke all on function zen_private.snapshot_initial_uploader() from public, anon, authenticated, service_role;
create trigger zen_snapshot_initial_uploader before insert on zen_private.app_releases
  for each row when (new.is_initial) execute function zen_private.snapshot_initial_uploader();

-- Keep the existing publication transaction and replay checks behind the same public signature.
alter function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean) set schema zen_private;
revoke all on function zen_private.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean) from public, anon, authenticated, service_role;

create function public.publish_app_release(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, target_app_id uuid, release_version text, release_label text, free_link text, vip_link text, show_uploader boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare outcome text;
begin
  outcome := zen_private.publish_app_release($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);
  if outcome = 'saved' then
    update zen_private.app_releases r
      set uploader_name_snapshot = coalesce(r.uploader_display_name, zen_private.release_uploader_name($1))
      where r.id = (select latest.id from zen_private.app_releases latest where latest.app_id = $5
        order by latest.published_at desc, latest.is_initial, latest.id desc limit 1);
  end if;
  return outcome;
end;
$$;
revoke all on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean) to service_role;

create or replace function public.publish_app_release(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, target_app_id uuid, release_version text, release_label text, free_link text, vip_link text)
returns text language sql security definer set search_path = '' as $$
  select public.publish_app_release($1, $2, $3, $4, $5, $6, $7, $8, $9, false);
$$;

create function public.get_catalog_uploader_visibility(target_app_id uuid)
returns table (release_id uuid, can_show boolean, visible boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not zen_private.is_admin() then raise insufficient_privilege; end if;
  return query select r.id, r.uploader_name_snapshot is not null, r.uploader_display_name is not null
    from zen_private.app_releases r where r.app_id = $1
    order by r.published_at desc, r.is_initial, r.id desc limit 1;
end;
$$;
revoke all on function public.get_catalog_uploader_visibility(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_catalog_uploader_visibility(uuid) to authenticated;

create function zen_private.set_latest_uploader_visibility(target_app_id uuid, expected_release_id uuid, show_uploader boolean)
returns void language plpgsql set search_path = '' as $$
begin
  if $2 is null then return; end if;
  update zen_private.app_releases r
    set uploader_display_name = case when $3 then r.uploader_name_snapshot end
    where r.id = $2 and r.uploader_name_snapshot is not null
      and r.id = (select latest.id from zen_private.app_releases latest where latest.app_id = $1
        order by latest.published_at desc, latest.is_initial, latest.id desc limit 1);
  if not found then raise exception using errcode = 'ZC002', message = 'Uploader or latest release changed'; end if;
end;
$$;
revoke all on function zen_private.set_latest_uploader_visibility(uuid, uuid, boolean) from public, anon, authenticated, service_role;

create function public.save_catalog_app(target_app_id uuid, app_fields jsonb, free_link text, vip_link text, use_private_apk boolean, uploader_release_id uuid, show_uploader boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare saved_id uuid;
begin
  saved_id := public.save_catalog_app($1, $2, $3, $4, $5);
  if saved_id is not null then perform zen_private.set_latest_uploader_visibility(saved_id, $6, $7); end if;
  return saved_id;
end;
$$;
revoke all on function public.save_catalog_app(uuid, jsonb, text, text, boolean, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.save_catalog_app(uuid, jsonb, text, text, boolean, uuid, boolean) to authenticated;

create function public.save_catalog_app_links(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, target_app_id uuid, app_fields jsonb, free_link text, vip_link text, expected_free_link text, expected_vip_link text, uploader_release_id uuid, show_uploader boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare outcome text;
begin
  outcome := public.save_catalog_app_links($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);
  if outcome = 'saved' then perform zen_private.set_latest_uploader_visibility($5, $11, $12); end if;
  return outcome;
end;
$$;
revoke all on function public.save_catalog_app_links(uuid, uuid, text, timestamptz, uuid, jsonb, text, text, text, text, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.save_catalog_app_links(uuid, uuid, text, timestamptz, uuid, jsonb, text, text, text, text, uuid, boolean) to service_role;

commit;
