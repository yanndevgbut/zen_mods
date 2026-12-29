begin;

-- Task 2: make inbox ownership explicit for every row-level operation.
-- Authenticated clients only have SELECT (and the mark-read RPC); UPDATE/DELETE
-- policies are defense in depth should a grant ever be added.
alter table public.inbox_messages enable row level security;

drop policy if exists "Recipients update own messages" on public.inbox_messages;
create policy "Recipients update own messages" on public.inbox_messages for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

drop policy if exists "Recipients delete own messages" on public.inbox_messages;
create policy "Recipients delete own messages" on public.inbox_messages for delete to authenticated
  using (recipient_id = (select auth.uid()));

-- Task 3: rate limit (max 5 requests per rolling 24 hours) and duplicate open-link
-- block, enforced at the database write boundary. Same signature and return type.
create or replace function public.submit_store_request(caller_id uuid, caller_session_id uuid, app_name text, app_url text, mod_details text, note text)
returns void language plpgsql security definer set search_path = '' as $$
declare recent_count integer;
begin
  -- Serialize this user's submissions against bans/deletes and each other.
  perform 1 from auth.users u where u.id = caller_id and not u.is_anonymous for update;
  if not found or not zen_private.account_session_is_active(caller_id, caller_session_id) then
    raise insufficient_privilege using message = 'Active account session required';
  end if;

  select count(*) into recent_count
  from public.requests r
  where r.requester_id = caller_id
    and r.created_at > pg_catalog.now() - interval '24 hours';

  if recent_count >= 5 then
    raise exception using message = 'request_rate_limited';
  end if;

  if exists (
    select 1 from public.requests r
    where r.requester_id = caller_id
      and r.app_url = submit_store_request.app_url
      and r.status::text in ('pending', 'approved', 'in_progress')
  ) then
    raise exception using message = 'request_duplicate_link';
  end if;

  -- Existing trigger still enforces maintenance for this insert.
  insert into public.requests (requester_id, app_name, app_url, mod_details, note, kind)
  values (caller_id, app_name, app_url, mod_details, note, 'mod');
end;
$$;
revoke all on function public.submit_store_request(uuid, uuid, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.submit_store_request(uuid, uuid, text, text, text, text) to service_role;

commit;
