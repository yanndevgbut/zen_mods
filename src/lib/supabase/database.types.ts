// Hand-maintained contract for the initial migration. Regenerate after provisioning.
import type { Plan } from '@/types/app';

export type AppKind = 'app' | 'game';
export type AppStatus = 'Live' | 'Review' | 'Draft';
export type RequestStatus = 'pending' | 'approved' | 'in_progress' | 'rejected';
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
  access_plan: Plan;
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
  plan: Plan;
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
  app_url: string | null;
  mod_details: string | null;
  status: RequestStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type DigitalProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  icon_url: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

type VipTutorial = {
  id: string;
  title: string;
  description: string;
  video_url: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

type WithDefaults<T, Defaults extends keyof T> = Omit<T, Defaults> & Partial<Pick<T, Defaults>>;

type ProfileRelationship<Name extends string, Column extends string> = [{
  foreignKeyName: Name;
  columns: [Column];
  isOneToOne: false;
  referencedRelation: 'profiles';
  referencedColumns: ['id'];
}];

export type MaintenanceSettings = { enabled: boolean; title: string; message: string; eta: string | null };

export type AppReleaseMetadata = {
  app_id: string;
  id: string;
  version: string;
  label: string;
  published_at: string;
  is_initial: boolean;
  uploader_display_name: string | null;
};

export type Database = {
  public: {
    Tables: {
      categories: Table<{ id: string; name: string }, { id?: string; name: string }>;
      inbox_messages: Table<{ id: string; recipient_id: string; title: string; body: string; sent_at: string; read_at: string | null }, { recipient_id: string; title: string; body: string }>;
      apps: Table<App, WithDefaults<App, 'id' | 'owner_id' | 'rating' | 'features' | 'status' | 'featured' | 'editor' | 'popular' | 'access_plan' | 'created_at'>,
        ProfileRelationship<'apps_owner_id_fkey', 'owner_id'>>;
      profiles: Table<Profile, WithDefaults<Profile, 'display_name' | 'avatar_url' | 'role' | 'plan' | 'points' | 'created_at'>>;
      app_download_links: Table<{ app_id: string; free_url: string | null; vip_url: string | null; use_private_apk: boolean }, { app_id: string; free_url?: string | null; vip_url?: string | null; use_private_apk?: boolean }>;
      app_downloads: Table<{ app_id: string; object_path: string }, { app_id: string; object_path: string }, [{ foreignKeyName: 'app_downloads_app_id_fkey'; columns: ['app_id']; isOneToOne: true; referencedRelation: 'apps'; referencedColumns: ['id'] }]>;
      requests: Table<ModRequest, WithDefaults<ModRequest, 'id' | 'requester_id' | 'app_id' | 'app_url' | 'mod_details' | 'kind' | 'status' | 'reviewed_by' | 'reviewed_at' | 'created_at'>, [
        ...ProfileRelationship<'requests_requester_id_fkey', 'requester_id'>,
        ...ProfileRelationship<'requests_reviewed_by_fkey', 'reviewed_by'>,
        { foreignKeyName: 'requests_app_id_fkey'; columns: ['app_id']; isOneToOne: false; referencedRelation: 'apps'; referencedColumns: ['id'] },
      ]>;
      digital_products: Table<DigitalProduct, WithDefaults<DigitalProduct, 'id' | 'status' | 'created_at' | 'updated_at'>>;
      vip_tutorials: Table<VipTutorial, WithDefaults<VipTutorial, 'id' | 'description' | 'sort_order' | 'is_published' | 'created_at' | 'updated_at'>>;
    };
    Views: Record<never, never>;
    Functions: {
      get_maintenance_status: { Args: Record<never, never>; Returns: MaintenanceSettings[] };
      set_maintenance_settings: { Args: { maintenance_enabled: boolean | null; maintenance_title: string | null; maintenance_message: string | null; maintenance_eta: string | null }; Returns: boolean };
      get_mod_ratings: { Args: { app_ids: string[] }; Returns: { app_id: string; average_score: number; vote_count: number; own_score: number | null }[] };
      rate_mod: { Args: { target_app_id: string; new_score: number }; Returns: undefined };
      send_inbox_message: { Args: { target_user_id: string; message_title: string; message_body: string }; Returns: string };
      count_inbox_broadcast_recipients: { Args: Record<PropertyKey, never>; Returns: number };
      send_inbox_broadcast: { Args: { actor_id: string; actor_session_id: string; code_tag: string; challenge_started_at: string; request_id: string; message_title: string; message_body: string }; Returns: { status: 'sent' | 'expired' | 'reused' | 'invalid' | 'conflict'; recipient_count: number }[] };
      mark_inbox_message_read: { Args: { message_id: string }; Returns: string | null };
      list_admin_users: { Args: { search_term: string; row_offset: number }; Returns: (Pick<Profile, 'id' | 'display_name' | 'role' | 'points' | 'plan'> & { account_name: string | null; email: string | null; banned: boolean; moderation_protected: boolean })[] };
      list_admin_requests_batch: { Args: { search_term: string; status_filter: RequestStatus | null; before_created_at: string | null; before_id: string | null }; Returns: (Pick<ModRequest, 'id' | 'app_name' | 'kind' | 'note' | 'app_url' | 'mod_details' | 'status' | 'created_at'> & { requester_name: string | null; requester_exists: boolean })[] };
      get_active_account_session: { Args: { expected_user_id: string }; Returns: string | null };
      moderate_auth_user: { Args: { target_user_id: string; moderation_action: 'ban' | 'unban' | 'delete'; moderation_reason: string; delete_confirmation: string | null }; Returns: 'applied' | 'protected' | 'not_found' | 'unchanged' | 'owns_storage' };
      submit_store_request: { Args: { caller_id: string; caller_session_id: string; app_name: string; app_url: string; mod_details: string; note: string }; Returns: undefined };
      set_user_plan: { Args: { target_user_id: string; new_plan: Plan }; Returns: boolean };
      get_catalog_uploader_visibility: { Args: { target_app_id: string }; Returns: { release_id: string; can_show: boolean; visible: boolean }[] };
      save_catalog_app: { Args: { target_app_id: string; app_fields: Record<string, unknown>; free_link: string | null; vip_link: string | null; use_private_apk: boolean | null; uploader_release_id: string | null; show_uploader: boolean }; Returns: string | null };
      save_catalog_app_links: { Args: { actor_id: string; actor_session_id: string; code_tag: string; challenge_started_at: string; target_app_id: string; app_fields: Record<string, unknown>; free_link: string | null; vip_link: string | null; expected_free_link: string | null; expected_vip_link: string | null; uploader_release_id: string | null; show_uploader: boolean }; Returns: 'saved' | 'expired' | 'reused' | 'not_found' | 'locked' | 'stale' | 'invalid_category' | 'failed' };
      create_catalog_app: { Args: { actor_id: string; actor_session_id: string; code_tag: string; challenge_started_at: string; app_fields: Record<string, unknown>; free_link: string | null; vip_link: string | null; show_uploader: boolean }; Returns: 'saved' | 'expired' | 'reused' | 'invalid_category' | 'missing_uploader_name' | 'failed' };
      list_app_releases: { Args: Record<never, never>; Returns: AppReleaseMetadata[] };
      has_app_release_updates: { Args: { target_app_id: string }; Returns: boolean };
      publish_app_release: { Args: { actor_id: string; actor_session_id: string; code_tag: string; challenge_started_at: string; target_app_id: string; release_version: string; release_label: string; free_link: string; vip_link: string; show_uploader: boolean; release_icon: string | null }; Returns: 'saved' | 'expired' | 'reused' | 'not_found' | 'missing_uploader_name' | 'failed' };
      resolve_app_release_download: { Args: { app_slug: string; release_id: string | null; caller_id: string; caller_session_id: string }; Returns: { plan: Plan; allowed: boolean; target_url: string | null; object_path: string | null }[] };
      resolve_app_download: { Args: { app_slug: string; caller_id: string; caller_session_id: string }; Returns: { plan: Plan; target_url: string | null; object_path: string | null }[] };
    };
    Enums: {
      app_kind: AppKind;
      app_status: AppStatus;
      request_status: RequestStatus;
      request_kind: RequestKind;
      profile_role: ProfileRole;
      plan_type: Plan;
    };
    CompositeTypes: Record<never, never>;
  };
};
