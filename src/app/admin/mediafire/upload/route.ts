import { createHash, randomUUID } from 'node:crypto';
import { maxApkBytes, stagingBucket, uploadToMediaFire, validApkName } from '@/lib/mediafire-upload';
import { authOrigin } from '@/lib/supabase/auth';
import { createBackendClient } from '@/lib/supabase/backend';
import { getAdminAccess } from '../../access';

export const runtime = 'nodejs';
export const maxDuration = 120;

function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  if (request.headers.get('origin') !== authOrigin(request)) return reply({ error: 'Asal permintaan tidak diizinkan.' }, 403);
  const access = await getAdminAccess(false);
  if (!access.ok) return reply({ error: 'Akses Super Admin diperlukan.' }, 403);

  const email = process.env.MEDIAFIRE_EMAIL;
  const password = process.env.MEDIAFIRE_PASSWORD;
  const folder = process.env.MEDIAFIRE_FOLDER_KEY || 'myfiles';
  const backend = createBackendClient();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!email || !password || !/^[a-z0-9]{1,64}$/i.test(folder) || !backend || !publishableKey) {
    return reply({ error: 'Upload MediaFire belum dikonfigurasi di server.' }, 503);
  }

  const input = await request.json().catch(() => null);
  if (!input || !validApkName(input.name) || !Number.isSafeInteger(input.size) || input.size < 4 || input.size > maxApkBytes) {
    return reply({ error: 'Pilih file .apk yang valid, maksimal 50 MB.' }, 400);
  }

  const bucket = backend.storage.from(stagingBucket);
  if (input.stage === 'prepare') {
    const id = randomUUID();
    const { data, error } = await bucket.createSignedUploadUrl(`${access.user.id}_${id}.apk`);
    if (error || !data) return reply({ error: 'Penyimpanan sementara tidak tersedia.' }, 502);
    return reply({ id, uploadUrl: data.signedUrl, publishableKey });
  }

  if (input.stage !== 'finish' || typeof input.id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(input.id)) {
    return reply({ error: 'ID upload tidak valid.' }, 400);
  }

  const path = `${access.user.id}_${input.id}.apk`;
  const signal = AbortSignal.timeout(100_000);
  const { data: blob, error } = await bucket.download(path, {}, { signal });
  if (error || !blob) return reply({ error: 'File sementara tidak ditemukan atau tidak dapat dibaca.' }, 502);
  try {
    if (blob.size !== input.size || blob.size > maxApkBytes) return reply({ error: 'Ukuran file tidak sesuai.' }, 400);
    const bytes = Buffer.from(await blob.arrayBuffer());
    if (bytes.readUInt32LE(0) !== 0x04034b50) return reply({ error: 'File bukan arsip APK yang valid.' }, 400);
    const hash = createHash('sha256').update(bytes).digest('hex');
    const link = await uploadToMediaFire({ name: input.name, blob, hash }, { email, password, folder }, signal);
    return reply({ link });
  } catch {
    return reply({ error: 'MediaFire belum mengonfirmasi upload. Periksa My Files sebelum mencoba lagi.' }, 502);
  } finally {
    await bucket.remove([path]);
  }
}
