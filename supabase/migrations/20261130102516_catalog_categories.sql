create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 80)
);

alter table public.categories enable row level security;
revoke all on public.categories from public, anon, authenticated;
grant select on public.categories to anon, authenticated;
grant insert (name), update (name) on public.categories to authenticated;
grant delete on public.categories to authenticated;
create policy "Public reads categories" on public.categories for select to anon, authenticated using (true);
create policy "Admins manage categories" on public.categories for all to authenticated
  using ((select zen_private.is_admin())) with check ((select zen_private.is_admin()));

lock table public.apps in share row exclusive mode;
insert into public.categories (name) select distinct category from public.apps;
create index apps_category_idx on public.apps (category);
alter table public.apps add constraint apps_category_fkey foreign key (category)
  references public.categories (name) on update cascade on delete restrict;

-- Null means the admin UI is no longer managing the legacy private APK option.
create or replace function public.save_catalog_app(target_app_id uuid, app_fields jsonb, free_link text, vip_link text, use_private_apk boolean)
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
  insert into public.app_download_links as links (app_id, free_url, vip_url, use_private_apk)
    values (saved_id, free_link, vip_link, coalesce($5, target_app_id is not null))
    on conflict on constraint app_download_links_pkey do update
    set free_url = excluded.free_url, vip_url = excluded.vip_url, use_private_apk = coalesce($5, links.use_private_apk);
  return saved_id;
end;
$$;
