-- Preserve existing requests; new storefront submissions supply both fields.
alter table public.requests
  add column app_url text check (
    char_length(app_url) <= 2048 and app_url ~ '^https://[^/[:space:]]' and app_url !~ '[[:space:][:cntrl:]]'
  ),
  add column mod_details text check (char_length(btrim(mod_details)) between 1 and 1000);
grant insert (app_url, mod_details) on public.requests to authenticated;

-- Read current Auth data without copying email to user-visible tables.
create function public.list_admin_users(search_term text, row_offset integer)
returns table (
  id uuid, display_name text, account_name text, email text,
  role public.profile_role, points integer, plan public.plan_type
)
language plpgsql stable security definer set search_path = '' as $$
declare
  term text := pg_catalog.lower(pg_catalog.left(coalesce(search_term, ''), 120));
begin
  if not zen_private.is_admin() then raise insufficient_privilege; end if;
  return query
    select p.id, p.display_name,
      coalesce(nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'full_name'), ''), nullif(pg_catalog.btrim(u.raw_user_meta_data ->> 'name'), '')),
      u.email::text, p.role, p.points, p.plan
    from public.profiles p
    join auth.users u on u.id = p.id
    where term = ''
      or pg_catalog.strpos(pg_catalog.lower(coalesce(p.display_name, '')), term) > 0
      or pg_catalog.strpos(pg_catalog.lower(coalesce(u.raw_user_meta_data ->> 'full_name', '')), term) > 0
      or pg_catalog.strpos(pg_catalog.lower(coalesce(u.raw_user_meta_data ->> 'name', '')), term) > 0
      or pg_catalog.strpos(pg_catalog.lower(coalesce(u.email, '')), term) > 0
    order by p.created_at desc, p.id
    limit 26 offset greatest(0, least(coalesce(row_offset, 0), 249975));
end;
$$;
revoke all on function public.list_admin_users(text, integer) from public, anon, authenticated;
grant execute on function public.list_admin_users(text, integer) to authenticated;
