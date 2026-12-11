begin;

alter table zen_private.app_releases add column uploader_display_name text
  check (pg_catalog.char_length(uploader_display_name) between 1 and 100 and uploader_display_name !~ '[[:cntrl:]]');

-- Keep the previous signatures available so existing deployments can still publish during rollout.
create function public.create_catalog_app(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, app_fields jsonb, free_link text, vip_link text, show_uploader boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  fields public.apps;
  saved_id uuid;
  checked_at timestamptz;
  uploader_name text;
begin
  perform 1 from auth.users u where u.id = $1 for share;
  if not found then raise insufficient_privilege; end if;
  select case when $8 then nullif(pg_catalog.btrim(p.display_name), '') end into uploader_name
    from public.profiles p where p.id = $1 and p.role = 'Super Admin' for no key update;
  if not found or not zen_private.account_session_is_active($1, $2) then raise insufficient_privilege; end if;
  checked_at := pg_catalog.clock_timestamp();
  if $4 is null or $4 > checked_at + interval '5 seconds' or $4 <= checked_at - interval '30 seconds' then
    return 'expired';
  end if;
  if $8 and (uploader_name is null or uploader_name ~ '[[:cntrl:]]') then return 'missing_uploader_name'; end if;

  delete from zen_private.catalog_totp_uses u where u.actor_id = $1 and u.expires_at <= checked_at;
  insert into zen_private.catalog_totp_uses values ($1, $3, checked_at + interval '120 seconds')
    on conflict do nothing;
  if not found then return 'reused'; end if;

  begin
    fields := pg_catalog.jsonb_populate_record(null::public.apps, $5);
    for attempt in 1..2 loop
      insert into public.apps (owner_id, slug, name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan, featured, editor, popular)
        values ($1, fields.slug, fields.name, fields.developer, fields.kind, fields.category, fields.version, fields.size_mb, fields.highlight, fields.description, fields.icon, fields.banner, fields.features, fields.status, fields.access_plan, fields.featured, fields.editor, fields.popular)
        on conflict (slug) do nothing returning id into saved_id;
      exit when saved_id is not null;
      fields.slug := fields.slug || '-' || pg_catalog.left(pg_catalog.gen_random_uuid()::text, 8);
    end loop;
    if saved_id is null then return 'failed'; end if;
    insert into public.app_download_links (app_id, free_url, vip_url, use_private_apk)
      values (saved_id, free_link, vip_link, false);
    if uploader_name is not null then
      update zen_private.app_releases r set uploader_display_name = uploader_name where r.app_id = saved_id and r.is_initial;
      if not found then raise exception 'Initial release missing'; end if;
    end if;
  exception
    when foreign_key_violation then return 'invalid_category';
    when others then return 'failed';
  end;
  return 'saved';
end;
$$;
revoke all on function public.create_catalog_app(uuid, uuid, text, timestamptz, jsonb, text, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.create_catalog_app(uuid, uuid, text, timestamptz, jsonb, text, text, boolean) to service_role;

create function public.publish_app_release(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, target_app_id uuid, release_version text, release_label text, free_link text, vip_link text, show_uploader boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare
  checked_at timestamptz;
  version_value text := pg_catalog.btrim($6);
  label_value text := pg_catalog.btrim($7);
  uploader_name text;
begin
  perform 1 from auth.users u where u.id = $1 for share;
  if not found then raise insufficient_privilege; end if;
  select case when $10 then nullif(pg_catalog.btrim(p.display_name), '') end into uploader_name
    from public.profiles p where p.id = $1 and p.role = 'Super Admin' for no key update;
  if not found or not zen_private.account_session_is_active($1, $2) then raise insufficient_privilege; end if;
  checked_at := pg_catalog.clock_timestamp();
  if $4 is null or $4 > checked_at + interval '5 seconds' or $4 <= checked_at - interval '30 seconds' then
    return 'expired';
  end if;
  if $3 is null or $3 !~ '^[0-9a-f]{64}$' then return 'failed'; end if;
  if $10 and (uploader_name is null or uploader_name ~ '[[:cntrl:]]') then return 'missing_uploader_name'; end if;

  delete from zen_private.catalog_totp_uses u where u.actor_id = $1 and u.expires_at <= checked_at;
  insert into zen_private.catalog_totp_uses values ($1, $3, checked_at + interval '120 seconds')
    on conflict do nothing;
  if not found then return 'reused'; end if;

  begin
    if $8 is null or $9 is null
      or version_value is null or pg_catalog.char_length(version_value) not between 1 and 64 or version_value ~ '[[:cntrl:]]'
      or label_value is null or pg_catalog.char_length(label_value) not between 1 and 40 or label_value ~ '[[:cntrl:]]'
    then return 'failed'; end if;

    perform 1 from public.apps a where a.id = $5 for no key update;
    if not found then return 'not_found'; end if;

    if not exists (select 1 from zen_private.app_releases r where r.app_id = $5 and not r.is_initial) then
      update zen_private.app_releases r
        set free_url = l.free_url, vip_url = l.vip_url,
          object_path = case when coalesce(l.use_private_apk, true) then d.object_path end
        from public.apps a
        left join public.app_download_links l on l.app_id = a.id
        left join public.app_downloads d on d.app_id = a.id
        where a.id = $5 and r.app_id = a.id and r.is_initial;
    end if;

    insert into zen_private.app_releases (app_id, version, label, published_at, free_url, vip_url, uploader_display_name)
      select $5, version_value, label_value,
        greatest(pg_catalog.clock_timestamp(), pg_catalog.max(r.published_at) + interval '1 microsecond'), $8, $9, uploader_name
      from zen_private.app_releases r where r.app_id = $5;
    update public.apps a set version = version_value where a.id = $5;
  exception when others then return 'failed';
  end;
  return 'saved';
end;
$$;
revoke all on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean) to service_role;

drop function public.list_app_releases();
create function public.list_app_releases()
returns table (app_id uuid, id uuid, version text, label text, published_at timestamptz, is_initial boolean, uploader_display_name text)
language sql stable security definer set search_path = '' as $$
  select r.app_id, r.id, r.version, r.label, r.published_at, r.is_initial, r.uploader_display_name
  from zen_private.app_releases r
  join public.apps a on a.id = r.app_id and a.status = 'Live'
  where (select zen_private.store_is_open())
    and ((select auth.uid()) is null or (select zen_private.current_account_is_active()))
  order by r.published_at desc, r.is_initial, r.id desc;
$$;
revoke all on function public.list_app_releases() from public, anon, authenticated, service_role;
grant execute on function public.list_app_releases() to anon, authenticated;

commit;
