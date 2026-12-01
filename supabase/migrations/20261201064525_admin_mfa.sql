-- Central guard used by admin RLS, Storage policies, and privileged RPCs.
create or replace function zen_private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and role = 'Super Admin'
    );
$$;
