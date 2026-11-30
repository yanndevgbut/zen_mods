begin;

-- Requests must pass server-side Turnstile before insertion.
revoke insert (app_name, app_id, kind, note, app_url, mod_details) on public.requests from authenticated;
revoke insert on public.requests from public, anon, authenticated;
drop policy "Requests: owners submit pending requests" on public.requests;

-- Only the trusted server uses this column grant; it derives requester_id from Auth.
grant insert (requester_id, app_name, app_url, mod_details, note, kind) on public.requests to service_role;

commit;
