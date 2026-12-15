export function readEnv(key: string): string {
  try {
    const meta = import.meta as unknown as {
      env?: Record<string, string | undefined>;
    };
    const val = meta?.env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

export const APP_NAME =
  readEnv('VITE_APP_NAME') || 'Şantiye Proje Yönetim Merkezi';

export const APP_SHORT_NAME =
  readEnv('VITE_APP_SHORT_NAME') || 'Şantiye Proje';

export const DEFAULT_PROJECT_CODE =
  readEnv('VITE_PROJECT_CODE') || 'PROJE-001';

export function getPortalUrl(): string {
  const configured = readEnv('VITE_APP_URL');
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}
