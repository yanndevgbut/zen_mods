begin;

create function zen_private.update_catalog_metadata(target_app_id uuid, app_fields jsonb)
returns void language sql set search_path = '' as $$
  update public.apps a set (name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan, featured, editor, popular) =
    (f.name, f.developer, f.kind, f.category, f.version, f.size_mb, f.highlight, f.description, f.icon, f.banner, f.features, f.status, f.access_plan, f.featured, f.editor, f.popular)
  from pg_catalog.jsonb_populate_record(null::public.apps, $2) f
  where a.id = $1;
$$;
revoke all on function zen_private.update_catalog_metadata(uuid, jsonb) from public, anon, authenticated, service_role;

-- Keep existing clients working for metadata-only saves, but never write links here.
create or replace function public.save_catalog_app(target_app_id uuid, app_fields jsonb, free_link text, vip_link text, use_private_apk boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  links public.app_download_links;
begin
  if $1 is null or not zen_private.is_admin() then raise insufficient_privilege; end if;
  perform 1 from public.apps a where a.id = $1 for no key update;
  if not found then return null; end if;
  if not zen_private.is_admin() then raise insufficient_privilege; end if;

  if not exists (select 1 from zen_private.app_releases r where r.app_id = $1 and not r.is_initial) then
    select l.* into links from public.app_download_links l where l.app_id = $1;
    if links.free_url is distinct from $3 or links.vip_url is distinct from $4
      or ($5 is not null and $5 is distinct from coalesce(links.use_private_apk, true)) then
      raise exception using errcode = 'ZC001', message = 'Download link changes require fresh MFA';
    end if;
  end if;
  perform zen_private.update_catalog_metadata($1, $2);
  return $1;
end;
$$;

create function public.save_catalog_app_links(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, target_app_id uuid, app_fields jsonb, free_link text, vip_link text, expected_free_link text, expected_vip_link text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  checked_at timestamptz;
  links public.app_download_links;
begin
  -- Same lock order and replay scope as creation and release publication.
  perform 1 from auth.users u where u.id = $1 for share;
  if not found then raise insufficient_privilege; end if;
  perform 1 from public.profiles p where p.id = $1 and p.role = 'Super Admin' for no key update;
  if not found then raise insufficient_privilege; end if;
  perform 1 from public.apps a where a.id = $5 for no key update;
  if not found then return 'not_found'; end if;
  if not zen_private.account_session_is_active($1, $2) then raise insufficient_privilege; end if;
  checked_at := pg_catalog.clock_timestamp();
  if $4 is null or $4 > checked_at + interval '5 seconds' or $4 <= checked_at - interval '30 seconds' then
    return 'expired';
  end if;
  if $3 is null or $3 !~ '^[0-9a-f]{64}$' then return 'failed'; end if;
  if exists (select 1 from zen_private.app_releases r where r.app_id = $5 and not r.is_initial) then
    return 'locked';
  end if;
  select l.* into links from public.app_download_links l where l.app_id = $5;
  if links.free_url is distinct from $9 or links.vip_url is distinct from $10 then return 'stale'; end if;

  delete from zen_private.catalog_totp_uses u where u.actor_id = $1 and u.expires_at <= checked_at;
  insert into zen_private.catalog_totp_uses values ($1, $3, checked_at + interval '120 seconds')
    on conflict do nothing;
  if not found then return 'reused'; end if;

  begin
    perform zen_private.update_catalog_metadata($5, $6);
    insert into public.app_download_links (app_id, free_url, vip_url, use_private_apk)
      values ($5, $7, $8, true)
      on conflict on constraint app_download_links_pkey do update
      set free_url = excluded.free_url, vip_url = excluded.vip_url;
  exception
    when foreign_key_violation then return 'invalid_category';
    when check_violation or not_null_violation then return 'failed';
  end;
  return 'saved';
end;
$$;
revoke all on function public.save_catalog_app_links(uuid, uuid, text, timestamptz, uuid, jsonb, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.save_catalog_app_links(uuid, uuid, text, timestamptz, uuid, jsonb, text, text, text, text) to service_role;

commit;
