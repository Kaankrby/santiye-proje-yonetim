/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_PROJECT_CODE?: string;
  readonly VITE_PROJECT_NAME?: string;
  readonly VITE_PROJECT_LOCATION?: string;
  readonly VITE_APP_NAME?: string;
  readonly VITE_APP_SHORT_NAME?: string;
  readonly VITE_APP_SUBTITLE?: string;
  readonly VITE_APP_URL?: string;
  readonly VITE_BASE_PATH?: string;
  readonly VITE_DRIVE_BRIDGE_URL?: string;
  readonly VITE_DRIVE_BRIDGE_SECRET?: string;
  readonly VITE_DRIVE_ROOT_URL?: string;
  readonly VITE_DRIVE_ROOMS_URL?: string;
  readonly VITE_DRIVE_KANBAN_URL?: string;
  readonly VITE_DRIVE_REPORTS_URL?: string;
  readonly VITE_DRIVE_DOCUMENTS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
