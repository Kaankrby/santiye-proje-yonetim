'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import {
  BellRing,
  Briefcase,
  Building2,
  Check,
  CloudDownload,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  HardHat,
  History,
  ImagePlus,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  Webhook,
  WifiOff,
  X,
} from 'lucide-react';

import { AiChatSettingsPanel } from '@/components/ai-chat-settings-panel';
import { PermissionProfilesPanel } from '@/components/permission-profiles-panel';
import { compressProjectCoverImage } from '@/components/project-hero-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AiChatSharedConfig } from '@/lib/ai-chat-engine';
import {
  APP_NAME,
  DEFAULT_PROJECT_CODE,
  getPortalUrl,
} from '@/lib/app-config';
import {
  normalizeWebhookConfig,
  type DailyWebhookConfig,
} from '@/lib/daily-digest';
import {
  DRIVE_DOCUMENTS_ROOT_FOLDER_URL,
  DRIVE_KANBAN_ROOT_FOLDER_URL,
  DRIVE_MANAGEMENT_ROOT_URL,
  DRIVE_REPORTS_ROOT_FOLDER_URL,
  DRIVE_ROOMS_ROOT_FOLDER_URL,
} from '@/lib/drive-folders';
import {
  PREDEFINED_EDITOR_ROLES,
  canMutateEditorEntry,
  inferRoleKeyFromTitle,
  isValidEditorEmail,
  normalizeEditorEmail,
  resolveEditorRole,
  type PredefinedEditorRoleKey,
} from '@/lib/editor-access';
import { formatAuditDate, formatDate, TEMPLATE_URL } from '@/lib/format';
import {
  ACCESS_LEVEL_META,
  PERMISSION_MODULES,
  PERMISSION_MODULE_IDS,
  defaultModulesForAccessLevel,
  normalizeAccessLevel,
  normalizeModulePermissions,
  summarizeModulePermissions,
  type AccessLevel,
  type ModulePermissionLevel,
  type ModulePermissions,
  type PermissionModuleId,
  type PermissionProfile,
} from '@/lib/permissions';
import {
  COVER_FOCAL_POINTS,
  DEFAULT_HERO_EYEBROW,
  DEFAULT_HERO_SUBTITLE,
  SUBCONTRACTOR_DISCIPLINES,
  SUBCONTRACTOR_STATUSES,
  parseProjectProfileJson,
  serializeProjectProfileJson,
  type CoverFocalPoint,
  type ProjectProfile,
  type ProjectSubcontractor,
  type SubcontractorDiscipline,
  type SubcontractorStatus,
} from '@/lib/project-profile';
import type {
  DisciplineRoleAssignment,
  RoleLockConfig,
} from '@/lib/role-access';
import type { ApprovalRoleId } from '@/lib/room-handover';
import type { AiTriageRunRecord, ChatChannel } from '@/lib/site-chat';
import {
  dispatchSiteWebhookNotification,
  loadWebhookConfig,
  saveWebhookConfig,
  type WebhookNotificationConfig,
} from '@/lib/site-ops';
import type { LiveAllowedEditor } from '@/lib/supabase-live';
import { cn } from '@/lib/utils';

export type AdminTab =
  | 'identity'
  | 'subcontractors'
  | 'team'
  | 'permissions'
  | 'ai-chat'
  | 'settings';

type DisciplineOptionValue = '' | ApprovalRoleId | 'admin';

const DISCIPLINE_OPTIONS: ReadonlyArray<{
  value: DisciplineOptionValue;
  label: string;
}> = [
  { value: '', label: 'Otomatik / Serbest' },
  { value: 'client', label: 'İşveren' },
  { value: 'project_manager', label: 'Proje Müdürü' },
  { value: 'site_coordinator', label: 'Saha Koordinatörü' },
  { value: 'mechanical_coordinator', label: 'Mekanik Koordinatör' },
  { value: 'admin', label: 'Tüm Disiplinler (Yönetici)' },
];

const DISCIPLINE_LABELS: Record<ApprovalRoleId | 'admin', string> = {
  client: 'İşveren',
  project_manager: 'Proje Müdürü',
  site_coordinator: 'Saha Koordinatörü',
  mechanical_coordinator: 'Mekanik Koordinatör',
  admin: 'Tüm Disiplinler (Yönetici)',
};

const SUB_STATUS_STYLES: Record<SubcontractorStatus, string> = {
  Aktif: 'border-[#b9dbc9] bg-[#ecf8f2] text-[#1f5c4a]',
  İhalede: 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
  Tamamlandı: 'border-[#bfd6ea] bg-[#eef6fc] text-[#1f527d]',
  Askıda: 'border-[#efc4b8] bg-[#fff1ed] text-[#9e3322]',
};

const DEMO_TEAM_MEMBERS: readonly LiveAllowedEditor[] = [
  {
    email: 'proje.muduru@example.com',
    label: 'Proje Müdürü',
    isAdmin: true,
    roleKey: 'proje_muduru',
    roleTitle: 'Proje Müdürü',
    disciplineRole: 'project_manager',
    accessLevel: 'admin',
    permissionProfileId: 'admin',
    modulePermissions: defaultModulesForAccessLevel('admin'),
    companyName: '',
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
    permissionProfileId: 'editor',
    modulePermissions: defaultModulesForAccessLevel('editor'),
    companyName: '',
    createdAt: '2026-09-02T09:00:00Z',
  },
  {
    email: 'mekanik@example.com',
    label: 'Mekanik Alt Yüklenici Sorumlusu',
    isAdmin: false,
    roleKey: 'alt_yuklenici',
    roleTitle: 'Alt Yüklenici / Taşeron Sorumlusu',
    disciplineRole: 'mechanical_coordinator',
    accessLevel: 'subcontractor',
    permissionProfileId: 'subcontractor',
    modulePermissions: defaultModulesForAccessLevel('subcontractor'),
    companyName: 'Örnek Mekanik Taşeron A.Ş.',
    createdAt: '2026-09-02T09:15:00Z',
  },
  {
    email: 'isveren@example.com',
    label: 'İşveren Temsilcisi',
    isAdmin: false,
    roleKey: 'izleyici',
    roleTitle: 'İzleyici / Danışman (Salt Okunur)',
    disciplineRole: null,
    accessLevel: 'viewer',
    permissionProfileId: 'viewer',
    modulePermissions: defaultModulesForAccessLevel('viewer'),
    companyName: 'Örnek İşveren A.Ş.',
    createdAt: '2026-09-03T10:00:00Z',
  },
];

function getRoleBadgeClass(roleKey: string): string {
  switch (roleKey) {
    case 'isveren':
      return 'border-[#e7c582] bg-[#fff5df] text-[#875814]';
    case 'proje_muduru':
      return 'border-[#a9d6c9] bg-[#e7f5ef] text-[#1f5c4a]';
    case 'saha_koordinatoru':
    case 'saha_gorevlisi':
      return 'border-[#bfe0d4] bg-[#eef8f4] text-[#215c4a]';
    case 'mekanik_koordinator':
      return 'border-[#bfd3e4] bg-[#eef5fb] text-[#244f75]';
    case 'elektrik_koordinatoru':
      return 'border-[#ecc8a2] bg-[#fff4e8] text-[#8f4c15]';
    case 'mimari_koordinator':
      return 'border-[#d5cbe8] bg-[#f4f0fb] text-[#4e387a]';
    case 'kalite_isg':
      return 'border-[#ecc3bc] bg-[#fff2ef] text-[#8f3325]';
    case 'tedarik_ihale':
      return 'border-[#cad9b8] bg-[#f4f9ee] text-[#3d5b24]';
    case 'alt_yuklenici':
      return 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]';
    case 'izleyici':
      return 'border-[#bfd6ea] bg-[#eef6fc] text-[#1f527d]';
    default:
      return 'border-[#d4dfda] bg-[#f4f7f6] text-[#38524b]';
  }
}

function makeSubcontractorId(): string {
  return `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function ProjectAdminView({
  activeTab,
  onTabChange,
  profile,
  stats,
  isLive,
  isAdmin,
  canEdit,
  supabaseConfigured,
  driveBridgeConfigured,
  currentUserEmail,
  myRoleTitle,
  allowedEditors,
  editorsLoading,
  permissionProfiles,
  roleLockConfig,
  dailyWebhookConfig,
  clientExecutiveMode,
  sidebarCollapsed,
  isOnline,
  offlineQueueCount,
  syncingOffline,
  archiveBusy,
  onSaveProfile,
  onSavePermissionProfiles,
  onSyncPermissionProfileMembers,
  onRefreshEditors,
  onAddEditor,
  onUpdateEditorRole,
  onToggleAdmin,
  onRemoveEditor,
  onSaveRoleLockConfig,
  onSaveDailyWebhookConfig,
  onSendDailyWebhookNow,
  onToggleClientExecutiveMode,
  onToggleSidebarCollapsed,
  onTriggerPlanUpload,
  onOpenBimImport,
  onExportExecutiveWorkbook,
  onOpenHistory,
  onSyncOfflineQueue,
  onArchiveKanbanToDrive,
  onArchiveDocumentsToDrive,
  onResetDemo,
  aiChatConfig,
  chatChannels,
  aiTriageRuns,
  chatTableReady,
  supabaseAccessToken,
  defaultPushFunctionUrl,
  onSaveAiChatConfig,
  onSaveChatChannel,
  onOpenChat,
  onSendTestPush,
}: {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  profile: ProjectProfile;
  stats: {
    taskCount: number;
    roomCount: number;
    drawingCount: number;
    openKanbanCount: number;
    procurementCount: number;
    reportCount: number;
    overallProgress: number;
  };
  isLive: boolean;
  isAdmin: boolean;
  canEdit: boolean;
  supabaseConfigured: boolean;
  driveBridgeConfigured: boolean;
  currentUserEmail: string;
  myRoleTitle?: string;
  allowedEditors: LiveAllowedEditor[];
  editorsLoading: boolean;
  permissionProfiles: PermissionProfile[];
  roleLockConfig: RoleLockConfig;
  dailyWebhookConfig: DailyWebhookConfig;
  clientExecutiveMode: boolean;
  sidebarCollapsed: boolean;
  isOnline: boolean;
  offlineQueueCount: number;
  syncingOffline: boolean;
  archiveBusy: boolean;
  onSaveProfile: (next: ProjectProfile) => Promise<void> | void;
  onSavePermissionProfiles: (
    next: PermissionProfile[],
  ) => Promise<void> | void;
  onSyncPermissionProfileMembers?: (
    profile: PermissionProfile,
  ) => Promise<{ updatedCount: number }>;
  onRefreshEditors?: () => Promise<void>;
  onAddEditor: (input: {
    email: string;
    label: string;
    isAdmin: boolean;
    roleKey: string;
    roleTitle: string;
    disciplineRole: ApprovalRoleId | 'admin' | null;
    accessLevel?: AccessLevel;
    permissionProfileId?: string;
    modulePermissions?: ModulePermissions | null;
    companyName?: string;
  }) => Promise<void>;
  onUpdateEditorRole: (
    email: string,
    patch: {
      label: string;
      isAdmin?: boolean;
      roleKey: string;
      roleTitle: string;
      disciplineRole: ApprovalRoleId | 'admin' | null;
      accessLevel?: AccessLevel;
      permissionProfileId?: string;
      modulePermissions?: ModulePermissions | null;
      companyName?: string;
    },
  ) => Promise<void>;
  onToggleAdmin: (editor: LiveAllowedEditor) => Promise<void>;
  onRemoveEditor: (editor: LiveAllowedEditor) => Promise<void>;
  onSaveRoleLockConfig: (next: RoleLockConfig) => Promise<void> | void;
  onSaveDailyWebhookConfig: (next: DailyWebhookConfig) => Promise<void> | void;
  onSendDailyWebhookNow: (
    urlOverride?: string,
  ) => Promise<{ ok: boolean; message: string }>;
  onToggleClientExecutiveMode: (next: boolean) => void;
  onToggleSidebarCollapsed: (next: boolean) => void;
  onTriggerPlanUpload: () => void;
  onOpenBimImport?: () => void;
  onExportExecutiveWorkbook: () => void;
  onOpenHistory?: () => void;
  onSyncOfflineQueue?: () => void;
  onArchiveKanbanToDrive?: () => void;
  onArchiveDocumentsToDrive?: () => void;
  onResetDemo?: () => void;
  aiChatConfig: AiChatSharedConfig;
  chatChannels: ChatChannel[];
  aiTriageRuns: AiTriageRunRecord[];
  chatTableReady: boolean;
  supabaseAccessToken?: string | null;
  defaultPushFunctionUrl?: string;
  onSaveAiChatConfig: (next: AiChatSharedConfig) => Promise<void>;
  onSaveChatChannel: (
    channel: Omit<ChatChannel, 'id'> & { id?: string },
  ) => Promise<void>;
  onOpenChat: () => void;
  onSendTestPush?: (
    functionUrlOverride?: string,
  ) => Promise<{ ok: boolean; message: string }>;
}) {
  // Auto-load allowed editors when switching to Team or Permissions tab in live admin mode
  const editorsRequestedRef = useRef(false);
  useEffect(() => {
    if (
      (activeTab === 'team' || activeTab === 'permissions') &&
      isLive &&
      isAdmin &&
      onRefreshEditors &&
      !editorsRequestedRef.current
    ) {
      editorsRequestedRef.current = true;
      void onRefreshEditors();
    }
  }, [activeTab, isLive, isAdmin, onRefreshEditors]);

  // -------------------------------------------------------------------------
  // Tab 1: Identity / Künye editing state
  // -------------------------------------------------------------------------
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [draftProfile, setDraftProfile] = useState<ProjectProfile>(profile);
  const [identitySaving, setIdentitySaving] = useState(false);
  const [identityFeedback, setIdentityFeedback] = useState<string | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const profileJsonInputRef = useRef<HTMLInputElement>(null);

  async function handleSaveIdentity(event: SyntheticEvent) {
    event.preventDefault();
    if (!canEdit) return;
    setIdentitySaving(true);
    setIdentityFeedback(null);
    try {
      const next: ProjectProfile = {
        ...draftProfile,
        projectName: draftProfile.projectName.trim() || profile.projectName,
        projectCode: draftProfile.projectCode.trim() || profile.projectCode,
        updatedAt: new Date().toISOString(),
      };
      await onSaveProfile(next);
      setEditingIdentity(false);
      setIdentityFeedback('Proje künyesi kaydedildi.');
    } catch (error) {
      setIdentityFeedback(
        error instanceof Error ? error.message : 'Künye kaydedilemedi.',
      );
    } finally {
      setIdentitySaving(false);
    }
  }

  async function handleCoverUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setCoverBusy(true);
    setIdentityFeedback(null);
    try {
      const compressed = await compressProjectCoverImage(file);
      if (editingIdentity) {
        setDraftProfile((cur) => ({ ...cur, coverImageUrl: compressed }));
      } else if (canEdit) {
        await onSaveProfile({
          ...profile,
          coverImageUrl: compressed,
          updatedAt: new Date().toISOString(),
        });
        setIdentityFeedback('Proje kapak görseli güncellendi.');
      }
    } catch (error) {
      setIdentityFeedback(
        error instanceof Error ? error.message : 'Görsel yüklenemedi.',
      );
    } finally {
      setCoverBusy(false);
    }
  }

  function handleExportProfileJson() {
    const json = serializeProjectProfileJson(profile);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    anchor.href = url;
    anchor.download = `proje-kunyesi-${(profile.projectCode || DEFAULT_PROJECT_CODE).toLowerCase()}-${dateStamp}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportProfileJson(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !canEdit) return;
    setIdentityFeedback(null);
    try {
      const text = await file.text();
      const parsed = parseProjectProfileJson(text, profile);
      if (parsed.errors.length > 0 || !parsed.profile) {
        setIdentityFeedback(parsed.errors[0] || 'Künye dosyası okunamadı.');
        return;
      }
      await onSaveProfile(parsed.profile);
      setDraftProfile(parsed.profile);
      setIdentityFeedback(
        `Proje künyesi ve ${parsed.profile.subcontractors.length} alt yüklenici kaydı içe aktarıldı.`,
      );
    } catch (error) {
      setIdentityFeedback(
        error instanceof Error ? error.message : 'Künye dosyası aktarılamadı.',
      );
    }
  }

  // -------------------------------------------------------------------------
  // Tab 2: Subcontractors state
  // -------------------------------------------------------------------------
  const [subQuery, setSubQuery] = useState('');
  const [subDisciplineFilter, setSubDisciplineFilter] = useState<string>('Tümü');
  const [subFormOpen, setSubFormOpen] = useState(false);
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [subCompany, setSubCompany] = useState('');
  const [subDiscipline, setSubDiscipline] =
    useState<SubcontractorDiscipline>('Mekanik & HVAC');
  const [subContact, setSubContact] = useState('');
  const [subPhone, setSubPhone] = useState('');
  const [subEmail, setSubEmail] = useState('');
  const [subScope, setSubScope] = useState('');
  const [subStatus, setSubStatus] = useState<SubcontractorStatus>('Aktif');
  const [subContractNote, setSubContractNote] = useState('');
  const [subFeedback, setSubFeedback] = useState<string | null>(null);
  const [subSaving, setSubSaving] = useState(false);

  const filteredSubcontractors = useMemo(() => {
    const q = subQuery.trim().toLocaleLowerCase('tr-TR');
    return profile.subcontractors.filter((sub) => {
      if (
        subDisciplineFilter !== 'Tümü' &&
        sub.discipline !== subDisciplineFilter
      ) {
        return false;
      }
      if (!q) return true;
      return `${sub.companyName} ${sub.discipline} ${sub.contactName} ${sub.scopeSummary} ${sub.phone} ${sub.email}`
        .toLocaleLowerCase('tr-TR')
        .includes(q);
    });
  }, [profile.subcontractors, subQuery, subDisciplineFilter]);

  function openNewSubForm() {
    setEditingSubId(null);
    setSubCompany('');
    setSubDiscipline('Mekanik & HVAC');
    setSubContact('');
    setSubPhone('');
    setSubEmail('');
    setSubScope('');
    setSubStatus('Aktif');
    setSubContractNote('');
    setSubFeedback(null);
    setSubFormOpen(true);
  }

  function openEditSubForm(sub: ProjectSubcontractor) {
    setEditingSubId(sub.id);
    setSubCompany(sub.companyName);
    setSubDiscipline(sub.discipline);
    setSubContact(sub.contactName);
    setSubPhone(sub.phone);
    setSubEmail(sub.email);
    setSubScope(sub.scopeSummary);
    setSubStatus(sub.status);
    setSubContractNote(sub.contractNote ?? '');
    setSubFeedback(null);
    setSubFormOpen(true);
  }

  async function handleSaveSubcontractor(event: SyntheticEvent) {
    event.preventDefault();
    if (!canEdit) return;
    if (!subCompany.trim()) {
      setSubFeedback('Firma adı zorunludur.');
      return;
    }
    setSubSaving(true);
    setSubFeedback(null);
    try {
      const nextEntry: ProjectSubcontractor = {
        id: editingSubId ?? makeSubcontractorId(),
        companyName: subCompany.trim(),
        discipline: subDiscipline,
        contactName: subContact.trim(),
        phone: subPhone.trim(),
        email: subEmail.trim(),
        scopeSummary: subScope.trim(),
        status: subStatus,
        ...(subContractNote.trim()
          ? { contractNote: subContractNote.trim() }
          : {}),
      };
      const nextList = editingSubId
        ? profile.subcontractors.map((item) =>
            item.id === editingSubId ? nextEntry : item,
          )
        : [...profile.subcontractors, nextEntry];
      await onSaveProfile({
        ...profile,
        subcontractors: nextList,
        updatedAt: new Date().toISOString(),
      });
      setSubFormOpen(false);
      setEditingSubId(null);
      setSubFeedback(
        editingSubId
          ? `${nextEntry.companyName} güncellendi.`
          : `${nextEntry.companyName} alt yüklenici listesine eklendi.`,
      );
    } catch (error) {
      setSubFeedback(
        error instanceof Error ? error.message : 'Alt yüklenici kaydedilemedi.',
      );
    } finally {
      setSubSaving(false);
    }
  }

  async function handleDeleteSubcontractor(sub: ProjectSubcontractor) {
    if (!canEdit) return;
    setSubSaving(true);
    setSubFeedback(null);
    try {
      await onSaveProfile({
        ...profile,
        subcontractors: profile.subcontractors.filter(
          (item) => item.id !== sub.id,
        ),
        updatedAt: new Date().toISOString(),
      });
      setSubFeedback(`${sub.companyName} listeden kaldırıldı.`);
    } catch (error) {
      setSubFeedback(
        error instanceof Error ? error.message : 'Alt yüklenici kaldırılamadı.',
      );
    } finally {
      setSubSaving(false);
    }
  }

  // -------------------------------------------------------------------------
  // Tab 3: Team & Role Assignment + 4-Discipline Role Lock
  // -------------------------------------------------------------------------
  const defaultAddRole = resolveEditorRole('saha_gorevlisi');
  const [demoTeam, setDemoTeam] = useState<LiveAllowedEditor[]>(() => [
    ...DEMO_TEAM_MEMBERS,
  ]);
  const activeTeamList = isLive ? allowedEditors : demoTeam;
  const canManageTeam = isLive ? isAdmin : canEdit;
  const profileById = useMemo(
    () => new Map(permissionProfiles.map((p) => [p.id, p])),
    [permissionProfiles],
  );

  const [newEmail, setNewEmail] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newRoleKey, setNewRoleKey] =
    useState<PredefinedEditorRoleKey>('saha_gorevlisi');
  const [newCustomRoleTitle, setNewCustomRoleTitle] = useState('');
  const [newDisciplineRole, setNewDisciplineRole] =
    useState<DisciplineOptionValue>(defaultAddRole.defaultDisciplineRole ?? '');
  const [newProfileId, setNewProfileId] = useState<string>('editor');
  const [newCompanyName, setNewCompanyName] = useState('');

  const [editingMemberEmail, setEditingMemberEmail] = useState<string | null>(
    null,
  );
  const [editLabel, setEditLabel] = useState('');
  const [editRoleKey, setEditRoleKey] =
    useState<PredefinedEditorRoleKey>('saha_gorevlisi');
  const [editCustomTitle, setEditCustomTitle] = useState('');
  const [editDisciplineRole, setEditDisciplineRole] =
    useState<DisciplineOptionValue>('');
  const [editProfileId, setEditProfileId] = useState<string>('editor');
  const [editCompanyName, setEditCompanyName] = useState('');
  const [editCustomOverride, setEditCustomOverride] = useState(false);
  const [editModuleOverrides, setEditModuleOverrides] =
    useState<ModulePermissions>(() => defaultModulesForAccessLevel('editor'));

  const [teamBusy, setTeamBusy] = useState(false);
  const [teamBusyEmail, setTeamBusyEmail] = useState<string | null>(null);
  const [teamFeedback, setTeamFeedback] = useState<string | null>(null);
  const [teamError, setTeamError] = useState<string | null>(null);

  // Direct Role Lock assignment quick-add
  const [lockEmail, setLockEmail] = useState('');
  const [lockLabel, setLockLabel] = useState('');
  const [lockRole, setLockRole] = useState<ApprovalRoleId | 'admin'>(
    'site_coordinator',
  );
  const [lockSaving, setLockSaving] = useState(false);

  const sortedTeam = useMemo(
    () =>
      [...activeTeamList].sort((a, b) => {
        if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
        return a.email.localeCompare(b.email, 'tr');
      }),
    [activeTeamList],
  );

  const selectedNewProfile =
    profileById.get(newProfileId) ?? profileById.get('editor');
  const newIsAdmin = selectedNewProfile?.baseLevel === 'admin';
  const newIsViewer = selectedNewProfile?.baseLevel === 'viewer';

  const selectedEditProfile =
    profileById.get(editProfileId) ?? profileById.get('editor');
  const editIsAdmin = selectedEditProfile?.baseLevel === 'admin';
  const editIsViewer = selectedEditProfile?.baseLevel === 'viewer';

  function handleSelectNewRole(roleKey: PredefinedEditorRoleKey) {
    setNewRoleKey(roleKey);
    const preset = resolveEditorRole(roleKey);
    if (roleKey !== 'diger') {
      setNewDisciplineRole(preset.defaultDisciplineRole ?? '');
      if (preset.defaultAccessLevel === 'subcontractor') {
        setNewProfileId('subcontractor');
      } else if (preset.defaultAccessLevel === 'viewer') {
        setNewProfileId('viewer');
        setNewDisciplineRole('');
      } else if (newProfileId === 'viewer' || newProfileId === 'subcontractor') {
        setNewProfileId('editor');
      }
    }
  }

  function handleSelectNewProfile(nextId: string) {
    setNewProfileId(nextId);
    const chosen = profileById.get(nextId);
    if (chosen?.baseLevel === 'viewer') {
      setNewDisciplineRole('');
    }
  }

  async function handleSubmitNewMember(event: SyntheticEvent) {
    event.preventDefault();
    if (!canManageTeam) return;
    const normalized = normalizeEditorEmail(newEmail);
    if (!isValidEditorEmail(normalized)) {
      setTeamError('Geçerli bir e-posta adresi girin.');
      return;
    }
    const preset = resolveEditorRole(newRoleKey, newCustomRoleTitle);
    const resolvedTitle =
      newRoleKey === 'diger'
        ? newCustomRoleTitle.trim() || 'Saha Görevlisi'
        : preset.roleTitle;
    const chosenProfile = profileById.get(newProfileId);
    const nextIsAdmin = chosenProfile?.baseLevel === 'admin';
    const nextAccessLevel: AccessLevel = nextIsAdmin
      ? 'admin'
      : chosenProfile?.baseLevel ?? 'editor';
    const nextModules = nextIsAdmin
      ? defaultModulesForAccessLevel('admin')
      : normalizeModulePermissions(chosenProfile?.modules, nextAccessLevel);
    const resolvedDiscipline: ApprovalRoleId | 'admin' | null = nextIsAdmin
      ? newDisciplineRole || 'admin'
      : nextAccessLevel === 'viewer'
        ? null
        : newDisciplineRole || null;
    const cleanCompany = newCompanyName.trim();

    setTeamError(null);
    setTeamFeedback(null);
    setTeamBusy(true);
    try {
      if (isLive) {
        await onAddEditor({
          email: normalized,
          label: newLabel.trim(),
          isAdmin: nextIsAdmin,
          roleKey: newRoleKey,
          roleTitle: resolvedTitle,
          disciplineRole: resolvedDiscipline,
          accessLevel: nextAccessLevel,
          permissionProfileId: nextIsAdmin ? 'admin' : newProfileId,
          modulePermissions: nextIsAdmin ? null : nextModules,
          companyName: cleanCompany,
        });
      } else {
        const entry: LiveAllowedEditor = {
          email: normalized,
          label: newLabel.trim() || resolvedTitle,
          isAdmin: nextIsAdmin,
          roleKey: newRoleKey,
          roleTitle: resolvedTitle,
          disciplineRole: resolvedDiscipline,
          accessLevel: nextAccessLevel,
          permissionProfileId: nextIsAdmin ? 'admin' : newProfileId,
          modulePermissions: nextModules,
          companyName: cleanCompany,
          createdAt: new Date().toISOString(),
        };
        setDemoTeam((cur) => [
          ...cur.filter((item) => normalizeEditorEmail(item.email) !== normalized),
          entry,
        ]);
        if (resolvedDiscipline) {
          const nextAssignments: DisciplineRoleAssignment[] = [
            ...roleLockConfig.assignments.filter(
              (a) => normalizeEditorEmail(a.email) !== normalized,
            ),
            {
              email: normalized,
              role: resolvedDiscipline,
              label: entry.label || resolvedTitle,
            },
          ];
          await onSaveRoleLockConfig({
            ...roleLockConfig,
            assignments: nextAssignments,
          });
        }
      }
      setNewEmail('');
      setNewLabel('');
      setNewRoleKey('saha_gorevlisi');
      setNewCustomRoleTitle('');
      setNewDisciplineRole(defaultAddRole.defaultDisciplineRole ?? '');
      setNewProfileId('editor');
      setNewCompanyName('');
      setTeamFeedback(
        `${normalized} (${chosenProfile?.name ?? ACCESS_LEVEL_META[nextAccessLevel].shortLabel}) ekibe eklendi.`,
      );
    } catch (error) {
      setTeamError(
        error instanceof Error ? error.message : 'Ekip üyesi eklenemedi.',
      );
    } finally {
      setTeamBusy(false);
    }
  }

  function startEditingMember(editor: LiveAllowedEditor) {
    const inferred = inferRoleKeyFromTitle(editor.roleKey, editor.roleTitle);
    const accessLevel = normalizeAccessLevel(editor.accessLevel, editor.isAdmin);
    const assignedProfileId = editor.isAdmin
      ? 'admin'
      : editor.permissionProfileId && profileById.has(editor.permissionProfileId)
        ? editor.permissionProfileId
        : accessLevel;
    const assignedProfile = profileById.get(assignedProfileId);
    const effectiveModules = normalizeModulePermissions(
      editor.modulePermissions ?? assignedProfile?.modules,
      accessLevel,
    );
    const hasOverride =
      !editor.isAdmin &&
      Boolean(assignedProfile) &&
      PERMISSION_MODULE_IDS.some(
        (id) => effectiveModules[id] !== assignedProfile?.modules[id],
      );

    setEditingMemberEmail(editor.email);
    setEditLabel(editor.label);
    setEditRoleKey(inferred);
    setEditCustomTitle(inferred === 'diger' ? editor.roleTitle : '');
    setEditDisciplineRole(
      accessLevel === 'viewer' ? '' : (editor.disciplineRole ?? ''),
    );
    setEditProfileId(assignedProfileId);
    setEditCompanyName(editor.companyName ?? '');
    setEditCustomOverride(hasOverride);
    setEditModuleOverrides(effectiveModules);
    setTeamError(null);
    setTeamFeedback(null);
  }

  function handleEditProfileChange(nextId: string) {
    setEditProfileId(nextId);
    const chosen = profileById.get(nextId);
    if (chosen) {
      setEditModuleOverrides({ ...chosen.modules });
      if (chosen.baseLevel === 'viewer') {
        setEditDisciplineRole('');
      }
      if (chosen.baseLevel === 'admin') {
        setEditCustomOverride(false);
      }
    }
  }

  function handleEditOverrideModule(
    moduleId: PermissionModuleId,
    level: ModulePermissionLevel,
  ) {
    const baseLevel = selectedEditProfile?.baseLevel ?? 'editor';
    if (baseLevel === 'admin') return;
    if (baseLevel === 'viewer' && level === 'edit') return;
    const modMeta = PERMISSION_MODULES.find((m) => m.id === moduleId);
    if (modMeta && !modMeta.allowEdit && level === 'edit') return;
    setEditModuleOverrides((prev) => ({ ...prev, [moduleId]: level }));
  }

  async function saveEditingMember(editor: LiveAllowedEditor) {
    if (!canManageTeam) return;
    const preset = resolveEditorRole(editRoleKey, editCustomTitle);
    const resolvedTitle =
      editRoleKey === 'diger'
        ? editCustomTitle.trim() || 'Saha Görevlisi'
        : preset.roleTitle;
    const chosenProfile = profileById.get(editProfileId);
    const nextIsAdmin = chosenProfile?.baseLevel === 'admin';

    if (editor.isAdmin && !nextIsAdmin && isLive) {
      const check = canMutateEditorEntry(
        activeTeamList,
        editor.email,
        currentUserEmail,
        'demote',
      );
      if (!check.allowed) {
        setTeamError(check.reason ?? 'Bu yönetici yetkisi düşürülemez.');
        return;
      }
    }

    const nextAccessLevel: AccessLevel = nextIsAdmin
      ? 'admin'
      : chosenProfile?.baseLevel ?? 'editor';
    const nextModules = nextIsAdmin
      ? defaultModulesForAccessLevel('admin')
      : normalizeModulePermissions(
          editCustomOverride ? editModuleOverrides : chosenProfile?.modules,
          nextAccessLevel,
        );
    const resolvedDiscipline: ApprovalRoleId | 'admin' | null =
      nextAccessLevel === 'viewer' ? null : editDisciplineRole || null;
    const cleanCompany = editCompanyName.trim();

    setTeamError(null);
    setTeamFeedback(null);
    setTeamBusyEmail(editor.email);
    try {
      if (isLive) {
        await onUpdateEditorRole(editor.email, {
          label: editLabel.trim(),
          isAdmin: nextIsAdmin,
          roleKey: editRoleKey,
          roleTitle: resolvedTitle,
          disciplineRole: resolvedDiscipline,
          accessLevel: nextAccessLevel,
          permissionProfileId: nextIsAdmin ? 'admin' : editProfileId,
          modulePermissions: nextIsAdmin ? null : nextModules,
          companyName: cleanCompany,
        });
      } else {
        setDemoTeam((cur) =>
          cur.map((item) =>
            item.email === editor.email
              ? {
                  ...item,
                  label: editLabel.trim(),
                  isAdmin: nextIsAdmin,
                  roleKey: editRoleKey,
                  roleTitle: resolvedTitle,
                  disciplineRole: resolvedDiscipline,
                  accessLevel: nextAccessLevel,
                  permissionProfileId: nextIsAdmin ? 'admin' : editProfileId,
                  modulePermissions: nextModules,
                  companyName: cleanCompany,
                }
              : item,
          ),
        );
      }
      setEditingMemberEmail(null);
      setTeamFeedback(
        `${editor.email} (${chosenProfile?.name ?? ACCESS_LEVEL_META[nextAccessLevel].shortLabel}) güncellendi.`,
      );
    } catch (error) {
      setTeamError(
        error instanceof Error ? error.message : 'Görev güncellenemedi.',
      );
    } finally {
      setTeamBusyEmail(null);
    }
  }

  async function handleMemberToggleAdmin(editor: LiveAllowedEditor) {
    if (!canManageTeam) return;
    setTeamError(null);
    setTeamFeedback(null);
    setTeamBusyEmail(editor.email);
    try {
      if (isLive) {
        await onToggleAdmin(editor);
      } else {
        setDemoTeam((cur) =>
          cur.map((item) => {
            if (item.email !== editor.email) return item;
            const nextAdmin = !item.isAdmin;
            const nextLevel: AccessLevel = nextAdmin ? 'admin' : 'editor';
            return {
              ...item,
              isAdmin: nextAdmin,
              accessLevel: nextLevel,
              permissionProfileId: nextLevel,
              modulePermissions: defaultModulesForAccessLevel(nextLevel),
            };
          }),
        );
      }
    } catch (error) {
      setTeamError(
        error instanceof Error ? error.message : 'Yönetici yetkisi güncellenemedi.',
      );
    } finally {
      setTeamBusyEmail(null);
    }
  }

  async function handleMemberRemove(editor: LiveAllowedEditor) {
    if (!canManageTeam) return;
    setTeamError(null);
    setTeamFeedback(null);
    setTeamBusyEmail(editor.email);
    try {
      if (isLive) {
        await onRemoveEditor(editor);
      } else {
        setDemoTeam((cur) => cur.filter((item) => item.email !== editor.email));
      }
      setTeamFeedback(`${editor.email} ekipten çıkarıldı.`);
    } catch (error) {
      setTeamError(
        error instanceof Error ? error.message : 'Ekip üyesi çıkarılamadı.',
      );
    } finally {
      setTeamBusyEmail(null);
    }
  }

  async function handleSyncProfileMembers(
    profileItem: PermissionProfile,
  ): Promise<{ updatedCount: number }> {
    if (isLive && onSyncPermissionProfileMembers) {
      return onSyncPermissionProfileMembers(profileItem);
    }
    let updatedCount = 0;
    setDemoTeam((cur) =>
      cur.map((member) => {
        if (member.isAdmin) return member;
        const pid =
          member.permissionProfileId ||
          normalizeAccessLevel(member.accessLevel, false);
        if (pid !== profileItem.id) return member;
        updatedCount += 1;
        return {
          ...member,
          accessLevel: profileItem.baseLevel,
          modulePermissions: normalizeModulePermissions(
            profileItem.modules,
            profileItem.baseLevel,
          ),
          disciplineRole:
            profileItem.baseLevel === 'viewer' ? null : member.disciplineRole,
        };
      }),
    );
    return { updatedCount };
  }

  function handleJumpToTeamMember(email: string) {
    const target = activeTeamList.find(
      (item) => normalizeEditorEmail(item.email) === normalizeEditorEmail(email),
    );
    if (target) {
      startEditingMember(target);
    }
    onTabChange('team');
  }

  async function handleToggleRoleLock(enforced: boolean) {
    if (!canEdit) return;
    setLockSaving(true);
    try {
      await onSaveRoleLockConfig({ ...roleLockConfig, enforced });
      setTeamFeedback(
        enforced
          ? '4-Disiplin imza kilidi etkinleştirildi.'
          : '4-Disiplin imza kilidi serbest moda alındı.',
      );
    } finally {
      setLockSaving(false);
    }
  }

  async function handleAddRoleLockAssignment(event: SyntheticEvent) {
    event.preventDefault();
    if (!canEdit) return;
    const clean = normalizeEditorEmail(lockEmail);
    if (!isValidEditorEmail(clean)) {
      setTeamError('Disiplin ataması için geçerli bir e-posta girin.');
      return;
    }
    setLockSaving(true);
    setTeamError(null);
    try {
      const nextAssignments: DisciplineRoleAssignment[] = [
        ...roleLockConfig.assignments.filter(
          (entry) => normalizeEditorEmail(entry.email) !== clean,
        ),
        {
          email: clean,
          role: lockRole,
          ...(lockLabel.trim() ? { label: lockLabel.trim() } : {}),
        },
      ];
      await onSaveRoleLockConfig({
        ...roleLockConfig,
        assignments: nextAssignments,
      });
      setLockEmail('');
      setLockLabel('');
      setTeamFeedback(`${clean} → ${DISCIPLINE_LABELS[lockRole]} olarak atandı.`);
    } finally {
      setLockSaving(false);
    }
  }

  async function handleRemoveRoleLockAssignment(email: string) {
    if (!canEdit) return;
    setLockSaving(true);
    try {
      await onSaveRoleLockConfig({
        ...roleLockConfig,
        assignments: roleLockConfig.assignments.filter(
          (entry) =>
            normalizeEditorEmail(entry.email) !== normalizeEditorEmail(email),
        ),
      });
    } finally {
      setLockSaving(false);
    }
  }

  // -------------------------------------------------------------------------
  // Tab 4: Unified Portal Settings, Webhooks & Integrations
  // -------------------------------------------------------------------------
  const [dailyWebhookOverride, setDailyWebhookOverride] =
    useState<DailyWebhookConfig | null>(null);
  const dailyWebhookDraft = dailyWebhookOverride ?? dailyWebhookConfig;
  const setDailyWebhookDraft = (
    updater: (cur: DailyWebhookConfig) => DailyWebhookConfig,
  ) => {
    setDailyWebhookOverride((cur) => updater(cur ?? dailyWebhookConfig));
  };
  const [dailyWebhookBusy, setDailyWebhookBusy] = useState(false);
  const [dailyWebhookMessage, setDailyWebhookMessage] = useState<string | null>(
    null,
  );

  const [siteWebhookDraft, setSiteWebhookDraft] =
    useState<WebhookNotificationConfig>(() => loadWebhookConfig());
  const [siteWebhookBusy, setSiteWebhookBusy] = useState(false);
  const [siteWebhookMessage, setSiteWebhookMessage] = useState<string | null>(
    null,
  );

  async function handleSaveDailyWebhook(event: SyntheticEvent) {
    event.preventDefault();
    if (!canEdit) return;
    setDailyWebhookBusy(true);
    setDailyWebhookMessage(null);
    try {
      const normalized = normalizeWebhookConfig(dailyWebhookDraft);
      await onSaveDailyWebhookConfig(normalized);
      setDailyWebhookOverride(null);
      setDailyWebhookMessage('Günlük özet webhook ayarları kaydedildi.');
    } catch (error) {
      setDailyWebhookMessage(
        error instanceof Error ? error.message : 'Webhook ayarları kaydedilemedi.',
      );
    } finally {
      setDailyWebhookBusy(false);
    }
  }

  async function handleTestDailyWebhook() {
    if (!dailyWebhookDraft.webhookUrl.trim()) {
      setDailyWebhookMessage('Önce geçerli bir Webhook URL girin.');
      return;
    }
    setDailyWebhookBusy(true);
    setDailyWebhookMessage(null);
    try {
      const result = await onSendDailyWebhookNow(dailyWebhookDraft.webhookUrl);
      setDailyWebhookMessage(result.message);
    } finally {
      setDailyWebhookBusy(false);
    }
  }

  function handleSaveSiteWebhook(event: SyntheticEvent) {
    event.preventDefault();
    saveWebhookConfig(siteWebhookDraft);
    setSiteWebhookMessage('Mahal çakışma/onay anlık webhook ayarları kaydedildi.');
  }

  async function handleTestSiteWebhook() {
    if (!siteWebhookDraft.webhookUrl.trim()) {
      setSiteWebhookMessage('Test için önce Webhook URL girin.');
      return;
    }
    setSiteWebhookBusy(true);
    setSiteWebhookMessage(null);
    try {
      const res = await dispatchSiteWebhookNotification(
        { ...siteWebhookDraft, enabled: true },
        {
          event: 'test',
          title: 'Webhook Bağlantı Testi',
          message: `${profile.projectName} yönetim ekranından anlık webhook testi gönderildi.`,
          entityCode: profile.projectCode,
        },
      );
      setSiteWebhookMessage(
        res.sent
          ? 'Anlık test bildirimi webhook adresine gönderildi.'
          : res.error || 'Webhook bildirimi gönderilemedi.',
      );
    } finally {
      setSiteWebhookBusy(false);
    }
  }

  const driveFolders = [
    { label: 'Ana Proje Klasörü', url: DRIVE_MANAGEMENT_ROOT_URL },
    { label: '01 · Mahal Fotoğrafları', url: DRIVE_ROOMS_ROOT_FOLDER_URL },
    { label: '02 · Kanban Saha Konuları', url: DRIVE_KANBAN_ROOT_FOLDER_URL },
    { label: '03 · Saha Raporları', url: DRIVE_REPORTS_ROOT_FOLDER_URL },
    { label: '04 · Belgeler & Revizyonlar', url: DRIVE_DOCUMENTS_ROOT_FOLDER_URL },
  ];

  const tabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof Building2;
    badge?: string | number;
  }> = [
    { id: 'identity', label: 'Proje & Şirket Künyesi', icon: Building2 },
    {
      id: 'subcontractors',
      label: 'Alt Yükleniciler',
      icon: HardHat,
      badge: profile.subcontractors.length,
    },
    {
      id: 'team',
      label: 'Ekip & Görevli Atama',
      icon: Users,
      badge: activeTeamList.length,
    },
    {
      id: 'permissions',
      label: 'İzin Profilleri',
      icon: Shield,
      badge: permissionProfiles.length,
    },
    {
      id: 'ai-chat',
      label: 'AI & Sohbet',
      icon: Sparkles,
      badge: chatChannels.filter((c) => !c.isArchived).length,
    },
    { id: 'settings', label: 'Portal Ayarları & Entegrasyon', icon: Settings2 },
  ];

  return (
    <div className="min-w-0 space-y-5">
      {/* Top Header & Tab Bar */}
      <div className="rounded-2xl border border-[#dce7e2] bg-white p-4 shadow-[0_8px_24px_rgba(24,53,46,0.04)] sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#9a6b2b]">
                PROJE KÜNYESİ &amp; YÖNETİM MERKEZİ
              </p>
              <Badge
                variant="outline"
                className="border-[#b9dbc9] bg-[#ecf8f2] text-[10px] font-bold text-[#1f5c4a]"
              >
                {profile.projectCode}
              </Badge>
              {isLive ? (
                <Badge
                  variant="outline"
                  className="border-[#c5ddd1] bg-[#f4faf7] text-[10px] font-bold text-[#24594a]"
                >
                  Supabase Canlı
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-[#edd29f] bg-[#fff7e4] text-[10px] font-bold text-[#8d5c16]"
                >
                  Yerel Demo Modu
                </Badge>
              )}
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-[-0.02em] text-[#18352e] sm:text-xl">
              {profile.projectName}
            </h2>
            <p className="mt-0.5 text-xs text-[#5d736c]">
              Şirket künyesi, alt yükleniciler, yetkili ekip &amp; görevli
              atamaları, disiplin kilidi ve tüm portal ayarları tek merkezde.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 border-[#d6e1dc] bg-white text-xs font-semibold text-[#355249]"
              onClick={handleExportProfileJson}
            >
              <Download className="h-3.5 w-3.5" />
              Künye JSON
            </Button>
            {onOpenBimImport ? (
              <Button
                type="button"
                size="sm"
                className="h-8 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                onClick={onOpenBimImport}
              >
                <FileJson className="h-3.5 w-3.5" />
                BIM Paketi İçe Aktar (.bim.json)
              </Button>
            ) : null}
            {canEdit ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 border-[#d6e1dc] bg-white text-xs font-semibold text-[#355249]"
                onClick={() => profileJsonInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                JSON İçe Aktar
              </Button>
            ) : null}
            <input
              ref={profileJsonInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => void handleImportProfileJson(e)}
            />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Yönetim ekranı sekmeleri"
          className="mt-4 flex flex-wrap gap-1.5 border-t border-[#ebf1ee] pt-3"
        >
          {tabs.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition',
                  active
                    ? 'border-[#236b58] bg-[#236b58] text-white shadow-xs'
                    : 'border-[#dce7e2] bg-[#f8fbf9] text-[#355249] hover:border-[#b7cfc5] hover:bg-[#eef6f2]',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
                {badge !== undefined ? (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums',
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#e3efe9] text-[#1f5c4a]',
                    )}
                  >
                    {badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: PROJE & ŞİRKET KÜNYESİ                                     */}
      {/* ================================================================= */}
      {activeTab === 'identity' ? (
        <div className="space-y-5">
          {identityFeedback ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#b9dbc9] bg-[#ecf8f2] px-4 py-2.5 text-xs font-semibold text-[#1f5c4a]">
              <span>{identityFeedback}</span>
              <button
                type="button"
                onClick={() => setIdentityFeedback(null)}
                className="text-[#236b58] hover:text-[#18352e]"
                aria-label="Mesajı kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Project Cover Visual + Live Summary Strip */}
          <div className="overflow-hidden rounded-2xl border border-[#dce7e2] bg-white shadow-[0_8px_24px_rgba(24,53,46,0.04)]">
            <div className="grid gap-0 lg:grid-cols-12">
              <div className="relative flex min-h-[210px] flex-col justify-between bg-gradient-to-br from-[#17382f] via-[#215143] to-[#2c6a58] p-5 text-white lg:col-span-5">
                {profile.coverImageUrl ? (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-cover"
                      style={{
                        backgroundImage: `url(${JSON.stringify(profile.coverImageUrl)})`,
                        backgroundPosition:
                          profile.coverFocalPoint === 'top'
                            ? 'center 18%'
                            : profile.coverFocalPoint === 'bottom'
                              ? 'center 82%'
                              : 'center center',
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#102922]/85 via-[#102922]/30 to-transparent" />
                  </>
                ) : null}
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] backdrop-blur-xs">
                    <Building2 className="h-3 w-3 text-[#f0d394]" />
                    {profile.projectCode}
                  </span>
                  {canEdit ? (
                    <button
                      type="button"
                      disabled={coverBusy}
                      onClick={() => coverInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-black/25 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs transition hover:bg-black/40"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {coverBusy
                        ? 'Yükleniyor…'
                        : profile.coverImageUrl
                          ? 'Görseli Değiştir'
                          : 'Kapak Görseli Ekle'}
                    </button>
                  ) : null}
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => void handleCoverUpload(e)}
                  />
                </div>
                <div className="relative z-10 mt-10">
                  <p className="text-[11px] font-semibold text-[#cde2da]">
                    {profile.location || 'Şantiye Lokasyonu'}
                  </p>
                  <h3 className="mt-1 text-lg font-bold leading-snug text-white">
                    {profile.projectName}
                  </h3>
                  {profile.coverCaption ? (
                    <p className="mt-1 text-[11px] text-[#dcebe5]">
                      {profile.coverCaption}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-col justify-between p-5 lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#8d6833]">
                        PROJE ÖZETİ &amp; CANLI METRİKLER
                      </p>
                      <p className="mt-1.5 text-xs leading-5 text-[#425c55]">
                        {profile.summary ||
                          'Proje özeti henüz girilmemiş. Sağdaki "Künyeyi Düzenle" düğmesiyle işveren, müellif, ruhsat ve şantiye bilgilerini ekleyebilirsiniz.'}
                      </p>
                    </div>
                    {canEdit && !editingIdentity ? (
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1a5243]"
                        onClick={() => {
                          setDraftProfile(profile);
                          setEditingIdentity(true);
                          setIdentityFeedback(null);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Künyeyi Düzenle
                      </Button>
                    ) : null}
                  </div>

                  {/* Key Metrics */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl border border-[#e3ece7] bg-[#f9fcfa] px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase text-[#667d75]">
                        Genel İlerleme
                      </p>
                      <p className="mt-0.5 text-base font-extrabold text-[#18352e] tabular-nums">
                        %{stats.overallProgress}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e3ece7] bg-[#f9fcfa] px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase text-[#667d75]">
                        Mahal / Pafta
                      </p>
                      <p className="mt-0.5 text-base font-extrabold text-[#18352e] tabular-nums">
                        {stats.roomCount} / {stats.drawingCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e3ece7] bg-[#f9fcfa] px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase text-[#667d75]">
                        Açık Kanban
                      </p>
                      <p className="mt-0.5 text-base font-extrabold text-[#9a551a] tabular-nums">
                        {stats.openKanbanCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#e3ece7] bg-[#f9fcfa] px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase text-[#667d75]">
                        İnşaat Alanı
                      </p>
                      <p className="mt-0.5 text-base font-extrabold text-[#18352e] tabular-nums">
                        {profile.totalAreaSqm !== null
                          ? `${profile.totalAreaSqm.toLocaleString('tr-TR')} m²`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#ebf1ee] pt-3 text-[11px] text-[#556e67]">
                  {profile.siteAddress ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-[#236b58]" />
                      {profile.siteAddress}
                    </span>
                  ) : null}
                  {profile.mapsUrl ? (
                    <a
                      href={profile.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#236b58] hover:underline"
                    >
                      Haritada Aç
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                  {profile.emergencyPhone ? (
                    <a
                      href={`tel:${profile.emergencyPhone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 font-semibold text-[#8f3325] hover:underline"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      Acil: {profile.emergencyPhone}
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {editingIdentity ? (
            <form
              onSubmit={(e) => void handleSaveIdentity(e)}
              className="space-y-4 rounded-2xl border border-[#b9dbc9] bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ebf1ee] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#18352e]">
                    Proje &amp; Şirket Künyesini Düzenle
                  </h3>
                  <p className="text-xs text-[#5d736c]">
                    Değişiklikler{' '}
                    {isLive
                      ? 'Supabase bulut proje künyesine'
                      : 'yerel tarayıcı deposuna'}{' '}
                    kaydedilir.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDraftProfile(profile);
                      setEditingIdentity(false);
                    }}
                  >
                    Vazgeç
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={identitySaving}
                    className="gap-1.5 bg-[#236b58] text-white hover:bg-[#1a5243]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {identitySaving ? 'Kaydediliyor…' : 'Kaydet'}
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                  <span>Proje Adı</span>
                  <input
                    type="text"
                    required
                    value={draftProfile.projectName}
                    onChange={(e) =>
                      setDraftProfile((cur) => ({
                        ...cur,
                        projectName: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                  <span>Lokasyon (İl · Bölge)</span>
                  <input
                    type="text"
                    value={draftProfile.location}
                    onChange={(e) =>
                      setDraftProfile((cur) => ({
                        ...cur,
                        location: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#2b4941] md:col-span-2">
                  <span>Proje Özeti / Kapsamı</span>
                  <textarea
                    rows={2}
                    value={draftProfile.summary}
                    onChange={(e) =>
                      setDraftProfile((cur) => ({
                        ...cur,
                        summary: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-[#d6e1dc] px-3 py-2 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                  <span>Şantiye Açık Adresi</span>
                  <input
                    type="text"
                    value={draftProfile.siteAddress}
                    onChange={(e) =>
                      setDraftProfile((cur) => ({
                        ...cur,
                        siteAddress: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                  <span>Harita Konum URL (Google Maps vb.)</span>
                  <input
                    type="url"
                    placeholder="https://maps.google.com/..."
                    value={draftProfile.mapsUrl}
                    onChange={(e) =>
                      setDraftProfile((cur) => ({
                        ...cur,
                        mapsUrl: e.target.value,
                      }))
                    }
                    className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e] focus:border-[#236b58] focus:outline-none"
                  />
                </label>
              </div>

              <div className="border-t border-[#ebf1ee] pt-3">
                <p className="mb-3 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#8d6833]">
                  Taraflar &amp; Proje Müellifleri
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>İşveren Kurum</span>
                    <input
                      type="text"
                      value={draftProfile.clientCompany}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          clientCompany: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>İşveren Temsilcisi</span>
                    <input
                      type="text"
                      value={draftProfile.clientRepresentative}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          clientRepresentative: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Ana Yüklenici</span>
                    <input
                      type="text"
                      value={draftProfile.mainContractor}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          mainContractor: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Yüklenici Temsilcisi / Proje Müdürü</span>
                    <input
                      type="text"
                      value={draftProfile.contractorRepresentative}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          contractorRepresentative: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Mimari / BIM Müellifi</span>
                    <input
                      type="text"
                      value={draftProfile.architectFirm}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          architectFirm: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Statik Müellifi</span>
                    <input
                      type="text"
                      value={draftProfile.structuralFirm}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          structuralFirm: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Mekanik &amp; Elektrik (MEP) Müellifi</span>
                    <input
                      type="text"
                      value={draftProfile.mepFirm}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          mepFirm: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Yapı Denetim / Müşavir</span>
                    <input
                      type="text"
                      value={draftProfile.supervisionFirm}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          supervisionFirm: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                </div>
              </div>

              <div className="border-t border-[#ebf1ee] pt-3">
                <p className="mb-3 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#8d6833]">
                  Ruhsat, Alan, Sözleşme &amp; Kapak Görseli
                </p>
                <div className="grid gap-3 md:grid-cols-3">
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Ada / Parsel</span>
                    <input
                      type="text"
                      value={draftProfile.parcelInfo}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          parcelInfo: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Yapı Ruhsat No</span>
                    <input
                      type="text"
                      value={draftProfile.permitNumber}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          permitNumber: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Toplam İnşaat Alanı (m²)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={draftProfile.totalAreaSqm ?? ''}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          totalAreaSqm:
                            e.target.value.trim() === ''
                              ? null
                              : Number(e.target.value),
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Kat Adedi / Yapı Tipi</span>
                    <input
                      type="text"
                      value={draftProfile.floorCount}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          floorCount: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Sözleşme Başlangıç</span>
                    <input
                      type="date"
                      value={draftProfile.contractStart}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          contractStart: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Sözleşme Bitiş</span>
                    <input
                      type="date"
                      value={draftProfile.contractEnd}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          contractEnd: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Şantiye Acil İletişim</span>
                    <input
                      type="text"
                      value={draftProfile.emergencyPhone}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          emergencyPhone: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Kapak Görseli URL (İsteğe Bağlı)</span>
                    <input
                      type="text"
                      placeholder="https://... veya yukarıdan yükleyin"
                      value={draftProfile.coverImageUrl}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          coverImageUrl: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Kapak Alt Yazısı</span>
                    <input
                      type="text"
                      value={draftProfile.coverCaption}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          coverCaption: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
                    />
                  </label>
                </div>

                <div className="mt-4 rounded-xl border border-[#dfe9e4] bg-[#f8fbf9] p-3.5">
                  <p className="mb-2.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#8d6833]">
                    Ana Sayfa Vitrin Başlığı &amp; Görsel Kadrajı (İsteğe Bağlı)
                  </p>
                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                      <span>Üst Etiket</span>
                      <input
                        type="text"
                        placeholder={DEFAULT_HERO_EYEBROW}
                        value={draftProfile.heroEyebrow}
                        onChange={(e) =>
                          setDraftProfile((cur) => ({
                            ...cur,
                            heroEyebrow: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs text-[#18352e]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                      <span>Ana Başlık</span>
                      <input
                        type="text"
                        placeholder={`${draftProfile.projectName || profile.projectName} iş planı hazır.`}
                        value={draftProfile.heroTitle}
                        onChange={(e) =>
                          setDraftProfile((cur) => ({
                            ...cur,
                            heroTitle: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs text-[#18352e]"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                      <span>Kapak Görseli Kadrajı</span>
                      <select
                        value={draftProfile.coverFocalPoint}
                        onChange={(e) =>
                          setDraftProfile((cur) => ({
                            ...cur,
                            coverFocalPoint: e.target.value as CoverFocalPoint,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs text-[#18352e]"
                      >
                        {COVER_FOCAL_POINTS.map((point) => (
                          <option key={point} value={point}>
                            {point === 'top'
                              ? 'Üst Kadraj'
                              : point === 'bottom'
                                ? 'Alt Kadraj'
                                : 'Orta Kadraj'}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="mt-3 block space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Alt Açıklama</span>
                    <textarea
                      rows={2}
                      placeholder={DEFAULT_HERO_SUBTITLE}
                      value={draftProfile.heroSubtitle}
                      onChange={(e) =>
                        setDraftProfile((cur) => ({
                          ...cur,
                          heroSubtitle: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-[#d6e1dc] bg-white px-3 py-2 text-xs text-[#18352e]"
                    />
                  </label>
                </div>

                <label className="mt-3 block space-y-1 text-xs font-semibold text-[#2b4941]">
                  <span>Şantiye Koordinasyon Kuralları &amp; Genel Notlar</span>
                  <textarea
                    rows={3}
                    value={draftProfile.generalNotes}
                    onChange={(e) =>
                      setDraftProfile((cur) => ({
                        ...cur,
                        generalNotes: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-[#d6e1dc] px-3 py-2 text-xs text-[#18352e]"
                  />
                </label>
              </div>
            </form>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Parties Card */}
              <div className="rounded-2xl border border-[#dce7e2] bg-white p-5 shadow-[0_6px_18px_rgba(24,53,46,0.03)]">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#9a6b2b]">
                  TARAFLAR &amp; PROJE MÜELLİFLERİ
                </p>
                <dl className="mt-3 divide-y divide-[#eef3f0] text-xs">
                  {[
                    ['İşveren Kurum', profile.clientCompany],
                    ['İşveren Temsilcisi', profile.clientRepresentative],
                    ['Ana Yüklenici', profile.mainContractor],
                    ['Yüklenici Temsilcisi', profile.contractorRepresentative],
                    ['Mimari / BIM Müellifi', profile.architectFirm],
                    ['Statik Müellifi', profile.structuralFirm],
                    ['MEP (Mekanik & Elektrik)', profile.mepFirm],
                    ['Yapı Denetim / Müşavir', profile.supervisionFirm],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <dt className="font-semibold text-[#5e756e]">{label}</dt>
                      <dd className="font-bold text-[#18352e] sm:text-right">
                        {value || '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Technical & Contract Identity Card */}
              <div className="rounded-2xl border border-[#dce7e2] bg-white p-5 shadow-[0_6px_18px_rgba(24,53,46,0.03)]">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#9a6b2b]">
                  İDARİ, RUHSAT &amp; SÖZLEŞME KÜNYESİ
                </p>
                <dl className="mt-3 divide-y divide-[#eef3f0] text-xs">
                  {[
                    ['Ada / Parsel', profile.parcelInfo],
                    ['Yapı Ruhsat No', profile.permitNumber],
                    [
                      'Toplam İnşaat Alanı',
                      profile.totalAreaSqm !== null
                        ? `${profile.totalAreaSqm.toLocaleString('tr-TR')} m²`
                        : '',
                    ],
                    ['Kat Adedi / Yapı Tipi', profile.floorCount],
                    [
                      'Sözleşme Tarihleri',
                      profile.contractStart || profile.contractEnd
                        ? `${profile.contractStart ? formatDate(profile.contractStart) : '—'} → ${profile.contractEnd ? formatDate(profile.contractEnd) : '—'}`
                        : '',
                    ],
                    ['Şantiye Acil İletişim', profile.emergencyPhone],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <dt className="font-semibold text-[#5e756e]">{label}</dt>
                      <dd className="font-bold text-[#18352e] sm:text-right">
                        {value || '—'}
                      </dd>
                    </div>
                  ))}
                </dl>
                {profile.generalNotes ? (
                  <div className="mt-3 rounded-xl border border-[#e6eee9] bg-[#f8fbf9] p-3 text-xs leading-5 text-[#38534b]">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#607971]">
                      Şantiye Kuralları &amp; Notlar
                    </p>
                    <p className="mt-1 whitespace-pre-line">
                      {profile.generalNotes}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* TAB 2: ALT YÜKLENİCİLER & İLETİŞİM REHBERİ                        */}
      {/* ================================================================= */}
      {activeTab === 'subcontractors' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#dce7e2] bg-white p-4 shadow-[0_6px_18px_rgba(24,53,46,0.03)] sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-[#18352e]">
                  Alt Yükleniciler &amp; Taşeron Rehberi
                </h3>
                <p className="mt-0.5 text-xs text-[#5d736c]">
                  Şantiyedeki disiplin bazlı alt yüklenici firmaları, saha
                  yetkilileri ve sözleşme kapsamları.
                </p>
              </div>
              {canEdit ? (
                <Button
                  type="button"
                  size="sm"
                  className="h-9 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1a5243]"
                  onClick={openNewSubForm}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Alt Yüklenici Ekle
                </Button>
              ) : null}
            </div>

            {subFeedback ? (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#b9dbc9] bg-[#ecf8f2] px-3.5 py-2 text-xs font-semibold text-[#1f5c4a]">
                <span>{subFeedback}</span>
                <button
                  type="button"
                  onClick={() => setSubFeedback(null)}
                  aria-label="Mesajı kapat"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            {/* Search & Discipline Filter */}
            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6e857e]" />
                <input
                  type="search"
                  value={subQuery}
                  onChange={(e) => setSubQuery(e.target.value)}
                  placeholder="Firma adı, yetkili, telefon veya kapsam ara..."
                  className="h-9 w-full rounded-xl border border-[#d6e1dc] bg-[#f9fcfa] pl-9 pr-3 text-xs text-[#18352e] focus:border-[#236b58] focus:bg-white focus:outline-none"
                />
              </div>
              <select
                aria-label="Disiplin filtresi"
                value={subDisciplineFilter}
                onChange={(e) => setSubDisciplineFilter(e.target.value)}
                className="h-9 rounded-xl border border-[#d6e1dc] bg-white px-3 text-xs font-semibold text-[#2b4941] focus:border-[#236b58] focus:outline-none"
              >
                <option value="Tümü">Tüm Disiplinler</option>
                {SUBCONTRACTOR_DISCIPLINES.map((disc) => (
                  <option key={disc} value={disc}>
                    {disc}
                  </option>
                ))}
              </select>
            </div>

            {subFormOpen ? (
              <form
                onSubmit={(e) => void handleSaveSubcontractor(e)}
                className="mt-4 space-y-3 rounded-xl border border-[#b9dbc9] bg-[#f7fbf9] p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#18352e]">
                    {editingSubId
                      ? 'Alt Yüklenici Kaydını Düzenle'
                      : 'Yeni Alt Yüklenici Ekle'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubFormOpen(false)}
                    className="text-[#5d736c] hover:text-[#18352e]"
                    aria-label="Formu kapat"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid gap-3 md:grid-cols-3">
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Firma Adı *</span>
                    <input
                      type="text"
                      required
                      value={subCompany}
                      onChange={(e) => setSubCompany(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Disiplin / İş Kalemi</span>
                    <select
                      value={subDiscipline}
                      onChange={(e) =>
                        setSubDiscipline(
                          e.target.value as SubcontractorDiscipline,
                        )
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    >
                      {SUBCONTRACTOR_DISCIPLINES.map((disc) => (
                        <option key={disc} value={disc}>
                          {disc}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Sözleşme Durumu</span>
                    <select
                      value={subStatus}
                      onChange={(e) =>
                        setSubStatus(e.target.value as SubcontractorStatus)
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    >
                      {SUBCONTRACTOR_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Saha Yetkilisi</span>
                    <input
                      type="text"
                      value={subContact}
                      onChange={(e) => setSubContact(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Telefon</span>
                    <input
                      type="tel"
                      value={subPhone}
                      onChange={(e) => setSubPhone(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>E-posta</span>
                    <input
                      type="email"
                      value={subEmail}
                      onChange={(e) => setSubEmail(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941] md:col-span-2">
                    <span>İş Kapsamı Özeti</span>
                    <input
                      type="text"
                      value={subScope}
                      onChange={(e) => setSubScope(e.target.value)}
                      placeholder="Örn: Klima santrali, VRV, yangın ve test/devreye alma..."
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Sözleşme / Teslim Notu</span>
                    <input
                      type="text"
                      value={subContractNote}
                      onChange={(e) => setSubContractNote(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSubFormOpen(false)}
                  >
                    Vazgeç
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={subSaving}
                    className="bg-[#236b58] text-white hover:bg-[#1a5243]"
                  >
                    {subSaving ? 'Kaydediliyor…' : 'Kaydet'}
                  </Button>
                </div>
              </form>
            ) : null}

            {/* Subcontractor Cards */}
            {filteredSubcontractors.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-[#cfdcd6] bg-[#fafcfb] px-4 py-8 text-center">
                <HardHat className="mx-auto h-6 w-6 text-[#7b948c]" />
                <p className="mt-2 text-xs font-bold text-[#2b4941]">
                  {profile.subcontractors.length === 0
                    ? 'Henüz alt yüklenici eklenmemiş.'
                    : 'Arama kriterine uyan alt yüklenici bulunamadı.'}
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {filteredSubcontractors.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex flex-col justify-between rounded-xl border border-[#dce7e2] bg-[#fcfefd] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-block rounded-md bg-[#eef6f2] px-2 py-0.5 text-[10px] font-bold text-[#1f5c4a]">
                            {sub.discipline}
                          </span>
                          <h4 className="mt-1.5 text-sm font-bold text-[#18352e]">
                            {sub.companyName}
                          </h4>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-[10px] font-bold',
                            SUB_STATUS_STYLES[sub.status],
                          )}
                        >
                          {sub.status}
                        </Badge>
                      </div>
                      {sub.scopeSummary ? (
                        <p className="mt-2 text-xs leading-5 text-[#49625b]">
                          {sub.scopeSummary}
                        </p>
                      ) : null}
                      {sub.contractNote ? (
                        <p className="mt-1.5 text-[11px] font-medium text-[#8d6833]">
                          Not: {sub.contractNote}
                        </p>
                      ) : null}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ebf1ee] pt-3 text-[11px] text-[#4e6760]">
                      <div className="flex flex-wrap items-center gap-3">
                        {sub.contactName ? (
                          <span className="font-semibold text-[#1f3b34]">
                            {sub.contactName}
                          </span>
                        ) : null}
                        {sub.phone ? (
                          <a
                            href={`tel:${sub.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#236b58] hover:underline"
                          >
                            <Phone className="h-3 w-3" />
                            {sub.phone}
                          </a>
                        ) : null}
                        {sub.email ? (
                          <a
                            href={`mailto:${sub.email}`}
                            className="inline-flex items-center gap-1 font-semibold text-[#236b58] hover:underline"
                          >
                            <Mail className="h-3 w-3" />
                            {sub.email}
                          </a>
                        ) : null}
                      </div>
                      {canEdit ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditSubForm(sub)}
                            className="rounded-lg border border-[#d6e1dc] bg-white p-1.5 text-[#355249] hover:bg-[#eef6f2]"
                            aria-label={`${sub.companyName} düzenle`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={subSaving}
                            onClick={() => void handleDeleteSubcontractor(sub)}
                            className="rounded-lg border border-[#efc4b8] bg-[#fff5f2] p-1.5 text-[#9e3322] hover:bg-[#ffe8e1]"
                            aria-label={`${sub.companyName} sil`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* TAB 3: EKİP, YETKİLİLER & GÖREVLİ / DİSİPLİN ATAMA               */}
      {/* ================================================================= */}
      {activeTab === 'team' ? (
        <div className="space-y-5">
          <datalist id="admin-team-subcontractors-list">
            {profile.subcontractors.map((sub) => (
              <option key={sub.id} value={sub.companyName}>
                {sub.companyName}
              </option>
            ))}
          </datalist>

          {teamFeedback ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#b9dbc9] bg-[#ecf8f2] px-4 py-2.5 text-xs font-semibold text-[#1f5c4a]">
              <span>{teamFeedback}</span>
              <button
                type="button"
                onClick={() => setTeamFeedback(null)}
                aria-label="Mesajı kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
          {teamError ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#efc4b8] bg-[#fff1ed] px-4 py-2.5 text-xs font-semibold text-[#9e3322]">
              <span>{teamError}</span>
              <button
                type="button"
                onClick={() => setTeamError(null)}
                aria-label="Hatayı kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Team & Authorized Editors Management */}
          <div className="rounded-2xl border border-[#dce7e2] bg-white p-4 shadow-[0_6px_18px_rgba(24,53,46,0.03)] sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-[#18352e]">
                  Proje Ekibi, Yetkili Kişiler &amp; İzin Profili Atama
                </h3>
                <p className="mt-0.5 text-xs text-[#5d736c]">
                  {isLive
                    ? 'Google OAuth erişim listesi, izin profilleri (Yönetici / Düzenleyici / Alt Yüklenici / İzleyici) ve 4-disiplin imza yetkileri tek merkezden yönetilir.'
                    : 'Demo modunda yerel örnek şantiye organizasyonu üzerinde izin profili, taşeron firma ve görevli atamasını deneyebilirsiniz.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onTabChange('permissions')}
                  className="h-8 gap-1.5 border-[#c6dcd2] bg-[#f5faf7] text-xs font-bold text-[#1f5c4a] hover:bg-[#e8f4ee]"
                >
                  <Shield className="h-3.5 w-3.5" />
                  İzin Profilleri &amp; Denetim
                </Button>
                {isLive && isAdmin && onRefreshEditors ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={editorsLoading}
                    onClick={() => void onRefreshEditors()}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <RefreshCw
                      className={cn(
                        'h-3.5 w-3.5',
                        editorsLoading && 'animate-spin',
                      )}
                    />
                    Listeyi Yenile
                  </Button>
                ) : null}
              </div>
            </div>

            {isLive && !isAdmin ? (
              <div className="mt-4 rounded-xl border border-[#edd29f] bg-[#fffaf0] p-4 text-xs text-[#7c5114]">
                <p className="font-bold">
                  Ekip üyesi ekleme, çıkarma ve izin profili değişikliği
                  yalnızca Yönetici hesaplarına açıktır.
                </p>
                <p className="mt-1">
                  Aktif hesabınız:{' '}
                  <span className="font-bold">{currentUserEmail || '—'}</span>
                  {myRoleTitle ? ` · Görev: ${myRoleTitle}` : ''}
                </p>
              </div>
            ) : canManageTeam ? (
              /* Add New Member Form */
              <form
                onSubmit={(e) => void handleSubmitNewMember(e)}
                className="mt-4 space-y-3 rounded-xl border border-[#dce7e2] bg-[#f8fbf9] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#18352e]">
                    <UserPlus className="h-3.5 w-3.5 text-[#236b58]" />
                    Yeni Görevli / Alt Yüklenici / İzleyici Ekle
                  </p>
                  {selectedNewProfile ? (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold',
                        ACCESS_LEVEL_META[selectedNewProfile.baseLevel]
                          .badgeClass,
                      )}
                    >
                      {newIsViewer ? (
                        <Eye className="h-2.5 w-2.5" />
                      ) : (
                        <ShieldCheck className="h-2.5 w-2.5" />
                      )}
                      {selectedNewProfile.name}
                    </span>
                  ) : null}
                </div>

                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Google E-posta *</span>
                    <input
                      type="email"
                      required
                      placeholder="muhendis@firma.com"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Ad Soyad / Etiket</span>
                    <input
                      type="text"
                      placeholder="Örn: Saha Mühendisi"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>İzin Profili (Erişim Seviyesi) *</span>
                    <select
                      value={newProfileId}
                      onChange={(e) => handleSelectNewProfile(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs font-semibold text-[#18352e]"
                    >
                      {permissionProfiles.map((prof) => (
                        <option key={prof.id} value={prof.id}>
                          {prof.name} (
                          {ACCESS_LEVEL_META[prof.baseLevel].shortLabel})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Şantiye Görevi / Unvanı</span>
                    <select
                      value={newRoleKey}
                      onChange={(e) =>
                        handleSelectNewRole(
                          e.target.value as PredefinedEditorRoleKey,
                        )
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    >
                      {PREDEFINED_EDITOR_ROLES.map((role) => (
                        <option key={role.key} value={role.key}>
                          {role.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Firma / Alt Yüklenici (Opsiyonel)</span>
                    <input
                      type="text"
                      list="admin-team-subcontractors-list"
                      placeholder="Örn: Mekanik Taşeron A.Ş. veya İşveren"
                      value={newCompanyName}
                      onChange={(e) => setNewCompanyName(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>4-Disiplin İmza Yetkisi</span>
                    <select
                      disabled={newIsViewer}
                      value={newIsViewer ? '' : newDisciplineRole}
                      onChange={(e) =>
                        setNewDisciplineRole(
                          e.target.value as DisciplineOptionValue,
                        )
                      }
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs disabled:bg-[#f2f6f4] disabled:text-[#7c8f88]"
                    >
                      {newIsViewer ? (
                        <option value="">
                          Salt Okunur İzleyici (İmza Yetkisi Yok)
                        </option>
                      ) : (
                        DISCIPLINE_OPTIONS.map((opt) => (
                          <option key={opt.value || 'auto'} value={opt.value}>
                            {opt.label}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                </div>

                {newRoleKey === 'diger' ? (
                  <label className="block max-w-sm space-y-1 text-xs font-semibold text-[#2b4941]">
                    <span>Özel Görev Unvanı</span>
                    <input
                      type="text"
                      placeholder="Örn: BIM Koordinatörü"
                      value={newCustomRoleTitle}
                      onChange={(e) => setNewCustomRoleTitle(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                    />
                  </label>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-[#556f66]">
                    {selectedNewProfile
                      ? `${selectedNewProfile.description}`
                      : 'Kişi seçilen izin profilindeki modül yetkileriyle oturum açar.'}
                    {newIsAdmin
                      ? ' (Yönetici profili ekip & izin yönetimi yetkisi verir.)'
                      : ''}
                  </p>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={teamBusy}
                    className="h-9 gap-1.5 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1a5243]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {teamBusy ? 'Ekleniyor…' : 'Ekibe Ekle'}
                  </Button>
                </div>
              </form>
            ) : null}

            {/* Member List (visible to admins for management, and read-only to other project members) */}
            <div className="mt-4 space-y-2.5">
              {editorsLoading && isLive ? (
                <p className="py-4 text-center text-xs text-[#5d736c]">
                  Yetkili listesi yükleniyor…
                </p>
              ) : sortedTeam.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#5d736c]">
                  Henüz kayıtlı ekip üyesi bulunmuyor.
                </p>
              ) : (
                sortedTeam.map((editor) => {
                  const isEditing =
                    canManageTeam && editingMemberEmail === editor.email;
                  const isBusy = teamBusyEmail === editor.email;
                  const accessLevel = normalizeAccessLevel(
                    editor.accessLevel,
                    editor.isAdmin,
                  );
                  const assignedProfileId = editor.isAdmin
                    ? 'admin'
                    : editor.permissionProfileId || accessLevel;
                  const assignedProfile = profileById.get(assignedProfileId);
                  const effectiveModules = normalizeModulePermissions(
                    editor.modulePermissions ?? assignedProfile?.modules,
                    accessLevel,
                  );
                  const modSummary =
                    summarizeModulePermissions(effectiveModules);
                  const hasCustomOverride =
                    !editor.isAdmin &&
                    Boolean(assignedProfile) &&
                    PERMISSION_MODULE_IDS.some(
                      (id) =>
                        effectiveModules[id] !== assignedProfile?.modules[id],
                    );

                  const mutationGuard: {
                    allowed: boolean;
                    reason?: string;
                  } = isLive
                    ? canMutateEditorEntry(
                        activeTeamList,
                        editor.email,
                        currentUserEmail,
                        'delete',
                      )
                    : { allowed: true };
                  const demoteGuard: {
                    allowed: boolean;
                    reason?: string;
                  } = isLive
                    ? canMutateEditorEntry(
                        activeTeamList,
                        editor.email,
                        currentUserEmail,
                        'demote',
                      )
                    : { allowed: true };

                  return (
                    <div
                      key={editor.email}
                      className="rounded-xl border border-[#dce7e2] bg-[#fcfefd] p-3.5"
                    >
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                              <span>Ad Soyad / Etiket</span>
                              <input
                                type="text"
                                value={editLabel}
                                onChange={(e) => setEditLabel(e.target.value)}
                                className="h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                              <span>İzin Profili</span>
                              <select
                                value={editProfileId}
                                disabled={editor.isAdmin && !demoteGuard.allowed}
                                onChange={(e) =>
                                  handleEditProfileChange(e.target.value)
                                }
                                className="h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs font-semibold disabled:bg-[#f2f6f4]"
                              >
                                {permissionProfiles.map((prof) => (
                                  <option key={prof.id} value={prof.id}>
                                    {prof.name} (
                                    {
                                      ACCESS_LEVEL_META[prof.baseLevel]
                                        .shortLabel
                                    }
                                    )
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                              <span>Firma / Alt Yüklenici</span>
                              <input
                                type="text"
                                list="admin-team-subcontractors-list"
                                placeholder="Firma adı (opsiyonel)"
                                value={editCompanyName}
                                onChange={(e) =>
                                  setEditCompanyName(e.target.value)
                                }
                                className="h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                              />
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                              <span>Şantiye Görevi</span>
                              <select
                                value={editRoleKey}
                                onChange={(e) =>
                                  setEditRoleKey(
                                    e.target.value as PredefinedEditorRoleKey,
                                  )
                                }
                                className="h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                              >
                                {PREDEFINED_EDITOR_ROLES.map((role) => (
                                  <option key={role.key} value={role.key}>
                                    {role.title}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                              <span>4-Disiplin İmza Yetkisi</span>
                              <select
                                disabled={editIsViewer}
                                value={editIsViewer ? '' : editDisciplineRole}
                                onChange={(e) =>
                                  setEditDisciplineRole(
                                    e.target.value as DisciplineOptionValue,
                                  )
                                }
                                className="h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs disabled:bg-[#f2f6f4] disabled:text-[#7c8f88]"
                              >
                                {editIsViewer ? (
                                  <option value="">
                                    Salt Okunur İzleyici (İmza Yetkisi Yok)
                                  </option>
                                ) : (
                                  DISCIPLINE_OPTIONS.map((opt) => (
                                    <option
                                      key={opt.value || 'auto'}
                                      value={opt.value}
                                    >
                                      {opt.label}
                                    </option>
                                  ))
                                )}
                              </select>
                            </label>
                            {editRoleKey === 'diger' ? (
                              <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                                <span>Özel Görev Unvanı</span>
                                <input
                                  type="text"
                                  placeholder="Özel görev unvanı"
                                  value={editCustomTitle}
                                  onChange={(e) =>
                                    setEditCustomTitle(e.target.value)
                                  }
                                  className="h-8 w-full rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs"
                                />
                              </label>
                            ) : null}
                          </div>

                          {/* Optional Per-User Module Override */}
                          {!editIsAdmin ? (
                            <div className="rounded-xl border border-[#dfe9e4] bg-[#f7fbf9] p-3">
                              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-[#24493f]">
                                <input
                                  type="checkbox"
                                  checked={editCustomOverride}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setEditCustomOverride(checked);
                                    if (!checked && selectedEditProfile) {
                                      setEditModuleOverrides({
                                        ...selectedEditProfile.modules,
                                      });
                                    }
                                  }}
                                  className="h-3.5 w-3.5 accent-[#236b58]"
                                />
                                <span>
                                  Bu kişi için profil dışı özel modül istisnası
                                  tanımla
                                </span>
                              </label>
                              {editCustomOverride ? (
                                <div className="mt-2.5 grid gap-1.5 sm:grid-cols-3">
                                  {PERMISSION_MODULES.map((mod) => {
                                    const cur = editModuleOverrides[mod.id];
                                    const forbidEdit =
                                      !mod.allowEdit || editIsViewer;
                                    return (
                                      <label
                                        key={mod.id}
                                        className="flex items-center justify-between gap-2 rounded-lg border border-[#e0ebe5] bg-white px-2.5 py-1.5 text-[11px]"
                                      >
                                        <span className="truncate font-semibold text-[#223e36]">
                                          {mod.shortLabel}
                                        </span>
                                        <select
                                          value={cur}
                                          onChange={(e) =>
                                            handleEditOverrideModule(
                                              mod.id,
                                              e.target
                                                .value as ModulePermissionLevel,
                                            )
                                          }
                                          className="h-6 rounded border border-[#d0ded7] bg-[#fbfdfb] px-1.5 text-[10px] font-bold text-[#1f3b34]"
                                        >
                                          <option value="none">Gizli</option>
                                          <option value="view">İzleyici</option>
                                          {!forbidEdit ? (
                                            <option value="edit">
                                              Düzenleyici
                                            </option>
                                          ) : null}
                                        </select>
                                      </label>
                                    );
                                  })}
                                </div>
                              ) : null}
                            </div>
                          ) : null}

                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => setEditingMemberEmail(null)}
                            >
                              Vazgeç
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              className="h-8 gap-1 bg-[#236b58] text-xs text-white"
                              onClick={() => void saveEditingMember(editor)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Kaydet
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-[#18352e]">
                                {editor.label || editor.email}
                              </span>
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold',
                                  ACCESS_LEVEL_META[accessLevel].badgeClass,
                                )}
                              >
                                {accessLevel === 'viewer' ? (
                                  <Eye className="h-2.5 w-2.5" />
                                ) : (
                                  <Shield className="h-2.5 w-2.5" />
                                )}
                                {assignedProfile?.name ??
                                  ACCESS_LEVEL_META[accessLevel].shortLabel}
                              </span>
                              {editor.companyName ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#e4d7be] bg-[#fdfaf1] px-2 py-0.5 text-[10px] font-bold text-[#7c5821]">
                                  <Building2 className="h-2.5 w-2.5" />
                                  {editor.companyName}
                                </span>
                              ) : null}
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold',
                                  getRoleBadgeClass(editor.roleKey),
                                )}
                              >
                                <Briefcase className="h-2.5 w-2.5" />
                                {editor.roleTitle}
                              </span>
                              {editor.disciplineRole &&
                              accessLevel !== 'viewer' ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#d8e3de] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#415d55]">
                                  <ShieldCheck className="h-2.5 w-2.5 text-[#236b58]" />
                                  İmza: {DISCIPLINE_LABELS[editor.disciplineRole]}
                                </span>
                              ) : null}
                              {hasCustomOverride ? (
                                <span className="rounded-full border border-[#d6cde8] bg-[#f5f1fc] px-2 py-0.5 text-[10px] font-bold text-[#523980]">
                                  Kişisel İstisna
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1 text-xs text-[#5d736c]">
                              {editor.email}
                              {' · '}
                              {accessLevel === 'viewer'
                                ? `${modSummary.viewCount} modül salt okunur`
                                : `${modSummary.editCount} düzenle · ${modSummary.viewCount} izle${modSummary.noneCount > 0 ? ` · ${modSummary.noneCount} gizli` : ''}`}
                              {editor.createdAt
                                ? ` · Eklendi: ${formatAuditDate(editor.createdAt)}`
                                : ''}
                            </p>
                          </div>
                          {canManageTeam ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isBusy}
                                className="h-8 gap-1 text-xs"
                                onClick={() => startEditingMember(editor)}
                              >
                                <Pencil className="h-3 w-3" />
                                Profil &amp; Görev
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={
                                  isBusy ||
                                  (editor.isAdmin && !demoteGuard.allowed)
                                }
                                title={
                                  editor.isAdmin && !demoteGuard.allowed
                                    ? demoteGuard.reason
                                    : undefined
                                }
                                className="h-8 gap-1 text-xs"
                                onClick={() =>
                                  void handleMemberToggleAdmin(editor)
                                }
                              >
                                <UserCheck className="h-3 w-3" />
                                {editor.isAdmin ? 'Admin Kaldır' : 'Admin Yap'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isBusy || !mutationGuard.allowed}
                                title={
                                  !mutationGuard.allowed
                                    ? mutationGuard.reason
                                    : undefined
                                }
                                className="h-8 border-[#efc4b8] text-xs text-[#9e3322] hover:bg-[#fff1ed]"
                                onClick={() => void handleMemberRemove(editor)}
                                aria-label={`${editor.email} kaldır`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 4-Discipline Approval Lock Card */}
          <div className="rounded-2xl border border-[#dce7e2] bg-white p-4 shadow-[0_6px_18px_rgba(24,53,46,0.03)] sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#9a6b2b]">
                  MAHAL QA/QC İMZA YETKİ KİLİDİ
                </p>
                <h3 className="mt-0.5 text-base font-bold text-[#18352e]">
                  4-Disiplin Onay Kilidi (`role_access_config`)
                </h3>
                <p className="mt-0.5 text-xs text-[#5d736c]">
                  Açık olduğunda her kullanıcı yalnızca atandığı disipline
                  (İşveren, Proje Müdürü, Saha veya Mekanik) imza/red verebilir.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#d6e1dc] bg-[#f8fbf9] px-3.5 py-2 text-xs font-bold text-[#18352e]">
                <Lock className="h-3.5 w-3.5 text-[#236b58]" />
                <input
                  type="checkbox"
                  disabled={!canManageTeam || lockSaving}
                  checked={roleLockConfig.enforced}
                  onChange={(e) => void handleToggleRoleLock(e.target.checked)}
                  className="h-4 w-4 accent-[#236b58]"
                />
                <span>
                  {roleLockConfig.enforced
                    ? 'Disiplin Kilidi Aktif'
                    : 'Serbest Onay Modu'}
                </span>
              </label>
            </div>

            {canManageTeam ? (
              <form
                onSubmit={(e) => void handleAddRoleLockAssignment(e)}
                className="mt-4 grid gap-2.5 rounded-xl border border-[#e3ece7] bg-[#f9fcfa] p-3.5 sm:grid-cols-12"
              >
                <input
                  type="email"
                  required
                  placeholder="E-posta adresi..."
                  value={lockEmail}
                  onChange={(e) => setLockEmail(e.target.value)}
                  className="h-9 rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs sm:col-span-4"
                />
                <input
                  type="text"
                  placeholder="Ad / Unvan (opsiyonel)"
                  value={lockLabel}
                  onChange={(e) => setLockLabel(e.target.value)}
                  className="h-9 rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs sm:col-span-3"
                />
                <select
                  value={lockRole}
                  onChange={(e) =>
                    setLockRole(e.target.value as ApprovalRoleId | 'admin')
                  }
                  className="h-9 rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs sm:col-span-3"
                >
                  <option value="client">İşveren</option>
                  <option value="project_manager">Proje Müdürü</option>
                  <option value="site_coordinator">Saha Koordinatörü</option>
                  <option value="mechanical_coordinator">
                    Mekanik Koordinatör
                  </option>
                  <option value="admin">Tüm Disiplinler (Admin)</option>
                </select>
                <Button
                  type="submit"
                  size="sm"
                  disabled={lockSaving}
                  className="h-9 bg-[#236b58] text-xs font-bold text-white sm:col-span-2"
                >
                  Ata
                </Button>
              </form>
            ) : null}

            <div className="mt-3 flex flex-wrap gap-2">
              {roleLockConfig.assignments.length === 0 ? (
                <p className="text-xs text-[#667d75]">
                  Henüz özel disiplin ataması yapılmadı. Yukarıdan yetkili
                  eklediğinizde disiplin atamaları otomatik eşitlenir.
                </p>
              ) : (
                roleLockConfig.assignments.map((entry) => (
                  <div
                    key={entry.email}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#d6e1dc] bg-[#fcfefd] px-2.5 py-1.5 text-xs"
                  >
                    <KeyRound className="h-3 w-3 text-[#236b58]" />
                    <span className="font-bold text-[#18352e]">
                      {entry.label || entry.email}
                    </span>
                    <span className="text-[#5d736c]">({entry.email})</span>
                    <Badge
                      variant="outline"
                      className="border-[#b9dbc9] bg-[#ecf8f2] text-[10px] font-bold text-[#1f5c4a]"
                    >
                      {DISCIPLINE_LABELS[entry.role]}
                    </Badge>
                    {canManageTeam ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleRemoveRoleLockAssignment(entry.email)
                        }
                        className="text-[#9e3322] hover:text-[#6e1f14]"
                        aria-label={`${entry.email} disiplin atamasını kaldır`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* TAB 4: İZİN PROFİLLERİ & MODÜL ERİŞİM DENETİM MERKEZİ             */}
      {/* ================================================================= */}
      {activeTab === 'permissions' ? (
        <PermissionProfilesPanel
          profiles={permissionProfiles}
          teamMembers={sortedTeam}
          canManage={canManageTeam}
          isLive={isLive}
          onSaveProfiles={onSavePermissionProfiles}
          onSyncProfileMembers={handleSyncProfileMembers}
          onJumpToTeamMember={canManageTeam ? handleJumpToTeamMember : undefined}
        />
      ) : null}

      {/* ================================================================= */}
      {/* TAB 5: YAPAY ZEKA & SOHBET KANALLARI YÖNETİMİ                     */}
      {/* ================================================================= */}
      {activeTab === 'ai-chat' ? (
        <AiChatSettingsPanel
          config={aiChatConfig}
          channels={chatChannels}
          runs={aiTriageRuns}
          permissionProfiles={permissionProfiles}
          canEdit={canManageTeam}
          isLive={isLive}
          chatTableReady={chatTableReady}
          supabaseAccessToken={supabaseAccessToken}
          defaultPushFunctionUrl={defaultPushFunctionUrl}
          onSaveConfig={onSaveAiChatConfig}
          onSaveChannel={onSaveChatChannel}
          onOpenChat={onOpenChat}
          onSendTestPush={onSendTestPush}
        />
      ) : null}

      {/* ================================================================= */}
      {/* TAB 6: PORTAL AYARLARI, ENTEGRASYONLAR & VERİ YÖNETİMİ            */}
      {/* ================================================================= */}
      {activeTab === 'settings' ? (
        <div className="space-y-5">
          {/* Appearance & Presentation Controls */}
          <div className="rounded-2xl border border-[#dce7e2] bg-white p-5 shadow-[0_6px_18px_rgba(24,53,46,0.03)]">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#236b58]" />
              <h3 className="text-base font-bold text-[#18352e]">
                Görünüm &amp; Sunum Tercihleri
              </h3>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="flex items-start justify-between gap-3 rounded-xl border border-[#dce7e2] bg-[#f9fcfa] p-3.5">
                <div>
                  <label
                    htmlFor="admin-client-executive-mode"
                    className="block cursor-pointer text-xs font-bold text-[#18352e]"
                  >
                    İşveren / Yönetici Sunum Modu
                  </label>
                  <p className="mt-0.5 text-[11px] leading-4 text-[#5d736c]">
                    Genel Bakış ekranında saha operasyon detaylarını gizleyip
                    sade yönetici özetini öne çıkarır.
                  </p>
                </div>
                <input
                  id="admin-client-executive-mode"
                  type="checkbox"
                  checked={clientExecutiveMode}
                  onChange={(e) =>
                    onToggleClientExecutiveMode(e.target.checked)
                  }
                  className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#236b58]"
                />
              </div>

              <div className="flex items-start justify-between gap-3 rounded-xl border border-[#dce7e2] bg-[#f9fcfa] p-3.5">
                <div>
                  <label
                    htmlFor="admin-sidebar-collapsed-mode"
                    className="block cursor-pointer text-xs font-bold text-[#18352e]"
                  >
                    Daraltılmış Sol Menü (Geniş Çalışma Alanı)
                  </label>
                  <p className="mt-0.5 text-[11px] leading-4 text-[#5d736c]">
                    Gantt şeması ve pafta görüntüleyicide daha fazla yatay alan
                    açar (Ctrl+B ile de değiştirilebilir).
                  </p>
                </div>
                <input
                  id="admin-sidebar-collapsed-mode"
                  type="checkbox"
                  checked={sidebarCollapsed}
                  onChange={(e) => onToggleSidebarCollapsed(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#236b58]"
                />
              </div>
            </div>
          </div>

          {/* Webhooks & Automated Notifications */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Daily Digest Webhook */}
            <form
              onSubmit={(e) => void handleSaveDailyWebhook(e)}
              className="space-y-3 rounded-2xl border border-[#dce7e2] bg-white p-5 shadow-[0_6px_18px_rgba(24,53,46,0.03)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Webhook className="h-4 w-4 text-[#236b58]" />
                  <h3 className="text-sm font-bold text-[#18352e]">
                    Günlük Saha Özeti Webhook (Slack / Teams / Make)
                  </h3>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#1f5c4a]">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={dailyWebhookDraft.enabled}
                    onChange={(e) =>
                      setDailyWebhookDraft((cur) => ({
                        ...cur,
                        enabled: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#236b58]"
                  />
                  Aktif
                </label>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-[#2b4941]">
                <span>Webhook URL</span>
                <input
                  type="url"
                  disabled={!canEdit}
                  placeholder="https://hooks.slack.com/services/..."
                  value={dailyWebhookDraft.webhookUrl}
                  onChange={(e) =>
                    setDailyWebhookDraft((cur) => ({
                      ...cur,
                      webhookUrl: e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs"
                />
              </label>
              <div className="grid gap-2 text-xs text-[#36524a] sm:grid-cols-2">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={dailyWebhookDraft.autoDailySend}
                    onChange={(e) =>
                      setDailyWebhookDraft((cur) => ({
                        ...cur,
                        autoDailySend: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#236b58]"
                  />
                  Günlük otomatik gönder
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={dailyWebhookDraft.notifyConflicts}
                    onChange={(e) =>
                      setDailyWebhookDraft((cur) => ({
                        ...cur,
                        notifyConflicts: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#236b58]"
                  />
                  Onay çakışmaları
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={dailyWebhookDraft.notifyDeadlines48h}
                    onChange={(e) =>
                      setDailyWebhookDraft((cur) => ({
                        ...cur,
                        notifyDeadlines48h: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#236b58]"
                  />
                  48s Kanban terminleri
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={dailyWebhookDraft.notifyProcurement}
                    onChange={(e) =>
                      setDailyWebhookDraft((cur) => ({
                        ...cur,
                        notifyProcurement: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#236b58]"
                  />
                  Tedarik riskleri
                </label>
              </div>
              {dailyWebhookMessage ? (
                <p className="rounded-lg bg-[#f2f8f5] px-3 py-1.5 text-[11px] font-semibold text-[#1f5c4a]">
                  {dailyWebhookMessage}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[#667d75]">
                  {dailyWebhookConfig.lastSentAt
                    ? `Son gönderim: ${formatAuditDate(dailyWebhookConfig.lastSentAt)}`
                    : 'Henüz gönderim yapılmadı'}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={
                      dailyWebhookBusy || !dailyWebhookDraft.webhookUrl.trim()
                    }
                    onClick={() => void handleTestDailyWebhook()}
                    className="h-8 gap-1 text-xs"
                  >
                    <Send className="h-3 w-3" />
                    Şimdi Gönder
                  </Button>
                  {canEdit ? (
                    <Button
                      type="submit"
                      size="sm"
                      disabled={dailyWebhookBusy}
                      className="h-8 gap-1 bg-[#236b58] text-xs text-white"
                    >
                      <Save className="h-3 w-3" />
                      Kaydet
                    </Button>
                  ) : null}
                </div>
              </div>
            </form>

            {/* Instant Room Conflict / Quorum Webhook */}
            <form
              onSubmit={handleSaveSiteWebhook}
              className="space-y-3 rounded-2xl border border-[#dce7e2] bg-white p-5 shadow-[0_6px_18px_rgba(24,53,46,0.03)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-[#9a6b2b]" />
                  <h3 className="text-sm font-bold text-[#18352e]">
                    Mahal Anlık Olay Webhook’u (Çakışma / 3/3 Onay)
                  </h3>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-[#1f5c4a]">
                  <input
                    type="checkbox"
                    checked={siteWebhookDraft.enabled}
                    onChange={(e) =>
                      setSiteWebhookDraft((cur) => ({
                        ...cur,
                        enabled: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#236b58]"
                  />
                  Aktif
                </label>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-[#2b4941]">
                <span>Anlık Bildirim Webhook URL</span>
                <input
                  type="url"
                  placeholder="https://hooks.slack.com/services/..."
                  value={siteWebhookDraft.webhookUrl}
                  onChange={(e) =>
                    setSiteWebhookDraft((cur) => ({
                      ...cur,
                      webhookUrl: e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs"
                />
              </label>
              <div className="grid gap-2 text-xs text-[#36524a]">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={siteWebhookDraft.notifyOnConflict}
                    onChange={(e) =>
                      setSiteWebhookDraft((cur) => ({
                        ...cur,
                        notifyOnConflict: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#236b58]"
                  />
                  Disiplin onay çakışması oluştuğunda bildir
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={siteWebhookDraft.notifyOnQuorumComplete}
                    onChange={(e) =>
                      setSiteWebhookDraft((cur) => ({
                        ...cur,
                        notifyOnQuorumComplete: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#236b58]"
                  />
                  Mahal fazı 3/3 (veya PM hızlı onay) tamamlandığında bildir
                </label>
              </div>
              {siteWebhookMessage ? (
                <p className="rounded-lg bg-[#f2f8f5] px-3 py-1.5 text-[11px] font-semibold text-[#1f5c4a]">
                  {siteWebhookMessage}
                </p>
              ) : null}
              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    siteWebhookBusy || !siteWebhookDraft.webhookUrl.trim()
                  }
                  onClick={() => void handleTestSiteWebhook()}
                  className="h-8 gap-1 text-xs"
                >
                  <Send className="h-3 w-3" />
                  Test Gönder
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 gap-1 bg-[#236b58] text-xs text-white"
                >
                  <Save className="h-3 w-3" />
                  Kaydet
                </Button>
              </div>
            </form>
          </div>

          {/* Google Drive Integration + Data / System Tools */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Google Drive Archive Status */}
            <div className="rounded-2xl border border-[#dce7e2] bg-white p-5 shadow-[0_6px_18px_rgba(24,53,46,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-[#236b58]" />
                  <h3 className="text-sm font-bold text-[#18352e]">
                    Google Drive Sıfır-Silme Arşiv Köprüsü
                  </h3>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    'text-[10px] font-bold',
                    driveBridgeConfigured
                      ? 'border-[#b9dbc9] bg-[#ecf8f2] text-[#1f5c4a]'
                      : 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
                  )}
                >
                  {driveBridgeConfigured ? 'Köprü Aktif' : 'Yapılandırılmamış'}
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-[#5d736c]">
                Fotoğraflar, Kanban kayıtları ve haftalık raporlar kendi Google
                Drive klasörlerinize sürüm korumalı olarak arşivlenir.
              </p>

              <div className="mt-3 space-y-1.5">
                {driveFolders.map((folder) => (
                  <div
                    key={folder.label}
                    className="flex items-center justify-between rounded-lg border border-[#e6eee9] bg-[#fafcfb] px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#2b4941]">
                      {folder.label}
                    </span>
                    {folder.url ? (
                      <a
                        href={folder.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#236b58] hover:underline"
                      >
                        Klasörü Aç
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-[11px] text-[#839690]">
                        .env tanımlı değil
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {driveBridgeConfigured && canEdit ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {onArchiveKanbanToDrive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={archiveBusy}
                      onClick={onArchiveKanbanToDrive}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-[#236b58]" />
                      Kanban’ı Drive’a Arşivle
                    </Button>
                  ) : null}
                  {onArchiveDocumentsToDrive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={archiveBusy}
                      onClick={onArchiveDocumentsToDrive}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <FolderOpen className="h-3.5 w-3.5 text-[#236b58]" />
                      Belge Defterini Arşivle
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* Project Setup, Export, Audit & Offline Sync */}
            <div className="space-y-3 rounded-2xl border border-[#dce7e2] bg-white p-5 shadow-[0_6px_18px_rgba(24,53,46,0.03)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#236b58]" />
                <h3 className="text-sm font-bold text-[#18352e]">
                  Kurulum, Yedekleme &amp; Sistem Araçları
                </h3>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <a
                  href={TEMPLATE_URL}
                  download
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#d6e1dc] bg-[#f8fbf9] px-3 text-xs font-bold text-[#24594a] transition hover:bg-[#edf6f1]"
                >
                  <CloudDownload className="h-3.5 w-3.5" />
                  Excel Şablonunu İndir
                </a>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onTriggerPlanUpload}
                  className="h-9 gap-1.5 rounded-xl border-[#d6e1dc] text-xs font-bold text-[#24594a]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Kurulum Dosyası Yükle
                </Button>
                {onOpenBimImport ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onOpenBimImport}
                    className="h-9 gap-1.5 rounded-xl border-[#b9dbc9] bg-[#eef8f3] text-xs font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    BIM Paketi İçe Aktar (.bim.json)
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onExportExecutiveWorkbook}
                  className="h-9 gap-1.5 rounded-xl border-[#d6e1dc] text-xs font-bold text-[#24594a]"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Yönetici .xlsx Raporu
                </Button>
                {isLive && canEdit && onOpenHistory ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onOpenHistory}
                    className="h-9 gap-1.5 rounded-xl border-[#d6e1dc] text-xs font-bold text-[#24594a]"
                  >
                    <History className="h-3.5 w-3.5" />
                    Denetim Geçmişi (Audit)
                  </Button>
                ) : null}
              </div>

              {/* Connection & Offline Queue */}
              <div className="rounded-xl border border-[#e6eee9] bg-[#f9fcfa] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!isOnline ? (
                      <WifiOff className="h-3.5 w-3.5 text-[#9e3322]" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-[#3f9167]" />
                    )}
                    <span className="font-bold text-[#18352e]">
                      {!isOnline
                        ? 'Çevrimdışı Çalışma Modu'
                        : supabaseConfigured
                          ? 'Bulut Bağlantısı Aktif'
                          : 'Tarayıcı İçi Yerel Demo'}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#5d736c]">
                    Kuyrukta bekleyen: {offlineQueueCount}
                  </span>
                </div>
                {offlineQueueCount > 0 && isOnline && onSyncOfflineQueue ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={syncingOffline}
                    onClick={onSyncOfflineQueue}
                    className="mt-2.5 h-8 gap-1.5 bg-[#236b58] text-xs text-white"
                  >
                    <RefreshCw
                      className={cn(
                        'h-3.5 w-3.5',
                        syncingOffline && 'animate-spin',
                      )}
                    />
                    {syncingOffline
                      ? 'Eşitleniyor…'
                      : 'Çevrimdışı Kuyruğu Eşitle'}
                  </Button>
                ) : null}
              </div>

              {/* Portal Info & Demo Reset */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ebf1ee] pt-3 text-[11px] text-[#5d736c]">
                <div>
                  <p className="font-bold text-[#18352e]">{APP_NAME}</p>
                  <p className="truncate">{getPortalUrl()}</p>
                </div>
                {!isLive && !supabaseConfigured && onResetDemo ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onResetDemo}
                    className="h-8 gap-1.5 border-[#efc4b8] text-xs font-bold text-[#9e3322] hover:bg-[#fff1ed]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Demoyu Sıfırla
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
