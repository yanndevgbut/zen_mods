import { UsersView } from '@/components/admin/management';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { readUsers } from '../queries';

export const metadata = { title: 'Pengguna' };

export default async function AdminUsersPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const result = await readUsers(access.supabase);
  return result.data ? <UsersView users={result.data} /> : <p className="za-form-error" role="alert">{result.error}</p>;
}
