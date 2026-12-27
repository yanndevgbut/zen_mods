import { AdminAccessMessage, getAdminAccess } from '../access';
import { TutorialsView } from './view';
import { readTutorials } from './queries';

export const metadata = { title: 'Tutorial VIP' };

export default async function AdminTutorialsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AdminAccessMessage unavailable={access.unavailable} />;
  const result = await readTutorials(access.supabase);
  if (!result.data) return <p className="za-form-error" role="alert">{result.error}</p>;
  return <TutorialsView tutorials={result.data} />;
}
