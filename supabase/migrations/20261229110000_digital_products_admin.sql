begin;

-- Admin writes go through the authenticated client (getAdminAccess), so the
-- admin needs DML grants plus an is_admin policy. Public reads stay limited
-- to active rows.
grant insert, update, delete on public.digital_products to authenticated;

create policy "Admins manage digital products" on public.digital_products
  for all to authenticated
  using ((select zen_private.is_admin()))
  with check ((select zen_private.is_admin()));

commit;
