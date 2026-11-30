import { AdminPagination } from '@/components/admin/shell';
import { AdminAccessMessage, getAdminAccess } from '../access';
import { listHref, parseListParams, readUsers, type AdminSearchParams } from '../queries';
import { MessageComposer } from './composer';

export const metadata = { title: 'Pesan' };

export default async function AdminMessagesPage({ searchParams }: { searchParams: Promise<AdminSearchParams> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;

  const { page, query } = parseListParams(await searchParams);
  const result = await readUsers(access.supabase, { page, query });
  const recipients = result.data?.rows.map(({ id, display_name, account_name, email }) => ({
    id,
    name: display_name?.trim() || account_name || 'Nama tidak tersedia',
    email,
  })) ?? [];

  return (
    <MessageComposer recipients={recipients} query={query} lookupError={result.error}>
      <AdminPagination page={page} hasNext={result.data?.hasNext ?? false} href={listHref('/admin/messages', { q: query })} />
    </MessageComposer>
  );
}
