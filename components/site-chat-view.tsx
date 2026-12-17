'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardCopy,
  Compass,
  ExternalLink,
  HardHat,
  Hash,
  Image as ImageIcon,
  Lock,
  Megaphone,
  MessageSquare,
  Mic,
  MicOff,
  Pencil,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings2,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AiMasterSelection } from '@/components/weekly-report-ai-panel';
import {
  answerInChatAiQuestion,
  buildChatTriagePrompt,
  extractAiMentionQuestion,
  filterMessagesForTriage,
  isLiveAiConfigured,
  loadLocalAiApiKey,
  runLiveChatAiTriage,
  type AiChatSharedConfig,
  type AiTriageModuleFlags,
  type ChatAiProjectContext,
  type ChatTriageTimeWindow,
} from '@/lib/ai-chat-engine';
import {
  extractJsonFromAiText,
  planAiMasterMerge,
  type AiMasterMergePlan,
} from '@/lib/ai-master-sync';
import {
  isIosSafariWithoutPwa,
  type ChatNotificationPrefs,
} from '@/lib/chat-notifications';
import { prepareFieldPhotoAttachment } from '@/lib/drive-upload';
import { formatAuditDate } from '@/lib/format';
import type { ModulePermissions } from '@/lib/permissions';
import type { FieldPhotoAttachment, RoomHandover } from '@/lib/room-handover';
import {
  canActorReadChatChannel,
  canActorWriteChatChannel,
  CHAT_EDIT_WINDOW_MS,
  extractChatEntityRefs,
  formatChatCountdown,
  getChatMessageActionPolicy,
  parseManpowerFromChatText,
  type AiTriageRunRecord,
  type ChatActorAccess,
  type ChatChannel,
  type ChatChannelIcon,
  type ChatEntityRef,
  type ChatMessage,
  type ChatReadCursorMap,
} from '@/lib/site-chat';
import { totalHeadcount, type DailyManpowerEntry } from '@/lib/site-ops';
import type { LiveChatConnectionState } from '@/lib/supabase-live';
import { cn } from '@/lib/utils';

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
};
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
};
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

function renderChannelIcon(icon: ChatChannelIcon, className = 'h-4 w-4') {
  switch (icon) {
    case 'megaphone':
      return <Megaphone className={className} />;
    case 'hard-hat':
      return <HardHat className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'truck':
      return <Truck className={className} />;
    case 'users':
      return <Users className={className} />;
    default:
      return <MessageSquare className={className} />;
  }
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatClock(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDayGroup(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function renderChatBodyText(text: string) {
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  if (parts.length <= 1) return text;
  return parts.map((segment, index) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <strong key={`${index}-${segment.slice(2, 14)}`} className="font-semibold text-[#122a23]">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    return segment;
  });
}

function isPlanNonEmpty(plan: AiMasterMergePlan): boolean {
  return (
    plan.taskUpdates.length > 0 ||
    plan.roomUpdates.length > 0 ||
    plan.kanbanUpdates.length > 0 ||
    plan.newKanbanItems.length > 0 ||
    plan.manpowerEntries.length > 0 ||
    plan.procurementUpdates.length > 0 ||
    plan.newProcurementPackages.length > 0 ||
    plan.documentUpdates.length > 0 ||
    Boolean(plan.weeklyReport)
  );
}

export function SiteChatView({
  channels,
  messages,
  cursors,
  actor,
  actorName,
  actorModules,
  aiConfig,
  projectContext,
  isLive,
  chatTableReady,
  connectionState,
  initialChannelSlug,
  onInitialChannelHandled,
  notificationPrefs,
  notificationPermission,
  webPushConfigured,
  pushBusy,
  onToggleNotifications,
  onToggleSound,
  onManualSync,
  onActiveChannelChange,
  canOpenAiSettings,
  canApplyTriage,
  canCreateKanban,
  canEditRooms,
  canEditManpower,
  supabaseAccessToken,
  onSendMessage,
  onEditMessage,
  onDeleteMessage,
  onMarkChannelRead,
  onImportManpowerEntry,
  onQuickCreateKanban,
  onQuickAddRoomPunch,
  onApplyAiTriagePlan,
  onOpenRoom,
  onOpenKanban,
  onOpenAiSettings,
}: {
  channels: ChatChannel[];
  messages: ChatMessage[];
  cursors: ChatReadCursorMap;
  actor: ChatActorAccess;
  actorName: string;
  actorModules: ModulePermissions;
  aiConfig: AiChatSharedConfig;
  projectContext: ChatAiProjectContext;
  isLive: boolean;
  chatTableReady: boolean;
  connectionState: LiveChatConnectionState;
  initialChannelSlug?: string;
  onInitialChannelHandled?: () => void;
  notificationPrefs: ChatNotificationPrefs;
  notificationPermission: NotificationPermission | 'unsupported';
  webPushConfigured: boolean;
  pushBusy: boolean;
  onToggleNotifications: () => Promise<void>;
  onToggleSound: () => void;
  onManualSync: () => Promise<void>;
  onActiveChannelChange?: (channelId: string) => void;
  canOpenAiSettings: boolean;
  canApplyTriage: boolean;
  canCreateKanban: boolean;
  canEditRooms: boolean;
  canEditManpower: boolean;
  supabaseAccessToken?: string | null;
  onSendMessage: (input: {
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
  }) => Promise<ChatMessage | null>;
  /** v1.8.0: Yazan 60 sn içinde, yönetici / proje müdürü süresiz düzenler. */
  onEditMessage: (messageId: string, body: string) => Promise<void>;
  /** v1.8.0: Yazan 15 sn içinde, yönetici / proje müdürü süresiz siler (soft delete). */
  onDeleteMessage: (messageId: string) => Promise<void>;
  onMarkChannelRead: (channelId: string) => void;
  onImportManpowerEntry: (
    entry: DailyManpowerEntry,
    sourceMessageId?: string,
  ) => Promise<void>;
  onQuickCreateKanban: (input: {
    subject: string;
    note: string;
    attachments: FieldPhotoAttachment[];
    sourceMessageId: string;
    channelName: string;
  }) => Promise<string | null>;
  onQuickAddRoomPunch: (input: {
    roomCode: string;
    description: string;
    attachments: FieldPhotoAttachment[];
    sourceMessageId: string;
  }) => Promise<void>;
  onApplyAiTriagePlan: (input: {
    plan: AiMasterMergePlan;
    selection: AiMasterSelection;
    sourceMessageIds: string[];
    channelIds: string[];
    channelNames: string[];
    primaryChannelId: string;
    triggerMode: AiTriageRunRecord['triggerMode'];
    provider: string;
    modelName: string;
    onProgress: (msg: string) => void;
  }) => Promise<string>;
  onOpenRoom: (roomCode: string) => void;
  onOpenKanban: (kanbanCode?: string) => void;
  onOpenAiSettings: () => void;
}) {
  const readableChannels = useMemo(
    () =>
      channels
        .filter((ch) => canActorReadChatChannel(ch, actor))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [channels, actor],
  );

  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    () =>
      readableChannels.find((c) => c.slug === 'koordinasyon')?.id ??
      readableChannels[0]?.id ??
      '',
  );
  const [syncingNow, setSyncingNow] = useState(false);
  const [dismissedIosHint, setDismissedIosHint] = useState(false);

  const deepLinkedChannel = useMemo(() => {
    if (!initialChannelSlug) return null;
    const key = initialChannelSlug.trim().toLowerCase();
    return (
      readableChannels.find(
        (c) => c.slug.toLowerCase() === key || c.id.toLowerCase() === key,
      ) ?? null
    );
  }, [initialChannelSlug, readableChannels]);

  const activeChannel = useMemo(() => {
    if (deepLinkedChannel) return deepLinkedChannel;
    const found = readableChannels.find((c) => c.id === selectedChannelId);
    return found ?? readableChannels[0] ?? null;
  }, [deepLinkedChannel, readableChannels, selectedChannelId]);

  function selectChannel(channelId: string) {
    setSelectedChannelId(channelId);
    if (initialChannelSlug) {
      onInitialChannelHandled?.();
    }
  }

  async function handleManualSyncClick() {
    if (syncingNow) return;
    setSyncingNow(true);
    try {
      await onManualSync();
    } finally {
      setSyncingNow(false);
    }
  }

  const canWriteActiveChannel = useMemo(
    () => (activeChannel ? canActorWriteChatChannel(activeChannel, actor) : false),
    [activeChannel, actor],
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [composerText, setComposerText] = useState('');
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<
    FieldPhotoAttachment[]
  >([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [sending, setSending] = useState(false);
  const [aiAsking, setAiAsking] = useState(false);
  const [autoApplyManpowerOnSend, setAutoApplyManpowerOnSend] = useState(true);
  const [appliedManpowerMsgIds, setAppliedManpowerMsgIds] = useState<
    Record<string, boolean>
  >({});
  const [statusBanner, setStatusBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [lightboxPhoto, setLightboxPhoto] =
    useState<FieldPhotoAttachment | null>(null);

  // v1.8.0 · Message edit / delete state (author windows: delete 15 s, edit 60 s)
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Quick room punch modal state
  const [punchModalMsg, setPunchModalMsg] = useState<ChatMessage | null>(null);
  const [punchRoomCode, setPunchRoomCode] = useState('');
  const [punchBusy, setPunchBusy] = useState(false);

  // Voice dictation state
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as SpeechWindow).SpeechRecognition ||
        (window as SpeechWindow).webkitSpeechRecognition,
    );

  // AI Triage modal state
  const [triageOpen, setTriageOpen] = useState(false);
  const [triageChannelIds, setTriageChannelIds] = useState<string[]>([]);
  const [triageWindow, setTriageWindow] =
    useState<ChatTriageTimeWindow>('today');
  const [triageIncludeProcessed, setTriageIncludeProcessed] = useState(false);
  const [triageInstruction, setTriageInstruction] = useState('');
  const [triageModules, setTriageModules] = useState<AiTriageModuleFlags>(() => ({
    ...aiConfig.defaultTriageModules,
  }));
  const [manualJsonInput, setManualJsonInput] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [triageLoading, setTriageLoading] = useState(false);
  const [triageProgress, setTriageProgress] = useState('');
  const [triageError, setTriageError] = useState('');
  const [triagePlan, setTriagePlan] = useState<AiMasterMergePlan | null>(null);
  const [triageMeta, setTriageMeta] = useState<{
    provider: string;
    model: string;
    triggerMode: AiTriageRunRecord['triggerMode'];
    hasSensitive: boolean;
    sensitiveNames: string[];
  } | null>(null);
  const [applySelection, setApplySelection] = useState<AiMasterSelection>({
    weeklyReport: true,
    tasks: true,
    rooms: true,
    kanbanUpdates: true,
    newKanbanItems: true,
    manpower: true,
    procurement: true,
    documents: true,
  });

  const localApiKey = loadLocalAiApiKey(aiConfig.provider);
  const liveAiReady = isLiveAiConfigured(aiConfig, localApiKey);
  const iosNeedsPwaInstall = useSyncExternalStore(
    () => () => undefined,
    () => isIosSafariWithoutPwa(),
    () => false,
  );

  // Mark active channel read on selection / message arrival and report active channel to parent
  const activeChannelId = activeChannel?.id ?? '';
  useEffect(() => {
    if (!activeChannelId) return;
    onActiveChannelChange?.(activeChannelId);
    onMarkChannelRead(activeChannelId);
  }, [activeChannelId, messages.length, onActiveChannelChange, onMarkChannelRead]);

  const unreadByChannel = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ch of readableChannels) {
      const cursor = cursors[ch.id] ?? '';
      map[ch.id] = messages.filter(
        (m) =>
          m.channelId === ch.id &&
          !m.deletedAt &&
          m.authorEmail.toLowerCase() !== actor.email.toLowerCase() &&
          (!cursor || m.createdAt > cursor),
      ).length;
    }
    return map;
  }, [readableChannels, cursors, messages, actor.email]);

  const unprocessedTotal = useMemo(() => {
    const allowedIds = new Set(
      readableChannels
        .filter((c) => c.aiTriageEnabled && !c.isSensitiveInternal)
        .map((c) => c.id),
    );
    return messages.filter(
      (m) =>
        !m.deletedAt &&
        m.messageType === 'text' &&
        m.aiStatus === 'unprocessed' &&
        allowedIds.has(m.channelId),
    ).length;
  }, [readableChannels, messages]);

  const activeMessages = useMemo(() => {
    if (!activeChannel) return [];
    const q = searchQuery.trim().toLowerCase();
    return messages
      .filter((m) => m.channelId === activeChannel.id && !m.deletedAt)
      .filter((m) => {
        if (!q) return true;
        return (
          m.body.toLowerCase().includes(q) ||
          m.authorName.toLowerCase().includes(q) ||
          m.authorCompany.toLowerCase().includes(q) ||
          m.entityRefs.some((r) => r.code.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [activeChannel, messages, searchQuery]);

  // Tick once per second only while one of my own messages is still inside its edit window
  const hasOpenEditWindow = useMemo(() => {
    const me = actor.email.trim().toLowerCase();
    if (!me) return false;
    return activeMessages.some((m) => {
      if (m.messageType !== 'text' || m.authorEmail.trim().toLowerCase() !== me) {
        return false;
      }
      const created = Date.parse(m.createdAt);
      return Number.isFinite(created) && nowMs - created < CHAT_EDIT_WINDOW_MS;
    });
  }, [activeMessages, actor.email, nowMs]);
  useEffect(() => {
    if (!hasOpenEditWindow && !editingMsgId) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasOpenEditWindow, editingMsgId]);

  async function handleSaveEdit(msg: ChatMessage) {
    const body = editDraft.trim();
    if (!body) {
      setErrorBanner('Mesaj metni boş olamaz.');
      return;
    }
    if (body === msg.body) {
      setEditingMsgId(null);
      return;
    }
    setEditBusy(true);
    setErrorBanner('');
    try {
      await onEditMessage(msg.id, body);
      setEditingMsgId(null);
      setEditDraft('');
      setStatusBanner('Mesaj düzenlendi.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Mesaj düzenlenemedi.');
    } finally {
      setEditBusy(false);
    }
  }

  async function handleDeleteClick(msg: ChatMessage, asModerator: boolean) {
    const question = asModerator
      ? `${msg.authorName} kullanıcısının mesajı yönetici yetkisiyle silinsin mi?`
      : 'Mesajınız silinsin mi?';
    if (typeof window !== 'undefined' && !window.confirm(question)) return;
    setDeletingMsgId(msg.id);
    setErrorBanner('');
    try {
      await onDeleteMessage(msg.id);
      if (editingMsgId === msg.id) setEditingMsgId(null);
      if (replyTarget?.id === msg.id) setReplyTarget(null);
      setStatusBanner('Mesaj silindi.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Mesaj silinemedi.');
    } finally {
      setDeletingMsgId(null);
    }
  }

  // Auto-scroll smoothly whenever a new live message arrives in the currently open channel
  const lastSeenChannelFeedRef = useRef<{ channelId: string; count: number }>({
    channelId: '',
    count: 0,
  });
  useEffect(() => {
    const prev = lastSeenChannelFeedRef.current;
    const nextCount = activeMessages.length;
    if (
      activeChannelId &&
      prev.channelId === activeChannelId &&
      nextCount > prev.count &&
      !searchQuery.trim()
    ) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    lastSeenChannelFeedRef.current = {
      channelId: activeChannelId,
      count: nextCount,
    };
  }, [activeChannelId, activeMessages.length, searchQuery]);

  const messageById = useMemo(
    () => new Map(messages.map((m) => [m.id, m])),
    [messages],
  );

  // Live manpower preview while typing in #puantaj channel
  const liveComposerManpower = useMemo(() => {
    if (activeChannel?.kind !== 'manpower') return null;
    return parseManpowerFromChatText(composerText);
  }, [activeChannel?.kind, composerText]);

  // Autocomplete suggestions for #room / #kanban / @ai / @team
  const mentionSuggestions = useMemo(() => {
    const match = /(^|\s)([#@])([a-zA-Z0-9çğıöşüÇĞİÖŞÜ/_-]*)$/.exec(
      composerText,
    );
    if (!match) return [];
    const trigger = match[2];
    const query = match[3].toLowerCase();

    if (trigger === '@') {
      const items: Array<{ label: string; insert: string; meta: string }> = [];
      if (aiConfig.allowInChatMentions && 'ai'.startsWith(query)) {
        items.push({
          label: '@ai',
          insert: '@ai ',
          meta: liveAiReady
            ? 'Canlı Şantiye AI asistanına sor'
            : 'Yerel proje verilerinden anlık soru sor',
        });
      }
      for (const name of projectContext.teamNames) {
        if (!query || name.toLowerCase().includes(query)) {
          items.push({
            label: `@${name}`,
            insert: `@${name} `,
            meta: 'Proje ekibi',
          });
        }
        if (items.length >= 6) break;
      }
      return items;
    }

    // trigger === '#'
    const items: Array<{ label: string; insert: string; meta: string }> = [];
    for (const c of projectContext.confirmations) {
      if (
        !query ||
        c.code.toLowerCase().includes(query) ||
        c.subject.toLowerCase().includes(query)
      ) {
        items.push({
          label: `#${c.code}`,
          insert: `#${c.code} `,
          meta: `Kanban · ${c.subject.slice(0, 38)}`,
        });
      }
      if (items.length >= 4) break;
    }
    for (const r of projectContext.rooms) {
      if (
        !query ||
        r.code.toLowerCase().includes(query) ||
        r.name.toLowerCase().includes(query)
      ) {
        items.push({
          label: `#${r.code}`,
          insert: `#${r.code} `,
          meta: `Mahal · ${r.name.slice(0, 38)}`,
        });
      }
      if (items.length >= 8) break;
    }
    return items;
  }, [
    composerText,
    aiConfig.allowInChatMentions,
    liveAiReady,
    projectContext.teamNames,
    projectContext.confirmations,
    projectContext.rooms,
  ]);

  function applyMentionSuggestion(insertText: string) {
    setComposerText((prev) =>
      prev.replace(/(^|\s)[#@][a-zA-Z0-9çğıöşüÇĞİÖŞÜ/_-]*$/, `$1${insertText}`),
    );
  }

  async function handlePhotoFilesSelected(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0 || !activeChannel) return;
    setErrorBanner('');
    setUploadingPhoto(true);
    try {
      const prepared: FieldPhotoAttachment[] = [];
      for (const file of files.slice(0, 5)) {
        const photo = await prepareFieldPhotoAttachment(
          file,
          {
            category: 'kanban',
            entityCode: `SOHBET_${activeChannel.slug.toUpperCase()}`,
            discipline: activeChannel.name,
            actor: actorName,
            caption: `${activeChannel.name} · ${file.name}`,
          },
          'chat',
        );
        prepared.push(photo);
      }
      setPendingAttachments((prev) => [...prev, ...prepared].slice(0, 6));
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Fotoğraf hazırlanamadı.',
      );
    } finally {
      setUploadingPhoto(false);
    }
  }

  function toggleVoiceDictation() {
    if (!speechSupported) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const win = window as SpeechWindow;
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = 'tr-TR';
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (evt) => {
      const chunks: string[] = [];
      for (let i = evt.resultIndex; i < evt.results.length; i += 1) {
        const res = evt.results[i];
        if (res?.isFinal && res[0]?.transcript) {
          chunks.push(res[0].transcript.trim());
        }
      }
      if (chunks.length > 0) {
        setComposerText((prev) =>
          prev.trim() ? `${prev.trim()} ${chunks.join(' ')}` : chunks.join(' '),
        );
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  }

  async function handleSubmitMessage() {
    if (!activeChannel || !canWriteActiveChannel) return;
    const cleanBody = composerText.trim();
    if (!cleanBody && pendingAttachments.length === 0) return;

    setErrorBanner('');
    setStatusBanner('');
    setSending(true);
    try {
      const entityRefs = extractChatEntityRefs(cleanBody, {
        roomCodes: projectContext.rooms.map((r) => r.code),
        kanbanCodes: projectContext.confirmations.map((c) => c.code),
        taskCodes: projectContext.tasks.map((t) => t.code),
        procurementCodes: projectContext.procurement.map((p) => p.code),
        documentCodes: projectContext.documents.map((d) => d.code),
      });
      const parsedManpower =
        activeChannel.kind === 'manpower'
          ? parseManpowerFromChatText(cleanBody)
          : null;

      const sent = await onSendMessage({
        channelId: activeChannel.id,
        parentMessageId: replyTarget?.id ?? null,
        body:
          cleanBody ||
          `📷 ${pendingAttachments.length} saha fotoğrafı paylaşıldı.`,
        attachments: pendingAttachments,
        entityRefs,
        parsedManpower,
      });

      setComposerText('');
      setPendingAttachments([]);
      setReplyTarget(null);

      if (activeChannel.kind === 'broadcast') {
        setStatusBanner(
          'Genel duyuru tüm aktif sohbet kanallarına otomatik olarak yayınlandı.',
        );
      }

      if (
        parsedManpower &&
        autoApplyManpowerOnSend &&
        canEditManpower &&
        sent
      ) {
        await onImportManpowerEntry(parsedManpower, sent.id);
        setAppliedManpowerMsgIds((prev) => ({ ...prev, [sent.id]: true }));
        setStatusBanner(
          `Puantaj (${parsedManpower.date} · Toplam ${totalHeadcount(parsedManpower)} kişi) otomatik olarak Puantaj Tablosuna işlendi.`,
        );
      }

      // Check for @ai mention
      const aiQuestion = aiConfig.allowInChatMentions
        ? extractAiMentionQuestion(cleanBody)
        : null;
      if (aiQuestion) {
        setAiAsking(true);
        try {
          const readableIds = new Set(readableChannels.map((c) => c.id));
          const readableMsgs = messages.filter((m) =>
            readableIds.has(m.channelId),
          );
          const aiReply = await answerInChatAiQuestion({
            question: aiQuestion,
            config: aiConfig,
            localApiKey,
            supabaseAccessToken,
            ctx: projectContext,
            readableChannels,
            readableMessages: sent ? [...readableMsgs, sent] : readableMsgs,
            actorModules,
            isAdmin: actor.isAdmin,
          });
          await onSendMessage({
            channelId: activeChannel.id,
            parentMessageId: sent?.id ?? null,
            body: aiReply.answer,
            messageType: 'ai_answer',
            aiStatus: 'ignored',
            overrideAuthorName: aiReply.usedLiveAi
              ? `Şantiye AI (${aiReply.modelUsed})`
              : 'Şantiye AI (Yerel)',
            overrideAuthorRole: 'AI Asistan',
          });
        } catch (aiErr) {
          setErrorBanner(
            aiErr instanceof Error
              ? `@ai yanıtı alınamadı: ${aiErr.message}`
              : '@ai yanıtı alınamadı.',
          );
        } finally {
          setAiAsking(false);
        }
      }

      setTimeout(() => {
        feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Mesaj gönderilemedi.',
      );
    } finally {
      setSending(false);
    }
  }

  function handleComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmitMessage();
    }
  }

  // Open AI Triage modal with sensible defaults (never pre-selecting sensitive internal channels)
  function openTriageModal() {
    const defaultIds = readableChannels
      .filter((c) => c.aiTriageEnabled && !c.isSensitiveInternal)
      .map((c) => c.id);
    setTriageChannelIds(
      defaultIds.length > 0
        ? defaultIds
        : activeChannel
          ? [activeChannel.id]
          : [],
    );
    setTriageModules({ ...aiConfig.defaultTriageModules });
    setTriagePlan(null);
    setTriageMeta(null);
    setTriageError('');
    setTriageProgress('');
    setManualJsonInput('');
    setCopiedPrompt(false);
    setTriageOpen(true);
  }

  const triageSelectedChannels = useMemo(
    () => readableChannels.filter((c) => triageChannelIds.includes(c.id)),
    [readableChannels, triageChannelIds],
  );

  const triageHasSensitive = useMemo(
    () => triageSelectedChannels.some((c) => c.isSensitiveInternal),
    [triageSelectedChannels],
  );

  const triageFilteredMessages = useMemo(
    () =>
      filterMessagesForTriage({
        messages,
        channelIds: triageChannelIds,
        window: triageWindow,
        includeProcessed: triageIncludeProcessed,
      }),
    [messages, triageChannelIds, triageWindow, triageIncludeProcessed],
  );

  async function handleCopyTriagePrompt() {
    if (triageFilteredMessages.length === 0) {
      setTriageError('Seçilen filtrede işlenecek sohbet mesajı bulunamadı.');
      return;
    }
    setTriageError('');
    const built = buildChatTriagePrompt({
      ctx: projectContext,
      channels: readableChannels,
      messages: triageFilteredMessages,
      customInstruction: triageInstruction,
      targetModules: triageModules,
    });
    try {
      await navigator.clipboard.writeText(built.prompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 3000);
    } catch {
      setTriageError(
        'Panoya kopyalama tarayıcı tarafından engellendi; lütfen tekrar deneyin.',
      );
    }
  }

  function handleParseManualTriageJson() {
    setTriageError('');
    const extracted = extractJsonFromAiText(manualJsonInput);
    if (!extracted.ok) {
      setTriageError(extracted.error);
      return;
    }
    const plan = planAiMasterMerge(extracted.data, {
      projectCode: projectContext.project.code,
      tasks: projectContext.tasks,
      rooms: projectContext.rooms,
      confirmations: projectContext.confirmations,
      procurement: projectContext.procurement,
      manpower: projectContext.manpower,
      documents: projectContext.documents,
      docDriveLinks: projectContext.docDriveLinks,
      reports: projectContext.reports,
    });
    if (!isPlanNonEmpty(plan)) {
      setTriageError(
        'JSON içinde uygulanacak yeni veya güncel kayıt bulunamadı.',
      );
      return;
    }
    setTriagePlan(plan);
    setTriageMeta({
      provider: 'manual-clipboard',
      model: 'external-llm',
      triggerMode: 'manual_export',
      hasSensitive: triageHasSensitive,
      sensitiveNames: triageSelectedChannels
        .filter((c) => c.isSensitiveInternal)
        .map((c) => c.name),
    });
    setApplySelection({
      weeklyReport: Boolean(plan.weeklyReport) && triageModules.weeklyReport,
      tasks: plan.taskUpdates.length > 0 && triageModules.tasks,
      rooms: plan.roomUpdates.length > 0 && triageModules.rooms,
      kanbanUpdates: plan.kanbanUpdates.length > 0 && triageModules.kanban,
      newKanbanItems: plan.newKanbanItems.length > 0 && triageModules.kanban,
      manpower: plan.manpowerEntries.length > 0 && triageModules.manpower,
      procurement:
        (plan.procurementUpdates.length > 0 ||
          plan.newProcurementPackages.length > 0) &&
        triageModules.procurement,
      documents: plan.documentUpdates.length > 0 && triageModules.documents,
    });
  }

  async function handleRunLiveAiTriage() {
    if (triageFilteredMessages.length === 0) {
      setTriageError('Seçilen filtrede işlenecek sohbet mesajı bulunamadı.');
      return;
    }
    setTriageError('');
    setTriageLoading(true);
    setTriageProgress('Sohbet mesajları AI motoruna gönderiliyor…');
    try {
      const result = await runLiveChatAiTriage({
        config: aiConfig,
        localApiKey,
        supabaseAccessToken,
        ctx: projectContext,
        channels: readableChannels,
        messages: triageFilteredMessages,
        customInstruction: triageInstruction,
        targetModules: triageModules,
      });
      if (!isPlanNonEmpty(result.plan)) {
        setTriageError(
          'AI analizinde yeni Kanban, mahal, puantaj veya iş planı aksiyonu tespit edilmedi.',
        );
        return;
      }
      setTriagePlan(result.plan);
      setTriageMeta({
        provider: result.providerLabel,
        model: result.modelUsed,
        triggerMode: 'on_demand_ai',
        hasSensitive: result.hasSensitiveMessages,
        sensitiveNames: result.sensitiveChannelNames,
      });
      setApplySelection({
        weeklyReport:
          Boolean(result.plan.weeklyReport) && triageModules.weeklyReport,
        tasks: result.plan.taskUpdates.length > 0 && triageModules.tasks,
        rooms: result.plan.roomUpdates.length > 0 && triageModules.rooms,
        kanbanUpdates:
          result.plan.kanbanUpdates.length > 0 && triageModules.kanban,
        newKanbanItems:
          result.plan.newKanbanItems.length > 0 && triageModules.kanban,
        manpower:
          result.plan.manpowerEntries.length > 0 && triageModules.manpower,
        procurement:
          (result.plan.procurementUpdates.length > 0 ||
            result.plan.newProcurementPackages.length > 0) &&
          triageModules.procurement,
        documents:
          result.plan.documentUpdates.length > 0 && triageModules.documents,
      });
    } catch (err) {
      setTriageError(
        err instanceof Error ? err.message : 'Canlı AI analizi başarısız oldu.',
      );
    } finally {
      setTriageLoading(false);
      setTriageProgress('');
    }
  }

  async function handleCommitTriagePlan() {
    if (!triagePlan || !triageMeta || !activeChannel) return;
    setTriageError('');
    setTriageLoading(true);
    try {
      const summary = await onApplyAiTriagePlan({
        plan: triagePlan,
        selection: applySelection,
        sourceMessageIds: triageFilteredMessages.map((m) => m.id),
        channelIds: triageChannelIds,
        channelNames: triageSelectedChannels.map((c) => c.name),
        primaryChannelId: activeChannel.id,
        triggerMode: triageMeta.triggerMode,
        provider: triageMeta.provider,
        modelName: triageMeta.model,
        onProgress: (msg) => setTriageProgress(msg),
      });
      setTriageOpen(false);
      setTriagePlan(null);
      setStatusBanner(`AI işlemi tamamlandı: ${summary}`);
    } catch (err) {
      setTriageError(
        err instanceof Error ? err.message : 'AI planı uygulanamadı.',
      );
    } finally {
      setTriageLoading(false);
      setTriageProgress('');
    }
  }

  async function handleQuickKanbanClick(msg: ChatMessage) {
    if (!activeChannel) return;
    setErrorBanner('');
    try {
      const code = await onQuickCreateKanban({
        subject: msg.body.replace(/\s+/g, ' ').trim().slice(0, 96),
        note: `[Sohbet #${activeChannel.slug} · ${msg.authorName}] ${msg.body}`,
        attachments: msg.attachments,
        sourceMessageId: msg.id,
        channelName: activeChannel.name,
      });
      if (code) {
        setStatusBanner(`Mesajdan yeni Kanban kartı açıldı: ${code}`);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Kanban kartı açılamadı.',
      );
    }
  }

  async function handleSubmitQuickRoomPunch() {
    if (!punchModalMsg || !punchRoomCode) return;
    setPunchBusy(true);
    setErrorBanner('');
    try {
      await onQuickAddRoomPunch({
        roomCode: punchRoomCode,
        description: punchModalMsg.body.replace(/\s+/g, ' ').trim().slice(0, 220),
        attachments: punchModalMsg.attachments,
        sourceMessageId: punchModalMsg.id,
      });
      setStatusBanner(`${punchRoomCode} mahaline yeni saha eksiği eklendi.`);
      setPunchModalMsg(null);
      setPunchRoomCode('');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Mahal eksiği eklenemedi.',
      );
    } finally {
      setPunchBusy(false);
    }
  }

  if (readableChannels.length === 0) {
    return (
      <div className="rounded-2xl border border-[#d6ded8] bg-white p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-[#647872]" />
        <h3 className="mt-3 text-base font-semibold text-[#182d27]">
          Erişilebilir sohbet kanalı bulunamadı
        </h3>
        <p className="mt-1 text-sm text-[#586b65]">
          Profiliniz için en az bir sohbet kanalı tanımlanması gerekir. Proje
          yöneticisi <strong>Künye & Yönetim → AI & Sohbet</strong> sekmesinden
          kanal erişimlerini düzenleyebilir.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Pre-migration friendly banner in live mode */}
      {isLive && !chatTableReady ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5c37a] bg-[#fff9ea] px-4 py-2.5 text-xs text-[#7c5210]">
          <span>
            <strong>Bulut Sohbet Tabloları Hazır Değil:</strong> Şu an yerel
            önizleme modundasınız. Canlı ekip sohbeti için{' '}
            <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px]">
              supabase/migrations/20261217_add_chat_and_ai_triage.sql
            </code>{' '}
            dosyasını Supabase SQL Editor’de bir kez çalıştırın.
          </span>
        </div>
      ) : null}

      {statusBanner ? (
        <output className="flex items-center justify-between gap-2 rounded-xl border border-[#a5d7c6] bg-[#ebf8f3] px-4 py-2 text-xs font-medium text-[#174d3d]">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {statusBanner}
          </span>
          <button
            type="button"
            aria-label="Bildirimi kapat"
            onClick={() => setStatusBanner('')}
            className="text-[#174d3d]/70 hover:text-[#174d3d]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </output>
      ) : null}

      {errorBanner ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-[#e5a8a3] bg-[#fdf0ef] px-4 py-2 text-xs font-medium text-[#8a231c]"
        >
          <span className="flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            {errorBanner}
          </span>
          <button
            type="button"
            aria-label="Hatayı kapat"
            onClick={() => setErrorBanner('')}
            className="text-[#8a231c]/70 hover:text-[#8a231c]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Main Chat Container */}
      <div className="grid min-h-[68vh] overflow-hidden rounded-2xl border border-[#d6ded8] bg-white shadow-xs lg:grid-cols-[270px_minmax(0,1fr)]">
        {/* Desktop Channel Sidebar */}
        <aside className="hidden flex-col border-r border-[#e4e8e3] bg-[#f8faf8] lg:flex">
          <div className="border-b border-[#e4e8e3] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#172c26]">
                Sohbet Kanalları ({readableChannels.length})
              </h2>
              {canOpenAiSettings ? (
                <button
                  type="button"
                  onClick={onOpenAiSettings}
                  aria-label="AI ve kanal ayarları"
                  title="AI ve kanal ayarları"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#d4dfd9] bg-white text-[#236b58] hover:bg-[#eef7f4]"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[#758882]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Kanalda mesaj ara…"
                aria-label="Kanalda mesaj ara"
                className="w-full rounded-lg border border-[#d5dfd9] bg-white py-1.5 pr-2.5 pl-8 text-xs text-[#1a3029] placeholder:text-[#83948e]"
              />
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
            {readableChannels.map((ch) => {
              const isActive = activeChannel?.id === ch.id;
              const unread = unreadByChannel[ch.id] ?? 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectChannel(ch.id)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition',
                    isActive
                      ? 'bg-[#174d3d] text-white shadow-xs'
                      : 'text-[#1e342d] hover:bg-[#eaf2ee]',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                      isActive
                        ? 'bg-white/15 text-white'
                        : ch.isSensitiveInternal
                          ? 'bg-[#fdeeed] text-[#9b2c23]'
                          : ch.kind === 'broadcast'
                            ? 'bg-[#fff4d8] text-[#9a6312]'
                            : 'bg-[#e7f3ee] text-[#1f5c4a]',
                    )}
                  >
                    {renderChannelIcon(ch.icon, 'h-3.5 w-3.5')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold">
                        {ch.name}
                      </span>
                      {unread > 0 && !isActive ? (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[#d7a24c] px-1.5 py-0.5 text-[10px] font-bold text-[#1d2c27]">
                          {unread}
                        </span>
                      ) : null}
                    </div>
                    <div
                      className={cn(
                        'mt-0.5 flex items-center gap-1 text-[10px]',
                        isActive ? 'text-white/75' : 'text-[#667a74]',
                      )}
                    >
                      <span>#{ch.slug}</span>
                      {ch.kind === 'broadcast' ? <span>· Yayın</span> : null}
                      {ch.kind === 'manpower' ? <span>· Oto-Puantaj</span> : null}
                      {ch.isSensitiveInternal ? (
                        <span className="inline-flex items-center gap-0.5">
                          · <Lock className="h-2.5 w-2.5" /> Gizli
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#e4e8e3] p-3">
            <div className="rounded-xl border border-[#d3e3dc] bg-white p-2.5 text-[11px] text-[#455c55]">
              <div className="flex items-center gap-1.5 font-semibold text-[#174d3d]">
                <Sparkles className="h-3.5 w-3.5" />
                {liveAiReady ? 'Canlı AI Bağlı' : 'Faz 1 · AI Hazır'}
              </div>
              <p className="mt-1 leading-relaxed">
                Mesajda <code>@ai</code> yazıp anlık soru sorabilir veya üstten{' '}
                <strong>AI İşle</strong> ile gün sonunu Kanban/Mahal/Puantaja
                aktarabilirsiniz.
              </p>
            </div>
          </div>
        </aside>

        {/* Active Chat Thread Area */}
        <div className="flex min-w-0 flex-col bg-[#fbfaf6]">
          {/* Mobile Horizontal Channel Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#e4e8e3] bg-[#f6f8f6] px-3 py-2 lg:hidden">
            {readableChannels.map((ch) => {
              const isActive = activeChannel?.id === ch.id;
              const unread = unreadByChannel[ch.id] ?? 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectChannel(ch.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                    isActive
                      ? 'border-[#174d3d] bg-[#174d3d] text-white'
                      : 'border-[#d3dcd6] bg-white text-[#233a33]',
                  )}
                >
                  {renderChannelIcon(ch.icon, 'h-3.5 w-3.5')}
                  <span>{ch.name}</span>
                  {unread > 0 && !isActive ? (
                    <span className="rounded-full bg-[#d7a24c] px-1.5 text-[10px] font-bold text-[#1d2c27]">
                      {unread}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Channel Header */}
          {activeChannel ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e8e3] bg-white px-4 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#eaf5f0] text-[#174d3d]">
                    {renderChannelIcon(activeChannel.icon)}
                  </span>
                  <h3 className="truncate text-base font-semibold text-[#172c26]">
                    {activeChannel.name}
                  </h3>
                  <span className="font-mono text-xs text-[#647872]">
                    #{activeChannel.slug}
                  </span>
                  {activeChannel.kind === 'broadcast' ? (
                    <Badge
                      variant="outline"
                      className="border-[#e8c682] bg-[#fff8e6] text-[10px] text-[#8d5a12]"
                    >
                      Tüm Gruplara Yayın
                    </Badge>
                  ) : null}
                  {activeChannel.kind === 'manpower' ? (
                    <Badge
                      variant="outline"
                      className="border-[#9cd0be] bg-[#e9f7f2] text-[10px] text-[#174d3d]"
                    >
                      Otomatik Puantaj Algılayıcı
                    </Badge>
                  ) : null}
                  {activeChannel.isSensitiveInternal ? (
                    <Badge
                      variant="outline"
                      className="border-[#e2a8a0] bg-[#fdeeed] text-[10px] text-[#8d2820]"
                    >
                      İç Gizli Kanal
                    </Badge>
                  ) : null}
                </div>
                {activeChannel.description ? (
                  <p className="mt-1 text-xs text-[#576a64]">
                    {activeChannel.description}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {/* Live Sync Status Pill (click to force-refresh delta) */}
                <button
                  type="button"
                  onClick={() => void handleManualSyncClick()}
                  disabled={syncingNow}
                  title={
                    isLive && chatTableReady
                      ? 'Canlı akış durumu — anında senkronize etmek için tıklayın'
                      : 'Yerel demo modu'
                  }
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition',
                    !isLive || !chatTableReady
                      ? 'border-[#d3dcd6] bg-[#f6f8f6] text-[#556a63]'
                      : connectionState === 'live'
                        ? 'border-[#9cd0be] bg-[#ebf7f2] text-[#155a44] hover:bg-[#dff2ea]'
                        : 'border-[#e6cb93] bg-[#fff9e8] text-[#8d5a12] hover:bg-[#fdf1d0]',
                  )}
                >
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      !isLive || !chatTableReady
                        ? 'bg-[#8ea09a]'
                        : connectionState === 'live'
                          ? 'animate-pulse bg-[#16a34a]'
                          : 'animate-pulse bg-[#d97706]',
                    )}
                  />
                  <span>
                    {!isLive || !chatTableReady
                      ? 'Yerel Mod'
                      : connectionState === 'live'
                        ? 'Canlı'
                        : 'Eşitleniyor'}
                  </span>
                  <RefreshCw
                    className={cn('h-3 w-3 opacity-75', syncingNow && 'animate-spin')}
                  />
                </button>

                {/* Browser / Mobile Web Push Notification Button */}
                {notificationPermission !== 'unsupported' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pushBusy}
                    onClick={() => void onToggleNotifications()}
                    title={
                      notificationPermission === 'denied'
                        ? 'Tarayıcı bildirim izni engellenmiş — adres çubuğundaki kilit simgesinden izin verin'
                        : notificationPrefs.webPushActive &&
                            notificationPermission === 'granted'
                          ? 'Kilit ekranı mobil push bildirimleri aktif (kapatmak için tıklayın)'
                          : notificationPrefs.browserAlertsEnabled &&
                              notificationPermission === 'granted'
                            ? webPushConfigured
                              ? 'Tarayıcı bildirimi açık — kilit ekranı push aboneliği için tıklayın'
                              : 'Anlık tarayıcı bildirimleri açık (kapatmak için tıklayın)'
                            : 'Yeni mesajlarda anlık bildirim ve mobil push almak için tıklayın'
                    }
                    className={cn(
                      'h-8 gap-1.5 px-2.5 text-xs',
                      notificationPermission === 'denied'
                        ? 'border-[#e4b3ad] bg-[#fff4f3] text-[#9b2c23]'
                        : notificationPrefs.browserAlertsEnabled &&
                            notificationPermission === 'granted'
                          ? 'border-[#92cbb6] bg-[#e9f7f1] text-[#145340]'
                          : 'border-[#cedad4] bg-white text-[#1f4f40]',
                    )}
                  >
                    {notificationPermission === 'denied' ? (
                      <BellOff className="h-3.5 w-3.5" />
                    ) : notificationPrefs.browserAlertsEnabled &&
                      notificationPermission === 'granted' ? (
                      <BellRing className="h-3.5 w-3.5" />
                    ) : (
                      <Bell className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">
                      {pushBusy
                        ? 'Kaydediliyor…'
                        : notificationPermission === 'denied'
                          ? 'İzin Engelli'
                          : notificationPrefs.webPushActive &&
                              notificationPermission === 'granted'
                            ? 'Push Aktif'
                            : notificationPrefs.browserAlertsEnabled &&
                                notificationPermission === 'granted'
                              ? 'Bildirim Açık'
                              : 'Bildirimleri Aç'}
                    </span>
                  </Button>
                ) : null}

                {/* Sound Toggle */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onToggleSound}
                  aria-label={
                    notificationPrefs.soundEnabled
                      ? 'Mesaj bildirim sesini kapat'
                      : 'Mesaj bildirim sesini aç'
                  }
                  title={
                    notificationPrefs.soundEnabled
                      ? 'Mesaj sesi açık (kapatmak için tıklayın)'
                      : 'Mesaj sesi kapalı (açmak için tıklayın)'
                  }
                  className={cn(
                    'h-8 w-8 p-0',
                    notificationPrefs.soundEnabled
                      ? 'border-[#cedad4] bg-white text-[#174d3d]'
                      : 'border-[#dde2df] bg-[#f5f7f6] text-[#7a8d87]',
                  )}
                >
                  {notificationPrefs.soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </Button>

                {canApplyTriage ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={openTriageModal}
                    className="gap-1.5 bg-[#174d3d] text-white hover:bg-[#1f624e]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    AI İşle / Paketle
                    {unprocessedTotal > 0 ? (
                      <span className="rounded-full bg-[#d7a24c] px-1.5 py-0.5 text-[10px] font-bold text-[#1b2b26]">
                        {unprocessedTotal}
                      </span>
                    ) : null}
                  </Button>
                ) : null}
                {canOpenAiSettings ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={onOpenAiSettings}
                    className="gap-1 border-[#cedad4] bg-white text-[#1f4f40]"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">AI Ayarları</span>
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* iOS Safari Home-Screen PWA Tip for Lock-Screen Push */}
          {iosNeedsPwaInstall && !dismissedIosHint ? (
            <div className="flex items-center justify-between gap-2 border-b border-[#e8d3a1] bg-[#fff9e8] px-4 py-2 text-xs text-[#734a0e]">
              <span className="inline-flex items-center gap-2">
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>iPhone/iPad kilit ekranı bildirimleri için:</strong>{' '}
                  Safari’de <strong>Paylaş → Ana Ekrana Ekle</strong> yapıp
                  uygulamayı ana ekrandan açın.
                </span>
              </span>
              <button
                type="button"
                aria-label="iPhone bildirim ipucunu kapat"
                onClick={() => setDismissedIosHint(true)}
                className="rounded p-1 text-[#8d5a12] hover:bg-[#f4e4bc]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}

          {/* Message Feed */}
          <div className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-5">
            {activeMessages.length === 0 ? (
              <div className="mx-auto my-12 max-w-md rounded-2xl border border-dashed border-[#cdd8d2] bg-white/80 p-6 text-center">
                <MessageSquare className="mx-auto h-7 w-7 text-[#6b817a]" />
                <p className="mt-2 text-sm font-semibold text-[#1b332c]">
                  Bu kanalda henüz mesaj yok
                </p>
                <p className="mt-1 text-xs text-[#5d706a]">
                  {activeChannel?.kind === 'manpower'
                    ? 'WhatsApp veya Excel’den günlük ekip sayılarını buraya yapıştırın; sistem otomatik ayrıştırıp puantaja işlesin.'
                    : activeChannel?.kind === 'broadcast'
                      ? 'Buraya yazacağınız duyurular diğer tüm aktif gruplara otomatik iletilir.'
                      : 'İlk mesajı yazabilir, fotoğraf ekleyebilir veya @ai ile proje verilerini sorgulayabilirsiniz.'}
                </p>
              </div>
            ) : (
              activeMessages.map((msg, idx) => {
                const prev = idx > 0 ? activeMessages[idx - 1] : null;
                const dayLabel = formatDayGroup(msg.createdAt);
                const prevDayLabel = prev ? formatDayGroup(prev.createdAt) : '';
                const showDayDivider = dayLabel !== prevDayLabel;
                const isOwn =
                  msg.authorEmail.toLowerCase() === actor.email.toLowerCase() &&
                  msg.messageType === 'text';
                const parentMsg = msg.parentMessageId
                  ? messageById.get(msg.parentMessageId)
                  : null;
                const manpowerAlreadyApplied =
                  appliedManpowerMsgIds[msg.id] ||
                  msg.aiStatus === 'processed';
                const actionPolicy = getChatMessageActionPolicy(msg, actor, nowMs);
                const isEditingThis = editingMsgId === msg.id;

                return (
                  <div key={msg.id} className="space-y-2">
                    {showDayDivider ? (
                      <div className="flex items-center justify-center py-1">
                        <span className="rounded-full border border-[#dce3dd] bg-white px-3 py-0.5 text-[11px] font-medium text-[#5d716a]">
                          {dayLabel}
                        </span>
                      </div>
                    ) : null}

                    {/* Special Broadcast Banner Card */}
                    {msg.messageType === 'broadcast' ? (
                      <article className="rounded-2xl border border-[#e7c57e] bg-[#fff9e8] p-3.5 shadow-2xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#8c5711]">
                            <Megaphone className="h-3.5 w-3.5" />
                            Genel Duyuru · {msg.authorName}
                            {msg.authorRole ? ` (${msg.authorRole})` : ''}
                          </span>
                          <span className="text-[11px] text-[#8d6b30]">
                            {formatClock(msg.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#3a2a0d]">
                          {renderChatBodyText(msg.body)}
                        </p>
                      </article>
                    ) : msg.messageType === 'system_ai_receipt' ? (
                      <article className="rounded-2xl border border-[#9fd0be] bg-[#eaf7f2] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#174d3d]">
                          <span className="inline-flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5" />
                            AI İşlem Fişi · {msg.authorName}
                          </span>
                          <span className="font-normal text-[#4b6e63]">
                            {formatClock(msg.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#22443a]">
                          {renderChatBodyText(msg.body)}
                        </p>
                      </article>
                    ) : (
                      <article
                        className={cn(
                          'group rounded-2xl border p-3.5 shadow-2xs transition',
                          msg.messageType === 'ai_answer'
                            ? 'border-[#9ccfb9] bg-gradient-to-br from-[#eef9f5] to-[#f8fcfb]'
                            : isOwn
                              ? 'border-[#c4ddd3] bg-[#f1f9f5]'
                              : 'border-[#e0e5e0] bg-white',
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <div
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                              msg.messageType === 'ai_answer'
                                ? 'bg-[#174d3d] text-white'
                                : isOwn
                                  ? 'bg-[#236b58] text-white'
                                  : 'bg-[#e6ede9] text-[#1f4438]',
                            )}
                          >
                            {msg.messageType === 'ai_answer' ? (
                              <Bot className="h-4 w-4" />
                            ) : (
                              initialsOf(msg.authorName)
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            {/* Author header */}
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-[#162b25]">
                                  {msg.authorName}
                                </span>
                                {msg.authorRole ? (
                                  <Badge
                                    variant="outline"
                                    className="border-[#d3dfd9] bg-white px-1.5 py-0 text-[10px] text-[#425b53]"
                                  >
                                    {msg.authorRole}
                                  </Badge>
                                ) : null}
                                {msg.authorCompany ? (
                                  <Badge
                                    variant="outline"
                                    className="border-[#e8d5ac] bg-[#fff9ec] px-1.5 py-0 text-[10px] text-[#855a16]"
                                  >
                                    {msg.authorCompany}
                                  </Badge>
                                ) : null}
                                {msg.aiStatus === 'processed' ? (
                                  <Badge
                                    variant="outline"
                                    className="border-[#9ed0be] bg-[#e9f7f2] px-1.5 py-0 text-[10px] text-[#174d3d]"
                                  >
                                    <Check className="mr-0.5 h-2.5 w-2.5" />
                                    AI İşlendi
                                  </Badge>
                                ) : null}
                              </div>
                              <span className="text-[11px] text-[#6a7d77]">
                                {msg.editedAt ? (
                                  <span
                                    className="mr-1 italic"
                                    title={
                                      msg.editHistory && msg.editHistory.length > 0
                                        ? `${msg.editHistory.length} kez düzenlendi · son: ${formatClock(msg.editedAt)}`
                                        : `Düzenlendi · ${formatClock(msg.editedAt)}`
                                    }
                                  >
                                    (düzenlendi)
                                  </span>
                                ) : null}
                                {formatClock(msg.createdAt)}
                              </span>
                            </div>

                            {/* Quoted parent reply */}
                            {parentMsg ? (
                              <div className="mt-1.5 rounded-lg border-l-2 border-[#236b58] bg-black/[0.03] px-2.5 py-1 text-[11px] text-[#4b6059]">
                                <span className="font-semibold">
                                  {parentMsg.authorName}:
                                </span>{' '}
                                {parentMsg.deletedAt
                                  ? 'Bu mesaj silindi.'
                                  : `${parentMsg.body.slice(0, 110)}${parentMsg.body.length > 110 ? '…' : ''}`}
                              </div>
                            ) : null}

                            {/* Body (or inline editor) */}
                            {isEditingThis ? (
                              <div className="mt-1.5 space-y-1.5">
                                <textarea
                                  aria-label="Mesajı düzenle"
                                  value={editDraft}
                                  onChange={(e) => setEditDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                      e.preventDefault();
                                      void handleSaveEdit(msg);
                                    } else if (e.key === 'Escape') {
                                      setEditingMsgId(null);
                                    }
                                  }}
                                  rows={Math.min(6, Math.max(2, editDraft.split('\n').length))}
                                  className="w-full resize-y rounded-lg border border-[#b9d9cd] bg-white px-2.5 py-1.5 text-sm text-[#1d312b] outline-none focus:border-[#236b58] focus:ring-2 focus:ring-[#236b58]/20"
                                />
                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={editBusy || !editDraft.trim()}
                                    onClick={() => void handleSaveEdit(msg)}
                                    className="h-7 bg-[#174d3d] px-2.5 text-[11px] text-white hover:bg-[#1f624e]"
                                  >
                                    <Check className="mr-1 h-3 w-3" />
                                    {editBusy ? 'Kaydediliyor…' : 'Kaydet'}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={editBusy}
                                    onClick={() => setEditingMsgId(null)}
                                    className="h-7 px-2.5 text-[11px]"
                                  >
                                    İptal
                                  </Button>
                                  <span className="text-[#5d706a]">
                                    {actionPolicy.editRemainingMs !== null
                                      ? actionPolicy.canEdit
                                        ? `Kalan süre: ${formatChatCountdown(actionPolicy.editRemainingMs)}`
                                        : 'Düzenleme süresi doldu.'
                                      : 'Yönetici yetkisi: süresiz düzenleme'}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#1d312b]">
                                {renderChatBodyText(msg.body)}
                              </p>
                            )}

                            {/* Photo Attachments */}
                            {msg.attachments.length > 0 ? (
                              <div className="mt-2.5 flex flex-wrap gap-2">
                                {msg.attachments.map((photo) => (
                                  <div
                                    key={photo.id}
                                    className="overflow-hidden rounded-xl border border-[#d4ded8] bg-white"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => setLightboxPhoto(photo)}
                                      aria-label={`Fotoğrafı büyüt: ${photo.caption || 'Saha fotoğrafı'}`}
                                      className="block"
                                    >
                                      {/* oxlint-disable-next-line next/no-img-element */}
                                      <img
                                        src={photo.dataUrl}
                                        alt={photo.caption || 'Saha fotoğrafı'}
                                        className="h-28 w-36 object-cover transition hover:opacity-90"
                                      />
                                    </button>
                                    {photo.driveUrl ? (
                                      <a
                                        href={photo.driveUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center justify-center gap-1 border-t border-[#e7ece9] bg-[#f8fbf9] px-2 py-1 text-[10px] font-medium text-[#1c5947] hover:underline"
                                      >
                                        <ExternalLink className="h-2.5 w-2.5" />
                                        Google Drive
                                      </a>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            ) : null}

                            {/* Clickable Entity & AI Applied Refs */}
                            {(msg.entityRefs.length > 0 ||
                              msg.aiAppliedRefs.length > 0) ? (
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {[...msg.entityRefs, ...msg.aiAppliedRefs].map(
                                  (ref, refIdx) => (
                                    <button
                                      key={`${ref.type}-${ref.code}-${refIdx}`}
                                      type="button"
                                      onClick={() => {
                                        if (ref.type === 'room') {
                                          onOpenRoom(ref.code);
                                        } else if (ref.type === 'kanban') {
                                          onOpenKanban(ref.code);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 rounded-full border border-[#b9d9cd] bg-[#eef8f4] px-2 py-0.5 text-[11px] font-medium text-[#174d3d] hover:bg-[#dff1ea]"
                                    >
                                      <Hash className="h-2.5 w-2.5" />
                                      {ref.code}
                                    </button>
                                  ),
                                )}
                              </div>
                            ) : null}

                            {/* Auto-Parsed Manpower Breakdown Card (#puantaj) */}
                            {msg.parsedManpower ? (
                              <div className="mt-2.5 rounded-xl border border-[#a9d5c5] bg-[#eef8f4] p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#174d3d]">
                                    <Users className="h-3.5 w-3.5" />
                                    Otomatik Puantaj Algılandı ·{' '}
                                    {msg.parsedManpower.date} · Toplam{' '}
                                    {totalHeadcount(msg.parsedManpower)} kişi
                                  </div>
                                  {canEditManpower ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={manpowerAlreadyApplied}
                                      onClick={async () => {
                                        if (!msg.parsedManpower) return;
                                        await onImportManpowerEntry(
                                          msg.parsedManpower,
                                          msg.id,
                                        );
                                        setAppliedManpowerMsgIds((p) => ({
                                          ...p,
                                          [msg.id]: true,
                                        }));
                                        setStatusBanner(
                                          `${msg.parsedManpower.date} puantajı (Toplam ${totalHeadcount(msg.parsedManpower)} kişi) Puantaj Tablosuna işlendi.`,
                                        );
                                      }}
                                      className={cn(
                                        'h-7 px-2.5 text-[11px]',
                                        manpowerAlreadyApplied
                                          ? 'bg-[#cde6dc] text-[#1d5443]'
                                          : 'bg-[#174d3d] text-white hover:bg-[#1f624e]',
                                      )}
                                    >
                                      {manpowerAlreadyApplied
                                        ? '✓ Puantaja İşlendi'
                                        : 'Puantaj Tablosuna İşle'}
                                    </Button>
                                  ) : null}
                                </div>
                                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px] text-[#284b40] sm:grid-cols-3">
                                  <span>
                                    Kaba/İnce:{' '}
                                    <strong>
                                      {msg.parsedManpower.trades.kabaInce}
                                    </strong>
                                  </span>
                                  <span>
                                    Seramik/Şap:{' '}
                                    <strong>
                                      {msg.parsedManpower.trades.seramikSap}
                                    </strong>
                                  </span>
                                  <span>
                                    Mekanik/HVAC:{' '}
                                    <strong>
                                      {msg.parsedManpower.trades.mekanikHvac}
                                    </strong>
                                  </span>
                                  <span>
                                    Elektrik:{' '}
                                    <strong>
                                      {msg.parsedManpower.trades.elektrik}
                                    </strong>
                                  </span>
                                  <span>
                                    Soğuk Oda:{' '}
                                    <strong>
                                      {msg.parsedManpower.trades.sogukOda}
                                    </strong>
                                  </span>
                                  <span>
                                    İSG/Yönetim:{' '}
                                    <strong>
                                      {msg.parsedManpower.trades.isgYonetim}
                                    </strong>{' '}
                                    (İSG: {msg.parsedManpower.hseScore})
                                  </span>
                                </div>
                              </div>
                            ) : null}

                            {/* Per-Message Quick Action Bar */}
                            {msg.messageType === 'text' ? (
                              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#eef1ed] pt-1.5 text-[11px] text-[#556a63]">
                                {canWriteActiveChannel ? (
                                  <button
                                    type="button"
                                    onClick={() => setReplyTarget(msg)}
                                    className="inline-flex items-center gap-1 hover:text-[#174d3d]"
                                  >
                                    <Reply className="h-3 w-3" />
                                    Yanıtla
                                  </button>
                                ) : null}
                                {actionPolicy.canEdit && !isEditingThis ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMsgId(msg.id);
                                      setEditDraft(msg.body);
                                    }}
                                    className="inline-flex items-center gap-1 hover:text-[#174d3d]"
                                    title={
                                      actionPolicy.editRemainingMs === null
                                        ? 'Yönetici / proje müdürü: süresiz düzenleme'
                                        : 'Mesaj ilk 1 dakika içinde düzenlenebilir'
                                    }
                                  >
                                    <Pencil className="h-3 w-3" />
                                    Düzenle
                                    {actionPolicy.editRemainingMs !== null ? (
                                      <span className="tabular-nums text-[#8a9a94]">
                                        · {formatChatCountdown(actionPolicy.editRemainingMs)}
                                      </span>
                                    ) : null}
                                  </button>
                                ) : null}
                                {actionPolicy.canDelete ? (
                                  <button
                                    type="button"
                                    disabled={deletingMsgId === msg.id}
                                    onClick={() =>
                                      void handleDeleteClick(msg, actionPolicy.isModeratorAction)
                                    }
                                    className="inline-flex items-center gap-1 text-[#9b3b2e] hover:text-[#7a2419] disabled:opacity-50"
                                    title={
                                      actionPolicy.deleteRemainingMs === null
                                        ? 'Yönetici / proje müdürü: süresiz silme'
                                        : 'Mesaj ilk 15 saniye içinde silinebilir'
                                    }
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    {deletingMsgId === msg.id ? 'Siliniyor…' : 'Sil'}
                                    {actionPolicy.deleteRemainingMs !== null ? (
                                      <span className="tabular-nums text-[#b57a70]">
                                        · {formatChatCountdown(actionPolicy.deleteRemainingMs)}
                                      </span>
                                    ) : null}
                                  </button>
                                ) : null}
                                {canCreateKanban ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleQuickKanbanClick(msg)
                                    }
                                    className="inline-flex items-center gap-1 hover:text-[#174d3d]"
                                  >
                                    <ClipboardCheck className="h-3 w-3" />
                                    Kanban’a Gönder
                                  </button>
                                ) : null}
                                {canEditRooms && projectContext.rooms.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPunchModalMsg(msg);
                                      setPunchRoomCode(
                                        msg.entityRefs.find(
                                          (r) => r.type === 'room',
                                        )?.code ??
                                          projectContext.rooms[0]?.code ??
                                          '',
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 hover:text-[#174d3d]"
                                  >
                                    <Wrench className="h-3 w-3" />
                                    Mahal Eksiğine Ekle
                                  </button>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    )}
                  </div>
                );
              })
            )}
            {aiAsking ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#b4dacb] bg-[#eef8f4] px-3.5 py-2.5 text-xs text-[#174d3d]">
                <Bot className="h-4 w-4 animate-pulse" />
                <span>Şantiye AI yetkili proje verilerini tarayıp yanıt hazırlıyor…</span>
              </div>
            ) : null}
            <div ref={feedEndRef} />
          </div>

          {/* Sticky Bottom Composer */}
          {canWriteActiveChannel ? (
            <div className="border-t border-[#e0e6e1] bg-white p-3">
              {/* Reply Banner */}
              {replyTarget ? (
                <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border-l-2 border-[#174d3d] bg-[#f4f8f6] px-2.5 py-1.5 text-xs text-[#314a42]">
                  <span className="truncate">
                    <strong>{replyTarget.authorName}</strong> mesajına yanıt:{' '}
                    {replyTarget.body.slice(0, 90)}
                  </span>
                  <button
                    type="button"
                    aria-label="Yanıtı iptal et"
                    onClick={() => setReplyTarget(null)}
                    className="text-[#5d716a] hover:text-[#174d3d]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              {/* Live #puantaj Parse Preview */}
              {liveComposerManpower ? (
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#9fd0be] bg-[#eef8f4] px-3 py-2 text-xs text-[#174d3d]">
                  <span>
                    <strong>Puantaj Algılandı:</strong>{' '}
                    {liveComposerManpower.date} · Toplam{' '}
                    <strong>{totalHeadcount(liveComposerManpower)} kişi</strong>{' '}
                    (Kaba:{liveComposerManpower.trades.kabaInce}, Seramik:
                    {liveComposerManpower.trades.seramikSap}, Mekanik:
                    {liveComposerManpower.trades.mekanikHvac}, Elk:
                    {liveComposerManpower.trades.elektrik}, Soğuk Oda:
                    {liveComposerManpower.trades.sogukOda}, İSG:
                    {liveComposerManpower.trades.isgYonetim})
                  </span>
                  {canEditManpower ? (
                    <label className="inline-flex items-center gap-1.5 font-semibold">
                      <input
                        type="checkbox"
                        checked={autoApplyManpowerOnSend}
                        onChange={(e) =>
                          setAutoApplyManpowerOnSend(e.target.checked)
                        }
                        className="h-3.5 w-3.5 accent-[#174d3d]"
                      />
                      Gönderirken Puantaja da İşle
                    </label>
                  ) : null}
                </div>
              ) : null}

              {/* Pending Photo Strip */}
              {pendingAttachments.length > 0 ? (
                <div className="mb-2 flex flex-wrap gap-2">
                  {pendingAttachments.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative overflow-hidden rounded-lg border border-[#cddad3]"
                    >
                      {/* oxlint-disable-next-line next/no-img-element */}
                      <img
                        src={photo.dataUrl}
                        alt={photo.caption || 'Yüklenecek fotoğraf'}
                        className="h-16 w-20 object-cover"
                      />
                      <button
                        type="button"
                        aria-label="Fotoğrafı kaldır"
                        onClick={() =>
                          setPendingAttachments((p) =>
                            p.filter((item) => item.id !== photo.id),
                          )
                        }
                        className="absolute top-0.5 right-0.5 rounded-full bg-black/65 p-0.5 text-white hover:bg-black"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Autocomplete Suggestions */}
              {mentionSuggestions.length > 0 ? (
                <div className="mb-2 flex flex-wrap gap-1.5 rounded-xl border border-[#d6e2dc] bg-[#f7fbf9] p-2">
                  {mentionSuggestions.map((sug) => (
                    <button
                      key={sug.label}
                      type="button"
                      onClick={() => applyMentionSuggestion(sug.insert)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#c7dcd3] bg-white px-2.5 py-1 text-xs text-[#174d3d] hover:bg-[#e9f5f0]"
                    >
                      <span className="font-semibold">{sug.label}</span>
                      <span className="text-[10px] text-[#637871]">
                        {sug.meta}
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Quick Helper Chips */}
              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                {aiConfig.allowInChatMentions ? (
                  <button
                    type="button"
                    onClick={() =>
                      setComposerText((p) =>
                        p.trim().startsWith('@ai') ? p : `@ai ${p}`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-[#b5d9cb] bg-[#eef8f4] px-2.5 py-0.5 font-medium text-[#174d3d] hover:bg-[#dff1ea]"
                  >
                    <Sparkles className="h-3 w-3" />
                    @ai Sor
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setComposerText((p) => `${p}${p ? ' ' : ''}#`)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#d4ddd7] bg-[#f7f9f7] px-2.5 py-0.5 text-[#435952] hover:bg-[#edf3f0]"
                >
                  <Hash className="h-3 w-3" />
                  Mahal / Kanban Etiketle
                </button>
                {activeChannel?.kind === 'broadcast' ? (
                  <span className="text-[#965f14]">
                    📢 Bu kanaldaki mesaj tüm aktif gruplara yayınlanır
                  </span>
                ) : null}
              </div>

              {/* Input Row */}
              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => void handlePhotoFilesSelected(e)}
                  className="hidden"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Fotoğraf ekle"
                  title="Kamera veya galeriden fotoğraf ekle (Google Drive arşivli)"
                  className="h-10 w-10 shrink-0 p-0 text-[#1d5443]"
                >
                  {uploadingPhoto ? (
                    <ImageIcon className="h-4 w-4 animate-pulse" />
                  ) : (
                    <Camera className="h-4 w-4" />
                  )}
                </Button>

                {speechSupported ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={toggleVoiceDictation}
                    aria-label={
                      isListening ? 'Sesli yazmayı durdur' : 'Sesle yaz (TR)'
                    }
                    title="Türkçe sesle yazma"
                    className={cn(
                      'h-10 w-10 shrink-0 p-0',
                      isListening
                        ? 'border-[#d3675d] bg-[#fdeeed] text-[#a5281f]'
                        : 'text-[#1d5443]',
                    )}
                  >
                    {isListening ? (
                      <MicOff className="h-4 w-4 animate-pulse" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </Button>
                ) : null}

                <textarea
                  rows={2}
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder={
                    activeChannel?.kind === 'manpower'
                      ? 'Günlük puantaj metnini yapıştırın (ör. Kaba: 12, Mekanik: 8, Elektrik: 5…) · Enter ile gönder'
                      : activeChannel?.kind === 'broadcast'
                        ? 'Tüm şantiye gruplarına gidecek duyuruyu yazın…'
                        : 'Mesaj yazın, @ai ile soru sorun veya #kod etiketleyin… (Enter: Gönder)'
                  }
                  aria-label="Sohbet mesajı yaz"
                  className="min-h-10 flex-1 resize-none rounded-xl border border-[#cdd8d2] bg-[#fbfcfa] px-3 py-2 text-sm text-[#172c26] placeholder:text-[#7f928b] focus:border-[#174d3d] focus:outline-none"
                />

                <Button
                  type="button"
                  disabled={
                    sending ||
                    uploadingPhoto ||
                    (!composerText.trim() && pendingAttachments.length === 0)
                  }
                  onClick={() => void handleSubmitMessage()}
                  aria-label="Mesajı gönder"
                  className="h-10 shrink-0 gap-1.5 bg-[#174d3d] px-4 text-white hover:bg-[#1f624e]"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {sending ? 'Gönderiliyor…' : 'Gönder'}
                  </span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 border-t border-[#e0e6e1] bg-[#f3f7fa] px-4 py-3 text-xs text-[#2b5272]">
              <Lock className="h-3.5 w-3.5" />
              <span>
                Bu kanalda <strong>salt okunur (İzleyici)</strong> erişiminiz
                bulunuyor. Mesajları ve fotoğrafları takip edebilirsiniz.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Photo Lightbox Modal */}
      {lightboxPhoto ? (
        <dialog
          open
          aria-modal="true"
          aria-label="Fotoğraf önizleme"
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-h-none max-w-none items-center justify-center border-0 bg-black/75 p-4"
        >
          <div className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-white p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="truncate text-xs font-semibold text-[#172c26]">
                {lightboxPhoto.caption || 'Saha Fotoğrafı'} ·{' '}
                {formatAuditDate(lightboxPhoto.addedAt)}
              </span>
              <div className="flex items-center gap-2">
                {lightboxPhoto.driveUrl ? (
                  <a
                    href={lightboxPhoto.driveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#cde0d7] px-2.5 py-1 text-xs font-medium text-[#174d3d] hover:bg-[#eef7f4]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Drive’da Aç
                  </a>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label="Önizlemeyi kapat"
                  onClick={() => setLightboxPhoto(null)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            {/* oxlint-disable-next-line next/no-img-element */}
            <img
              src={lightboxPhoto.dataUrl}
              alt={lightboxPhoto.caption || 'Saha fotoğrafı'}
              className="max-h-[75vh] w-auto rounded-xl object-contain"
            />
          </div>
        </dialog>
      ) : null}

      {/* Quick Add Room Punch Modal */}
      {punchModalMsg ? (
        <dialog
          open
          aria-modal="true"
          aria-label="Mahal eksiğine ekle"
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-h-none max-w-none items-center justify-center border-0 bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#d6ded8] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-[#172c26]">
                Mesajı Mahal Eksiğine (Punch) Ekle
              </h4>
              <button
                type="button"
                aria-label="Kapat"
                onClick={() => setPunchModalMsg(null)}
                className="text-[#667a74] hover:text-[#172c26]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 rounded-lg bg-[#f6f8f6] p-2.5 text-xs text-[#3e524c]">
              “{punchModalMsg.body.slice(0, 180)}”
            </p>
            <div className="mt-3">
              <label
                htmlFor="quick-punch-room-select"
                className="block text-xs font-semibold text-[#233a33]"
              >
                Hedef Mahal
              </label>
              <select
                id="quick-punch-room-select"
                value={punchRoomCode}
                onChange={(e) => setPunchRoomCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 text-sm"
              >
                {projectContext.rooms.map((r: RoomHandover) => (
                  <option key={r.code} value={r.code}>
                    {r.code} — {r.name} ({r.floor})
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setPunchModalMsg(null)}
              >
                Vazgeç
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={punchBusy || !punchRoomCode}
                onClick={() => void handleSubmitQuickRoomPunch()}
                className="bg-[#174d3d] text-white hover:bg-[#1f624e]"
              >
                {punchBusy ? 'Ekleniyor…' : 'Mahale Ekle'}
              </Button>
            </div>
          </div>
        </dialog>
      ) : null}

      {/* Chat AI Triage & Human-in-the-Loop Approval Modal */}
      {triageOpen ? (
        <dialog
          open
          aria-modal="true"
          aria-label="Sohbetten AI İşleme Merkezi"
          className="fixed inset-0 z-50 m-0 flex h-full w-full max-h-none max-w-none items-center justify-center border-0 bg-black/55 p-3 sm:p-5"
        >
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#d6ded8] bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-[#e5eae6] bg-[#f7fbf9] px-5 py-3.5">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-[#172c26]">
                  <Sparkles className="h-4 w-4 text-[#174d3d]" />
                  Sohbetten Yapay Zeka İşleme Merkezi (Kanban · Mahal · Puantaj ·
                  İş Planı · Tedarik)
                </h3>
                <p className="text-xs text-[#546862]">
                  Konuşulan konuları toplayıp ön izlemeli onay ekranından
                  sisteme güvenle aktarın; işlenen mesajlar çift kayıt
                  açılmaması için işaretlenir.
                </p>
              </div>
              <button
                type="button"
                aria-label="AI işleme penceresini kapat"
                onClick={() => setTriageOpen(false)}
                className="rounded-lg p-1 text-[#637871] hover:bg-black/5 hover:text-[#172c26]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Step 1: Channel & Window Selection */}
              <div className="grid gap-4 md:grid-cols-2">
                <fieldset className="rounded-xl border border-[#dce4df] bg-[#fafcfa] p-3.5">
                  <legend className="px-1 text-xs font-semibold text-[#1e352e]">
                    Taranacak Sohbet Kanalları
                  </legend>
                  <div className="mt-1 space-y-1.5">
                    {readableChannels.map((ch) => {
                      const checked = triageChannelIds.includes(ch.id);
                      return (
                        <label
                          key={ch.id}
                          className="flex items-center justify-between gap-2 text-xs text-[#1f352e]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setTriageChannelIds((prev) =>
                                  e.target.checked
                                    ? Array.from(new Set([...prev, ch.id]))
                                    : prev.filter((id) => id !== ch.id),
                                );
                              }}
                              className="h-3.5 w-3.5 accent-[#174d3d]"
                            />
                            <span className="font-medium">{ch.name}</span>
                            <span className="font-mono text-[10px] text-[#6d807a]">
                              #{ch.slug}
                            </span>
                          </span>
                          {ch.isSensitiveInternal ? (
                            <span className="rounded bg-[#fdeeed] px-1.5 py-0.5 text-[10px] font-semibold text-[#9a2820]">
                              İç Gizli
                            </span>
                          ) : null}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="space-y-3 rounded-xl border border-[#dce4df] bg-[#fafcfa] p-3.5">
                  <div>
                    <label
                      htmlFor="triage-window-select"
                      className="block text-xs font-semibold text-[#1e352e]"
                    >
                      Zaman Aralığı
                    </label>
                    <select
                      id="triage-window-select"
                      value={triageWindow}
                      onChange={(e) =>
                        setTriageWindow(e.target.value as ChatTriageTimeWindow)
                      }
                      className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="today">Bugün Konuşulanlar</option>
                      <option value="last24h">Son 24 Saat</option>
                      <option value="unprocessed">
                        Tüm İşlenmemiş Mesajlar
                      </option>
                      <option value="last7d">Son 7 Gün</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[#314740]">
                    <input
                      type="checkbox"
                      checked={triageIncludeProcessed}
                      onChange={(e) =>
                        setTriageIncludeProcessed(e.target.checked)
                      }
                      className="h-3.5 w-3.5 accent-[#174d3d]"
                    />
                    Daha önce işlenen mesajları da dahil et
                  </label>
                  <div>
                    <label
                      htmlFor="triage-custom-note"
                      className="block text-xs font-semibold text-[#1e352e]"
                    >
                      Yönetici Özel Talimatı (Opsiyonel)
                    </label>
                    <input
                      id="triage-custom-note"
                      type="text"
                      value={triageInstruction}
                      onChange={(e) => setTriageInstruction(e.target.value)}
                      placeholder="Örn. Bugün konuşulanları al, Kanban ve mahallere işle"
                      className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <p className="text-xs font-medium text-[#174d3d]">
                    Seçili aralıkta eşleşen mesaj:{' '}
                    <strong>{triageFilteredMessages.length} adet</strong>
                  </p>
                </div>
              </div>

              {/* Sensitive Internal Channel Warning */}
              {triageHasSensitive ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#e39c95] bg-[#fdf0ef] px-4 py-3 text-xs text-[#8a231c]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong>İç Gizli Kanal Dahil Edildi:</strong>{' '}
                    Yönetim/İcra kanalındaki mesajlar taramaya alındı. AI’ya iç
                    yorumları temizleme talimatı eklendi; yine de onaylamadan
                    önce dış ekibe/alt yükleniciye görünecek Kanban ve mahal
                    metinlerini kontrol edin.
                  </div>
                </div>
              ) : null}

              {/* Action Buttons: Live AI OR Manual Zero-Cost Copy/Paste */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d2e2da] bg-[#f4faf7] p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {liveAiReady ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        triageLoading || triageFilteredMessages.length === 0
                      }
                      onClick={() => void handleRunLiveAiTriage()}
                      className="gap-1.5 bg-[#174d3d] text-white hover:bg-[#1f624e]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {triageLoading
                        ? 'AI Analiz Ediyor…'
                        : 'Canlı AI ile Analiz Et'}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setTriageOpen(false);
                        onOpenAiSettings();
                      }}
                      className="gap-1.5 border-[#174d3d]/40 bg-white text-[#174d3d]"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Canlı AI Anahtarı Bağla
                    </Button>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={triageFilteredMessages.length === 0}
                    onClick={() => void handleCopyTriagePrompt()}
                    className="gap-1.5 bg-white text-[#1d4d3e]"
                  >
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    {copiedPrompt
                      ? 'Prompt Panoya Kopyalandı!'
                      : 'AI Promptunu Kopyala (Sıfır Maliyet)'}
                  </Button>
                </div>
                {triageProgress ? (
                  <span className="text-xs font-medium text-[#174d3d]">
                    {triageProgress}
                  </span>
                ) : null}
              </div>

              {/* Manual JSON Paste Box (Always available for Phase 1 zero-cost flow) */}
              {!triagePlan ? (
                <div className="space-y-2 rounded-xl border border-[#dfe5e0] bg-white p-3.5">
                  <label
                    htmlFor="triage-manual-json"
                    className="block text-xs font-semibold text-[#1e352e]"
                  >
                    Harici AI JSON Çıktısını Yapıştır (Gemini / ChatGPT /
                    Claude’dan Dönen Yanıt)
                  </label>
                  <textarea
                    id="triage-manual-json"
                    rows={5}
                    value={manualJsonInput}
                    onChange={(e) => setManualJsonInput(e.target.value)}
                    placeholder='{"schemaVersion": "santiye-ai-master-v1", "updates": { "newKanbanItems": [...], "roomUpdates": [...], "manpowerEntries": [...] }}'
                    className="w-full rounded-lg border border-[#c9d6cf] bg-[#fbfcfa] p-2.5 font-mono text-xs text-[#172c26]"
                  />
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!manualJsonInput.trim()}
                      onClick={handleParseManualTriageJson}
                      className="border-[#174d3d]/40 text-[#174d3d]"
                    >
                      JSON Ön İzlemesini Oluştur
                    </Button>
                  </div>
                </div>
              ) : null}

              {triageError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-[#e5a8a3] bg-[#fdf0ef] px-4 py-2.5 text-xs text-[#8a231c]"
                >
                  {triageError}
                </div>
              ) : null}

              {/* Human-in-the-Loop Diff Preview & Selective Approval */}
              {triagePlan ? (
                <div className="space-y-3 rounded-2xl border-2 border-[#174d3d]/35 bg-[#f7fbf9] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#174d3d]">
                      İnsan Onaylı Değişiklik Ön İzlemesi
                    </h4>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setTriagePlan(null)}
                      className="h-7 text-xs text-[#556b64]"
                    >
                      Ön İzlemeyi Sıfırla
                    </Button>
                  </div>

                  {triagePlan.warnings.length > 0 ? (
                    <div className="rounded-lg border border-[#e5c37a] bg-[#fff9ea] p-2.5 text-xs text-[#7c5210]">
                      {triagePlan.warnings.map((w, i) => (
                        <div key={i}>• {w}</div>
                      ))}
                    </div>
                  ) : null}

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        {
                          key: 'newKanbanItems',
                          label: 'Yeni Kanban Kartları',
                          count: triagePlan.newKanbanItems.length,
                          preview: triagePlan.newKanbanItems
                            .slice(0, 3)
                            .map((i) => `${i.code}: ${i.subject}`),
                        },
                        {
                          key: 'kanbanUpdates',
                          label: 'Kanban Güncellemeleri',
                          count: triagePlan.kanbanUpdates.length,
                          preview: triagePlan.kanbanUpdates
                            .slice(0, 3)
                            .map((u) => `${u.code}: ${u.changes.join(' · ')}`),
                        },
                        {
                          key: 'rooms',
                          label: 'Mahal QA/QC Güncellemeleri',
                          count: triagePlan.roomUpdates.length,
                          preview: triagePlan.roomUpdates
                            .slice(0, 3)
                            .map((r) => `${r.code}: ${r.changes.join(' · ')}`),
                        },
                        {
                          key: 'manpower',
                          label: 'Günlük Puantaj Kayıtları',
                          count: triagePlan.manpowerEntries.length,
                          preview: triagePlan.manpowerEntries
                            .slice(0, 3)
                            .map(
                              (m) =>
                                `${m.date} · Toplam ${totalHeadcount(m)} kişi`,
                            ),
                        },
                        {
                          key: 'tasks',
                          label: 'Ana İş Planı Güncellemeleri',
                          count: triagePlan.taskUpdates.length,
                          preview: triagePlan.taskUpdates
                            .slice(0, 3)
                            .map((t) => `${t.code}: ${t.changes.join(' · ')}`),
                        },
                        {
                          key: 'procurement',
                          label: 'Tedarik & İhale',
                          count:
                            triagePlan.procurementUpdates.length +
                            triagePlan.newProcurementPackages.length,
                          preview: [
                            ...triagePlan.procurementUpdates.map(
                              (p) => `${p.code}: ${p.changes.join(' · ')}`,
                            ),
                            ...triagePlan.newProcurementPackages.map(
                              (p) => `Yeni ${p.code}: ${p.title}`,
                            ),
                          ].slice(0, 3),
                        },
                        {
                          key: 'documents',
                          label: 'Belge Revizyonları',
                          count: triagePlan.documentUpdates.length,
                          preview: triagePlan.documentUpdates
                            .slice(0, 3)
                            .map((d) => `${d.code}: ${d.changes.join(' · ')}`),
                        },
                        {
                          key: 'weeklyReport',
                          label: 'Saha Raporu Özeti',
                          count: triagePlan.weeklyReport ? 1 : 0,
                          preview: triagePlan.weeklyReport
                            ? [
                                `${triagePlan.weeklyReport.code} (${triagePlan.weeklyReport.periodStart} – ${triagePlan.weeklyReport.periodEnd})`,
                              ]
                            : [],
                        },
                      ] as Array<{
                        key: keyof AiMasterSelection;
                        label: string;
                        count: number;
                        preview: string[];
                      }>
                    )
                      .filter((item) => item.count > 0)
                      .map((item) => (
                        <label
                          key={item.key}
                          htmlFor={`triage-sel-${item.key}`}
                          aria-label={`${item.label} (${item.count})`}
                          className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#cfe1d8] bg-white p-3 text-xs"
                        >
                          <input
                            id={`triage-sel-${item.key}`}
                            type="checkbox"
                            checked={applySelection[item.key]}
                            onChange={(e) =>
                              setApplySelection((prev) => ({
                                ...prev,
                                [item.key]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 h-4 w-4 accent-[#174d3d]"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-[#172c26]">
                              {item.label} ({item.count})
                            </div>
                            <ul className="mt-1 space-y-0.5 text-[11px] text-[#50665f]">
                              {item.preview.map((line, i) => (
                                <li key={i} className="truncate">
                                  • {line}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </label>
                      ))}
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setTriageOpen(false)}
                    >
                      Vazgeç
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={triageLoading}
                      onClick={() => void handleCommitTriagePlan()}
                      className="gap-1.5 bg-[#174d3d] text-white hover:bg-[#1f624e]"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {triageLoading
                        ? 'Uygulanıyor…'
                        : 'Onayla & Sisteme İşle'}
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </dialog>
      ) : null}
    </div>
  );
}
