import { formatArchiveDateStamp } from './drive-folders.ts';
import type { AccessLevel, ModulePermissionLevel } from './permissions.ts';
import type { FieldPhotoAttachment } from './room-handover.ts';
import { totalHeadcount, type DailyManpowerEntry } from './site-ops.ts';

export type ChatChannelKind = 'standard' | 'broadcast' | 'manpower';

export type ChatChannelIcon =
  | 'hard-hat'
  | 'compass'
  | 'shield'
  | 'truck'
  | 'megaphone'
  | 'users'
  | 'message-square';

export type ChatChannel = {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: ChatChannelIcon;
  kind: ChatChannelKind;
  sortOrder: number;
  readProfileIds: string[];
  writeProfileIds: string[];
  extraMemberEmails: string[];
  aiTriageEnabled: boolean;
  isSensitiveInternal: boolean;
  isArchived: boolean;
  createdAt?: string;
};

export type ChatEntityRefType =
  | 'room'
  | 'kanban'
  | 'task'
  | 'procurement'
  | 'document'
  | 'manpower'
  | 'report';

export type ChatEntityRef = {
  type: ChatEntityRefType;
  code: string;
  label?: string;
};

export type ChatMessageType =
  | 'text'
  | 'broadcast'
  | 'ai_answer'
  | 'system_ai_receipt';

export type ChatMessageAiStatus =
  | 'unprocessed'
  | 'queued'
  | 'processed'
  | 'ignored';

export type ChatMessage = {
  id: string;
  channelId: string;
  parentMessageId: string | null;
  broadcastFromMessageId: string | null;
  authorEmail: string;
  authorName: string;
  authorRole: string;
  authorCompany: string;
  body: string;
  messageType: ChatMessageType;
  attachments: FieldPhotoAttachment[];
  entityRefs: ChatEntityRef[];
  parsedManpower: DailyManpowerEntry | null;
  aiStatus: ChatMessageAiStatus;
  aiRunId: string | null;
  aiAppliedRefs: ChatEntityRef[];
  createdAt: string;
  editedAt?: string | null;
  deletedAt?: string | null;
  /** v1.8.0: Önceki metin sürümleri (en eski → en yeni). Sunucu tetikleyicisi doldurur. */
  editHistory?: ChatMessageEditHistoryEntry[];
  deletedByEmail?: string | null;
};

export type ChatMessageEditHistoryEntry = {
  body: string;
  replacedAt: string;
  editedBy: string;
};

export type ChatReadCursorMap = Record<string, string>; // channelId -> ISO timestamp

export type AiTriageTriggerMode =
  | 'manual_export'
  | 'on_demand_ai'
  | 'scheduled_evening';

export type AiTriageRunStatus =
  | 'draft'
  | 'approved'
  | 'partially_applied'
  | 'applied'
  | 'rejected';

export type AiTriageRunRecord = {
  id: string;
  triggeredByEmail: string;
  triggeredByName: string;
  triggerMode: AiTriageTriggerMode;
  channelIds: string[];
  channelNames: string[];
  windowStart: string | null;
  windowEnd: string | null;
  messageCount: number;
  sourceMessageIds: string[];
  provider: string;
  modelName: string;
  status: AiTriageRunStatus;
  appliedSummary: string;
  appliedRefs: ChatEntityRef[];
  createdAt: string;
  appliedAt: string | null;
};

export const DEFAULT_CHAT_CHANNELS: readonly Omit<ChatChannel, 'id'>[] = [
  {
    slug: 'duyurular',
    name: 'Genel Duyurular',
    description:
      'Buraya yazılan duyurular diğer tüm aktif sohbet gruplarına otomatik olarak iletilir.',
    icon: 'megaphone',
    kind: 'broadcast',
    sortOrder: 10,
    readProfileIds: ['admin', 'editor', 'subcontractor', 'viewer'],
    writeProfileIds: ['admin', 'editor'],
    extraMemberEmails: [],
    aiTriageEnabled: true,
    isSensitiveInternal: false,
    isArchived: false,
  },
  {
    slug: 'koordinasyon',
    name: 'Saha Koordinasyon',
    description:
      'Günlük şantiye akışı, imalat çakışmaları, mahal/Kanban takibi ve saha fotoğrafları.',
    icon: 'hard-hat',
    kind: 'standard',
    sortOrder: 20,
    readProfileIds: ['admin', 'editor', 'subcontractor', 'viewer'],
    writeProfileIds: ['admin', 'editor', 'subcontractor'],
    extraMemberEmails: [],
    aiTriageEnabled: true,
    isSensitiveInternal: false,
    isArchived: false,
  },
  {
    slug: 'proje-mudurleri',
    name: 'Proje Müdürleri & Teknik Ofis',
    description:
      'Mühendislik kararları, pafta revizyonları ve şantiye şefleri arası teknik koordinasyon.',
    icon: 'compass',
    kind: 'standard',
    sortOrder: 30,
    readProfileIds: ['admin', 'editor'],
    writeProfileIds: ['admin', 'editor'],
    extraMemberEmails: [],
    aiTriageEnabled: true,
    isSensitiveInternal: false,
    isArchived: false,
  },
  {
    slug: 'yonetim',
    name: 'Yönetim & İcra',
    description:
      'Bütçe, kritik gecikme, işveren kararları ve taşeron değerlendirmeleri (iç gizli kanal).',
    icon: 'shield',
    kind: 'standard',
    sortOrder: 40,
    readProfileIds: ['admin'],
    writeProfileIds: ['admin'],
    extraMemberEmails: [],
    aiTriageEnabled: false,
    isSensitiveInternal: true,
    isArchived: false,
  },
  {
    slug: 'alt-yuklenici-tedarik',
    name: 'Alt Yüklenici & Tedarik',
    description:
      'Taşeron firmalar, malzeme sevkiyatı, uzun terminli siparişler ve saha teslimat hattı.',
    icon: 'truck',
    kind: 'standard',
    sortOrder: 50,
    readProfileIds: ['admin', 'editor', 'subcontractor', 'viewer'],
    writeProfileIds: ['admin', 'editor', 'subcontractor'],
    extraMemberEmails: [],
    aiTriageEnabled: true,
    isSensitiveInternal: false,
    isArchived: false,
  },
  {
    slug: 'puantaj',
    name: 'Günlük Puantaj',
    description:
      'Kopyalanan günlük WhatsApp/Excel puantaj metinlerini otomatik algılar ve tek tıkla puantaj tablosuna işler.',
    icon: 'users',
    kind: 'manpower',
    sortOrder: 60,
    readProfileIds: ['admin', 'editor', 'subcontractor', 'viewer'],
    writeProfileIds: ['admin', 'editor', 'subcontractor'],
    extraMemberEmails: [],
    aiTriageEnabled: true,
    isSensitiveInternal: false,
    isArchived: false,
  },
];

export function buildDefaultChatChannels(): ChatChannel[] {
  return DEFAULT_CHAT_CHANNELS.map((ch) => ({
    ...ch,
    id: `local-channel-${ch.slug}`,
    readProfileIds: [...ch.readProfileIds],
    writeProfileIds: [...ch.writeProfileIds],
    extraMemberEmails: [...ch.extraMemberEmails],
  }));
}

export function slugifyChatChannel(name: string): string {
  const trMap: Record<string, string> = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
  };
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[çğıİöşü]/g, (ch) => trMap[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || `kanal-${Date.now().toString(36).slice(-4)}`;
}

export function createLocalChatId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export type ChatActorAccess = {
  email: string;
  isAdmin: boolean;
  accessLevel: AccessLevel;
  permissionProfileId: string;
  chatModuleLevel: ModulePermissionLevel;
  /** v1.8.0: Yönetici veya Proje Müdürü — mesajları süresiz düzenleyip silebilir. */
  isModerator?: boolean;
};

// ---------------------------------------------------------------------
// v1.8.0 · Mesaj düzenleme / silme süre pencereleri
// Sunucu (PostgreSQL tetikleyicisi) aynı kuralları +3 sn ağ toleransıyla zorlar.
// ---------------------------------------------------------------------

/** Yazan kişi mesajını yalnızca ilk 15 saniye içinde silebilir. */
export const CHAT_DELETE_WINDOW_MS = 15_000;
/** Yazan kişi mesajını yalnızca ilk 1 dakika içinde düzenleyebilir. */
export const CHAT_EDIT_WINDOW_MS = 60_000;

export type ChatMessageActionPolicy = {
  canEdit: boolean;
  canDelete: boolean;
  /** Yazan için kalan süre (ms); moderatör için null = süresiz. */
  editRemainingMs: number | null;
  deleteRemainingMs: number | null;
  isModeratorAction: boolean;
};

export function isChatModeratorActor(actor: ChatActorAccess): boolean {
  return Boolean(actor.isAdmin || actor.accessLevel === 'admin' || actor.isModerator);
}

export function getChatMessageActionPolicy(
  msg: ChatMessage,
  actor: ChatActorAccess,
  nowMs: number,
): ChatMessageActionPolicy {
  const none: ChatMessageActionPolicy = {
    canEdit: false,
    canDelete: false,
    editRemainingMs: null,
    deleteRemainingMs: null,
    isModeratorAction: false,
  };
  if (msg.deletedAt) return none;
  if (msg.messageType !== 'text' || msg.broadcastFromMessageId) return none;

  const email = actor.email.trim().toLowerCase();
  const isAuthor = Boolean(email) && msg.authorEmail.trim().toLowerCase() === email;

  if (isChatModeratorActor(actor)) {
    return {
      canEdit: true,
      canDelete: true,
      editRemainingMs: null,
      deleteRemainingMs: null,
      isModeratorAction: !isAuthor,
    };
  }
  if (!isAuthor || actor.chatModuleLevel !== 'edit') return none;

  const createdMs = Date.parse(msg.createdAt);
  if (!Number.isFinite(createdMs)) return none;
  const ageMs = Math.max(0, nowMs - createdMs);
  const editRemainingMs = Math.max(0, CHAT_EDIT_WINDOW_MS - ageMs);
  const deleteRemainingMs = Math.max(0, CHAT_DELETE_WINDOW_MS - ageMs);
  return {
    canEdit: editRemainingMs > 0,
    canDelete: deleteRemainingMs > 0,
    editRemainingMs,
    deleteRemainingMs,
    isModeratorAction: false,
  };
}

/** Yerel/demo modu: metni günceller, önceki sürümü geçmişe ekler ve #duyurular kopyalarını eşitler. */
export function applyChatMessageEdit(
  messages: ChatMessage[],
  messageId: string,
  nextBody: string,
  editorEmail: string,
  nowIso: string,
): ChatMessage[] {
  const source = messages.find((m) => m.id === messageId);
  if (!source || source.deletedAt) return messages;
  const body = nextBody.trim();
  if (!body || body === source.body) return messages;
  return messages.map((m) => {
    if (m.id === messageId) {
      return {
        ...m,
        body,
        editedAt: nowIso,
        editHistory: [
          ...(m.editHistory ?? []),
          { body: m.body, replacedAt: nowIso, editedBy: editorEmail.trim().toLowerCase() },
        ],
      };
    }
    if (m.broadcastFromMessageId === messageId) {
      return { ...m, body, editedAt: nowIso };
    }
    return m;
  });
}

/** Yerel/demo modu: soft-delete (satır korunur) ve #duyurular kopyalarını da gizler. */
export function applyChatMessageSoftDelete(
  messages: ChatMessage[],
  messageId: string,
  deleterEmail: string,
  nowIso: string,
): ChatMessage[] {
  const cleanEmail = deleterEmail.trim().toLowerCase();
  return messages.map((m) =>
    (m.id === messageId || m.broadcastFromMessageId === messageId) && !m.deletedAt
      ? { ...m, deletedAt: nowIso, deletedByEmail: cleanEmail }
      : m,
  );
}

export function formatChatCountdown(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  if (totalSec >= 60) {
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return sec > 0 ? `${min} dk ${sec} sn` : `${min} dk`;
  }
  return `${totalSec} sn`;
}

export function canActorReadChatChannel(
  channel: ChatChannel,
  actor: ChatActorAccess,
): boolean {
  if (channel.isArchived) return false;
  if (actor.chatModuleLevel === 'none') return false;
  if (actor.isAdmin || actor.accessLevel === 'admin') return true;
  const email = actor.email.trim().toLowerCase();
  if (
    email &&
    channel.extraMemberEmails.some((e) => e.trim().toLowerCase() === email)
  ) {
    return true;
  }
  const ids = new Set(channel.readProfileIds);
  return ids.has(actor.permissionProfileId) || ids.has(actor.accessLevel);
}

export function canActorWriteChatChannel(
  channel: ChatChannel,
  actor: ChatActorAccess,
): boolean {
  if (channel.isArchived) return false;
  if (actor.chatModuleLevel !== 'edit') return false;
  if (actor.accessLevel === 'viewer' && !actor.isAdmin) return false;
  if (actor.isAdmin || actor.accessLevel === 'admin') return true;
  const email = actor.email.trim().toLowerCase();
  if (
    email &&
    channel.extraMemberEmails.some((e) => e.trim().toLowerCase() === email)
  ) {
    return true;
  }
  const ids = new Set(channel.writeProfileIds);
  return ids.has(actor.permissionProfileId) || ids.has(actor.accessLevel);
}

/**
 * Extracts explicit `#ROOM`, `#KBN-001`, `#TASK` references from freeform chat text
 * by matching against known project codes (case-insensitive).
 */
export function extractChatEntityRefs(
  body: string,
  catalog: {
    roomCodes: string[];
    kanbanCodes: string[];
    taskCodes: string[];
    procurementCodes?: string[];
    documentCodes?: string[];
  },
): ChatEntityRef[] {
  if (!body.trim()) return [];
  const refs: ChatEntityRef[] = [];
  const seen = new Set<string>();
  const upper = body.toUpperCase();

  const tryMatchCodes = (
    codes: string[] | undefined,
    type: ChatEntityRefType,
  ) => {
    if (!codes?.length) return;
    for (const rawCode of codes) {
      const code = rawCode.trim();
      if (!code || code.length < 2) continue;
      const key = `${type}:${code.toUpperCase()}`;
      if (seen.has(key)) continue;
      const escaped = code
        .toUpperCase()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp(`(?:^|[\\s#([,:;/-])${escaped}(?:$|[\\s)\\],.;:!?])`);
      if (pattern.test(upper)) {
        seen.add(key);
        refs.push({ type, code });
      }
    }
  };

  tryMatchCodes(catalog.kanbanCodes, 'kanban');
  tryMatchCodes(catalog.roomCodes, 'room');
  tryMatchCodes(catalog.procurementCodes, 'procurement');
  tryMatchCodes(catalog.documentCodes, 'document');
  tryMatchCodes(catalog.taskCodes, 'task');

  return refs.slice(0, 12);
}

function normalizeTrSearch(text: string): string {
  return text
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/\u0307/g, '')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

function extractDateFromManpowerText(
  text: string,
  referenceDateIso?: string,
): string {
  // YYYY-MM-DD
  const isoMatch = /\b(20\d{2})[-./](\d{1,2})[-./](\d{1,2})\b/.exec(text);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const mm = m.padStart(2, '0');
    const dd = d.padStart(2, '0');
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${y}-${mm}-${dd}`;
    }
  }
  // DD.MM.YYYY or DD/MM/YYYY
  const trMatch = /\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/.exec(text);
  if (trMatch) {
    const [, d, m, y] = trMatch;
    const mm = m.padStart(2, '0');
    const dd = d.padStart(2, '0');
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${y}-${mm}-${dd}`;
    }
  }
  const baseDate = formatArchiveDateStamp(referenceDateIso);
  const norm = normalizeTrSearch(text);
  if (/\bdun\b/.test(norm)) {
    const dt = new Date(`${baseDate}T12:00:00Z`);
    dt.setUTCDate(dt.getUTCDate() - 1);
    return dt.toISOString().slice(0, 10);
  }
  return baseDate;
}

const TRADE_RULES: Array<{
  key: keyof DailyManpowerEntry['trades'];
  keywords: string[];
}> = [
  {
    key: 'seramikSap',
    keywords: [
      'seramik',
      'sap',
      'fayans',
      'mermer',
      'granit',
      'epoksi',
      'zemin kaplama',
      'kaplama',
    ],
  },
  {
    key: 'mekanikHvac',
    keywords: [
      'mekanik',
      'hvac',
      'tesisat',
      'havalandirma',
      'yangin',
      'sprinkler',
      'sihhi',
      'klima',
      'dogalgaz',
      'buhar',
    ],
  },
  {
    key: 'elektrik',
    keywords: [
      'elektrik',
      'zayif akim',
      'pano',
      'kablo',
      'aydinlatma',
      'otomasyon',
      'tava',
    ],
  },
  {
    key: 'sogukOda',
    keywords: [
      'soguk oda',
      'sogutma',
      'sandvic',
      'panel',
      'izolasyon',
      'yalitim',
      'firin',
      'ekipman',
      'hijyenik',
    ],
  },
  {
    key: 'isgYonetim',
    keywords: [
      'isg',
      'yonetim',
      'teknik ofis',
      'muhendis',
      'santiye sefi',
      'sefi',
      'formen',
      'guvenlik',
      'idari',
      'kontrol',
    ],
  },
  {
    key: 'kabaInce',
    keywords: [
      'kaba',
      'ince',
      'siva',
      'alci',
      'alcipan',
      'boya',
      'duvar',
      'demir',
      'kalip',
      'beton',
      'celik',
      'cati',
      'cephe',
      'dograma',
      'kapi',
      'insaat',
    ],
  },
];

/**
 * Deterministically parses pasted Turkish WhatsApp / Excel daily manpower text
 * into a structured DailyManpowerEntry ready for 1-click import into `manpower_log`.
 * Returns `null` when the message does not contain recognizable manpower headcount data.
 */
export function parseManpowerFromChatText(
  text: string,
  referenceDateIso?: string,
): DailyManpowerEntry | null {
  const raw = text.trim();
  if (!raw || raw.length < 6) return null;

  const trades: DailyManpowerEntry['trades'] = {
    kabaInce: 0,
    seramikSap: 0,
    mekanikHvac: 0,
    elektrik: 0,
    sogukOda: 0,
    isgYonetim: 0,
  };

  let matchedBucketCount = 0;
  let hseScore = 88;
  let weather = '18°C · Açık';

  // Weather detection
  const tempMatch = /(-?\d{1,2})\s*°?\s*c\b/i.exec(raw);
  const normFull = normalizeTrSearch(raw);
  let sky = '';
  if (/yagmur|saganak/.test(normFull)) sky = 'Yağmurlu';
  else if (/karli|kar yag/.test(normFull)) sky = 'Karlı';
  else if (/parcali\s*bulut/.test(normFull)) sky = 'Parçalı Bulutlu';
  else if (/bulut|kapali/.test(normFull)) sky = 'Bulutlu';
  else if (/ruzgar/.test(normFull)) sky = 'Rüzgarlı';
  else if (/gunes|acik/.test(normFull)) sky = 'Açık';
  if (tempMatch && sky) {
    weather = `${tempMatch[1]}°C · ${sky}`;
  } else if (tempMatch) {
    weather = `${tempMatch[1]}°C · Şantiye`;
  } else if (sky) {
    weather = sky;
  }

  // HSE / İSG score detection (e.g. "İSG skoru: 92", "İSG %94", "HSE: 88")
  const hseMatch =
    /(?:isg\s*(?:skoru|puani|puan)?|hse(?:\s*score)?)\s*[:=-]?\s*%?\s*(\d{2,3})\s*%?/i.exec(
      normFull,
    );
  if (hseMatch) {
    const val = Number(hseMatch[1]);
    if (val >= 40 && val <= 100) {
      hseScore = val;
    }
  }

  // Split by newlines, commas, semicolons, or pipes
  const segments = raw
    .split(/[\n\r;,|]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const seg of segments) {
    const segNorm = normalizeTrSearch(seg);
    // Skip pure total / date / weather / hse score lines
    if (
      /^(?:toplam|genel\s*toplam|total)\b/.test(segNorm) ||
      /^(?:tarih|hava|hava\s*durumu|not|aciklama)\b/.test(segNorm) ||
      /(?:isg\s*(?:skoru|puani|puan)|hse\s*score)/.test(segNorm)
    ) {
      continue;
    }

    // Remove dates & temperatures from segment before extracting headcount
    const cleanedSeg = segNorm
      .replace(/\b20\d{2}[-./]\d{1,2}[-./]\d{1,2}\b/g, ' ')
      .replace(/\b\d{1,2}[./-]\d{1,2}[./-]20\d{2}\b/g, ' ')
      .replace(/-?\d{1,2}\s*°?\s*c\b/g, ' ');

    // Match number near trade label (either "Mekanik: 8", "Mekanik 8 kişi", "8 mekanik", or Excel tab "Mekanik\t8")
    const numMatch =
      /(?:[:=\-\t]\s*|\s)(\d{1,3})(?:\s*(?:kisi|personel|usta|isci|ekip|calisan|adet))?(?:\s|$)/.exec(
        cleanedSeg,
      ) ?? /^(\d{1,3})\s+(?:kisi\s+)?[a-z]/.exec(cleanedSeg);
    if (!numMatch) continue;
    const count = Number(numMatch[1]);
    if (!Number.isFinite(count) || count <= 0 || count > 500) continue;

    // Special guard: if line says "isg 90" without "kisi/personel" and >= 50, treat as HSE score not 90 HSE staff
    if (
      /\bisg\b/.test(cleanedSeg) &&
      !/kisi|personel|ekip|uzman|yonetim|ofis|muhendis/.test(cleanedSeg) &&
      count >= 50
    ) {
      if (count <= 100) hseScore = count;
      continue;
    }

    for (const rule of TRADE_RULES) {
      if (rule.keywords.some((kw) => cleanedSeg.includes(kw))) {
        trades[rule.key] += count;
        matchedBucketCount += 1;
        break;
      }
    }
  }

  const entry: DailyManpowerEntry = {
    date: extractDateFromManpowerText(raw, referenceDateIso),
    weather,
    hseScore,
    trades,
    note: raw
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 220),
  };

  if (matchedBucketCount === 0 || totalHeadcount(entry) <= 0) {
    return null;
  }

  return entry;
}

export function buildBroadcastMirrorMessage(
  source: ChatMessage,
  targetChannelId: string,
): ChatMessage {
  return {
    id: `bcast-${source.id}-${targetChannelId}`,
    channelId: targetChannelId,
    parentMessageId: null,
    broadcastFromMessageId: source.id,
    authorEmail: source.authorEmail,
    authorName: source.authorName,
    authorRole: source.authorRole,
    authorCompany: source.authorCompany,
    body: source.body,
    messageType: 'broadcast',
    attachments: source.attachments,
    entityRefs: source.entityRefs,
    parsedManpower: null,
    aiStatus: 'ignored',
    aiRunId: null,
    aiAppliedRefs: [],
    createdAt: source.createdAt,
  };
}

export function createDemoChatState(projectCode = 'PROJE-001'): {
  channels: ChatChannel[];
  messages: ChatMessage[];
  runs: AiTriageRunRecord[];
} {
  const channels = buildDefaultChatChannels();
  const bySlug = new Map(channels.map((ch) => [ch.slug, ch.id]));
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  const announceId = 'demo-msg-announce-1';
  const announceMsg: ChatMessage = {
    id: announceId,
    channelId: bySlug.get('duyurular')!,
    parentMessageId: null,
    broadcastFromMessageId: null,
    authorEmail: 'yonetici@ornekproje.local',
    authorName: 'Proje Yöneticisi',
    authorRole: 'Proje Müdürü',
    authorCompany: 'Ana Yüklenici',
    body: `${projectCode} haftalık saha koordinasyon toplantısı yarın 09:00'da şantiye ofisinde yapılacaktır. Tüm taşeron ekiplerin günlük puantajlarını #puantaj kanalına 17:30'a kadar bırakması rica olunur.`,
    messageType: 'text',
    attachments: [],
    entityRefs: [],
    parsedManpower: null,
    aiStatus: 'unprocessed',
    aiRunId: null,
    aiAppliedRefs: [],
    createdAt: hoursAgo(6),
  };

  const puantajBody = [
    `${formatArchiveDateStamp()} Günlük Puantaj`,
    'Kaba & İnce: 11 kişi',
    'Seramik & Şap: 6 kişi',
    'Mekanik & HVAC: 7 kişi',
    'Elektrik: 5 kişi',
    'Soğuk Oda / Panel: 3 kişi',
    'İSG & Yönetim: 3 kişi',
    'Hava: 19°C Açık · İSG Skoru: 91',
  ].join('\n');

  const messages: ChatMessage[] = [
    announceMsg,
    ...channels
      .filter((ch) => ch.slug !== 'duyurular')
      .map((ch) => buildBroadcastMirrorMessage(announceMsg, ch.id)),
    {
      id: 'demo-msg-koord-1',
      channelId: bySlug.get('koordinasyon')!,
      parentMessageId: null,
      broadcastFromMessageId: null,
      authorEmail: 'mekanik@ornekproje.local',
      authorName: 'Mekanik Şefi',
      authorRole: 'Mekanik & HVAC',
      authorCompany: 'Alfa Mekanik',
      body: 'Zemin kat koridor asma tavan üstünde havalandırma kanalı ile elektrik tavası çakışması tespit edildi. #KBN-001 maddesinde revizyon kotu teyit edilmeden kapatma yapılmamalı.',
      messageType: 'text',
      attachments: [],
      entityRefs: [{ type: 'kanban', code: 'KBN-001' }],
      parsedManpower: null,
      aiStatus: 'unprocessed',
      aiRunId: null,
      aiAppliedRefs: [],
      createdAt: hoursAgo(4),
    },
    {
      id: 'demo-msg-koord-2',
      channelId: bySlug.get('koordinasyon')!,
      parentMessageId: null,
      broadcastFromMessageId: null,
      authorEmail: 'saha@ornekproje.local',
      authorName: 'Saha Mühendisi',
      authorRole: 'İnşaat / Saha',
      authorCompany: 'Ana Yüklenici',
      body: 'Zemin kat ıslak hacimde su yalıtımı sızdırmazlık testi 24 saati doldurdu, sızıntı yok. Yarın şap ekibi girebilir; yalnızca kuzey duvar derz köşesinde rötuş eksiği açılmalı.',
      messageType: 'text',
      attachments: [],
      entityRefs: [],
      parsedManpower: null,
      aiStatus: 'unprocessed',
      aiRunId: null,
      aiAppliedRefs: [],
      createdAt: hoursAgo(2.5),
    },
    {
      id: 'demo-msg-pm-1',
      channelId: bySlug.get('proje-mudurleri')!,
      parentMessageId: null,
      broadcastFromMessageId: null,
      authorEmail: 'teknikofis@ornekproje.local',
      authorName: 'Teknik Ofis Şefi',
      authorRole: 'Teknik Ofis',
      authorCompany: 'Ana Yüklenici',
      body: 'Rev-04 tavan koordinasyon paftası paftalar bölümüne yüklendi. Mekanik kanal 6 cm yukarı alınarak kot sorunu çözüldü; saha ekipleri yeni paftadan devam edecek.',
      messageType: 'text',
      attachments: [],
      entityRefs: [],
      parsedManpower: null,
      aiStatus: 'unprocessed',
      aiRunId: null,
      aiAppliedRefs: [],
      createdAt: hoursAgo(3),
    },
    {
      id: 'demo-msg-yonetim-1',
      channelId: bySlug.get('yonetim')!,
      parentMessageId: null,
      broadcastFromMessageId: null,
      authorEmail: 'yonetici@ornekproje.local',
      authorName: 'Proje Yöneticisi',
      authorRole: 'Proje Müdürü',
      authorCompany: 'Ana Yüklenici',
      body: 'İç not: Soğutma grubu tedarikçisinin termin taahhüdü cuma günü yazılı alınacak; gecikme olursa alternatif teklif devreye alınır.',
      messageType: 'text',
      attachments: [],
      entityRefs: [],
      parsedManpower: null,
      aiStatus: 'unprocessed',
      aiRunId: null,
      aiAppliedRefs: [],
      createdAt: hoursAgo(2),
    },
    {
      id: 'demo-msg-sub-1',
      channelId: bySlug.get('alt-yuklenici-tedarik')!,
      parentMessageId: null,
      broadcastFromMessageId: null,
      authorEmail: 'taseron@ornekproje.local',
      authorName: 'Elektrik Taşeron Şefi',
      authorRole: 'Alt Yüklenici',
      authorCompany: 'Beta Elektrik',
      body: 'Ana dağıtım panosu fabrika testleri tamamlandı, sevkiyat perşembe 10:00 olarak planlandı. Vinç indirme alanı hazırlığını teyit edebilir miyiz?',
      messageType: 'text',
      attachments: [],
      entityRefs: [],
      parsedManpower: null,
      aiStatus: 'unprocessed',
      aiRunId: null,
      aiAppliedRefs: [],
      createdAt: hoursAgo(1.5),
    },
    {
      id: 'demo-msg-puantaj-1',
      channelId: bySlug.get('puantaj')!,
      parentMessageId: null,
      broadcastFromMessageId: null,
      authorEmail: 'saha@ornekproje.local',
      authorName: 'Saha Mühendisi',
      authorRole: 'İnşaat / Saha',
      authorCompany: 'Ana Yüklenici',
      body: puantajBody,
      messageType: 'text',
      attachments: [],
      entityRefs: [],
      parsedManpower: parseManpowerFromChatText(puantajBody),
      aiStatus: 'unprocessed',
      aiRunId: null,
      aiAppliedRefs: [],
      createdAt: hoursAgo(1),
    },
  ];

  return { channels, messages, runs: [] };
}

const LOCAL_CHAT_CHANNELS_KEY = 'santiye_chat_channels_v1';
const LOCAL_CHAT_MESSAGES_KEY = 'santiye_chat_messages_v1';
const LOCAL_CHAT_CURSORS_KEY = 'santiye_chat_cursors_v1';
const LOCAL_AI_RUNS_KEY = 'santiye_chat_ai_runs_v1';

export function loadLocalChatChannels(): ChatChannel[] {
  if (typeof window === 'undefined') return buildDefaultChatChannels();
  try {
    const raw = window.localStorage.getItem(LOCAL_CHAT_CHANNELS_KEY);
    if (!raw) return buildDefaultChatChannels();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as ChatChannel[])
      : buildDefaultChatChannels();
  } catch {
    return buildDefaultChatChannels();
  }
}

export function saveLocalChatChannels(channels: ChatChannel[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_CHAT_CHANNELS_KEY,
      JSON.stringify(channels),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalChatMessages(projectCode?: string): ChatMessage[] {
  if (typeof window === 'undefined') return createDemoChatState(projectCode).messages;
  try {
    const raw = window.localStorage.getItem(LOCAL_CHAT_MESSAGES_KEY);
    if (!raw) return createDemoChatState(projectCode).messages;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as ChatMessage[])
      : createDemoChatState(projectCode).messages;
  } catch {
    return createDemoChatState(projectCode).messages;
  }
}

export function saveLocalChatMessages(messages: ChatMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_CHAT_MESSAGES_KEY,
      JSON.stringify(messages.slice(-400)),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalChatCursors(): ChatReadCursorMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_CHAT_CURSORS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as ChatReadCursorMap)
      : {};
  } catch {
    return {};
  }
}

export function saveLocalChatCursors(cursors: ChatReadCursorMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_CHAT_CURSORS_KEY,
      JSON.stringify(cursors),
    );
  } catch {
    // ignore
  }
}

export function loadLocalAiTriageRuns(): AiTriageRunRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_AI_RUNS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AiTriageRunRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalAiTriageRuns(runs: AiTriageRunRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_AI_RUNS_KEY,
      JSON.stringify(runs.slice(0, 60)),
    );
  } catch {
    // ignore
  }
}
