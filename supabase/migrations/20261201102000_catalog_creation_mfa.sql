begin;

-- Keep reads, updates and deletes at the existing Admin AAL2 boundary. No client inserts.
drop policy "Apps: admins manage catalog" on public.apps;
create policy "Apps: admins read catalog" on public.apps for select to authenticated
  using ((select zen_private.is_admin()));
create policy "Apps: admins update catalog" on public.apps for update to authenticated
  using ((select zen_private.is_admin())) with check ((select zen_private.is_admin()));
create policy "Apps: admins delete catalog" on public.apps for delete to authenticated
  using ((select zen_private.is_admin()));

revoke insert on public.apps from public, anon, authenticated, service_role;
revoke insert (id, owner_id, slug, name, developer, kind, category, version, size_mb, rating,
  highlight, features, description, icon, banner, status, featured, editor, popular, created_at, access_plan)
  on public.apps from public, anon, authenticated, service_role;

create or replace function public.save_catalog_app(target_app_id uuid, app_fields jsonb, free_link text, vip_link text, use_private_apk boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  fields public.apps;
  saved_id uuid;
begin
  if target_app_id is null or not zen_private.is_admin() then raise insufficient_privilege; end if;
  fields := pg_catalog.jsonb_populate_record(null::public.apps, app_fields);
  update public.apps a set (name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan, featured, editor, popular) =
    (fields.name, fields.developer, fields.kind, fields.category, fields.version, fields.size_mb, fields.highlight, fields.description, fields.icon, fields.banner, fields.features, fields.status, fields.access_plan, fields.featured, fields.editor, fields.popular)
  where a.id = target_app_id returning a.id into saved_id;
  if saved_id is null then return null; end if;
  insert into public.app_download_links as links (app_id, free_url, vip_url, use_private_apk)
    values (saved_id, free_link, vip_link, coalesce($5, true))
    on conflict on constraint app_download_links_pkey do update
    set free_url = excluded.free_url, vip_url = excluded.vip_url, use_private_apk = coalesce($5, links.use_private_apk);
  return saved_id;
end;
$$;
revoke all on function public.save_catalog_app(uuid, jsonb, text, text, boolean) from public, anon, authenticated, service_role;
grant execute on function public.save_catalog_app(uuid, jsonb, text, text, boolean) to authenticated;

create table zen_private.catalog_totp_uses (
  actor_id uuid not null references public.profiles (id) on delete cascade,
  code_tag text not null check (code_tag ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  primary key (actor_id, code_tag)
);
alter table zen_private.catalog_totp_uses enable row level security;
revoke all on zen_private.catalog_totp_uses from public, anon, authenticated, service_role;

-- The backend calls this only after verifying a fresh Auth challenge for this actor.
-- The tag is keyed, action-scoped, and never taken from the client.
create function public.create_catalog_app(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, app_fields jsonb, free_link text, vip_link text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  fields public.apps;
  saved_id uuid;
  checked_at timestamptz;
begin
  -- Use moderation's Auth-then-profile lock order. Serialize each actor's saves.
  perform 1 from auth.users u where u.id = $1 for share;
  if not found then raise insufficient_privilege; end if;
  perform 1 from public.profiles p where p.id = $1 and p.role = 'Super Admin' for no key update;
  if not found or not zen_private.account_session_is_active($1, $2) then raise insufficient_privilege; end if;
  checked_at := pg_catalog.clock_timestamp();
  if $4 is null or $4 > checked_at + interval '5 seconds' or $4 <= checked_at - interval '30 seconds' then
    return 'expired';
  end if;

  -- Auth accepts the previous/current/next 30-second TOTP time step. Keep each
  -- accepted tag for 120 seconds to cover the full window, including boundaries.
  delete from zen_private.catalog_totp_uses u where u.actor_id = $1 and u.expires_at <= checked_at;
  insert into zen_private.catalog_totp_uses values ($1, $3, checked_at + interval '120 seconds')
    on conflict do nothing;
  if not found then return 'reused'; end if;

  -- Roll back catalog writes, not code consumption, on a failed save.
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
  exception
    when foreign_key_violation then return 'invalid_category';
    when others then return 'failed';
  end;
  return 'saved';
end;
$$;
revoke all on function public.create_catalog_app(uuid, uuid, text, timestamptz, jsonb, text, text) from public, anon, authenticated, service_role;
grant execute on function public.create_catalog_app(uuid, uuid, text, timestamptz, jsonb, text, text) to service_role;

commit;
