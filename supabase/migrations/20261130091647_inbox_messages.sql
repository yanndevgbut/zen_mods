create table public.inbox_messages (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  sent_at timestamptz not null default now(),
  read_at timestamptz
);

create index inbox_messages_by_recipient on public.inbox_messages (recipient_id, sent_at desc, id desc);
create index inbox_messages_unread on public.inbox_messages (recipient_id) where read_at is null;

alter table public.inbox_messages enable row level security;
revoke all on public.inbox_messages from public, anon, authenticated;
grant select on public.inbox_messages to authenticated;
create policy "Recipients read own messages" on public.inbox_messages for select to authenticated
  using (recipient_id = (select auth.uid()));

create function public.send_inbox_message(target_user_id uuid, message_title text, message_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare message_id uuid;
begin
  if not zen_private.is_admin() then raise insufficient_privilege; end if;
  insert into public.inbox_messages (recipient_id, title, body)
    values (target_user_id, pg_catalog.btrim(message_title), pg_catalog.btrim(message_body))
    returning id into message_id;
  return message_id;
end;
$$;
revoke all on function public.send_inbox_message(uuid, text, text) from public, anon, authenticated;
grant execute on function public.send_inbox_message(uuid, text, text) to authenticated;

create function public.mark_inbox_message_read(message_id uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare marked_at timestamptz;
begin
  update public.inbox_messages m set read_at = coalesce(m.read_at, now())
    where m.id = message_id and m.recipient_id = (select auth.uid())
    returning m.read_at into marked_at;
  return marked_at;
end;
$$;
revoke all on function public.mark_inbox_message_read(uuid) from public, anon, authenticated;
grant execute on function public.mark_inbox_message_read(uuid) to authenticated;
