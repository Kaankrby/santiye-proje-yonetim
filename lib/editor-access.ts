import type { ApprovalRoleId } from './room-handover.ts';

export const PREDEFINED_EDITOR_ROLES = [
  {
    key: 'isveren',
    title: 'İşveren / İşveren Temsilcisi',
    defaultDisciplineRole: 'client',
  },
  {
    key: 'proje_muduru',
    title: 'Proje Müdürü',
    defaultDisciplineRole: 'project_manager',
  },
  {
    key: 'saha_koordinatoru',
    title: 'Saha Koordinatörü',
    defaultDisciplineRole: 'site_coordinator',
  },
  {
    key: 'mekanik_koordinator',
    title: 'Mekanik Koordinatör',
    defaultDisciplineRole: 'mechanical_coordinator',
  },
  {
    key: 'elektrik_koordinatoru',
    title: 'Elektrik Koordinatörü',
    defaultDisciplineRole: null,
  },
  {
    key: 'mimari_koordinator',
    title: 'Mimari & İnce İşler Koordinatörü',
    defaultDisciplineRole: null,
  },
  {
    key: 'saha_gorevlisi',
    title: 'Saha Görevlisi / Şantiye Şefi',
    defaultDisciplineRole: 'site_coordinator',
  },
  {
    key: 'kalite_isg',
    title: 'Kalite (QA/QC) & İSG Görevlisi',
    defaultDisciplineRole: null,
  },
  {
    key: 'tedarik_ihale',
    title: 'Tedarik & İhale Sorumlusu',
    defaultDisciplineRole: null,
  },
  {
    key: 'diger',
    title: 'Diğer (Özel Görev)',
    defaultDisciplineRole: null,
  },
] as const satisfies readonly {
  key: string;
  title: string;
  defaultDisciplineRole: ApprovalRoleId | null;
}[];

export type PredefinedEditorRoleKey =
  (typeof PREDEFINED_EDITOR_ROLES)[number]['key'];

export type AllowedEditorRecord = {
  email: string;
  label: string;
  isAdmin: boolean;
  createdAt: string;
  roleKey: string;
  roleTitle: string;
  disciplineRole: ApprovalRoleId | 'admin' | null;
};

export type MyEditorProfile = {
  authorized: boolean;
  isAdmin: boolean;
  email: string;
  label: string;
  roleKey: string;
  roleTitle: string;
  disciplineRole: ApprovalRoleId | 'admin' | null;
};

export function resolveEditorRole(
  roleKey: string,
  customRoleTitle?: string,
): {
  roleKey: string;
  roleTitle: string;
  defaultDisciplineRole: ApprovalRoleId | null;
} {
  const normalizedKey = roleKey.trim().toLocaleLowerCase('tr-TR');
  if (normalizedKey && normalizedKey !== 'diger') {
    const preset = PREDEFINED_EDITOR_ROLES.find(
      (entry) => entry.key === normalizedKey,
    );
    if (preset) {
      return {
        roleKey: preset.key,
        roleTitle: preset.title,
        defaultDisciplineRole: preset.defaultDisciplineRole,
      };
    }
  }

  return {
    roleKey: 'diger',
    roleTitle: customRoleTitle?.trim() || 'Proje Ekibi Üyesi',
    defaultDisciplineRole: null,
  };
}

export function inferRoleKeyFromTitle(
  roleKey?: string,
  roleTitle?: string,
): PredefinedEditorRoleKey {
  const cleanKey = roleKey?.trim().toLocaleLowerCase('tr-TR');
  if (cleanKey) {
    const matchedByKey = PREDEFINED_EDITOR_ROLES.find(
      (entry) => entry.key === cleanKey,
    );
    if (matchedByKey) {
      return matchedByKey.key;
    }
  }

  const cleanTitle = roleTitle?.trim().toLocaleLowerCase('tr-TR');
  if (cleanTitle) {
    const matchedByTitle = PREDEFINED_EDITOR_ROLES.find(
      (entry) =>
        entry.title.toLocaleLowerCase('tr-TR') === cleanTitle ||
        entry.key === cleanTitle,
    );
    if (matchedByTitle) {
      return matchedByTitle.key;
    }
  }

  return 'diger';
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEditorEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEditorEmail(raw: string): boolean {
  const normalized = normalizeEditorEmail(raw);
  return normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

export function canMutateEditorEntry(
  editors: readonly Pick<AllowedEditorRecord, 'email' | 'isAdmin'>[],
  targetEmail: string,
  actorEmail: string,
  action: 'delete' | 'demote',
): { allowed: boolean; reason?: string } {
  const target = normalizeEditorEmail(targetEmail);
  const actor = normalizeEditorEmail(actorEmail);

  if (target && actor && target === actor) {
    return {
      allowed: false,
      reason:
        action === 'delete'
          ? 'Kendi hesabınızı silemezsiniz.'
          : 'Kendi yönetici yetkinizi kaldıramazsınız.',
    };
  }

  const targetEntry = editors.find(
    (entry) => normalizeEditorEmail(entry.email) === target,
  );
  if (targetEntry?.isAdmin) {
    const adminCount = editors.filter((entry) => entry.isAdmin).length;
    if (adminCount <= 1) {
      return {
        allowed: false,
        reason: 'Sistemde en az bir yönetici kalmalıdır.',
      };
    }
  }

  return { allowed: true };
}
