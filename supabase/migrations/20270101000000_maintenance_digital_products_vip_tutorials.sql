begin;

-- Close digital products and VIP tutorials through RLS while maintenance is active.
-- Restrictive policies compose with the existing public/VIP/admin policies.
create policy "Maintenance: anon product access" on public.digital_products as restrictive for select to anon
  using ((select zen_private.store_is_open()));
create policy "Maintenance: authenticated product access" on public.digital_products as restrictive for all to authenticated
  using ((select zen_private.store_is_open()) or (select zen_private.is_admin()))
  with check ((select zen_private.store_is_open()) or (select zen_private.is_admin()));

-- Admin product CRUD runs through the authenticated aal2 session. Writes stay
-- admin-only through the permissive policy below and the restrictive maintenance policy above.
grant insert, update, delete on public.digital_products to authenticated;
drop policy if exists "Admins manage products" on public.digital_products;
create policy "Admins manage products" on public.digital_products for all to authenticated
  using ((select zen_private.is_admin()))
  with check ((select zen_private.is_admin()));

create policy "Maintenance: authenticated tutorial access" on public.vip_tutorials as restrictive for all to authenticated
  using ((select zen_private.store_is_open()) or (select zen_private.is_admin()))
  with check ((select zen_private.store_is_open()) or (select zen_private.is_admin()));

commit;
