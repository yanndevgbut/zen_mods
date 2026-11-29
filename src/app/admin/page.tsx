import { Overview } from '@/components/admin/overview';
import { AdminAccessMessage, getAdminAccess } from './access';
import { readOverview } from './queries';

export default async function AdminPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  return <Overview data={await readOverview(access.supabase)} />;
}
