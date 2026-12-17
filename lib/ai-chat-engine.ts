import {
  AI_MASTER_SCHEMA_VERSION,
  extractJsonFromAiText,
  planAiMasterMerge,
  type AiMasterMergePlan,
} from './ai-master-sync.ts';
import { formatArchiveDateStamp } from './drive-folders.ts';
import { enrichIssue } from './field-issues.ts';
import {
  canReadModule,
  type ModulePermissions,
} from './permissions.ts';
import type {
  ConfirmationImport,
  DocumentImport,
  ReportImport,
  TaskImport,
} from './plan-import.ts';
import type { ProcurementPackage } from './procurement.ts';
import { computeRoomProgress, type RoomHandover } from './room-handover.ts';
import {
  type ChatChannel,
  type ChatMessage,
} from './site-chat.ts';
import { totalHeadcount, type DailyManpowerEntry } from './site-ops.ts';

export type AiConnectionMode = 'manual' | 'direct_byok' | 'edge_function';

export type AiProviderId =
  | 'gemini'
  | 'openai'
  | 'openrouter'
  | 'custom_openai';

export type AiTriageModuleFlags = {
  kanban: boolean;
  rooms: boolean;
  tasks: boolean;
  manpower: boolean;
  procurement: boolean;
  documents: boolean;
  weeklyReport: boolean;
};

/**
 * Shared project-level AI configuration (stored in project_app_state['ai_chat_config']).
 * NEVER contains secret API keys — keys live strictly in browser localStorage (BYOK)
 * or Supabase Edge Function Secrets.
 */
export type AiChatSharedConfig = {
  mode: AiConnectionMode;
  provider: AiProviderId;
  model: string;
  edgeFunctionUrl: string;
  customBaseUrl: string;
  allowInChatMentions: boolean;
  includeSensitiveChannelsByDefault: boolean;
  defaultTriageModules: AiTriageModuleFlags;
  webPushEnabled: boolean;
  webPushVapidPublicKey: string;
  pushFunctionUrl: string;
  updatedAt?: string;
};

export const AI_PROVIDER_META: Record<
  AiProviderId,
  {
    label: string;
    defaultModel: string;
    modelSuggestions: readonly string[];
    keyPlaceholder: string;
    docsHint: string;
  }
> = {
  gemini: {
    label: 'Google Gemini (AI Studio)',
    defaultModel: 'gemini-2.5-flash',
    modelSuggestions: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    keyPlaceholder: 'AIzaSy...',
    docsHint: 'aistudio.google.com üzerinden ücretsiz/düşük maliyetli API anahtarı alınabilir.',
  },
  openai: {
    label: 'OpenAI (GPT)',
    defaultModel: 'gpt-4o-mini',
    modelSuggestions: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1'],
    keyPlaceholder: 'sk-proj-...',
    docsHint: 'platform.openai.com üzerinden API anahtarı oluşturabilirsiniz.',
  },
  openrouter: {
    label: 'OpenRouter (Çoklu Model)',
    defaultModel: 'google/gemini-2.5-flash',
    modelSuggestions: [
      'google/gemini-2.5-flash',
      'anthropic/claude-sonnet-4',
      'openai/gpt-4o-mini',
    ],
    keyPlaceholder: 'sk-or-v1-...',
    docsHint: 'Tek anahtarla Gemini, Claude ve GPT modellerine erişim sağlar.',
  },
  custom_openai: {
    label: 'Özel OpenAI-Uyumlu Uç Nokta',
    defaultModel: 'gpt-4o-mini',
    modelSuggestions: ['gpt-4o-mini', 'llama-3.3-70b-instruct', 'qwen2.5-72b'],
    keyPlaceholder: 'Bearer anahtarı (opsiyonel)',
    docsHint: 'Kurumsal LLM gateway, LiteLLM, vLLM veya yerel proxy uç noktası.',
  },
};

export const DEFAULT_AI_CHAT_CONFIG: AiChatSharedConfig = {
  mode: 'manual',
  provider: 'gemini',
  model: 'gemini-2.5-flash',
  edgeFunctionUrl: '',
  customBaseUrl: '',
  allowInChatMentions: true,
  includeSensitiveChannelsByDefault: false,
  defaultTriageModules: {
    kanban: true,
    rooms: true,
    tasks: true,
    manpower: true,
    procurement: true,
    documents: true,
    weeklyReport: true,
  },
  webPushEnabled: false,
  webPushVapidPublicKey: '',
  pushFunctionUrl: '',
};

const SHARED_AI_CONFIG_KEY = 'santiye_ai_chat_config_v1';
const LOCAL_AI_API_KEY_STORAGE = 'santiye_ai_local_api_key_v1';

export function normalizeAiChatConfig(raw: unknown): AiChatSharedConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...DEFAULT_AI_CHAT_CONFIG,
      defaultTriageModules: { ...DEFAULT_AI_CHAT_CONFIG.defaultTriageModules },
    };
  }
  const obj = raw as Record<string, unknown>;
  const mode: AiConnectionMode =
    obj.mode === 'direct_byok' || obj.mode === 'edge_function'
      ? obj.mode
      : 'manual';
  const provider: AiProviderId =
    obj.provider === 'openai' ||
    obj.provider === 'openrouter' ||
    obj.provider === 'custom_openai'
      ? obj.provider
      : 'gemini';
  const model =
    typeof obj.model === 'string' && obj.model.trim()
      ? obj.model.trim()
      : AI_PROVIDER_META[provider].defaultModel;
  const mods =
    obj.defaultTriageModules &&
    typeof obj.defaultTriageModules === 'object' &&
    !Array.isArray(obj.defaultTriageModules)
      ? (obj.defaultTriageModules as Record<string, unknown>)
      : {};

  return {
    mode,
    provider,
    model,
    edgeFunctionUrl:
      typeof obj.edgeFunctionUrl === 'string'
        ? obj.edgeFunctionUrl.trim()
        : '',
    customBaseUrl:
      typeof obj.customBaseUrl === 'string' ? obj.customBaseUrl.trim() : '',
    allowInChatMentions:
      typeof obj.allowInChatMentions === 'boolean'
        ? obj.allowInChatMentions
        : true,
    includeSensitiveChannelsByDefault: false,
    defaultTriageModules: {
      kanban: typeof mods.kanban === 'boolean' ? mods.kanban : true,
      rooms: typeof mods.rooms === 'boolean' ? mods.rooms : true,
      tasks: typeof mods.tasks === 'boolean' ? mods.tasks : true,
      manpower: typeof mods.manpower === 'boolean' ? mods.manpower : true,
      procurement:
        typeof mods.procurement === 'boolean' ? mods.procurement : true,
      documents: typeof mods.documents === 'boolean' ? mods.documents : true,
      weeklyReport:
        typeof mods.weeklyReport === 'boolean' ? mods.weeklyReport : true,
    },
    webPushEnabled: Boolean(obj.webPushEnabled),
    webPushVapidPublicKey:
      typeof obj.webPushVapidPublicKey === 'string'
        ? obj.webPushVapidPublicKey.trim()
        : '',
    pushFunctionUrl:
      typeof obj.pushFunctionUrl === 'string'
        ? obj.pushFunctionUrl.trim()
        : '',
    updatedAt:
      typeof obj.updatedAt === 'string' ? obj.updatedAt.trim() : undefined,
  };
}

export function loadLocalAiChatConfig(): AiChatSharedConfig {
  if (typeof window === 'undefined') return normalizeAiChatConfig(null);
  try {
    const raw = window.localStorage.getItem(SHARED_AI_CONFIG_KEY);
    return normalizeAiChatConfig(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeAiChatConfig(null);
  }
}

export function saveLocalAiChatConfig(config: AiChatSharedConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHARED_AI_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalAiApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(LOCAL_AI_API_KEY_STORAGE) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveLocalAiApiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = apiKey.trim();
    if (!clean) {
      window.localStorage.removeItem(LOCAL_AI_API_KEY_STORAGE);
    } else {
      window.localStorage.setItem(LOCAL_AI_API_KEY_STORAGE, clean);
    }
  } catch {
    // ignore
  }
}

export function isLiveAiConfigured(
  config: AiChatSharedConfig,
  localApiKey: string,
): boolean {
  if (config.mode === 'edge_function') {
    return Boolean(config.edgeFunctionUrl.trim());
  }
  if (config.mode === 'direct_byok') {
    if (config.provider === 'custom_openai') {
      return Boolean(config.customBaseUrl.trim());
    }
    return Boolean(localApiKey.trim());
  }
  return false;
}

export function extractAiMentionQuestion(body: string): string | null {
  const match = /(?:^|\s)@ai\b[:,\-\s]*([\s\S]*)$/i.exec(body.trim());
  if (!match) return null;
  const question = match[1].trim();
  return question || 'Bugünün şantiye özetini çıkarır mısın?';
}

export type ChatAiProjectContext = {
  project: {
    code: string;
    name: string;
    location: string;
    targetDate: string | null;
  };
  tasks: TaskImport[];
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
  manpower: DailyManpowerEntry[];
  documents: DocumentImport[];
  docDriveLinks: Record<string, string>;
  reports: ReportImport[];
  teamNames: string[];
};

export type ChatTriageTimeWindow = 'today' | 'last24h' | 'unprocessed' | 'last7d';

export function filterMessagesForTriage(input: {
  messages: ChatMessage[];
  channelIds: string[];
  window: ChatTriageTimeWindow;
  includeProcessed?: boolean;
}): ChatMessage[] {
  const channelSet = new Set(input.channelIds);
  const now = Date.now();
  const todayStamp = formatArchiveDateStamp();

  return input.messages
    .filter((msg) => {
      if (msg.deletedAt) return false;
      if (!channelSet.has(msg.channelId)) return false;
      // Never re-ingest broadcast mirrors, AI answers, or AI receipt cards
      if (msg.messageType !== 'text') return false;
      if (!input.includeProcessed && msg.aiStatus === 'processed') return false;
      if (msg.aiStatus === 'ignored') return false;

      if (input.window === 'unprocessed') {
        return msg.aiStatus === 'unprocessed' || msg.aiStatus === 'queued';
      }
      const ts = new Date(msg.createdAt).getTime();
      if (Number.isNaN(ts)) return false;
      if (input.window === 'today') {
        return formatArchiveDateStamp(msg.createdAt) === todayStamp;
      }
      if (input.window === 'last24h') {
        return now - ts <= 24 * 3600 * 1000;
      }
      return now - ts <= 7 * 24 * 3600 * 1000;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function buildCompactReferenceCatalog(
  ctx: ChatAiProjectContext,
  options?: {
    modules?: ModulePermissions | null;
    isAdmin?: boolean;
  },
): Record<string, unknown> {
  const allow = (
    mod:
      | 'plan'
      | 'rooms'
      | 'coordination'
      | 'procurement'
      | 'reports'
      | 'documents',
  ) =>
    options?.modules === undefined
      ? true
      : canReadModule(options.modules, mod, Boolean(options.isAdmin));

  const catalog: Record<string, unknown> = {
    project: ctx.project,
    teamNames: ctx.teamNames.slice(0, 40),
  };

  if (allow('plan')) {
    catalog.tasks = ctx.tasks.slice(0, 120).map((t) => ({
      code: t.code,
      phase: t.phase,
      name: t.name,
      status: t.status,
      progress: t.progress,
      endDate: t.endDate,
      delayDays: t.delayDays,
      owner: t.owner,
    }));
  }

  if (allow('rooms')) {
    catalog.rooms = ctx.rooms.slice(0, 260).map((r) => {
      const p = computeRoomProgress(r);
      return {
        code: r.code,
        name: r.name,
        floor: r.floor,
        percent: p.percent,
        openPunches: r.punchList
          .filter((pi) => pi.status === 'Açık')
          .slice(0, 6)
          .map((pi) => ({
            id: pi.id,
            phase: pi.phase,
            description: pi.description,
            owner: pi.owner,
          })),
      };
    });
  }

  if (allow('coordination')) {
    catalog.kanban = ctx.confirmations.slice(0, 160).map((c) => {
      const e = enrichIssue(c);
      return {
        code: e.item.code,
        subject: e.item.subject,
        stage: e.stage,
        discipline: e.disciplineKey,
        floor: e.floor,
        priority: e.priority,
        owner: e.item.owner,
        dueDate: e.item.dueDate,
      };
    });
  }

  if (allow('procurement')) {
    catalog.procurement = ctx.procurement.slice(0, 60).map((pkg) => ({
      code: pkg.code,
      title: pkg.title,
      stage: pkg.stage,
      risk: pkg.risk,
      supplier: pkg.supplier,
      targetDelivery: pkg.targetDelivery,
    }));
  }

  if (allow('reports')) {
    catalog.manpowerRecent = [...ctx.manpower]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 10);
  }

  if (allow('documents')) {
    catalog.documents = ctx.documents.slice(0, 80).map((doc) => ({
      code: doc.code,
      name: doc.name,
      discipline: doc.discipline,
      revision: doc.revision,
      status: doc.status,
    }));
  }

  return catalog;
}

export function buildChatTriagePrompt(input: {
  ctx: ChatAiProjectContext;
  channels: ChatChannel[];
  messages: ChatMessage[];
  customInstruction?: string;
  targetModules: AiTriageModuleFlags;
  todayIso?: string;
}): {
  prompt: string;
  hasSensitiveMessages: boolean;
  sensitiveChannelNames: string[];
} {
  const channelById = new Map(input.channels.map((ch) => [ch.id, ch]));
  const sensitiveNames = new Set<string>();
  const todayIso = input.todayIso ?? formatArchiveDateStamp();

  const transcriptLines = input.messages.map((msg, idx) => {
    const ch = channelById.get(msg.channelId);
    if (ch?.isSensitiveInternal) {
      sensitiveNames.add(ch.name);
    }
    const stamp = msg.createdAt.slice(0, 16).replace('T', ' ');
    const companyPart = msg.authorCompany ? ` · ${msg.authorCompany}` : '';
    const refPart =
      msg.entityRefs.length > 0
        ? ` [Etiketler: ${msg.entityRefs.map((r) => `#${r.code}`).join(', ')}]`
        : '';
    const photoPart =
      msg.attachments.length > 0
        ? ` [Fotoğraflar: ${msg.attachments
            .map((a) => a.driveUrl || a.caption || 'saha-foto')
            .join(', ')}]`
        : '';
    const manpowerPart = msg.parsedManpower
      ? ` [Otomatik Puantaj Algılandı: ${msg.parsedManpower.date} · Toplam ${totalHeadcount(msg.parsedManpower)} kişi]`
      : '';
    return `[MSG-${idx + 1} | #${ch?.slug ?? 'kanal'} | ${stamp} | ${msg.authorName}${companyPart}] ${msg.body.replace(/\n+/g, ' / ')}${refPart}${photoPart}${manpowerPart}`;
  });

  const enabledModNames = [
    input.targetModules.kanban ? 'Kanban (kanbanUpdates & newKanbanItems)' : null,
    input.targetModules.rooms ? 'Mahal QA/QC (roomUpdates)' : null,
    input.targetModules.tasks ? 'Ana İş Planı (taskUpdates)' : null,
    input.targetModules.manpower ? 'Puantaj (manpowerEntries)' : null,
    input.targetModules.procurement
      ? 'Tedarik & İhale (procurementUpdates & newProcurementPackages)'
      : null,
    input.targetModules.documents ? 'Belgeler (documentUpdates)' : null,
    input.targetModules.weeklyReport ? 'Saha Raporu (weeklyReport)' : null,
  ].filter(Boolean);

  const sensitiveGuard =
    sensitiveNames.size > 0
      ? [
          `GİZLİLİK KURALI (KRİTİK): Konuşmalar arasında gizli iç yönetim kanalı (${Array.from(sensitiveNames).join(', ')}) bulunuyor.`,
          'İç yönetim yorumlarını, fiyat/sözleşme eleştirilerini veya taşeron hakkında hassas ifadeleri Kanban/Mahal açıklamalarına ASLA kopyalama; yalnızca tarafsız, teknik saha aksiyonunu yaz.',
        ]
      : [];

  const compactCatalog = buildCompactReferenceCatalog(input.ctx);

  const prompt = [
    `Sen "${input.ctx.project.code}" (${input.ctx.project.name}) projesinin Kıdemli Şantiye AI Koordinatörüsün. Referans tarih: ${todayIso}.`,
    '',
    'Aşağıdaki şantiye sohbet mesajlarını analiz et ve YALNIZCA gerçek bir aksiyon/güncelleme gerektiren maddeleri `santiye-ai-master-v1` JSON şemasına dönüştür.',
    `Hedef modüller: ${enabledModNames.join(', ')}.`,
    input.customInstruction?.trim()
      ? `YÖNETİCİ ÖZEL TALİMATI: ${input.customInstruction.trim()}`
      : '',
    '',
    'KESİN KURALLAR:',
    '1. Sohbet, selamlaşma veya kesinleşmemiş sorulardan gereksiz kayıt üretme.',
    '2. ÇİFT KAYIT ÖNLEME: Aşağıdaki referans katalogda zaten açık bir Kanban kartı veya mahal eksiği varsa yeni açmak yerine mevcut koda (`kanbanUpdates` / `roomUpdates`) takip notu ekle.',
    '3. Referans katalogdaki gerçek kodları ve ekip isimlerini kullan. Tarihleri `YYYY-AA-GG` ver.',
    '4. `#puantaj` kanalındaki sayısal ekip dağılımlarını `manpowerEntries` içine doğru 6 disiplin kolonuyla (`kabaInce`, `seramikSap`, `mekanikHvac`, `elektrik`, `sogukOda`, `isgYonetim`) yerleştir.',
    ...sensitiveGuard,
    '5. Çıktı olarak SADECE geçerli tek bir ```json ... ``` nesnesi döndür (`schemaVersion: "santiye-ai-master-v1"` ve `"updates"`).',
    '',
    'BEKLENEN JSON YAPISI:',
    JSON.stringify(
      {
        schemaVersion: AI_MASTER_SCHEMA_VERSION,
        updates: {
          weeklyReport: null,
          taskUpdates: [],
          roomUpdates: [],
          kanbanUpdates: [],
          newKanbanItems: [],
          manpowerEntries: [],
          procurementUpdates: [],
          newProcurementPackages: [],
          documentUpdates: [],
        },
      },
      null,
      2,
    ),
    '',
    '--- PROJE REFERANS KATALOĞU (JSON) ---',
    JSON.stringify(compactCatalog),
    '',
    `--- SOHBET MESAJLARI (${input.messages.length} MESAJ) ---`,
    ...transcriptLines,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  return {
    prompt,
    hasSensitiveMessages: sensitiveNames.size > 0,
    sensitiveChannelNames: Array.from(sensitiveNames),
  };
}

async function callLlmProvider(input: {
  config: AiChatSharedConfig;
  localApiKey: string;
  supabaseAccessToken?: string | null;
  mode: 'ask' | 'triage';
  systemPrompt: string;
  userPrompt: string;
  expectJson?: boolean;
}): Promise<{ text: string; providerLabel: string; modelUsed: string }> {
  const { config, localApiKey } = input;

  if (config.mode === 'edge_function') {
    const url = config.edgeFunctionUrl.trim();
    if (!url) {
      throw new Error('Supabase Edge Function URL adresi tanımlı değil.');
    }
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (input.supabaseAccessToken) {
      headers.Authorization = `Bearer ${input.supabaseAccessToken}`;
    }
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        mode: input.mode,
        systemPrompt: input.systemPrompt,
        userPrompt: input.userPrompt,
        expectJson: Boolean(input.expectJson),
        modelOverride: config.model || undefined,
      }),
    });
    const rawBody = await res.text();
    if (!res.ok) {
      throw new Error(
        `Edge Function hatası (HTTP ${res.status}): ${rawBody.slice(0, 220)}`,
      );
    }
    const parsed = JSON.parse(rawBody) as {
      text?: string;
      model?: string;
      provider?: string;
      error?: string;
    };
    if (parsed.error) throw new Error(parsed.error);
    if (!parsed.text) throw new Error('Edge Function boş yanıt döndürdü.');
    return {
      text: parsed.text,
      providerLabel: parsed.provider || 'Supabase Edge Function',
      modelUsed: parsed.model || config.model,
    };
  }

  if (config.mode !== 'direct_byok') {
    throw new Error(
      'Canlı AI bağlantısı aktif değil. Künye & Yönetim → AI & Sohbet ekranından API anahtarı veya Edge Function tanımlayabilirsiniz.',
    );
  }

  const apiKey = localApiKey.trim();
  const model =
    config.model.trim() || AI_PROVIDER_META[config.provider].defaultModel;

  if (config.provider === 'gemini') {
    if (!apiKey) throw new Error('Google Gemini API anahtarı girilmemiş.');
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: input.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: input.userPrompt }] }],
        generationConfig: {
          temperature: input.expectJson ? 0.15 : 0.35,
          ...(input.expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(
        json.error?.message || `Gemini API hatası (HTTP ${res.status})`,
      );
    }
    const text =
      json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? '';
    if (!text) throw new Error('Gemini boş yanıt döndürdü.');
    return { text, providerLabel: 'Google Gemini', modelUsed: model };
  }

  // OpenAI, OpenRouter, or custom OpenAI-compatible chat completions
  let endpoint = 'https://api.openai.com/v1/chat/completions';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.provider === 'openrouter') {
    endpoint = 'https://openrouter.ai/api/v1/chat/completions';
    headers['HTTP-Referer'] =
      typeof window !== 'undefined' ? window.location.origin : 'https://localhost';
    headers['X-Title'] = 'Santiye Proje Yonetim';
  } else if (config.provider === 'custom_openai') {
    const base = config.customBaseUrl.trim().replace(/\/+$/, '');
    if (!base) {
      throw new Error('Özel OpenAI-uyumlu uç nokta URL adresi girilmemiş.');
    }
    endpoint = base.endsWith('/chat/completions')
      ? base
      : `${base}/chat/completions`;
  }
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else if (config.provider !== 'custom_openai') {
    throw new Error(`${AI_PROVIDER_META[config.provider].label} API anahtarı girilmemiş.`);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: input.expectJson ? 0.15 : 0.35,
      ...(input.expectJson ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: input.systemPrompt },
        { role: 'user', content: input.userPrompt },
      ],
    }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(
      json.error?.message || `AI API hatası (HTTP ${res.status})`,
    );
  }
  const text = json.choices?.[0]?.message?.content?.trim() ?? '';
  if (!text) throw new Error('AI servisi boş yanıt döndürdü.');
  return {
    text,
    providerLabel: AI_PROVIDER_META[config.provider].label,
    modelUsed: model,
  };
}

export async function testAiChatConnection(input: {
  config: AiChatSharedConfig;
  localApiKey: string;
  supabaseAccessToken?: string | null;
}): Promise<{ ok: boolean; message: string }> {
  try {
    const result = await callLlmProvider({
      config: input.config,
      localApiKey: input.localApiKey,
      supabaseAccessToken: input.supabaseAccessToken,
      mode: 'ask',
      systemPrompt: 'Kısa bir Türkçe bağlantı doğrulama yanıtı ver.',
      userPrompt: 'Bağlantı testi: Tek cümleyle "Şantiye AI bağlantısı hazır" yaz.',
    });
    return {
      ok: true,
      message: `Bağlantı başarılı (${result.providerLabel} · ${result.modelUsed}): "${result.text.slice(0, 90)}"`,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'AI bağlantı testi başarısız oldu.',
    };
  }
}

export async function runLiveChatAiTriage(input: {
  config: AiChatSharedConfig;
  localApiKey: string;
  supabaseAccessToken?: string | null;
  ctx: ChatAiProjectContext;
  channels: ChatChannel[];
  messages: ChatMessage[];
  customInstruction?: string;
  targetModules: AiTriageModuleFlags;
}): Promise<{
  plan: AiMasterMergePlan;
  rawJsonText: string;
  providerLabel: string;
  modelUsed: string;
  hasSensitiveMessages: boolean;
  sensitiveChannelNames: string[];
}> {
  const { prompt, hasSensitiveMessages, sensitiveChannelNames } =
    buildChatTriagePrompt({
      ctx: input.ctx,
      channels: input.channels,
      messages: input.messages,
      customInstruction: input.customInstruction,
      targetModules: input.targetModules,
    });

  const response = await callLlmProvider({
    config: input.config,
    localApiKey: input.localApiKey,
    supabaseAccessToken: input.supabaseAccessToken,
    mode: 'triage',
    systemPrompt:
      'Sen inşaat şantiye koordinasyon verilerini yapısal santiye-ai-master-v1 JSON formatına dönüştüren titiz bir mühendislik asistanısın. Yalnızca geçerli JSON üret.',
    userPrompt: prompt,
    expectJson: true,
  });

  const extracted = extractJsonFromAiText(response.text);
  if (!extracted.ok) {
    throw new Error(
      `AI çıktısı geçerli JSON olarak okunamadı: ${extracted.error}`,
    );
  }

  const plan = planAiMasterMerge(extracted.data, {
    projectCode: input.ctx.project.code,
    tasks: input.ctx.tasks,
    rooms: input.ctx.rooms,
    confirmations: input.ctx.confirmations,
    procurement: input.ctx.procurement,
    manpower: input.ctx.manpower,
    documents: input.ctx.documents,
    docDriveLinks: input.ctx.docDriveLinks,
    reports: input.ctx.reports,
  });

  return {
    plan,
    rawJsonText: response.text,
    providerLabel: response.providerLabel,
    modelUsed: response.modelUsed,
    hasSensitiveMessages,
    sensitiveChannelNames,
  };
}

function normalizeTr(text: string): string {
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

/**
 * Deterministic zero-cost local @ai responder that strictly honors the asking
 * user's module RBAC and readable channel list. Used immediately in Phase 1
 * before any LLM API key is configured.
 */
export function buildLocalAiChatAnswer(input: {
  question: string;
  ctx: ChatAiProjectContext;
  readableChannels: ChatChannel[];
  readableMessages: ChatMessage[];
  actorModules: ModulePermissions;
  isAdmin: boolean;
}): {
  answer: string;
  citedSources: string[];
  copyablePrompt: string;
} {
  const q = normalizeTr(input.question);
  const can = (
    m: 'plan' | 'rooms' | 'coordination' | 'procurement' | 'reports' | 'documents',
  ) => canReadModule(input.actorModules, m, input.isAdmin);

  const lines: string[] = [];
  const cited: string[] = [];

  // 1. Specific room code match
  if (can('rooms')) {
    const matchedRooms = input.ctx.rooms.filter((room) => {
      const codeNorm = normalizeTr(room.code);
      const nameNorm = normalizeTr(room.name);
      return (
        (codeNorm.length >= 2 && q.includes(codeNorm)) ||
        (nameNorm.length >= 4 && q.includes(nameNorm))
      );
    });
    if (matchedRooms.length > 0) {
      for (const room of matchedRooms.slice(0, 3)) {
        const prog = computeRoomProgress(room);
        const openPunches = room.punchList.filter((p) => p.status === 'Açık');
        cited.push(`Mahal ${room.code}`);
        lines.push(
          `• **${room.code} — ${room.name}** (${room.floor}): İlerleme **%${prog.percent}**, açık eksik **${openPunches.length}** adet.${
            openPunches.length > 0
              ? ` İlk eksikler: ${openPunches
                  .slice(0, 2)
                  .map((p) => `"${p.description}" (${p.owner || 'Atanmadı'})`)
                  .join('; ')}.`
              : ''
          }`,
        );
      }
    }
  }

  // 2. Manpower / puantaj query
  if (
    can('reports') &&
    /(puantaj|kac kisi|kisi|personel|ekip|isg|mevcut|calisan)/.test(q)
  ) {
    const sorted = [...input.ctx.manpower].sort((a, b) =>
      b.date.localeCompare(a.date),
    );
    const latest = sorted[0];
    if (latest) {
      const total = totalHeadcount(latest);
      cited.push(`Puantaj ${latest.date}`);
      lines.push(
        `• **Son Puantaj (${latest.date})**: Toplam **${total} kişi** · İSG Skoru **${latest.hseScore}/100** (${latest.weather}). Dağılım: Kaba/İnce ${latest.trades.kabaInce}, Seramik/Şap ${latest.trades.seramikSap}, Mekanik/HVAC ${latest.trades.mekanikHvac}, Elektrik ${latest.trades.elektrik}, Soğuk Oda ${latest.trades.sogukOda}, İSG/Yönetim ${latest.trades.isgYonetim}.`,
      );
    } else {
      lines.push('• Henüz kayıtlı puantaj girişi bulunmuyor.');
    }
  }

  // 3. Kanban / issues query
  if (
    can('coordination') &&
    /(kanban|konu|kritik|acik|teyit|sorun|ariza|eksik|mekanik|elektrik|mimari|ozet)/.test(
      q,
    )
  ) {
    const enriched = input.ctx.confirmations.map(enrichIssue);
    const open = enriched.filter((e) => e.stage !== 'done');
    const critical = open.filter((e) => e.priority === 'Kritik');
    cited.push(`Kanban (${open.length} açık)`);
    lines.push(
      `• **Kanban Durumu**: Toplam **${open.length}** açık saha konusu (**${critical.length}** kritik).${
        open.length > 0
          ? ` Öne çıkanlar: ${open
              .slice(0, 3)
              .map((e) => `${e.item.code} (${e.item.subject})`)
              .join(' · ')}.`
          : ''
      }`,
    );
  }

  // 4. Rooms overview if asked generally
  if (
    can('rooms') &&
    /(mahal|qa|qc|teslim|eksik|punch|ozet)/.test(q) &&
    !cited.some((c) => c.startsWith('Mahal '))
  ) {
    const openPunchRooms = input.ctx.rooms
      .map((r) => ({ room: r, prog: computeRoomProgress(r) }))
      .filter((x) => x.prog.openPunchCount > 0)
      .sort((a, b) => b.prog.openPunchCount - a.prog.openPunchCount);
    const totalOpen = openPunchRooms.reduce(
      (sum, x) => sum + x.prog.openPunchCount,
      0,
    );
    cited.push(`Mahaller (${input.ctx.rooms.length})`);
    lines.push(
      `• **Mahal QA/QC**: Toplam **${input.ctx.rooms.length}** mahalde **${totalOpen}** açık eksik var.${
        openPunchRooms.length > 0
          ? ` En yoğun mahaller: ${openPunchRooms
              .slice(0, 3)
              .map((x) => `${x.room.code} (${x.prog.openPunchCount})`)
              .join(', ')}.`
          : ''
      }`,
    );
  }

  // 5. Schedule / tasks query
  if (
    can('plan') &&
    /(plan|gantt|gecik|takvim|is program|ilerleme|ozet)/.test(q)
  ) {
    const delayed = input.ctx.tasks.filter(
      (t) => t.delayDays > 0 && t.status !== 'Tamamlandı',
    );
    const completed = input.ctx.tasks.filter((t) => t.status === 'Tamamlandı').length;
    cited.push(`İş Planı (${input.ctx.tasks.length} kalem)`);
    lines.push(
      `• **Ana İş Planı**: ${completed}/${input.ctx.tasks.length} görev tamamlandı, **${delayed.length}** geciken kalem mevcut.${
        delayed.length > 0
          ? ` Kritik gecikmeler: ${delayed
              .slice(0, 3)
              .map((t) => `${t.code} (+${t.delayDays}g)`)
              .join(', ')}.`
          : ''
      }`,
    );
  }

  // 6. Procurement query
  if (
    can('procurement') &&
    /(tedarik|ihale|siparis|teslimat|malzeme|taseron|ozet)/.test(q)
  ) {
    const highRisk = input.ctx.procurement.filter(
      (p) => p.risk === 'Kritik' || p.risk === 'Yüksek',
    );
    cited.push(`Tedarik (${input.ctx.procurement.length} paket)`);
    lines.push(
      `• **Tedarik & İhale**: ${input.ctx.procurement.length} paketten **${highRisk.length}** paket Kritik/Yüksek riskli.${
        highRisk.length > 0
          ? ` Öncelikli: ${highRisk
              .slice(0, 3)
              .map((p) => `${p.code} ${p.title}`)
              .join(', ')}.`
          : ''
      }`,
    );
  }

  // 7. Search readable chat messages for keywords
  const tokens = q
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !['bugun', 'neler', 'nedir', 'nasil', 'varmi', 'konusuldu', 'ozet'].includes(w));
  if (tokens.length > 0) {
    const chMap = new Map(input.readableChannels.map((c) => [c.id, c.slug]));
    const matchedMsgs = input.readableMessages
      .filter(
        (m) =>
          m.messageType === 'text' &&
          !m.deletedAt &&
          tokens.some((tok) => normalizeTr(m.body).includes(tok)),
      )
      .slice(-3);
    if (matchedMsgs.length > 0) {
      cited.push(`Sohbet (${matchedMsgs.length} eşleşme)`);
      lines.push(
        `• **Yetkili Sohbet Eşleşmeleri**: ${matchedMsgs
          .map(
            (m) =>
              `[#${chMap.get(m.channelId) ?? 'sohbet'} · ${m.authorName}] "${m.body.slice(0, 95)}${m.body.length > 95 ? '…' : ''}"`,
          )
          .join(' | ')}`,
      );
    }
  }

  if (lines.length === 0) {
    lines.push(
      `• **${input.ctx.project.code} Canlı Özet**: Yetkiniz dahilindeki verilerde ${can('rooms') ? `${input.ctx.rooms.length} mahal, ` : ''}${can('coordination') ? `${input.ctx.confirmations.length} Kanban konusu, ` : ''}${input.readableChannels.length} sohbet kanalı taranabilir.`,
    );
    lines.push(
      '• Daha spesifik sonuç için mahal kodu (ör. `@ai Z-014`), `@ai bugün puantaj kaç kişi?`, `@ai kritik kanbanlar` veya `@ai geciken işler` şeklinde sorabilir; tam üretken yapay zeka yanıtları için **Künye & Yönetim → AI & Sohbet** sekmesinden API anahtarı bağlayabilirsiniz.',
    );
  }

  const copyablePrompt = buildAskAiUserPrompt({
    question: input.question,
    ctx: input.ctx,
    readableChannels: input.readableChannels,
    readableMessages: input.readableMessages,
    actorModules: input.actorModules,
    isAdmin: input.isAdmin,
  });

  return {
    answer: [
      `🤖 **Yerel Proje Asistanı** *(Canlı AI anahtarı bağlı değil — anlık veri taraması)*`,
      '',
      ...lines,
    ].join('\n'),
    citedSources: cited,
    copyablePrompt,
  };
}

function buildAskAiUserPrompt(input: {
  question: string;
  ctx: ChatAiProjectContext;
  readableChannels: ChatChannel[];
  readableMessages: ChatMessage[];
  actorModules: ModulePermissions;
  isAdmin: boolean;
}): string {
  const chById = new Map(input.readableChannels.map((c) => [c.id, c]));
  const recentChat = input.readableMessages
    .filter((m) => m.messageType === 'text' && !m.deletedAt && chById.has(m.channelId))
    .slice(-45)
    .map((m) => {
      const ch = chById.get(m.channelId);
      return `[#${ch?.slug ?? 'kanal'} | ${m.createdAt.slice(0, 16).replace('T', ' ')} | ${m.authorName}] ${m.body.replace(/\n+/g, ' / ')}`;
    });

  const catalog = buildCompactReferenceCatalog(input.ctx, {
    modules: input.actorModules,
    isAdmin: input.isAdmin,
  });

  return [
    `KULLANICI SORUSU: ${input.question}`,
    '',
    'KURALLAR:',
    '- Yalnızca aşağıda verilen yetkili proje verilerine ve sohbet mesajlarına dayanarak kısa, net, maddeli Türkçe yanıt ver.',
    '- Referans verdiğin kodları (#KBN-xxx, mahal kodu, #kanal) parantez içinde belirt.',
    '- Veri yoksa uydurma, "mevcut kayıtlarda yer almıyor" de.',
    '',
    '--- YETKİLİ PROJE VERİLERİ ---',
    JSON.stringify(catalog),
    '',
    '--- YETKİLİ SON SOHBET MESAJLARI ---',
    ...(recentChat.length > 0 ? recentChat : ['(Henüz sohbet mesajı yok)']),
  ].join('\n');
}

export async function answerInChatAiQuestion(input: {
  question: string;
  config: AiChatSharedConfig;
  localApiKey: string;
  supabaseAccessToken?: string | null;
  ctx: ChatAiProjectContext;
  readableChannels: ChatChannel[];
  readableMessages: ChatMessage[];
  actorModules: ModulePermissions;
  isAdmin: boolean;
}): Promise<{
  answer: string;
  usedLiveAi: boolean;
  providerLabel: string;
  modelUsed: string;
}> {
  if (!isLiveAiConfigured(input.config, input.localApiKey)) {
    const local = buildLocalAiChatAnswer({
      question: input.question,
      ctx: input.ctx,
      readableChannels: input.readableChannels,
      readableMessages: input.readableMessages,
      actorModules: input.actorModules,
      isAdmin: input.isAdmin,
    });
    return {
      answer: local.answer,
      usedLiveAi: false,
      providerLabel: 'Yerel Veri Tarayıcı',
      modelUsed: 'built-in',
    };
  }

  const userPrompt = buildAskAiUserPrompt({
    question: input.question,
    ctx: input.ctx,
    readableChannels: input.readableChannels,
    readableMessages: input.readableMessages,
    actorModules: input.actorModules,
    isAdmin: input.isAdmin,
  });

  const res = await callLlmProvider({
    config: input.config,
    localApiKey: input.localApiKey,
    supabaseAccessToken: input.supabaseAccessToken,
    mode: 'ask',
    systemPrompt:
      'Sen şantiye proje yönetim portalında çalışan uzman mimar/mühendis AI asistanısın. Kısa, doğru, kaynak kodlu Türkçe yanıt verirsin.',
    userPrompt,
    expectJson: false,
  });

  return {
    answer: `✨ **Şantiye AI** *(${res.providerLabel} · ${res.modelUsed})*\n\n${res.text}`,
    usedLiveAi: true,
    providerLabel: res.providerLabel,
    modelUsed: res.modelUsed,
  };
}
