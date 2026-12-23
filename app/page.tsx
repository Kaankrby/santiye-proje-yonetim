'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  Bell,
  Briefcase,
  Building2,
  ChevronRight,
  CircleDashed,
  ClipboardCheck,
  ClipboardList,
  CloudDownload,
  ExternalLink,
  Eye,
  FileStack,
  FileText,
  History,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  RotateCcw,
  Settings2,
  Shield,
  ShieldCheck,
  Truck,
  Upload,
  UserCog,
  WifiOff,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';

import { AuthGate, type AuthGateState } from '@/components/auth-gate';
import { BimPackageImportWizard } from '@/components/bim-package-import-wizard';
import { DailyAlertsPanel } from '@/components/daily-alerts-panel';
import { EditorsDrawer } from '@/components/editors-drawer';
import { HistoryDrawer } from '@/components/history-drawer';
import { MyFieldDesk } from '@/components/my-field-desk';
import { ProcurementView } from '@/components/procurement-view';
import {
  ProjectAdminView,
  type AdminTab,
} from '@/components/project-admin-view';
import { ProjectDrawingsView } from '@/components/project-drawings-view';
import { ProjectHeroBanner } from '@/components/project-hero-banner';
import { ReportImportWizard } from '@/components/report-import-wizard';
import { RoomHandoverView } from '@/components/room-handover-view';
import { SiteChatView } from '@/components/site-chat-view';
import {
  WeeklyReportAiPanel,
  type AiMasterSelection,
  type WeeklyReportAiTab,
} from '@/components/weekly-report-ai-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CoordinationView,
  DocumentsView,
  Overview,
  PlanView,
  ReportsView,
  loadDocDriveLinks,
  saveDocDriveLinks,
} from '@/components/workspace-views';
import { buildAssigneeOptions } from '@/lib/assignees';
import {
  buildDailyDigest,
  loadLocalWebhookConfig,
  normalizeWebhookConfig,
  saveLocalWebhookConfig,
  sendDailyDigestWebhook,
  type DailyWebhookConfig,
} from '@/lib/daily-digest';
import {
  buildDocumentsRegisterBundle,
  buildExecutiveArchiveBundle,
  buildKanbanArchiveBundle,
  buildManpowerReportMarkdown,
  buildSiteReportMarkdown,
} from '@/lib/drive-archive';
import {
  isDriveBridgeConfigured,
  uploadBrowserFileToDrive,
  uploadTextReportToDrive,
  uploadXlsxReportToDrive,
} from '@/lib/drive-upload';
import {
  demoDocuments,
  demoProject,
  demoReports,
  demoTasks,
} from '@/lib/demo-data';
import {
  normalizeEditorEmail,
  type MyEditorProfile,
} from '@/lib/editor-access';
import {
  ACCESS_LEVEL_META,
  ADMIN_MODULE_PERMISSIONS,
  canReadModule,
  canWriteModule,
  firstReadableView,
  hasAnyWritePermission,
  loadLocalPermissionProfiles,
  normalizeAccessLevel,
  normalizePermissionProfiles,
  saveLocalPermissionProfiles,
  type AccessLevel,
  type ModulePermissions,
  type PermissionModuleId,
  type PermissionProfile,
} from '@/lib/permissions';
import {
  buildWhatsAppExecutiveSummary,
  exportExecutiveWorkbookXlsx,
} from '@/lib/executive-export';
import {
  TEMPLATE_URL,
  buildCoordination,
  buildDocuments,
  buildWorkstreams,
  formatDateRange,
  getReportSummary,
  type DisplayDocument,
  type TaskPatch,
  type View,
} from '@/lib/format';
import {
  enqueueOfflineItem,
  loadOfflineQueue,
  removeOfflineItem,
  type OfflineQueueItem,
} from '@/lib/offline-queue';
import { type AiMasterMergePlan } from '@/lib/ai-master-sync';
import {
  PLAN_STATUSES,
  parsePlanFile,
  type ConfirmationImport,
  type DocumentImport,
  type PlanImportResult,
  type PlanPackage,
  type ReportImport,
  type TaskImport,
} from '@/lib/plan-import';
import {
  DEFAULT_PROCUREMENT_PACKAGES,
  loadProcurementPackages,
  saveProcurementPackages,
  type ProcurementPackage,
} from '@/lib/procurement';
import {
  applyBimMergePlanWithPermissions,
  type BimApplyReport,
  type BimMergePlan,
} from '@/lib/bim-package-import';
import {
  isLocalPublicDrawingPath,
  mergeFloorPlansByKey,
  packProjectDrawingsState,
  stripDemoDrawingSheets,
  unpackProjectDrawingsState,
  type DrawingFloorPlanVector,
  type ProjectDrawingSheet,
} from '@/lib/project-drawings';
import {
  DEMO_PROJECT_PROFILE,
  createEmptyProjectProfile,
  loadLocalProjectProfile,
  mergeProjectProfile,
  saveLocalProjectProfile,
  type ProjectProfile,
} from '@/lib/project-profile';
import {
  buildBulkKanbanSyncFromRooms,
  buildConfirmationPatchFromPunchUpdate,
  buildKanbanConfirmationFromPunch,
  buildPunchFromKanbanConfirmation,
  buildPunchPatchFromConfirmationUpdate,
  findLinkedConfirmationForPunch,
  findLinkedPunchForConfirmation,
  formatPunchLinkTag,
} from '@/lib/punch-kanban-sync';
import {
  DEFAULT_ROLE_LOCK_CONFIG,
  loadRoleLockConfig,
  saveRoleLockConfig,
  type DisciplineRoleAssignment,
  type RoleLockConfig,
} from '@/lib/role-access';
import {
  APP_NAME,
  APP_SHORT_NAME,
  APP_SUBTITLE,
  resolvePublicAssetUrl,
} from '@/lib/app-config';
import {
  buildRoomCatalogFromSeeds,
  canActorFastTrackHandover,
  type ApprovalRoleId,
  type FieldPhotoAttachment,
  type PunchItem,
  type RoomHandover,
} from '@/lib/room-handover';
import { buildScheduleForecast, filterScheduleByTasks } from '@/lib/schedule';
import {
  DEFAULT_MANPOWER_LOG,
  loadManpowerLog,
  saveManpowerLog,
  type DailyManpowerEntry,
} from '@/lib/site-ops';
import {
  mergeDocumentDriveLinks,
  mergeManpowerLogs,
  mergeProcurementPackages,
  mergeProjectDrawings,
  mergeRoomHandoverConflict,
} from '@/lib/state-merge';
import { mergeDocumentLists, type DocumentPatch } from '@/lib/documents-ops';
import {
  loadLocalAiChatConfig,
  normalizeAiChatConfig,
  saveLocalAiChatConfig,
  type AiChatSharedConfig,
} from '@/lib/ai-chat-engine';
import {
  getActiveBrowserPushEndpoint,
  getNotificationPermissionState,
  isWebPushSupported,
  loadChatNotificationPrefs,
  playChatNotificationChime,
  requestChatNotificationPermission,
  saveChatNotificationPrefs,
  showBrowserChatNotification,
  subscribeBrowserToWebPush,
  unsubscribeBrowserFromWebPush,
  updateAppUnreadBadge,
  type ChatNotificationPrefs,
} from '@/lib/chat-notifications';
import {
  applyChatMessageEdit,
  applyChatMessageSoftDelete,
  buildBroadcastMirrorMessage,
  canActorReadChatChannel,
  createDemoChatState,
  createLocalChatId,
  loadLocalAiTriageRuns,
  loadLocalChatChannels,
  loadLocalChatCursors,
  loadLocalChatMessages,
  saveLocalAiTriageRuns,
  saveLocalChatChannels,
  saveLocalChatCursors,
  saveLocalChatMessages,
  type AiTriageRunRecord,
  type ChatActorAccess,
  type ChatChannel,
  type ChatEntityRef,
  type ChatMessage,
  type ChatReadCursorMap,
} from '@/lib/site-chat';
import {
  applyLiveAiTaskUpdates,
  bulkSeedLiveConfirmations,
  bulkSeedLiveRoomHandovers,
  bulkSyncPermissionProfileMembers,
  bulkUpsertLiveDocuments,
  bulkUpsertLiveRoomHandovers,
  consumePendingDeepLink,
  createLiveDrawingSignedUrls,
  createLiveRoomHandover,
  defaultSupabaseFunctionUrl,
  deleteLiveAllowedEditor,
  deleteLiveChatMessage,
  deleteLivePushSubscription,
  dispatchLiveChatPush,
  editLiveChatMessage,
  fetchLiveAllowedEditors,
  fetchLiveAudits,
  fetchLiveChatMessagesSince,
  fetchLiveChatState,
  fetchLiveRoomHandoverByCode,
  fetchLiveTeamEditors,
  fetchLiveWorkspace,
  fetchMyLiveEditorProfile,
  getLiveSession,
  importLivePlanPackage,
  insertLiveAiTriageRun,
  insertLiveConfirmation,
  insertLiveReports,
  liveProjectCode,
  markLiveChatMessagesProcessed,
  observeLiveSession,
  restoreLiveAudit,
  saveLiveRoomHandover,
  saveLiveTask,
  sendChatRealtimePing,
  sendLiveChatMessage,
  signInWithEmailOtp,
  signInWithGoogle,
  signOutLive,
  subscribeLiveChat,
  subscribeLiveWorkspace,
  supabaseConfigured,
  verifyEmailOtpCode,
  updateLiveAllowedEditor,
  updateLiveConfirmation,
  updateLiveDocument,
  updateLiveDocumentMeta,
  uploadLiveDrawingAsset,
  upsertLiveAllowedEditor,
  upsertLiveChatChannel,
  upsertLiveChatReadCursor,
  upsertLiveDocument,
  upsertLiveProjectAppState,
  upsertLivePushSubscription,
  type LiveAllowedEditor,
  type LiveAuditLog,
  type LiveChatConnectionState,
  type LiveConfirmationPatch,
  type LiveWorkspace,
} from '@/lib/supabase-live';
import {
  SAMPLE_FIELD_ISSUES_CATALOG,
  appendIssueNote,
  nextIssueCode,
  serializeIssueSource,
  type IssueDiscipline,
  type IssueFloor,
} from '@/lib/field-issues';
import { DEFAULT_DRAWING_SHEETS } from '@/lib/sample-drawings-catalog';
import { SAMPLE_ROOM_SEEDS } from '@/lib/sample-rooms-catalog';
import { cn } from '@/lib/utils';

type HomeAuthGateState = AuthGateState | 'authorized';

const demoRoomHandovers: RoomHandover[] =
  buildRoomCatalogFromSeeds(SAMPLE_ROOM_SEEDS);
const initialDemoConfirmations: ConfirmationImport[] = [
  ...SAMPLE_FIELD_ISSUES_CATALOG,
];

const VALID_VIEWS = new Set<View>([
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
]);

const navItems: Array<{
  id: View;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Genel Bakış', icon: LayoutDashboard },
  { id: 'drawings', label: 'Güncel Projeler & Paftalar', icon: Layers },
  { id: 'plan', label: 'Ana İş Planı', icon: ClipboardList },
  { id: 'rooms', label: 'Mahal Teslim & QA/QC', icon: ShieldCheck },
  { id: 'procurement', label: 'Tedarik & İhale', icon: Truck },
  { id: 'reports', label: 'Saha Raporları', icon: FileText },
  { id: 'documents', label: 'Belgeler & Revizyonlar', icon: FileStack },
  { id: 'coordination', label: 'Teyit & Koordinasyon', icon: ClipboardCheck },
  { id: 'chat', label: 'Sohbet & Kanallar', icon: MessageSquare },
  { id: 'admin', label: 'Künye & Yönetim', icon: Settings2 },
];

function normalizeRoleLockConfig(
  raw: unknown,
  fallback: RoleLockConfig,
): RoleLockConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Partial<RoleLockConfig>;
  const assignments = Array.isArray(obj.assignments)
    ? obj.assignments.filter((item): item is DisciplineRoleAssignment =>
        Boolean(
          item &&
          typeof item.email === 'string' &&
          item.email.trim() &&
          typeof item.role === 'string' &&
          item.role.trim(),
        ),
      )
    : fallback.assignments;
  return {
    enforced:
      typeof obj.enforced === 'boolean' ? obj.enforced : fallback.enforced,
    assignments,
  };
}

function mergeEditorRolesIntoRoleLockConfig(
  baseConfig: RoleLockConfig,
  editors: readonly LiveAllowedEditor[],
  removedEmail?: string,
): RoleLockConfig {
  const byEmail = new Map<string, DisciplineRoleAssignment>();
  for (const item of baseConfig.assignments) {
    const key = normalizeEditorEmail(item.email);
    if (key) {
      byEmail.set(key, { ...item, email: key });
    }
  }
  if (removedEmail) {
    byEmail.delete(normalizeEditorEmail(removedEmail));
  }
  for (const editor of editors) {
    const key = normalizeEditorEmail(editor.email);
    if (!key) continue;
    if (editor.disciplineRole) {
      byEmail.set(key, {
        email: key,
        role: editor.disciplineRole,
        label: editor.label || editor.roleTitle || undefined,
      });
    } else {
      byEmail.delete(key);
    }
  }
  return {
    enforced: baseConfig.enforced,
    assignments: Array.from(byEmail.values()),
  };
}

function mergePendingTaskEdits(
  fetchedTasks: TaskImport[],
  currentTasks: TaskImport[],
  pendingPatches: Map<string, TaskPatch>,
  inFlightCodes: Set<string>,
): TaskImport[] {
  if (!pendingPatches.size && !inFlightCodes.size) {
    return fetchedTasks;
  }
  const currentByCode = new Map(currentTasks.map((task) => [task.code, task]));
  return fetchedTasks.map((task) => {
    const inFlight = inFlightCodes.has(task.code);
    const pending = pendingPatches.get(task.code);
    if (!inFlight && !pending) return task;
    const localTask = currentByCode.get(task.code);
    const base =
      inFlight && localTask
        ? {
            ...task,
            progress: localTask.progress,
            status: localTask.status,
            delayDays: localTask.delayDays,
            note: localTask.note,
            startDate: localTask.startDate,
            endDate: localTask.endDate,
          }
        : task;
    return pending ? { ...base, ...pending } : base;
  });
}

function makePinPunchId(): string {
  return `punch-pin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function isDemoManpowerEntry(entry: DailyManpowerEntry): boolean {
  return DEFAULT_MANPOWER_LOG.some(
    (demo) =>
      demo.date === entry.date &&
      demo.weather === entry.weather &&
      demo.note === entry.note,
  );
}

function isDemoProcurementPackage(pkg: ProcurementPackage): boolean {
  return DEFAULT_PROCUREMENT_PACKAGES.some(
    (demo) =>
      demo.code === pkg.code &&
      demo.title === pkg.title &&
      demo.fieldNote === pkg.fieldNote,
  );
}

function buildViewHistoryUrl(view: View, roomCode?: string): string {
  if (typeof window === 'undefined') return '/';
  const pathname = window.location.pathname || '/';
  if (view === 'rooms' && roomCode?.trim()) {
    return `${pathname}?room=${encodeURIComponent(roomCode.trim())}`;
  }
  if (view === 'overview') return pathname;
  return `${pathname}?view=${encodeURIComponent(view)}`;
}

export default function Home() {
  const [reportWizardOpen, setReportWizardOpen] = useState(false);
  const [weeklyAiPanel, setWeeklyAiPanel] = useState<{
    open: boolean;
    tab: WeeklyReportAiTab;
    nonce: number;
  }>({ open: false, tab: 'weekly', nonce: 0 });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return (
        window.localStorage.getItem('santiye_desktop_sidebar_collapsed_v1') ===
        '1'
      );
    } catch {
      return false;
    }
  });
  const [activeView, setActiveView] = useState<View>(() => {
    if (typeof window === 'undefined') return 'overview';
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')?.trim()) return 'rooms';
    const viewParam = params.get('view')?.trim() as View | undefined;
    return viewParam && VALID_VIEWS.has(viewParam) ? viewParam : 'overview';
  });
  const [filter, setFilter] = useState('Tümü');
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [activePackage, setActivePackage] = useState<PlanPackage | null>(null);
  const [demoTaskState, setDemoTaskState] = useState<TaskImport[]>(demoTasks);
  const [demoConfirmationState, setDemoConfirmationState] = useState<
    ConfirmationImport[]
  >(initialDemoConfirmations);
  const [demoRoomsState, setDemoRoomsState] =
    useState<RoomHandover[]>(demoRoomHandovers);
  const [demoReportsState, setDemoReportsState] = useState<ReportImport[]>(
    () => [...demoReports],
  );
  const [demoDocumentsState, setDemoDocumentsState] =
    useState<DocumentImport[]>(demoDocuments);
  const [pendingImport, setPendingImport] = useState<PlanImportResult | null>(
    null,
  );
  const [isReading, setIsReading] = useState(false);
  const [authGateState, setAuthGateState] = useState<HomeAuthGateState>(
    supabaseConfigured ? 'checking' : 'authorized',
  );
  const [authActionBusy, setAuthActionBusy] = useState(false);
  const [myEditorProfile, setMyEditorProfile] =
    useState<MyEditorProfile | null>(null);
  const [liveSession, setLiveSession] = useState<Session | null>(null);
  const [liveCanEdit, setLiveCanEdit] = useState(false);
  const [liveWorkspace, setLiveWorkspace] = useState<LiveWorkspace | null>(
    null,
  );
  const [audits, setAudits] = useState<LiveAuditLog[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [liveIsAdmin, setLiveIsAdmin] = useState(false);
  const [editorsOpen, setEditorsOpen] = useState(false);
  const [editorsLoading, setEditorsLoading] = useState(false);
  const [allowedEditors, setAllowedEditors] = useState<LiveAllowedEditor[]>([]);
  const [liveStatus, setLiveStatus] = useState<
    'disabled' | 'loading' | 'readonly' | 'connected' | 'saving' | 'error'
  >(supabaseConfigured ? 'loading' : 'disabled');
  const [deepLinkRoomCode, setDeepLinkRoomCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    return (
      new URLSearchParams(window.location.search).get('room')?.trim() ?? ''
    );
  });
  const [deepLinkRoomNonce, setDeepLinkRoomNonce] = useState(0);
  const [deepLinkKanbanCode, setDeepLinkKanbanCode] = useState('');
  const [deepLinkChatChannelSlug, setDeepLinkChatChannelSlug] = useState(() => {
    if (typeof window === 'undefined') return '';
    return (
      new URLSearchParams(window.location.search).get('channel')?.trim() ?? ''
    );
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() =>
    loadOfflineQueue(),
  );
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [manpowerEntries, setManpowerEntries] = useState<DailyManpowerEntry[]>(
    () => loadManpowerLog({ useDefaults: !supabaseConfigured }),
  );
  const [procurementPackages, setProcurementPackages] = useState<
    ProcurementPackage[]
  >(() => loadProcurementPackages({ useDefaults: !supabaseConfigured }));
  const [docDriveLinks, setDocDriveLinks] = useState<Record<string, string>>(
    () => loadDocDriveLinks(),
  );
  const [drawingSheets, setDrawingSheets] = useState<ProjectDrawingSheet[]>(
    () => (supabaseConfigured ? [] : [...DEFAULT_DRAWING_SHEETS]),
  );
  const [drawingFloorPlansByKey, setDrawingFloorPlansByKey] = useState<
    Record<string, DrawingFloorPlanVector>
  >({});
  const [bimWizardOpen, setBimWizardOpen] = useState(false);
  const [drawingSignedUrls, setDrawingSignedUrls] = useState<
    Record<string, string>
  >({});
  const [drawingUrlsLoading, setDrawingUrlsLoading] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [clientExecutiveMode, setClientExecutiveMode] = useState(false);
  const autoClientModeAppliedRef = useRef(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('identity');
  const [projectProfile, setProjectProfile] = useState<ProjectProfile>(() =>
    loadLocalProjectProfile({
      projectCode: liveProjectCode,
      useDefaults: !supabaseConfigured,
    }),
  );
  const projectProfileRef = useRef(projectProfile);
  const [roleLockConfig, setRoleLockConfig] = useState<RoleLockConfig>(() =>
    loadRoleLockConfig(),
  );
  const [permissionProfiles, setPermissionProfiles] = useState<
    PermissionProfile[]
  >(() => loadLocalPermissionProfiles());
  const [aiChatConfig, setAiChatConfig] = useState<AiChatSharedConfig>(() =>
    loadLocalAiChatConfig(),
  );
  const [chatTableReady, setChatTableReady] = useState(false);
  const [chatConnectionState, setChatConnectionState] =
    useState<LiveChatConnectionState>('polling');
  const [chatNotifPrefs, setChatNotifPrefs] = useState<ChatNotificationPrefs>(
    () => loadChatNotificationPrefs(),
  );
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getNotificationPermissionState());
  const [pushBusy, setPushBusy] = useState(false);
  const [chatChannels, setChatChannels] = useState<ChatChannel[]>(() =>
    loadLocalChatChannels(),
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() =>
    loadLocalChatMessages(liveProjectCode),
  );
  const [chatCursors, setChatCursors] = useState<ChatReadCursorMap>(() =>
    loadLocalChatCursors(),
  );
  const [aiTriageRuns, setAiTriageRuns] = useState<AiTriageRunRecord[]>(() =>
    loadLocalAiTriageRuns(),
  );
  const [webhookConfig, setWebhookConfig] = useState<DailyWebhookConfig>(() =>
    loadLocalWebhookConfig(),
  );
  const webhookConfigRef = useRef(webhookConfig);
  const chatNotifPrefsRef = useRef(chatNotifPrefs);
  const activeViewRef = useRef(activeView);
  const activeChatChannelIdRef = useRef('');
  const chatChannelsRef = useRef(chatChannels);
  const seenChatMessageIdsRef = useRef<Set<string>>(new Set());
  const chatHydratedRef = useRef(false);
  const latestChatTimestampRef = useRef('');
  const chatDeltaInFlightRef = useRef(false);
  const autoWebhookAttemptedDateRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const kanbanArchiveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const authSeqRef = useRef(0);
  const authGateStateRef = useRef<HomeAuthGateState>(authGateState);
  const liveSessionRef = useRef<Session | null>(null);
  const myEditorProfileRef = useRef<MyEditorProfile | null>(null);
  const manpowerEntriesRef = useRef(manpowerEntries);
  const procurementPackagesRef = useRef(procurementPackages);
  const docDriveLinksRef = useRef(docDriveLinks);
  const drawingSheetsRef = useRef(drawingSheets);
  const drawingFloorPlansByKeyRef = useRef(drawingFloorPlansByKey);
  const drawingSignedUrlsRef = useRef(drawingSignedUrls);
  const attemptedDrawingPathsRef = useRef<Set<string>>(new Set());
  const liveWorkspaceRef = useRef<LiveWorkspace | null>(null);
  const liveCanEditRef = useRef(false);
  const liveSaveTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const liveSavePatches = useRef(new Map<string, TaskPatch>());
  const inFlightTaskSaves = useRef(new Set<string>());
  const roomSaveTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const pendingRoomSaves = useRef(new Map<string, RoomHandover>());
  const inFlightRoomSaves = useRef(new Set<string>());

  function setDesktopSidebarCollapsed(next: boolean) {
    setSidebarCollapsed(next);
    try {
      window.localStorage.setItem(
        'santiye_desktop_sidebar_collapsed_v1',
        next ? '1' : '0',
      );
    } catch {
      // ignore storage errors
    }
  }

  function toggleDesktopSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(
          'santiye_desktop_sidebar_collapsed_v1',
          next ? '1' : '0',
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  useEffect(() => {
    liveWorkspaceRef.current = liveWorkspace;
  }, [liveWorkspace]);

  useEffect(() => {
    liveCanEditRef.current = liveCanEdit;
  }, [liveCanEdit]);

  useEffect(() => {
    myEditorProfileRef.current = myEditorProfile;
  }, [myEditorProfile]);

  useEffect(() => {
    liveSessionRef.current = liveSession;
  }, [liveSession]);

  useEffect(() => {
    authGateStateRef.current = authGateState;
  }, [authGateState]);

  useEffect(() => {
    manpowerEntriesRef.current = manpowerEntries;
  }, [manpowerEntries]);

  useEffect(() => {
    procurementPackagesRef.current = procurementPackages;
  }, [procurementPackages]);

  useEffect(() => {
    docDriveLinksRef.current = docDriveLinks;
  }, [docDriveLinks]);

  useEffect(() => {
    drawingSheetsRef.current = drawingSheets;
  }, [drawingSheets]);

  useEffect(() => {
    drawingFloorPlansByKeyRef.current = drawingFloorPlansByKey;
  }, [drawingFloorPlansByKey]);

  useEffect(() => {
    if (!bimWizardOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBimWizardOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bimWizardOpen]);

  useEffect(() => {
    drawingSignedUrlsRef.current = drawingSignedUrls;
  }, [drawingSignedUrls]);

  useEffect(() => {
    webhookConfigRef.current = webhookConfig;
  }, [webhookConfig]);

  useEffect(() => {
    chatNotifPrefsRef.current = chatNotifPrefs;
  }, [chatNotifPrefs]);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  const shellOverlayRef = useRef({
    weeklyAiOpen: false,
    reportWizardOpen: false,
    editorsOpen: false,
    historyOpen: false,
    alertsOpen: false,
    mobileMenuOpen: false,
  });
  const hasShellOverlay =
    weeklyAiPanel.open ||
    reportWizardOpen ||
    editorsOpen ||
    historyOpen ||
    alertsOpen ||
    mobileMenuOpen;

  useEffect(() => {
    shellOverlayRef.current = {
      weeklyAiOpen: weeklyAiPanel.open,
      reportWizardOpen,
      editorsOpen,
      historyOpen,
      alertsOpen,
      mobileMenuOpen,
    };
  }, [
    weeklyAiPanel.open,
    reportWizardOpen,
    editorsOpen,
    historyOpen,
    alertsOpen,
    mobileMenuOpen,
  ]);

  const historySeededRef = useRef(false);
  const lastRootBackAtRef = useRef(0);
  const rootBackNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Seed a root history guard on first mount so pressing mobile Back navigates cleanly inside the SPA instead of reloading/exiting
  useEffect(() => {
    if (typeof window === 'undefined' || historySeededRef.current) return;
    historySeededRef.current = true;
    const current = (window.history.state ?? {}) as Record<string, unknown>;
    if (!current.santiyeEntry) {
      const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const initialView = activeViewRef.current;
      if (initialView === 'overview') {
        window.history.replaceState(
          {
            ...current,
            santiyeEntry: true,
            santiyeRoot: true,
            santiyeView: 'overview',
          },
          '',
          currentUrl,
        );
        window.history.pushState(
          {
            santiyeEntry: true,
            santiyeGuard: true,
            santiyeView: 'overview',
          },
          '',
          currentUrl,
        );
      } else {
        window.history.replaceState(
          {
            ...current,
            santiyeEntry: true,
            santiyeRoot: true,
            santiyeView: 'overview',
          },
          '',
          window.location.pathname || '/',
        );
        window.history.pushState(
          {
            santiyeEntry: true,
            santiyeView: initialView,
          },
          '',
          currentUrl,
        );
      }
    }
  }, []);

  // Push a single guard entry while any shell modal/drawer is open
  useEffect(() => {
    if (!hasShellOverlay || typeof window === 'undefined') return;
    const current = (window.history.state ?? {}) as Record<string, unknown>;
    if (current.santiyeOverlay === 'shell') return;
    window.history.pushState(
      {
        ...current,
        santiyeEntry: true,
        santiyeView: activeViewRef.current,
        santiyeOverlay: 'shell',
      },
      '',
    );
  }, [hasShellOverlay]);

  // Handle mobile hardware/browser Back button: close shell drawers first, then navigate SPA views, then require double-back to exit
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (event: PopStateEvent) => {
      const shell = shellOverlayRef.current;
      const anyShellOpen =
        shell.weeklyAiOpen ||
        shell.reportWizardOpen ||
        shell.editorsOpen ||
        shell.historyOpen ||
        shell.alertsOpen ||
        shell.mobileMenuOpen;

      if (anyShellOpen) {
        let remainingShell = false;
        if (shell.weeklyAiOpen) {
          setWeeklyAiPanel((prev) => ({ ...prev, open: false }));
          remainingShell =
            shell.reportWizardOpen ||
            shell.editorsOpen ||
            shell.historyOpen ||
            shell.alertsOpen ||
            shell.mobileMenuOpen;
        } else if (shell.reportWizardOpen) {
          setReportWizardOpen(false);
          remainingShell =
            shell.editorsOpen ||
            shell.historyOpen ||
            shell.alertsOpen ||
            shell.mobileMenuOpen;
        } else if (shell.editorsOpen) {
          setEditorsOpen(false);
          remainingShell =
            shell.historyOpen || shell.alertsOpen || shell.mobileMenuOpen;
        } else if (shell.historyOpen) {
          setHistoryOpen(false);
          remainingShell = shell.alertsOpen || shell.mobileMenuOpen;
        } else if (shell.alertsOpen) {
          setAlertsOpen(false);
          remainingShell = shell.mobileMenuOpen;
        } else if (shell.mobileMenuOpen) {
          setMobileMenuOpen(false);
          remainingShell = false;
        }

        if (remainingShell) {
          const current = (window.history.state ?? {}) as Record<
            string,
            unknown
          >;
          if (current.santiyeOverlay !== 'shell') {
            window.history.pushState(
              {
                ...current,
                santiyeEntry: true,
                santiyeView: activeViewRef.current,
                santiyeOverlay: 'shell',
              },
              '',
            );
          }
        }
        event.stopImmediatePropagation();
        return;
      }

      const state = (event.state ?? null) as {
        santiyeView?: string;
        santiyeRoot?: boolean;
      } | null;

      if (state?.santiyeView && VALID_VIEWS.has(state.santiyeView as View)) {
        const targetView = state.santiyeView as View;
        if (targetView !== activeViewRef.current) {
          setActiveView(targetView);
          setMobileMenuOpen(false);
          if (state.santiyeRoot) {
            window.history.pushState(
              {
                santiyeEntry: true,
                santiyeGuard: true,
                santiyeView: targetView,
              },
              '',
              buildViewHistoryUrl(targetView),
            );
          }
          return;
        }

        if (state.santiyeRoot && activeViewRef.current === 'overview') {
          const now = Date.now();
          if (now - lastRootBackAtRef.current > 2500) {
            lastRootBackAtRef.current = now;
            window.history.pushState(
              {
                santiyeEntry: true,
                santiyeGuard: true,
                santiyeView: 'overview',
              },
              '',
              window.location.pathname || '/',
            );
            const msg = 'Uygulamadan çıkmak için Geri tuşuna tekrar basın.';
            setNotice(msg);
            if (rootBackNoticeTimerRef.current) {
              clearTimeout(rootBackNoticeTimerRef.current);
            }
            rootBackNoticeTimerRef.current = setTimeout(() => {
              setNotice((prev) => (prev === msg ? null : prev));
            }, 2500);
          } else {
            lastRootBackAtRef.current = 0;
            window.history.back();
          }
          return;
        }
      } else if (!state?.santiyeView && activeViewRef.current !== 'overview') {
        setActiveView('overview');
        window.history.pushState(
          {
            santiyeEntry: true,
            santiyeGuard: true,
            santiyeView: 'overview',
          },
          '',
          window.location.pathname || '/',
        );
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (rootBackNoticeTimerRef.current) {
        clearTimeout(rootBackNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    chatChannelsRef.current = chatChannels;
  }, [chatChannels]);

  // PWA Service Worker registration, push notification deep-link bridge, online/offline tracking, pagehide draft guard & Ctrl/Cmd+B shortcut
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleSwMessage = (event: MessageEvent) => {
      const payload = event.data as {
        type?: string;
        channelSlug?: string;
        channelId?: string;
      } | null;
      if (payload?.type === 'OPEN_CHAT_CHANNEL') {
        const target = payload.channelSlug || payload.channelId || '';
        if (target) setDeepLinkChatChannelSlug(target);
        if (activeViewRef.current !== 'chat') {
          window.history.pushState(
            { santiyeEntry: true, santiyeView: 'chat' },
            '',
            buildViewHistoryUrl('chat'),
          );
        }
        setActiveView('chat');
      }
    };
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker
        .register(resolvePublicAssetUrl('sw.js'))
        .catch(() => undefined);
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const flushUnsavedDraftsToOfflineQueue = () => {
      if (!liveCanEditRef.current) return;
      let queuedAny = false;
      pendingRoomSaves.current.forEach((draft, code) => {
        enqueueOfflineItem({
          kind: 'room_update',
          entityKey: code,
          payload: draft,
        });
        queuedAny = true;
      });
      liveSavePatches.current.forEach((patch, code) => {
        enqueueOfflineItem({
          kind: 'task_update',
          entityKey: code,
          payload: {
            taskCode: code,
            patch: patch as Record<string, unknown>,
          },
        });
        queuedAny = true;
      });
      if (queuedAny) {
        setOfflineQueue(loadOfflineQueue());
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        event.preventDefault();
        toggleDesktopSidebar();
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('pagehide', flushUnsavedDraftsToOfflineQueue);
    window.addEventListener('beforeunload', flushUnsavedDraftsToOfflineQueue);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pagehide', flushUnsavedDraftsToOfflineQueue);
      window.removeEventListener(
        'beforeunload',
        flushUnsavedDraftsToOfflineQueue,
      );
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const resetPrivatePortalState = useCallback(
    (
      nextGateState: HomeAuthGateState,
      nextStatus: 'readonly' | 'error' = 'readonly',
    ) => {
      liveCanEditRef.current = false;
      liveWorkspaceRef.current = null;
      myEditorProfileRef.current = null;
      setLiveWorkspace(null);
      setActivePackage(null);
      setAllowedEditors([]);
      setAudits([]);
      setMyEditorProfile(null);
      setLiveCanEdit(false);
      setLiveIsAdmin(false);
      setHistoryOpen(false);
      setEditorsOpen(false);
      setAlertsOpen(false);
      setClientExecutiveMode(false);
      autoClientModeAppliedRef.current = false;
      drawingSignedUrlsRef.current = {};
      setDrawingSignedUrls({});
      attemptedDrawingPathsRef.current.clear();
      const emptyDrawings = supabaseConfigured
        ? []
        : [...DEFAULT_DRAWING_SHEETS];
      drawingSheetsRef.current = emptyDrawings;
      setDrawingSheets(emptyDrawings);
      drawingFloorPlansByKeyRef.current = {};
      setDrawingFloorPlansByKey({});
      setBimWizardOpen(false);
      if (supabaseConfigured) {
        manpowerEntriesRef.current = [];
        setManpowerEntries([]);
        procurementPackagesRef.current = [];
        setProcurementPackages([]);
        const emptyProfile = createEmptyProjectProfile({
          projectCode: liveProjectCode,
        });
        projectProfileRef.current = emptyProfile;
        setProjectProfile(emptyProfile);
      }
      authGateStateRef.current = nextGateState;
      setAuthGateState(nextGateState);
      setLiveStatus(nextStatus);
    },
    [],
  );

  const syncCloudAppState = useCallback(
    (workspace: LiveWorkspace, profile: MyEditorProfile | null) => {
      if (!workspace.appStateReady) return;
      const actorEmail = liveSessionRef.current?.user.email;
      const isAdminActor = Boolean(profile?.isAdmin);
      const accessLevel = normalizeAccessLevel(
        profile?.accessLevel,
        isAdminActor,
      );
      const perms = profile?.modulePermissions;

      const canWriteReports = canWriteModule(
        perms,
        'reports',
        isAdminActor,
        accessLevel,
      );
      const canWriteProcurement = canWriteModule(
        perms,
        'procurement',
        isAdminActor,
        accessLevel,
      );
      const canWriteDocuments = canWriteModule(
        perms,
        'documents',
        isAdminActor,
        accessLevel,
      );
      const canWriteDrawings = canWriteModule(
        perms,
        'drawings',
        isAdminActor,
        accessLevel,
      );

      const serverManpowerRaw = workspace.appState.manpower_log;
      const serverManpower = Array.isArray(serverManpowerRaw)
        ? (serverManpowerRaw as DailyManpowerEntry[])
        : [];
      const localManpower = canWriteReports
        ? manpowerEntriesRef.current.filter(
            (entry) => !isDemoManpowerEntry(entry),
          )
        : [];
      const mergedManpower =
        serverManpower.length > 0
          ? mergeManpowerLogs(serverManpower, localManpower)
          : localManpower;
      manpowerEntriesRef.current = mergedManpower;
      setManpowerEntries(mergedManpower);
      if (canWriteReports) {
        saveManpowerLog(mergedManpower);
        if (
          mergedManpower.length > 0 &&
          (serverManpower.length === 0 ||
            mergedManpower.length > serverManpower.length)
        ) {
          void upsertLiveProjectAppState(
            workspace.projectId,
            'manpower_log',
            mergedManpower,
            actorEmail,
          ).catch(() => undefined);
        }
      }

      const serverProcRaw = workspace.appState.procurement_packages;
      const serverProc = Array.isArray(serverProcRaw)
        ? (serverProcRaw as ProcurementPackage[])
        : [];
      const localProc = canWriteProcurement
        ? procurementPackagesRef.current.filter(
            (pkg) => !isDemoProcurementPackage(pkg),
          )
        : [];
      const mergedProc =
        serverProc.length > 0
          ? mergeProcurementPackages(serverProc, localProc)
          : localProc;
      procurementPackagesRef.current = mergedProc;
      setProcurementPackages(mergedProc);
      if (canWriteProcurement) {
        saveProcurementPackages(mergedProc);
        if (
          mergedProc.length > 0 &&
          (serverProc.length === 0 || mergedProc.length > serverProc.length)
        ) {
          void upsertLiveProjectAppState(
            workspace.projectId,
            'procurement_packages',
            mergedProc,
            actorEmail,
          ).catch(() => undefined);
        }
      }

      const serverLinksRaw = workspace.appState.document_drive_links;
      const serverLinks =
        serverLinksRaw &&
        typeof serverLinksRaw === 'object' &&
        !Array.isArray(serverLinksRaw)
          ? (serverLinksRaw as Record<string, string>)
          : {};
      const mergedLinks = canWriteDocuments
        ? mergeDocumentDriveLinks(serverLinks, docDriveLinksRef.current)
        : serverLinks;
      docDriveLinksRef.current = mergedLinks;
      setDocDriveLinks(mergedLinks);
      if (canWriteDocuments) {
        saveDocDriveLinks(mergedLinks);
        if (Object.keys(mergedLinks).length > Object.keys(serverLinks).length) {
          void upsertLiveProjectAppState(
            workspace.projectId,
            'document_drive_links',
            mergedLinks,
            actorEmail,
          ).catch(() => undefined);
        }
      }

      const unpackedServerDrawings = unpackProjectDrawingsState(
        workspace.appState.project_drawings,
      );
      const rawServerDrawings = unpackedServerDrawings.sheets;
      const serverDrawings = supabaseConfigured
        ? stripDemoDrawingSheets(rawServerDrawings)
        : rawServerDrawings;
      const localDrawings = !canWriteDrawings
        ? []
        : supabaseConfigured
          ? stripDemoDrawingSheets(drawingSheetsRef.current)
          : drawingSheetsRef.current.length > 0
            ? drawingSheetsRef.current
            : [...DEFAULT_DRAWING_SHEETS];
      const mergedDrawings = mergeProjectDrawings(
        serverDrawings,
        localDrawings,
      );
      const mergedFloorPlans = mergeFloorPlansByKey(
        unpackedServerDrawings.floorPlansByKey,
        canWriteDrawings ? drawingFloorPlansByKeyRef.current : {},
      );
      drawingSheetsRef.current = mergedDrawings;
      setDrawingSheets(mergedDrawings);
      drawingFloorPlansByKeyRef.current = mergedFloorPlans;
      setDrawingFloorPlansByKey(mergedFloorPlans);
      const strippedDemoFromServer =
        supabaseConfigured &&
        rawServerDrawings.length !== serverDrawings.length;
      const addedFloorPlansLocally =
        Object.keys(mergedFloorPlans).length >
        Object.keys(unpackedServerDrawings.floorPlansByKey).length;
      if (
        canWriteDrawings &&
        (strippedDemoFromServer ||
          addedFloorPlansLocally ||
          (mergedDrawings.length > 0 &&
            (serverDrawings.length === 0 ||
              mergedDrawings.length > serverDrawings.length)))
      ) {
        void upsertLiveProjectAppState(
          workspace.projectId,
          'project_drawings',
          packProjectDrawingsState(mergedDrawings, mergedFloorPlans),
          actorEmail,
        ).catch(() => undefined);
      }

      const mergedRoleConfig = normalizeRoleLockConfig(
        workspace.appState.role_access_config,
        loadRoleLockConfig(),
      );
      setRoleLockConfig(mergedRoleConfig);
      saveRoleLockConfig(mergedRoleConfig);

      const mergedPermProfiles = normalizePermissionProfiles(
        workspace.appState.permission_profiles,
      );
      setPermissionProfiles(mergedPermProfiles);
      saveLocalPermissionProfiles(mergedPermProfiles);

      if (workspace.appState.ai_chat_config !== undefined) {
        const mergedAiConfig = normalizeAiChatConfig(
          workspace.appState.ai_chat_config,
        );
        setAiChatConfig(mergedAiConfig);
        saveLocalAiChatConfig(mergedAiConfig);
      }

      if (workspace.appState.webhook_config !== undefined || isAdminActor) {
        const mergedWebhook = normalizeWebhookConfig(
          workspace.appState.webhook_config ?? loadLocalWebhookConfig(),
        );
        webhookConfigRef.current = mergedWebhook;
        setWebhookConfig(mergedWebhook);
        if (isAdminActor) {
          saveLocalWebhookConfig(mergedWebhook);
        }
      }

      const profileFallback = createEmptyProjectProfile({
        projectCode: workspace.package.project.code,
        projectName: workspace.package.project.name,
        location: workspace.package.project.location,
        contractStart: workspace.package.project.startDate ?? '',
        contractEnd: workspace.package.project.targetDate ?? '',
      });
      const mergedProfile = mergeProjectProfile(
        workspace.appState.project_profile,
        loadLocalProjectProfile({
          projectCode: workspace.package.project.code,
          useDefaults: false,
          fallback: profileFallback,
        }),
        profileFallback,
      );
      projectProfileRef.current = mergedProfile;
      setProjectProfile(mergedProfile);
      saveLocalProjectProfile(mergedProfile, workspace.package.project.code);
    },
    [],
  );

  const refreshLiveWorkspace = useCallback(
    async (code = liveProjectCode) => {
      if (!supabaseConfigured || authGateStateRef.current !== 'authorized') {
        return null;
      }
      try {
        const workspace = await fetchLiveWorkspace(code, {
          includePrivate: true,
        });
        if (authGateStateRef.current !== 'authorized') return null;
        if (workspace) {
          const mergedRooms = workspace.roomHandovers.map((room) => {
            const pending = pendingRoomSaves.current.get(room.code);
            return pending ? mergeRoomHandoverConflict(room, pending) : room;
          });
          const mergedWorkspace: LiveWorkspace = {
            ...workspace,
            roomHandovers: mergedRooms,
          };
          liveWorkspaceRef.current = mergedWorkspace;
          setLiveWorkspace(mergedWorkspace);
          setActivePackage((current) => {
            const currentTasks = current?.tasks ?? [];
            const mergedTasks = mergePendingTaskEdits(
              workspace.package.tasks,
              currentTasks,
              liveSavePatches.current,
              inFlightTaskSaves.current,
            );
            return {
              ...workspace.package,
              tasks: mergedTasks,
            };
          });
          syncCloudAppState(mergedWorkspace, myEditorProfileRef.current);
          void fetchLiveAudits(workspace.projectId)
            .then(setAudits)
            .catch(() => undefined);
          void fetchLiveTeamEditors()
            .then((team) => {
              setAllowedEditors(team);
              const baseRoleConfig = normalizeRoleLockConfig(
                mergedWorkspace.appState.role_access_config,
                loadRoleLockConfig(),
              );
              const mergedRole = mergeEditorRolesIntoRoleLockConfig(
                baseRoleConfig,
                team,
              );
              setRoleLockConfig(mergedRole);
              saveRoleLockConfig(mergedRole);
            })
            .catch(() => undefined);
          setLiveStatus((current) =>
            current === 'saving' ? current : 'connected',
          );
        } else {
          setLiveStatus('readonly');
        }
        return workspace;
      } catch (error) {
        setLiveStatus('error');
        setNotice(
          `Canlı çalışma alanı okunamadı: ${error instanceof Error ? error.message : 'bilinmeyen bağlantı hatası'}.`,
        );
        return null;
      }
    },
    [syncCloudAppState],
  );

  const verifySessionAndLoadWorkspace = useCallback(
    async (
      session: Session | null,
      seq: number,
      isActive: () => boolean = () => true,
      options: { showCheckingSpinner?: boolean; forceRefresh?: boolean } = {},
    ) => {
      if (!supabaseConfigured) return;
      if (!isActive() || seq !== authSeqRef.current) return;

      if (!session) {
        liveSessionRef.current = null;
        setLiveSession(null);
        resetPrivatePortalState('unauthenticated');
        return;
      }

      const previousEmail = normalizeEditorEmail(
        liveSessionRef.current?.user.email ?? '',
      );
      const nextEmail = normalizeEditorEmail(session.user.email ?? '');
      const sameAuthorizedUser =
        authGateStateRef.current === 'authorized' &&
        Boolean(liveWorkspaceRef.current) &&
        previousEmail !== '' &&
        previousEmail === nextEmail;

      liveSessionRef.current = session;
      setLiveSession(session);

      if (options.showCheckingSpinner || !sameAuthorizedUser) {
        authGateStateRef.current = 'checking';
        setAuthGateState('checking');
      }

      const profile = await fetchMyLiveEditorProfile();
      if (!isActive() || seq !== authSeqRef.current) return;

      if (!profile.authorized) {
        resetPrivatePortalState('unauthorized');
        return;
      }

      const accessLevel = normalizeAccessLevel(
        profile.accessLevel,
        profile.isAdmin,
      );
      const canEditAny =
        typeof profile.canEdit === 'boolean'
          ? profile.canEdit
          : hasAnyWritePermission(
              profile.modulePermissions,
              profile.isAdmin,
              accessLevel,
            );

      myEditorProfileRef.current = profile;
      liveCanEditRef.current = canEditAny;
      setMyEditorProfile(profile);
      setLiveCanEdit(canEditAny);
      setLiveIsAdmin(profile.isAdmin);
      if (!profile.isAdmin) {
        setEditorsOpen(false);
      }

      if (profile.email && profile.disciplineRole && accessLevel !== 'viewer') {
        const curRoleConfig = loadRoleLockConfig();
        saveRoleLockConfig(
          mergeEditorRolesIntoRoleLockConfig(curRoleConfig, [
            {
              email: profile.email,
              label: profile.label,
              isAdmin: profile.isAdmin,
              createdAt: '',
              roleKey: profile.roleKey,
              roleTitle: profile.roleTitle,
              disciplineRole: profile.disciplineRole,
            },
          ]),
        );
      }

      authGateStateRef.current = 'authorized';
      setAuthGateState('authorized');

      if (typeof window !== 'undefined') {
        const currentParams = new URLSearchParams(window.location.search);
        const hasUrlRoom = Boolean(currentParams.get('room')?.trim());
        const hasUrlChannel = Boolean(currentParams.get('channel')?.trim());
        const pending = consumePendingDeepLink();
        if (!hasUrlRoom && !hasUrlChannel && pending) {
          if (pending.room) {
            setDeepLinkRoomCode(pending.room);
            setDeepLinkRoomNonce((n) => n + 1);
            setActiveView('rooms');
            window.history.replaceState(
              { santiyeEntry: true, santiyeView: 'rooms' },
              '',
              `${window.location.pathname}?room=${encodeURIComponent(pending.room)}`,
            );
          } else if (pending.channel) {
            setDeepLinkChatChannelSlug(pending.channel);
            setActiveView('chat');
            window.history.replaceState(
              { santiyeEntry: true, santiyeView: 'chat' },
              '',
              `${window.location.pathname}?channel=${encodeURIComponent(pending.channel)}`,
            );
          } else if (pending.view && VALID_VIEWS.has(pending.view as View)) {
            const targetView = pending.view as View;
            setActiveView(targetView);
            window.history.replaceState(
              { santiyeEntry: true, santiyeView: targetView },
              '',
              buildViewHistoryUrl(targetView),
            );
          }
        }
      }

      if (options.forceRefresh || !sameAuthorizedUser) {
        setLiveStatus('loading');
        await refreshLiveWorkspace(
          liveWorkspaceRef.current?.package.project.code ?? liveProjectCode,
        );
      }
    },
    [refreshLiveWorkspace, resetPrivatePortalState],
  );

  const handleRetryAuthCheck = useCallback(async () => {
    if (!supabaseConfigured) return;
    const retrySeq = ++authSeqRef.current;
    setAuthActionBusy(true);
    setNotice(null);
    authGateStateRef.current = 'checking';
    setAuthGateState('checking');
    try {
      const session = await getLiveSession();
      await verifySessionAndLoadWorkspace(session, retrySeq, () => true, {
        showCheckingSpinner: true,
        forceRefresh: true,
      });
    } catch (error: unknown) {
      if (retrySeq !== authSeqRef.current) return;
      resetPrivatePortalState('error', 'error');
      setNotice(
        `Erişim doğrulanamadı: ${error instanceof Error ? error.message : 'bilinmeyen yetki hatası'}.`,
      );
    } finally {
      setAuthActionBusy(false);
    }
  }, [resetPrivatePortalState, verifySessionAndLoadWorkspace]);

  useEffect(() => {
    if (
      myEditorProfile?.roleKey === 'isveren' &&
      !autoClientModeAppliedRef.current
    ) {
      autoClientModeAppliedRef.current = true;
      setClientExecutiveMode(true);
    }
  }, [myEditorProfile?.roleKey]);

  useEffect(() => {
    if (!mobileMenuOpen && !historyOpen && !editorsOpen && !alertsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        setHistoryOpen(false);
        setEditorsOpen(false);
        setAlertsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen, historyOpen, editorsOpen, alertsOpen]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    let active = true;
    const initSeq = ++authSeqRef.current;
    void (async () => {
      const session = await getLiveSession();
      await verifySessionAndLoadWorkspace(session, initSeq, () => active, {
        showCheckingSpinner: true,
      });
    })().catch((error: unknown) => {
      if (!active || initSeq !== authSeqRef.current) return;
      resetPrivatePortalState('error', 'error');
      setNotice(
        `Supabase oturum ve yetki doğrulaması tamamlanamadı: ${error instanceof Error ? error.message : 'bilinmeyen bağlantı hatası'}.`,
      );
    });
    const stopAuth = observeLiveSession((session) => {
      const eventSeq = ++authSeqRef.current;
      void verifySessionAndLoadWorkspace(session, eventSeq, () => active).catch(
        (error: unknown) => {
          if (!active || eventSeq !== authSeqRef.current) return;
          resetPrivatePortalState('error', 'error');
          setNotice(
            `Kullanıcı yetkisi doğrulanamadı: ${error instanceof Error ? error.message : 'bilinmeyen yetki hatası'}.`,
          );
        },
      );
    });
    return () => {
      active = false;
      stopAuth();
    };
  }, [resetPrivatePortalState, verifySessionAndLoadWorkspace]);

  useEffect(() => {
    if (!liveWorkspace?.projectId) return;
    return subscribeLiveWorkspace(liveWorkspace.projectId, () => {
      void refreshLiveWorkspace(liveWorkspace.package.project.code);
    });
  }, [
    liveWorkspace?.projectId,
    liveWorkspace?.package.project.code,
    refreshLiveWorkspace,
  ]);

  const recordAndAlertIncomingChatMessages = useCallback(
    (
      incoming: ChatMessage[],
      currentUserEmail?: string | null,
      options?: { isInitialHydration?: boolean },
    ) => {
      const seen = seenChatMessageIdsRef.current;
      const newlyArrived: ChatMessage[] = [];
      let latestIso = latestChatTimestampRef.current;

      for (const msg of incoming) {
        if (msg.createdAt && (!latestIso || msg.createdAt > latestIso)) {
          latestIso = msg.createdAt;
        }
        if (!seen.has(msg.id)) {
          seen.add(msg.id);
          newlyArrived.push(msg);
        }
      }
      latestChatTimestampRef.current = latestIso;

      if (options?.isInitialHydration) {
        chatHydratedRef.current = true;
        return;
      }
      if (!chatHydratedRef.current || newlyArrived.length === 0) {
        return;
      }

      const myEmail = (currentUserEmail ?? '').trim().toLowerCase();
      const actionable = newlyArrived.filter(
        (m) =>
          !m.deletedAt &&
          !m.broadcastFromMessageId &&
          m.messageType !== 'system_ai_receipt' &&
          m.authorEmail.toLowerCase() !== myEmail,
      );
      if (actionable.length === 0) return;

      const latest = actionable[actionable.length - 1];
      const channel = chatChannelsRef.current.find(
        (c) => c.id === latest.channelId,
      );
      const isHidden =
        typeof document !== 'undefined' ? document.hidden : false;
      const lookingAtSameChannel =
        !isHidden &&
        activeViewRef.current === 'chat' &&
        activeChatChannelIdRef.current === latest.channelId;

      const prefs = chatNotifPrefsRef.current;
      if (prefs.soundEnabled && (isHidden || !lookingAtSameChannel)) {
        playChatNotificationChime();
      }
      if (
        prefs.browserAlertsEnabled &&
        getNotificationPermissionState() === 'granted' &&
        (isHidden || !lookingAtSameChannel)
      ) {
        const chName = channel?.name ?? 'Saha Sohbet';
        const chSlug = channel?.slug ?? '';
        void showBrowserChatNotification({
          title: `${chName} · ${latest.authorName}`,
          body: latest.body.slice(0, 140),
          channelSlug: chSlug,
          channelId: latest.channelId,
          onFallbackClick: () => {
            if (chSlug) setDeepLinkChatChannelSlug(chSlug);
            if (
              typeof window !== 'undefined' &&
              activeViewRef.current !== 'chat'
            ) {
              window.history.pushState(
                { santiyeEntry: true, santiyeView: 'chat' },
                '',
                buildViewHistoryUrl('chat'),
              );
            }
            setActiveView('chat');
          },
        });
      }
    },
    [],
  );

  const refreshLiveChat = useCallback(
    async (projectId: string, userEmail?: string | null) => {
      try {
        const res = await fetchLiveChatState(projectId, userEmail);
        setChatTableReady(res.chatTableReady);
        if (res.chatTableReady) {
          chatChannelsRef.current = res.channels;
          setChatChannels(res.channels);
          setChatMessages(res.messages);
          setChatCursors((prev) => ({ ...prev, ...res.cursors }));
          setAiTriageRuns(res.runs);
          recordAndAlertIncomingChatMessages(res.messages, userEmail);
        }
      } catch {
        // Keep current chat state on transient network hiccups
      }
    },
    [recordAndAlertIncomingChatMessages],
  );

  const syncChatDelta = useCallback(
    async (projectId: string, userEmail?: string | null): Promise<number> => {
      if (chatDeltaInFlightRef.current) return 0;
      const sinceIso = latestChatTimestampRef.current;
      if (!sinceIso) {
        await refreshLiveChat(projectId, userEmail);
        return 0;
      }
      chatDeltaInFlightRef.current = true;
      try {
        const delta = await fetchLiveChatMessagesSince(projectId, sinceIso);
        if (delta.length === 0) return 0;
        setChatMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const uniqueNew = delta.filter((m) => !existingIds.has(m.id));
          if (uniqueNew.length === 0) return prev;
          return [...prev, ...uniqueNew].sort((a, b) =>
            a.createdAt.localeCompare(b.createdAt),
          );
        });
        recordAndAlertIncomingChatMessages(delta, userEmail);
        return delta.length;
      } catch {
        return 0;
      } finally {
        chatDeltaInFlightRef.current = false;
      }
    },
    [recordAndAlertIncomingChatMessages, refreshLiveChat],
  );

  useEffect(() => {
    if (!liveWorkspace?.projectId) return;
    let active = true;
    const pid = liveWorkspace.projectId;
    const email = liveSession?.user.email ?? null;
    const accessToken = liveSession?.access_token ?? null;
    chatHydratedRef.current = false;
    seenChatMessageIdsRef.current.clear();
    latestChatTimestampRef.current = '';

    void fetchLiveChatState(pid, email)
      .then((res) => {
        if (!active) return;
        setChatTableReady(res.chatTableReady);
        if (res.chatTableReady) {
          chatChannelsRef.current = res.channels;
          setChatChannels(res.channels);
          setChatMessages(res.messages);
          setChatCursors((prev) => ({ ...prev, ...res.cursors }));
          setAiTriageRuns(res.runs);
          recordAndAlertIncomingChatMessages(res.messages, email, {
            isInitialHydration: true,
          });
        }
      })
      .catch(() => undefined);

    const stopChatSub = subscribeLiveChat(
      pid,
      () => {
        void syncChatDelta(pid, email).then((added) => {
          if (active && added === 0) {
            void refreshLiveChat(pid, email);
          }
        });
      },
      {
        accessToken,
        onStatusChange: (nextState) => {
          if (active) setChatConnectionState(nextState);
        },
      },
    );

    const handleWakeCatchup = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void syncChatDelta(pid, email);
      void refreshLiveChat(pid, email);
    };
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        handleWakeCatchup();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWakeCatchup);
    window.addEventListener('online', handleWakeCatchup);

    return () => {
      active = false;
      stopChatSub();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWakeCatchup);
      window.removeEventListener('online', handleWakeCatchup);
    };
  }, [
    liveWorkspace?.projectId,
    liveSession?.user.email,
    liveSession?.access_token,
    recordAndAlertIncomingChatMessages,
    refreshLiveChat,
    syncChatDelta,
  ]);

  // Smart foreground delta polling fallback (4s on chat screen or while reconnecting; 15s on other tabs)
  useEffect(() => {
    if (!liveWorkspace?.projectId || !chatTableReady || !isOnline) return;
    const pid = liveWorkspace.projectId;
    const email = liveSession?.user.email ?? null;
    const intervalMs =
      activeView === 'chat' || chatConnectionState !== 'live' ? 4000 : 15000;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void syncChatDelta(pid, email);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [
    liveWorkspace?.projectId,
    liveSession?.user.email,
    chatTableReady,
    isOnline,
    activeView,
    chatConnectionState,
    syncChatDelta,
  ]);

  // Reconcile actual browser PushManager subscription with stored preference
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    void getActiveBrowserPushEndpoint().then((endpoint) => {
      if (!active) return;
      const perm = getNotificationPermissionState();
      setNotifPermission(perm);
      setChatNotifPrefs((prev) => {
        const nextPushActive = Boolean(endpoint) && perm === 'granted';
        if (prev.webPushActive === nextPushActive) return prev;
        const updated = {
          ...prev,
          webPushActive: nextPushActive,
          browserAlertsEnabled: nextPushActive
            ? true
            : prev.browserAlertsEnabled,
        };
        saveChatNotificationPrefs(updated);
        return updated;
      });
    });
    return () => {
      active = false;
    };
  }, [liveWorkspace?.projectId, aiChatConfig.webPushEnabled]);

  useEffect(
    () => () => {
      liveSaveTimers.current.forEach((timer) => clearTimeout(timer));
      liveSaveTimers.current.clear();
      liveSavePatches.current.clear();
      inFlightTaskSaves.current.clear();
      roomSaveTimers.current.forEach((timer) => clearTimeout(timer));
      roomSaveTimers.current.clear();
      pendingRoomSaves.current.clear();
      inFlightRoomSaves.current.clear();
    },
    [],
  );

  async function flushTaskSave(code: string) {
    liveSaveTimers.current.delete(code);
    if (inFlightTaskSaves.current.has(code)) {
      return;
    }
    inFlightTaskSaves.current.add(code);
    let hadError = false;
    try {
      while (liveSavePatches.current.has(code)) {
        const combinedPatch = liveSavePatches.current.get(code);
        if (!combinedPatch) {
          break;
        }
        const latestWorkspace = liveWorkspaceRef.current;
        if (!latestWorkspace || !liveCanEditRef.current) {
          break;
        }
        const version = latestWorkspace.taskVersions[code];
        if (!version) {
          setNotice(
            'Görev sürümü bulunamadı; canlı çalışma alanı yenileniyor.',
          );
          void refreshLiveWorkspace(latestWorkspace.package.project.code);
          break;
        }
        liveSavePatches.current.delete(code);
        setLiveStatus('saving');
        try {
          const nextVersion = await saveLiveTask(
            latestWorkspace.projectId,
            code,
            version,
            combinedPatch,
          );
          const currentRef = liveWorkspaceRef.current;
          if (currentRef) {
            liveWorkspaceRef.current = {
              ...currentRef,
              taskVersions: {
                ...currentRef.taskVersions,
                [code]: Math.max(
                  currentRef.taskVersions[code] ?? 0,
                  nextVersion,
                ),
              },
            };
          }
          setLiveWorkspace((current) =>
            current
              ? {
                  ...current,
                  taskVersions: {
                    ...current.taskVersions,
                    [code]: Math.max(
                      current.taskVersions[code] ?? 0,
                      nextVersion,
                    ),
                  },
                }
              : current,
          );
        } catch (error: unknown) {
          hadError = true;
          setOfflineQueue(
            enqueueOfflineItem({
              kind: 'task_update',
              entityKey: code,
              payload: {
                taskCode: code,
                patch: combinedPatch as Record<string, unknown>,
              },
            }),
          );
          liveSavePatches.current.delete(code);
          setLiveStatus('error');
          setNotice(
            `${error instanceof Error ? error.message : 'Canlı kayıt tamamlanamadı.'} Değişiklik çevrimdışı kuyruğa güvenle kaydedildi.`,
          );
          void refreshLiveWorkspace(latestWorkspace.package.project.code);
          break;
        }
        if (liveSaveTimers.current.has(code)) {
          break;
        }
      }
      if (
        !hadError &&
        liveSavePatches.current.size === 0 &&
        liveSaveTimers.current.size === 0 &&
        inFlightTaskSaves.current.size <= 1
      ) {
        setLiveStatus('connected');
        setNotice(
          'Değişiklik merkezi olarak kaydedildi ve audit geçmişine işlendi.',
        );
      }
    } finally {
      inFlightTaskSaves.current.delete(code);
    }
  }

  const activeProject = activePackage?.project ?? demoProject;
  const activeTasks = useMemo(
    () => activePackage?.tasks ?? (supabaseConfigured ? [] : demoTaskState),
    [activePackage, demoTaskState],
  );
  const isCurrentProjectLive = Boolean(
    liveWorkspace && activeProject.code === liveWorkspace.package.project.code,
  );
  const myAccessLevel: AccessLevel = normalizeAccessLevel(
    myEditorProfile?.accessLevel,
    liveIsAdmin,
  );
  const isLiveViewer =
    isCurrentProjectLive && !liveIsAdmin && myAccessLevel === 'viewer';
  const isLiveSubcontractor =
    isCurrentProjectLive && !liveIsAdmin && myAccessLevel === 'subcontractor';
  const canRead = useCallback(
    (mod: PermissionModuleId): boolean =>
      !isCurrentProjectLive
        ? true
        : canReadModule(myEditorProfile?.modulePermissions, mod, liveIsAdmin),
    [isCurrentProjectLive, myEditorProfile?.modulePermissions, liveIsAdmin],
  );
  const canWrite = useCallback(
    (mod: PermissionModuleId): boolean =>
      !isCurrentProjectLive
        ? true
        : canWriteModule(
            myEditorProfile?.modulePermissions,
            mod,
            liveIsAdmin,
            myAccessLevel,
          ),
    [
      isCurrentProjectLive,
      myEditorProfile?.modulePermissions,
      liveIsAdmin,
      myAccessLevel,
    ],
  );
  const visibleNavItems = useMemo(
    () => navItems.filter((item) => canRead(item.id)),
    [canRead],
  );
  const effectiveView: View = canRead(activeView)
    ? activeView
    : firstReadableView(myEditorProfile?.modulePermissions, liveIsAdmin);
  const activeRooms = useMemo(() => {
    if (isCurrentProjectLive) {
      return liveWorkspace?.roomTableReady ? liveWorkspace.roomHandovers : [];
    }
    if (supabaseConfigured) {
      return [];
    }
    return demoRoomsState;
  }, [demoRoomsState, isCurrentProjectLive, liveWorkspace]);
  const activeConfirmations = useMemo(() => {
    if (activePackage?.confirmations) {
      return activePackage.confirmations;
    }
    if (isCurrentProjectLive || supabaseConfigured) {
      return [];
    }
    return demoConfirmationState;
  }, [activePackage, demoConfirmationState, isCurrentProjectLive]);
  const rawDocuments = useMemo(() => {
    if (activePackage?.documents) {
      return activePackage.documents;
    }
    if (isCurrentProjectLive || supabaseConfigured) {
      return [];
    }
    return demoDocumentsState;
  }, [activePackage, demoDocumentsState, isCurrentProjectLive]);
  const activeDocuments = useMemo(
    () => buildDocuments(rawDocuments),
    [rawDocuments],
  );
  const activeCoordination = useMemo(
    () => buildCoordination(activeConfirmations),
    [activeConfirmations],
  );
  const openCoordinationCount = useMemo(
    () =>
      activeConfirmations.filter(
        (item) => item.status !== 'Kapatıldı' && item.status !== 'Hariç',
      ).length,
    [activeConfirmations],
  );
  const activeReports = useMemo(() => {
    if (activePackage?.reports && activePackage.reports.length > 0) {
      return activePackage.reports;
    }
    if (isCurrentProjectLive || supabaseConfigured) {
      return [];
    }
    return demoReportsState;
  }, [activePackage, demoReportsState, isCurrentProjectLive]);
  const activeReport = getReportSummary(activeReports);
  const schedule = useMemo(
    () => buildScheduleForecast(activeTasks),
    [activeTasks],
  );
  const activeWorkstreams = useMemo(
    () => buildWorkstreams(activeTasks),
    [activeTasks],
  );
  const filterOptions = [
    'Tümü',
    ...PLAN_STATUSES.filter((status) => status !== 'Hariç'),
  ];
  const visibleTasks = useMemo(
    () =>
      filter === 'Tümü'
        ? activeTasks
        : activeTasks.filter((task) => task.status === filter),
    [activeTasks, filter],
  );
  const visibleSchedule = useMemo(
    () =>
      filter === 'Tümü'
        ? schedule
        : filterScheduleByTasks(
            schedule,
            new Set(visibleTasks.map((task) => task.code)),
          ),
    [filter, schedule, visibleTasks],
  );
  const dailyDigest = useMemo(
    () =>
      buildDailyDigest({
        rooms: activeRooms,
        confirmations: activeConfirmations,
        procurement: procurementPackages,
        tasks: activeTasks,
        editors: allowedEditors,
      }),
    [
      activeRooms,
      activeConfirmations,
      procurementPackages,
      activeTasks,
      allowedEditors,
    ],
  );
  const assigneeOptions = useMemo(
    () =>
      buildAssigneeOptions({
        editors: allowedEditors,
        subcontractors: projectProfile.subcontractors,
        roleAssignments: roleLockConfig.assignments,
        includeDemoFallback: !isCurrentProjectLive,
      }),
    [
      allowedEditors,
      projectProfile.subcontractors,
      roleLockConfig.assignments,
      isCurrentProjectLive,
    ],
  );

  async function handleSaveWebhookConfig(next: DailyWebhookConfig) {
    const normalized = normalizeWebhookConfig(next);
    webhookConfigRef.current = normalized;
    setWebhookConfig(normalized);
    saveLocalWebhookConfig(normalized);
    if (isCurrentProjectLive && liveWorkspace && liveCanEdit && isOnline) {
      await upsertLiveProjectAppState(
        liveWorkspace.projectId,
        'webhook_config',
        normalized,
        liveSession?.user.email,
      );
      setLiveWorkspace((current) =>
        current
          ? {
              ...current,
              appState: {
                ...current.appState,
                webhook_config: normalized,
              },
            }
          : current,
      );
      if (liveWorkspaceRef.current) {
        liveWorkspaceRef.current = {
          ...liveWorkspaceRef.current,
          appState: {
            ...liveWorkspaceRef.current.appState,
            webhook_config: normalized,
          },
        };
      }
      setNotice('Günlük özet webhook ayarları Supabase bulutuna kaydedildi.');
      return;
    }
    setNotice('Günlük özet webhook ayarları yerel olarak kaydedildi.');
  }

  async function handleTriggerSendWebhook() {
    const current = webhookConfigRef.current;
    await sendDailyDigestWebhook(
      current.webhookUrl,
      dailyDigest,
      activeProject.name,
    );
    const now = new Date();
    await handleSaveWebhookConfig({
      ...current,
      lastSentDate: now.toISOString().slice(0, 10),
      lastSentAt: now.toISOString(),
    });
    setNotice('Günlük saha uyarı özeti webhook adresine gönderildi.');
  }

  async function handleSendDailyWebhookFromAdmin(
    urlOverride?: string,
  ): Promise<{ ok: boolean; message: string }> {
    const current = webhookConfigRef.current;
    const targetUrl = (urlOverride ?? current.webhookUrl).trim();
    if (!targetUrl) {
      return { ok: false, message: 'Önce geçerli bir Webhook URL girin.' };
    }
    try {
      await sendDailyDigestWebhook(targetUrl, dailyDigest, activeProject.name);
      const now = new Date();
      await handleSaveWebhookConfig({
        ...current,
        webhookUrl: targetUrl,
        lastSentDate: now.toISOString().slice(0, 10),
        lastSentAt: now.toISOString(),
      });
      return {
        ok: true,
        message: 'Günlük saha uyarı özeti webhook adresine gönderildi.',
      };
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : 'Webhook gönderimi başarısız oldu.',
      };
    }
  }

  async function handleSaveProjectProfile(next: ProjectProfile) {
    if (isCurrentProjectLive && !canWrite('admin')) {
      throw new Error(
        'Proje künyesini güncellemek için Künye düzenleme yetkisi gerekir.',
      );
    }
    const stamped: ProjectProfile = {
      ...next,
      updatedAt: next.updatedAt || new Date().toISOString(),
    };
    projectProfileRef.current = stamped;
    setProjectProfile(stamped);
    saveLocalProjectProfile(stamped, activeProject.code);
    if (
      isCurrentProjectLive &&
      liveWorkspace &&
      canWrite('admin') &&
      isOnline
    ) {
      setLiveStatus('saving');
      try {
        await upsertLiveProjectAppState(
          liveWorkspace.projectId,
          'project_profile',
          stamped,
          liveSession?.user.email,
        );
        setLiveWorkspace((current) =>
          current
            ? {
                ...current,
                appState: {
                  ...current.appState,
                  project_profile: stamped,
                },
              }
            : current,
        );
        if (liveWorkspaceRef.current) {
          liveWorkspaceRef.current = {
            ...liveWorkspaceRef.current,
            appState: {
              ...liveWorkspaceRef.current.appState,
              project_profile: stamped,
            },
          };
        }
        setLiveStatus('connected');
        setNotice(
          'Proje künyesi ve alt yüklenici bilgileri Supabase’e kaydedildi.',
        );
      } catch (error) {
        setLiveStatus('error');
        const msg =
          error instanceof Error
            ? error.message
            : 'Proje künyesi buluta kaydedilemedi.';
        setNotice(msg);
        throw error;
      }
      return;
    }
    setNotice('Proje künyesi yerel olarak kaydedildi.');
  }

  async function handleSaveRoleLockConfig(next: RoleLockConfig) {
    if (isCurrentProjectLive && !liveIsAdmin) {
      throw new Error(
        '4-Disiplin onay kilidini değiştirmek için yönetici yetkisi gerekir.',
      );
    }
    setRoleLockConfig(next);
    saveRoleLockConfig(next);
    if (isCurrentProjectLive && liveWorkspace && liveIsAdmin && isOnline) {
      await upsertLiveProjectAppState(
        liveWorkspace.projectId,
        'role_access_config',
        next,
        liveSession?.user.email,
      );
      setLiveWorkspace((current) =>
        current
          ? {
              ...current,
              appState: {
                ...current.appState,
                role_access_config: next,
              },
            }
          : current,
      );
      if (liveWorkspaceRef.current) {
        liveWorkspaceRef.current = {
          ...liveWorkspaceRef.current,
          appState: {
            ...liveWorkspaceRef.current.appState,
            role_access_config: next,
          },
        };
      }
      setNotice('4-Disiplin onay kilidi ayarları Supabase’e kaydedildi.');
      return;
    }
    setNotice('4-Disiplin onay kilidi ayarları yerel olarak kaydedildi.');
  }

  async function handleSavePermissionProfiles(next: PermissionProfile[]) {
    if (isCurrentProjectLive && !liveIsAdmin) {
      throw new Error(
        'İzin profillerini değiştirmek için yönetici yetkisi gerekir.',
      );
    }
    const normalized = normalizePermissionProfiles(next);
    setPermissionProfiles(normalized);
    saveLocalPermissionProfiles(normalized);
    if (isCurrentProjectLive && liveWorkspace && liveIsAdmin && isOnline) {
      setLiveStatus('saving');
      try {
        await upsertLiveProjectAppState(
          liveWorkspace.projectId,
          'permission_profiles',
          normalized,
          liveSession?.user.email,
        );
        setLiveWorkspace((current) =>
          current
            ? {
                ...current,
                appState: {
                  ...current.appState,
                  permission_profiles: normalized,
                },
              }
            : current,
        );
        if (liveWorkspaceRef.current) {
          liveWorkspaceRef.current = {
            ...liveWorkspaceRef.current,
            appState: {
              ...liveWorkspaceRef.current.appState,
              permission_profiles: normalized,
            },
          };
        }
        setLiveStatus('connected');
        setNotice('İzin profilleri Supabase bulutuna kaydedildi.');
      } catch (error) {
        setLiveStatus('error');
        const msg =
          error instanceof Error
            ? error.message
            : 'İzin profilleri buluta kaydedilemedi.';
        setNotice(msg);
        throw error;
      }
      return;
    }
    setNotice('İzin profilleri yerel olarak kaydedildi.');
  }

  async function handleSyncPermissionProfileMembers(
    profileItem: PermissionProfile,
  ): Promise<{ updatedCount: number }> {
    if (!isCurrentProjectLive || !liveIsAdmin) {
      return { updatedCount: 0 };
    }
    const result = await bulkSyncPermissionProfileMembers(
      profileItem.id,
      profileItem.baseLevel,
      profileItem.modules,
    );
    const updatedList = await fetchLiveAllowedEditors();
    setAllowedEditors(updatedList);
    if (result.updatedCount > 0) {
      setNotice(
        `"${profileItem.name}" profili bağlı ${result.updatedCount} kullanıcıya uygulandı.`,
      );
    }
    return result;
  }

  async function refreshAllowedEditorsList() {
    if (!liveIsAdmin || !liveWorkspace) return;
    setEditorsLoading(true);
    try {
      setAllowedEditors(await fetchLiveAllowedEditors());
    } catch (error) {
      setNotice(
        `Yetkili listesi okunamadı: ${error instanceof Error ? error.message : 'bilinmeyen okuma hatası'}.`,
      );
    } finally {
      setEditorsLoading(false);
    }
  }

  function openAdminSection(tab: AdminTab = 'identity') {
    setAdminTab(tab);
    navigate('admin');
    if (
      (tab === 'team' || tab === 'permissions') &&
      liveIsAdmin &&
      liveWorkspace
    ) {
      void refreshAllowedEditorsList();
    }
  }

  async function handleCreateDocument(doc: DocumentImport, driveUrl?: string) {
    const cleanDoc: DocumentImport = {
      ...doc,
      code: doc.code.trim().toUpperCase(),
      name: doc.name.trim(),
      discipline: doc.discipline.trim() || 'Genel',
      revision: doc.revision.trim() || 'Rev.01',
      date: doc.date?.trim() || null,
      status: doc.status.trim() || 'Uygulamada',
      relatedTasks: Array.from(
        new Set(
          (doc.relatedTasks ?? [])
            .map((t) => t.trim().toUpperCase())
            .filter(Boolean),
        ),
      ),
      fileName: doc.fileName.trim(),
      note: doc.note.trim(),
    };

    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || liveStatus !== 'connected') {
        throw new Error(
          'Canlı projeye belge eklemek için düzenleyici girişi ve aktif bağlantı gerekir.',
        );
      }
      setLiveStatus('saving');
      try {
        const saved = await upsertLiveDocument(
          liveWorkspace.projectId,
          cleanDoc,
        );
        setActivePackage((current) =>
          current
            ? {
                ...current,
                documents: [
                  ...current.documents.filter((d) => d.code !== saved.code),
                  saved,
                ],
              }
            : current,
        );
        if (driveUrl?.trim()) {
          await handleSaveDocDriveLinks({
            ...docDriveLinksRef.current,
            [saved.code]: driveUrl.trim(),
          });
        }
        setLiveStatus('connected');
        setNotice(`${saved.code} belgesi Supabase’e kaydedildi.`);
      } catch (error) {
        setLiveStatus('error');
        throw error;
      }
      return;
    }

    if (activePackage) {
      setActivePackage((current) =>
        current
          ? {
              ...current,
              documents: [
                ...current.documents.filter((d) => d.code !== cleanDoc.code),
                cleanDoc,
              ],
            }
          : current,
      );
    } else {
      setDemoDocumentsState((current) => [
        ...current.filter((d) => d.code !== cleanDoc.code),
        cleanDoc,
      ]);
    }
    if (driveUrl?.trim()) {
      await handleSaveDocDriveLinks({
        ...docDriveLinksRef.current,
        [cleanDoc.code]: driveUrl.trim(),
      });
    }
    setNotice(`${cleanDoc.code} belgesi yerel çalışma alanına eklendi.`);
  }

  async function handleUpdateDocument(
    code: string,
    patch: DocumentPatch,
    driveUrl?: string,
  ) {
    const applyPatch = (items: DocumentImport[]): DocumentImport[] =>
      items.map((item) => (item.code === code ? { ...item, ...patch } : item));

    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || liveStatus !== 'connected') {
        throw new Error(
          'Canlı belge kaydını güncellemek için düzenleyici girişi ve aktif bağlantı gerekir.',
        );
      }
      setLiveStatus('saving');
      try {
        await updateLiveDocument(liveWorkspace.projectId, code, patch);
        setActivePackage((current) =>
          current
            ? { ...current, documents: applyPatch(current.documents) }
            : current,
        );
        if (driveUrl?.trim()) {
          await handleSaveDocDriveLinks({
            ...docDriveLinksRef.current,
            [code]: driveUrl.trim(),
          });
        }
        setLiveStatus('connected');
        setNotice(`${code} belgesi Supabase’te güncellendi.`);
      } catch (error) {
        setLiveStatus('error');
        throw error;
      }
      return;
    }

    if (activePackage) {
      setActivePackage((current) =>
        current
          ? { ...current, documents: applyPatch(current.documents) }
          : current,
      );
    } else {
      setDemoDocumentsState(applyPatch);
    }
    if (driveUrl?.trim()) {
      await handleSaveDocDriveLinks({
        ...docDriveLinksRef.current,
        [code]: driveUrl.trim(),
      });
    }
    setNotice(`${code} belgesi yerel çalışma alanında güncellendi.`);
  }

  async function handleImportDocumentsCatalog(
    incomingDocs: DocumentImport[],
    importedDriveLinks: Record<string, string>,
  ): Promise<{ created: number; updated: number }> {
    if (incomingDocs.length === 0) return { created: 0, updated: 0 };

    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || liveStatus !== 'connected') {
        throw new Error(
          'Belge kütüğünü içe aktarmak için düzenleyici girişi ve aktif bağlantı gerekir.',
        );
      }
      setLiveStatus('saving');
      try {
        const res = await bulkUpsertLiveDocuments(
          liveWorkspace.projectId,
          incomingDocs,
        );
        setActivePackage((current) =>
          current
            ? {
                ...current,
                documents: mergeDocumentLists(current.documents, incomingDocs)
                  .next,
              }
            : current,
        );
        if (Object.keys(importedDriveLinks).length > 0) {
          await handleSaveDocDriveLinks({
            ...docDriveLinksRef.current,
            ...importedDriveLinks,
          });
        }
        setLiveStatus('connected');
        setNotice(
          `Belge kütüğü Supabase’e aktarıldı: ${res.created} yeni, ${res.updated} güncel.`,
        );
        return res;
      } catch (error) {
        setLiveStatus('error');
        throw error;
      }
    }

    const baseList: readonly DocumentImport[] =
      activePackage?.documents ?? demoDocumentsState;
    const merged = mergeDocumentLists(baseList, incomingDocs);
    if (activePackage) {
      setActivePackage((current) =>
        current ? { ...current, documents: merged.next } : current,
      );
    } else {
      setDemoDocumentsState(merged.next);
    }
    if (Object.keys(importedDriveLinks).length > 0) {
      await handleSaveDocDriveLinks({
        ...docDriveLinksRef.current,
        ...importedDriveLinks,
      });
    }
    setNotice(
      `Belge kütüğü içe aktarıldı: ${merged.created} yeni, ${merged.updated} güncel.`,
    );
    return { created: merged.created, updated: merged.updated };
  }

  useEffect(() => {
    if (
      !isCurrentProjectLive ||
      !liveWorkspace ||
      !liveCanEdit ||
      !isOnline ||
      !webhookConfig.enabled ||
      !webhookConfig.autoDailySend ||
      !webhookConfig.webhookUrl.trim()
    ) {
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    if (
      webhookConfig.lastSentDate === todayIso ||
      autoWebhookAttemptedDateRef.current === todayIso ||
      dailyDigest.criticalCount + dailyDigest.warningCount === 0
    ) {
      return;
    }
    autoWebhookAttemptedDateRef.current = todayIso;
    const targetUrl = webhookConfig.webhookUrl;
    const projectId = liveWorkspace.projectId;
    const actorEmail = liveSession?.user.email;

    void sendDailyDigestWebhook(targetUrl, dailyDigest, activeProject.name)
      .then(async () => {
        if (!liveCanEditRef.current) return;
        const now = new Date();
        const nextConfig: DailyWebhookConfig = {
          ...webhookConfigRef.current,
          lastSentDate: todayIso,
          lastSentAt: now.toISOString(),
        };
        webhookConfigRef.current = nextConfig;
        setWebhookConfig(nextConfig);
        saveLocalWebhookConfig(nextConfig);
        await upsertLiveProjectAppState(
          projectId,
          'webhook_config',
          nextConfig,
          actorEmail,
        ).catch(() => undefined);
        setLiveWorkspace((current) =>
          current
            ? {
                ...current,
                appState: {
                  ...current.appState,
                  webhook_config: nextConfig,
                },
              }
            : current,
        );
      })
      .catch(() => undefined);
  }, [
    activeProject.name,
    dailyDigest,
    isCurrentProjectLive,
    isOnline,
    liveCanEdit,
    liveSession?.user.email,
    liveWorkspace,
    webhookConfig.autoDailySend,
    webhookConfig.enabled,
    webhookConfig.lastSentDate,
    webhookConfig.webhookUrl,
  ]);

  const flushOfflineQueueRef = useRef<() => Promise<void>>(async () => {});

  async function flushOfflineQueue() {
    const latestWorkspace = liveWorkspaceRef.current;
    if (
      !isOnline ||
      !latestWorkspace ||
      !liveCanEditRef.current ||
      syncingOffline
    ) {
      return;
    }
    const items = loadOfflineQueue();
    if (!items.length) return;
    setSyncingOffline(true);
    let syncedCount = 0;
    try {
      for (const item of items) {
        try {
          if (item.kind === 'room_update') {
            if (!latestWorkspace.roomTableReady) continue;
            const liveVersion =
              liveWorkspaceRef.current?.roomHandovers.find(
                (r) => r.code === item.payload.code,
              )?.version ?? item.payload.version;
            await saveLiveRoomHandover(latestWorkspace.projectId, {
              ...item.payload,
              version: liveVersion,
            });
          } else if (item.kind === 'task_update') {
            const version =
              liveWorkspaceRef.current?.taskVersions[item.payload.taskCode] ??
              1;
            await saveLiveTask(
              latestWorkspace.projectId,
              item.payload.taskCode,
              version,
              item.payload.patch as TaskPatch,
            );
          } else if (item.kind === 'confirmation_update') {
            const version =
              liveWorkspaceRef.current?.confirmationVersions[
                item.payload.code
              ] ?? 1;
            await updateLiveConfirmation(
              latestWorkspace.projectId,
              item.payload.code,
              version,
              item.payload.patch as LiveConfirmationPatch,
            );
          }
          setOfflineQueue(removeOfflineItem(item.id));
          syncedCount += 1;
        } catch {
          // Leave failed item in queue to retry later
        }
      }
      if (syncedCount > 0) {
        await refreshLiveWorkspace(latestWorkspace.package.project.code);
        setNotice(
          `Çevrimdışı kuyruktaki ${syncedCount} saha kaydı Supabase’e eşitlendi.`,
        );
      }
    } finally {
      setSyncingOffline(false);
    }
  }

  useEffect(() => {
    flushOfflineQueueRef.current = flushOfflineQueue;
  });

  useEffect(() => {
    if (
      !isOnline ||
      !isCurrentProjectLive ||
      !liveCanEdit ||
      offlineQueue.length === 0 ||
      syncingOffline
    ) {
      return;
    }
    const timer = setTimeout(() => {
      void flushOfflineQueueRef.current();
    }, 350);
    return () => clearTimeout(timer);
  }, [
    isCurrentProjectLive,
    isOnline,
    liveCanEdit,
    offlineQueue.length,
    syncingOffline,
  ]);

  function handleUpdateProcurementPackages(next: ProcurementPackage[]) {
    if (isCurrentProjectLive && !canWrite('procurement')) {
      setNotice('Tedarik paketlerini düzenleme yetkiniz bulunmuyor.');
      return;
    }
    procurementPackagesRef.current = next;
    setProcurementPackages(next);
    saveProcurementPackages(next);
    if (isCurrentProjectLive && liveWorkspace && canWrite('procurement')) {
      void upsertLiveProjectAppState(
        liveWorkspace.projectId,
        'procurement_packages',
        next,
        liveSession?.user.email,
      ).catch(() => undefined);
      setNotice(
        'Tedarik & ihale paketi Supabase bulutuna ve yerel belleğe kaydedildi.',
      );
      return;
    }
    setNotice('Tedarik & ihale paketi güncellendi.');
  }

  async function handleSaveDocDriveLinks(next: Record<string, string>) {
    if (isCurrentProjectLive && !canWrite('documents')) return;
    const merged = mergeDocumentDriveLinks(next, docDriveLinksRef.current);
    docDriveLinksRef.current = merged;
    setDocDriveLinks(merged);
    saveDocDriveLinks(merged);
    if (
      isCurrentProjectLive &&
      liveWorkspace &&
      canWrite('documents') &&
      isOnline
    ) {
      await upsertLiveProjectAppState(
        liveWorkspace.projectId,
        'document_drive_links',
        merged,
        liveSession?.user.email,
      );
    }
  }

  const currentActorName =
    myEditorProfile?.label?.trim() ||
    liveSession?.user.email?.split('@')[0] ||
    'Proje Ekibi';

  const handleRequestDrawingSignedUrls = useCallback(
    async (paths: string[]): Promise<Record<string, string>> => {
      if (!supabaseConfigured || authGateStateRef.current !== 'authorized') {
        return {};
      }
      const uniquePaths = Array.from(
        new Set(paths.map((path) => path.trim()).filter(Boolean)),
      );
      if (uniquePaths.length === 0) return {};
      setDrawingUrlsLoading(true);
      try {
        const signed = await createLiveDrawingSignedUrls(uniquePaths);
        if (Object.keys(signed).length > 0) {
          setDrawingSignedUrls((prev) => {
            const next = { ...prev, ...signed };
            drawingSignedUrlsRef.current = next;
            return next;
          });
        }
        return signed;
      } finally {
        setDrawingUrlsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (
      effectiveView !== 'drawings' ||
      !supabaseConfigured ||
      authGateState !== 'authorized' ||
      !canRead('drawings')
    ) {
      return;
    }
    const candidates: string[] = [];
    const firstSheet =
      drawingSheets.find((s) => s.code === '101-01' && !s.isArchived) ??
      drawingSheets.find((s) => !s.isArchived) ??
      drawingSheets[0];
    if (firstSheet?.storagePath) {
      candidates.push(firstSheet.storagePath);
    }
    for (const sheet of drawingSheets) {
      if (sheet.isArchived) continue;
      if (sheet.thumbStoragePath) {
        candidates.push(sheet.thumbStoragePath);
      }
    }
    const missing = Array.from(new Set(candidates)).filter(
      (path) =>
        !isLocalPublicDrawingPath(path) &&
        !drawingSignedUrlsRef.current[path] &&
        !attemptedDrawingPathsRef.current.has(path),
    );
    if (missing.length === 0) return;

    for (const path of missing) {
      attemptedDrawingPathsRef.current.add(path);
    }

    void handleRequestDrawingSignedUrls(missing).catch(() => {
      for (const path of missing) {
        attemptedDrawingPathsRef.current.delete(path);
      }
    });
  }, [
    authGateState,
    canRead,
    drawingSheets,
    effectiveView,
    handleRequestDrawingSignedUrls,
  ]);

  async function handleUpdateDrawingSheets(
    nextSheets: ProjectDrawingSheet[],
    nextFloorPlansByKey?: Record<string, DrawingFloorPlanVector>,
  ) {
    if (isCurrentProjectLive && !canWrite('drawings')) {
      setNotice('Paftaları düzenleme yetkiniz bulunmuyor.');
      return;
    }
    const liveOnly = isCurrentProjectLive || supabaseConfigured;
    const sanitizedIncoming = liveOnly
      ? stripDemoDrawingSheets(nextSheets)
      : nextSheets;
    const sanitizedCurrent = liveOnly
      ? stripDemoDrawingSheets(drawingSheetsRef.current)
      : drawingSheetsRef.current;
    const merged = mergeProjectDrawings(sanitizedIncoming, sanitizedCurrent);
    const mergedFloorPlans = nextFloorPlansByKey
      ? mergeFloorPlansByKey(
          nextFloorPlansByKey,
          drawingFloorPlansByKeyRef.current,
        )
      : drawingFloorPlansByKeyRef.current;
    const packedPayload = packProjectDrawingsState(merged, mergedFloorPlans);
    drawingSheetsRef.current = merged;
    setDrawingSheets(merged);
    drawingFloorPlansByKeyRef.current = mergedFloorPlans;
    setDrawingFloorPlansByKey(mergedFloorPlans);
    if (isCurrentProjectLive && liveWorkspace && canWrite('drawings')) {
      setLiveStatus('saving');
      try {
        await upsertLiveProjectAppState(
          liveWorkspace.projectId,
          'project_drawings',
          packedPayload,
          liveSession?.user.email,
        );
        setLiveWorkspace((current) =>
          current
            ? {
                ...current,
                appState: {
                  ...current.appState,
                  project_drawings: packedPayload,
                },
              }
            : current,
        );
        if (liveWorkspaceRef.current) {
          liveWorkspaceRef.current = {
            ...liveWorkspaceRef.current,
            appState: {
              ...liveWorkspaceRef.current.appState,
              project_drawings: packedPayload,
            },
          };
        }
        setLiveStatus('connected');
        setNotice('Pafta ve saha iğnesi güncellemeleri Supabase’e kaydedildi.');
      } catch (error) {
        setLiveStatus('error');
        setNotice(
          `Pafta güncellemesi buluta kaydedilemedi: ${error instanceof Error ? error.message : 'bilinmeyen hata'}.`,
        );
        throw error;
      }
      return;
    }
    setNotice(
      'Pafta ve saha iğnesi güncellemeleri yerel önizlemeye uygulandı.',
    );
  }

  async function handleApplyBimPackagePlan(
    plan: BimMergePlan,
  ): Promise<BimApplyReport> {
    const report = await applyBimMergePlanWithPermissions(
      plan,
      {
        canWriteProfile: canWrite('admin'),
        canWriteRooms: canWrite('rooms'),
        canWriteDrawings: canWrite('drawings'),
        canWriteDocuments: canWrite('documents'),
      },
      {
        applyProfile: async (nextProfile) => {
          await handleSaveProjectProfile(nextProfile);
        },
        applyRooms: async (upsertRooms) => {
          if (isCurrentProjectLive && liveWorkspace) {
            if (!liveCanEdit || !liveWorkspace.roomTableReady) {
              throw new Error(
                'Mahalleri aktarmak için düzenleyici girişi ve room_handovers tablosu gerekir.',
              );
            }
            setLiveStatus('saving');
            try {
              const result = await bulkUpsertLiveRoomHandovers(
                liveWorkspace.projectId,
                upsertRooms,
                { metadataAndSpecsOnly: true },
              );
              const currentRef = liveWorkspaceRef.current;
              if (currentRef) {
                liveWorkspaceRef.current = {
                  ...currentRef,
                  roomHandovers: result.rooms,
                };
              }
              setLiveWorkspace((current) =>
                current
                  ? {
                      ...current,
                      roomHandovers: result.rooms,
                    }
                  : current,
              );
              setLiveStatus('connected');
              return { created: result.created, updated: result.updated };
            } catch (error) {
              setLiveStatus('error');
              throw error;
            }
          }
          setDemoRoomsState(plan.rooms.nextRooms);
          return {
            created: plan.rooms.toInsert.length,
            updated: plan.rooms.toUpdate.length,
          };
        },
        applyDrawingsAndFloorPlans: async (nextSheets, nextFloorPlansByKey) => {
          await handleUpdateDrawingSheets(nextSheets, nextFloorPlansByKey);
        },
        applyDocuments: async (toUpsert) => {
          return await handleImportDocumentsCatalog(toUpsert, {});
        },
      },
    );

    const appliedParts: string[] = [];
    if (report.profile.status === 'applied') {
      appliedParts.push(`künye (${report.profile.updated})`);
    }
    if (report.rooms.status === 'applied') {
      appliedParts.push(
        `mahal (+${report.rooms.created}/~${report.rooms.updated})`,
      );
    }
    if (report.drawings.status === 'applied') {
      appliedParts.push(
        `pafta (+${report.drawings.created}/~${report.drawings.updated})`,
      );
    }
    if (report.documents.status === 'applied') {
      appliedParts.push(
        `belge (+${report.documents.created}/~${report.documents.updated})`,
      );
    }
    if (appliedParts.length > 0) {
      setNotice(
        `BIM paketi uygulandı (${appliedParts.join(', ')}). Mevcut saha verileri korundu.`,
      );
    }
    return report;
  }

  async function handleUploadDrawingSourcePdfToDrive(
    file: File,
    sheetCode: string,
    revision: string,
  ): Promise<string | undefined> {
    if (!isDriveBridgeConfigured()) return undefined;
    const uploaded = await uploadBrowserFileToDrive(file, {
      category: 'documents',
      entityCode: sheetCode,
      discipline: 'Proje Paftası',
      actor: currentActorName,
      caption: `${activeProject.code} · ${sheetCode} (${revision})`,
    });
    return uploaded.webViewLink || undefined;
  }

  async function archiveSingleReportToDrive(report: ReportImport) {
    if (!isDriveBridgeConfigured()) {
      throw new Error('Google Drive köprüsü yapılandırılmamış.');
    }
    const payload = buildSiteReportMarkdown(report, activeProject.name);
    await uploadTextReportToDrive(payload.content, {
      category: 'reports',
      subfolder: payload.monthFolder,
      fileName: payload.fileName,
      discipline: report.recordType || 'Saha Raporu',
      actor: currentActorName,
      caption: `${activeProject.code} · ${report.code} (${payload.dateStamp})`,
    });
  }

  async function archiveManpowerToDrive(
    entry: DailyManpowerEntry,
    allEntries: DailyManpowerEntry[],
  ) {
    if (!isDriveBridgeConfigured()) {
      throw new Error('Google Drive köprüsü yapılandırılmamış.');
    }
    const payload = buildManpowerReportMarkdown(
      entry,
      allEntries,
      activeProject.name,
    );
    await uploadTextReportToDrive(payload.content, {
      category: 'reports',
      subfolder: payload.monthFolder,
      fileName: payload.fileName,
      discipline: 'Günlük Puantaj & İSG',
      actor: currentActorName,
      caption: `${activeProject.code} · ${payload.dateStamp} Saha Puantajı`,
    });
  }

  async function handleSaveManpowerEntry(
    entry: DailyManpowerEntry,
    allEntries: DailyManpowerEntry[],
  ) {
    const merged = mergeManpowerLogs(allEntries, manpowerEntriesRef.current);
    manpowerEntriesRef.current = merged;
    setManpowerEntries(merged);
    saveManpowerLog(merged);
    if (isCurrentProjectLive && liveWorkspace && liveCanEdit && isOnline) {
      await upsertLiveProjectAppState(
        liveWorkspace.projectId,
        'manpower_log',
        merged,
        liveSession?.user.email,
      );
    }
    if (isDriveBridgeConfigured() && isOnline) {
      await archiveManpowerToDrive(entry, merged);
    }
  }

  async function archiveKanbanToDrive(
    confirmationsSnapshot: ConfirmationImport[],
    includeXlsx = true,
  ) {
    if (!isDriveBridgeConfigured()) {
      throw new Error('Google Drive köprüsü yapılandırılmamış.');
    }
    const bundle = buildKanbanArchiveBundle({
      projectCode: activeProject.code,
      projectName: activeProject.name,
      confirmations: confirmationsSnapshot,
    });
    await uploadTextReportToDrive(bundle.markdown, {
      category: 'kanban',
      subfolder: bundle.monthFolder,
      fileName: bundle.mdFileName,
      discipline: 'Kanban Özet Raporu',
      actor: currentActorName,
      caption: `${activeProject.code} · ${bundle.dateStamp} Kanban Özeti`,
    });
    if (includeXlsx) {
      await uploadXlsxReportToDrive(bundle.xlsxSheets, {
        category: 'kanban',
        subfolder: bundle.monthFolder,
        fileName: bundle.xlsxFileName,
        discipline: 'Kanban Excel Raporu',
        actor: currentActorName,
        caption: `${activeProject.code} · ${bundle.dateStamp} Kanban Excel`,
      });
    }
  }

  async function archiveDocumentsRegisterToDrive(docs: DisplayDocument[]) {
    if (!isDriveBridgeConfigured()) {
      throw new Error('Google Drive köprüsü yapılandırılmamış.');
    }
    const bundle = buildDocumentsRegisterBundle({
      projectCode: activeProject.code,
      projectName: activeProject.name,
      documents: docs,
    });
    await uploadXlsxReportToDrive(bundle.xlsxSheets, {
      category: 'documents',
      subfolder: bundle.monthFolder,
      fileName: bundle.xlsxFileName,
      discipline: 'Belge & Revizyon Kütüğü',
      actor: currentActorName,
      caption: `${activeProject.code} · ${bundle.dateStamp} Belge Kütüğü`,
    });
    await uploadTextReportToDrive(bundle.markdown, {
      category: 'documents',
      subfolder: bundle.monthFolder,
      fileName: bundle.mdFileName,
      discipline: 'Belge & Revizyon Özeti',
      actor: currentActorName,
      caption: `${activeProject.code} · ${bundle.dateStamp} Belge Özeti`,
    });
  }

  async function archiveExecutiveSnapshotToDrive() {
    if (!isDriveBridgeConfigured()) {
      throw new Error('Google Drive köprüsü yapılandırılmamış.');
    }
    const bundle = buildExecutiveArchiveBundle({
      projectCode: activeProject.code,
      projectName: activeProject.name,
      targetDate: activeProject.targetDate,
      schedule,
      tasks: activeTasks,
      rooms: activeRooms,
      confirmations: activeConfirmations,
      procurement: procurementPackages,
    });
    await uploadXlsxReportToDrive(bundle.xlsxSheets, {
      category: 'reports',
      subfolder: bundle.monthFolder,
      fileName: bundle.xlsxFileName,
      discipline: 'Yönetici Excel Raporu',
      actor: currentActorName,
      caption: `${activeProject.code} · ${bundle.dateStamp} Yönetici Raporu`,
    });
    await uploadTextReportToDrive(bundle.markdown, {
      category: 'reports',
      subfolder: bundle.monthFolder,
      fileName: bundle.mdFileName,
      discipline: 'Yönetici Özeti',
      actor: currentActorName,
      caption: `${activeProject.code} · ${bundle.dateStamp} Yönetici Özeti`,
    });
  }

  async function handleArchiveAllToDrive() {
    if (archiveBusy) return;
    if (!isDriveBridgeConfigured()) {
      setNotice('Google Drive köprüsü henüz yapılandırılmamış.');
      return;
    }
    setArchiveBusy(true);
    setNotice(
      'Tüm güncel tarihli raporlar Google Drive (02, 03 ve 04) klasörlerine arşivleniyor…',
    );
    try {
      await archiveExecutiveSnapshotToDrive();
      if (activeReport) {
        await archiveSingleReportToDrive(activeReport);
      }
      await archiveKanbanToDrive(activeConfirmations, true);
      await archiveDocumentsRegisterToDrive(activeDocuments);
      setNotice(
        'Tarihli yönetici Excel/özeti (03_Saha_Raporlari), Kanban raporu (02_Kanban_Saha_Konulari) ve belge kütüğü (04_Belgeler_ve_Revizyonlar) Google Drive’a aktarıldı.',
      );
    } catch (error) {
      setNotice(
        `Drive arşivi tamamlanamadı: ${error instanceof Error ? error.message : 'Apps Script v2.1 dağıtımını kontrol edin.'}`,
      );
    } finally {
      setArchiveBusy(false);
    }
  }

  function scheduleKanbanDriveArchive(nextConfirmations: ConfirmationImport[]) {
    if (!isDriveBridgeConfigured() || !isOnline || !liveCanEdit) return;
    if (kanbanArchiveTimerRef.current) {
      clearTimeout(kanbanArchiveTimerRef.current);
    }
    kanbanArchiveTimerRef.current = setTimeout(() => {
      void archiveKanbanToDrive(nextConfirmations, false).catch(
        () => undefined,
      );
    }, 2000);
  }

  function handleExportExcel() {
    exportExecutiveWorkbookXlsx({
      projectCode: activeProject.code,
      projectName: activeProject.name,
      targetDate: activeProject.targetDate,
      schedule,
      rooms: activeRooms,
      confirmations: activeConfirmations,
      procurement: procurementPackages,
    });
    if (isDriveBridgeConfigured() && isOnline && liveCanEdit) {
      setNotice(
        '4 sayfalı yönetici Excel raporu (.xlsx) indirildi; Google Drive (03_Saha_Raporlari) arşivine de aktarılıyor…',
      );
      void archiveExecutiveSnapshotToDrive()
        .then(() => {
          setNotice(
            '4 sayfalı yönetici Excel raporu indirildi ve tarihli olarak Google Drive (03_Saha_Raporlari) klasörüne arşivlendi.',
          );
        })
        .catch(() => {
          setNotice(
            '4 sayfalı yönetici Excel raporu indirildi (Drive otomatik kopyası için Apps Script v2.1 gerekir).',
          );
        });
    } else {
      setNotice(
        '4 sayfalı yönetici Excel raporu (.xlsx) indirildi (Özet, Mahaller, Kanban, Tedarik).',
      );
    }
  }

  async function handleCopyWhatsAppSummary(): Promise<boolean> {
    const text = buildWhatsAppExecutiveSummary({
      projectName: activeProject.name,
      targetDate: activeProject.targetDate,
      schedule,
      tasks: activeTasks,
      rooms: activeRooms,
      confirmations: activeConfirmations,
      procurement: procurementPackages,
    });
    try {
      await navigator.clipboard.writeText(text);
      setNotice(
        'Yönetici WhatsApp özeti panoya kopyalandı; doğrudan gruba yapıştırabilirsiniz.',
      );
      return true;
    } catch {
      setNotice('Pano erişimi engellendi; lütfen tekrar deneyin.');
      return false;
    }
  }

  function handleOpenRoomFromKanban(roomCode: string) {
    setDeepLinkRoomCode(roomCode);
    setDeepLinkRoomNonce((n) => n + 1);
    navigate('rooms', { skipScrollTop: true, roomCode });
  }

  function handleOpenKanbanIssue(issueCode?: string) {
    setDeepLinkKanbanCode(issueCode?.trim() ?? '');
    navigate('coordination');
  }

  function navigate(
    view: View,
    options?: {
      skipScrollTop?: boolean;
      skipHistory?: boolean;
      roomCode?: string;
    },
  ) {
    if (!canRead(view)) {
      setNotice('Bu modüle erişim izniniz bulunmuyor.');
      return;
    }
    if (typeof window !== 'undefined' && !options?.skipHistory) {
      const current = (window.history.state ?? {}) as Record<string, unknown>;
      const nextUrl = buildViewHistoryUrl(view, options?.roomCode);
      const nextState = { santiyeEntry: true, santiyeView: view };
      if (current.santiyeOverlay === 'shell') {
        window.history.replaceState(nextState, '', nextUrl);
      } else if (view !== activeViewRef.current || options?.roomCode) {
        window.history.pushState(nextState, '', nextUrl);
      }
    }
    setActiveView(view);
    setMobileMenuOpen(false);
    setNotice(null);
    if (typeof window !== 'undefined' && !options?.skipScrollTop) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setSelectedFile(file.name);
    setPendingImport(null);
    setIsReading(true);
    setActiveView('plan');
    setNotice(`${file.name} okunuyor ve Excel şablonu doğrulanıyor...`);
    const result = await parsePlanFile(file);
    setPendingImport(result);
    setIsReading(false);
    setNotice(
      result.data
        ? `${file.name} doğrulandı. Önizlemeyi kontrol edip proje çalışma alanını açabilirsin.`
        : 'Dosya doğrulanamadı. Aşağıdaki hataları düzeltip tekrar yükleyin.',
    );
  }

  async function applyImport() {
    if (!pendingImport?.data) return;
    const importedPackage = pendingImport.data;
    setActivePackage(importedPackage);
    setPendingImport(null);
    setFilter('Tümü');
    setActiveView('overview');
    if (supabaseConfigured && liveSession && liveCanEdit) {
      try {
        setLiveStatus('saving');
        await importLivePlanPackage(importedPackage);
        await refreshLiveWorkspace(importedPackage.project.code);
        setLiveStatus('connected');
        setNotice(
          `${importedPackage.project.name} Supabase çalışma alanına kaydedildi. Excel artık yalnızca başlangıç / revizyon paketi olarak saklanır.`,
        );
        return;
      } catch (error) {
        setLiveStatus('error');
        setNotice(
          `Canlı içe aktarma tamamlanamadı: ${error instanceof Error ? error.message : 'bilinmeyen kayıt hatası'}.`,
        );
        return;
      }
    }
    setNotice(
      liveSession
        ? `${importedPackage.project.name} yerel önizlemesi oluşturuldu. Bu hesabın Supabase düzenleyici listesine eklenmesi gerekir.`
        : `${importedPackage.project.name} yerel önizlemesi oluşturuldu. Supabase’e kalıcı kaydetmek için Google ile giriş yapın.`,
    );
  }

  function updateTask(code: string, patch: TaskPatch) {
    if (isCurrentProjectLive && !liveCanEdit) {
      setNotice(
        liveSession
          ? 'Bu hesap canlı planı görüntüleyebilir; düzenleme yetkisi bulunmuyor.'
          : 'Canlı görevleri değiştirmek için Google ile giriş yapın.',
      );
      return;
    }
    const update = (items: TaskImport[]) =>
      items.map((task) => (task.code === code ? { ...task, ...patch } : task));
    if (activePackage) {
      setActivePackage((current) =>
        current ? { ...current, tasks: update(current.tasks) } : current,
      );
    } else {
      setDemoTaskState(update);
    }
    if (!isCurrentProjectLive || !liveCanEdit) {
      setNotice(
        'Görev değişikliği yerel çalışma alanı önizlemesine uygulandı.',
      );
      return;
    }

    if (!isOnline) {
      setOfflineQueue(
        enqueueOfflineItem({
          kind: 'task_update',
          entityKey: code,
          payload: {
            taskCode: code,
            patch: patch as Record<string, unknown>,
          },
        }),
      );
      setNotice(
        'İnternet yok — görev değişikliği çevrimdışı kuyruğa kaydedildi; sinyal gelince Supabase’e eşitlenecek.',
      );
      return;
    }

    const pending = liveSavePatches.current.get(code) ?? {};
    liveSavePatches.current.set(code, { ...pending, ...patch });
    const existingTimer = liveSaveTimers.current.get(code);
    if (existingTimer) clearTimeout(existingTimer);
    setLiveStatus('saving');
    setNotice('Değişiklik Supabase’e kaydediliyor...');
    const timer = setTimeout(() => void flushTaskSave(code), 550);
    liveSaveTimers.current.set(code, timer);
  }

  function syncConfirmationUpdateToLinkedRoomPunch(
    existingConfirmation: ConfirmationImport,
    patch: LiveConfirmationPatch,
  ): string | null {
    const linked = findLinkedPunchForConfirmation(
      existingConfirmation,
      activeRooms,
    );
    if (!linked) return null;
    const punchPatch = buildPunchPatchFromConfirmationUpdate({
      existingConfirmation,
      patch,
      punch: linked.punch,
    });
    if (!punchPatch) return null;
    const updatedRoom: RoomHandover = {
      ...linked.room,
      punchList: linked.room.punchList.map((punch) =>
        punch.id === linked.punch.id
          ? {
              ...punch,
              ...punchPatch,
              linkedKanbanCode:
                punch.linkedKanbanCode?.trim() || existingConfirmation.code,
            }
          : punch,
      ),
      updatedAt: new Date().toISOString(),
    };
    handleUpdateRoom(updatedRoom);
    return linked.room.code;
  }

  async function handleAddConfirmation(
    confirmation: ConfirmationImport,
    options?: {
      linkedRoomCode?: string;
      linkedPunchId?: string;
      syncToRoomPunch?: boolean;
      skipRefresh?: boolean;
    },
  ) {
    const linkRoomPunch = (): string | null => {
      if (!options?.syncToRoomPunch || !options.linkedRoomCode) return null;
      const targetCode = options.linkedRoomCode.trim().toUpperCase();
      const targetRoom = activeRooms.find(
        (room) => room.code.trim().toUpperCase() === targetCode,
      );
      if (!targetRoom) return null;
      const newPunch = buildPunchFromKanbanConfirmation({
        confirmation,
        punchId: options.linkedPunchId,
      });
      handleUpdateRoom({
        ...targetRoom,
        punchList: [...targetRoom.punchList, newPunch],
        updatedAt: new Date().toISOString(),
      });
      return targetRoom.code;
    };

    if (isCurrentProjectLive && liveWorkspace) {
      if (
        !liveCanEdit ||
        (liveStatus !== 'connected' && liveStatus !== 'saving')
      ) {
        throw new Error(
          'Canlı projeye teyit eklemek için düzenleyici girişi gerekir.',
        );
      }
      await insertLiveConfirmation(liveWorkspace.projectId, confirmation);
      const nextConfirmations = [...activeConfirmations, confirmation];
      setActivePackage((current) =>
        current
          ? {
              ...current,
              confirmations: [...current.confirmations, confirmation],
            }
          : current,
      );
      setLiveWorkspace((current) =>
        current
          ? {
              ...current,
              confirmationVersions: {
                ...current.confirmationVersions,
                [confirmation.code]: 1,
              },
            }
          : current,
      );
      scheduleKanbanDriveArchive(nextConfirmations);
      const syncedRoomCode = linkRoomPunch();
      setNotice(
        syncedRoomCode
          ? `${confirmation.code} Supabase’e kaydedildi ve ${syncedRoomCode} mahal eksik listesine bağlandı.`
          : `${confirmation.code} konusu Supabase’e kaydedildi.`,
      );
      if (!options?.skipRefresh && !syncedRoomCode) {
        void refreshLiveWorkspace(liveWorkspace.package.project.code);
      }
      return;
    }

    if (activePackage) {
      setActivePackage((current) =>
        current
          ? {
              ...current,
              confirmations: [...current.confirmations, confirmation],
            }
          : current,
      );
    } else {
      setDemoConfirmationState((current) => [...current, confirmation]);
    }
    const syncedRoomCode = linkRoomPunch();
    setNotice(
      syncedRoomCode
        ? `${confirmation.code} eklendi ve ${syncedRoomCode} mahal eksik listesine bağlandı.`
        : `${confirmation.code} konusu yerel önizlemeye eklendi.`,
    );
  }

  async function handleUpdateConfirmation(
    code: string,
    patch: LiveConfirmationPatch,
    options?: { skipPunchSync?: boolean },
  ) {
    const existingConfirmation = activeConfirmations.find(
      (item) => item.code === code,
    );

    if (isCurrentProjectLive && liveWorkspace) {
      if (
        !liveCanEdit ||
        (isOnline && liveStatus !== 'connected' && liveStatus !== 'saving')
      ) {
        setNotice(
          'Canlı saha konularını güncellemek için düzenleyici girişi gerekir.',
        );
        return;
      }
      const replaceItems = (items: ConfirmationImport[]) =>
        items.map((item) =>
          item.code === code ? { ...item, ...patch } : item,
        );
      if (!isOnline) {
        setActivePackage((current) =>
          current
            ? {
                ...current,
                confirmations: replaceItems(current.confirmations),
              }
            : current,
        );
        setOfflineQueue(
          enqueueOfflineItem({
            kind: 'confirmation_update',
            entityKey: code,
            payload: { code, patch: patch as Record<string, unknown> },
          }),
        );
        const syncedRoomCode =
          !options?.skipPunchSync && existingConfirmation
            ? syncConfirmationUpdateToLinkedRoomPunch(
                existingConfirmation,
                patch,
              )
            : null;
        setNotice(
          syncedRoomCode
            ? `${code} ve bağlı ${syncedRoomCode} mahal eksiği çevrimdışı kuyruğa kaydedildi.`
            : `${code} çevrimdışı kuyruğa kaydedildi; internet gelince Supabase’e eşitlenecek.`,
        );
        return;
      }
      const version = liveWorkspace.confirmationVersions[code] ?? 1;
      setLiveStatus('saving');
      try {
        const nextVersion = await updateLiveConfirmation(
          liveWorkspace.projectId,
          code,
          version,
          patch,
        );
        const nextConfirmations = replaceItems(activeConfirmations);
        setActivePackage((current) =>
          current
            ? {
                ...current,
                confirmations: replaceItems(current.confirmations),
              }
            : current,
        );
        setLiveWorkspace((current) =>
          current
            ? {
                ...current,
                confirmationVersions: {
                  ...current.confirmationVersions,
                  [code]: nextVersion,
                },
              }
            : current,
        );
        scheduleKanbanDriveArchive(nextConfirmations);
        setLiveStatus('connected');
        const syncedRoomCode =
          !options?.skipPunchSync && existingConfirmation
            ? syncConfirmationUpdateToLinkedRoomPunch(
                existingConfirmation,
                patch,
              )
            : null;
        setNotice(
          syncedRoomCode
            ? `${code} güncellendi ve bağlı ${syncedRoomCode} mahal eksik kartı senkronize edildi.`
            : `${code} güncellendi ve Supabase audit geçmişine işlendi.`,
        );
      } catch (error: unknown) {
        setLiveStatus('error');
        setNotice(
          error instanceof Error
            ? error.message
            : 'Saha konusu güncellenemedi.',
        );
        void refreshLiveWorkspace(liveWorkspace.package.project.code);
      }
      return;
    }

    const replaceItems = (items: ConfirmationImport[]) =>
      items.map((item) => (item.code === code ? { ...item, ...patch } : item));
    if (activePackage) {
      setActivePackage((current) =>
        current
          ? { ...current, confirmations: replaceItems(current.confirmations) }
          : current,
      );
    } else {
      setDemoConfirmationState(replaceItems);
    }
    const syncedRoomCode =
      !options?.skipPunchSync && existingConfirmation
        ? syncConfirmationUpdateToLinkedRoomPunch(existingConfirmation, patch)
        : null;
    setNotice(
      syncedRoomCode
        ? `${code} güncellendi ve bağlı ${syncedRoomCode} mahal eksik kartı senkronize edildi.`
        : `${code} değişikliği yerel önizlemeye uygulandı.`,
    );
  }

  async function handleSeedFieldIssues(itemsToSeed: ConfirmationImport[]) {
    if (!isCurrentProjectLive || !liveWorkspace) {
      return { inserted: 0, skipped: itemsToSeed.length };
    }
    if (!liveCanEdit || liveStatus !== 'connected') {
      throw new Error(
        'Saha Kanban konularını aktarmak için düzenleyici girişi gerekir.',
      );
    }
    const result = await bulkSeedLiveConfirmations(
      liveWorkspace.projectId,
      itemsToSeed,
    );
    await refreshLiveWorkspace(liveWorkspace.package.project.code);
    setNotice(
      result.inserted > 0
        ? `${result.inserted} saha konusu canlı Kanban panosuna aktarıldı.`
        : 'Tüm saha Kanban konuları zaten canlı tabloda kayıtlı.',
    );
    return result;
  }

  function openWeeklyAiPanel(tab: WeeklyReportAiTab) {
    setReportWizardOpen(false);
    setWeeklyAiPanel((current) => ({
      open: true,
      tab,
      nonce: current.nonce + 1,
    }));
    navigate('reports');
  }

  async function handleSaveAutoWeeklyReport(report: ReportImport) {
    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || liveStatus !== 'connected' || !isOnline) {
        throw new Error(
          'Canlı projeye haftalık rapor kaydetmek için internet bağlantısı ve düzenleyici girişi gerekir.',
        );
      }
      await insertLiveReports(liveWorkspace.projectId, [report]);
      setActivePackage((current) =>
        current
          ? {
              ...current,
              reports: [
                ...current.reports.filter((item) => item.code !== report.code),
                report,
              ],
            }
          : current,
      );
      let archived = false;
      if (isDriveBridgeConfigured() && isOnline) {
        try {
          await archiveSingleReportToDrive(report);
          archived = true;
        } catch {
          // non-blocking: Supabase save succeeded
        }
      }
      setNotice(
        archived
          ? `${report.code} haftalık raporu Supabase’e kaydedildi ve tarihli olarak Google Drive (03_Saha_Raporlari) klasörüne aktarıldı.`
          : `${report.code} haftalık raporu Supabase’e kaydedildi. Mevcut raporlar korundu.`,
      );
      void refreshLiveWorkspace(liveWorkspace.package.project.code);
      return;
    }

    if (activePackage) {
      setActivePackage((current) =>
        current
          ? {
              ...current,
              reports: [
                ...current.reports.filter((item) => item.code !== report.code),
                report,
              ],
            }
          : current,
      );
    } else {
      setDemoReportsState((current) => [
        report,
        ...current.filter((item) => item.code !== report.code),
      ]);
    }
    setNotice(
      `${report.code} haftalık raporu yerel çalışma alanı önizlemesine eklendi.`,
    );
  }

  async function handleApplyAiMasterPlan(
    plan: AiMasterMergePlan,
    selection: AiMasterSelection,
    onProgress: (msg: string) => void,
  ): Promise<string> {
    const appliedParts: string[] = [];

    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || !isOnline) {
        throw new Error(
          'Canlı projeye AI Master güncellemesi uygulamak için internet bağlantısı ve düzenleyici girişi gerekir.',
        );
      }
      setLiveStatus('saving');
      const projectId = liveWorkspace.projectId;
      try {
        if (selection.tasks && plan.taskUpdates.length > 0) {
          onProgress(
            `İş kalemleri güncelleniyor (${plan.taskUpdates.length})…`,
          );
          const updatedCount = await applyLiveAiTaskUpdates(
            projectId,
            plan.taskUpdates.map((item) => ({
              code: item.code,
              patch: item.patch,
            })),
            (done, total) =>
              onProgress(`İş kalemleri güncelleniyor: ${done}/${total}…`),
          );
          appliedParts.push(`${updatedCount} görev`);
        }

        if (selection.rooms && plan.roomUpdates.length > 0) {
          if (!liveWorkspace.roomTableReady) {
            throw new Error(
              'Canlı veritabanında room_handovers tablosu hazır değil.',
            );
          }
          for (let i = 0; i < plan.roomUpdates.length; i += 1) {
            const ru = plan.roomUpdates[i];
            onProgress(
              `Mahaller kayıpsız birleştiriliyor: ${i + 1}/${plan.roomUpdates.length} (${ru.code})…`,
            );
            const serverRoom = await fetchLiveRoomHandoverByCode(
              projectId,
              ru.code,
            );
            const mergedRoom = serverRoom
              ? mergeRoomHandoverConflict(serverRoom, ru.nextRoom)
              : ru.nextRoom;
            await saveLiveRoomHandover(projectId, mergedRoom);
          }
          appliedParts.push(`${plan.roomUpdates.length} mahal`);
        }

        if (selection.kanbanUpdates && plan.kanbanUpdates.length > 0) {
          let kanbanUpdated = 0;
          for (let i = 0; i < plan.kanbanUpdates.length; i += 1) {
            const ku = plan.kanbanUpdates[i];
            onProgress(
              `Kanban maddeleri güncelleniyor: ${i + 1}/${plan.kanbanUpdates.length} (${ku.code})…`,
            );
            const ver =
              liveWorkspaceRef.current?.confirmationVersions[ku.code] ?? 1;
            try {
              await updateLiveConfirmation(projectId, ku.code, ver, ku.patch);
              kanbanUpdated += 1;
            } catch {
              const refreshed = await refreshLiveWorkspace(
                liveWorkspace.package.project.code,
              );
              const retryVer = refreshed?.confirmationVersions[ku.code];
              if (retryVer !== undefined) {
                await updateLiveConfirmation(
                  projectId,
                  ku.code,
                  retryVer,
                  ku.patch,
                );
                kanbanUpdated += 1;
              }
            }
          }
          appliedParts.push(`${kanbanUpdated} Kanban güncellemesi`);
        }

        if (selection.newKanbanItems && plan.newKanbanItems.length > 0) {
          onProgress(
            `Yeni Kanban kartları ekleniyor (${plan.newKanbanItems.length})…`,
          );
          const seeded = await bulkSeedLiveConfirmations(
            projectId,
            plan.newKanbanItems,
          );
          appliedParts.push(`${seeded.inserted} yeni Kanban kartı`);
        }

        if (selection.manpower && plan.manpowerEntries.length > 0) {
          onProgress('Puantaj ve İSG verileri buluta yazılıyor…');
          const mergedMp = mergeManpowerLogs(
            plan.manpowerEntries,
            manpowerEntriesRef.current,
          );
          manpowerEntriesRef.current = mergedMp;
          setManpowerEntries(mergedMp);
          saveManpowerLog(mergedMp);
          await upsertLiveProjectAppState(
            projectId,
            'manpower_log',
            mergedMp,
            liveSession?.user.email,
          );
          appliedParts.push(`${plan.manpowerEntries.length} gün puantaj`);
        }

        if (
          selection.procurement &&
          (plan.procurementUpdates.length > 0 ||
            plan.newProcurementPackages.length > 0)
        ) {
          onProgress('Tedarik & ihale paketleri güncelleniyor…');
          const mergedProc = mergeProcurementPackages(
            [
              ...plan.procurementUpdates.map((u) => u.nextPackage),
              ...plan.newProcurementPackages,
            ],
            procurementPackagesRef.current,
          );
          procurementPackagesRef.current = mergedProc;
          setProcurementPackages(mergedProc);
          saveProcurementPackages(mergedProc);
          await upsertLiveProjectAppState(
            projectId,
            'procurement_packages',
            mergedProc,
            liveSession?.user.email,
          );
          appliedParts.push(
            `${plan.procurementUpdates.length + plan.newProcurementPackages.length} tedarik paketi`,
          );
        }

        if (selection.documents && plan.documentUpdates.length > 0) {
          onProgress(
            `Belgeler güncelleniyor (${plan.documentUpdates.length})…`,
          );
          const nextLinks: Record<string, string> = {};
          for (const du of plan.documentUpdates) {
            if (Object.keys(du.metaPatch).length > 0) {
              await updateLiveDocumentMeta(projectId, du.code, du.metaPatch);
            }
            if (du.driveUrl) {
              nextLinks[du.code] = du.driveUrl;
            }
          }
          if (Object.keys(nextLinks).length > 0) {
            await handleSaveDocDriveLinks(nextLinks);
          }
          appliedParts.push(`${plan.documentUpdates.length} belge`);
        }

        if (selection.weeklyReport && plan.weeklyReport) {
          onProgress('Haftalık AI raporu Supabase & Drive’a kaydediliyor…');
          await insertLiveReports(projectId, [plan.weeklyReport]);
          if (isDriveBridgeConfigured()) {
            await archiveSingleReportToDrive(plan.weeklyReport).catch(
              () => undefined,
            );
          }
          appliedParts.push(`rapor (${plan.weeklyReport.code})`);
        }

        onProgress('Canlı çalışma alanı eşitleniyor…');
        const refreshed = await refreshLiveWorkspace(
          liveWorkspace.package.project.code,
        );
        if (
          (selection.kanbanUpdates && plan.kanbanUpdates.length > 0) ||
          (selection.newKanbanItems && plan.newKanbanItems.length > 0)
        ) {
          scheduleKanbanDriveArchive(
            refreshed?.package.confirmations ?? activeConfirmations,
          );
        }
        setLiveStatus('connected');
        const msg = appliedParts.length
          ? `Kayıpsız AI Master senkronizasyonu tamamlandı: ${appliedParts.join(', ')}. Dokunulmayan tüm kayıtlar korundu.`
          : 'Seçilen kategorilerde uygulanacak değişiklik bulunamadı.';
        setNotice(msg);
        return msg;
      } catch (error) {
        setLiveStatus('error');
        void refreshLiveWorkspace(liveWorkspace.package.project.code);
        throw error;
      }
    }

    // Local / Demo preview apply mode (zero-deletion)
    if (selection.tasks && plan.taskUpdates.length > 0) {
      const taskPatchMap = new Map(
        plan.taskUpdates.map((item) => [item.code, item.patch]),
      );
      const mapTasks = (items: TaskImport[]) =>
        items.map((t) => {
          const patch = taskPatchMap.get(t.code);
          return patch ? { ...t, ...patch } : t;
        });
      if (activePackage) {
        setActivePackage((cur) =>
          cur ? { ...cur, tasks: mapTasks(cur.tasks) } : cur,
        );
      } else {
        setDemoTaskState(mapTasks);
      }
      appliedParts.push(`${plan.taskUpdates.length} görev`);
    }

    if (selection.rooms && plan.roomUpdates.length > 0) {
      const roomUpdateMap = new Map(
        plan.roomUpdates.map((ru) => [ru.code, ru.nextRoom]),
      );
      setDemoRoomsState((cur) =>
        cur.map((r) => roomUpdateMap.get(r.code) ?? r),
      );
      appliedParts.push(`${plan.roomUpdates.length} mahal`);
    }

    if (
      (selection.kanbanUpdates && plan.kanbanUpdates.length > 0) ||
      (selection.newKanbanItems && plan.newKanbanItems.length > 0)
    ) {
      const confMap = new Map(
        (selection.kanbanUpdates ? plan.kanbanUpdates : []).map((ku) => [
          ku.code,
          ku.nextItem,
        ]),
      );
      const appended = selection.newKanbanItems ? plan.newKanbanItems : [];
      const applyConf = (items: ConfirmationImport[]) => [
        ...items.map((c) => confMap.get(c.code) ?? c),
        ...appended,
      ];
      if (activePackage) {
        setActivePackage((cur) =>
          cur ? { ...cur, confirmations: applyConf(cur.confirmations) } : cur,
        );
      } else {
        setDemoConfirmationState(applyConf);
      }
      const totalKanban =
        (selection.kanbanUpdates ? plan.kanbanUpdates.length : 0) +
        appended.length;
      appliedParts.push(`${totalKanban} Kanban`);
    }

    if (selection.manpower && plan.manpowerEntries.length > 0) {
      const mergedMp = mergeManpowerLogs(
        plan.manpowerEntries,
        manpowerEntriesRef.current,
      );
      manpowerEntriesRef.current = mergedMp;
      setManpowerEntries(mergedMp);
      saveManpowerLog(mergedMp);
      appliedParts.push(`${plan.manpowerEntries.length} gün puantaj`);
    }

    if (
      selection.procurement &&
      (plan.procurementUpdates.length > 0 ||
        plan.newProcurementPackages.length > 0)
    ) {
      const mergedProc = mergeProcurementPackages(
        [
          ...plan.procurementUpdates.map((u) => u.nextPackage),
          ...plan.newProcurementPackages,
        ],
        procurementPackagesRef.current,
      );
      procurementPackagesRef.current = mergedProc;
      setProcurementPackages(mergedProc);
      saveProcurementPackages(mergedProc);
      appliedParts.push(
        `${plan.procurementUpdates.length + plan.newProcurementPackages.length} tedarik`,
      );
    }

    if (selection.documents && plan.documentUpdates.length > 0) {
      const docMetaMap = new Map(
        plan.documentUpdates.map((du) => [du.code, du.metaPatch]),
      );
      const applyDocs = (docs: DocumentImport[]) =>
        docs.map((d) => {
          const mp = docMetaMap.get(d.code);
          return mp ? { ...d, ...mp } : d;
        });
      if (activePackage) {
        setActivePackage((cur) =>
          cur ? { ...cur, documents: applyDocs(cur.documents) } : cur,
        );
      } else {
        setDemoDocumentsState(applyDocs);
      }
      const incomingLinks: Record<string, string> = {};
      for (const du of plan.documentUpdates) {
        if (du.driveUrl) incomingLinks[du.code] = du.driveUrl;
      }
      if (Object.keys(incomingLinks).length > 0) {
        await handleSaveDocDriveLinks(incomingLinks);
      }
      appliedParts.push(`${plan.documentUpdates.length} belge`);
    }

    if (selection.weeklyReport && plan.weeklyReport) {
      const wr = plan.weeklyReport;
      if (activePackage) {
        setActivePackage((cur) =>
          cur
            ? {
                ...cur,
                reports: [...cur.reports.filter((r) => r.code !== wr.code), wr],
              }
            : cur,
        );
      } else {
        setDemoReportsState((cur) => [
          wr,
          ...cur.filter((r) => r.code !== wr.code),
        ]);
      }
      appliedParts.push(`rapor (${wr.code})`);
    }

    const msg = appliedParts.length
      ? `Yerel önizlemeye kayıpsız uygulandı: ${appliedParts.join(', ')}.`
      : 'Seçilen kategorilerde uygulanacak değişiklik bulunamadı.';
    setNotice(msg);
    return msg;
  }

  const chatActorModules: ModulePermissions = useMemo(
    () =>
      isCurrentProjectLive && myEditorProfile?.modulePermissions
        ? myEditorProfile.modulePermissions
        : ADMIN_MODULE_PERMISSIONS,
    [isCurrentProjectLive, myEditorProfile?.modulePermissions],
  );

  const chatActorAccess: ChatActorAccess = useMemo(
    () => ({
      email: (
        liveSession?.user.email ?? 'yonetici@ornekproje.local'
      ).toLowerCase(),
      isAdmin: !isCurrentProjectLive || liveIsAdmin,
      accessLevel: isCurrentProjectLive ? myAccessLevel : 'admin',
      permissionProfileId: isCurrentProjectLive
        ? (myEditorProfile?.permissionProfileId ?? myAccessLevel)
        : 'admin',
      chatModuleLevel: !isCurrentProjectLive
        ? 'edit'
        : (chatActorModules.chat ??
          (myAccessLevel === 'viewer' ? 'view' : 'edit')),
      isModerator:
        !isCurrentProjectLive ||
        liveIsAdmin ||
        myEditorProfile?.disciplineRole === 'project_manager',
    }),
    [
      liveSession?.user.email,
      isCurrentProjectLive,
      liveIsAdmin,
      myAccessLevel,
      myEditorProfile?.permissionProfileId,
      myEditorProfile?.disciplineRole,
      chatActorModules.chat,
    ],
  );

  const totalUnreadChatCount = useMemo(() => {
    const readableIds = new Set(
      chatChannels
        .filter((ch) => canActorReadChatChannel(ch, chatActorAccess))
        .map((ch) => ch.id),
    );
    let count = 0;
    for (const msg of chatMessages) {
      if (msg.deletedAt || !readableIds.has(msg.channelId)) continue;
      if (msg.authorEmail.toLowerCase() === chatActorAccess.email) continue;
      const cursor = chatCursors[msg.channelId] ?? '';
      if (!cursor || msg.createdAt > cursor) {
        count += 1;
      }
    }
    return count;
  }, [chatChannels, chatMessages, chatCursors, chatActorAccess]);

  useEffect(() => {
    updateAppUnreadBadge(totalUnreadChatCount, APP_NAME);
  }, [totalUnreadChatCount]);

  const handleActiveChatChannelChange = useCallback((channelId: string) => {
    activeChatChannelIdRef.current = channelId;
  }, []);

  const handleToggleChatSound = useCallback(() => {
    setChatNotifPrefs((prev) => {
      const next: ChatNotificationPrefs = {
        ...prev,
        soundEnabled: !prev.soundEnabled,
      };
      saveChatNotificationPrefs(next);
      if (next.soundEnabled) {
        playChatNotificationChime();
      }
      return next;
    });
  }, []);

  const handleManualChatSync = useCallback(async () => {
    if (!isCurrentProjectLive || !liveWorkspace || !chatTableReady) return;
    await syncChatDelta(liveWorkspace.projectId, liveSession?.user.email);
    await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
  }, [
    isCurrentProjectLive,
    liveWorkspace,
    chatTableReady,
    liveSession,
    syncChatDelta,
    refreshLiveChat,
  ]);

  async function handleToggleChatNotifications() {
    if (pushBusy) return;
    const webPushReady = Boolean(
      isCurrentProjectLive &&
      liveWorkspace &&
      liveSession?.user.email &&
      aiChatConfig.webPushEnabled &&
      aiChatConfig.webPushVapidPublicKey.trim() &&
      isWebPushSupported(),
    );

    // If alerts are already on (and either push is already active or push is not configured), turn off cleanly
    if (
      chatNotifPrefs.browserAlertsEnabled &&
      notifPermission === 'granted' &&
      (chatNotifPrefs.webPushActive || !webPushReady)
    ) {
      setPushBusy(true);
      try {
        const oldEndpoint = await unsubscribeBrowserFromWebPush();
        if (oldEndpoint && liveWorkspace && liveSession?.user.email) {
          await deleteLivePushSubscription(
            liveWorkspace.projectId,
            liveSession.user.email,
            oldEndpoint,
          ).catch(() => undefined);
        }
        const next: ChatNotificationPrefs = {
          ...chatNotifPrefs,
          browserAlertsEnabled: false,
          webPushActive: false,
        };
        setChatNotifPrefs(next);
        saveChatNotificationPrefs(next);
        setNotice('Sohbet masaüstü ve mobil push bildirimleri kapatıldı.');
      } catch (err) {
        setNotice(
          `Bildirim kapatılırken hata oluştu: ${err instanceof Error ? err.message : 'bilinmeyen hata'}`,
        );
      } finally {
        setPushBusy(false);
      }
      return;
    }

    setPushBusy(true);
    try {
      const perm = await requestChatNotificationPermission();
      setNotifPermission(perm);
      if (perm !== 'granted') {
        setNotice(
          perm === 'denied'
            ? 'Tarayıcı bildirim izni engellenmiş. Adres çubuğundaki kilit simgesinden Bildirimler iznini açıp tekrar deneyin.'
            : 'Bildirim izni verilmediği için sohbet uyarıları açılamadı.',
        );
        return;
      }

      if (webPushReady && liveWorkspace && liveSession?.user.email) {
        const sub = await subscribeBrowserToWebPush(
          aiChatConfig.webPushVapidPublicKey,
        );
        const saved = await upsertLivePushSubscription(
          liveWorkspace.projectId,
          liveSession.user.email,
          sub,
        );
        const next: ChatNotificationPrefs = {
          ...chatNotifPrefs,
          browserAlertsEnabled: true,
          webPushActive: saved.saved,
        };
        setChatNotifPrefs(next);
        saveChatNotificationPrefs(next);
        if (next.soundEnabled) playChatNotificationChime();
        setNotice(
          saved.missingTable
            ? 'Tarayıcı bildirimleri açıldı; kilit ekranı mobil push için Supabase v1.6.0 push_subscriptions migrasyonunu çalıştırın.'
            : 'Kilit ekranı mobil push ve anlık sohbet bildirimleri bu cihaz için etkinleştirildi.',
        );
        return;
      }

      const next: ChatNotificationPrefs = {
        ...chatNotifPrefs,
        browserAlertsEnabled: true,
        webPushActive: false,
      };
      setChatNotifPrefs(next);
      saveChatNotificationPrefs(next);
      if (next.soundEnabled) playChatNotificationChime();
      setNotice(
        'Anlık tarayıcı sohbet bildirimleri açıldı. Telefon kilitliyken push için Yönetim → AI & Sohbet bölümünden VAPID anahtarını girebilirsiniz.',
      );
    } catch (err) {
      setNotice(
        `Bildirim aboneliği kurulamadı: ${err instanceof Error ? err.message : 'bilinmeyen hata'}`,
      );
    } finally {
      setPushBusy(false);
    }
  }

  async function handleSendTestPush(
    functionUrlOverride?: string,
  ): Promise<{ ok: boolean; message: string }> {
    if (!isCurrentProjectLive || !liveWorkspace || !liveSession?.access_token) {
      return {
        ok: false,
        message: 'Test push yalnızca canlı Supabase oturumunda gönderilebilir.',
      };
    }
    const res = await dispatchLiveChatPush({
      functionUrl: functionUrlOverride || aiChatConfig.pushFunctionUrl,
      accessToken: liveSession.access_token,
      projectId: liveWorkspace.projectId,
      testOnly: true,
    });
    if (res.ok) {
      return {
        ok: true,
        message:
          res.message ||
          `Test push bildirimi ${res.sent ?? 0} kayıtlı cihaza iletildi.`,
      };
    }
    return {
      ok: false,
      message: res.message || 'Test push bildirimi gönderilemedi.',
    };
  }

  const chatProjectContext = useMemo(
    () => ({
      project: {
        code: activeProject.code,
        name: activeProject.name,
        location: activeProject.location,
        targetDate: activeProject.targetDate ?? null,
      },
      tasks: activeTasks,
      rooms: activeRooms,
      confirmations: activeConfirmations,
      procurement: procurementPackages,
      manpower: manpowerEntries,
      documents: rawDocuments,
      docDriveLinks,
      reports: activeReports,
      teamNames: assigneeOptions.map((a) => a.label),
    }),
    [
      activeProject.code,
      activeProject.name,
      activeProject.location,
      activeProject.targetDate,
      activeTasks,
      activeRooms,
      activeConfirmations,
      procurementPackages,
      manpowerEntries,
      rawDocuments,
      docDriveLinks,
      activeReports,
      assigneeOptions,
    ],
  );

  async function handleSaveAiChatConfig(next: AiChatSharedConfig) {
    const normalized = normalizeAiChatConfig(next);
    setAiChatConfig(normalized);
    saveLocalAiChatConfig(normalized);
    if (isCurrentProjectLive && liveWorkspace && liveIsAdmin && isOnline) {
      await upsertLiveProjectAppState(
        liveWorkspace.projectId,
        'ai_chat_config',
        normalized,
        liveSession?.user.email,
      );
      setLiveWorkspace((current) =>
        current
          ? {
              ...current,
              appState: { ...current.appState, ai_chat_config: normalized },
            }
          : current,
      );
      setNotice('AI ve sohbet ayarları Supabase bulutuna kaydedildi.');
      return;
    }
    setNotice('AI ve sohbet ayarları yerel olarak kaydedildi.');
  }

  async function handleSaveChatChannel(
    channel: Omit<ChatChannel, 'id'> & { id?: string },
  ) {
    if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
      const saved = await upsertLiveChatChannel(
        liveWorkspace.projectId,
        channel,
      );
      setChatChannels((prev) => {
        const exists = prev.some(
          (c) => c.id === saved.id || c.slug === saved.slug,
        );
        return exists
          ? prev.map((c) =>
              c.id === saved.id || c.slug === saved.slug ? saved : c,
            )
          : [...prev, saved];
      });
      setNotice(`"#${saved.slug}" kanalı Supabase bulutuna kaydedildi.`);
      return;
    }
    const localId =
      channel.id || createLocalChatId(`local-channel-${channel.slug}`);
    const nextChannel: ChatChannel = { ...channel, id: localId };
    setChatChannels((prev) => {
      const exists = prev.some(
        (c) => c.id === nextChannel.id || c.slug === nextChannel.slug,
      );
      const updated = exists
        ? prev.map((c) =>
            c.id === nextChannel.id || c.slug === nextChannel.slug
              ? nextChannel
              : c,
          )
        : [...prev, nextChannel];
      saveLocalChatChannels(updated);
      return updated;
    });
    setNotice(`"#${nextChannel.slug}" kanalı kaydedildi.`);
  }

  const handleMarkChatChannelRead = useCallback(
    (channelId: string) => {
      const nowIso = new Date().toISOString();
      setChatCursors((prev) => {
        const next = { ...prev, [channelId]: nowIso };
        saveLocalChatCursors(next);
        return next;
      });
      const userEmail = liveSession?.user.email;
      if (
        isCurrentProjectLive &&
        liveWorkspace &&
        chatTableReady &&
        userEmail &&
        isOnline
      ) {
        void upsertLiveChatReadCursor(
          liveWorkspace.projectId,
          channelId,
          userEmail,
          nowIso,
        ).catch(() => undefined);
      }
    },
    [
      isCurrentProjectLive,
      liveWorkspace,
      chatTableReady,
      liveSession,
      isOnline,
    ],
  );

  async function handleSendChatMessage(input: {
    channelId: string;
    parentMessageId?: string | null;
    body: string;
    messageType?: ChatMessage['messageType'];
    attachments?: FieldPhotoAttachment[];
    entityRefs?: ChatEntityRef[];
    parsedManpower?: DailyManpowerEntry | null;
    aiStatus?: ChatMessage['aiStatus'];
    overrideAuthorName?: string;
    overrideAuthorRole?: string;
  }): Promise<ChatMessage | null> {
    const authorEmail = chatActorAccess.email;
    const authorName = input.overrideAuthorName || currentActorName;
    const authorRole =
      input.overrideAuthorRole || myEditorProfile?.roleTitle || 'Proje Ekibi';
    const authorCompany = myEditorProfile?.companyName || '';

    if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
      const created = await sendLiveChatMessage(liveWorkspace.projectId, {
        channelId: input.channelId,
        parentMessageId: input.parentMessageId ?? null,
        authorEmail,
        authorName,
        authorRole,
        authorCompany,
        body: input.body,
        messageType: input.messageType ?? 'text',
        attachments: input.attachments ?? [],
        entityRefs: input.entityRefs ?? [],
        parsedManpower: input.parsedManpower ?? null,
        aiStatus: input.aiStatus ?? 'unprocessed',
      });
      seenChatMessageIdsRef.current.add(created.id);
      if (
        created.createdAt &&
        (!latestChatTimestampRef.current ||
          created.createdAt > latestChatTimestampRef.current)
      ) {
        latestChatTimestampRef.current = created.createdAt;
      }
      setChatMessages((prev) =>
        prev.some((m) => m.id === created.id) ? prev : [...prev, created],
      );
      void sendChatRealtimePing(liveWorkspace.projectId, {
        channelId: input.channelId,
        messageId: created.id,
      });
      if (
        aiChatConfig.webPushEnabled &&
        aiChatConfig.webPushVapidPublicKey.trim() &&
        (input.messageType ?? 'text') === 'text'
      ) {
        void dispatchLiveChatPush({
          functionUrl: aiChatConfig.pushFunctionUrl,
          accessToken: liveSession?.access_token,
          projectId: liveWorkspace.projectId,
          channelId: input.channelId,
          messageId: created.id,
        });
      }
      await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
      return created;
    }

    const nowIso = new Date().toISOString();
    const localMsg: ChatMessage = {
      id: createLocalChatId('local-msg'),
      channelId: input.channelId,
      parentMessageId: input.parentMessageId ?? null,
      broadcastFromMessageId: null,
      authorEmail,
      authorName,
      authorRole,
      authorCompany,
      body: input.body,
      messageType: input.messageType ?? 'text',
      attachments: input.attachments ?? [],
      entityRefs: input.entityRefs ?? [],
      parsedManpower: input.parsedManpower ?? null,
      aiStatus: input.aiStatus ?? 'unprocessed',
      aiRunId: null,
      aiAppliedRefs: [],
      createdAt: nowIso,
    };

    const sourceChannel = chatChannels.find((c) => c.id === input.channelId);
    const fanoutMessages: ChatMessage[] =
      sourceChannel?.kind === 'broadcast' && localMsg.messageType === 'text'
        ? chatChannels
            .filter((ch) => ch.id !== sourceChannel.id && !ch.isArchived)
            .map((ch) => buildBroadcastMirrorMessage(localMsg, ch.id))
        : [];

    setChatMessages((prev) => {
      const next = [...prev, localMsg, ...fanoutMessages];
      saveLocalChatMessages(next);
      return next;
    });
    return localMsg;
  }

  async function handleEditChatMessage(
    messageId: string,
    nextBody: string,
  ): Promise<void> {
    const body = nextBody.trim();
    if (!body) throw new Error('Mesaj metni boş olamaz.');
    const target = chatMessages.find((m) => m.id === messageId);
    if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
      await editLiveChatMessage(liveWorkspace.projectId, messageId, body);
      if (target) {
        void sendChatRealtimePing(liveWorkspace.projectId, {
          channelId: target.channelId,
          messageId,
        });
      }
      await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
      return;
    }
    const nowIso = new Date().toISOString();
    setChatMessages((prev) => {
      const next = applyChatMessageEdit(
        prev,
        messageId,
        body,
        chatActorAccess.email,
        nowIso,
      );
      saveLocalChatMessages(next);
      return next;
    });
  }

  async function handleDeleteChatMessage(messageId: string): Promise<void> {
    const target = chatMessages.find((m) => m.id === messageId);
    if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
      await deleteLiveChatMessage(liveWorkspace.projectId, messageId);
      setChatMessages((prev) =>
        prev.filter(
          (m) => m.id !== messageId && m.broadcastFromMessageId !== messageId,
        ),
      );
      if (target) {
        void sendChatRealtimePing(liveWorkspace.projectId, {
          channelId: target.channelId,
          messageId,
        });
      }
      await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
      return;
    }
    const nowIso = new Date().toISOString();
    setChatMessages((prev) => {
      const next = applyChatMessageSoftDelete(
        prev,
        messageId,
        chatActorAccess.email,
        nowIso,
      );
      saveLocalChatMessages(next);
      return next;
    });
  }

  async function handleImportManpowerFromChat(
    entry: DailyManpowerEntry,
    sourceMessageId?: string,
  ) {
    const merged = mergeManpowerLogs([entry], manpowerEntriesRef.current);
    await handleSaveManpowerEntry(entry, merged);
    if (sourceMessageId) {
      const ref: ChatEntityRef = { type: 'manpower', code: entry.date };
      if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
        await markLiveChatMessagesProcessed(
          liveWorkspace.projectId,
          [sourceMessageId],
          null,
          [ref],
        );
        await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
      } else {
        setChatMessages((prev) => {
          const next = prev.map((m) =>
            m.id === sourceMessageId
              ? {
                  ...m,
                  aiStatus: 'processed' as const,
                  aiAppliedRefs: [...m.aiAppliedRefs, ref],
                }
              : m,
          );
          saveLocalChatMessages(next);
          return next;
        });
      }
    }
  }

  async function handleQuickCreateKanbanFromChat(input: {
    subject: string;
    note: string;
    attachments: FieldPhotoAttachment[];
    sourceMessageId: string;
    channelName: string;
  }): Promise<string | null> {
    const code = nextIssueCode(activeConfirmations, 'SH');
    const drivePhotoLinks = input.attachments
      .map((a) => a.driveUrl)
      .filter(Boolean)
      .join(' · ');
    const confirmation: ConfirmationImport = {
      code,
      subject: input.subject || 'Sohbetten saha konusu',
      discipline: 'Genel Koordinasyon',
      source: serializeIssueSource({
        stage: 'todo',
        priority: 'Normal',
        floor: 'Dış Cephe / Genel',
        origin: `Sohbet: ${input.channelName}`,
      }),
      owner: currentActorName,
      dueDate: null,
      status: 'Açık',
      decision: appendIssueNote(
        '',
        drivePhotoLinks
          ? `${input.note}\nFotoğraf: ${drivePhotoLinks}`
          : input.note,
        currentActorName,
      ),
      closingDocument: drivePhotoLinks,
    };
    await handleAddConfirmation(confirmation);
    const ref: ChatEntityRef = { type: 'kanban', code };
    if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
      await markLiveChatMessagesProcessed(
        liveWorkspace.projectId,
        [input.sourceMessageId],
        null,
        [ref],
      );
      await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
    } else {
      setChatMessages((prev) => {
        const next = prev.map((m) =>
          m.id === input.sourceMessageId
            ? {
                ...m,
                aiStatus: 'processed' as const,
                aiAppliedRefs: [...m.aiAppliedRefs, ref],
              }
            : m,
        );
        saveLocalChatMessages(next);
        return next;
      });
    }
    return code;
  }

  async function handleQuickAddRoomPunchFromChat(input: {
    roomCode: string;
    description: string;
    attachments: FieldPhotoAttachment[];
    sourceMessageId: string;
  }) {
    const targetRoom = activeRooms.find(
      (r) =>
        r.code.trim().toUpperCase() === input.roomCode.trim().toUpperCase(),
    );
    if (!targetRoom) {
      throw new Error(`Mahal bulunamadı: ${input.roomCode}`);
    }
    const newPunch: PunchItem = {
      id: createLocalChatId('punch-chat'),
      phase: 2,
      description: input.description,
      owner: currentActorName,
      dueDate: null,
      status: 'Açık',
      closingNote: '',
      createdAt: new Date().toISOString(),
      photos: input.attachments.length > 0 ? input.attachments : undefined,
    };
    handleUpdateRoom({
      ...targetRoom,
      punchList: [...targetRoom.punchList, newPunch],
      updatedAt: new Date().toISOString(),
    });
    const ref: ChatEntityRef = { type: 'room', code: targetRoom.code };
    if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
      await markLiveChatMessagesProcessed(
        liveWorkspace.projectId,
        [input.sourceMessageId],
        null,
        [ref],
      );
      await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
    } else {
      setChatMessages((prev) => {
        const next = prev.map((m) =>
          m.id === input.sourceMessageId
            ? {
                ...m,
                aiStatus: 'processed' as const,
                aiAppliedRefs: [...m.aiAppliedRefs, ref],
              }
            : m,
        );
        saveLocalChatMessages(next);
        return next;
      });
    }
  }

  async function handleApplyChatAiTriagePlan(input: {
    plan: Parameters<typeof handleApplyAiMasterPlan>[0];
    selection: AiMasterSelection;
    sourceMessageIds: string[];
    channelIds: string[];
    channelNames: string[];
    primaryChannelId: string;
    triggerMode: AiTriageRunRecord['triggerMode'];
    provider: string;
    modelName: string;
    onProgress: (msg: string) => void;
  }): Promise<string> {
    const summary = await handleApplyAiMasterPlan(
      input.plan,
      input.selection,
      input.onProgress,
    );

    const appliedRefs: ChatEntityRef[] = [
      ...(input.selection.newKanbanItems
        ? input.plan.newKanbanItems.map((k) => ({
            type: 'kanban' as const,
            code: k.code,
          }))
        : []),
      ...(input.selection.kanbanUpdates
        ? input.plan.kanbanUpdates.map((k) => ({
            type: 'kanban' as const,
            code: k.code,
          }))
        : []),
      ...(input.selection.rooms
        ? input.plan.roomUpdates.map((r) => ({
            type: 'room' as const,
            code: r.code,
          }))
        : []),
      ...(input.selection.manpower
        ? input.plan.manpowerEntries.map((m) => ({
            type: 'manpower' as const,
            code: m.date,
          }))
        : []),
    ];

    const nowIso = new Date().toISOString();
    let runId: string | null = null;

    if (isCurrentProjectLive && liveWorkspace && chatTableReady && isOnline) {
      const savedRun = await insertLiveAiTriageRun(liveWorkspace.projectId, {
        triggeredByEmail: chatActorAccess.email,
        triggeredByName: currentActorName,
        triggerMode: input.triggerMode,
        channelIds: input.channelIds,
        channelNames: input.channelNames,
        windowStart: null,
        windowEnd: nowIso,
        messageCount: input.sourceMessageIds.length,
        sourceMessageIds: input.sourceMessageIds,
        provider: input.provider,
        modelName: input.modelName,
        status: 'applied',
        appliedSummary: summary,
        appliedRefs,
        appliedAt: nowIso,
      });
      runId = savedRun.id;
      await markLiveChatMessagesProcessed(
        liveWorkspace.projectId,
        input.sourceMessageIds,
        runId,
        appliedRefs.slice(0, 8),
      );
      await sendLiveChatMessage(liveWorkspace.projectId, {
        channelId: input.primaryChannelId,
        authorEmail: chatActorAccess.email,
        authorName: currentActorName,
        authorRole: 'AI İşlem Özeti',
        authorCompany: '',
        body: `${input.sourceMessageIds.length} sohbet mesajı işlendi (${input.channelNames.join(', ')}).\n${summary}`,
        messageType: 'system_ai_receipt',
        aiStatus: 'ignored',
        aiRunId: runId,
        aiAppliedRefs: appliedRefs.slice(0, 8),
      });
      await refreshLiveChat(liveWorkspace.projectId, liveSession?.user.email);
    } else {
      const localRun: AiTriageRunRecord = {
        id: createLocalChatId('local-run'),
        triggeredByEmail: chatActorAccess.email,
        triggeredByName: currentActorName,
        triggerMode: input.triggerMode,
        channelIds: input.channelIds,
        channelNames: input.channelNames,
        windowStart: null,
        windowEnd: nowIso,
        messageCount: input.sourceMessageIds.length,
        sourceMessageIds: input.sourceMessageIds,
        provider: input.provider,
        modelName: input.modelName,
        status: 'applied',
        appliedSummary: summary,
        appliedRefs,
        createdAt: nowIso,
        appliedAt: nowIso,
      };
      setAiTriageRuns((prev) => {
        const next = [localRun, ...prev];
        saveLocalAiTriageRuns(next);
        return next;
      });
      const idSet = new Set(input.sourceMessageIds);
      const receiptMsg: ChatMessage = {
        id: createLocalChatId('local-receipt'),
        channelId: input.primaryChannelId,
        parentMessageId: null,
        broadcastFromMessageId: null,
        authorEmail: chatActorAccess.email,
        authorName: currentActorName,
        authorRole: 'AI İşlem Özeti',
        authorCompany: '',
        body: `${input.sourceMessageIds.length} sohbet mesajı işlendi (${input.channelNames.join(', ')}).\n${summary}`,
        messageType: 'system_ai_receipt',
        attachments: [],
        entityRefs: [],
        parsedManpower: null,
        aiStatus: 'ignored',
        aiRunId: localRun.id,
        aiAppliedRefs: appliedRefs.slice(0, 8),
        createdAt: nowIso,
      };
      setChatMessages((prev) => {
        const next = [
          ...prev.map((m) =>
            idSet.has(m.id)
              ? {
                  ...m,
                  aiStatus: 'processed' as const,
                  aiRunId: localRun.id,
                  aiAppliedRefs: appliedRefs.slice(0, 6),
                }
              : m,
          ),
          receiptMsg,
        ];
        saveLocalChatMessages(next);
        return next;
      });
    }

    return summary;
  }

  async function flushRoomSave(code: string) {
    roomSaveTimers.current.delete(code);
    if (inFlightRoomSaves.current.has(code)) {
      return;
    }
    inFlightRoomSaves.current.add(code);
    let hadError = false;
    try {
      while (pendingRoomSaves.current.has(code)) {
        const draft = pendingRoomSaves.current.get(code);
        if (!draft) break;
        const latestWorkspace = liveWorkspaceRef.current;
        if (
          !latestWorkspace ||
          !liveCanEditRef.current ||
          !latestWorkspace.roomTableReady
        ) {
          break;
        }
        const liveVersion =
          latestWorkspace.roomHandovers.find((item) => item.code === code)
            ?.version ?? draft.version;
        pendingRoomSaves.current.delete(code);
        setLiveStatus('saving');
        try {
          const saved = await saveLiveRoomHandover(latestWorkspace.projectId, {
            ...draft,
            version: liveVersion,
          });
          const updateRooms = (rooms: RoomHandover[]) =>
            rooms.map((item) =>
              item.code === code
                ? {
                    ...item,
                    id: saved.id,
                    version: saved.version,
                    updatedAt: saved.updatedAt,
                  }
                : item,
            );
          const currentRef = liveWorkspaceRef.current;
          if (currentRef) {
            liveWorkspaceRef.current = {
              ...currentRef,
              roomHandovers: updateRooms(currentRef.roomHandovers),
            };
          }
          setLiveWorkspace((current) =>
            current
              ? {
                  ...current,
                  roomHandovers: updateRooms(current.roomHandovers),
                }
              : current,
          );
        } catch (error: unknown) {
          let recovered = false;
          if (isOnline) {
            try {
              const latestServerRoom = await fetchLiveRoomHandoverByCode(
                latestWorkspace.projectId,
                code,
              );
              if (latestServerRoom) {
                const mergedDraft = mergeRoomHandoverConflict(
                  latestServerRoom,
                  draft,
                );
                const retried = await saveLiveRoomHandover(
                  latestWorkspace.projectId,
                  mergedDraft,
                );
                const updateMergedRoom = (rooms: RoomHandover[]) =>
                  rooms.map((item) =>
                    item.code === code
                      ? {
                          ...mergedDraft,
                          id: retried.id,
                          version: retried.version,
                          updatedAt: retried.updatedAt,
                        }
                      : item,
                  );
                const currentRef = liveWorkspaceRef.current;
                if (currentRef) {
                  liveWorkspaceRef.current = {
                    ...currentRef,
                    roomHandovers: updateMergedRoom(currentRef.roomHandovers),
                  };
                }
                setLiveWorkspace((current) =>
                  current
                    ? {
                        ...current,
                        roomHandovers: updateMergedRoom(current.roomHandovers),
                      }
                    : current,
                );
                recovered = true;
                setLiveStatus('connected');
                setNotice(
                  `${code} eşzamanlı düzenleme ile kayıpsız birleştirilip Supabase’e kaydedildi.`,
                );
              }
            } catch {
              // fallback to persistent offline queue below
            }
          }
          if (!recovered) {
            hadError = true;
            setOfflineQueue(
              enqueueOfflineItem({
                kind: 'room_update',
                entityKey: code,
                payload: draft,
              }),
            );
            pendingRoomSaves.current.delete(code);
            setLiveStatus('error');
            setNotice(
              `${error instanceof Error ? error.message : 'Mahal tutanağı kaydedilemedi.'} Değişiklik çevrimdışı kuyruğa güvenle alındı.`,
            );
            void refreshLiveWorkspace(latestWorkspace.package.project.code);
            break;
          }
        }
        if (roomSaveTimers.current.has(code)) {
          break;
        }
      }
      if (
        !hadError &&
        pendingRoomSaves.current.size === 0 &&
        roomSaveTimers.current.size === 0 &&
        inFlightRoomSaves.current.size <= 1
      ) {
        setLiveStatus('connected');
        setNotice(
          'Mahal tutanağı Supabase’e kaydedildi ve audit geçmişine işlendi.',
        );
      }
    } finally {
      inFlightRoomSaves.current.delete(code);
    }
  }

  async function handleCreateRoom(room: RoomHandover) {
    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || !liveWorkspace.roomTableReady) {
        throw new Error(
          'Canlı projeye mahal eklemek için düzenleyici girişi ve güncel Supabase şeması gerekir.',
        );
      }
      const created = await createLiveRoomHandover(
        liveWorkspace.projectId,
        room,
      );
      setLiveWorkspace((current) =>
        current
          ? {
              ...current,
              roomHandovers: [...current.roomHandovers, created],
            }
          : current,
      );
      setNotice(`${created.code} mahal kontrol kartı Supabase’e kaydedildi.`);
      return;
    }

    setDemoRoomsState((current) => [...current, room]);
    setNotice(`${room.code} mahal kontrol kartı yerel önizlemeye eklendi.`);
  }

  async function handleSeedCatalogRooms(roomsToSeed: RoomHandover[]) {
    if (!isCurrentProjectLive || !liveWorkspace) {
      return { inserted: 0, skipped: roomsToSeed.length };
    }
    if (!liveCanEdit || !liveWorkspace.roomTableReady) {
      throw new Error(
        'Örnek mahal paketini aktarmak için düzenleyici girişi ve room_handovers tablosu gerekir.',
      );
    }
    const result = await bulkSeedLiveRoomHandovers(
      liveWorkspace.projectId,
      roomsToSeed,
    );
    await refreshLiveWorkspace(liveWorkspace.package.project.code);
    setNotice(
      result.inserted > 0
        ? `${result.inserted} örnek mahal kartı canlı Supabase tablosuna aktarıldı.`
        : 'Tüm örnek mahal kartları zaten canlı tabloda kayıtlı.',
    );
    return result;
  }

  async function handleImportRoomCatalog(
    incomingRooms: RoomHandover[],
  ): Promise<{ created: number; updated: number }> {
    if (incomingRooms.length === 0) {
      return { created: 0, updated: 0 };
    }
    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || !liveWorkspace.roomTableReady) {
        throw new Error(
          'Mahal kataloğunu içe aktarmak için düzenleyici girişi ve room_handovers tablosu gerekir.',
        );
      }
      setLiveStatus('saving');
      try {
        const result = await bulkUpsertLiveRoomHandovers(
          liveWorkspace.projectId,
          incomingRooms,
        );
        const currentRef = liveWorkspaceRef.current;
        if (currentRef) {
          liveWorkspaceRef.current = {
            ...currentRef,
            roomHandovers: result.rooms,
          };
        }
        setLiveWorkspace((current) =>
          current
            ? {
                ...current,
                roomHandovers: result.rooms,
              }
            : current,
        );
        setLiveStatus('connected');
        setNotice(
          `Mahal kataloğu Supabase’e aktarıldı: ${result.created} yeni mahal eklendi, ${result.updated} mevcut mahal güncellendi (checklist, onaylar ve eksikler korundu).`,
        );
        return { created: result.created, updated: result.updated };
      } catch (error) {
        setLiveStatus('error');
        setNotice(
          `Mahal kataloğu aktarılamadı: ${error instanceof Error ? error.message : 'bilinmeyen hata'}.`,
        );
        throw error;
      }
    }

    const nextList = [...demoRoomsState];
    const indexByCode = new Map<string, number>();
    nextList.forEach((room, idx) => {
      indexByCode.set(room.code.trim().toUpperCase(), idx);
    });
    let created = 0;
    let updated = 0;
    for (const incoming of incomingRooms) {
      const key = incoming.code.trim().toUpperCase();
      if (!key) continue;
      const existingIdx = indexByCode.get(key);
      if (existingIdx !== undefined) {
        nextList[existingIdx] = mergeRoomHandoverConflict(
          nextList[existingIdx],
          incoming,
        );
        updated += 1;
      } else {
        indexByCode.set(key, nextList.length);
        nextList.push(incoming);
        created += 1;
      }
    }
    setDemoRoomsState(nextList);
    setNotice(
      `Mahal kataloğu yerel önizlemeye aktarıldı: ${created} yeni mahal eklendi, ${updated} mevcut mahal güncellendi.`,
    );
    return { created, updated };
  }

  function handleResetDemo() {
    if (supabaseConfigured || isCurrentProjectLive) return;
    if (typeof window !== 'undefined') {
      try {
        const keysToClear: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const key = window.localStorage.key(i);
          if (key && key.startsWith('santiye_')) {
            keysToClear.push(key);
          }
        }
        for (const key of keysToClear) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // ignore storage restrictions
      }
    }
    const defaultDrawings = [...DEFAULT_DRAWING_SHEETS];
    const defaultManpower = DEFAULT_MANPOWER_LOG.map((entry) => ({
      ...entry,
      trades: { ...entry.trades },
    }));
    const defaultProcurement = DEFAULT_PROCUREMENT_PACKAGES.map((pkg) => ({
      ...pkg,
      linkedTaskCodes: [...pkg.linkedTaskCodes],
    }));
    setActivePackage(null);
    setSelectedFile(null);
    setPendingImport(null);
    setFilter('Tümü');
    setDeepLinkRoomCode('');
    setDeepLinkKanbanCode('');
    setDemoTaskState(demoTasks);
    setDemoConfirmationState(initialDemoConfirmations);
    setDemoRoomsState(demoRoomHandovers);
    setDemoReportsState([...demoReports]);
    setDemoDocumentsState(demoDocuments);
    drawingSheetsRef.current = defaultDrawings;
    setDrawingSheets(defaultDrawings);
    drawingFloorPlansByKeyRef.current = {};
    setDrawingFloorPlansByKey({});
    setBimWizardOpen(false);
    manpowerEntriesRef.current = defaultManpower;
    setManpowerEntries(defaultManpower);
    procurementPackagesRef.current = defaultProcurement;
    setProcurementPackages(defaultProcurement);
    const defaultProfile: ProjectProfile = {
      ...DEMO_PROJECT_PROFILE,
      subcontractors: DEMO_PROJECT_PROFILE.subcontractors.map((item) => ({
        ...item,
      })),
    };
    projectProfileRef.current = defaultProfile;
    setProjectProfile(defaultProfile);
    setRoleLockConfig(DEFAULT_ROLE_LOCK_CONFIG);
    const demoChat = createDemoChatState(demoProject.code);
    setChatChannels(demoChat.channels);
    setChatMessages(demoChat.messages);
    setChatCursors({});
    setAiTriageRuns([]);
    setAiChatConfig(loadLocalAiChatConfig());
    docDriveLinksRef.current = {};
    setDocDriveLinks({});
    setOfflineQueue([]);
    setNotice('Demo verileri başlangıç durumuna sıfırlandı.');
  }

  function handleUpdateRoom(updated: RoomHandover) {
    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || !liveWorkspace.roomTableReady) {
        setNotice(
          'Canlı mahal tutanaklarını değiştirmek için düzenleyici girişi gerekir.',
        );
        return;
      }
      const replaceRoom = (rooms: RoomHandover[]) =>
        rooms.map((item) => (item.code === updated.code ? updated : item));
      setLiveWorkspace((current) =>
        current
          ? { ...current, roomHandovers: replaceRoom(current.roomHandovers) }
          : current,
      );
      if (!isOnline) {
        setOfflineQueue(
          enqueueOfflineItem({
            kind: 'room_update',
            entityKey: updated.code,
            payload: updated,
          }),
        );
        setNotice(
          `${updated.code} çevrimdışı kuyruğa kaydedildi; sinyal gelince Supabase’e eşitlenecek.`,
        );
        return;
      }
      pendingRoomSaves.current.set(updated.code, updated);
      const existingTimer = roomSaveTimers.current.get(updated.code);
      if (existingTimer) clearTimeout(existingTimer);
      setLiveStatus('saving');
      setNotice('Mahal tutanağı Supabase’e kaydediliyor...');
      const timer = setTimeout(() => void flushRoomSave(updated.code), 550);
      roomSaveTimers.current.set(updated.code, timer);
      return;
    }

    setDemoRoomsState((current) =>
      current.map((item) => (item.code === updated.code ? updated : item)),
    );
    setNotice('Mahal kontrol değişikliği yerel önizlemeye uygulandı.');
  }

  async function handleCreatePinKanbanIssue(input: {
    sheet: ProjectDrawingSheet;
    pinTitle: string;
    pinNote: string;
    category: string;
    roomCode?: string;
    linkedPunchId?: string;
    xPercent: number;
    yPercent: number;
    photos: FieldPhotoAttachment[];
  }): Promise<string | undefined> {
    const floorMap: Record<string, IssueFloor> = {
      '-01 FFL': 'Bodrum Kat',
      '00 FFL': 'Zemin Kat',
      '01 FFL': '1. Kat',
      '02 FFL': '2. Kat',
      '03 FFL': 'Çatı Katı',
    };
    const floor: IssueFloor =
      floorMap[input.sheet.floor] ?? 'Dış Cephe / Genel';

    const disciplineMap: Record<string, IssueDiscipline> = {
      'Mekanik & HVAC': 'Mekanik & HVAC',
      'Mutfak & Üretim': 'Mekanik & HVAC',
      Mimari: 'Kaba İnşaat',
      'Tavan (RCP)': 'İnce İşler',
      'Elektrik & Yangın': 'Sıhhi Tesisat & Altyapı',
    };
    const discipline: IssueDiscipline =
      disciplineMap[input.sheet.discipline] ?? 'İnce İşler';

    const code = nextIssueCode(activeConfirmations, 'SH');
    const now = new Date();
    const dateLabel = `${String(now.getDate()).padStart(2, '0')}.${String(now.getMonth() + 1).padStart(2, '0')}.${now.getFullYear()}`;
    const xCoord = Math.round(input.xPercent * 10) / 10;
    const yCoord = Math.round(input.yPercent * 10) / 10;
    const detailParts: string[] = [
      `[Pafta ${input.sheet.code} · %${xCoord}, %${yCoord}]`,
      input.category,
    ];
    if (input.roomCode?.trim()) {
      detailParts.push(`Mahal: ${input.roomCode.trim().toUpperCase()}`);
    }
    if (input.pinNote.trim()) {
      detailParts.push(input.pinNote.trim());
    }
    const driveLinks = input.photos
      .map((photo) => photo.driveUrl?.trim())
      .filter((url): url is string => Boolean(url));
    const decisionBody =
      driveLinks.length > 0
        ? `${detailParts.join(' · ')}\nDrive Fotoğraflar:\n${driveLinks.map((url) => `- ${url}`).join('\n')}`
        : detailParts.join(' · ');

    const pinOrigin =
      input.roomCode?.trim() && input.linkedPunchId?.trim()
        ? `Pafta İğnesi ${input.sheet.code} · ${formatPunchLinkTag(input.roomCode, input.linkedPunchId)}`
        : `Pafta İğnesi ${input.sheet.code}`;

    const newIssue: ConfirmationImport = {
      code,
      subject: input.roomCode?.trim()
        ? `[${input.sheet.code} · ${input.roomCode.trim().toUpperCase()}] ${input.pinTitle}`
        : `[${input.sheet.code}] ${input.pinTitle}`,
      discipline,
      owner: currentActorName,
      dueDate: null,
      status: 'Açık',
      source: serializeIssueSource({
        floor,
        priority: input.category === 'Çakışma' ? 'Kritik' : 'Yüksek',
        stage: 'todo',
        origin: pinOrigin,
      }),
      decision: `[${dateLabel} · ${currentActorName}]: ${decisionBody}`,
      closingDocument: '',
    };

    await handleAddConfirmation(newIssue, {
      skipRefresh: Boolean(input.linkedPunchId),
    });
    return code;
  }

  async function handleCreatePinRoomPunch(input: {
    sheet: ProjectDrawingSheet;
    roomCode: string;
    description: string;
    photos: FieldPhotoAttachment[];
    punchId?: string;
    linkedKanbanCode?: string;
  }): Promise<string | undefined> {
    if (
      isCurrentProjectLive &&
      liveWorkspace &&
      (!liveCanEdit || !liveWorkspace.roomTableReady)
    ) {
      throw new Error(
        'Mahal punch kaydı eklemek için düzenleyici girişi gerekir.',
      );
    }
    const targetRoomCode = input.roomCode.trim().toUpperCase();
    const room = activeRooms.find(
      (item) => item.code.trim().toUpperCase() === targetRoomCode,
    );
    if (!room) {
      throw new Error(`${input.roomCode} mahal kartı bulunamadı.`);
    }
    const nowIso = new Date().toISOString();
    const punch: PunchItem = {
      id: input.punchId?.trim() || makePinPunchId(),
      phase: 3,
      description: `[Pafta ${input.sheet.code}] ${input.description}`,
      owner: currentActorName,
      dueDate: null,
      status: 'Açık',
      closingNote: '',
      createdAt: nowIso,
      photos: input.photos,
      ...(input.linkedKanbanCode?.trim()
        ? { linkedKanbanCode: input.linkedKanbanCode.trim() }
        : {}),
    };
    handleUpdateRoom({
      ...room,
      punchList: [...room.punchList, punch],
      updatedAt: nowIso,
    });
    return punch.id;
  }

  async function handleCreateKanbanFromPunch(
    room: RoomHandover,
    punch: PunchItem,
  ): Promise<string | undefined> {
    const existingLinked = findLinkedConfirmationForPunch(
      room.code,
      punch,
      activeConfirmations,
    );
    if (existingLinked) {
      return existingLinked.code;
    }
    const confirmation = buildKanbanConfirmationFromPunch({
      room,
      punch,
      existingConfirmations: activeConfirmations,
      actorName: currentActorName,
    });
    await handleAddConfirmation(confirmation, { skipRefresh: true });
    return confirmation.code;
  }

  async function handleSyncPunchUpdateToKanban(
    room: RoomHandover,
    punch: PunchItem,
    patch: Partial<
      Pick<PunchItem, 'status' | 'closingNote' | 'notes' | 'photos'>
    >,
  ) {
    const linkedConfirmation = findLinkedConfirmationForPunch(
      room.code,
      punch,
      activeConfirmations,
    );
    if (!linkedConfirmation) return;
    const confirmationPatch = buildConfirmationPatchFromPunchUpdate({
      existingConfirmation: linkedConfirmation,
      roomCode: room.code,
      punch,
      patch,
      actorName: currentActorName,
    });
    if (!confirmationPatch) return;
    await handleUpdateConfirmation(linkedConfirmation.code, confirmationPatch, {
      skipPunchSync: true,
    });
  }

  async function handleBulkSyncRoomPunchesToKanban(): Promise<{
    created: number;
    updatedRooms: number;
  }> {
    const { newConfirmations, updatedRooms } = buildBulkKanbanSyncFromRooms({
      rooms: activeRooms,
      existingConfirmations: activeConfirmations,
      actorName: currentActorName,
    });
    if (newConfirmations.length === 0) {
      return { created: 0, updatedRooms: 0 };
    }

    if (isCurrentProjectLive && liveWorkspace) {
      if (!liveCanEdit || liveStatus !== 'connected') {
        throw new Error(
          'Açık mahal eksiklerini canlı Kanban’a aktarmak için düzenleyici girişi ve aktif bağlantı gerekir.',
        );
      }
      setLiveStatus('saving');
      try {
        await bulkSeedLiveConfirmations(
          liveWorkspace.projectId,
          newConfirmations,
        );
        const savedRooms = new Map<string, RoomHandover>();
        for (const room of updatedRooms) {
          const serverRoom = await fetchLiveRoomHandoverByCode(
            liveWorkspace.projectId,
            room.code,
          );
          const mergedRoom = serverRoom
            ? mergeRoomHandoverConflict(serverRoom, room)
            : room;
          const persisted = await saveLiveRoomHandover(
            liveWorkspace.projectId,
            mergedRoom,
          );
          savedRooms.set(persisted.code, persisted);
        }
        const nextConfirmations = [...activeConfirmations, ...newConfirmations];
        setActivePackage((current) =>
          current
            ? {
                ...current,
                confirmations: [...current.confirmations, ...newConfirmations],
              }
            : current,
        );
        setLiveWorkspace((current) => {
          if (!current) return current;
          const nextVersions = { ...current.confirmationVersions };
          for (const item of newConfirmations) {
            nextVersions[item.code] = 1;
          }
          return {
            ...current,
            confirmationVersions: nextVersions,
            roomHandovers: current.roomHandovers.map(
              (room) => savedRooms.get(room.code) ?? room,
            ),
          };
        });
        scheduleKanbanDriveArchive(nextConfirmations);
        setLiveStatus('connected');
        setNotice(
          `${newConfirmations.length} açık mahal eksiği (${updatedRooms.length} mahal) canlı Kanban’a aktarıldı ve çift yönlü bağlandı.`,
        );
        return {
          created: newConfirmations.length,
          updatedRooms: updatedRooms.length,
        };
      } catch (error) {
        setLiveStatus('error');
        void refreshLiveWorkspace(liveWorkspace.package.project.code);
        throw error;
      }
    }

    if (activePackage) {
      setActivePackage((current) =>
        current
          ? {
              ...current,
              confirmations: [...current.confirmations, ...newConfirmations],
            }
          : current,
      );
    } else {
      setDemoConfirmationState((current) => [...current, ...newConfirmations]);
    }
    const updatedByCode = new Map(
      updatedRooms.map((room) => [room.code, room]),
    );
    setDemoRoomsState((current) =>
      current.map((room) => updatedByCode.get(room.code) ?? room),
    );
    setNotice(
      `${newConfirmations.length} açık mahal eksiği (${updatedRooms.length} mahal) Kanban panosuna aktarıldı.`,
    );
    return {
      created: newConfirmations.length,
      updatedRooms: updatedRooms.length,
    };
  }

  async function handleLogin() {
    setAuthActionBusy(true);
    setNotice(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      setNotice(
        `Google girişi başlatılamadı: ${error instanceof Error ? error.message : 'bilinmeyen giriş hatası'}.`,
      );
      if (authGateStateRef.current !== 'authorized') {
        authGateStateRef.current = 'error';
        setAuthGateState('error');
      }
    } finally {
      setAuthActionBusy(false);
    }
  }

  async function handleSendEmailOtp(email: string) {
    setNotice(null);
    await signInWithEmailOtp(email);
  }

  async function handleVerifyEmailOtp(email: string, code: string) {
    setNotice(null);
    await verifyEmailOtpCode(email, code);
  }

  async function handleLogout() {
    setAuthActionBusy(true);
    try {
      await signOutLive();
      liveSessionRef.current = null;
      setLiveSession(null);
      resetPrivatePortalState('unauthenticated');
      setNotice(null);
    } catch (error) {
      setNotice(
        `Oturum kapatılamadı: ${error instanceof Error ? error.message : 'bilinmeyen çıkış hatası'}.`,
      );
    } finally {
      setAuthActionBusy(false);
    }
  }

  async function openHistory() {
    if (!liveWorkspace || (!liveIsAdmin && !canRead('reports'))) {
      setNotice('Değişiklik geçmişini görüntüleme yetkiniz bulunmuyor.');
      return;
    }
    setHistoryOpen(true);
    setHistoryLoading(true);
    try {
      setAudits(await fetchLiveAudits(liveWorkspace.projectId));
    } catch (error) {
      setNotice(
        `Geçmiş okunamadı: ${error instanceof Error ? error.message : 'bilinmeyen okuma hatası'}.`,
      );
    } finally {
      setHistoryLoading(false);
    }
  }

  async function openEditorsDrawer() {
    if (!liveIsAdmin || !liveWorkspace) {
      setNotice('Yetkili ekip yönetimi yalnızca yöneticilere açıktır.');
      return;
    }
    openAdminSection('team');
  }

  async function syncRoleAccessConfigAfterEditorMutation(
    updatedEditors: LiveAllowedEditor[],
    removedEmail?: string,
  ) {
    const ws = liveWorkspaceRef.current;
    const baseConfig = normalizeRoleLockConfig(
      ws?.appState.role_access_config,
      loadRoleLockConfig(),
    );
    const nextConfig = mergeEditorRolesIntoRoleLockConfig(
      baseConfig,
      updatedEditors,
      removedEmail,
    );
    setRoleLockConfig(nextConfig);
    saveRoleLockConfig(nextConfig);
    if (ws && liveIsAdmin) {
      const updatedWs: LiveWorkspace = {
        ...ws,
        appState: {
          ...ws.appState,
          role_access_config: nextConfig,
        },
      };
      liveWorkspaceRef.current = updatedWs;
      setLiveWorkspace(updatedWs);
      try {
        await upsertLiveProjectAppState(
          ws.projectId,
          'role_access_config',
          nextConfig,
          liveSessionRef.current?.user.email,
        );
      } catch {
        // non-blocking if project_app_state cannot be written
      }
    }
  }

  function syncSelfProfileIfMatched(saved: LiveAllowedEditor) {
    const currentEmail = liveSessionRef.current?.user.email;
    if (
      currentEmail &&
      normalizeEditorEmail(saved.email) === normalizeEditorEmail(currentEmail)
    ) {
      const nextLevel = normalizeAccessLevel(saved.accessLevel, saved.isAdmin);
      const nextCanEdit = hasAnyWritePermission(
        saved.modulePermissions,
        saved.isAdmin,
        nextLevel,
      );
      const nextProfile: MyEditorProfile = {
        authorized: true,
        canEdit: nextCanEdit,
        isAdmin: saved.isAdmin,
        email: saved.email,
        label: saved.label,
        roleKey: saved.roleKey,
        roleTitle: saved.roleTitle,
        disciplineRole: saved.disciplineRole,
        accessLevel: nextLevel,
        permissionProfileId: saved.permissionProfileId,
        modulePermissions: saved.modulePermissions,
        companyName: saved.companyName,
      };
      myEditorProfileRef.current = nextProfile;
      liveCanEditRef.current = nextCanEdit;
      setMyEditorProfile(nextProfile);
      setLiveCanEdit(nextCanEdit);
      setLiveIsAdmin(saved.isAdmin);
    }
  }

  async function handleAddAllowedEditor(input: {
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
  }) {
    const saved = await upsertLiveAllowedEditor(input);
    const updatedList = await fetchLiveAllowedEditors();
    setAllowedEditors(updatedList);
    await syncRoleAccessConfigAfterEditorMutation(updatedList);
    syncSelfProfileIfMatched(saved);
    const levelLabel =
      ACCESS_LEVEL_META[normalizeAccessLevel(saved.accessLevel, saved.isAdmin)]
        .shortLabel;
    setNotice(
      `${saved.email} (${levelLabel} · ${saved.roleTitle}) ekip listesine eklendi.`,
    );
  }

  async function handleUpdateAllowedEditorRole(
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
  ) {
    const saved = await updateLiveAllowedEditor(email, patch);
    const updatedList = await fetchLiveAllowedEditors();
    setAllowedEditors(updatedList);
    await syncRoleAccessConfigAfterEditorMutation(updatedList);
    syncSelfProfileIfMatched(saved);
    const levelLabel =
      ACCESS_LEVEL_META[normalizeAccessLevel(saved.accessLevel, saved.isAdmin)]
        .shortLabel;
    setNotice(
      `${saved.email} (${levelLabel} · ${saved.roleTitle}) güncellendi.`,
    );
  }

  async function handleToggleAllowedEditorAdmin(editor: LiveAllowedEditor) {
    const nextAdmin = !editor.isAdmin;
    const saved = await updateLiveAllowedEditor(editor.email, {
      isAdmin: nextAdmin,
      accessLevel: nextAdmin ? 'admin' : 'editor',
      permissionProfileId: nextAdmin ? 'admin' : 'editor',
      modulePermissions: null,
    });
    const updatedList = await fetchLiveAllowedEditors();
    setAllowedEditors(updatedList);
    syncSelfProfileIfMatched(saved);
    setNotice(
      saved.isAdmin
        ? `${saved.email} yönetici olarak yetkilendirildi.`
        : `${saved.email} standart düzenleyici olarak güncellendi.`,
    );
  }

  async function handleRemoveAllowedEditor(editor: LiveAllowedEditor) {
    await deleteLiveAllowedEditor(editor.email);
    const updatedList = await fetchLiveAllowedEditors();
    setAllowedEditors(updatedList);
    await syncRoleAccessConfigAfterEditorMutation(updatedList, editor.email);
    setNotice(`${editor.email} yetkili listesinden kaldırıldı.`);
  }

  async function restoreAudit(audit: LiveAuditLog) {
    if (!liveCanEdit) {
      setNotice('Eski sürümü geri yüklemek için düzenleyici yetkisi gerekir.');
      return;
    }
    if (
      !window.confirm(
        'Bu kayıt seçilen eski sürüme döndürülsün mü? İşlem yeni bir audit kaydı oluşturur.',
      )
    )
      return;
    try {
      setLiveStatus('saving');
      await restoreLiveAudit(audit);
      if (liveWorkspace) {
        await refreshLiveWorkspace(liveWorkspace.package.project.code);
        setAudits(await fetchLiveAudits(liveWorkspace.projectId));
      }
      setLiveStatus('connected');
      setNotice('Seçilen eski sürüm geri yüklendi ve geçmişe kaydedildi.');
    } catch (error) {
      setLiveStatus('error');
      setNotice(
        `Sürüm geri yüklenemedi: ${error instanceof Error ? error.message : 'bilinmeyen geri yükleme hatası'}.`,
      );
    }
  }

  if (supabaseConfigured && authGateState !== 'authorized') {
    return (
      <AuthGate
        state={authGateState}
        userEmail={liveSession?.user.email ?? ''}
        errorMessage={notice ?? undefined}
        busy={authActionBusy}
        onLogin={handleLogin}
        onSendEmailOtp={handleSendEmailOtp}
        onVerifyEmailOtp={handleVerifyEmailOtp}
        onLogout={handleLogout}
        onRetry={handleRetryAuthCheck}
      />
    );
  }

  const projectMeta =
    activeProject.startDate || activeProject.targetDate
      ? formatDateRange(activeProject.startDate, activeProject.targetDate)
      : activeReport
        ? formatDateRange(activeReport.periodStart, activeReport.periodEnd)
        : 'Tarih teyit bekliyor';
  const packageMeta = activePackage
    ? `${isCurrentProjectLive ? 'Supabase' : activePackage.sourceFormat.toUpperCase()} · ${activePackage.tasks.length} görev`
    : supabaseConfigured
      ? 'Supabase · plan bekleniyor'
      : 'Örnek şablon · demo';
  const syncText =
    liveStatus === 'loading'
      ? 'Canlı veri bağlanıyor'
      : liveStatus === 'saving'
        ? 'Supabase’e kaydediliyor'
        : liveStatus === 'connected'
          ? 'Supabase bağlı'
          : liveStatus === 'readonly'
            ? 'Canlı plan · salt okunur'
            : liveStatus === 'error'
              ? 'Bağlantı kontrol edilmeli'
              : 'Yerel demo';
  const accountInitials = (
    myEditorProfile?.label?.trim() ||
    liveSession?.user.email ||
    'AK'
  )
    .split('@')[0]
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toLocaleUpperCase('tr-TR');

  return (
    <div className={cn('app-shell', sidebarCollapsed && 'app-shell-collapsed')}>
      <a href="#main-content" className="skip-link">
        İçeriğe atla
      </a>
      <aside
        id="desktop-project-sidebar"
        className="sidebar"
        aria-label="Yan menü"
        aria-hidden={sidebarCollapsed}
        inert={sidebarCollapsed}
      >
        <div className="sidebar-brand">
          <div className="brand-mark shrink-0">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold tracking-[-0.02em] text-[#e9f0ed]">
              {APP_SHORT_NAME}
            </p>
            <p className="truncate text-[10px] font-medium uppercase tracking-[0.13em] text-[#b8cdc6]">
              {APP_SUBTITLE}
            </p>
          </div>
          <button
            type="button"
            onClick={toggleDesktopSidebar}
            aria-label="Yan menüyü kapat"
            title="Yan menüyü kapat (Ctrl+B)"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#315147] bg-[#20443a] text-[#b8cdc6] transition hover:border-[#4b7668] hover:bg-[#285447] hover:text-white"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
        <div className="sidebar-project">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#d7a24c] shadow-[0_0_0_4px_rgba(215,162,76,.12)]" />
            <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#b8cdc6]">
              Aktif proje
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold leading-5 text-[#f1f6f3]">
            {activeProject.name}
          </p>
          <p className="mt-0.5 text-[11px] text-[#b8cdc6]">
            {activeProject.location || 'Lokasyon teyit bekliyor'}
          </p>
        </div>
        <nav className="mt-7 space-y-1" aria-label="Proje menüsü">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#b8cdc6]">
            Çalışma alanı
          </p>
          {visibleNavItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={cn(
                'sidebar-nav-item',
                effectiveView === id && 'sidebar-nav-item-active',
              )}
              aria-current={effectiveView === id ? 'page' : undefined}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              {id === 'drawings' ? (
                <span className="ml-auto rounded-full bg-[#355f52] px-1.5 py-0.5 text-[9px] font-bold text-[#d7ebe2]">
                  {drawingSheets.length}
                </span>
              ) : id === 'coordination' ? (
                <span className="ml-auto rounded-full bg-[#d7a24c] px-1.5 py-0.5 text-[9px] font-bold text-[#273834]">
                  {openCoordinationCount}
                </span>
              ) : id === 'rooms' ? (
                <span className="ml-auto rounded-full bg-[#355f52] px-1.5 py-0.5 text-[9px] font-bold text-[#d7ebe2]">
                  {activeRooms.length}
                </span>
              ) : id === 'chat' && totalUnreadChatCount > 0 ? (
                <span className="ml-auto rounded-full bg-[#d7a24c] px-1.5 py-0.5 text-[9px] font-bold text-[#273834]">
                  {totalUnreadChatCount}
                </span>
              ) : null}
            </button>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          {canWrite('plan') ? (
            <div className="sidebar-template-card">
              <div className="flex items-center gap-2 text-[#e6c581]">
                <ClipboardList className="h-4 w-4" />
                <span className="text-[10px] font-bold uppercase tracking-[0.1em]">
                  Kurulum şablonu
                </span>
              </div>
              <p className="mt-2 text-xs font-medium leading-5 text-[#d1e0da]">
                Excel’i yeni proje başlangıcında doldur; aynı faz, Gantt ve
                takip matrisi otomatik açılsın.
              </p>
              <div className="mt-3 grid gap-2">
                <a
                  href={TEMPLATE_URL}
                  download
                  className="inline-flex h-7 items-center justify-between rounded-lg bg-[#e4eee8] px-2.5 text-xs font-semibold text-[#285b4d] transition hover:bg-white"
                >
                  <span>Excel şablonunu indir</span>
                  <CloudDownload className="h-3.5 w-3.5" />
                </a>
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full justify-between bg-[#d0e3d9] text-[#285b4d] hover:bg-white"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <span>Kurulum dosyası yükle</span>
                  <Upload className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ) : null}
          <div className="space-y-2 border-t border-[#304b44] pt-3">
            {myEditorProfile?.roleTitle ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#325449] bg-[#204238] px-2.5 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2e5d4f] text-[9px] font-extrabold text-[#f0d394]">
                  {accountInitials}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-[#eef5f2]">
                    {myEditorProfile.label || currentActorName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    {isLiveViewer ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#8ab7dc]/45 bg-[#1e3d56] px-2 py-0.5 text-[9px] font-bold text-[#c7e2f7]">
                        <Eye className="h-2.5 w-2.5 shrink-0" />
                        <span>İzleyici · Salt Okunur</span>
                      </span>
                    ) : isLiveSubcontractor ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#e2bd78]/45 bg-[#46361a] px-2 py-0.5 text-[9px] font-bold text-[#f4d79b]">
                        <Shield className="h-2.5 w-2.5 shrink-0" />
                        <span>
                          {myEditorProfile.companyName || 'Alt Yüklenici'}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#dcbf7a]/35 bg-[#294e43] px-2 py-0.5 text-[10px] font-bold text-[#efd194]">
                        <Briefcase className="h-2.5 w-2.5 shrink-0" />
                        <span className="truncate">
                          {myEditorProfile.roleTitle}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
            {liveIsAdmin && liveWorkspace ? (
              <button
                type="button"
                onClick={() => void openEditorsDrawer()}
                className="flex w-full items-center justify-between rounded-lg border border-[#3a6155] bg-[#21473d] px-2.5 py-2 text-[11px] font-bold text-[#e6f0ec] transition hover:border-[#5b8b7b] hover:bg-[#2a554a]"
              >
                <span className="flex items-center gap-2">
                  <UserCog className="h-3.5 w-3.5 text-[#e2bd78]" />
                  Yetkili Kişileri Yönet
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-[#9bc0b3]" />
              </button>
            ) : null}
            <div className="flex items-center gap-2 text-[10px] text-[#b8cdc6]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#86b69e]" />
              {liveWorkspace
                ? isLiveViewer
                  ? 'Supabase canlı izleme (Salt okunur)'
                  : 'Supabase canlı kayıt ve audit açık'
                : supabaseConfigured
                  ? 'Supabase bağlantısı hazır'
                  : 'Yerel kurulum modu'}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      <button
        type="button"
        className={cn(
          'mobile-drawer-overlay',
          mobileMenuOpen && 'mobile-drawer-overlay-open',
        )}
        onClick={() => setMobileMenuOpen(false)}
        aria-label="Mobil menüyü kapat"
        tabIndex={mobileMenuOpen ? 0 : -1}
      />
      <aside
        id="mobile-project-nav"
        aria-label="Mobil proje menüsü"
        aria-hidden={!mobileMenuOpen}
        inert={!mobileMenuOpen}
        className={cn('mobile-drawer', mobileMenuOpen && 'mobile-drawer-open')}
      >
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <div className="brand-mark">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#e9f0ed]">
                {APP_SHORT_NAME}
              </p>
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#b8cdc6]">
                {APP_SUBTITLE}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Menüyü kapat"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#35564d] bg-[#21443a] text-lg font-bold text-[#d5e6df]"
          >
            ×
          </button>
        </div>

        <div className="sidebar-project mt-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#b8cdc6]">
            {syncText}
          </p>
          <p className="mt-1.5 text-xs font-semibold leading-5 text-[#f1f6f3]">
            {activeProject.name}
          </p>
          {myEditorProfile?.roleTitle ? (
            <span className="mt-2 inline-flex max-w-full items-center gap-1 rounded-full border border-[#dcbf7a]/35 bg-[#294e43] px-2 py-0.5 text-[10px] font-bold text-[#efd194]">
              {isLiveViewer ? (
                <Eye className="h-2.5 w-2.5 shrink-0" />
              ) : (
                <Briefcase className="h-2.5 w-2.5 shrink-0" />
              )}
              <span className="truncate">
                {isLiveViewer
                  ? 'İzleyici (Salt Okunur)'
                  : myEditorProfile.roleTitle}
              </span>
            </span>
          ) : null}
        </div>

        <nav className="mt-5 space-y-1" aria-label="Mobil bölüm menüsü">
          {visibleNavItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={cn(
                'sidebar-nav-item min-h-[42px]',
                effectiveView === id && 'sidebar-nav-item-active',
              )}
              aria-current={effectiveView === id ? 'page' : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
              {id === 'drawings' ? (
                <span className="ml-auto rounded-full bg-[#355f52] px-1.5 py-0.5 text-[9px] font-bold text-[#d7ebe2]">
                  {drawingSheets.length}
                </span>
              ) : id === 'coordination' ? (
                <span className="ml-auto rounded-full bg-[#d7a24c] px-1.5 py-0.5 text-[9px] font-bold text-[#273834]">
                  {openCoordinationCount}
                </span>
              ) : id === 'rooms' ? (
                <span className="ml-auto rounded-full bg-[#355f52] px-1.5 py-0.5 text-[9px] font-bold text-[#d7ebe2]">
                  {activeRooms.length}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-2 border-t border-[#304b44] pt-4">
          {liveIsAdmin && liveWorkspace ? (
            <Button
              size="sm"
              variant="secondary"
              className="h-10 w-full justify-between border border-[#3a6155] bg-[#21473d] text-xs font-bold text-[#e6f0ec] hover:bg-[#2a554a]"
              onClick={() => {
                setMobileMenuOpen(false);
                void openEditorsDrawer();
              }}
            >
              <span className="flex items-center gap-2">
                <UserCog className="h-4 w-4 text-[#e2bd78]" /> Yetkili Kişileri
                Yönet
              </span>
              <ChevronRight className="h-4 w-4 text-[#9bc0b3]" />
            </Button>
          ) : null}
          {canWrite('plan') ? (
            <>
              <a
                href={TEMPLATE_URL}
                download
                className="inline-flex h-10 w-full items-center justify-between rounded-lg bg-[#e4eee8] px-3 text-xs font-semibold text-[#285b4d]"
              >
                <span>Excel şablonunu indir</span>
                <CloudDownload className="h-4 w-4" />
              </a>
              <Button
                size="sm"
                variant="secondary"
                className="h-10 w-full justify-between bg-[#d0e3d9] text-xs text-[#285b4d]"
                onClick={() => {
                  setMobileMenuOpen(false);
                  fileInputRef.current?.click();
                }}
              >
                <span>Kurulum dosyası yükle</span>
                <Upload className="h-4 w-4" />
              </Button>
            </>
          ) : null}
        </div>
      </aside>

      <main id="main-content" tabIndex={-1} className="main-column">
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu-button h-10 w-10 text-[#49605b]"
              aria-label="Menüyü aç"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-project-nav"
              onClick={() => setMobileMenuOpen((current) => !current)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <button
              type="button"
              className="desktop-sidebar-toggle"
              onClick={toggleDesktopSidebar}
              aria-label={
                sidebarCollapsed ? 'Yan menüyü aç' : 'Yan menüyü gizle'
              }
              aria-expanded={!sidebarCollapsed}
              aria-controls="desktop-project-sidebar"
              title={
                sidebarCollapsed
                  ? 'Yan menüyü aç (Ctrl+B)'
                  : 'Yan menüyü gizle (Ctrl+B)'
              }
            >
              {sidebarCollapsed ? (
                <>
                  <PanelLeftOpen className="h-4 w-4 shrink-0 text-[#236b58]" />
                  <span>Menü</span>
                </>
              ) : (
                <PanelLeftClose className="h-4 w-4 shrink-0" />
              )}
            </button>
            <div className="flex items-center gap-1.5 text-xs text-[#4c615b]">
              <span className="hidden font-medium text-[#354b46] sm:inline">
                Projeler
              </span>
              <ChevronRight className="hidden h-3.5 w-3.5 sm:inline" />
              <span className="font-bold text-[#243a36] sm:font-medium sm:text-[#4c615b]">
                {activeProject.code}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {!isOnline || offlineQueue.length > 0 ? (
              <button
                type="button"
                disabled={!isOnline || syncingOffline}
                onClick={() => void flushOfflineQueue()}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition',
                  !isOnline
                    ? 'border-[#efc4b8] bg-[#fff1ed] text-[#9e3322]'
                    : 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16] hover:bg-[#ffefc8]',
                )}
              >
                {!isOnline ? (
                  <WifiOff className="h-3.5 w-3.5" />
                ) : (
                  <RefreshCw
                    className={cn(
                      'h-3.5 w-3.5',
                      syncingOffline && 'animate-spin',
                    )}
                  />
                )}
                <span>
                  {!isOnline
                    ? offlineQueue.length > 0
                      ? `Çevrimdışı (${offlineQueue.length})`
                      : 'Çevrimdışı'
                    : syncingOffline
                      ? 'Eşitleniyor…'
                      : `${offlineQueue.length} kuyruk · Eşitle`}
                </span>
              </button>
            ) : null}
            <span className="sync-label">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  liveStatus === 'connected'
                    ? 'bg-[#4d956f]'
                    : liveStatus === 'error'
                      ? 'bg-[#c86b52]'
                      : 'bg-[#d5a04c]',
                )}
              />
              {syncText}
            </span>
            {canWrite('plan') ? (
              <a
                href={TEMPLATE_URL}
                download
                className="hidden items-center gap-1.5 rounded-lg border border-[#d6dfdc] bg-white px-2.5 py-1.5 text-[10px] font-bold text-[#365a50] transition hover:bg-[#f5faf7] sm:inline-flex"
              >
                <CloudDownload className="h-3.5 w-3.5" /> Şablonu indir
              </a>
            ) : null}
            <button
              id="topbar-daily-alerts-button"
              type="button"
              onClick={() => setAlertsOpen(true)}
              aria-label={`Günlük uyarılar (${dailyDigest.criticalCount + dailyDigest.warningCount} aktif)`}
              title="Günlük saha uyarıları ve webhook özeti"
              className={cn(
                'history-top-button',
                dailyDigest.criticalCount > 0
                  ? 'border-[#efc4b8] bg-[#fff5f2] text-[#9e3322] hover:bg-[#ffebe5]'
                  : dailyDigest.warningCount > 0
                    ? 'border-[#edd29f] bg-[#fffaf0] text-[#8d5c16] hover:bg-[#fff2d6]'
                    : '',
              )}
            >
              <Bell className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Uyarılar</span>
              <span
                className={cn(
                  'inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white tabular-nums',
                  dailyDigest.criticalCount > 0
                    ? 'bg-[#c54934]'
                    : 'bg-[#d59632]',
                )}
              >
                {dailyDigest.criticalCount + dailyDigest.warningCount}
              </span>
            </button>
            {liveIsAdmin && liveWorkspace ? (
              <button
                type="button"
                className="history-top-button border-[#c5ddd1] bg-[#eef7f2] text-[#1f5c4a]"
                onClick={() => void openEditorsDrawer()}
                title="Yetkili düzenleyicileri yönet"
              >
                <UserCog className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Yetkililer</span>
              </button>
            ) : null}
            {liveWorkspace && (liveIsAdmin || canRead('reports')) ? (
              <button
                type="button"
                className="history-top-button"
                onClick={() => void openHistory()}
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Geçmiş</span>
              </button>
            ) : null}
            {supabaseConfigured ? (
              liveSession ? (
                <div className="flex items-center gap-1.5">
                  {isLiveViewer ? (
                    <span
                      title={`${myEditorProfile?.email ?? ''} · İzleyici (Salt Okunur)`}
                      className="hidden items-center gap-1 rounded-full border border-[#bfd6ea] bg-[#eef6fc] px-2.5 py-1 text-[10px] font-extrabold text-[#1f527d] md:inline-flex"
                    >
                      <Eye className="h-3 w-3 shrink-0" />
                      <span>İzleyici (Salt Okunur)</span>
                    </span>
                  ) : isLiveSubcontractor ? (
                    <span
                      title={`${myEditorProfile?.email ?? ''} · Alt Yüklenici${myEditorProfile?.companyName ? ` · ${myEditorProfile.companyName}` : ''}`}
                      className="hidden items-center gap-1 rounded-full border border-[#edd29f] bg-[#fff7e4] px-2.5 py-1 text-[10px] font-extrabold text-[#8d5c16] md:inline-flex"
                    >
                      <Shield className="h-3 w-3 shrink-0" />
                      <span className="max-w-[160px] truncate">
                        {myEditorProfile?.companyName || 'Alt Yüklenici'}
                      </span>
                    </span>
                  ) : myEditorProfile?.roleTitle ? (
                    <span
                      title={`${myEditorProfile.email}${myEditorProfile.label ? ` · ${myEditorProfile.label}` : ''} · ${myEditorProfile.roleTitle}`}
                      className="hidden items-center gap-1 rounded-full border border-[#c8dfd3] bg-[#eef8f3] px-2.5 py-1 text-[10px] font-bold text-[#1f5c4a] md:inline-flex"
                    >
                      <Briefcase className="h-3 w-3 shrink-0 text-[#236b58]" />
                      <span className="max-w-[150px] truncate">
                        {myEditorProfile.roleTitle}
                      </span>
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="auth-account-button"
                    onClick={() => void handleLogout()}
                    title={`${liveSession.user.email ?? 'Kullanıcı'}${myEditorProfile?.roleTitle ? ` (${myEditorProfile.roleTitle})` : ''} — Oturumu kapat`}
                  >
                    <span className="avatar-button" aria-hidden="true">
                      {accountInitials}
                    </span>
                    {myEditorProfile?.roleTitle ? (
                      <span className="hidden max-w-[115px] truncate rounded-full bg-[#eef7f2] px-1.5 py-0.5 text-[9px] font-bold text-[#1f5c4a] sm:inline md:hidden">
                        {myEditorProfile.roleTitle}
                      </span>
                    ) : null}
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Çıkış</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="auth-login-button"
                  onClick={() => void handleLogin()}
                >
                  <LogIn className="h-3.5 w-3.5" /> Google ile giriş
                </button>
              )
            ) : (
              <span className="avatar-button" aria-label="Yerel kullanıcı">
                SY
              </span>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv,.json"
            className="sr-only"
            onChange={handleFile}
          />
        </header>

        <div className="page-content">
          {!supabaseConfigured && !isCurrentProjectLive ? (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c8dfd3] bg-[#eef8f3] px-3.5 py-2.5 text-xs text-[#1d4d3f]">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="inline-flex shrink-0 items-center rounded-full bg-[#236b58] px-2.5 py-0.5 text-[10px] font-bold tracking-[0.08em] text-white">
                  CANLI DEMO
                </span>
                <p className="min-w-0 font-medium text-[#21453b]">
                  Tarayıcı içi anonim demo modundasınız — tüm değişiklikler
                  yalnızca bu cihazda saklanır.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetDemo}
                  className="h-8 border-[#b8d6c8] bg-white px-2.5 text-[11px] font-bold text-[#1f5c4a] hover:bg-[#e1f1ea]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Demoyu Sıfırla
                </Button>
                <a
                  href="https://github.com/Kaankrby/santiye-proje-yonetim"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#236b58] px-3 text-[11px] font-bold text-white transition hover:bg-[#1d594a]"
                >
                  GitHub · Kendi Sunucuna Kur
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : null}
          <ProjectHeroBanner
            profile={projectProfile}
            projectName={activeProject.name}
            projectCode={activeProject.code}
            projectLocation={activeProject.location}
            hasActivePackage={Boolean(activePackage)}
            isOverview={effectiveView === 'overview'}
            canEdit={canWrite('admin')}
            canOpenPlan={canRead('plan')}
            canCreateRecord={canWrite('reports')}
            onOpenPlan={() => navigate('plan')}
            onOpenNewRecord={() => {
              navigate('reports');
              setReportWizardOpen(true);
            }}
            onSaveProfile={handleSaveProjectProfile}
          />
          {notice ? (
            <output className="notice-bar">
              <CircleDashed className="h-4 w-4 shrink-0 text-[#b17b2d]" />
              <span className="min-w-0 flex-1 break-words">{notice}</span>
              <button
                type="button"
                className="ml-auto shrink-0 text-[#9a722d]"
                onClick={() => setNotice(null)}
                aria-label="Bildirimi kapat"
              >
                ×
              </button>
            </output>
          ) : null}
          <div className="project-context-card">
            <div className="flex w-full min-w-0 items-center gap-3">
              <div className="project-icon shrink-0">
                <Building2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#6c7e79]">
                    Aktif proje
                  </span>
                  <Badge
                    variant="outline"
                    className="h-5 rounded-full border-[#c4d9cc] bg-[#eef8f0] px-2 text-[9px] font-bold text-[#36784a]"
                  >
                    {isLiveViewer
                      ? 'Canlı izleme · Salt okunur'
                      : 'Çalışma alanı açık'}
                  </Badge>
                </div>
                <p className="mt-1 break-words text-[14px] font-semibold leading-5 text-[#213431] sm:truncate sm:text-[15px]">
                  {activeProject.name}
                </p>
              </div>
            </div>
            <div className="context-meta shrink-0">
              <div>
                <span>Proje dönemi</span>
                <strong>{projectMeta}</strong>
              </div>
              <div className="hidden h-8 w-px bg-[#dce5e1] sm:block" />
              <div>
                <span>Başlangıç paketi</span>
                <strong>{packageMeta}</strong>
              </div>
            </div>
          </div>

          {supabaseConfigured && liveStatus === 'loading' ? (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#cde0d6] bg-[#f1f9f4] px-4 py-2.5 text-xs font-semibold text-[#1f5c4a]">
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#236b58]" />
              <span>Canlı proje verileri Supabase’den yükleniyor…</span>
            </div>
          ) : null}
          {isLiveViewer && liveStatus !== 'loading' ? (
            <output className="mb-4 flex flex-col gap-2 rounded-xl border border-[#bfd6ea] bg-[#eef6fc] px-4 py-3 text-xs text-[#1f425f] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[#1f527d]" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-[#183853]">
                    İzleyici (Salt Okunur) Oturumu — Tüm canlı şantiye
                    verilerini, paftaları ve raporları anlık inceleyebilir ve
                    dışa aktarabilirsiniz.
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#385b78]">
                    Veri düzenleme, yeni kayıt ekleme ve onay işlemleri bu hesap
                    için Supabase veritabanı (RLS) düzeyinde kilitlidir.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-[#a9c8e3] bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#1f527d]">
                Salt Okunur Erişim
              </span>
            </output>
          ) : null}
          {isCurrentProjectLive &&
          !liveCanEdit &&
          !isLiveViewer &&
          authGateState !== 'authorized' &&
          liveStatus !== 'loading' ? (
            <output className="mb-4 flex flex-col gap-3 rounded-xl border border-[#ecd3a1] bg-[#fffaf0] px-4 py-3 text-xs text-[#4b3e22] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#9a6b2b]" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-bold text-[#213431]">
                    Canlı saha girdileriniz (mahal kontrolleri, fotoğraflar,
                    Kanban, raporlar ve puantaj) Supabase’de güvenle
                    korunmaktadır — hiçbir veri silinmemiştir.
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#5c5138]">
                    Oturum kapalıyken yalnızca örnek şablon önizlemesi
                    gösterilir. Kendi canlı kayıtlarınızı görmek ve düzenlemek
                    için Google hesabınızla giriş yapın.
                  </p>
                </div>
              </div>
              {liveSession ? (
                <span className="shrink-0 rounded-lg border border-[#e3c894] bg-white px-2.5 py-1 text-[11px] font-bold text-[#8a5a19]">
                  Yetkili eklenmesi gerekir ({liveSession.user.email})
                </span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleLogin()}
                  className="h-9 shrink-0 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                >
                  <LogIn className="h-3.5 w-3.5" /> Google ile giriş yap
                </Button>
              )}
            </output>
          ) : null}

          {effectiveView === 'overview' && canRead('overview') ? (
            <div className="mt-5 space-y-5">
              <MyFieldDesk
                profile={myEditorProfile}
                actorName={currentActorName}
                actorEmail={liveSession?.user.email ?? ''}
                rooms={activeRooms}
                confirmations={activeConfirmations}
                sheets={drawingSheets}
                procurement={procurementPackages}
                overallProgress={schedule.overallProgress}
                forecastFinish={schedule.forecastFinish}
                targetDate={activeProject.targetDate}
                projectName={activeProject.name}
                clientMode={clientExecutiveMode}
                onToggleClientMode={setClientExecutiveMode}
                onOpenRoom={handleOpenRoomFromKanban}
                onNavigate={navigate}
                onExportExcel={handleExportExcel}
                onCopyWhatsApp={handleCopyWhatsAppSummary}
              />
              {!clientExecutiveMode ? (
                <Overview
                  schedule={schedule}
                  workstreams={activeWorkstreams}
                  coordinationItems={activeCoordination}
                  documents={activeDocuments}
                  roomsCount={activeRooms.length}
                  targetDate={activeProject.targetDate}
                  isImported={Boolean(activePackage)}
                  onNavigate={navigate}
                  onExportExcel={handleExportExcel}
                  onCopyWhatsApp={handleCopyWhatsAppSummary}
                  onArchiveAllToDrive={handleArchiveAllToDrive}
                  archiveBusy={archiveBusy}
                  canArchiveToDrive={canWrite('reports')}
                  onOpenWeeklyAi={
                    canRead('reports') ? openWeeklyAiPanel : undefined
                  }
                />
              ) : null}
            </div>
          ) : null}
          {effectiveView === 'drawings' && canRead('drawings') ? (
            <ProjectDrawingsView
              sheets={drawingSheets}
              rooms={activeRooms}
              floorPlansByKey={drawingFloorPlansByKey}
              signedUrls={drawingSignedUrls}
              loadingUrls={drawingUrlsLoading}
              actorLabel={currentActorName}
              canEdit={canWrite('drawings')}
              isLive={isCurrentProjectLive || supabaseConfigured}
              onRequestSignedUrls={
                isCurrentProjectLive && canRead('drawings')
                  ? handleRequestDrawingSignedUrls
                  : undefined
              }
              onUpdateSheets={handleUpdateDrawingSheets}
              onOpenBimImport={
                canWrite('drawings') ? () => setBimWizardOpen(true) : undefined
              }
              onUploadSheetAsset={
                isCurrentProjectLive && canWrite('drawings')
                  ? uploadLiveDrawingAsset
                  : undefined
              }
              onUploadSourcePdfToDrive={
                isDriveBridgeConfigured() && canWrite('drawings')
                  ? handleUploadDrawingSourcePdfToDrive
                  : undefined
              }
              onOpenRoom={handleOpenRoomFromKanban}
              onCreatePinKanbanIssue={handleCreatePinKanbanIssue}
              onCreatePinRoomPunch={handleCreatePinRoomPunch}
              onOpenKanbanIssue={handleOpenKanbanIssue}
            />
          ) : null}
          {effectiveView === 'plan' && canRead('plan') ? (
            <PlanView
              filter={filter}
              filterOptions={filterOptions}
              onFilterChange={setFilter}
              tasks={visibleTasks}
              schedule={visibleSchedule}
              selectedFile={selectedFile}
              onUpload={() => fileInputRef.current?.click()}
              importResult={pendingImport}
              isReading={isReading}
              onApplyImport={applyImport}
              isImported={Boolean(activePackage)}
              isLive={isCurrentProjectLive}
              canEdit={canWrite('plan')}
              onTaskUpdate={updateTask}
            />
          ) : null}
          {effectiveView === 'rooms' && canRead('rooms') ? (
            <RoomHandoverView
              key={`${deepLinkRoomCode || 'rooms'}-${deepLinkRoomNonce}`}
              rooms={activeRooms}
              catalogRooms={
                isCurrentProjectLive || supabaseConfigured
                  ? []
                  : demoRoomHandovers
              }
              confirmations={activeConfirmations}
              assigneeOptions={assigneeOptions}
              initialRoomCode={deepLinkRoomCode}
              projectName={activeProject.name}
              actorLabel={currentActorName}
              actorEmail={liveSession?.user.email ?? ''}
              isLive={isCurrentProjectLive}
              canEdit={canWrite('rooms')}
              canFastTrack={canActorFastTrackHandover({
                isLive: isCurrentProjectLive,
                canEdit: canWrite('rooms'),
                isAdmin: liveIsAdmin,
                roleKey: myEditorProfile?.roleKey,
                disciplineRole: myEditorProfile?.disciplineRole,
                actorEmail: liveSession?.user.email,
              })}
              roomTableReady={
                !isCurrentProjectLive || (liveWorkspace?.roomTableReady ?? true)
              }
              onCreateRoom={handleCreateRoom}
              onSeedCatalogRooms={handleSeedCatalogRooms}
              onImportRoomCatalog={handleImportRoomCatalog}
              onOpenBimImport={
                canWrite('rooms') ? () => setBimWizardOpen(true) : undefined
              }
              onUpdateRoom={handleUpdateRoom}
              onOpenKanbanIssue={handleOpenKanbanIssue}
              onCreateKanbanFromPunch={handleCreateKanbanFromPunch}
              onSyncPunchUpdateToKanban={handleSyncPunchUpdateToKanban}
              onBulkSyncOpenPunchesToKanban={handleBulkSyncRoomPunchesToKanban}
            />
          ) : null}
          {effectiveView === 'procurement' && canRead('procurement') ? (
            <ProcurementView
              packages={procurementPackages}
              readOnly={!canWrite('procurement')}
              onUpdatePackages={handleUpdateProcurementPackages}
              rooms={activeRooms}
              projectName={activeProject.name}
            />
          ) : null}
          {effectiveView === 'reports' && canRead('reports') ? (
            <div className="space-y-5">
              {weeklyAiPanel.open ? (
                <WeeklyReportAiPanel
                  key={`${weeklyAiPanel.tab}-${weeklyAiPanel.nonce}`}
                  initialTab={weeklyAiPanel.tab}
                  project={{
                    code: activeProject.code,
                    name: activeProject.name,
                    location: activeProject.location,
                    targetDate: activeProject.targetDate,
                  }}
                  schedule={schedule}
                  tasks={activeTasks}
                  rooms={activeRooms}
                  confirmations={activeConfirmations}
                  procurement={procurementPackages}
                  manpower={manpowerEntries}
                  documents={rawDocuments}
                  docDriveLinks={docDriveLinks}
                  existingReports={activeReports}
                  isLive={isCurrentProjectLive}
                  canWriteLive={
                    !isCurrentProjectLive ||
                    (canWrite('reports') &&
                      liveStatus === 'connected' &&
                      isOnline)
                  }
                  onSaveWeeklyReport={handleSaveAutoWeeklyReport}
                  onApplyAiMasterPlan={handleApplyAiMasterPlan}
                  onClose={() =>
                    setWeeklyAiPanel((cur) => ({ ...cur, open: false }))
                  }
                />
              ) : null}
              {reportWizardOpen && canWrite('reports') && (
                <ReportImportWizard
                  key={activeProject.code}
                  existing={activeReports}
                  projectName={activeProject.name}
                  canSave={Boolean(
                    canWrite('reports') &&
                    liveWorkspace &&
                    liveStatus === 'connected' &&
                    activeProject.code === liveWorkspace.package.project.code,
                  )}
                  onClose={() => setReportWizardOpen(false)}
                  onSave={async (reports) => {
                    if (
                      !canWrite('reports') ||
                      !liveWorkspace ||
                      liveStatus !== 'connected' ||
                      activeProject.code !== liveWorkspace.package.project.code
                    )
                      throw new Error(
                        'Canlı proje ve Rapor düzenleme yetkisi gerekir.',
                      );
                    await insertLiveReports(liveWorkspace.projectId, reports);
                    setActivePackage((current) =>
                      current
                        ? {
                            ...current,
                            reports: [
                              ...current.reports.filter(
                                (item) =>
                                  !reports.some(
                                    (added) => added.code === item.code,
                                  ),
                              ),
                              ...reports,
                            ],
                          }
                        : current,
                    );
                    let driveArchived = 0;
                    if (isDriveBridgeConfigured() && isOnline) {
                      for (const savedReport of reports) {
                        try {
                          await archiveSingleReportToDrive(savedReport);
                          driveArchived += 1;
                        } catch {
                          // non-blocking: Supabase save already succeeded
                        }
                      }
                    }
                    setNotice(
                      driveArchived > 0
                        ? `${reports.length} saha raporu Supabase’e kaydedildi ve ${driveArchived} rapor tarihli olarak Google Drive (03_Saha_Raporlari) klasörüne aktarıldı.`
                        : `${reports.length} saha raporu kaydedildi. İş planı ve mevcut raporlar değiştirilmedi.`,
                    );
                    void refreshLiveWorkspace();
                  }}
                />
              )}
              <ReportsView
                reports={activeReports}
                isImported={Boolean(activePackage)}
                readOnly={!canWrite('reports')}
                manpowerEntries={manpowerEntries}
                onNew={() => {
                  setWeeklyAiPanel((cur) => ({ ...cur, open: false }));
                  setReportWizardOpen(true);
                }}
                onOpenWeeklyAi={openWeeklyAiPanel}
                onNavigate={navigate}
                onArchiveReportToDrive={archiveSingleReportToDrive}
                onArchiveManpowerToDrive={handleSaveManpowerEntry}
              />
            </div>
          ) : null}
          {effectiveView === 'documents' && canRead('documents') ? (
            <DocumentsView
              items={activeDocuments}
              rawDocuments={rawDocuments}
              projectCode={activeProject.code}
              tasks={activeTasks}
              confirmations={activeConfirmations}
              readOnly={!canWrite('documents')}
              actorLabel={currentActorName}
              driveLinks={docDriveLinks}
              onSaveDriveLinks={handleSaveDocDriveLinks}
              onNavigate={navigate}
              onArchiveRegisterToDrive={() =>
                archiveDocumentsRegisterToDrive(activeDocuments)
              }
              onCreateDocument={handleCreateDocument}
              onUpdateDocument={handleUpdateDocument}
              onImportDocumentsCatalog={handleImportDocumentsCatalog}
            />
          ) : null}
          {effectiveView === 'coordination' && canRead('coordination') ? (
            <CoordinationView
              key={deepLinkKanbanCode || 'coordination'}
              confirmations={activeConfirmations}
              catalogIssues={
                isCurrentProjectLive || supabaseConfigured
                  ? []
                  : initialDemoConfirmations
              }
              rooms={activeRooms}
              drawingSheets={drawingSheets}
              assigneeOptions={assigneeOptions}
              projectName={activeProject.name}
              projectCode={activeProject.code}
              actorLabel={currentActorName}
              isLive={isCurrentProjectLive}
              canSave={
                !isCurrentProjectLive ||
                (canWrite('coordination') &&
                  (liveStatus === 'connected' || !isOnline))
              }
              initialSelectedCode={deepLinkKanbanCode}
              onInitialSelectedHandled={() => setDeepLinkKanbanCode('')}
              onAddConfirmation={handleAddConfirmation}
              onUpdateConfirmation={handleUpdateConfirmation}
              onSeedCatalogIssues={handleSeedFieldIssues}
              onBulkSyncRoomPunches={handleBulkSyncRoomPunchesToKanban}
              onOpenRoom={handleOpenRoomFromKanban}
              onArchiveKanbanToDrive={() =>
                archiveKanbanToDrive(activeConfirmations, true)
              }
            />
          ) : null}
          {effectiveView === 'chat' && canRead('chat') ? (
            <SiteChatView
              channels={chatChannels}
              messages={chatMessages}
              cursors={chatCursors}
              actor={chatActorAccess}
              actorName={currentActorName}
              actorModules={chatActorModules}
              aiConfig={aiChatConfig}
              projectContext={chatProjectContext}
              isLive={isCurrentProjectLive}
              chatTableReady={chatTableReady}
              connectionState={chatConnectionState}
              initialChannelSlug={deepLinkChatChannelSlug}
              onInitialChannelHandled={() => setDeepLinkChatChannelSlug('')}
              notificationPrefs={chatNotifPrefs}
              notificationPermission={notifPermission}
              webPushConfigured={Boolean(
                aiChatConfig.webPushEnabled &&
                aiChatConfig.webPushVapidPublicKey.trim(),
              )}
              pushBusy={pushBusy}
              onToggleNotifications={handleToggleChatNotifications}
              onToggleSound={handleToggleChatSound}
              onManualSync={handleManualChatSync}
              onActiveChannelChange={handleActiveChatChannelChange}
              canOpenAiSettings={
                canRead('admin') && (!isCurrentProjectLive || liveIsAdmin)
              }
              canApplyTriage={
                !isCurrentProjectLive ||
                (liveCanEdit &&
                  (canWrite('coordination') ||
                    canWrite('rooms') ||
                    canWrite('reports')))
              }
              canCreateKanban={canWrite('coordination')}
              canEditRooms={canWrite('rooms')}
              canEditManpower={canWrite('reports')}
              supabaseAccessToken={liveSession?.access_token ?? null}
              onSendMessage={handleSendChatMessage}
              onEditMessage={handleEditChatMessage}
              onDeleteMessage={handleDeleteChatMessage}
              onMarkChannelRead={handleMarkChatChannelRead}
              onImportManpowerEntry={handleImportManpowerFromChat}
              onQuickCreateKanban={handleQuickCreateKanbanFromChat}
              onQuickAddRoomPunch={handleQuickAddRoomPunchFromChat}
              onApplyAiTriagePlan={handleApplyChatAiTriagePlan}
              onOpenRoom={handleOpenRoomFromKanban}
              onOpenKanban={(kanbanCode) => {
                if (kanbanCode) setDeepLinkKanbanCode(kanbanCode);
                navigate('coordination');
              }}
              onOpenAiSettings={() => {
                setAdminTab('ai-chat');
                navigate('admin');
              }}
            />
          ) : null}
          {effectiveView === 'admin' && canRead('admin') ? (
            <ProjectAdminView
              activeTab={adminTab}
              onTabChange={setAdminTab}
              profile={projectProfile}
              stats={{
                taskCount: activeTasks.length,
                roomCount: activeRooms.length,
                drawingCount: drawingSheets.length,
                openKanbanCount: openCoordinationCount,
                procurementCount: procurementPackages.length,
                reportCount: activeReports.length,
                overallProgress: schedule.overallProgress ?? 0,
              }}
              isLive={isCurrentProjectLive}
              isAdmin={liveIsAdmin}
              canEdit={canWrite('admin')}
              supabaseConfigured={supabaseConfigured}
              driveBridgeConfigured={isDriveBridgeConfigured()}
              currentUserEmail={liveSession?.user.email ?? ''}
              myRoleTitle={myEditorProfile?.roleTitle}
              allowedEditors={allowedEditors}
              editorsLoading={editorsLoading}
              permissionProfiles={permissionProfiles}
              roleLockConfig={roleLockConfig}
              dailyWebhookConfig={webhookConfig}
              clientExecutiveMode={clientExecutiveMode}
              sidebarCollapsed={sidebarCollapsed}
              isOnline={isOnline}
              offlineQueueCount={offlineQueue.length}
              syncingOffline={syncingOffline}
              archiveBusy={archiveBusy}
              onSaveProfile={handleSaveProjectProfile}
              onSavePermissionProfiles={handleSavePermissionProfiles}
              onSyncPermissionProfileMembers={
                handleSyncPermissionProfileMembers
              }
              onRefreshEditors={refreshAllowedEditorsList}
              onAddEditor={handleAddAllowedEditor}
              onUpdateEditorRole={handleUpdateAllowedEditorRole}
              onToggleAdmin={handleToggleAllowedEditorAdmin}
              onRemoveEditor={handleRemoveAllowedEditor}
              onSaveRoleLockConfig={handleSaveRoleLockConfig}
              onSaveDailyWebhookConfig={handleSaveWebhookConfig}
              onSendDailyWebhookNow={handleSendDailyWebhookFromAdmin}
              onToggleClientExecutiveMode={setClientExecutiveMode}
              onToggleSidebarCollapsed={setDesktopSidebarCollapsed}
              onTriggerPlanUpload={() => fileInputRef.current?.click()}
              onOpenBimImport={
                canWrite('admin') ||
                canWrite('rooms') ||
                canWrite('drawings') ||
                canWrite('documents')
                  ? () => setBimWizardOpen(true)
                  : undefined
              }
              onExportExecutiveWorkbook={handleExportExcel}
              onOpenHistory={() => void openHistory()}
              onSyncOfflineQueue={() => void flushOfflineQueue()}
              onArchiveKanbanToDrive={() =>
                void archiveKanbanToDrive(activeConfirmations, true)
              }
              onArchiveDocumentsToDrive={() =>
                void archiveDocumentsRegisterToDrive(activeDocuments)
              }
              onResetDemo={handleResetDemo}
              aiChatConfig={aiChatConfig}
              chatChannels={chatChannels}
              aiTriageRuns={aiTriageRuns}
              chatTableReady={chatTableReady}
              supabaseAccessToken={liveSession?.access_token ?? null}
              defaultPushFunctionUrl={defaultSupabaseFunctionUrl(
                'send-chat-push',
              )}
              onSaveAiChatConfig={handleSaveAiChatConfig}
              onSaveChatChannel={handleSaveChatChannel}
              onOpenChat={() => navigate('chat')}
              onSendTestPush={handleSendTestPush}
            />
          ) : null}
        </div>
      </main>

      {/* Fixed Thumb-Friendly Mobile Bottom Navigation Bar */}
      <nav aria-label="Hızlı alt menü" className="mobile-bottom-nav no-print">
        {(
          [
            { id: 'overview', label: 'Özet', icon: LayoutDashboard },
            {
              id: 'drawings',
              label: 'Projeler',
              icon: Layers,
              badge: drawingSheets.length,
              badgeClass: 'bg-[#236b58] text-white',
            },
            {
              id: 'rooms',
              label: 'Mahaller',
              icon: ShieldCheck,
              badge: activeRooms.length,
              badgeClass: 'bg-[#236b58] text-white',
            },
            {
              id: 'coordination',
              label: 'Kanban',
              icon: ClipboardCheck,
              badge: openCoordinationCount,
              badgeClass: 'bg-[#d7a24c] text-[#273834]',
            },
            {
              id: 'chat',
              label: 'Sohbet',
              icon: MessageSquare,
              badge: totalUnreadChatCount,
              badgeClass: 'bg-[#d7a24c] text-[#273834]',
            },
          ] as Array<{
            id: View;
            label: string;
            icon: typeof LayoutDashboard;
            badge?: number;
            badgeClass?: string;
          }>
        )
          .filter((item) => canRead(item.id))
          .map(({ id, label, icon: Icon, badge, badgeClass }) => (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              aria-current={effectiveView === id ? 'page' : undefined}
              className={cn(
                'mobile-bottom-item',
                effectiveView === id && 'mobile-bottom-item-active',
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
              {typeof badge === 'number' && badge > 0 ? (
                <span className={cn('mobile-bottom-badge', badgeClass)}>
                  {badge}
                </span>
              ) : null}
            </button>
          ))}
      </nav>

      <DailyAlertsPanel
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        digest={dailyDigest}
        projectName={activeProject.name}
        webhookConfig={webhookConfig}
        canEdit={!isCurrentProjectLive || liveIsAdmin}
        onSaveWebhookConfig={handleSaveWebhookConfig}
        onTriggerSendWebhook={handleTriggerSendWebhook}
        onOpenRoom={handleOpenRoomFromKanban}
        onNavigate={navigate}
      />

      <HistoryDrawer
        open={historyOpen}
        loading={historyLoading}
        audits={audits}
        canRestore={liveCanEdit}
        onClose={() => setHistoryOpen(false)}
        onRestore={(audit) => void restoreAudit(audit)}
      />

      <EditorsDrawer
        open={editorsOpen}
        loading={editorsLoading}
        editors={allowedEditors}
        currentUserEmail={liveSession?.user.email ?? ''}
        permissionProfiles={permissionProfiles}
        subcontractorCompanies={projectProfile.subcontractors.map(
          (sub) => sub.companyName,
        )}
        onClose={() => setEditorsOpen(false)}
        onAddEditor={handleAddAllowedEditor}
        onToggleAdmin={handleToggleAllowedEditorAdmin}
        onRemoveEditor={handleRemoveAllowedEditor}
        onUpdateEditorRole={handleUpdateAllowedEditorRole}
      />

      {bimWizardOpen ? (
        <dialog
          open
          aria-modal="true"
          aria-label="BIM Paketi İçe Aktar"
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-w-none items-center justify-center border-0 bg-transparent p-3 sm:p-6"
        >
          <button
            type="button"
            aria-label="Pencereyi kapat"
            onClick={() => setBimWizardOpen(false)}
            className="fixed inset-0 cursor-default bg-[#0f1c19]/55 backdrop-blur-[2px]"
          />
          <div className="relative z-10 w-full max-w-4xl">
            <BimPackageImportWizard
              activeProjectCode={activeProject.code}
              activeProjectName={activeProject.name}
              currentState={{
                projectProfile,
                rooms: activeRooms,
                drawings: drawingSheets,
                floorPlansByKey: drawingFloorPlansByKey,
                documents: rawDocuments,
              }}
              permissions={{
                canWriteProfile: canWrite('admin'),
                canWriteRooms: canWrite('rooms'),
                canWriteDrawings: canWrite('drawings'),
                canWriteDocuments: canWrite('documents'),
              }}
              isLive={isCurrentProjectLive}
              onApplyPlan={handleApplyBimPackagePlan}
              onNavigate={(view) => navigate(view)}
              onClose={() => setBimWizardOpen(false)}
            />
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
