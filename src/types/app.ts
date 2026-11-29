export type AppStatus = 'Live' | 'Review' | 'Draft';
export type AppKind = 'app' | 'game';
export type Plan = 'Free' | 'VIP';

export interface AppItem {
  id: string;
  slug: string;
  name: string;
  developer: string;
  kind: AppKind;
  category: string;
  version: string;
  sizeMb: number;
  rating: number;
  highlight: string;
  features: string[];
  description: string;
  icon: string;
  banner: string;
  status: AppStatus;
  accessPlan: Plan;
  featured?: boolean;
  editor?: boolean;
  popular?: boolean;
  createdAt: string;
}
