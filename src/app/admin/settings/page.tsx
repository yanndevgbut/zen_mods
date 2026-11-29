import { SettingsView } from '@/components/admin/management';
import { AdminAccessMessage, getAdminAccess } from '../access';

export const metadata = { title: 'Pengaturan' };

export default async function AdminSettingsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  return <SettingsView />;
}
