create type public.plan_type as enum ('Free', 'VIP');

alter table public.profiles add column plan public.plan_type not null default 'Free';
alter table public.apps add column access_plan public.plan_type not null default 'Free';
grant insert (access_plan), update (access_plan) on public.apps to authenticated;

-- Owners can submit Free drafts; only admins can mark an app VIP.
alter policy "Apps: owners submit without publishing or promotion" on public.apps
  with check (owner_id = (select auth.uid()) and status in ('Draft', 'Review')
    and access_plan = 'Free' and not (featured or editor or popular));
alter policy "Apps: owners edit unpublished entries" on public.apps
  using (owner_id = (select auth.uid()) and status in ('Draft', 'Review') and access_plan = 'Free')
  with check (owner_id = (select auth.uid()) and status in ('Draft', 'Review')
    and access_plan = 'Free' and not (featured or editor or popular));
alter policy "Apps: owners delete drafts" on public.apps
  using (owner_id = (select auth.uid()) and status = 'Draft' and access_plan = 'Free');

create table public.app_downloads (
  app_id uuid primary key references public.apps (id) on delete cascade,
  object_path text not null unique check (
    char_length(object_path) between 5 and 512
    and object_path ~ '^[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$'
    and lower(object_path) like '%.apk'
  )
);
alter table public.app_downloads enable row level security;
revoke all on public.app_downloads from public, anon, authenticated;
grant select, insert, update, delete on public.app_downloads to authenticated;
create policy "Admin APK mappings" on public.app_downloads for all to authenticated
  using ((select zen_private.is_admin())) with check ((select zen_private.is_admin()));

create function public.set_user_plan(target_user_id uuid, new_plan public.plan_type)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not zen_private.is_admin() then
    raise insufficient_privilege using message = 'Super Admin required';
  end if;
  update public.profiles set plan = new_plan where id = target_user_id;
  return found;
end;
$$;
revoke all on function public.set_user_plan(uuid, public.plan_type) from public, anon, authenticated;
grant execute on function public.set_user_plan(uuid, public.plan_type) to authenticated;

-- Only return the object key when the caller is entitled now. Storage checks again when signing.
create function public.get_download_path(app_slug text)
returns text language sql stable security definer set search_path = '' as $$
  select d.object_path
  from public.app_downloads d
  join public.apps a on a.id = d.app_id
  join public.profiles p on p.id = (select auth.uid())
  where a.slug = app_slug and a.status = 'Live'
    and (a.access_plan = 'Free' or p.plan = 'VIP');
$$;
revoke all on function public.get_download_path(text) from public, anon, authenticated;
grant execute on function public.get_download_path(text) to authenticated;

create function zen_private.can_download_apk(apk_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.app_downloads d join public.apps a on a.id = d.app_id
    join public.profiles p on p.id = (select auth.uid())
    where d.object_path = apk_path and a.status = 'Live'
      and (a.access_plan = 'Free' or p.plan = 'VIP')
  );
$$;
revoke all on function zen_private.can_download_apk(text) from public, anon, authenticated;
grant execute on function zen_private.can_download_apk(text) to authenticated;
create policy "Entitled accounts read published APKs" on storage.objects for select to authenticated
  using (bucket_id = 'apks' and zen_private.can_download_apk(name));
