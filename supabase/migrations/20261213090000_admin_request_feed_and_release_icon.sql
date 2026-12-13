begin;

create index if not exists requests_admin_feed_idx on public.requests (created_at desc, id desc);
create index if not exists requests_admin_status_feed_idx on public.requests (status, created_at desc, id desc);

create function public.list_admin_requests_batch(
  search_term text, status_filter public.request_status, before_created_at timestamptz, before_id uuid
)
returns table (
  id uuid, app_name text, kind public.request_kind, note text, app_url text,
  mod_details text, status public.request_status, created_at timestamptz,
  requester_name text, requester_exists boolean
)
language plpgsql stable security definer set search_path = '' as $$
declare
  term text := pg_catalog.lower(pg_catalog.left(coalesce(search_term, ''), 120));
begin
  if zen_private.is_admin() is not true then raise insufficient_privilege; end if;
  return query
    select batch.id, batch.app_name, batch.kind, batch.note, batch.app_url, batch.mod_details,
      batch.status, batch.created_at,
      case when u.id is not null then coalesce(
        nullif(pg_catalog.btrim(p.display_name), ''),
        nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'full_name'), ''),
        nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'name'), '')
      ) end,
      u.id is not null
    from (
      select r.* from public.requests r
      where ($2 is null or r.status = $2)
        and (($3 is null and $4 is null) or (r.created_at, r.id) < ($3, $4))
        and (term = '' or pg_catalog.strpos(pg_catalog.lower(r.app_name), term) > 0)
      order by r.created_at desc, r.id desc
      limit 26
    ) batch
    left join public.profiles p on p.id = batch.requester_id
    left join auth.users u on u.id = batch.requester_id and u.deleted_at is null
    order by batch.created_at desc, batch.id desc;
end;
$$;
revoke all on function public.list_admin_requests_batch(text, public.request_status, timestamptz, uuid) from public, anon, authenticated, service_role;
grant execute on function public.list_admin_requests_batch(text, public.request_status, timestamptz, uuid) to authenticated;

create function public.publish_app_release(
  actor_id uuid, actor_session_id uuid, code_tag text, challenge_started_at timestamptz,
  target_app_id uuid, release_version text, release_label text, free_link text, vip_link text,
  show_uploader boolean, release_icon text
)
returns text language plpgsql security definer set search_path = '' as $$
declare outcome text;
begin
  if release_icon is not null and (
    length(release_icon) > 2048 or release_icon ~ '[[:space:][:cntrl:]]' or strpos(release_icon, chr(92)) > 0
    or release_icon !~* '^(/[^/]|https?://[^/@?#]+(/|[?#]|$))'
  ) then return 'failed'; end if;
  outcome := public.publish_app_release($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);
  if outcome = 'saved' and release_icon is not null then
    update public.apps set icon = release_icon where id = target_app_id;
  end if;
  return outcome;
end;
$$;
revoke all on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.publish_app_release(uuid, uuid, text, timestamptz, uuid, text, text, text, text, boolean, text) to service_role;

commit;
