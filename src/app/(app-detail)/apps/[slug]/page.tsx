import { AppDetail } from '@/components/catalog/AppDetail';
import { catalogDetailMetadata, loadCatalogDetail, type CatalogDetailProps } from '@/lib/supabase/catalog-detail';
import '../../../(store)/store.css';

export const dynamic = 'force-dynamic';
export const generateMetadata = (props: CatalogDetailProps) => catalogDetailMetadata(props, true);

export default async function LegacyCatalogDetailPage(props: CatalogDetailProps) {
  const detail = await loadCatalogDetail(props, true);
  return <AppDetail {...detail} />;
}
