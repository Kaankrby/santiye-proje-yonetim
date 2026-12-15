import type { ApprovalRoleId } from './room-handover';

export type DisciplineRoleAssignment = {
  email: string;
  role: ApprovalRoleId | 'admin';
  label?: string;
};

export type RoleLockConfig = {
  enforced: boolean;
  assignments: DisciplineRoleAssignment[];
};

const STORAGE_KEY = 'santiye_role_lock_config_v1';

export const DEFAULT_ROLE_LOCK_CONFIG: RoleLockConfig = {
  enforced: false,
  assignments: [],
};

export function loadRoleLockConfig(): RoleLockConfig {
  if (typeof window === 'undefined') return DEFAULT_ROLE_LOCK_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROLE_LOCK_CONFIG;
    const parsed = JSON.parse(raw) as Partial<RoleLockConfig>;
    return {
      enforced: Boolean(parsed.enforced),
      assignments: Array.isArray(parsed.assignments)
        ? parsed.assignments.filter((item): item is DisciplineRoleAssignment =>
            Boolean(item && typeof item.email === 'string' && item.role),
          )
        : DEFAULT_ROLE_LOCK_CONFIG.assignments,
    };
  } catch {
    return DEFAULT_ROLE_LOCK_CONFIG;
  }
}

export function saveRoleLockConfig(config: RoleLockConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export function getActorAssignedRole(
  actorEmail: string,
  config: RoleLockConfig,
): ApprovalRoleId | 'admin' | null {
  const clean = actorEmail.trim().toLocaleLowerCase('tr-TR');
  if (!clean) return null;
  const found = config.assignments.find(
    (entry) => entry.email.trim().toLocaleLowerCase('tr-TR') === clean,
  );
  return found?.role ?? null;
}

export function canActorSignDiscipline(
  actorEmail: string,
  targetRole: ApprovalRoleId,
  config: RoleLockConfig,
): { allowed: boolean; reason?: string } {
  if (!config.enforced) return { allowed: true };
  const assigned = getActorAssignedRole(actorEmail, config);
  if (assigned === 'admin') return { allowed: true };
  if (assigned === targetRole) return { allowed: true };
  if (!assigned) {
    return {
      allowed: false,
      reason: 'Disiplin kilidi açık: e-postanız henüz bir disipline atanmamış.',
    };
  }
  return {
    allowed: false,
    reason: 'Yalnızca kendi atandığınız disipline onay/red verebilirsiniz.',
  };
}
