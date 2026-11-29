create schema zen_private;
revoke all on schema zen_private from public, anon, authenticated;
grant usage on schema zen_private to authenticated;

create type public.app_kind as enum ('app', 'game');
create type public.app_status as enum ('Live', 'Review', 'Draft');
create type public.request_status as enum ('pending', 'approved', 'rejected');
create type public.request_kind as enum ('mod', 'update');
create type public.profile_role as enum ('Member', 'Premium', 'Moderator', 'Super Admin');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(btrim(display_name)) between 1 and 100),
  avatar_url text check (char_length(btrim(avatar_url)) between 1 and 2048),
  role public.profile_role not null default 'Member',
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now()
);

-- Do not copy client-controlled Auth metadata into role or points.
create function zen_private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function zen_private.create_profile() from public, anon, authenticated;

create trigger zen_create_profile
  after insert on auth.users
  for each row execute function zen_private.create_profile();

insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- Keep outside PostgREST's exposed schemas. Definer avoids recursive profile RLS.
create function zen_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'Super Admin'
  );
$$;
revoke all on function zen_private.is_admin() from public, anon, authenticated;
grant execute on function zen_private.is_admin() to authenticated;

create table public.apps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid default auth.uid() references public.profiles (id) on delete set null,
  slug text not null unique check (char_length(slug) between 1 and 120 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  developer text not null check (char_length(btrim(developer)) between 1 and 120),
  kind public.app_kind not null,
  category text not null check (char_length(btrim(category)) between 1 and 80),
  version text not null check (char_length(btrim(version)) between 1 and 64),
  size_mb numeric(10, 2) not null check (size_mb > 0 and size_mb <> 'NaN'::numeric),
  rating numeric(2, 1) not null default 0 check (rating between 0 and 5),
  highlight text not null check (char_length(btrim(highlight)) between 1 and 250),
  features text[] not null default '{}' check (
    cardinality(features) <= 20
    and coalesce(array_ndims(features), 1) = 1
    and array_position(features, null) is null
  ),
  description text not null check (char_length(btrim(description)) between 1 and 5000),
  icon text not null check (char_length(btrim(icon)) between 1 and 2048),
  banner text not null check (char_length(btrim(banner)) between 1 and 2048),
  status public.app_status not null default 'Draft',
  featured boolean not null default false,
  editor boolean not null default false,
  popular boolean not null default false,
  created_at timestamptz not null default now()
);

create index zen_apps_owner_idx on public.apps (owner_id);
create index zen_apps_live_created_idx on public.apps (created_at desc) where status = 'Live';

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  app_name text not null check (char_length(btrim(app_name)) between 1 and 160),
  app_id uuid references public.apps (id) on delete set null,
  kind public.request_kind not null default 'mod',
  note text not null check (char_length(btrim(note)) between 1 and 2000),
  status public.request_status not null default 'pending',
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index zen_requests_requester_idx on public.requests (requester_id);
create index zen_requests_status_created_idx on public.requests (status, created_at desc);

alter table public.profiles enable row level security;
alter table public.apps enable row level security;
alter table public.requests enable row level security;

revoke all on table public.profiles, public.apps, public.requests from public, anon, authenticated;

grant select on public.profiles to authenticated;
-- Even administrators using the user API cannot change role or points.
-- Bootstrap and manage privileged roles only from trusted database administration.
grant update (display_name, avatar_url) on public.profiles to authenticated;

grant select on public.apps to anon, authenticated;
grant delete on public.apps to authenticated;
grant insert (
  owner_id, slug, name, developer, kind, category, version, size_mb, rating,
  highlight, features, description, icon, banner, status, featured, editor, popular
), update (
  owner_id, slug, name, developer, kind, category, version, size_mb, rating,
  highlight, features, description, icon, banner, status, featured, editor, popular
) on public.apps to authenticated;

grant select, delete on public.requests to authenticated;
grant insert (app_name, app_id, kind, note), update (app_name, app_id, kind, note, status) on public.requests to authenticated;

-- Derive review attribution rather than trusting fields sent by the client.
create function zen_private.record_request_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status is distinct from new.status then
    if new.status = 'pending' then
      new.reviewed_by := null;
      new.reviewed_at := null;
    else
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    end if;
  end if;
  return new;
end;
$$;
revoke all on function zen_private.record_request_review() from public, anon, authenticated;

create trigger zen_record_request_review
  before update of status on public.requests
  for each row execute function zen_private.record_request_review();

create policy "Profiles: own or admin read"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select zen_private.is_admin()));

create policy "Profiles: own or admin edit"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select zen_private.is_admin()))
  with check (id = (select auth.uid()) or (select zen_private.is_admin()));

create policy "Apps: public live catalog"
  on public.apps for select to anon, authenticated
  using (status = 'Live');

create policy "Apps: owners read own entries"
  on public.apps for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "Apps: owners submit without publishing or promotion"
  on public.apps for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and status in ('Draft', 'Review')
    and not (featured or editor or popular)
  );

create policy "Apps: owners edit unpublished entries"
  on public.apps for update to authenticated
  using (owner_id = (select auth.uid()) and status in ('Draft', 'Review'))
  with check (
    owner_id = (select auth.uid()) and status in ('Draft', 'Review')
    and not (featured or editor or popular)
  );

create policy "Apps: owners delete drafts"
  on public.apps for delete to authenticated
  using (owner_id = (select auth.uid()) and status = 'Draft');

create policy "Apps: admins manage catalog"
  on public.apps for all to authenticated
  using ((select zen_private.is_admin()))
  with check ((select zen_private.is_admin()));

create policy "Requests: owners read own requests"
  on public.requests for select to authenticated
  using (requester_id = (select auth.uid()));

create policy "Requests: owners submit pending requests"
  on public.requests for insert to authenticated
  with check (
    requester_id = (select auth.uid()) and status = 'pending'
    and (app_id is null or exists (select 1 from public.apps where apps.id = requests.app_id and apps.status = 'Live'))
  );

create policy "Requests: owners edit pending requests"
  on public.requests for update to authenticated
  using (requester_id = (select auth.uid()) and status = 'pending')
  with check (
    requester_id = (select auth.uid()) and status = 'pending'
    and (app_id is null or exists (select 1 from public.apps where apps.id = requests.app_id and apps.status = 'Live'))
  );

create policy "Requests: owners withdraw pending requests"
  on public.requests for delete to authenticated
  using (requester_id = (select auth.uid()) and status = 'pending');

create policy "Requests: admins read requests"
  on public.requests for select to authenticated
  using ((select zen_private.is_admin()));

create policy "Requests: admins moderate requests"
  on public.requests for update to authenticated
  using ((select zen_private.is_admin()))
  with check ((select zen_private.is_admin()));

create policy "Requests: admins remove requests"
  on public.requests for delete to authenticated
  using ((select zen_private.is_admin()));

-- Only publish nonsensitive artwork here: known public URLs bypass object RLS.
insert into storage.buckets (id, name, public, allowed_mime_types)
values
  ('catalog-assets', 'catalog-assets', true, array['image/avif', 'image/jpeg', 'image/png', 'image/webp']),
  ('apks', 'apks', false, array['application/vnd.android.package-archive', 'application/octet-stream']);

create policy "ZEN Storage: admins manage published artwork"
  on storage.objects for all to authenticated
  using (bucket_id = 'catalog-assets' and (select zen_private.is_admin()))
  with check (bucket_id = 'catalog-assets' and (select zen_private.is_admin()));

-- No public/private APK listing or download for ordinary users. A future
-- authorized download route can issue short-lived signed URLs after checks.
create policy "ZEN Storage: admins manage private APK files"
  on storage.objects for all to authenticated
  using (bucket_id = 'apks' and (select zen_private.is_admin()))
  with check (bucket_id = 'apks' and lower(name) like '%.apk' and (select zen_private.is_admin()));
