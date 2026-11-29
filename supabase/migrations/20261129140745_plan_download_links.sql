create table public.app_download_links (
  app_id uuid primary key references public.apps (id) on delete cascade,
  free_url text check (char_length(free_url) <= 2048 and free_url ~ '^https://'),
  vip_url text check (char_length(vip_url) <= 2048 and vip_url ~ '^https://(www\.)?mediafire\.com/'),
  use_private_apk boolean not null default false
);

alter table public.app_download_links enable row level security;
revoke all on public.app_download_links from public, anon, authenticated;
grant select on public.app_download_links to authenticated;
create policy "Admins read download settings" on public.app_download_links for select to authenticated
  using ((select zen_private.is_admin()));

create function public.save_catalog_app(target_app_id uuid, app_fields jsonb, free_link text, vip_link text, use_private_apk boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  fields public.apps;
  saved_id uuid;
begin
  if not zen_private.is_admin() then raise insufficient_privilege; end if;
  fields := pg_catalog.jsonb_populate_record(null::public.apps, app_fields);
  if target_app_id is null then
    insert into public.apps (slug, name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan, featured, editor, popular)
    values (fields.slug, fields.name, fields.developer, fields.kind, fields.category, fields.version, fields.size_mb, fields.highlight, fields.description, fields.icon, fields.banner, fields.features, fields.status, fields.access_plan, fields.featured, fields.editor, fields.popular)
    returning id into saved_id;
  else
    update public.apps a set (name, developer, kind, category, version, size_mb, highlight, description, icon, banner, features, status, access_plan, featured, editor, popular) =
      (fields.name, fields.developer, fields.kind, fields.category, fields.version, fields.size_mb, fields.highlight, fields.description, fields.icon, fields.banner, fields.features, fields.status, fields.access_plan, fields.featured, fields.editor, fields.popular)
    where a.id = target_app_id returning a.id into saved_id;
  end if;
  if saved_id is null then return null; end if;
  insert into public.app_download_links (app_id, free_url, vip_url, use_private_apk)
    values (saved_id, free_link, vip_link, $5)
    on conflict on constraint app_download_links_pkey do update
    set free_url = excluded.free_url, vip_url = excluded.vip_url, use_private_apk = excluded.use_private_apk;
  return saved_id;
end;
$$;
revoke all on function public.save_catalog_app(uuid, jsonb, text, text, boolean) from public, anon, authenticated;
grant execute on function public.save_catalog_app(uuid, jsonb, text, text, boolean) to authenticated;

create function public.resolve_app_download(app_slug text)
returns table (plan public.plan_type, target_url text, object_path text)
language sql stable security definer set search_path = '' as $$
  select p.plan, case when p.plan = 'VIP' then l.vip_url else l.free_url end,
    case when coalesce(l.use_private_apk, true) then d.object_path end
  from public.apps a
  join public.profiles p on p.id = (select auth.uid())
  left join public.app_download_links l on l.app_id = a.id
  left join public.app_downloads d on d.app_id = a.id
  where a.slug = app_slug and a.status = 'Live' and (a.access_plan = 'Free' or p.plan = 'VIP');
$$;
revoke all on function public.resolve_app_download(text) from public, anon, authenticated;
grant execute on function public.resolve_app_download(text) to authenticated;

-- Keep the old endpoint compatible while preventing it from ignoring opt-out.
create or replace function public.get_download_path(app_slug text)
returns text language sql stable security definer set search_path = '' as $$
  select r.object_path from public.resolve_app_download(app_slug) r;
$$;
