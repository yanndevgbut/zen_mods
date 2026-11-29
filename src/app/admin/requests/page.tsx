import { RequestsView } from '@/components/admin/management';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { readRequests } from '../queries';

export const metadata = { title: 'Antrean Request' };

export default async function AdminRequestsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const result = await readRequests(access.supabase);
  return result.data ? <RequestsView requests={result.data} /> : <p className="za-form-error" role="alert">{result.error}</p>;
}
