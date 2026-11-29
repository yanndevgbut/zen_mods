// Hand-maintained contract for the initial migration. Regenerate after provisioning.
export type AppKind = 'app' | 'game';
export type AppStatus = 'Live' | 'Review' | 'Draft';
export type RequestStatus = 'pending' | 'approved' | 'rejected';
export type RequestKind = 'mod' | 'update';
export type ProfileRole = 'Member' | 'Premium' | 'Moderator' | 'Super Admin';

type Table<Row, Insert, Relationships extends unknown[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: Relationships;
};

type App = {
  id: string;
  owner_id: string | null;
  slug: string;
  name: string;
  developer: string;
  kind: AppKind;
  category: string;
  version: string;
  size_mb: number;
  rating: number;
  highlight: string;
  features: string[];
  description: string;
  icon: string;
  banner: string;
  status: AppStatus;
  featured: boolean;
  editor: boolean;
  popular: boolean;
  created_at: string;
};

type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  role: ProfileRole;
  points: number;
  created_at: string;
};

type ModRequest = {
  id: string;
  requester_id: string;
  app_name: string;
  app_id: string | null;
  kind: RequestKind;
  note: string;
  status: RequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type WithDefaults<T, Defaults extends keyof T> = Omit<T, Defaults> & Partial<Pick<T, Defaults>>;

type ProfileRelationship<Name extends string, Column extends string> = [{
  foreignKeyName: Name;
  columns: [Column];
  isOneToOne: false;
  referencedRelation: 'profiles';
  referencedColumns: ['id'];
}];

export type Database = {
  public: {
    Tables: {
      apps: Table<App, WithDefaults<App, 'id' | 'owner_id' | 'rating' | 'features' | 'status' | 'featured' | 'editor' | 'popular' | 'created_at'>,
        ProfileRelationship<'apps_owner_id_fkey', 'owner_id'>>;
      profiles: Table<Profile, WithDefaults<Profile, 'display_name' | 'avatar_url' | 'role' | 'points' | 'created_at'>>;
      requests: Table<ModRequest, WithDefaults<ModRequest, 'id' | 'requester_id' | 'app_id' | 'kind' | 'status' | 'reviewed_by' | 'reviewed_at' | 'created_at'>, [
        ...ProfileRelationship<'requests_requester_id_fkey', 'requester_id'>,
        ...ProfileRelationship<'requests_reviewed_by_fkey', 'reviewed_by'>,
        { foreignKeyName: 'requests_app_id_fkey'; columns: ['app_id']; isOneToOne: false; referencedRelation: 'apps'; referencedColumns: ['id'] },
      ]>;
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: {
      app_kind: AppKind;
      app_status: AppStatus;
      request_status: RequestStatus;
      request_kind: RequestKind;
      profile_role: ProfileRole;
    };
    CompositeTypes: Record<never, never>;
  };
};
