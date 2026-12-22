import {
  createClient,
  type RealtimeChannel,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';

import {
  isValidEditorEmail,
  normalizeEditorEmail,
  resolveEditorRole,
  type AllowedEditorRecord,
  type MyEditorProfile,
} from './editor-access.ts';
import {
  hasAnyWritePermission,
  normalizeAccessLevel,
  normalizeModulePermissions,
  toDbAccessLevel,
  type AccessLevel,
  type ModulePermissions,
} from './permissions.ts';
import {
  CONFIRMATION_STATUSES,
  PLAN_STATUSES,
  type ConfirmationImport,
  type ConfirmationStatus,
  type DocumentImport,
  type PlanPackage,
  type PlanStatus,
  type ReportImport,
  type TaskImport,
} from './plan-import.ts';
import {
  ROOM_REGIMES,
  defaultRoomSpecs,
  inferProfileFromRegime,
  normalizeRoomChecklistWithTemplate,
  parseRoomSpecs,
  type ApprovalRoleId,
  type PhaseHandover,
  type PunchItem,
  type RoomCheckItem,
  type RoomHandover,
  type RoomRegime,
  type RoomSpecs,
} from './room-handover.ts';
import { DEFAULT_PROJECT_CODE, readEnv } from './app-config.ts';
import type { PushSubscriptionPayload } from './chat-notifications.ts';
import { findSampleRoomSpecs } from './sample-rooms-catalog.ts';
import {
  type AiTriageRunRecord,
  type ChatChannel,
  type ChatChannelIcon,
  type ChatChannelKind,
  type ChatEntityRef,
  type ChatMessage,
  type ChatMessageAiStatus,
  type ChatMessageType,
  type ChatReadCursorMap,
} from './site-chat.ts';
import type { DailyManpowerEntry } from './site-ops.ts';
import { mergeRoomHandoverConflict } from './state-merge.ts';
import type { FieldPhotoAttachment } from './room-handover.ts';

const supabaseUrl = readEnv('VITE_SUPABASE_URL');
const supabaseAnonKey = readEnv('VITE_SUPABASE_ANON_KEY');

export const liveProjectCode = DEFAULT_PROJECT_CODE;
export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export function defaultSupabaseFunctionUrl(functionName: string): string {
  const base = supabaseUrl.trim().replace(/\/+$/, '');
  if (!base) return '';
  return `${base}/functions/v1/${functionName}`;
}

let sharedClient: SupabaseClient | null = null;

export type LiveTaskPatch = Partial<
  Pick<
    TaskImport,
    'progress' | 'status' | 'delayDays' | 'note' | 'startDate' | 'endDate'
  >
>;

export type ProjectAppStateKey =
  | 'manpower_log'
  | 'procurement_packages'
  | 'document_drive_links'
  | 'role_access_config'
  | 'webhook_config'
  | 'project_drawings'
  | 'project_profile'
  | 'permission_profiles'
  | 'ai_chat_config';

export type LiveProjectAppState = Partial<Record<ProjectAppStateKey, unknown>>;

export type LiveWorkspace = {
  package: PlanPackage;
  projectId: string;
  taskVersions: Record<string, number>;
  confirmationVersions: Record<string, number>;
  roomHandovers: RoomHandover[];
  roomTableReady: boolean;
  appState: LiveProjectAppState;
  appStateReady: boolean;
};

export type LiveConfirmationPatch = Partial<
  Pick<
    ConfirmationImport,
    | 'subject'
    | 'discipline'
    | 'owner'
    | 'dueDate'
    | 'status'
    | 'source'
    | 'decision'
    | 'closingDocument'
  >
>;

export type LiveAuditLog = {
  id: number;
  projectId: string;
  actorEmail: string;
  actorName: string;
  entityType: string;
  entityId: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  oldValues: Row | null;
  newValues: Row | null;
  createdAt: string;
};

export type LiveAllowedEditor = AllowedEditorRecord;

type Row = Record<string, unknown>;

const ALLOWED_EDITORS_SELECT_EXTENDED =
  'email, label, is_admin, role_key, role_title, discipline_role, access_level, permission_profile_id, module_permissions, company_name, created_at';

const ALLOWED_EDITORS_SELECT_LEGACY =
  'email, label, is_admin, role_key, role_title, discipline_role, created_at';

const RBAC_MIGRATION_HINT =
  'İzleyici / Alt Yüklenici ve İzin Profili özellikleri için Supabase SQL Editor’de supabase/migrations/20261217_add_permission_profiles_rbac.sql dosyasını bir kez çalıştırın.';

const VALID_DISCIPLINE_ROLES = new Set<ApprovalRoleId | 'admin'>([
  'client',
  'project_manager',
  'site_coordinator',
  'mechanical_coordinator',
  'admin',
]);

function client(): SupabaseClient {
  if (!supabaseConfigured || !supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase bağlantısı yapılandırılmamış.');
  }
  sharedClient ??= createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return sharedClient;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function nullableText(value: unknown): string | null {
  const valueText = text(value);
  return valueText || null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function numberOr(value: unknown, fallback: number): number {
  return numberOrNull(value) ?? fallback;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function parseDisciplineRole(value: unknown): ApprovalRoleId | 'admin' | null {
  const candidate = text(value).trim();
  return VALID_DISCIPLINE_ROLES.has(candidate as ApprovalRoleId | 'admin')
    ? (candidate as ApprovalRoleId | 'admin')
    : null;
}

function planStatus(value: unknown): PlanStatus {
  const candidate = text(value);
  return PLAN_STATUSES.includes(candidate as PlanStatus)
    ? (candidate as PlanStatus)
    : 'Teyit Bekliyor';
}

function confirmationStatus(value: unknown): ConfirmationStatus {
  const candidate = text(value);
  return CONFIRMATION_STATUSES.includes(candidate as ConfirmationStatus)
    ? (candidate as ConfirmationStatus)
    : 'Teyit Bekliyor';
}

async function optionalRows(
  table: 'documents' | 'confirmations' | 'reports',
  projectId: string,
): Promise<Row[]> {
  const query = client().from(table).select('*').eq('project_id', projectId);
  const { data, error } =
    table === 'reports'
      ? await query.order('period_start', { ascending: false })
      : await query.order('code', { ascending: true });
  if (error) {
    if (error.code === '42501') return [];
    throw error;
  }
  return (data ?? []) as Row[];
}

export async function getLiveSession(): Promise<Session | null> {
  if (!supabaseConfigured) return null;
  const { data } = await client().auth.getSession();
  return data.session;
}

function isMissingRbacColumnError(
  error: {
    code?: string;
    message?: string;
    details?: string | null;
    hint?: string | null;
  } | null,
): boolean {
  if (!error) return false;
  if (error.code !== '42703' && error.code !== 'PGRST204') return false;
  const combined =
    `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase();
  return (
    combined.includes('access_level') ||
    combined.includes('permission_profile_id') ||
    combined.includes('module_permissions') ||
    combined.includes('company_name')
  );
}

export async function hasLiveMemberAccess(): Promise<boolean> {
  if (!supabaseConfigured) return false;
  const { data, error } = await client().rpc('is_project_member');
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') {
      return hasLiveEditorAccess();
    }
    throw error;
  }
  return data === true;
}

export async function hasLiveEditorAccess(): Promise<boolean> {
  if (!supabaseConfigured) return false;
  const { data, error } = await client().rpc('is_editor');
  if (error) throw error;
  return data === true;
}

export async function hasLiveAdminAccess(): Promise<boolean> {
  if (!supabaseConfigured) return false;
  const { data, error } = await client().rpc('is_admin');
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') {
      return false;
    }
    throw error;
  }
  return data === true;
}

export async function fetchMyLiveEditorProfile(): Promise<MyEditorProfile> {
  if (!supabaseConfigured) {
    return {
      authorized: false,
      canEdit: false,
      isAdmin: false,
      email: '',
      label: '',
      roleKey: '',
      roleTitle: '',
      disciplineRole: null,
      accessLevel: 'viewer',
      permissionProfileId: '',
      companyName: '',
    };
  }
  const { data, error } = await client().rpc('get_my_editor_profile');
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') {
      const [authorized, isAdmin, session] = await Promise.all([
        hasLiveMemberAccess(),
        hasLiveAdminAccess(),
        getLiveSession(),
      ]);
      const email = normalizeEditorEmail(session?.user.email ?? '');
      const fallbackRole = isAdmin
        ? resolveEditorRole('proje_muduru')
        : resolveEditorRole('saha_gorevlisi');
      const fallbackLevel: AccessLevel = isAdmin ? 'admin' : 'editor';
      const fallbackModules = authorized
        ? normalizeModulePermissions(null, fallbackLevel)
        : undefined;
      return {
        authorized,
        canEdit: authorized,
        isAdmin,
        email,
        label: '',
        roleKey: authorized ? fallbackRole.roleKey : '',
        roleTitle: authorized ? fallbackRole.roleTitle : '',
        disciplineRole: authorized
          ? isAdmin
            ? 'admin'
            : fallbackRole.defaultDisciplineRole
          : null,
        accessLevel: authorized ? fallbackLevel : 'viewer',
        permissionProfileId: authorized ? fallbackLevel : '',
        modulePermissions: fallbackModules,
        companyName: '',
      };
    }
    throw error;
  }

  const row = (data && typeof data === 'object' ? data : {}) as Row;
  const authorized = row.authorized === true;
  const isAdmin = authorized && row.isAdmin === true;
  const accessLevel = authorized
    ? normalizeAccessLevel(row.accessLevel, isAdmin)
    : 'viewer';
  const modulePermissions = authorized
    ? normalizeModulePermissions(row.modulePermissions, accessLevel)
    : undefined;
  const canEdit = authorized
    ? typeof row.canEdit === 'boolean'
      ? row.canEdit
      : hasAnyWritePermission(modulePermissions, isAdmin, accessLevel)
    : false;
  const rawRoleKey = text(row.roleKey).trim() || 'saha_gorevlisi';
  const rawRoleTitle = text(row.roleTitle).trim();
  const resolved = resolveEditorRole(rawRoleKey, rawRoleTitle);
  const rawProfileId = text(row.permissionProfileId).trim();

  return {
    authorized,
    canEdit,
    isAdmin,
    email: normalizeEditorEmail(text(row.email)),
    label: text(row.label),
    roleKey: authorized ? rawRoleKey || resolved.roleKey : '',
    roleTitle: authorized ? rawRoleTitle || resolved.roleTitle : '',
    disciplineRole:
      authorized && accessLevel !== 'viewer'
        ? parseDisciplineRole(row.disciplineRole)
        : null,
    accessLevel,
    permissionProfileId: authorized
      ? isAdmin
        ? 'admin'
        : rawProfileId || accessLevel
      : '',
    modulePermissions,
    companyName: authorized ? text(row.companyName).trim() : '',
  };
}

function parseAllowedEditorRow(row: Row): LiveAllowedEditor {
  const isAdmin = row.is_admin === true;
  const accessLevel = normalizeAccessLevel(row.access_level, isAdmin);
  const rawRoleKey = text(row.role_key).trim() || 'saha_gorevlisi';
  const rawRoleTitle = text(row.role_title).trim();
  const resolved = resolveEditorRole(rawRoleKey, rawRoleTitle);
  const rawProfileId = text(row.permission_profile_id).trim();
  return {
    email: text(row.email),
    label: text(row.label),
    isAdmin,
    createdAt: text(row.created_at),
    roleKey: rawRoleKey || resolved.roleKey,
    roleTitle: rawRoleTitle || resolved.roleTitle,
    disciplineRole:
      accessLevel === 'viewer'
        ? null
        : parseDisciplineRole(row.discipline_role),
    accessLevel,
    permissionProfileId: isAdmin ? 'admin' : rawProfileId || accessLevel,
    modulePermissions: normalizeModulePermissions(
      row.module_permissions,
      accessLevel,
    ),
    companyName: text(row.company_name).trim(),
  };
}

async function selectAllowedEditorsRows(): Promise<LiveAllowedEditor[]> {
  const database = client();
  const first = await database
    .from('allowed_editors')
    .select(ALLOWED_EDITORS_SELECT_EXTENDED)
    .order('is_admin', { ascending: false })
    .order('created_at', { ascending: true });
  if (!first.error) {
    return ((first.data ?? []) as Row[]).map(parseAllowedEditorRow);
  }
  if (!isMissingRbacColumnError(first.error)) {
    throw first.error;
  }
  const fallback = await database
    .from('allowed_editors')
    .select(ALLOWED_EDITORS_SELECT_LEGACY)
    .order('is_admin', { ascending: false })
    .order('created_at', { ascending: true });
  if (fallback.error) throw fallback.error;
  return ((fallback.data ?? []) as Row[]).map(parseAllowedEditorRow);
}

export async function fetchLiveTeamEditors(): Promise<LiveAllowedEditor[]> {
  if (!(await hasLiveMemberAccess())) {
    throw new Error('Ekip listesini görmek için proje üyesi erişimi gerekir.');
  }
  return selectAllowedEditorsRows();
}

export async function fetchLiveAllowedEditors(): Promise<LiveAllowedEditor[]> {
  if (!(await hasLiveAdminAccess())) {
    throw new Error('Yetkili listesini görmek için yönetici yetkisi gerekir.');
  }
  return selectAllowedEditorsRows();
}

export async function upsertLiveAllowedEditor(input: {
  email: string;
  label?: string;
  isAdmin?: boolean;
  roleKey?: string;
  roleTitle?: string;
  disciplineRole?: ApprovalRoleId | 'admin' | null;
  accessLevel?: AccessLevel;
  permissionProfileId?: string;
  modulePermissions?: ModulePermissions | null;
  companyName?: string;
}): Promise<LiveAllowedEditor> {
  const email = normalizeEditorEmail(input.email);
  if (!isValidEditorEmail(email)) {
    throw new Error('Geçerli bir Google / e-posta adresi girin.');
  }
  if (!(await hasLiveAdminAccess())) {
    throw new Error(
      'Yetkili kişi eklemek veya güncellemek için yönetici yetkisi gerekir.',
    );
  }
  const resolved = resolveEditorRole(
    input.roleKey ?? 'saha_gorevlisi',
    input.roleTitle,
  );
  const isAdmin = Boolean(input.isAdmin);
  const effectiveAccessLevel = normalizeAccessLevel(
    input.accessLevel ?? resolved.defaultAccessLevel,
    isAdmin,
  );
  const nextDiscipline =
    effectiveAccessLevel === 'viewer'
      ? null
      : input.disciplineRole !== undefined
        ? input.disciplineRole
        : resolved.defaultDisciplineRole;
  const profileId = isAdmin
    ? 'admin'
    : input.permissionProfileId?.trim() || effectiveAccessLevel;
  const normalizedModules = isAdmin
    ? null
    : input.modulePermissions
      ? normalizeModulePermissions(
          input.modulePermissions,
          effectiveAccessLevel,
        )
      : normalizeModulePermissions(null, effectiveAccessLevel);
  const cleanCompany = input.companyName?.trim() || null;

  const basePayload = {
    email,
    label: input.label?.trim() || null,
    is_admin: isAdmin,
    role_key: resolved.roleKey,
    role_title: resolved.roleTitle,
    discipline_role: nextDiscipline,
  };

  const extendedPayload = {
    ...basePayload,
    access_level: toDbAccessLevel(effectiveAccessLevel),
    permission_profile_id: profileId,
    module_permissions: normalizedModules,
    company_name: cleanCompany,
  };

  const first = await client()
    .from('allowed_editors')
    .upsert(extendedPayload, { onConflict: 'email' })
    .select(ALLOWED_EDITORS_SELECT_EXTENDED)
    .single();
  if (!first.error) {
    return parseAllowedEditorRow(first.data as Row);
  }
  if (!isMissingRbacColumnError(first.error)) {
    throw first.error;
  }

  const requiresRbacColumns =
    !isAdmin &&
    (effectiveAccessLevel !== 'editor' ||
      profileId !== 'editor' ||
      Boolean(input.modulePermissions) ||
      Boolean(cleanCompany));
  if (requiresRbacColumns) {
    throw new Error(RBAC_MIGRATION_HINT);
  }

  const fallback = await client()
    .from('allowed_editors')
    .upsert(basePayload, { onConflict: 'email' })
    .select(ALLOWED_EDITORS_SELECT_LEGACY)
    .single();
  if (fallback.error) throw fallback.error;
  return parseAllowedEditorRow(fallback.data as Row);
}

export async function updateLiveAllowedEditor(
  email: string,
  patch: {
    label?: string;
    isAdmin?: boolean;
    roleKey?: string;
    roleTitle?: string;
    disciplineRole?: ApprovalRoleId | 'admin' | null;
    accessLevel?: AccessLevel;
    permissionProfileId?: string;
    modulePermissions?: ModulePermissions | null;
    companyName?: string;
  },
): Promise<LiveAllowedEditor> {
  const cleanEmail = normalizeEditorEmail(email);
  if (!isValidEditorEmail(cleanEmail)) {
    throw new Error('Geçerli bir e-posta adresi belirtilmelidir.');
  }
  if (!(await hasLiveAdminAccess())) {
    throw new Error('Yetkili güncellemek için yönetici yetkisi gerekir.');
  }
  const baseUpdates: Record<string, unknown> = {};
  if (patch.label !== undefined) {
    baseUpdates.label = patch.label.trim() || null;
  }
  if (patch.isAdmin !== undefined) {
    baseUpdates.is_admin = patch.isAdmin;
  }
  if (patch.roleKey !== undefined || patch.roleTitle !== undefined) {
    const resolved = resolveEditorRole(
      patch.roleKey ?? 'diger',
      patch.roleTitle,
    );
    baseUpdates.role_key = resolved.roleKey;
    baseUpdates.role_title = resolved.roleTitle;
  }
  if (patch.disciplineRole !== undefined) {
    baseUpdates.discipline_role =
      patch.accessLevel === 'viewer' && !patch.isAdmin
        ? null
        : patch.disciplineRole;
  }

  const rbacUpdates: Record<string, unknown> = {};
  if (patch.isAdmin === true) {
    rbacUpdates.access_level = 'editor';
    rbacUpdates.permission_profile_id = 'admin';
    rbacUpdates.module_permissions = null;
  } else {
    if (patch.accessLevel !== undefined) {
      rbacUpdates.access_level = toDbAccessLevel(patch.accessLevel);
      if (patch.accessLevel === 'viewer') {
        baseUpdates.discipline_role = null;
      }
    }
    if (patch.permissionProfileId !== undefined) {
      rbacUpdates.permission_profile_id =
        patch.permissionProfileId.trim() || 'editor';
    }
    if (patch.modulePermissions !== undefined) {
      const targetLevel = patch.accessLevel ?? 'editor';
      rbacUpdates.module_permissions = patch.modulePermissions
        ? normalizeModulePermissions(patch.modulePermissions, targetLevel)
        : null;
    }
  }
  if (patch.companyName !== undefined) {
    rbacUpdates.company_name = patch.companyName.trim() || null;
  }

  const first = await client()
    .from('allowed_editors')
    .update({ ...baseUpdates, ...rbacUpdates })
    .eq('email', cleanEmail)
    .select(ALLOWED_EDITORS_SELECT_EXTENDED)
    .single();
  if (!first.error) {
    return parseAllowedEditorRow(first.data as Row);
  }
  if (!isMissingRbacColumnError(first.error)) {
    throw first.error;
  }

  const requiresRbacColumns =
    !patch.isAdmin &&
    ((patch.accessLevel !== undefined && patch.accessLevel !== 'editor') ||
      (patch.permissionProfileId !== undefined &&
        patch.permissionProfileId !== 'editor' &&
        patch.permissionProfileId !== 'admin') ||
      patch.modulePermissions !== undefined ||
      Boolean(patch.companyName?.trim()));
  if (requiresRbacColumns) {
    throw new Error(RBAC_MIGRATION_HINT);
  }

  if (Object.keys(baseUpdates).length === 0) {
    throw new Error(RBAC_MIGRATION_HINT);
  }

  const fallback = await client()
    .from('allowed_editors')
    .update(baseUpdates)
    .eq('email', cleanEmail)
    .select(ALLOWED_EDITORS_SELECT_LEGACY)
    .single();
  if (fallback.error) throw fallback.error;
  return parseAllowedEditorRow(fallback.data as Row);
}

export async function bulkSyncPermissionProfileMembers(
  profileId: string,
  baseLevel: AccessLevel,
  modules: ModulePermissions,
): Promise<{ updatedCount: number }> {
  const cleanId = profileId.trim();
  if (!cleanId || cleanId === 'admin') {
    return { updatedCount: 0 };
  }
  if (!(await hasLiveAdminAccess())) {
    throw new Error(
      'İzin profili değişikliklerini kullanıcılara uygulamak için yönetici yetkisi gerekir.',
    );
  }
  const normalized = normalizeModulePermissions(modules, baseLevel);
  const updates: Record<string, unknown> = {
    access_level: toDbAccessLevel(baseLevel),
    module_permissions: normalized,
  };
  if (baseLevel === 'viewer') {
    updates.discipline_role = null;
  }
  const { data, error } = await client()
    .from('allowed_editors')
    .update(updates)
    .eq('permission_profile_id', cleanId)
    .eq('is_admin', false)
    .select('email');
  if (error) {
    if (isMissingRbacColumnError(error)) {
      throw new Error(RBAC_MIGRATION_HINT);
    }
    throw error;
  }
  return { updatedCount: (data ?? []).length };
}

export async function deleteLiveAllowedEditor(email: string): Promise<void> {
  const cleanEmail = normalizeEditorEmail(email);
  if (!(await hasLiveAdminAccess())) {
    throw new Error('Yetkili kaldırmak için yönetici yetkisi gerekir.');
  }
  const { error } = await client()
    .from('allowed_editors')
    .delete()
    .eq('email', cleanEmail);
  if (error) throw error;
}

export function observeLiveSession(
  listener: (session: Session | null) => void,
): () => void {
  if (!supabaseConfigured) return () => undefined;
  const { data } = client().auth.onAuthStateChange((_event, session) => {
    listener(session);
  });
  return () => data.subscription.unsubscribe();
}

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidAuthEmail(email: string): boolean {
  const clean = normalizeAuthEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

const PENDING_DEEP_LINK_KEY = 'santiye_pending_deeplink_v1';
const PENDING_DEEP_LINK_TTL_MS = 15 * 60 * 1000;

export type PendingDeepLink = {
  room: string;
  view: string;
  channel: string;
};

export function parseDeepLinkFromSearch(search: string): PendingDeepLink | null {
  const params = new URLSearchParams(search);
  const room = params.get('room')?.trim() ?? '';
  const view = params.get('view')?.trim() ?? '';
  const channel = params.get('channel')?.trim() ?? '';
  if (!room && !view && !channel) return null;
  return { room, view, channel };
}

export function buildAuthRedirectUrl(
  origin: string,
  pathname: string,
  search: string,
): string {
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  const strippedPath = pathname
    .trim()
    .replace(/\/index\.html?$/i, '')
    .replace(/\/+$/, '')
    .replace(/^\/+/, '');
  const basePath = strippedPath ? `/${strippedPath}/` : '/';
  const link = parseDeepLinkFromSearch(search);
  if (!link) return `${cleanOrigin}${basePath}`;
  const out = new URLSearchParams();
  if (link.room) out.set('room', link.room);
  if (link.channel) out.set('channel', link.channel);
  if (link.view) out.set('view', link.view);
  return `${cleanOrigin}${basePath}?${out.toString()}`;
}

export function savePendingDeepLink(search: string): void {
  if (typeof window === 'undefined') return;
  const link = parseDeepLinkFromSearch(search);
  if (!link) return;
  try {
    window.localStorage.setItem(
      PENDING_DEEP_LINK_KEY,
      JSON.stringify({
        ...link,
        expiresAt: Date.now() + PENDING_DEEP_LINK_TTL_MS,
      }),
    );
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function consumePendingDeepLink(): PendingDeepLink | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PENDING_DEEP_LINK_KEY);
    if (!raw) return null;
    window.localStorage.removeItem(PENDING_DEEP_LINK_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingDeepLink> & {
      expiresAt?: unknown;
    };
    if (typeof parsed.expiresAt !== 'number' || parsed.expiresAt < Date.now()) {
      return null;
    }
    const room = typeof parsed.room === 'string' ? parsed.room.trim() : '';
    const view = typeof parsed.view === 'string' ? parsed.view.trim() : '';
    const channel =
      typeof parsed.channel === 'string' ? parsed.channel.trim() : '';
    if (!room && !view && !channel) return null;
    return { room, view, channel };
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<void> {
  savePendingDeepLink(window.location.search);
  const redirectTo = buildAuthRedirectUrl(
    window.location.origin,
    window.location.pathname,
    window.location.search,
  );
  const { error } = await client().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });
  if (error) throw error;
}

export async function signInWithEmailOtp(email: string): Promise<void> {
  const cleanEmail = normalizeAuthEmail(email);
  if (!isValidAuthEmail(cleanEmail)) {
    throw new Error('Geçerli bir e-posta adresi girin.');
  }
  savePendingDeepLink(window.location.search);
  const emailRedirectTo = buildAuthRedirectUrl(
    window.location.origin,
    window.location.pathname,
    window.location.search,
  );
  const { error } = await client().auth.signInWithOtp({
    email: cleanEmail,
    options: {
      emailRedirectTo,
      shouldCreateUser: true,
    },
  });
  if (error) throw error;
}

export async function verifyEmailOtpCode(
  email: string,
  token: string,
): Promise<void> {
  const cleanEmail = normalizeAuthEmail(email);
  const cleanToken = token.trim();
  if (!isValidAuthEmail(cleanEmail)) {
    throw new Error('Geçerli bir e-posta adresi girin.');
  }
  if (!cleanToken) {
    throw new Error('E-postanıza gelen doğrulama kodunu girin.');
  }
  const { error } = await client().auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'email',
  });
  if (error) throw error;
}

export async function signOutLive(): Promise<void> {
  const { error } = await client().auth.signOut();
  if (error) throw error;
}

/** A single atomic INSERT preserves existing reports and all other project data. */
export async function insertLiveReports(
  projectId: string,
  reports: ReportImport[],
): Promise<void> {
  if (!reports.length || reports.length > 500)
    throw new Error('1–500 rapor seçilmelidir.');
  if (!(await hasLiveEditorAccess()))
    throw new Error('Rapor eklemek için düzenleyici yetkisi gerekir.');
  const { error } = await client()
    .from('reports')
    .insert(
      reports.map((item) => ({
        project_id: projectId,
        code: item.code,
        period_start: item.periodStart,
        period_end: item.periodEnd,
        report_date: item.reportDate,
        record_type: item.recordType || null,
        general_note: item.generalNote || null,
        progress_note: item.progressNote || null,
        team_note: item.teamNote || null,
        safety_quality_note: item.safetyQualityNote || null,
        source_document: item.sourceDocument || null,
      })),
    );
  if (error?.code === '23505')
    throw new Error(
      'Bu rapor kodlarından biri zaten kayıtlı. Mevcut rapor değiştirilmedi; yeni bir kod kullanın.',
    );
  if (error) throw error;
}

export async function insertLiveConfirmation(
  projectId: string,
  confirmation: ConfirmationImport,
): Promise<void> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error('Teyit eklemek için düzenleyici yetkisi gerekir.');
  }
  const { error } = await client()
    .from('confirmations')
    .insert({
      project_id: projectId,
      code: confirmation.code,
      subject: confirmation.subject,
      discipline: confirmation.discipline || null,
      owner: confirmation.owner || null,
      due_date: confirmation.dueDate,
      status: confirmation.status,
      source: confirmation.source || null,
      decision: confirmation.decision || null,
      closing_document: confirmation.closingDocument || null,
    });
  if (error?.code === '23505') {
    throw new Error(
      'Bu teyit kodu zaten kayıtlı. Farklı bir teyit kodu kullanın.',
    );
  }
  if (error) throw error;
}

export async function updateLiveConfirmation(
  projectId: string,
  code: string,
  version: number,
  patch: LiveConfirmationPatch,
): Promise<number> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Teyit / konu güncellemek için düzenleyici yetkisi gerekir.',
    );
  }
  const values: Row = {};
  if (patch.subject !== undefined) values.subject = patch.subject;
  if (patch.discipline !== undefined)
    values.discipline = patch.discipline || null;
  if (patch.owner !== undefined) values.owner = patch.owner || null;
  if (patch.dueDate !== undefined) values.due_date = patch.dueDate;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.source !== undefined) values.source = patch.source || null;
  if (patch.decision !== undefined) values.decision = patch.decision || null;
  if (patch.closingDocument !== undefined)
    values.closing_document = patch.closingDocument || null;

  const { data, error } = await client()
    .from('confirmations')
    .update(values)
    .eq('project_id', projectId)
    .eq('code', code)
    .eq('version', version)
    .select('version')
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new Error(
      'Bu konu başka bir kullanıcı tarafından güncellendi; güncel kayıt yenileniyor.',
    );
  }
  return numberOr((data as Row).version, version + 1);
}

export async function bulkSeedLiveConfirmations(
  projectId: string,
  items: ConfirmationImport[],
): Promise<{ inserted: number; skipped: number }> {
  if (!items.length) return { inserted: 0, skipped: 0 };
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Saha Kanban konularını canlıya aktarmak için düzenleyici yetkisi gerekir.',
    );
  }
  const database = client();
  const { data: existingRows, error: fetchError } = await database
    .from('confirmations')
    .select('code')
    .eq('project_id', projectId);
  if (fetchError) throw fetchError;

  const existingCodes = new Set(
    ((existingRows ?? []) as Row[]).map((row) =>
      text(row.code).trim().toUpperCase(),
    ),
  );
  const missingItems = items.filter(
    (item) => !existingCodes.has(item.code.trim().toUpperCase()),
  );
  const skipped = items.length - missingItems.length;
  if (!missingItems.length) {
    return { inserted: 0, skipped };
  }

  const chunkSize = 50;
  for (let offset = 0; offset < missingItems.length; offset += chunkSize) {
    const chunk = missingItems.slice(offset, offset + chunkSize);
    const { error } = await database.from('confirmations').upsert(
      chunk.map((item) => ({
        project_id: projectId,
        code: item.code,
        subject: item.subject,
        discipline: item.discipline || null,
        owner: item.owner || null,
        due_date: item.dueDate,
        status: item.status,
        source: item.source || null,
        decision: item.decision || null,
        closing_document: item.closingDocument || null,
      })),
      { onConflict: 'project_id,code', ignoreDuplicates: true },
    );
    if (error) throw error;
  }

  return { inserted: missingItems.length, skipped };
}

function roomRegime(value: unknown): RoomRegime {
  const candidate = text(value);
  return ROOM_REGIMES.includes(candidate as RoomRegime)
    ? (candidate as RoomRegime)
    : 'Islak Üretim';
}

function parseRoomHandoverRow(row: Row): RoomHandover {
  const numericArea =
    typeof row.area_sqm === 'number'
      ? row.area_sqm
      : typeof row.area_sqm === 'string' && row.area_sqm.trim()
        ? Number(row.area_sqm)
        : null;
  const code = text(row.code);
  const floor = text(row.floor);
  const regime = roomRegime(row.regime);
  const specs =
    parseRoomSpecs(row.specs, { regime, floor }) ??
    findSampleRoomSpecs(code) ??
    defaultRoomSpecs(inferProfileFromRegime(regime), floor);
  return normalizeRoomChecklistWithTemplate({
    id: text(row.id),
    code,
    name: text(row.name),
    floor,
    areaSqm:
      numericArea !== null && Number.isFinite(numericArea) ? numericArea : null,
    regime,
    recordNo: text(row.record_no),
    checklist: Array.isArray(row.checklist)
      ? (row.checklist as RoomCheckItem[])
      : [],
    handovers: Array.isArray(row.handovers)
      ? (row.handovers as PhaseHandover[])
      : [],
    punchList: Array.isArray(row.punch_list)
      ? (row.punch_list as PunchItem[])
      : [],
    version: numberOr(row.version, 1),
    updatedAt: text(row.updated_at),
    specs,
  });
}

type SupabaseLikeError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
} | null;

function isMissingTableError(error: { code?: string } | null): boolean {
  return error?.code === '42P01' || error?.code === 'PGRST205';
}

function isMissingSpecsColumnError(error: SupabaseLikeError): boolean {
  if (!error) return false;
  if (error.code !== '42703' && error.code !== 'PGRST204') return false;
  const combined =
    `${error.message ?? ''} ${error.details ?? ''} ${error.hint ?? ''}`.toLowerCase();
  return combined.includes('specs');
}

function buildRoomWritePayload(
  room: RoomHandover,
  options: { includeSpecs: boolean; projectId?: string },
): Row {
  const payload: Row = {
    ...(options.projectId
      ? { project_id: options.projectId, code: room.code }
      : {}),
    name: room.name,
    floor: room.floor || null,
    area_sqm: room.areaSqm,
    regime: room.regime,
    record_no: room.recordNo || null,
    checklist: room.checklist,
    handovers: room.handovers,
    punch_list: room.punchList,
  };
  if (options.includeSpecs) {
    payload.specs = room.specs ?? null;
  }
  return payload;
}

async function runWithSpecsColumnFallback<T>(
  operation: (includeSpecs: boolean) => Promise<{
    data: T;
    error: SupabaseLikeError;
  }>,
): Promise<{
  data: T;
  error: SupabaseLikeError;
  specsPersisted: boolean;
}> {
  const first = await operation(true);
  if (!isMissingSpecsColumnError(first.error)) {
    return { ...first, specsPersisted: !first.error };
  }
  const fallback = await operation(false);
  return { ...fallback, specsPersisted: false };
}

async function optionalRoomRows(
  projectId: string,
): Promise<{ rows: Row[]; tableReady: boolean }> {
  const { data, error } = await client()
    .from('room_handovers')
    .select('*')
    .eq('project_id', projectId)
    .order('code', { ascending: true });
  if (error) {
    if (error.code === '42501') return { rows: [], tableReady: true };
    if (isMissingTableError(error)) return { rows: [], tableReady: false };
    throw error;
  }
  return { rows: (data ?? []) as Row[], tableReady: true };
}

export async function createLiveRoomHandover(
  projectId: string,
  room: RoomHandover,
): Promise<RoomHandover> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error('Mahal kaydı eklemek için düzenleyici yetkisi gerekir.');
  }
  const { data, error, specsPersisted } = await runWithSpecsColumnFallback(
    async (includeSpecs) => {
      const result = await client()
        .from('room_handovers')
        .insert(buildRoomWritePayload(room, { includeSpecs, projectId }))
        .select('*')
        .single();
      return { data: result.data as Row | null, error: result.error };
    },
  );
  if (error?.code === '23505') {
    throw new Error(
      'Bu mahal kodu zaten kayıtlı. Farklı bir mahal kodu kullanın.',
    );
  }
  if (isMissingTableError(error)) {
    throw new Error(
      'Canlı veritabanında room_handovers tablosu henüz oluşturulmamış. Supabase SQL Editor’de güncel supabase/schema.sql dosyasını çalıştırın.',
    );
  }
  if (error) throw error;
  const parsed = parseRoomHandoverRow(data as Row);
  return !specsPersisted && room.specs
    ? { ...parsed, specs: room.specs }
    : parsed;
}

export async function bulkSeedLiveRoomHandovers(
  projectId: string,
  rooms: RoomHandover[],
): Promise<{ inserted: number; skipped: number }> {
  if (!rooms.length) return { inserted: 0, skipped: 0 };
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Mahal paketini canlıya aktarmak için düzenleyici yetkisi gerekir.',
    );
  }
  const database = client();
  const { data: existingRows, error: fetchError } = await database
    .from('room_handovers')
    .select('code')
    .eq('project_id', projectId);
  if (isMissingTableError(fetchError)) {
    throw new Error(
      'Canlı veritabanında room_handovers tablosu henüz oluşturulmamış. Supabase SQL Editor’de güncel supabase/schema.sql dosyasını çalıştırın.',
    );
  }
  if (fetchError) throw fetchError;

  const existingCodes = new Set(
    ((existingRows ?? []) as Row[]).map((row) =>
      text(row.code).trim().toUpperCase(),
    ),
  );
  const missingRooms = rooms.filter(
    (room) => !existingCodes.has(room.code.trim().toUpperCase()),
  );
  const skipped = rooms.length - missingRooms.length;
  if (!missingRooms.length) {
    return { inserted: 0, skipped };
  }

  let includeSpecs = true;
  const chunkSize = 50;
  for (let offset = 0; offset < missingRooms.length; offset += chunkSize) {
    const chunk = missingRooms.slice(offset, offset + chunkSize);
    const executeChunk = async (withSpecs: boolean) => {
      const result = await database.from('room_handovers').upsert(
        chunk.map((room) =>
          buildRoomWritePayload(room, { includeSpecs: withSpecs, projectId }),
        ),
        { onConflict: 'project_id,code', ignoreDuplicates: true },
      );
      return { data: result.data, error: result.error };
    };
    if (includeSpecs) {
      const result = await runWithSpecsColumnFallback(executeChunk);
      if (!result.specsPersisted && !result.error) {
        includeSpecs = false;
      }
      if (result.error) throw result.error;
    } else {
      const { error } = await executeChunk(false);
      if (error) throw error;
    }
  }

  return { inserted: missingRooms.length, skipped };
}

export async function bulkUpsertLiveRoomHandovers(
  projectId: string,
  incomingRooms: readonly RoomHandover[],
  options?: { metadataAndSpecsOnly?: boolean },
): Promise<{ created: number; updated: number; rooms: RoomHandover[] }> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Mahal kataloğunu canlıya aktarmak için düzenleyici yetkisi gerekir.',
    );
  }
  const metadataAndSpecsOnly = Boolean(options?.metadataAndSpecsOnly);
  const database = client();
  const { rows: existingRows, tableReady } = await optionalRoomRows(projectId);
  if (!tableReady) {
    throw new Error(
      'Canlı veritabanında room_handovers tablosu henüz oluşturulmamış. Supabase SQL Editor’de güncel supabase/schema.sql dosyasını çalıştırın.',
    );
  }

  const existingRooms = existingRows.map(parseRoomHandoverRow);
  const existingByCode = new Map<string, RoomHandover>(
    existingRooms.map((room) => [room.code.trim().toUpperCase(), room]),
  );

  // Deduplicate incoming rooms by uppercase code (keeping the latest entry)
  const orderedKeys: string[] = [];
  const incomingByKey = new Map<string, RoomHandover>();
  for (const room of incomingRooms) {
    const cleanCode = room.code.trim();
    if (!cleanCode) continue;
    const key = cleanCode.toUpperCase();
    if (!incomingByKey.has(key)) {
      orderedKeys.push(key);
    }
    incomingByKey.set(key, { ...room, code: cleanCode });
  }

  if (orderedKeys.length === 0) {
    return { created: 0, updated: 0, rooms: existingRooms };
  }

  const toCreate: RoomHandover[] = [];
  const toUpdate: Array<{ existing: RoomHandover; merged: RoomHandover }> = [];
  const fallbackSpecsByKey = new Map<string, RoomSpecs>();

  for (const key of orderedKeys) {
    const incoming = incomingByKey.get(key);
    if (!incoming) continue;
    const existing = existingByCode.get(key);
    if (!existing) {
      toCreate.push(incoming);
      if (incoming.specs) {
        fallbackSpecsByKey.set(key, incoming.specs);
      }
      continue;
    }

    const merged = metadataAndSpecsOnly
      ? {
          ...existing,
          name: incoming.name?.trim() || existing.name,
          floor: incoming.floor?.trim() || existing.floor,
          areaSqm: incoming.areaSqm ?? existing.areaSqm,
          regime: incoming.regime || existing.regime,
          recordNo: existing.recordNo?.trim() || incoming.recordNo,
          specs: incoming.specs ?? existing.specs,
        }
      : normalizeRoomChecklistWithTemplate(
          mergeRoomHandoverConflict(existing, {
            ...incoming,
            code: existing.code,
            recordNo: existing.recordNo?.trim() || incoming.recordNo,
          }),
        );
    toUpdate.push({ existing, merged });
    if (merged.specs) {
      fallbackSpecsByKey.set(key, merged.specs);
    }
  }

  let includeSpecs = true;

  // Insert missing rooms in chunks
  const chunkSize = 50;
  for (let offset = 0; offset < toCreate.length; offset += chunkSize) {
    const chunk = toCreate.slice(offset, offset + chunkSize);
    const executeChunk = async (withSpecs: boolean) => {
      const result = await database.from('room_handovers').upsert(
        chunk.map((room) =>
          buildRoomWritePayload(room, { includeSpecs: withSpecs, projectId }),
        ),
        { onConflict: 'project_id,code', ignoreDuplicates: true },
      );
      return { data: result.data, error: result.error };
    };
    if (includeSpecs) {
      const result = await runWithSpecsColumnFallback(executeChunk);
      if (!result.specsPersisted && !result.error) {
        includeSpecs = false;
      }
      if (result.error) throw result.error;
    } else {
      const { error } = await executeChunk(false);
      if (error) throw error;
    }
  }

  // Update existing rooms losslessly in small batches
  const updateBatchSize = 10;
  for (let offset = 0; offset < toUpdate.length; offset += updateBatchSize) {
    const batch = toUpdate.slice(offset, offset + updateBatchSize);
    await Promise.all(
      batch.map(async ({ existing, merged }) => {
        const updatePayload = (withSpecs: boolean): Row => {
          if (!metadataAndSpecsOnly) {
            return buildRoomWritePayload(merged, { includeSpecs: withSpecs });
          }
          const payload: Row = {
            name: merged.name,
            floor: merged.floor || null,
            area_sqm: merged.areaSqm,
            regime: merged.regime,
            record_no: merged.recordNo || null,
          };
          if (withSpecs) {
            payload.specs = merged.specs ?? null;
          }
          return payload;
        };
        const executeUpdate = async (withSpecs: boolean) => {
          const result = await database
            .from('room_handovers')
            .update(updatePayload(withSpecs))
            .eq('project_id', projectId)
            .eq('id', existing.id);
          return { data: result.data, error: result.error };
        };
        if (includeSpecs) {
          const result = await runWithSpecsColumnFallback(executeUpdate);
          if (!result.specsPersisted && !result.error) {
            includeSpecs = false;
          }
          if (result.error) throw result.error;
        } else {
          const { error } = await executeUpdate(false);
          if (error) throw error;
        }
      }),
    );
  }

  const finalResult = await optionalRoomRows(projectId);
  const finalRooms = finalResult.rows.map((row) => {
    const parsed = parseRoomHandoverRow(row);
    if (!includeSpecs) {
      const fallbackSpecs = fallbackSpecsByKey.get(
        parsed.code.trim().toUpperCase(),
      );
      if (fallbackSpecs) {
        return { ...parsed, specs: fallbackSpecs };
      }
    }
    return parsed;
  });

  return {
    created: toCreate.length,
    updated: toUpdate.length,
    rooms: finalRooms,
  };
}

export async function saveLiveRoomHandover(
  projectId: string,
  room: RoomHandover,
): Promise<RoomHandover> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Mahal tutanağını güncellemek için düzenleyici yetkisi gerekir.',
    );
  }
  const { data, error, specsPersisted } = await runWithSpecsColumnFallback(
    async (includeSpecs) => {
      const result = await client()
        .from('room_handovers')
        .update(buildRoomWritePayload(room, { includeSpecs }))
        .eq('project_id', projectId)
        .eq('code', room.code)
        .eq('version', room.version)
        .select('*')
        .maybeSingle();
      return { data: result.data as Row | null, error: result.error };
    },
  );
  if (isMissingTableError(error)) {
    throw new Error(
      'Canlı veritabanında room_handovers tablosu henüz oluşturulmamış. Supabase SQL Editor’de güncel supabase/schema.sql dosyasını çalıştırın.',
    );
  }
  if (error) throw error;
  if (!data) {
    throw new Error(
      'Bu mahal kaydı başka bir kullanıcı tarafından güncellendi; güncel sürüm yenileniyor.',
    );
  }
  const parsed = parseRoomHandoverRow(data as Row);
  return !specsPersisted && room.specs
    ? { ...parsed, specs: room.specs }
    : parsed;
}

export async function fetchLiveRoomHandoverByCode(
  projectId: string,
  code: string,
): Promise<RoomHandover | null> {
  const { data, error } = await client()
    .from('room_handovers')
    .select('*')
    .eq('project_id', projectId)
    .eq('code', code)
    .maybeSingle();
  if (isMissingTableError(error)) return null;
  if (error) throw error;
  return data ? parseRoomHandoverRow(data as Row) : null;
}

async function optionalProjectAppStateRows(
  projectId: string,
): Promise<{ state: LiveProjectAppState; tableReady: boolean }> {
  const { data, error } = await client()
    .from('project_app_state')
    .select('state_key, payload')
    .eq('project_id', projectId);
  if (error) {
    if (error.code === '42501') return { state: {}, tableReady: true };
    if (isMissingTableError(error)) return { state: {}, tableReady: false };
    throw error;
  }
  const state: LiveProjectAppState = {};
  for (const row of (data ?? []) as Row[]) {
    const key = text(row.state_key) as ProjectAppStateKey;
    if (key) {
      state[key] = row.payload;
    }
  }
  return { state, tableReady: true };
}

export async function upsertLiveProjectAppState(
  projectId: string,
  stateKey: ProjectAppStateKey,
  payload: unknown,
  updatedByEmail?: string,
): Promise<void> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error('Bulut durum kaydı için düzenleyici yetkisi gerekir.');
  }
  const { error } = await client()
    .from('project_app_state')
    .upsert(
      {
        project_id: projectId,
        state_key: stateKey,
        payload,
        updated_by_email: updatedByEmail?.trim().toLowerCase() || null,
      },
      { onConflict: 'project_id,state_key' },
    );
  if (isMissingTableError(error)) {
    return;
  }
  if (
    error &&
    stateKey === 'project_profile' &&
    error.code === '23514'
  ) {
    throw new Error(
      'Proje künyesi buluta yazılamadı: Supabase SQL Editor’de supabase/migrations/20261216_add_project_profile_state.sql dosyasını bir kez çalıştırın (yerel kopya tarayıcıda korundu).',
    );
  }
  if (
    error &&
    stateKey === 'permission_profiles' &&
    error.code === '23514'
  ) {
    throw new Error(
      `İzin profilleri buluta yazılamadı: ${RBAC_MIGRATION_HINT} (yerel kopya tarayıcıda korundu).`,
    );
  }
  if (
    error &&
    stateKey === 'ai_chat_config' &&
    error.code === '23514'
  ) {
    throw new Error(
      'AI sohbet ayarları buluta yazılamadı: Supabase SQL Editor’de supabase/migrations/20261217_add_chat_and_ai_triage.sql dosyasını bir kez çalıştırın (yerel kopya tarayıcıda korundu).',
    );
  }
  if (error) throw error;
}

export async function createLiveDrawingSignedUrls(
  paths: string[],
  expiresInSeconds = 3600,
): Promise<Record<string, string>> {
  if (!supabaseConfigured) return {};
  const uniquePaths = Array.from(
    new Set(paths.map((path) => path.trim()).filter(Boolean)),
  );
  if (uniquePaths.length === 0) return {};

  const result: Record<string, string> = {};
  const chunkSize = 50;
  for (let offset = 0; offset < uniquePaths.length; offset += chunkSize) {
    const chunk = uniquePaths.slice(offset, offset + chunkSize);
    const { data, error } = await client()
      .storage.from('project-drawings')
      .createSignedUrls(chunk, expiresInSeconds);
    if (error) throw error;
    for (const item of data ?? []) {
      if (item?.path && item.signedUrl && !item.error) {
        result[item.path] = item.signedUrl;
      }
    }
  }
  return result;
}

export async function uploadLiveDrawingAsset(
  path: string,
  blob: Blob,
  contentType = 'image/webp',
): Promise<void> {
  const cleanPath = path.trim();
  if (!cleanPath) {
    throw new Error('Pafta görseli yolu boş olamaz.');
  }
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Pafta görseli yüklemek için yetkili düzenleyici erişimi gerekir.',
    );
  }
  const { error } = await client()
    .storage.from('project-drawings')
    .upload(cleanPath, blob, { contentType, upsert: false });
  if (error) {
    throw new Error(
      `Pafta görseli yüklenemedi (${cleanPath}): ${error.message}`,
    );
  }
}

export async function fetchLiveWorkspace(
  code = liveProjectCode,
  options: { includePrivate?: boolean } = {},
): Promise<LiveWorkspace | null> {
  if (!supabaseConfigured) return null;
  const includePrivate = options.includePrivate ?? false;
  const database = client();
  const { data: project, error: projectError } = await database
    .from('projects')
    .select('*')
    .eq('code', code)
    .maybeSingle();
  if (projectError) throw projectError;
  if (!project) return null;

  const projectRow = project as Row;
  const projectId = text(projectRow.id);
  const [
    phaseResult,
    taskResult,
    documentRows,
    confirmationRows,
    reportRows,
    roomResult,
    appStateResult,
  ] = await Promise.all([
    database
      .from('phases')
      .select('*')
      .eq('project_id', projectId)
      .order('sort_order', { ascending: true }),
    database
      .from('tasks')
      .select('*')
      .eq('project_id', projectId)
      .eq('is_archived', false)
      .order('position', { ascending: true }),
    includePrivate
      ? optionalRows('documents', projectId)
      : Promise.resolve<Row[]>([]),
    includePrivate
      ? optionalRows('confirmations', projectId)
      : Promise.resolve<Row[]>([]),
    includePrivate
      ? optionalRows('reports', projectId)
      : Promise.resolve<Row[]>([]),
    includePrivate
      ? optionalRoomRows(projectId)
      : Promise.resolve<{ rows: Row[]; tableReady: boolean }>({
          rows: [],
          tableReady: true,
        }),
    includePrivate
      ? optionalProjectAppStateRows(projectId)
      : Promise.resolve<{ state: LiveProjectAppState; tableReady: boolean }>({
          state: {},
          tableReady: true,
        }),
  ]);
  if (phaseResult.error && phaseResult.error.code !== '42501') {
    throw phaseResult.error;
  }
  if (taskResult.error && taskResult.error.code !== '42501') {
    throw taskResult.error;
  }

  const phases = (phaseResult.error ? [] : (phaseResult.data ?? [])) as Row[];
  const phaseById = new Map(phases.map((phase) => [text(phase.id), phase]));
  const rawTasks = (taskResult.error ? [] : (taskResult.data ?? [])) as Row[];
  const tasks: TaskImport[] = rawTasks.map((row) => {
    const phase = phaseById.get(text(row.phase_id));
    return {
      phase: text(phase?.name) || 'Faz teyit bekliyor',
      phaseOrder: numberOrNull(phase?.sort_order),
      code: text(row.task_code),
      name: text(row.name),
      description: text(row.description),
      owner: text(row.owner),
      contractor: text(row.contractor),
      startDate: nullableText(row.start_date),
      endDate: nullableText(row.end_date),
      actualStartDate: nullableText(row.actual_start_date),
      actualEndDate: nullableText(row.actual_end_date),
      progress: numberOrNull(row.progress),
      status: planStatus(row.status),
      priority: text(row.priority),
      delayDays: numberOr(row.delay_days, 0),
      dependencies: stringList(row.dependencies),
      sourceDocument: text(row.source_document),
      revision: text(row.document_revision),
      note: text(row.note),
    };
  });
  const taskVersions = Object.fromEntries(
    ((taskResult.data ?? []) as Row[]).map((row) => [
      text(row.task_code),
      numberOr(row.version, 1),
    ]),
  );
  const documents: DocumentImport[] = documentRows.map((row) => ({
    code: text(row.code),
    name: text(row.name),
    discipline: text(row.discipline),
    revision: text(row.document_revision),
    date: nullableText(row.document_date),
    status: text(row.status),
    relatedTasks: stringList(row.related_tasks),
    fileName: text(row.file_name),
    note: text(row.note),
  }));
  const confirmations: ConfirmationImport[] = confirmationRows.map((row) => ({
    code: text(row.code),
    subject: text(row.subject),
    discipline: text(row.discipline),
    owner: text(row.owner),
    dueDate: nullableText(row.due_date),
    status: confirmationStatus(row.status),
    source: text(row.source),
    decision: text(row.decision),
    closingDocument: text(row.closing_document),
  }));
  const confirmationVersions = Object.fromEntries(
    confirmationRows.map((row) => [text(row.code), numberOr(row.version, 1)]),
  );
  const reports: ReportImport[] = reportRows.map((row) => ({
    code: text(row.code),
    periodStart: text(row.period_start),
    periodEnd: text(row.period_end),
    reportDate: nullableText(row.report_date),
    recordType: text(row.record_type),
    generalNote: text(row.general_note),
    progressNote: text(row.progress_note),
    teamNote: text(row.team_note),
    safetyQualityNote: text(row.safety_quality_note),
    sourceDocument: text(row.source_document),
  }));
  const roomHandovers = roomResult.rows.map(parseRoomHandoverRow);

  return {
    projectId,
    taskVersions,
    confirmationVersions,
    roomHandovers,
    roomTableReady: roomResult.tableReady,
    appState: appStateResult.state,
    appStateReady: appStateResult.tableReady,
    package: {
      project: {
        code: text(projectRow.code),
        name: text(projectRow.name),
        location: text(projectRow.location),
        client: text(projectRow.client),
        manager: text(projectRow.manager),
        startDate: nullableText(projectRow.start_date),
        targetDate: nullableText(projectRow.target_date),
        template: text(projectRow.template_name) || 'construction-v1',
      },
      tasks,
      documents,
      confirmations,
      reports,
      sourceFileName: 'Supabase canlı çalışma alanı',
      sourceFormat: 'json',
    },
  };
}

export async function saveLiveTask(
  projectId: string,
  code: string,
  version: number,
  patch: LiveTaskPatch,
): Promise<number> {
  const values: Row = {};
  if (patch.progress !== undefined) values.progress = patch.progress;
  if (patch.status !== undefined) values.status = patch.status;
  if (patch.delayDays !== undefined) values.delay_days = patch.delayDays;
  if (patch.note !== undefined) values.note = patch.note;
  if (patch.startDate !== undefined) values.start_date = patch.startDate;
  if (patch.endDate !== undefined) values.end_date = patch.endDate;
  const { data, error } = await client()
    .from('tasks')
    .update(values)
    .eq('project_id', projectId)
    .eq('task_code', code)
    .eq('version', version)
    .select('version')
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    throw new Error(
      'Bu görev başka bir kullanıcı tarafından değiştirildi; güncel kayıt yeniden yüklendi.',
    );
  }
  return numberOr((data as Row).version, version + 1);
}

export async function applyLiveAiTaskUpdates(
  projectId: string,
  patches: Array<{
    code: string;
    patch: Partial<
      Pick<
        TaskImport,
        | 'progress'
        | 'status'
        | 'startDate'
        | 'endDate'
        | 'actualStartDate'
        | 'actualEndDate'
        | 'delayDays'
        | 'owner'
        | 'contractor'
        | 'note'
      >
    >;
  }>,
  onProgress?: (done: number, total: number) => void,
): Promise<number> {
  if (!patches.length) return 0;
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Canlı iş kalemlerini güncellemek için düzenleyici yetkisi gerekir.',
    );
  }
  const database = client();
  const total = patches.length;
  let updated = 0;
  const batchSize = 15;

  for (let offset = 0; offset < total; offset += batchSize) {
    const batch = patches.slice(offset, offset + batchSize);
    await Promise.all(
      batch.map(async ({ code, patch }) => {
        const values: Row = {};
        if (patch.progress !== undefined) values.progress = patch.progress;
        if (patch.status !== undefined) values.status = patch.status;
        if (patch.delayDays !== undefined) values.delay_days = patch.delayDays;
        if (patch.startDate !== undefined) values.start_date = patch.startDate;
        if (patch.endDate !== undefined) values.end_date = patch.endDate;
        if (patch.actualStartDate !== undefined) {
          values.actual_start_date = patch.actualStartDate;
        }
        if (patch.actualEndDate !== undefined) {
          values.actual_end_date = patch.actualEndDate;
        }
        if (patch.owner !== undefined) values.owner = patch.owner || null;
        if (patch.contractor !== undefined) {
          values.contractor = patch.contractor || null;
        }
        if (patch.note !== undefined) values.note = patch.note || null;
        if (Object.keys(values).length === 0) return;

        const { error } = await database
          .from('tasks')
          .update(values)
          .eq('project_id', projectId)
          .eq('task_code', code);
        if (error) throw error;
      }),
    );
    updated += batch.length;
    onProgress?.(updated, total);
  }

  return updated;
}

export type LiveDocumentPatch = Partial<
  Pick<
    DocumentImport,
    | 'name'
    | 'discipline'
    | 'revision'
    | 'date'
    | 'status'
    | 'relatedTasks'
    | 'fileName'
    | 'note'
  >
>;

export async function upsertLiveDocument(
  projectId: string,
  document: DocumentImport,
): Promise<DocumentImport> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Belge kaydı eklemek için düzenleyici yetkisi gerekir.',
    );
  }
  const cleanCode = document.code.trim().toUpperCase();
  const cleanName = document.name.trim();
  if (!cleanCode || !cleanName) {
    throw new Error('Belge kodu ve adı zorunludur.');
  }
  const normalized: DocumentImport = {
    code: cleanCode,
    name: cleanName,
    discipline: document.discipline.trim() || 'Genel',
    revision: document.revision.trim() || 'Rev.01',
    date: document.date?.trim() || null,
    status: document.status.trim() || 'Uygulamada',
    relatedTasks: Array.from(
      new Set(
        (document.relatedTasks ?? [])
          .map((t) => t.trim().toUpperCase())
          .filter(Boolean),
      ),
    ),
    fileName: document.fileName.trim(),
    note: document.note.trim(),
  };
  const { error } = await client()
    .from('documents')
    .upsert(
      {
        project_id: projectId,
        code: normalized.code,
        name: normalized.name,
        discipline: normalized.discipline || null,
        document_revision: normalized.revision || null,
        document_date: normalized.date || null,
        status: normalized.status || null,
        related_tasks: normalized.relatedTasks,
        file_name: normalized.fileName || null,
        note: normalized.note || null,
      },
      { onConflict: 'project_id,code' },
    );
  if (error) throw error;
  return normalized;
}

export async function updateLiveDocument(
  projectId: string,
  code: string,
  patch: LiveDocumentPatch,
): Promise<void> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Belge kaydını güncellemek için düzenleyici yetkisi gerekir.',
    );
  }
  const values: Row = {};
  if (patch.name !== undefined) {
    values.name = patch.name.trim();
  }
  if (patch.discipline !== undefined) {
    values.discipline = patch.discipline.trim() || null;
  }
  if (patch.revision !== undefined) {
    values.document_revision = patch.revision.trim() || null;
  }
  if (patch.date !== undefined) {
    values.document_date = patch.date?.trim() || null;
  }
  if (patch.status !== undefined) {
    values.status = patch.status.trim() || null;
  }
  if (patch.relatedTasks !== undefined) {
    values.related_tasks = Array.from(
      new Set(
        patch.relatedTasks
          .map((t) => t.trim().toUpperCase())
          .filter(Boolean),
      ),
    );
  }
  if (patch.fileName !== undefined) {
    values.file_name = patch.fileName.trim() || null;
  }
  if (patch.note !== undefined) {
    values.note = patch.note.trim() || null;
  }
  if (Object.keys(values).length === 0) return;

  const { error } = await client()
    .from('documents')
    .update(values)
    .eq('project_id', projectId)
    .eq('code', code);
  if (error) throw error;
}

export async function bulkUpsertLiveDocuments(
  projectId: string,
  incoming: readonly DocumentImport[],
): Promise<{ created: number; updated: number }> {
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Belge kütüğünü içe aktarmak için düzenleyici yetkisi gerekir.',
    );
  }
  if (incoming.length === 0) return { created: 0, updated: 0 };
  const database = client();
  const { data: existingRows, error: fetchError } = await database
    .from('documents')
    .select('code')
    .eq('project_id', projectId);
  if (fetchError) throw fetchError;
  const existingCodes = new Set(
    ((existingRows ?? []) as Row[]).map((row) => text(row.code).toUpperCase()),
  );

  let created = 0;
  let updated = 0;
  const rows = incoming.map((item) => {
    const cleanCode = item.code.trim().toUpperCase();
    if (existingCodes.has(cleanCode)) {
      updated += 1;
    } else {
      created += 1;
      existingCodes.add(cleanCode);
    }
    return {
      project_id: projectId,
      code: cleanCode,
      name: item.name.trim(),
      discipline: item.discipline.trim() || null,
      document_revision: item.revision.trim() || null,
      document_date: item.date?.trim() || null,
      status: item.status.trim() || null,
      related_tasks: item.relatedTasks ?? [],
      file_name: item.fileName.trim() || null,
      note: item.note.trim() || null,
    };
  });

  const { error } = await database
    .from('documents')
    .upsert(rows, { onConflict: 'project_id,code' });
  if (error) throw error;
  return { created, updated };
}

export async function updateLiveDocumentMeta(
  projectId: string,
  code: string,
  patch: {
    revision?: string;
    date?: string | null;
    status?: string;
    note?: string;
  },
): Promise<void> {
  await updateLiveDocument(projectId, code, patch);
}

export async function fetchLiveAudits(
  projectId: string,
): Promise<LiveAuditLog[]> {
  const { data, error } = await client()
    .from('audit_logs')
    .select('*')
    .eq('project_id', projectId)
    .order('created_at', { ascending: false })
    .limit(80);
  if (error) {
    if (error.code === '42501') return [];
    throw error;
  }
  return ((data ?? []) as Row[]).map((row) => ({
    id: numberOr(row.id, 0),
    projectId: text(row.project_id),
    actorEmail: text(row.actor_email),
    actorName: text(row.actor_name),
    entityType: text(row.entity_type),
    entityId: text(row.entity_id),
    action: text(row.action) as LiveAuditLog['action'],
    oldValues:
      row.old_values && typeof row.old_values === 'object'
        ? (row.old_values as Row)
        : null,
    newValues:
      row.new_values && typeof row.new_values === 'object'
        ? (row.new_values as Row)
        : null,
    createdAt: text(row.created_at),
  }));
}

const RESTORE_FIELDS: Record<string, string[]> = {
  tasks: [
    'phase_id',
    'task_code',
    'name',
    'description',
    'owner',
    'contractor',
    'start_date',
    'end_date',
    'actual_start_date',
    'actual_end_date',
    'progress',
    'status',
    'priority',
    'delay_days',
    'dependencies',
    'source_document',
    'document_revision',
    'note',
    'position',
    'is_archived',
    'completed_at',
  ],
  phases: ['name', 'sort_order'],
  documents: [
    'code',
    'name',
    'discipline',
    'document_revision',
    'document_date',
    'status',
    'related_tasks',
    'file_name',
    'note',
  ],
  confirmations: [
    'code',
    'subject',
    'discipline',
    'owner',
    'due_date',
    'status',
    'source',
    'decision',
    'closing_document',
  ],
  reports: [
    'code',
    'period_start',
    'period_end',
    'report_date',
    'record_type',
    'general_note',
    'progress_note',
    'team_note',
    'safety_quality_note',
    'source_document',
  ],
  room_handovers: [
    'code',
    'name',
    'floor',
    'area_sqm',
    'regime',
    'record_no',
    'specs',
    'checklist',
    'handovers',
    'punch_list',
  ],
};

export async function restoreLiveAudit(audit: LiveAuditLog): Promise<void> {
  if (!audit.oldValues) {
    throw new Error('Bu işlemde geri yüklenecek eski sürüm bulunmuyor.');
  }
  const fields = RESTORE_FIELDS[audit.entityType];
  if (!fields) throw new Error('Bu kayıt türü geri yüklenemiyor.');
  const payload = Object.fromEntries(
    fields
      .filter((field) => audit.oldValues?.[field] !== undefined)
      .map((field) => [field, audit.oldValues?.[field]]),
  );
  const database = client();
  if (audit.action === 'DELETE') {
    const insertRow = (values: Row) =>
      database.from(audit.entityType).insert({
        id: audit.entityId,
        project_id: audit.projectId,
        ...values,
        version: numberOr(audit.oldValues?.version, 0) + 1,
      });
    const result = await insertRow(payload);
    if (
      audit.entityType === 'room_handovers' &&
      isMissingSpecsColumnError(result.error)
    ) {
      const { specs: _omitted, ...withoutSpecs } = payload;
      const retry = await insertRow(withoutSpecs);
      if (retry.error) throw retry.error;
      return;
    }
    if (result.error) throw result.error;
    return;
  }
  const result = await database
    .from(audit.entityType)
    .update(payload)
    .eq('id', audit.entityId);
  if (
    audit.entityType === 'room_handovers' &&
    isMissingSpecsColumnError(result.error)
  ) {
    const { specs: _omitted, ...withoutSpecs } = payload;
    const retry = await database
      .from(audit.entityType)
      .update(withoutSpecs)
      .eq('id', audit.entityId);
    if (retry.error) throw retry.error;
    return;
  }
  if (result.error) throw result.error;
}

function phaseRowsFromPackage(planPackage: PlanPackage, projectId: string) {
  const phases = new Map<string, number>();
  planPackage.tasks.forEach((task, index) => {
    const current = phases.get(task.phase);
    const order = task.phaseOrder ?? index;
    phases.set(
      task.phase,
      current === undefined ? order : Math.min(current, order),
    );
  });
  return Array.from(phases, ([name, sortOrder]) => ({
    project_id: projectId,
    name,
    sort_order: sortOrder,
  }));
}

export async function importLivePlanPackage(
  planPackage: PlanPackage,
): Promise<string> {
  const database = client();
  const { data: sessionData } = await database.auth.getSession();
  if (!sessionData.session) {
    throw new Error('Canlı projeyi oluşturmak için Google ile giriş yapın.');
  }
  if (!(await hasLiveEditorAccess())) {
    throw new Error(
      'Canlı plan içe aktarmak için düzenleyici yetkisi gerekir.',
    );
  }

  const { data: rpcProjectId, error: rpcError } = await database.rpc(
    'import_plan_package',
    { payload: planPackage },
  );
  if (!rpcError && typeof rpcProjectId === 'string' && rpcProjectId) {
    return rpcProjectId;
  }
  if (rpcError && rpcError.code !== 'PGRST202' && rpcError.code !== '42883') {
    throw rpcError;
  }

  const projectValues = {
    code: planPackage.project.code,
    name: planPackage.project.name,
    location: planPackage.project.location || null,
    client: planPackage.project.client || null,
    manager: planPackage.project.manager || null,
    start_date: planPackage.project.startDate,
    target_date: planPackage.project.targetDate,
    template_name: planPackage.project.template || 'construction-v1',
  };
  const { data: project, error: projectError } = await database
    .from('projects')
    .upsert(projectValues, { onConflict: 'code' })
    .select('id')
    .single();
  if (projectError) throw projectError;
  const projectId = text((project as Row).id);

  const phaseValues = phaseRowsFromPackage(planPackage, projectId);
  const { data: savedPhases, error: phaseError } = await database
    .from('phases')
    .upsert(phaseValues, { onConflict: 'project_id,name' })
    .select('id,name');
  if (phaseError) throw phaseError;
  const phaseIds = new Map(
    ((savedPhases ?? []) as Row[]).map((row) => [text(row.name), text(row.id)]),
  );

  const taskValues = planPackage.tasks.map((task, position) => ({
    project_id: projectId,
    phase_id: phaseIds.get(task.phase),
    task_code: task.code,
    name: task.name,
    description: task.description || null,
    owner: task.owner || null,
    contractor: task.contractor || null,
    start_date: task.startDate,
    end_date: task.endDate,
    actual_start_date: task.actualStartDate,
    actual_end_date: task.actualEndDate,
    progress: task.progress,
    status: task.status,
    priority: task.priority || null,
    delay_days: task.delayDays,
    dependencies: task.dependencies,
    source_document: task.sourceDocument || null,
    document_revision: task.revision || null,
    note: task.note || null,
    position,
    is_archived: false,
  }));
  const taskResult = await database
    .from('tasks')
    .upsert(taskValues, { onConflict: 'project_id,task_code' });
  if (taskResult.error) throw taskResult.error;

  const importedCodes = new Set(planPackage.tasks.map((task) => task.code));
  const { data: activeRows, error: activeError } = await database
    .from('tasks')
    .select('task_code')
    .eq('project_id', projectId)
    .eq('is_archived', false);
  if (activeError) throw activeError;
  const staleCodes = ((activeRows ?? []) as Row[])
    .map((row) => text(row.task_code))
    .filter((taskCode) => taskCode && !importedCodes.has(taskCode));
  if (staleCodes.length) {
    const archiveResult = await database
      .from('tasks')
      .update({ is_archived: true })
      .eq('project_id', projectId)
      .eq('is_archived', false)
      .in('task_code', staleCodes);
    if (archiveResult.error) throw archiveResult.error;
  }

  if (planPackage.documents.length) {
    const result = await database.from('documents').upsert(
      planPackage.documents.map((item) => ({
        project_id: projectId,
        code: item.code,
        name: item.name,
        discipline: item.discipline || null,
        document_revision: item.revision || null,
        document_date: item.date,
        status: item.status || null,
        related_tasks: item.relatedTasks,
        file_name: item.fileName || null,
        note: item.note || null,
      })),
      { onConflict: 'project_id,code' },
    );
    if (result.error) throw result.error;
  }
  if (planPackage.confirmations.length) {
    const result = await database.from('confirmations').upsert(
      planPackage.confirmations.map((item) => ({
        project_id: projectId,
        code: item.code,
        subject: item.subject,
        discipline: item.discipline || null,
        owner: item.owner || null,
        due_date: item.dueDate,
        status: item.status,
        source: item.source || null,
        decision: item.decision || null,
        closing_document: item.closingDocument || null,
      })),
      { onConflict: 'project_id,code' },
    );
    if (result.error) throw result.error;
  }
  if (planPackage.reports.length) {
    const result = await database.from('reports').upsert(
      planPackage.reports.map((item) => ({
        project_id: projectId,
        code: item.code,
        period_start: item.periodStart,
        period_end: item.periodEnd,
        report_date: item.reportDate,
        record_type: item.recordType || null,
        general_note: item.generalNote || null,
        progress_note: item.progressNote || null,
        team_note: item.teamNote || null,
        safety_quality_note: item.safetyQualityNote || null,
        source_document: item.sourceDocument || null,
      })),
      { onConflict: 'project_id,code' },
    );
    if (result.error) throw result.error;
  }

  const { data: latestRevision } = await database
    .from('project_revisions')
    .select('revision_number')
    .eq('project_id', projectId)
    .order('revision_number', { ascending: false })
    .limit(1)
    .maybeSingle();
  const revisionResult = await database.from('project_revisions').insert({
    project_id: projectId,
    revision_number:
      numberOr((latestRevision as Row | null)?.revision_number, 0) + 1,
    source_file_name: planPackage.sourceFileName,
    source_format: planPackage.sourceFormat,
    imported_by: sessionData.session.user.id,
  });
  if (revisionResult.error) throw revisionResult.error;
  return projectId;
}

export function subscribeLiveWorkspace(
  projectId: string,
  onChange: () => void,
): () => void {
  if (!supabaseConfigured) return () => undefined;
  const database = client();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const scheduleRefresh = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(onChange, 250);
  };
  const channel: RealtimeChannel = database
    .channel(`project:${projectId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'tasks',
        filter: `project_id=eq.${projectId}`,
      },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'phases',
        filter: `project_id=eq.${projectId}`,
      },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'room_handovers',
        filter: `project_id=eq.${projectId}`,
      },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'confirmations',
        filter: `project_id=eq.${projectId}`,
      },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'audit_logs',
        filter: `project_id=eq.${projectId}`,
      },
      scheduleRefresh,
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'project_app_state',
        filter: `project_id=eq.${projectId}`,
      },
      scheduleRefresh,
    )
    .subscribe();
  return () => {
    if (timer) clearTimeout(timer);
    void database.removeChannel(channel);
  };
}

// =====================================================================
// v1.5.0 · Live Chat & AI Triage Supabase Operations
// =====================================================================

export type LiveChatStatePayload = {
  chatTableReady: boolean;
  channels: ChatChannel[];
  messages: ChatMessage[];
  cursors: ChatReadCursorMap;
  runs: AiTriageRunRecord[];
};

function parseStringArray(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return [...fallback];
  return value
    .map((v) => String(v ?? '').trim())
    .filter(Boolean);
}

function mapChatChannelRow(row: Record<string, unknown>): ChatChannel {
  const kindRaw = text(row.kind);
  const kind: ChatChannelKind =
    kindRaw === 'broadcast' || kindRaw === 'manpower' ? kindRaw : 'standard';
  const iconRaw = text(row.icon);
  const validIcons: ChatChannelIcon[] = [
    'hard-hat',
    'compass',
    'shield',
    'truck',
    'megaphone',
    'users',
    'message-square',
  ];
  const icon: ChatChannelIcon = validIcons.includes(iconRaw as ChatChannelIcon)
    ? (iconRaw as ChatChannelIcon)
    : 'message-square';

  return {
    id: text(row.id),
    slug: text(row.slug),
    name: text(row.name),
    description: text(row.description),
    icon,
    kind,
    sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 100,
    readProfileIds: parseStringArray(row.read_profile_ids, [
      'admin',
      'editor',
      'subcontractor',
      'viewer',
    ]),
    writeProfileIds: parseStringArray(row.write_profile_ids, [
      'admin',
      'editor',
      'subcontractor',
    ]),
    extraMemberEmails: parseStringArray(row.extra_member_emails, []),
    aiTriageEnabled:
      typeof row.ai_triage_enabled === 'boolean' ? row.ai_triage_enabled : true,
    isSensitiveInternal: Boolean(row.is_sensitive_internal),
    isArchived: Boolean(row.is_archived),
    createdAt: text(row.created_at) || undefined,
  };
}

function mapChatMessageRow(row: Record<string, unknown>): ChatMessage {
  const typeRaw = text(row.message_type);
  const messageType: ChatMessageType =
    typeRaw === 'broadcast' ||
    typeRaw === 'ai_answer' ||
    typeRaw === 'system_ai_receipt'
      ? typeRaw
      : 'text';
  const statusRaw = text(row.ai_status);
  const aiStatus: ChatMessageAiStatus =
    statusRaw === 'queued' ||
    statusRaw === 'processed' ||
    statusRaw === 'ignored'
      ? statusRaw
      : 'unprocessed';

  return {
    id: text(row.id),
    channelId: text(row.channel_id),
    parentMessageId: text(row.parent_message_id) || null,
    broadcastFromMessageId: text(row.broadcast_from_message_id) || null,
    authorEmail: text(row.author_email),
    authorName: text(row.author_name) || 'Ekip Üyesi',
    authorRole: text(row.author_role),
    authorCompany: text(row.author_company),
    body: text(row.body),
    messageType,
    attachments: Array.isArray(row.attachments)
      ? (row.attachments as FieldPhotoAttachment[])
      : [],
    entityRefs: Array.isArray(row.entity_refs)
      ? (row.entity_refs as ChatEntityRef[])
      : [],
    parsedManpower:
      row.parsed_manpower &&
      typeof row.parsed_manpower === 'object' &&
      !Array.isArray(row.parsed_manpower)
        ? (row.parsed_manpower as DailyManpowerEntry)
        : null,
    aiStatus,
    aiRunId: text(row.ai_run_id) || null,
    aiAppliedRefs: Array.isArray(row.ai_applied_refs)
      ? (row.ai_applied_refs as ChatEntityRef[])
      : [],
    createdAt: text(row.created_at) || new Date().toISOString(),
    editedAt: text(row.edited_at) || null,
    deletedAt: text(row.deleted_at) || null,
    editHistory: Array.isArray(row.edit_history)
      ? (row.edit_history as Array<Record<string, unknown>>).map((h) => ({
          body: text(h.body),
          replacedAt: text(h.replaced_at),
          editedBy: text(h.edited_by),
        }))
      : [],
    deletedByEmail: text(row.deleted_by_email) || null,
  };
}

function mapAiTriageRunRow(row: Record<string, unknown>): AiTriageRunRecord {
  const modeRaw = text(row.trigger_mode);
  const triggerMode =
    modeRaw === 'on_demand_ai' || modeRaw === 'scheduled_evening'
      ? modeRaw
      : 'manual_export';
  const statusRaw = text(row.status);
  const status =
    statusRaw === 'draft' ||
    statusRaw === 'approved' ||
    statusRaw === 'partially_applied' ||
    statusRaw === 'rejected'
      ? statusRaw
      : 'applied';

  return {
    id: text(row.id),
    triggeredByEmail: text(row.triggered_by_email),
    triggeredByName: text(row.triggered_by_name),
    triggerMode,
    channelIds: parseStringArray(row.channel_ids),
    channelNames: parseStringArray(row.channel_names),
    windowStart: text(row.window_start) || null,
    windowEnd: text(row.window_end) || null,
    messageCount: typeof row.message_count === 'number' ? row.message_count : 0,
    sourceMessageIds: parseStringArray(row.source_message_ids),
    provider: text(row.provider) || 'manual',
    modelName: text(row.model_name),
    status,
    appliedSummary: text(row.applied_summary),
    appliedRefs: Array.isArray(row.applied_refs)
      ? (row.applied_refs as ChatEntityRef[])
      : [],
    createdAt: text(row.created_at) || new Date().toISOString(),
    appliedAt: text(row.applied_at) || null,
  };
}

export async function fetchLiveChatState(
  projectId: string,
  userEmail?: string | null,
): Promise<LiveChatStatePayload> {
  if (!supabaseConfigured || !(await hasLiveMemberAccess())) {
    return {
      chatTableReady: false,
      channels: [],
      messages: [],
      cursors: {},
      runs: [],
    };
  }
  const db = client();
  const [channelsRes, messagesRes, runsRes] = await Promise.all([
    db
      .from('chat_channels')
      .select('*')
      .eq('project_id', projectId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    db
      .from('chat_messages')
      .select('*')
      .eq('project_id', projectId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(350),
    db
      .from('ai_triage_runs')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(40),
  ]);

  if (
    isMissingTableError(channelsRes.error) ||
    isMissingTableError(messagesRes.error)
  ) {
    return {
      chatTableReady: false,
      channels: [],
      messages: [],
      cursors: {},
      runs: [],
    };
  }

  if (channelsRes.error && channelsRes.error.code !== '42501') {
    throw channelsRes.error;
  }
  if (messagesRes.error && messagesRes.error.code !== '42501') {
    throw messagesRes.error;
  }

  const cursors: ChatReadCursorMap = {};
  const cleanEmail = (userEmail ?? '').trim().toLowerCase();
  if (cleanEmail) {
    const cursorsRes = await db
      .from('chat_read_cursors')
      .select('channel_id,last_read_at')
      .eq('project_id', projectId)
      .eq('user_email', cleanEmail);
    if (!cursorsRes.error && Array.isArray(cursorsRes.data)) {
      for (const row of cursorsRes.data as Array<Record<string, unknown>>) {
        const chId = text(row.channel_id);
        const ts = text(row.last_read_at);
        if (chId && ts) cursors[chId] = ts;
      }
    }
  }

  const channels = ((channelsRes.data ?? []) as Array<Record<string, unknown>>).map(
    mapChatChannelRow,
  );
  const messages = ((messagesRes.data ?? []) as Array<Record<string, unknown>>)
    .map(mapChatMessageRow)
    .reverse();
  const runs =
    !runsRes.error && Array.isArray(runsRes.data)
      ? (runsRes.data as Array<Record<string, unknown>>).map(mapAiTriageRunRow)
      : [];

  return {
    chatTableReady: true,
    channels,
    messages,
    cursors,
    runs,
  };
}

export async function upsertLiveChatChannel(
  projectId: string,
  channel: Omit<ChatChannel, 'id'> & { id?: string },
): Promise<ChatChannel> {
  const db = client();
  const payload = {
    project_id: projectId,
    slug: channel.slug,
    name: channel.name,
    description: channel.description,
    icon: channel.icon,
    kind: channel.kind,
    sort_order: channel.sortOrder,
    read_profile_ids: channel.readProfileIds,
    write_profile_ids: channel.writeProfileIds,
    extra_member_emails: channel.extraMemberEmails,
    ai_triage_enabled: channel.aiTriageEnabled,
    is_sensitive_internal: channel.isSensitiveInternal,
    is_archived: channel.isArchived,
    updated_at: new Date().toISOString(),
  };

  const query =
    channel.id && !channel.id.startsWith('local-channel-')
      ? db
          .from('chat_channels')
          .update(payload)
          .eq('id', channel.id)
          .eq('project_id', projectId)
          .select('*')
          .single()
      : db
          .from('chat_channels')
          .upsert(payload, { onConflict: 'project_id,slug' })
          .select('*')
          .single();

  const { data, error } = await query;
  if (error) throw error;
  return mapChatChannelRow(data as Record<string, unknown>);
}

export async function sendLiveChatMessage(
  projectId: string,
  input: {
    channelId: string;
    parentMessageId?: string | null;
    authorEmail: string;
    authorName: string;
    authorRole: string;
    authorCompany: string;
    body: string;
    messageType?: ChatMessageType;
    attachments?: FieldPhotoAttachment[];
    entityRefs?: ChatEntityRef[];
    parsedManpower?: DailyManpowerEntry | null;
    aiStatus?: ChatMessageAiStatus;
    aiRunId?: string | null;
    aiAppliedRefs?: ChatEntityRef[];
  },
): Promise<ChatMessage> {
  const db = client();
  const { data, error } = await db
    .from('chat_messages')
    .insert({
      project_id: projectId,
      channel_id: input.channelId,
      parent_message_id: input.parentMessageId ?? null,
      author_email: input.authorEmail.trim().toLowerCase(),
      author_name: input.authorName.trim() || 'Ekip Üyesi',
      author_role: input.authorRole.trim(),
      author_company: input.authorCompany.trim(),
      body: input.body,
      message_type: input.messageType ?? 'text',
      attachments: input.attachments ?? [],
      entity_refs: input.entityRefs ?? [],
      parsed_manpower: input.parsedManpower ?? null,
      ai_status: input.aiStatus ?? 'unprocessed',
      ai_run_id: input.aiRunId ?? null,
      ai_applied_refs: input.aiAppliedRefs ?? [],
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapChatMessageRow(data as Record<string, unknown>);
}

/**
 * v1.8.0 · Mesaj düzenleme. Süre penceresi (yazan: 60 sn) ve yetki
 * (yönetici / proje müdürü: süresiz) PostgreSQL tetikleyicisinde zorlanır;
 * önceki metin `edit_history` içine eklenir.
 */
export async function editLiveChatMessage(
  projectId: string,
  messageId: string,
  body: string,
): Promise<void> {
  const db = client();
  const { data, error } = await db
    .from('chat_messages')
    .update({ body })
    .eq('project_id', projectId)
    .eq('id', messageId)
    .select('id');
  if (error) throw new Error(error.message || 'Mesaj düzenlenemedi.');
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Bu mesaj için yetkiniz yok veya mesaj bulunamadı.');
  }
}

/**
 * v1.8.0 · Mesaj silme (soft delete — satır veritabanında korunur).
 * Yazan: ilk 15 sn; yönetici / proje müdürü: süresiz. Sunucu zorlar.
 */
export async function deleteLiveChatMessage(
  projectId: string,
  messageId: string,
): Promise<void> {
  const db = client();
  const { data, error } = await db
    .from('chat_messages')
    .update({ deleted_at: new Date().toISOString() })
    .eq('project_id', projectId)
    .eq('id', messageId)
    .select('id');
  if (error) throw new Error(error.message || 'Mesaj silinemedi.');
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Bu mesaj için yetkiniz yok veya mesaj bulunamadı.');
  }
}

export async function markLiveChatMessagesProcessed(
  projectId: string,
  messageIds: string[],
  aiRunId: string | null,
  appliedRefs: ChatEntityRef[],
): Promise<void> {
  if (messageIds.length === 0) return;
  const db = client();
  const { error } = await db
    .from('chat_messages')
    .update({
      ai_status: 'processed',
      ai_run_id: aiRunId,
      ai_applied_refs: appliedRefs,
    })
    .eq('project_id', projectId)
    .in('id', messageIds);
  if (error && !isMissingTableError(error)) {
    throw error;
  }
}

export async function upsertLiveChatReadCursor(
  projectId: string,
  channelId: string,
  userEmail: string,
  lastReadAt: string,
): Promise<void> {
  const cleanEmail = userEmail.trim().toLowerCase();
  if (!cleanEmail || !supabaseConfigured) return;
  const db = client();
  await db.from('chat_read_cursors').upsert(
    {
      project_id: projectId,
      channel_id: channelId,
      user_email: cleanEmail,
      last_read_at: lastReadAt,
    },
    { onConflict: 'project_id,channel_id,user_email' },
  );
}

export async function insertLiveAiTriageRun(
  projectId: string,
  run: Omit<AiTriageRunRecord, 'id' | 'createdAt'>,
): Promise<AiTriageRunRecord> {
  const db = client();
  const { data, error } = await db
    .from('ai_triage_runs')
    .insert({
      project_id: projectId,
      triggered_by_email: run.triggeredByEmail.trim().toLowerCase(),
      triggered_by_name: run.triggeredByName.trim(),
      trigger_mode: run.triggerMode,
      channel_ids: run.channelIds,
      channel_names: run.channelNames,
      window_start: run.windowStart,
      window_end: run.windowEnd,
      message_count: run.messageCount,
      source_message_ids: run.sourceMessageIds,
      provider: run.provider,
      model_name: run.modelName,
      status: run.status,
      applied_summary: run.appliedSummary,
      applied_refs: run.appliedRefs,
      applied_at: run.appliedAt,
    })
    .select('*')
    .single();
  if (error) throw error;
  return mapAiTriageRunRow(data as Record<string, unknown>);
}

export type LiveChatConnectionState = 'live' | 'reconnecting' | 'polling';

let activeChatRealtimeChannel: RealtimeChannel | null = null;
let activeChatRealtimeProjectId: string | null = null;

/**
 * Lightweight delta query: fetches only messages strictly newer than `sinceIso`.
 * Used by fallback polling and instant visibility/focus catch-up so users never
 * need to manually refresh the page even if a mobile WebSocket sleeps.
 */
export async function fetchLiveChatMessagesSince(
  projectId: string,
  sinceIso: string,
): Promise<ChatMessage[]> {
  if (!supabaseConfigured || !sinceIso) return [];
  const db = client();
  const { data, error } = await db
    .from('chat_messages')
    .select('*')
    .eq('project_id', projectId)
    .is('deleted_at', null)
    .gt('created_at', sinceIso)
    .order('created_at', { ascending: true })
    .limit(80);
  if (error) {
    if (isMissingTableError(error) || error.code === '42501') return [];
    throw error;
  }
  return ((data ?? []) as Array<Record<string, unknown>>).map(mapChatMessageRow);
}

/**
 * Broadcasts a content-free wake ping ({ channelId, messageId }) over Supabase
 * Realtime Broadcast (<50 ms) right after a message is committed to PostgreSQL.
 * Peers immediately fetch the row via RLS-enforced SELECT so channel privacy is
 * preserved while bypassing postgres_changes WAL/RLS lag.
 */
export async function sendChatRealtimePing(
  projectId: string,
  payload: { channelId: string; messageId: string },
): Promise<void> {
  if (!supabaseConfigured) return;
  if (
    activeChatRealtimeChannel &&
    activeChatRealtimeProjectId === projectId
  ) {
    try {
      await activeChatRealtimeChannel.send({
        type: 'broadcast',
        event: 'chat_ping',
        payload,
      });
    } catch {
      // Fallback polling and postgres_changes still deliver the message
    }
  }
}

export function subscribeLiveChat(
  projectId: string,
  onChange: () => void,
  options?: {
    accessToken?: string | null;
    onStatusChange?: (state: LiveChatConnectionState) => void;
  },
): () => void {
  if (!supabaseConfigured) return () => undefined;
  const database = client();
  if (options?.accessToken) {
    void database.realtime.setAuth(options.accessToken);
  }

  let disposed = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let retryAttempt = 0;
  let currentChannel: RealtimeChannel | null = null;

  const scheduleRefresh = () => {
    if (disposed) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (!disposed) onChange();
    }, 120);
  };

  const connect = () => {
    if (disposed) return;
    if (currentChannel) {
      void database.removeChannel(currentChannel);
      currentChannel = null;
    }

    const ch: RealtimeChannel = database
      .channel(`project-chat:${projectId}`, {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'chat_ping' }, () => {
        scheduleRefresh();
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_channels',
          filter: `project_id=eq.${projectId}`,
        },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages',
          filter: `project_id=eq.${projectId}`,
        },
        scheduleRefresh,
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'ai_triage_runs',
          filter: `project_id=eq.${projectId}`,
        },
        scheduleRefresh,
      )
      .subscribe((status) => {
        if (disposed) return;
        if (status === 'SUBSCRIBED') {
          retryAttempt = 0;
          activeChatRealtimeChannel = ch;
          activeChatRealtimeProjectId = projectId;
          options?.onStatusChange?.('live');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          if (activeChatRealtimeChannel === ch) {
            activeChatRealtimeChannel = null;
            activeChatRealtimeProjectId = null;
          }
          options?.onStatusChange?.('reconnecting');
          if (!reconnectTimer && !disposed) {
            const delayMs = Math.min(2000 * 2 ** retryAttempt, 20000);
            retryAttempt += 1;
            reconnectTimer = setTimeout(() => {
              reconnectTimer = null;
              connect();
            }, delayMs);
          }
        }
      });

    currentChannel = ch;
  };

  connect();

  return () => {
    disposed = true;
    if (debounceTimer) clearTimeout(debounceTimer);
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (currentChannel) {
      if (activeChatRealtimeChannel === currentChannel) {
        activeChatRealtimeChannel = null;
        activeChatRealtimeProjectId = null;
      }
      void database.removeChannel(currentChannel);
    }
  };
}

// =====================================================================
// v1.6.0 · Web Push Subscriptions & Lock-Screen Notification Dispatch
// =====================================================================

export async function upsertLivePushSubscription(
  projectId: string,
  userEmail: string,
  sub: PushSubscriptionPayload,
): Promise<{ saved: boolean; missingTable?: boolean }> {
  if (!supabaseConfigured) return { saved: false };
  const cleanEmail = userEmail.trim().toLowerCase();
  if (!cleanEmail) return { saved: false };
  const db = client();
  const { error } = await db.from('push_subscriptions').upsert(
    {
      project_id: projectId,
      user_email: cleanEmail,
      endpoint: sub.endpoint,
      p256dh: sub.p256dh,
      auth: sub.auth,
      device_label: sub.deviceLabel,
      user_agent: sub.userAgent,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'project_id,user_email,endpoint' },
  );
  if (isMissingTableError(error)) {
    return { saved: false, missingTable: true };
  }
  if (error) throw error;
  return { saved: true };
}

export async function deleteLivePushSubscription(
  projectId: string,
  userEmail: string,
  endpoint: string,
): Promise<void> {
  if (!supabaseConfigured || !endpoint) return;
  const cleanEmail = userEmail.trim().toLowerCase();
  if (!cleanEmail) return;
  const db = client();
  await db
    .from('push_subscriptions')
    .delete()
    .eq('project_id', projectId)
    .eq('user_email', cleanEmail)
    .eq('endpoint', endpoint);
}

export async function dispatchLiveChatPush(input: {
  functionUrl?: string;
  accessToken?: string | null;
  projectId: string;
  channelId?: string;
  messageId?: string;
  testOnly?: boolean;
}): Promise<{ ok: boolean; sent?: number; message?: string }> {
  const url =
    input.functionUrl?.trim() || defaultSupabaseFunctionUrl('send-chat-push');
  if (!url || !input.accessToken) {
    return { ok: false, message: 'Push Edge Function URL veya oturum eksik.' };
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.accessToken}`,
      },
      body: JSON.stringify({
        projectId: input.projectId,
        channelId: input.channelId,
        messageId: input.messageId,
        testOnly: Boolean(input.testOnly),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sent?: number;
      error?: string;
      message?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        message: data.error || `Push servisi hatası (HTTP ${res.status})`,
      };
    }
    return {
      ok: true,
      sent: data.sent ?? 0,
      message: data.message,
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error ? err.message : 'Push servisine ulaşılamadı.',
    };
  }
}


