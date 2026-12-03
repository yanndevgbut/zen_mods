begin;

create view zen_private.inbox_broadcast_recipients as
  select p.id from public.profiles p
  join auth.users u on u.id = p.id
  where u.deleted_at is null and not u.is_anonymous
    and (u.banned_until is null or u.banned_until <= pg_catalog.statement_timestamp());
revoke all on zen_private.inbox_broadcast_recipients from public, anon, authenticated, service_role;

create table zen_private.inbox_broadcasts (
  actor_id uuid not null,
  request_id uuid not null,
  title text not null,
  body text not null,
  recipient_count integer not null check (recipient_count >= 0),
  sent_at timestamptz not null default now(),
  primary key (actor_id, request_id)
);
alter table zen_private.inbox_broadcasts enable row level security;
revoke all on zen_private.inbox_broadcasts from public, anon, authenticated, service_role;

create function public.count_inbox_broadcast_recipients()
returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  if not zen_private.is_admin() then raise insufficient_privilege; end if;
  return (select count(*)::integer from zen_private.inbox_broadcast_recipients);
end;
$$;
revoke all on function public.count_inbox_broadcast_recipients() from public, anon, authenticated, service_role;
grant execute on function public.count_inbox_broadcast_recipients() to authenticated;

create function public.send_inbox_broadcast(actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz, request_id uuid, message_title text, message_body text)
returns table (status text, recipient_count integer)
language plpgsql security definer set search_path = '' as $$
declare
  checked_at timestamptz;
  receipt zen_private.inbox_broadcasts;
  subject text := pg_catalog.btrim($6);
  content text := pg_catalog.btrim($7);
  delivered integer;
begin
  perform 1 from auth.users u where u.id = $1 for share;
  if not found then raise insufficient_privilege; end if;
  -- Serialize concurrent sends using the same lock order as catalog MFA mutations.
  perform 1 from public.profiles p where p.id = $1 and p.role = 'Super Admin' for no key update;
  if not found or not zen_private.account_session_is_active($1, $2) then raise insufficient_privilege; end if;
  checked_at := pg_catalog.clock_timestamp();
  if $4 is null or $4 > checked_at + interval '5 seconds' or $4 <= checked_at - interval '30 seconds' then
    return query select 'expired'::text, 0;
    return;
  end if;
  if $5 is null or $3 is null or $3 !~ '^[0-9a-f]{64}$'
    or subject is null or pg_catalog.char_length(subject) not between 1 and 120
    or content is null or pg_catalog.char_length(content) not between 1 and 4000 then
    return query select 'invalid'::text, 0;
    return;
  end if;

  select b.* into receipt from zen_private.inbox_broadcasts b where b.actor_id = $1 and b.request_id = $5;
  if found then
    if receipt.title is distinct from subject or receipt.body is distinct from content then
      return query select 'conflict'::text, 0;
    else
      return query select 'sent'::text, receipt.recipient_count;
    end if;
    return;
  end if;

  delete from zen_private.catalog_totp_uses u where u.actor_id = $1 and u.expires_at <= checked_at;
  insert into zen_private.catalog_totp_uses values ($1, $3, checked_at + interval '120 seconds') on conflict do nothing;
  if not found then
    return query select 'reused'::text, 0;
    return;
  end if;

  insert into public.inbox_messages (recipient_id, title, body)
    select r.id, subject, content from zen_private.inbox_broadcast_recipients r;
  get diagnostics delivered = row_count;
  insert into zen_private.inbox_broadcasts (actor_id, request_id, title, body, recipient_count)
    values ($1, $5, subject, content, delivered);
  return query select 'sent'::text, delivered;
end;
$$;
revoke all on function public.send_inbox_broadcast(uuid, uuid, text, timestamptz, uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.send_inbox_broadcast(uuid, uuid, text, timestamptz, uuid, text, text) to service_role;

commit;
