import type { AppItem } from '../../types/app';
import type { Database } from './database.types';

export type AppRow = Database['public']['Tables']['apps']['Row'];

export function toAppItem(row: AppRow): AppItem {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    developer: row.developer,
    kind: row.kind,
    category: row.category,
    version: row.version,
    sizeMb: row.size_mb,
    rating: row.rating,
    highlight: row.highlight,
    features: row.features,
    description: row.description,
    icon: row.icon,
    banner: row.banner,
    status: row.status,
    accessPlan: row.access_plan,
    featured: row.featured,
    editor: row.editor,
    popular: row.popular,
    createdAt: row.created_at,
  };
}
