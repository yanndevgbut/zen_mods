begin;

-- Match the HTTPS and length checks already used for Free links.
-- The app validates hostnames before saving a link or redirecting to it.
alter table public.app_download_links
  drop constraint app_download_links_vip_url_check,
  add constraint app_download_links_vip_url_check
    check (pg_catalog.char_length(vip_url) <= 2048 and vip_url ~ '^https://');

alter table zen_private.app_releases
  drop constraint app_releases_vip_url_check,
  add constraint app_releases_vip_url_check
    check (pg_catalog.char_length(vip_url) <= 2048 and vip_url ~ '^https://');

commit;
