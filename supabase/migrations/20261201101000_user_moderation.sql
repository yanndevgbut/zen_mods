begin;

-- Retain actor and target IDs after hard deletion. Never expose moderation reasons through the API.
create table zen_private.user_moderation_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  target_user_id uuid not null,
  action text not null check (action in ('ban', 'unban', 'delete')),
  reason text not null check (pg_catalog.char_length(reason) between 1 and 500 and reason !~ '[[:cntrl:]]' and reason ~ '[^[:space:]]'),
  changed_at timestamptz not null default pg_catalog.clock_timestamp(),
  check (actor_id <> target_user_id)
);
alter table zen_private.user_moderation_audit enable row level security;
revoke all on zen_private.user_moderation_audit from public, anon, authenticated, service_role;

-- Serialize new sessions with the Auth user lock used by moderation. This covers an
-- authentication request that read the user just before the ban committed.
create function zen_private.require_unbanned_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from auth.users u
    where u.id = new.user_id and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= pg_catalog.statement_timestamp())
    for update;
  if not found then raise insufficient_privilege using message = 'Account cannot start a session'; end if;
  return new;
end;
$$;
revoke all on function zen_private.require_unbanned_auth_user() from public, anon, authenticated, service_role;
create trigger zen_require_unbanned_auth_user before insert on auth.sessions
  for each row execute function zen_private.require_unbanned_auth_user();

-- Read live Auth state, not just JWT signature/expiration. A session must belong to the user.
create function zen_private.account_session_is_active(user_id uuid, session_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
    join auth.sessions s on s.user_id = u.id and s.id = $2
    where u.id = $1 and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= pg_catalog.statement_timestamp())
      and (s.not_after is null or s.not_after > pg_catalog.statement_timestamp())
  );
$$;
revoke all on function zen_private.account_session_is_active(uuid, uuid) from public, anon, authenticated, service_role;

create function zen_private.current_account_session_id()
returns uuid language sql stable set search_path = '' as $$
  select case when claim ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then claim::uuid end
  from (select (select auth.jwt()) ->> 'session_id' as claim) jwt;
$$;
revoke all on function zen_private.current_account_session_id() from public, anon, authenticated, service_role;

create function zen_private.current_account_is_active()
returns boolean language sql stable security definer set search_path = '' as $$
  select zen_private.account_session_is_active((select auth.uid()), zen_private.current_account_session_id());
$$;
revoke all on function zen_private.current_account_is_active() from public, anon, authenticated, service_role;
grant execute on function zen_private.current_account_is_active() to authenticated;

-- Only checks the caller. The server can forward this session ID to service-only RPCs.
create function public.get_active_account_session(expected_user_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) = expected_user_id and zen_private.current_account_is_active()
    then zen_private.current_account_session_id() end;
$$;
revoke all on function public.get_active_account_session(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_active_account_session(uuid) to authenticated;

create or replace function zen_private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and zen_private.current_account_is_active()
    and exists (
      select 1 from public.profiles where id = (select auth.uid()) and role = 'Super Admin'
    );
$$;

-- Only authenticated access is restricted; anonymous public reads still obey maintenance RLS.
create policy "Moderation: active account" on public.profiles as restrictive for all to authenticated
  using ((select zen_private.current_account_is_active())) with check ((select zen_private.current_account_is_active()));
create policy "Moderation: active account" on public.apps as restrictive for all to authenticated
  using ((select zen_private.current_account_is_active())) with check ((select zen_private.current_account_is_active()));
create policy "Moderation: active account" on public.categories as restrictive for all to authenticated
  using ((select zen_private.current_account_is_active())) with check ((select zen_private.current_account_is_active()));
create policy "Moderation: active account" on public.requests as restrictive for all to authenticated
  using ((select zen_private.current_account_is_active())) with check ((select zen_private.current_account_is_active()));
create policy "Moderation: active account" on public.inbox_messages as restrictive for all to authenticated
  using ((select zen_private.current_account_is_active())) with check ((select zen_private.current_account_is_active()));
create policy "Moderation: active account" on public.mod_ratings as restrictive for all to authenticated
  using ((select zen_private.current_account_is_active())) with check ((select zen_private.current_account_is_active()));
-- Download settings, APK mappings, and Storage management already require is_admin().

create function public.moderate_auth_user(target_user_id uuid, moderation_action text, moderation_reason text, delete_confirmation text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := auth.uid();
  reason text := pg_catalog.btrim(moderation_reason);
  target_role public.profile_role;
  auth_super_admin boolean;
  ban_until timestamptz;
  was_banned boolean;
begin
  if not zen_private.is_admin() then
    raise insufficient_privilege using message = 'Super Admin with MFA required';
  end if;
  if target_user_id is null or moderation_action is null or moderation_action not in ('ban', 'unban', 'delete')
    or reason is null or pg_catalog.char_length(reason) not between 1 and 500 or reason ~ '[[:cntrl:]]' or reason !~ '[^[:space:]]'
    or (moderation_action = 'delete' and delete_confirmation is distinct from 'HAPUS') then
    raise invalid_parameter_value using message = 'Invalid moderation input';
  end if;
  if target_user_id = actor_id then return 'protected'; end if;

  -- Lock Auth then profile: serialize competing actions and protect concurrent role changes.
  select u.banned_until, u.is_super_admin into ban_until, auth_super_admin
  from auth.users u where u.id = target_user_id and u.deleted_at is null for update;
  if not found then return 'not_found'; end if;
  select p.role into target_role from public.profiles p where p.id = target_user_id for update;
  if not found then return 'not_found'; end if;
  if target_role = 'Super Admin' or coalesce(auth_super_admin, false) then return 'protected'; end if;

  -- Recheck actor after target locks, before mutating an Auth account.
  if not zen_private.is_admin() then
    raise insufficient_privilege using message = 'Super Admin with MFA required';
  end if;
  was_banned := coalesce(ban_until > pg_catalog.clock_timestamp(), false);

  if moderation_action = 'delete' then
    -- Do not orphan Storage objects or delete them indirectly. Use Storage tooling first.
    if exists (select 1 from storage.objects o where o.owner_id = target_user_id::text or o.owner = target_user_id) then
      return 'owns_storage';
    end if;
    -- Same hard delete as GoTrue. FKs cascade dependent Auth and app records.
    delete from auth.users u where u.id = target_user_id;
    if not found then return 'not_found'; end if;
  else
    if (moderation_action = 'ban' and ban_until = '9999-12-31 00:00:00+00'::timestamptz)
      or (moderation_action = 'unban' and not was_banned) then return 'unchanged'; end if;
    -- GoTrue enforces banned_until on sign-in. Use a finite sentinel to keep Auth JSON date serialization valid.
    update auth.users u
      set banned_until = case when moderation_action = 'ban' then '9999-12-31 00:00:00+00'::timestamptz else null end,
          updated_at = pg_catalog.clock_timestamp()
      where u.id = target_user_id;
    -- Invalidate refresh tokens via the Auth FK; delete again on unban so no old session resumes.
    delete from auth.sessions s where s.user_id = target_user_id;
  end if;

  insert into zen_private.user_moderation_audit (actor_id, target_user_id, action, reason)
  values (actor_id, target_user_id, moderation_action, reason);
  return 'applied';
end;
$$;
revoke all on function public.moderate_auth_user(uuid, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.moderate_auth_user(uuid, text, text, text) to authenticated;

-- Expose status, never internal reasons. Keep existing search and pagination behavior.
drop function public.list_admin_users(text, integer);
create function public.list_admin_users(search_term text, row_offset integer)
returns table (
  id uuid, display_name text, account_name text, email text,
  role public.profile_role, points integer, plan public.plan_type, banned boolean, moderation_protected boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  term text := pg_catalog.lower(pg_catalog.left(coalesce(search_term, ''), 120));
begin
  if not zen_private.is_admin() then raise insufficient_privilege; end if;
  return query
    select p.id, p.display_name,
      coalesce(nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'name'), '')),
      u.email::text, p.role, p.points, p.plan,
      coalesce(u.banned_until > pg_catalog.statement_timestamp(), false),
      p.id = (select auth.uid()) or p.role = 'Super Admin' or coalesce(u.is_super_admin, false)
    from public.profiles p
    join auth.users u on u.id = p.id and u.deleted_at is null
    where term = ''
      or pg_catalog.strpos(pg_catalog.lower(coalesce(p.display_name, '')), term) > 0
      or pg_catalog.strpos(pg_catalog.lower(coalesce(u.raw_user_meta_data ->> 'full_name', '')), term) > 0
      or pg_catalog.strpos(pg_catalog.lower(coalesce(u.raw_user_meta_data ->> 'name', '')), term) > 0
      or pg_catalog.strpos(pg_catalog.lower(coalesce(u.email, '')), term) > 0
    order by p.created_at desc, p.id
    limit 26 offset greatest(0, least(coalesce(row_offset, 0), 249975));
end;
$$;
revoke all on function public.list_admin_users(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.list_admin_users(text, integer) to authenticated;

-- Preserve the existing maintenance gates on definer RPCs. Public rating totals disclose
-- no personal score when called with an inactive authenticated session.
create or replace function public.get_mod_ratings(app_ids uuid[])
returns table (app_id uuid, average_score numeric, vote_count bigint, own_score smallint)
language sql stable security definer set search_path = '' as $$
  select r.app_id, pg_catalog.round(pg_catalog.avg(r.score), 1), pg_catalog.count(*),
    pg_catalog.max(r.score) filter (where (select zen_private.current_account_is_active()) and r.user_id = (select auth.uid()))
  from public.mod_ratings r
  join public.apps a on a.id = r.app_id and a.status = 'Live'
  where (select zen_private.store_is_open()) and r.app_id = any(app_ids)
  group by r.app_id;
$$;

create or replace function public.mark_inbox_message_read(message_id uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare marked_at timestamptz;
begin
  if not zen_private.store_is_open() or not zen_private.current_account_is_active() then return null; end if;
  update public.inbox_messages m set read_at = coalesce(m.read_at, pg_catalog.now())
    where m.id = message_id and m.recipient_id = (select auth.uid())
    returning m.read_at into marked_at;
  return marked_at;
end;
$$;

-- Backend credentials bypass RLS. Require verified user and session IDs,
-- and preserve the existing maintenance restriction at the DB boundary.
drop function public.resolve_app_download(text, uuid);
create function public.resolve_app_download(app_slug text, caller_id uuid, caller_session_id uuid)
returns table (plan public.plan_type, target_url text, object_path text)
language sql stable security definer set search_path = '' as $$
  select p.plan, case when p.plan = 'VIP' then l.vip_url else l.free_url end,
    case when coalesce(l.use_private_apk, true) then d.object_path end
  from public.apps a
  join public.profiles p on p.id = caller_id
  left join public.app_download_links l on l.app_id = a.id
  left join public.app_downloads d on d.app_id = a.id
  where (select zen_private.store_is_open())
    and (select zen_private.account_session_is_active(caller_id, caller_session_id))
    and a.slug = app_slug and a.status = 'Live' and (a.access_plan = 'Free' or p.plan = 'VIP');
$$;
revoke all on function public.resolve_app_download(text, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.resolve_app_download(text, uuid, uuid) to service_role;

revoke insert on public.requests from service_role;
revoke insert (requester_id, app_name, app_url, mod_details, note, kind) on public.requests from service_role;
create function public.submit_store_request(caller_id uuid, caller_session_id uuid, app_name text, app_url text, mod_details text, note text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Serialize this write against a ban/delete, then check the session in a fresh statement.
  perform 1 from auth.users u where u.id = caller_id and not u.is_anonymous for share;
  if not found or not zen_private.account_session_is_active(caller_id, caller_session_id) then
    raise insufficient_privilege using message = 'Active account session required';
  end if;
  -- Existing trigger still enforces maintenance for this insert.
  insert into public.requests (requester_id, app_name, app_url, mod_details, note, kind)
  values (caller_id, app_name, app_url, mod_details, note, 'mod');
end;
$$;
revoke all on function public.submit_store_request(uuid, uuid, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.submit_store_request(uuid, uuid, text, text, text, text) to service_role;

commit;
