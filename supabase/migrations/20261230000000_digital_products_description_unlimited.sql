begin;

alter table public.digital_products
  drop constraint digital_products_description_check,
  add constraint digital_products_description_check
    check (char_length(btrim(description)) >= 1);

commit;
