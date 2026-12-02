-- No public access or client policies. The server issues scoped upload URLs after MFA.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mediafire-staging', 'mediafire-staging', false, 52428800, array['application/octet-stream'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "MediaFire staging requires a scoped upload token"
on storage.objects as restrictive for all to anon, authenticated
using (bucket_id <> 'mediafire-staging')
with check (bucket_id <> 'mediafire-staging');
