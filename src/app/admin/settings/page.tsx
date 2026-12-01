import { MaintenanceSettingsView } from './view';
import { AdminAccessMessage, getAdminAccess } from '../access';

export const metadata = { title: 'Pengaturan' };

export default async function AdminSettingsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const { data, error } = await access.supabase.rpc('get_maintenance_status').single();
  if (error || !data) return <section className="za-panel za-blank"><h2>Mode pemeliharaan</h2><p role="alert" className="za-sub">Pengaturan tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.</p></section>;
  return <MaintenanceSettingsView settings={data} />;
}
