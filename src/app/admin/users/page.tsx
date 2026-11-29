import { UsersView } from '@/components/admin/management';
import { AdminPagination } from '@/components/admin/shell';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { listHref, parseListParams, readUsers, type AdminSearchParams } from '../queries';

export const metadata = { title: 'Pengguna' };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const { page, query } = parseListParams(await searchParams);
  const result = await readUsers(access.supabase, { page, query });
  if (!result.data) return <p className="za-form-error" role="alert">{result.error}</p>;

  return (
    <UsersView users={result.data.rows} query={query}>
      <AdminPagination page={page} hasNext={result.data.hasNext} href={listHref('/admin/users', { q: query })} />
    </UsersView>
  );
}
