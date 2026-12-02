import { MediaFireUpload } from '@/components/admin/mediafire-upload';
import { maxApkBytes } from '@/lib/mediafire-upload';
import { AdminAccessMessage, getAdminAccess } from '../access';

export const metadata = { title: 'Upload ke MediaFire' };

export default async function AdminMediaFirePage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const enabled = Boolean(process.env.MEDIAFIRE_EMAIL && process.env.MEDIAFIRE_PASSWORD && process.env.SUPABASE_SECRET_KEY);
  return <MediaFireUpload enabled={enabled} maxBytes={maxApkBytes} />;
}
