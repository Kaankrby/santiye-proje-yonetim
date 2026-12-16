function safeRead(getter: () => string | undefined): string {
  try {
    const val = getter();
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

const STATIC_ENV: Record<string, string> = {
  BASE_URL: safeRead(() => import.meta.env.BASE_URL),
  VITE_BASE_PATH: safeRead(() => import.meta.env.VITE_BASE_PATH),
  VITE_SUPABASE_URL: safeRead(() => import.meta.env.VITE_SUPABASE_URL),
  VITE_SUPABASE_ANON_KEY: safeRead(
    () => import.meta.env.VITE_SUPABASE_ANON_KEY,
  ),
  VITE_PROJECT_CODE: safeRead(() => import.meta.env.VITE_PROJECT_CODE),
  VITE_PROJECT_NAME: safeRead(() => import.meta.env.VITE_PROJECT_NAME),
  VITE_PROJECT_LOCATION: safeRead(() => import.meta.env.VITE_PROJECT_LOCATION),
  VITE_APP_NAME: safeRead(() => import.meta.env.VITE_APP_NAME),
  VITE_APP_SHORT_NAME: safeRead(() => import.meta.env.VITE_APP_SHORT_NAME),
  VITE_APP_SUBTITLE: safeRead(() => import.meta.env.VITE_APP_SUBTITLE),
  VITE_APP_URL: safeRead(() => import.meta.env.VITE_APP_URL),
  VITE_DRIVE_BRIDGE_URL: safeRead(() => import.meta.env.VITE_DRIVE_BRIDGE_URL),
  VITE_DRIVE_BRIDGE_SECRET: safeRead(
    () => import.meta.env.VITE_DRIVE_BRIDGE_SECRET,
  ),
  VITE_DRIVE_ROOT_URL: safeRead(() => import.meta.env.VITE_DRIVE_ROOT_URL),
  VITE_DRIVE_ROOMS_URL: safeRead(() => import.meta.env.VITE_DRIVE_ROOMS_URL),
  VITE_DRIVE_KANBAN_URL: safeRead(() => import.meta.env.VITE_DRIVE_KANBAN_URL),
  VITE_DRIVE_REPORTS_URL: safeRead(
    () => import.meta.env.VITE_DRIVE_REPORTS_URL,
  ),
  VITE_DRIVE_DOCUMENTS_URL: safeRead(
    () => import.meta.env.VITE_DRIVE_DOCUMENTS_URL,
  ),
};

export function readEnv(key: string): string {
  return STATIC_ENV[key] ?? '';
}

export function getBasePath(): string {
  const raw = readEnv('BASE_URL') || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

export function resolvePublicAssetUrl(
  relativePath: string,
  basePathOverride?: string,
): string {
  const trimmed = relativePath.trim();
  if (!trimmed) return '';
  if (/^(?:https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  const rawBase = basePathOverride ?? getBasePath();
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const clean = trimmed.replace(/^\/+/, '');
  return `${normalizedBase}${clean}`;
}

export const APP_NAME =
  readEnv('VITE_APP_NAME') || 'Şantiye Proje Yönetim Merkezi';

export const APP_SHORT_NAME = readEnv('VITE_APP_SHORT_NAME') || 'Şantiye Proje';

export const APP_SUBTITLE = readEnv('VITE_APP_SUBTITLE') || 'YÖNETİM MERKEZİ';

export const DEFAULT_PROJECT_CODE = readEnv('VITE_PROJECT_CODE') || 'PROJE-001';

export const DEFAULT_PROJECT_NAME =
  readEnv('VITE_PROJECT_NAME') || 'Örnek Şantiye — Ticari Tesis Projesi';

export const DEFAULT_PROJECT_LOCATION =
  readEnv('VITE_PROJECT_LOCATION') || 'İstanbul · Merkez Şantiye';

export function getPortalUrl(): string {
  const configured = readEnv('VITE_APP_URL');
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    const baseSuffix = getBasePath().replace(/\/+$/, '');
    return `${window.location.origin.replace(/\/+$/, '')}${baseSuffix}`;
  }
  return '';
}
