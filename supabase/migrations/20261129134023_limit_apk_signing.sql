-- Only trusted servers and Super Admins may sign Storage URLs. An ordinary
-- client with SELECT access could otherwise request its own URL lifetime.
drop policy "Entitled accounts read published APKs" on storage.objects;
drop function zen_private.can_download_apk(text);
