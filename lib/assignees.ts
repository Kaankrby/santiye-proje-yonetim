import type { AccessLevel } from './permissions.ts';
import type { ProjectSubcontractor } from './project-profile.ts';
import type { DisciplineRoleAssignment } from './role-access.ts';
import type { ApprovalRoleId } from './room-handover.ts';

export type TeamMemberLike = {
  email: string;
  label: string;
  isAdmin?: boolean;
  roleKey?: string;
  roleTitle?: string;
  disciplineRole?: ApprovalRoleId | 'admin' | null;
  accessLevel?: AccessLevel;
  companyName?: string;
  createdAt?: string | null;
};

export type AssigneeGroup = 'team' | 'subcontractor';

export type AssigneeOption = {
  value: string;
  label: string;
  group: AssigneeGroup;
  email?: string;
  roleTitle?: string;
};

export const DEMO_TEAM_ROSTER: readonly TeamMemberLike[] = [
  {
    email: 'proje.muduru@example.com',
    label: 'Proje Müdürü',
    isAdmin: true,
    roleKey: 'proje_muduru',
    roleTitle: 'Proje Müdürü',
    disciplineRole: 'project_manager',
    accessLevel: 'admin',
    createdAt: '2026-09-01T08:00:00Z',
  },
  {
    email: 'saha.koordinatoru@example.com',
    label: 'Saha Koordinatörü',
    isAdmin: false,
    roleKey: 'saha_koordinatoru',
    roleTitle: 'Saha Koordinatörü',
    disciplineRole: 'site_coordinator',
    accessLevel: 'editor',
    createdAt: '2026-09-02T09:00:00Z',
  },
  {
    email: 'mekanik@example.com',
    label: 'Mekanik Koordinatör',
    isAdmin: false,
    roleKey: 'mekanik_koordinator',
    roleTitle: 'Mekanik Koordinatör',
    disciplineRole: 'mechanical_coordinator',
    accessLevel: 'editor',
    createdAt: '2026-09-02T09:15:00Z',
  },
  {
    email: 'isveren@example.com',
    label: 'İşveren Temsilcisi',
    isAdmin: false,
    roleKey: 'isveren',
    roleTitle: 'İşveren',
    disciplineRole: 'client',
    accessLevel: 'viewer',
    createdAt: '2026-09-03T10:00:00Z',
  },
];

const DISCIPLINE_ROLE_TITLES: Record<ApprovalRoleId | 'admin', string> = {
  client: 'İşveren',
  project_manager: 'Proje Müdürü',
  site_coordinator: 'Saha Koordinatörü',
  mechanical_coordinator: 'Mekanik Koordinatör',
  admin: 'Proje Yöneticisi',
};

function norm(value: string | undefined | null): string {
  return (value ?? '').trim().toLocaleLowerCase('tr-TR');
}

export function buildAssigneeOptions(input: {
  editors?: readonly TeamMemberLike[];
  subcontractors?: readonly ProjectSubcontractor[];
  roleAssignments?: readonly DisciplineRoleAssignment[];
  includeDemoFallback?: boolean;
}): AssigneeOption[] {
  const options: AssigneeOption[] = [];
  const seenValues = new Set<string>();
  const seenEmails = new Set<string>();

  const teamSource =
    input.editors && input.editors.length > 0
      ? input.editors
      : input.includeDemoFallback
        ? DEMO_TEAM_ROSTER
        : [];

  for (const member of teamSource) {
    if (!member.isAdmin && member.accessLevel === 'viewer') {
      continue;
    }
    const cleanEmail = member.email.trim();
    const cleanLabel = member.label.trim();
    const cleanRole = (member.roleTitle ?? '').trim();
    const cleanCompany = (member.companyName ?? '').trim();
    const value = cleanLabel || cleanEmail;
    if (!value) continue;

    const key = norm(value);
    if (seenValues.has(key)) continue;
    seenValues.add(key);
    if (cleanEmail) seenEmails.add(norm(cleanEmail));

    const hasDistinctRole = Boolean(
      cleanRole && norm(cleanRole) !== norm(value),
    );
    const suffix = cleanCompany
      ? hasDistinctRole
        ? `${cleanCompany} · ${cleanRole}`
        : cleanCompany
      : hasDistinctRole
        ? cleanRole
        : '';
    const displayLabel = suffix
      ? `${value} · ${suffix}`
      : cleanEmail && norm(cleanEmail) !== norm(value)
        ? `${value} (${cleanEmail})`
        : value;

    options.push({
      value,
      label: displayLabel,
      group: member.accessLevel === 'subcontractor' ? 'subcontractor' : 'team',
      ...(cleanEmail ? { email: cleanEmail } : {}),
      ...(cleanRole ? { roleTitle: cleanRole } : {}),
    });
  }

  for (const assignment of input.roleAssignments ?? []) {
    const cleanEmail = assignment.email.trim();
    if (!cleanEmail || seenEmails.has(norm(cleanEmail))) continue;
    const cleanLabel = assignment.label?.trim() || cleanEmail;
    const key = norm(cleanLabel);
    if (seenValues.has(key)) continue;
    seenValues.add(key);
    seenEmails.add(norm(cleanEmail));

    const roleTitle = DISCIPLINE_ROLE_TITLES[assignment.role] ?? '';
    const hasDistinctRole = Boolean(
      roleTitle && norm(roleTitle) !== norm(cleanLabel),
    );
    options.push({
      value: cleanLabel,
      label: hasDistinctRole ? `${cleanLabel} · ${roleTitle}` : cleanLabel,
      group: 'team',
      email: cleanEmail,
      ...(roleTitle ? { roleTitle } : {}),
    });
  }

  for (const sub of input.subcontractors ?? []) {
    const company = sub.companyName.trim();
    const contact = sub.contactName.trim();
    if (!company && !contact) continue;
    const value =
      contact && company ? `${contact} (${company})` : contact || company;
    const key = norm(value);
    if (seenValues.has(key)) continue;
    seenValues.add(key);

    const label =
      contact && company
        ? `${contact} · ${company} (${sub.discipline})`
        : `${company || contact} · ${sub.discipline}`;

    options.push({
      value,
      label,
      group: 'subcontractor',
      ...(sub.email.trim() ? { email: sub.email.trim() } : {}),
      roleTitle: sub.discipline,
    });
  }

  return options;
}

export function findMatchingAssigneeValue(
  currentValue: string,
  options: readonly AssigneeOption[],
): string | null {
  const clean = norm(currentValue);
  if (!clean) return null;
  const exact = options.find((opt) => norm(opt.value) === clean);
  if (exact) return exact.value;
  const byEmail = options.find((opt) => opt.email && norm(opt.email) === clean);
  if (byEmail) return byEmail.value;
  return null;
}
