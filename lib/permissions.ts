import type { View } from './format.ts';

export const ACCESS_LEVELS = [
  'admin',
  'editor',
  'subcontractor',
  'viewer',
] as const;

export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export const DB_ACCESS_LEVELS = ['editor', 'subcontractor', 'viewer'] as const;

export type DbAccessLevel = (typeof DB_ACCESS_LEVELS)[number];

export const MODULE_PERMISSION_LEVELS = ['none', 'view', 'edit'] as const;

export type ModulePermissionLevel = (typeof MODULE_PERMISSION_LEVELS)[number];

export const PERMISSION_MODULE_IDS = [
  'overview',
  'drawings',
  'plan',
  'rooms',
  'procurement',
  'reports',
  'documents',
  'coordination',
  'chat',
  'admin',
] as const satisfies readonly View[];

export type PermissionModuleId = (typeof PERMISSION_MODULE_IDS)[number];

export type ModulePermissions = Record<PermissionModuleId, ModulePermissionLevel>;

export type PermissionModuleMeta = {
  id: PermissionModuleId;
  label: string;
  shortLabel: string;
  description: string;
  allowEdit: boolean;
};

export const PERMISSION_MODULES: readonly PermissionModuleMeta[] = [
  {
    id: 'overview',
    label: 'Genel Bakış & Özet',
    shortLabel: 'Özet',
    description: 'Ana sayfa vitrini, Benim Saha Masam ve yönetici özet kartları',
    allowEdit: false,
  },
  {
    id: 'drawings',
    label: 'Projeler & Paftalar',
    shortLabel: 'Paftalar',
    description: 'Revit/PDF kat planları, mahal hotspotları, pinler ve yeni pafta yükleme',
    allowEdit: true,
  },
  {
    id: 'plan',
    label: 'Ana İş Planı & Gantt',
    shortLabel: 'İş Planı',
    description: 'Gantt çizelgesi, görev ilerlemeleri ve Excel/CSV plan aktarımı',
    allowEdit: true,
  },
  {
    id: 'rooms',
    label: 'Mahal QA/QC & Teslim',
    shortLabel: 'Mahaller',
    description: 'Mahal kontrol listeleri, teknik özellikler, fotoğraflar ve eksikler',
    allowEdit: true,
  },
  {
    id: 'procurement',
    label: 'Tedarik & İhale',
    shortLabel: 'Tedarik',
    description: 'Uzun terminli tedarik paketleri, ihale/bütçe notları ve BOQ metrajı',
    allowEdit: true,
  },
  {
    id: 'reports',
    label: 'Saha Raporları & Puantaj',
    shortLabel: 'Raporlar',
    description: 'Haftalık/günlük saha raporları, AI rapor sihirbazı ve puantaj',
    allowEdit: true,
  },
  {
    id: 'documents',
    label: 'Belgeler & Revizyonlar',
    shortLabel: 'Belgeler',
    description: 'Teknik belge sicili, revizyon artırma ve Google Drive dosya linkleri',
    allowEdit: true,
  },
  {
    id: 'coordination',
    label: 'Kanban & Teyit',
    shortLabel: 'Kanban',
    description: 'Saha konuları, aşama taşıma, not/fotoğraf ekleme ve konu kapatma',
    allowEdit: true,
  },
  {
    id: 'chat',
    label: 'Sohbet & Kanallar',
    shortLabel: 'Sohbet',
    description: 'Koordinasyon, yönetim, duyuru, puantaj kanalları, @ai soru-cevap ve AI işleme',
    allowEdit: true,
  },
  {
    id: 'admin',
    label: 'Künye & Yönetim',
    shortLabel: 'Künye',
    description: 'Proje künyesi, alt yükleniciler, ana sayfa vitrini ve portal ayarları',
    allowEdit: true,
  },
];

export const ACCESS_LEVEL_META: Record<
  AccessLevel,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
  }
> = {
  admin: {
    label: 'Yönetici (Admin)',
    shortLabel: 'Yönetici',
    description:
      'Tüm modüllerde tam yetki, ekip/izin yönetimi ve Proje Müdürü hızlı faz onayı.',
    badgeClass: 'border-[#a9d6c9] bg-[#e7f5ef] text-[#174d3d]',
  },
  editor: {
    label: 'Düzenleyici (Saha Ekibi)',
    shortLabel: 'Düzenleyici',
    description:
      'Proje ekibi ve teknik ofis için tam saha düzenleme yetkisi (ekip yönetimi hariç).',
    badgeClass: 'border-[#bfe0d4] bg-[#eef8f4] text-[#1f5c4a]',
  },
  subcontractor: {
    label: 'Alt Yüklenici',
    shortLabel: 'Alt Yüklenici',
    description:
      'Taşeron firmalar için kapsamlı profil: pafta/plan izleme, mahal, Kanban ve sohbet girişi; ihale/yönetim gizli.',
    badgeClass: 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
  },
  viewer: {
    label: 'İzleyici (Salt Okunur)',
    shortLabel: 'İzleyici',
    description:
      'İşveren, müşavir veya denetçi için kesin salt okunur erişim — Supabase veritabanı RLS düzeyinde yazma kilitlidir.',
    badgeClass: 'border-[#bfd6ea] bg-[#eef6fc] text-[#1f527d]',
  },
};

export type PermissionProfile = {
  id: string;
  name: string;
  description: string;
  baseLevel: AccessLevel;
  isSystem: boolean;
  modules: ModulePermissions;
  updatedAt?: string;
};

export const ADMIN_MODULE_PERMISSIONS: ModulePermissions = {
  overview: 'view',
  drawings: 'edit',
  plan: 'edit',
  rooms: 'edit',
  procurement: 'edit',
  reports: 'edit',
  documents: 'edit',
  coordination: 'edit',
  chat: 'edit',
  admin: 'edit',
};

export const EDITOR_MODULE_PERMISSIONS: ModulePermissions = {
  overview: 'view',
  drawings: 'edit',
  plan: 'edit',
  rooms: 'edit',
  procurement: 'edit',
  reports: 'edit',
  documents: 'edit',
  coordination: 'edit',
  chat: 'edit',
  admin: 'edit',
};

export const SUBCONTRACTOR_MODULE_PERMISSIONS: ModulePermissions = {
  overview: 'view',
  drawings: 'view',
  plan: 'view',
  rooms: 'edit',
  procurement: 'none',
  reports: 'none',
  documents: 'view',
  coordination: 'edit',
  chat: 'edit',
  admin: 'none',
};

export const VIEWER_MODULE_PERMISSIONS: ModulePermissions = {
  overview: 'view',
  drawings: 'view',
  plan: 'view',
  rooms: 'view',
  procurement: 'view',
  reports: 'view',
  documents: 'view',
  coordination: 'view',
  chat: 'view',
  admin: 'view',
};

export function defaultModulesForAccessLevel(
  level: AccessLevel,
): ModulePermissions {
  switch (level) {
    case 'admin':
      return { ...ADMIN_MODULE_PERMISSIONS };
    case 'subcontractor':
      return { ...SUBCONTRACTOR_MODULE_PERMISSIONS };
    case 'viewer':
      return { ...VIEWER_MODULE_PERMISSIONS };
    default:
      return { ...EDITOR_MODULE_PERMISSIONS };
  }
}

export const BUILT_IN_PERMISSION_PROFILES: readonly PermissionProfile[] = [
  {
    id: 'admin',
    name: 'Yönetici (Admin)',
    description:
      'Tüm ekranlarda tam düzenleme, ekip & izin profili yönetimi ve PY hızlı onayı.',
    baseLevel: 'admin',
    isSystem: true,
    modules: { ...ADMIN_MODULE_PERMISSIONS },
  },
  {
    id: 'editor',
    name: 'Düzenleyici (Saha Ekibi)',
    description:
      'İç teknik ofis ve saha koordinatörleri için tüm operasyonel modüllerde düzenleme.',
    baseLevel: 'editor',
    isSystem: true,
    modules: { ...EDITOR_MODULE_PERMISSIONS },
  },
  {
    id: 'subcontractor',
    name: 'Alt Yüklenici',
    description:
      'Taşeron ekipler için pafta, iş planı ve belge izleme; mahal QA/QC ile Kanban düzenleme; ihale ve yönetim gizli.',
    baseLevel: 'subcontractor',
    isSystem: true,
    modules: { ...SUBCONTRACTOR_MODULE_PERMISSIONS },
  },
  {
    id: 'viewer',
    name: 'İzleyici (Salt Okunur)',
    description:
      'İşveren yönetimi, müşavir veya denetçiler için yalnızca canlı izleme ve dışa aktarma (yazma kesin kilitli).',
    baseLevel: 'viewer',
    isSystem: true,
    modules: { ...VIEWER_MODULE_PERMISSIONS },
  },
];

export const PERMISSION_PROFILES_STORAGE_KEY = 'santiye_permission_profiles_v1';

export function normalizeAccessLevel(
  value: unknown,
  isAdmin = false,
): AccessLevel {
  if (isAdmin) return 'admin';
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (raw === 'viewer' || raw === 'subcontractor' || raw === 'editor') {
    return raw;
  }
  if (raw === 'admin') return 'admin';
  return 'editor';
}

export function toDbAccessLevel(level: AccessLevel): DbAccessLevel {
  if (level === 'viewer' || level === 'subcontractor') return level;
  return 'editor';
}

export function normalizeModulePermissions(
  raw: unknown,
  baseLevel: AccessLevel,
): ModulePermissions {
  const defaults = defaultModulesForAccessLevel(baseLevel);
  if (baseLevel === 'admin') {
    return { ...ADMIN_MODULE_PERMISSIONS };
  }
  const obj =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : null;

  const result = { ...defaults };
  for (const meta of PERMISSION_MODULES) {
    const candidate = obj?.[meta.id];
    let level: ModulePermissionLevel =
      candidate === 'none' || candidate === 'view' || candidate === 'edit'
        ? candidate
        : defaults[meta.id];

    // Enforce invariants: overview never has 'edit'; viewer never has 'edit'
    if (!meta.allowEdit && level === 'edit') {
      level = 'view';
    }
    if (baseLevel === 'viewer' && level === 'edit') {
      level = 'view';
    }
    result[meta.id] = level;
  }
  return result;
}

export function normalizePermissionProfiles(raw: unknown): PermissionProfile[] {
  const incoming = Array.isArray(raw) ? raw : [];
  const byId = new Map<string, PermissionProfile>();

  // Seed system profiles first
  for (const sys of BUILT_IN_PERMISSION_PROFILES) {
    byId.set(sys.id, {
      ...sys,
      modules: { ...sys.modules },
    });
  }

  for (const item of incoming) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.trim() : '';
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    if (!id || !name) continue;

    const existingSys = BUILT_IN_PERMISSION_PROFILES.find((p) => p.id === id);
    if (existingSys) {
      if (existingSys.id === 'admin') {
        // Admin system profile is always locked to full permissions
        continue;
      }
      byId.set(id, {
        ...existingSys,
        description:
          typeof rec.description === 'string' && rec.description.trim()
            ? rec.description.trim()
            : existingSys.description,
        modules: normalizeModulePermissions(rec.modules, existingSys.baseLevel),
        updatedAt:
          typeof rec.updatedAt === 'string' ? rec.updatedAt.trim() : undefined,
      });
      continue;
    }

    const baseLevel = normalizeAccessLevel(rec.baseLevel, false);
    const effectiveBase: AccessLevel =
      baseLevel === 'admin' ? 'editor' : baseLevel;
    byId.set(id, {
      id,
      name,
      description:
        typeof rec.description === 'string' ? rec.description.trim() : '',
      baseLevel: effectiveBase,
      isSystem: false,
      modules: normalizeModulePermissions(rec.modules, effectiveBase),
      updatedAt:
        typeof rec.updatedAt === 'string' ? rec.updatedAt.trim() : undefined,
    });
  }

  return Array.from(byId.values());
}

export function slugifyProfileId(name: string, existingIds: Set<string>): string {
  const base = name
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'ozel-profil';
  let candidate = base;
  let counter = 2;
  while (existingIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function loadLocalPermissionProfiles(): PermissionProfile[] {
  if (typeof window === 'undefined') {
    return BUILT_IN_PERMISSION_PROFILES.map((p) => ({
      ...p,
      modules: { ...p.modules },
    }));
  }
  try {
    const raw = window.localStorage.getItem(PERMISSION_PROFILES_STORAGE_KEY);
    if (!raw) return normalizePermissionProfiles([]);
    return normalizePermissionProfiles(JSON.parse(raw));
  } catch {
    return normalizePermissionProfiles([]);
  }
}

export function saveLocalPermissionProfiles(
  profiles: readonly PermissionProfile[],
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PERMISSION_PROFILES_STORAGE_KEY,
      JSON.stringify(profiles),
    );
  } catch {
    // ignore quota errors
  }
}

export function canReadModule(
  modules: ModulePermissions | null | undefined,
  moduleId: PermissionModuleId,
  isAdmin = false,
): boolean {
  if (isAdmin) return true;
  const level = modules?.[moduleId] ?? 'view';
  return level === 'view' || level === 'edit';
}

export function canWriteModule(
  modules: ModulePermissions | null | undefined,
  moduleId: PermissionModuleId,
  isAdmin = false,
  accessLevel?: AccessLevel,
): boolean {
  if (isAdmin) return true;
  if (accessLevel === 'viewer') return false;
  return modules?.[moduleId] === 'edit';
}

export function hasAnyWritePermission(
  modules: ModulePermissions | null | undefined,
  isAdmin = false,
  accessLevel?: AccessLevel,
): boolean {
  if (isAdmin) return true;
  if (accessLevel === 'viewer') return false;
  if (!modules) return true;
  return PERMISSION_MODULE_IDS.some((id) => modules[id] === 'edit');
}

export function firstReadableView(
  modules: ModulePermissions | null | undefined,
  isAdmin = false,
): View {
  for (const id of PERMISSION_MODULE_IDS) {
    if (canReadModule(modules, id, isAdmin)) return id;
  }
  return 'overview';
}

export function summarizeModulePermissions(modules: ModulePermissions): {
  editCount: number;
  viewCount: number;
  noneCount: number;
} {
  let editCount = 0;
  let viewCount = 0;
  let noneCount = 0;
  for (const id of PERMISSION_MODULE_IDS) {
    const level = modules[id];
    if (level === 'edit') editCount += 1;
    else if (level === 'view') viewCount += 1;
    else noneCount += 1;
  }
  return { editCount, viewCount, noneCount };
}
