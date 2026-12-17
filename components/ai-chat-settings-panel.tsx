'use client';

import { useState } from 'react';
import {
  BellRing,
  Bot,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  HardHat,
  KeyRound,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Save,
  Send,
  Server,
  Shield,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AI_PROVIDER_META,
  AI_PROVIDER_ORDER,
  isLiveAiConfigured,
  loadLocalAiApiKey,
  saveLocalAiApiKey,
  testAiChatConnection,
  type AiChatSharedConfig,
  type AiConnectionMode,
  type AiProviderId,
  type AiTriageModuleFlags,
} from '@/lib/ai-chat-engine';
import { formatAuditDate } from '@/lib/format';
import type { PermissionProfile } from '@/lib/permissions';
import {
  slugifyChatChannel,
  type AiTriageRunRecord,
  type ChatChannel,
  type ChatChannelIcon,
  type ChatChannelKind,
} from '@/lib/site-chat';
import { cn } from '@/lib/utils';

const TRIAGE_MODULE_OPTIONS: ReadonlyArray<{
  key: keyof AiTriageModuleFlags;
  label: string;
}> = [
  { key: 'kanban', label: 'Kanban & Teyit' },
  { key: 'rooms', label: 'Mahal QA/QC' },
  { key: 'tasks', label: 'Ana İş Planı (Gantt)' },
  { key: 'manpower', label: 'Günlük Puantaj' },
  { key: 'procurement', label: 'Tedarik & İhale' },
  { key: 'documents', label: 'Belgeler & Revizyon' },
  { key: 'weeklyReport', label: 'Saha Raporu' },
];

const CHANNEL_KIND_META: Record<
  ChatChannelKind,
  { label: string; hint: string; badgeClass: string }
> = {
  standard: {
    label: 'Standart Kanal',
    hint: 'Normal ekip sohbet kanalı',
    badgeClass: 'border-[#c5d7cf] bg-[#f4f8f6] text-[#1f5646]',
  },
  broadcast: {
    label: 'Genel Duyuru (Tüm Gruplara Yayın)',
    hint: 'Buraya yazılan mesaj diğer tüm aktif kanallara otomatik kopyalanır',
    badgeClass: 'border-[#e8c682] bg-[#fff8e6] text-[#8d5a12]',
  },
  manpower: {
    label: 'Puantaj (Otomatik Ayrıştırma)',
    hint: 'Yapıştırılan günlük puantaj metinlerini otomatik algılar',
    badgeClass: 'border-[#b9d9cd] bg-[#ebf7f2] text-[#174d3d]',
  },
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

export function AiChatSettingsPanel({
  config,
  channels,
  runs,
  permissionProfiles,
  canEdit,
  isLive,
  chatTableReady,
  supabaseAccessToken,
  defaultPushFunctionUrl,
  onSaveConfig,
  onSaveChannel,
  onOpenChat,
  onSendTestPush,
}: {
  config: AiChatSharedConfig;
  channels: ChatChannel[];
  runs: AiTriageRunRecord[];
  permissionProfiles: PermissionProfile[];
  canEdit: boolean;
  isLive: boolean;
  chatTableReady: boolean;
  supabaseAccessToken?: string | null;
  defaultPushFunctionUrl?: string;
  onSaveConfig: (next: AiChatSharedConfig) => Promise<void>;
  onSaveChannel: (
    channel: Omit<ChatChannel, 'id'> & { id?: string },
  ) => Promise<void>;
  onOpenChat: () => void;
  onSendTestPush?: (
    functionUrlOverride?: string,
  ) => Promise<{ ok: boolean; message: string }>;
}) {
  const [draft, setDraft] = useState<AiChatSharedConfig>(() => ({
    ...config,
    defaultTriageModules: { ...config.defaultTriageModules },
  }));
  const [localApiKey, setLocalApiKey] = useState<string>(() =>
    loadLocalAiApiKey(config.provider),
  );
  const [showKey, setShowKey] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Channel editor state
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [newChannelOpen, setNewChannelOpen] = useState(false);
  const [channelDraft, setChannelDraft] = useState<
    Omit<ChatChannel, 'id'> & { id?: string }
  >({
    slug: '',
    name: '',
    description: '',
    icon: 'message-square',
    kind: 'standard',
    sortOrder: (channels.length + 1) * 10,
    readProfileIds: ['admin', 'editor', 'subcontractor', 'viewer'],
    writeProfileIds: ['admin', 'editor', 'subcontractor'],
    extraMemberEmails: [],
    aiTriageEnabled: true,
    isSensitiveInternal: false,
    isArchived: false,
  });
  const [extraEmailsText, setExtraEmailsText] = useState('');
  const [savingChannel, setSavingChannel] = useState(false);

  const liveReady = isLiveAiConfigured(draft, localApiKey);

  async function handleSendTestPushClick() {
    if (!onSendTestPush) return;
    setTestingPush(true);
    setPushFeedback(null);
    try {
      const res = await onSendTestPush(draft.pushFunctionUrl.trim() || undefined);
      setPushFeedback(res);
    } catch (err) {
      setPushFeedback({
        ok: false,
        message:
          err instanceof Error ? err.message : 'Test push bildirimi gönderilemedi.',
      });
    } finally {
      setTestingPush(false);
    }
  }

  function startEditChannel(ch: ChatChannel) {
    setNewChannelOpen(false);
    setEditingChannelId(ch.id);
    setChannelDraft({
      ...ch,
      readProfileIds: [...ch.readProfileIds],
      writeProfileIds: [...ch.writeProfileIds],
      extraMemberEmails: [...ch.extraMemberEmails],
    });
    setExtraEmailsText(ch.extraMemberEmails.join(', '));
  }

  function startNewChannel() {
    setEditingChannelId(null);
    setNewChannelOpen(true);
    setChannelDraft({
      slug: '',
      name: '',
      description: '',
      icon: 'message-square',
      kind: 'standard',
      sortOrder: (channels.length + 1) * 10,
      readProfileIds: ['admin', 'editor', 'subcontractor', 'viewer'],
      writeProfileIds: ['admin', 'editor', 'subcontractor'],
      extraMemberEmails: [],
      aiTriageEnabled: true,
      isSensitiveInternal: false,
      isArchived: false,
    });
    setExtraEmailsText('');
  }

  function toggleProfileInList(
    field: 'readProfileIds' | 'writeProfileIds',
    profileId: string,
  ) {
    setChannelDraft((prev) => {
      const current = new Set(prev[field]);
      if (current.has(profileId)) {
        if (profileId === 'admin') return prev;
        current.delete(profileId);
      } else {
        current.add(profileId);
      }
      const next = { ...prev, [field]: Array.from(current) };
      // If a profile can write, ensure it can also read
      if (field === 'writeProfileIds' && current.has(profileId)) {
        const readSet = new Set(next.readProfileIds);
        readSet.add(profileId);
        next.readProfileIds = Array.from(readSet);
      }
      return next;
    });
  }

  async function handleSaveAiConfig() {
    setErrorMsg('');
    setStatusMsg('');
    setSavingConfig(true);
    try {
      saveLocalAiApiKey(localApiKey, draft.provider);
      const nextConfig: AiChatSharedConfig = {
        ...draft,
        model:
          draft.model.trim() || AI_PROVIDER_META[draft.provider].defaultModel,
        updatedAt: new Date().toISOString(),
      };
      await onSaveConfig(nextConfig);
      setStatusMsg(
        nextConfig.mode === 'direct_byok'
          ? 'AI ayarları kaydedildi. API anahtarı yalnızca bu tarayıcıda güvenli yerel depoda saklandı.'
          : 'AI ve sohbet ayarları başarıyla kaydedildi.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'AI ayarları kaydedilemedi.',
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleTestConnection() {
    setErrorMsg('');
    setStatusMsg('');
    setTestingConn(true);
    try {
      const result = await testAiChatConnection({
        config: draft,
        localApiKey,
        supabaseAccessToken,
      });
      if (result.ok) {
        setStatusMsg(result.message);
      } else {
        setErrorMsg(result.message);
      }
    } finally {
      setTestingConn(false);
    }
  }

  async function handleSaveChannelSubmit() {
    if (!channelDraft.name.trim()) {
      setErrorMsg('Kanal adı boş bırakılamaz.');
      return;
    }
    setErrorMsg('');
    setStatusMsg('');
    setSavingChannel(true);
    try {
      const slug =
        channelDraft.slug.trim() || slugifyChatChannel(channelDraft.name);
      const extraMemberEmails = extraEmailsText
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@'));
      await onSaveChannel({
        ...channelDraft,
        slug,
        name: channelDraft.name.trim(),
        description: channelDraft.description.trim(),
        extraMemberEmails,
      });
      setEditingChannelId(null);
      setNewChannelOpen(false);
      setStatusMsg(`"#${slug}" kanalı kaydedildi.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Kanal kaydedilemedi.',
      );
    } finally {
      setSavingChannel(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header summary */}
      <div className="rounded-2xl border border-[#d6ded8] bg-gradient-to-br from-[#f8fbf9] to-[#f4f1e8] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#174d3d] text-white">
                <Sparkles className="h-4 w-4" />
              </span>
              <h3 className="text-lg font-semibold text-[#172c26]">
                Yapay Zeka & Sohbet Kanalları Yönetimi
              </h3>
              <Badge
                variant="outline"
                className={cn(
                  'text-xs',
                  liveReady
                    ? 'border-[#8ecdb8] bg-[#e6f7f0] text-[#174d3d]'
                    : 'border-[#d9c89d] bg-[#fff9ea] text-[#855a14]',
                )}
              >
                {liveReady
                  ? draft.mode === 'edge_function'
                    ? 'Canlı AI · Edge Function Aktif'
                    : `Canlı AI · ${AI_PROVIDER_META[draft.provider].label}`
                  : 'Faz 1 · Sıfır Maliyet (Manuel + Yerel @ai)'}
              </Badge>
            </div>
            <p className="mt-2 max-w-3xl text-sm text-[#4a5f58]">
              API anahtarı girmeden bile 6 sohbet kanalı, otomatik `#duyurular`
              yayını, `#puantaj` ayrıştırma, yerel `@ai` veri sorgulama ve tek
              tıkla AI paketleme hemen çalışır. İstediğiniz zaman 10 öncü
              sağlayıcıdan birinin (OpenAI, Anthropic, Gemini, xAI, DeepSeek,
              Mistral, Qwen, Kimi, Z.ai, Azure) anahtarını veya Supabase Edge
              Function bağlayıp tek tıkla canlı AI işlemeyi açabilirsiniz.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={onOpenChat}
            className="gap-1.5 border-[#174d3d]/30 bg-white text-[#174d3d] hover:bg-[#eef7f4]"
          >
            <MessageSquare className="h-4 w-4" />
            Sohbet Ekranına Git
          </Button>
        </div>

        {isLive && !chatTableReady ? (
          <div className="mt-4 rounded-xl border border-[#e5c37a] bg-[#fff9ea] px-4 py-3 text-xs text-[#7c5210]">
            <strong>Veritabanı Geçişi Bekleniyor:</strong> Bulut sohbet tabloları
            henüz Supabase üzerinde oluşturulmamış.{' '}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px]">
              supabase/migrations/20261217_add_chat_and_ai_triage.sql
            </code>{' '}
            dosyasını Supabase SQL Editor’de bir kez çalıştırdığınızda 6 kanal,
            otomatik yayın ve Realtime senkronizasyon canlıya geçer.
          </div>
        ) : null}
      </div>

      {statusMsg ? (
        <output className="flex items-center gap-2 rounded-xl border border-[#a5d7c6] bg-[#ebf8f3] px-4 py-2.5 text-sm text-[#174d3d]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </output>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[#e5a8a3] bg-[#fdf0ef] px-4 py-2.5 text-sm text-[#8a231c]"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      ) : null}

      {/* Section 1: AI Provider & API Key Setup */}
      <section className="rounded-2xl border border-[#d6ded8] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceae2] pb-3">
          <div>
            <h4 className="flex items-center gap-2 text-base font-semibold text-[#182d27]">
              <KeyRound className="h-4 w-4 text-[#236b58]" />
              AI Sağlayıcı & API Anahtarı Bağlantısı
            </h4>
            <p className="text-xs text-[#5d706a]">
              Şantiye sohbetlerinde <code>@ai</code> soru-cevap ve akşam “Bugün
              Konuşulanları İşle” motorunu yapılandırın.
            </p>
          </div>
          {canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              {draft.mode !== 'manual' ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={testingConn || !liveReady}
                  onClick={() => void handleTestConnection()}
                  className="gap-1.5"
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', testingConn && 'animate-spin')}
                  />
                  {testingConn ? 'Test ediliyor…' : 'Bağlantıyı Test Et'}
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                disabled={savingConfig}
                onClick={() => void handleSaveAiConfig()}
                className="gap-1.5 bg-[#174d3d] text-white hover:bg-[#1f624e]"
              >
                <Save className="h-3.5 w-3.5" />
                {savingConfig ? 'Kaydediliyor…' : 'AI Ayarlarını Kaydet'}
              </Button>
            </div>
          ) : null}
        </div>

        {/* Mode Cards */}
        <fieldset className="mt-4">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5a6d67]">
            Çalışma Modu
          </legend>
          <div className="grid gap-3 md:grid-cols-3">
            {(
              [
                {
                  id: 'manual',
                  title: 'Faz 1 · Manuel Paket (Sıfır Maliyet)',
                  desc: 'API anahtarı gerekmez. Yerel @ai veri sorgulama + 1-tıkla prompt kopyala & JSON yapıştır.',
                  icon: Bot,
                },
                {
                  id: 'direct_byok',
                  title: 'Doğrudan API Anahtarı (Tarayıcı BYOK)',
                  desc: '10 öncü sağlayıcı + OpenRouter / özel uç nokta anahtarınızı yalnızca bu tarayıcıda saklayarak anında canlı AI kullanın.',
                  icon: KeyRound,
                },
                {
                  id: 'edge_function',
                  title: 'Supabase Edge Function (Ekip Geneli)',
                  desc: 'API anahtarı Supabase Secrets içinde kalır; yetkili tüm ekip üyeleri güvenle @ai kullanabilir.',
                  icon: Server,
                },
              ] as Array<{
                id: AiConnectionMode;
                title: string;
                desc: string;
                icon: typeof Bot;
              }>
            ).map((opt) => {
              const Icon = opt.icon;
              const selected = draft.mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canEdit}
                  onClick={() => setDraft((p) => ({ ...p, mode: opt.id }))}
                  className={cn(
                    'flex flex-col items-start rounded-xl border p-3.5 text-left transition',
                    selected
                      ? 'border-[#174d3d] bg-[#eef8f4] ring-1 ring-[#174d3d]/25'
                      : 'border-[#dce2dc] bg-[#fafaf7] hover:border-[#9eb9ae]',
                    !canEdit && 'cursor-not-allowed opacity-75',
                  )}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#182d27]">
                    <Icon className="h-4 w-4 text-[#236b58]" />
                    <span>{opt.title}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#52655f]">
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Direct BYOK fields */}
        {draft.mode === 'direct_byok' ? (
          <div className="mt-4 grid gap-4 rounded-xl border border-[#d6e5de] bg-[#f7fbf9] p-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="ai-provider-select"
                className="block text-xs font-semibold text-[#233a33]"
              >
                Yapay Zeka Sağlayıcısı
              </label>
              <select
                id="ai-provider-select"
                disabled={!canEdit}
                value={draft.provider}
                onChange={(e) => {
                  const provider = e.target.value as AiProviderId;
                  setDraft((p) => ({
                    ...p,
                    provider,
                    model: AI_PROVIDER_META[provider].defaultModel,
                    customBaseUrl: '',
                  }));
                  setLocalApiKey(loadLocalAiApiKey(provider));
                }}
                className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 text-sm text-[#182d27]"
              >
                <optgroup label="Öncü model sağlayıcıları">
                  {AI_PROVIDER_ORDER.filter(
                    (id) => AI_PROVIDER_META[id].group === 'frontier',
                  ).map((id) => (
                    <option key={id} value={id}>
                      {AI_PROVIDER_META[id].label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Ağ geçitleri">
                  {AI_PROVIDER_ORDER.filter(
                    (id) => AI_PROVIDER_META[id].group === 'gateway',
                  ).map((id) => (
                    <option key={id} value={id}>
                      {AI_PROVIDER_META[id].label}
                    </option>
                  ))}
                </optgroup>
              </select>
              <p className="mt-1 text-[11px] text-[#5c706a]">
                {AI_PROVIDER_META[draft.provider].docsHint}
              </p>
            </div>

            <div>
              <label
                htmlFor="ai-model-input"
                className="block text-xs font-semibold text-[#233a33]"
              >
                {draft.provider === 'azure_openai'
                  ? 'Dağıtım (Deployment) Adı'
                  : 'Model Adı'}
              </label>
              <input
                id="ai-model-input"
                type="text"
                list="ai-model-suggestions"
                disabled={!canEdit}
                value={draft.model}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, model: e.target.value }))
                }
                placeholder={AI_PROVIDER_META[draft.provider].defaultModel}
                className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 text-sm text-[#182d27]"
              />
              <datalist id="ai-model-suggestions">
                {AI_PROVIDER_META[draft.provider].models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </datalist>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {AI_PROVIDER_META[draft.provider].models.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!canEdit}
                    title={m.label}
                    onClick={() => setDraft((p) => ({ ...p, model: m.id }))}
                    className={cn(
                      'rounded-full border px-2 py-0.5 font-mono text-[10.5px] transition',
                      draft.model === m.id
                        ? 'border-[#174d3d] bg-[#174d3d] text-white'
                        : 'border-[#c9d6cf] bg-white text-[#33504a] hover:border-[#174d3d]',
                    )}
                  >
                    {m.id}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-2 rounded-lg border border-[#d6e2dc] bg-white px-3 py-2.5 text-[11.5px] text-[#33504a]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <span className="font-semibold text-[#182d27]">
                    Kimlik doğrulama:
                  </span>{' '}
                  <code className="rounded bg-[#f1f5f3] px-1 py-0.5 font-mono text-[11px]">
                    {AI_PROVIDER_META[draft.provider].authLabel}
                  </code>
                </span>
                {AI_PROVIDER_META[draft.provider].keyUrl ? (
                  <a
                    href={AI_PROVIDER_META[draft.provider].keyUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#236b58] underline-offset-2 hover:underline"
                  >
                    API anahtarı al →
                  </a>
                ) : null}
              </div>
              {AI_PROVIDER_META[draft.provider].browserCors ===
              'proxy_recommended' ? (
                <p className="mt-1.5 text-[11px] text-[#8a5a12]">
                  Bu sağlayıcı tarayıcıdan doğrudan çağrıya (CORS) izin
                  vermeyebilir. Bağlantı testi başarısız olursa
                  &quot;Supabase Edge Function&quot; modunu kullanın; anahtar
                  sunucu sırrı olarak saklanır.
                </p>
              ) : null}
            </div>

            {AI_PROVIDER_META[draft.provider].requiresBaseUrl ||
            AI_PROVIDER_META[draft.provider].wireFormat === 'openai_chat' ? (
              <div className="md:col-span-2">
                <label
                  htmlFor="ai-custom-base-url"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  {AI_PROVIDER_META[draft.provider].requiresBaseUrl
                    ? 'Uç Nokta / Base URL (zorunlu)'
                    : 'Base URL / Bölge (opsiyonel)'}
                </label>
                <input
                  id="ai-custom-base-url"
                  type="url"
                  disabled={!canEdit}
                  value={draft.customBaseUrl}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, customBaseUrl: e.target.value }))
                  }
                  placeholder={
                    AI_PROVIDER_META[draft.provider].defaultBaseUrl ||
                    'https://llm-gateway.ornek.com/v1'
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 text-sm text-[#182d27]"
                />
                <p className="mt-1 text-[11px] text-[#5c706a]">
                  {AI_PROVIDER_META[draft.provider].baseUrlHint}
                </p>
              </div>
            ) : null}

            <div className="md:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="ai-local-api-key"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  API Anahtarı (Yalnızca Bu Tarayıcıda Saklanır)
                </label>
                {localApiKey ? (
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      setLocalApiKey('');
                      saveLocalAiApiKey('', draft.provider);
                      setStatusMsg('Yerel API anahtarı bu tarayıcıdan silindi.');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#9e332a] hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    Anahtarı Temizle
                  </button>
                ) : null}
              </div>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id="ai-local-api-key"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  disabled={!canEdit}
                  value={localApiKey}
                  onChange={(e) => setLocalApiKey(e.target.value)}
                  placeholder={AI_PROVIDER_META[draft.provider].keyPlaceholder}
                  className="w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 font-mono text-sm text-[#182d27]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={showKey ? 'Anahtarı gizle' : 'Anahtarı göster'}
                  onClick={() => setShowKey((s) => !s)}
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#356355]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Güvenlik garantisi: API anahtarı asla Supabase veritabanına,
                GitHub deposuna veya diğer kullanıcıların cihazına gönderilmez.
              </p>
            </div>
          </div>
        ) : null}

        {/* Edge Function fields */}
        {draft.mode === 'edge_function' ? (
          <div className="mt-4 space-y-3 rounded-xl border border-[#d6e5de] bg-[#f7fbf9] p-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="ai-edge-url"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  Supabase Edge Function URL
                </label>
                <input
                  id="ai-edge-url"
                  type="url"
                  disabled={!canEdit}
                  value={draft.edgeFunctionUrl}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      edgeFunctionUrl: e.target.value,
                    }))
                  }
                  placeholder="https://<proje-ref>.supabase.co/functions/v1/ai-chat-triage"
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 text-sm text-[#182d27]"
                />
              </div>
              <div>
                <label
                  htmlFor="ai-edge-model"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  Model Geçersiz Kılma (Opsiyonel)
                </label>
                <input
                  id="ai-edge-model"
                  type="text"
                  disabled={!canEdit}
                  value={draft.model}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, model: e.target.value }))
                  }
                  placeholder={AI_PROVIDER_META[draft.provider].defaultModel}
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 text-sm text-[#182d27]"
                />
              </div>
              <div className="md:col-span-2">
                <label
                  htmlFor="ai-edge-provider"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  Sunucudaki Sağlayıcı (komutu hazırlamak için)
                </label>
                <select
                  id="ai-edge-provider"
                  disabled={!canEdit}
                  value={draft.provider}
                  onChange={(e) => {
                    const provider = e.target.value as AiProviderId;
                    setDraft((p) => ({
                      ...p,
                      provider,
                      model: AI_PROVIDER_META[provider].defaultModel,
                    }));
                  }}
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-2 text-sm text-[#182d27]"
                >
                  {AI_PROVIDER_ORDER.map((id) => (
                    <option key={id} value={id}>
                      {AI_PROVIDER_META[id].label} ·{' '}
                      {AI_PROVIDER_META[id].authLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="rounded-lg border border-[#cde0d7] bg-white px-3 py-2.5 text-xs text-[#3b524b]">
              <p className="font-semibold text-[#174d3d]">
                Tek Komutla Sunucu Tarafı Kurulum (Depoda Hazır):
              </p>
              <pre className="mt-1.5 overflow-x-auto rounded bg-[#182622] px-3 py-2 font-mono text-[11px] text-[#e5f5ee]">
{`supabase secrets set AI_PROVIDER=${AI_PROVIDER_META[draft.provider].edgeProviderValue} AI_MODEL=${draft.model.trim() || AI_PROVIDER_META[draft.provider].defaultModel} AI_API_KEY="ANAHTARINIZ"${AI_PROVIDER_META[draft.provider].requiresBaseUrl ? ' AI_BASE_URL="https://..."' : ''}
supabase functions deploy ai-chat-triage`}
              </pre>
            </div>
          </div>
        ) : null}

        {/* Behavior toggles & target modules */}
        <div className="mt-4 grid gap-4 border-t border-[#eceae2] pt-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="ai-inchat-mentions-toggle"
              aria-label="Sohbette @ai soru-cevap etkin"
              className="flex items-start gap-2.5 text-sm text-[#1b332c]"
            >
              <input
                id="ai-inchat-mentions-toggle"
                type="checkbox"
                disabled={!canEdit}
                checked={draft.allowInChatMentions}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    allowInChatMentions: e.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-[#b8cac2] accent-[#174d3d]"
              />
              <span>
                <strong className="block font-semibold">
                  Sohbette <code>@ai</code> Soru-Cevap Etkin
                </strong>
                <span className="text-xs text-[#576a64]">
                  Kullanıcılar yetkili oldukları veriler ve kanallar içinde{' '}
                  <code>@ai bugün kaç kişi çalıştı?</code> gibi sorular
                  sorabilir (RBAC kanal izolasyonu korunur).
                </span>
              </span>
            </label>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5a6d67]">
              AI İşleme Varsayılan Hedef Modülleri
            </legend>
            <div className="flex flex-wrap gap-2">
              {TRIAGE_MODULE_OPTIONS.map((opt) => {
                const checked = draft.defaultTriageModules[opt.key];
                return (
                  <label
                    key={opt.key}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition',
                      checked
                        ? 'border-[#89c9b3] bg-[#eaf7f2] text-[#174d3d]'
                        : 'border-[#d6ddd8] bg-white text-[#5d706a]',
                    )}
                  >
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={checked}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          defaultTriageModules: {
                            ...p.defaultTriageModules,
                            [opt.key]: e.target.checked,
                          },
                        }))
                      }
                      className="h-3.5 w-3.5 accent-[#174d3d]"
                    />
                    {opt.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>
      </section>

      {/* Section 1.5: Lock-Screen Mobile Push Notifications (Web Push · VAPID) */}
      <section className="rounded-2xl border border-[#d6ded8] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eceae2] pb-3">
          <div>
            <h4 className="flex items-center gap-2 text-base font-semibold text-[#182d27]">
              <BellRing className="h-4 w-4 text-[#236b58]" />
              Kilit Ekranı Mobil Push Bildirimleri (Web Push · VAPID)
            </h4>
            <p className="mt-0.5 text-xs text-[#5d706a]">
              Canlı sohbet akışı (Broadcast + Realtime + otomatik delta eşitleme)
              ve tarayıcı içi ses/rozet uyarıları hiçbir ek kurulum olmadan
              çalışır. Telefon kilitliyken veya uygulama tamamen kapalıyken
              bildirim düşmesi için aşağıdaki VAPID genel anahtarını ve Supabase
              Edge Function bağlantısını etkinleştirin.
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              'text-[11px]',
              draft.webPushEnabled && draft.webPushVapidPublicKey.trim()
                ? 'border-[#9cd0be] bg-[#ebf7f2] text-[#155a44]'
                : 'border-[#d6ddd8] bg-[#f7f9f8] text-[#5c706a]',
            )}
          >
            {draft.webPushEnabled && draft.webPushVapidPublicKey.trim()
              ? 'Mobil Push Hazır'
              : 'Opsiyonel · Kuruluma Hazır'}
          </Badge>
        </div>

        <div className="mt-4 space-y-4">
          <label
            htmlFor="web-push-enabled-toggle"
            aria-label="Kilit ekranı mobil Web Push bildirimlerini etkinleştir"
            className="flex items-start gap-2.5 text-sm text-[#1b332c]"
          >
            <input
              id="web-push-enabled-toggle"
              type="checkbox"
              disabled={!canEdit}
              checked={draft.webPushEnabled}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  webPushEnabled: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 rounded border-[#b8cac2] accent-[#174d3d]"
            />
            <span>
              <strong className="block font-semibold">
                Kilit Ekranı Web Push Bildirimlerini Etkinleştir
              </strong>
              <span className="text-xs text-[#576a64]">
                Etkinleştirildiğinde ekip üyeleri Sohbet üstündeki{' '}
                <strong>Bildirimleri Aç</strong> düğmesiyle telefonlarını
                abone edebilir; yalnızca okumaya yetkili oldukları kanallardan
                (gizli <code>#yonetim</code> izole edilerek) bildirim alırlar.
              </span>
            </span>
          </label>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label
                htmlFor="web-push-vapid-public-key"
                className="mb-1 block text-xs font-semibold text-[#233d35]"
              >
                VAPID Public Key (Genel Anahtar)
              </label>
              <input
                id="web-push-vapid-public-key"
                type="text"
                disabled={!canEdit}
                value={draft.webPushVapidPublicKey}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    webPushVapidPublicKey: e.target.value,
                  }))
                }
                placeholder="BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFg..."
                className="w-full rounded-lg border border-[#cedad4] bg-white px-3 py-2 font-mono text-xs text-[#193029] placeholder:text-[#90a29c] disabled:bg-[#f6f8f6]"
              />
              <p className="mt-1 text-[11px] text-[#60736d]">
                Bu yalnızca genel (public) anahtardır; proje ayarında güvenle
                saklanır. Gizli (private) anahtar asla buraya yazılmaz, yalnızca
                Supabase Secrets içine konur.
              </p>
            </div>

            <div>
              <label
                htmlFor="web-push-function-url"
                className="mb-1 block text-xs font-semibold text-[#233d35]"
              >
                Supabase Push Edge Function URL (Opsiyonel)
              </label>
              <input
                id="web-push-function-url"
                type="url"
                disabled={!canEdit}
                value={draft.pushFunctionUrl}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    pushFunctionUrl: e.target.value,
                  }))
                }
                placeholder={
                  defaultPushFunctionUrl ||
                  'https://<proje>.supabase.co/functions/v1/send-chat-push'
                }
                className="w-full rounded-lg border border-[#cedad4] bg-white px-3 py-2 font-mono text-xs text-[#193029] placeholder:text-[#90a29c] disabled:bg-[#f6f8f6]"
              />
              <p className="mt-1 text-[11px] text-[#60736d]">
                Boş bırakılırsa bağlı Supabase projesinin{' '}
                <code>/functions/v1/send-chat-push</code> adresi otomatik
                kullanılır.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <Button
                type="button"
                size="sm"
                disabled={savingConfig}
                onClick={() => void handleSaveAiConfig()}
                className="gap-1.5 bg-[#174d3d] text-white hover:bg-[#1f624e]"
              >
                <Save className="h-3.5 w-3.5" />
                {savingConfig ? 'Kaydediliyor…' : 'Push & AI Ayarlarını Kaydet'}
              </Button>
            ) : null}
            {onSendTestPush ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                  testingPush ||
                  !isLive ||
                  !draft.webPushEnabled ||
                  !draft.webPushVapidPublicKey.trim()
                }
                onClick={() => void handleSendTestPushClick()}
                className="gap-1.5 border-[#cedad4] bg-white text-[#174d3d]"
              >
                <Send className="h-3.5 w-3.5" />
                {testingPush ? 'Gönderiliyor…' : 'Test Push Gönder'}
              </Button>
            ) : null}
          </div>

          {pushFeedback ? (
            <output
              className={cn(
                'block rounded-xl border px-3 py-2 text-xs',
                pushFeedback.ok
                  ? 'border-[#9ed0be] bg-[#ebf7f2] text-[#155a44]'
                  : 'border-[#e8b4ae] bg-[#fff4f3] text-[#9b2c23]',
              )}
            >
              {pushFeedback.message}
            </output>
          ) : null}

          <div className="rounded-xl border border-[#dfe7e3] bg-[#f8faf8] p-3.5 text-xs text-[#3f5750]">
            <div className="flex items-center gap-1.5 font-semibold text-[#174d3d]">
              <Smartphone className="h-3.5 w-3.5" />
              Tek Seferlik 3 Adımda Kilit Ekranı Push Kurulumu
            </div>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-[#162722] p-3 font-mono text-[11px] leading-relaxed text-[#dff4ea]">
{`# 1. VAPID anahtar çifti üretin (Public Key'i yukarıya yapıştırın)
npx web-push generate-vapid-keys

# 2. Gizli anahtarı Supabase Edge Function Secrets içine tanımlayın
supabase secrets set VAPID_PUBLIC_KEY="<public>" VAPID_PRIVATE_KEY="<private>" VAPID_SUBJECT="mailto:yonetici@example.com"

# 3. Repodaki hazır Edge Function'ı dağıtın
supabase functions deploy send-chat-push`}
            </pre>
            <p className="mt-2 text-[11px] text-[#576a64]">
              <strong>Not:</strong> Android ve masaüstü tarayıcılar doğrudan
              abone olabilir. <strong>iPhone / iPad (iOS 16.4+)</strong>{' '}
              kullanıcıları Safari’den{' '}
              <strong>Paylaş → Ana Ekrana Ekle</strong> yapıp uygulamayı ana
              ekrandan açtığında kilit ekranı bildirimleri aktif olur.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Chat Channels RBAC & Configuration */}
      <section className="rounded-2xl border border-[#d6ded8] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eceae2] pb-3">
          <div>
            <h4 className="flex items-center gap-2 text-base font-semibold text-[#182d27]">
              <MessageSquare className="h-4 w-4 text-[#236b58]" />
              Sohbet Kanalları & Kanal Bazlı Erişim ({channels.length})
            </h4>
            <p className="text-xs text-[#5d706a]">
              Hangi profilin hangi kanalı görebileceğini, yazabileceğini ve AI
              taramasına dahil edileceğini yönetin.
            </p>
          </div>
          {canEdit ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={startNewChannel}
              className="gap-1.5 border-[#174d3d]/30 text-[#174d3d]"
            >
              <Plus className="h-3.5 w-3.5" />
              Yeni Kanal Ekle
            </Button>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {channels.map((ch) => {
            const kindMeta = CHANNEL_KIND_META[ch.kind];
            return (
              <div
                key={ch.id}
                className={cn(
                  'rounded-xl border p-3.5 transition',
                  ch.isArchived
                    ? 'border-[#e4e4de] bg-[#f8f8f5] opacity-65'
                    : ch.isSensitiveInternal
                      ? 'border-[#e4c6c0] bg-[#fffaf9]'
                      : 'border-[#dce3de] bg-[#fbfcfa]',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#e9f3ee] text-[#174d3d]">
                      {renderChannelIcon(ch.icon)}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[#172c26]">
                          {ch.name}
                        </span>
                        <span className="font-mono text-[11px] text-[#667872]">
                          #{ch.slug}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-1">
                        <Badge
                          variant="outline"
                          className={cn('text-[10px]', kindMeta.badgeClass)}
                        >
                          {kindMeta.label}
                        </Badge>
                        {ch.isSensitiveInternal ? (
                          <Badge
                            variant="outline"
                            className="border-[#e2a8a0] bg-[#fdeeed] text-[10px] text-[#8d2820]"
                          >
                            İç Gizli · AI Sızıntı Kalkanı
                          </Badge>
                        ) : null}
                        {ch.aiTriageEnabled ? (
                          <Badge
                            variant="outline"
                            className="border-[#b4dacb] bg-[#ebf7f2] text-[10px] text-[#1a5745]"
                          >
                            AI Tarama Açık
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  {canEdit ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => startEditChannel(ch)}
                      className="h-7 px-2 text-xs text-[#174d3d]"
                    >
                      Düzenle
                    </Button>
                  ) : null}
                </div>
                {ch.description ? (
                  <p className="mt-2 text-xs text-[#546761]">
                    {ch.description}
                  </p>
                ) : null}
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#eceee9] pt-2 text-[11px] text-[#556963]">
                  <span>
                    <strong>Okuma:</strong> {ch.readProfileIds.join(', ')}
                  </span>
                  <span>
                    <strong>Yazma:</strong> {ch.writeProfileIds.join(', ')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Channel Editor */}
        {canEdit && (editingChannelId || newChannelOpen) ? (
          <div className="mt-4 rounded-xl border-2 border-[#174d3d]/30 bg-[#f7fbf9] p-4">
            <h5 className="text-sm font-semibold text-[#174d3d]">
              {newChannelOpen
                ? 'Yeni Sohbet Kanalı Oluştur'
                : `Kanalı Düzenle: #${channelDraft.slug}`}
            </h5>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <div>
                <label
                  htmlFor="ch-edit-name"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  Kanal Adı
                </label>
                <input
                  id="ch-edit-name"
                  type="text"
                  value={channelDraft.name}
                  onChange={(e) =>
                    setChannelDraft((p) => ({
                      ...p,
                      name: e.target.value,
                      slug: newChannelOpen
                        ? slugifyChatChannel(e.target.value)
                        : p.slug,
                    }))
                  }
                  placeholder="Örn. Kalite & İSG"
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="ch-edit-kind"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  Kanal Türü
                </label>
                <select
                  id="ch-edit-kind"
                  value={channelDraft.kind}
                  onChange={(e) =>
                    setChannelDraft((p) => ({
                      ...p,
                      kind: e.target.value as ChatChannelKind,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-1.5 text-sm"
                >
                  <option value="standard">Standart Kanal</option>
                  <option value="broadcast">
                    Genel Duyuru (Tüm Gruplara Yayın)
                  </option>
                  <option value="manpower">
                    Puantaj (Otomatik Ayrıştırma)
                  </option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="ch-edit-icon"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  İkon
                </label>
                <select
                  id="ch-edit-icon"
                  value={channelDraft.icon}
                  onChange={(e) =>
                    setChannelDraft((p) => ({
                      ...p,
                      icon: e.target.value as ChatChannelIcon,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-1.5 text-sm"
                >
                  <option value="hard-hat">Baret (Saha)</option>
                  <option value="megaphone">Megafon (Duyuru)</option>
                  <option value="compass">Pusula (Proje Müdürleri)</option>
                  <option value="shield">Kalkan (Yönetim)</option>
                  <option value="truck">Tedarik / Taşeron</option>
                  <option value="users">Ekip / Puantaj</option>
                  <option value="message-square">Genel Sohbet</option>
                </select>
              </div>
              <div className="md:col-span-3">
                <label
                  htmlFor="ch-edit-desc"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  Açıklama
                </label>
                <input
                  id="ch-edit-desc"
                  type="text"
                  value={channelDraft.description}
                  onChange={(e) =>
                    setChannelDraft((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <fieldset className="rounded-lg border border-[#d6e3dc] bg-white p-3">
                <legend className="px-1 text-xs font-semibold text-[#233a33]">
                  Okuyabilen İzin Profilleri
                </legend>
                <div className="mt-1 flex flex-wrap gap-2">
                  {permissionProfiles.map((prof) => (
                    <label
                      key={`read-${prof.id}`}
                      className="inline-flex items-center gap-1.5 text-xs text-[#223932]"
                    >
                      <input
                        type="checkbox"
                        checked={channelDraft.readProfileIds.includes(prof.id)}
                        disabled={prof.id === 'admin'}
                        onChange={() =>
                          toggleProfileInList('readProfileIds', prof.id)
                        }
                        className="h-3.5 w-3.5 accent-[#174d3d]"
                      />
                      {prof.name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="rounded-lg border border-[#d6e3dc] bg-white p-3">
                <legend className="px-1 text-xs font-semibold text-[#233a33]">
                  Yazabilen İzin Profilleri
                </legend>
                <div className="mt-1 flex flex-wrap gap-2">
                  {permissionProfiles
                    .filter((prof) => prof.baseLevel !== 'viewer')
                    .map((prof) => (
                      <label
                        key={`write-${prof.id}`}
                        className="inline-flex items-center gap-1.5 text-xs text-[#223932]"
                      >
                        <input
                          type="checkbox"
                          checked={channelDraft.writeProfileIds.includes(
                            prof.id,
                          )}
                          disabled={prof.id === 'admin'}
                          onChange={() =>
                            toggleProfileInList('writeProfileIds', prof.id)
                          }
                          className="h-3.5 w-3.5 accent-[#174d3d]"
                        />
                        {prof.name}
                      </label>
                    ))}
                </div>
              </fieldset>
            </div>

            <div className="mt-3 grid gap-3 md:grid-cols-2">
              <div>
                <label
                  htmlFor="ch-edit-extra-emails"
                  className="block text-xs font-semibold text-[#233a33]"
                >
                  Özel Yetkili E-postalar (virgülle ayırın — ör. seçili PM)
                </label>
                <input
                  id="ch-edit-extra-emails"
                  type="text"
                  value={extraEmailsText}
                  onChange={(e) => setExtraEmailsText(e.target.value)}
                  placeholder="pm@firma.com, koordinasyon@firma.com"
                  className="mt-1 w-full rounded-lg border border-[#c9d6cf] bg-white px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-4">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#1d342d]">
                  <input
                    type="checkbox"
                    checked={channelDraft.aiTriageEnabled}
                    onChange={(e) =>
                      setChannelDraft((p) => ({
                        ...p,
                        aiTriageEnabled: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#174d3d]"
                  />
                  Varsayılan AI Taramasına Dahil Et
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#8a261e]">
                  <input
                    type="checkbox"
                    checked={channelDraft.isSensitiveInternal}
                    onChange={(e) =>
                      setChannelDraft((p) => ({
                        ...p,
                        isSensitiveInternal: e.target.checked,
                      }))
                    }
                    className="h-3.5 w-3.5 accent-[#9b2c23]"
                  />
                  İç Gizli Kanal (AI Sızıntı Uyarısı)
                </label>
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditingChannelId(null);
                  setNewChannelOpen(false);
                }}
              >
                Vazgeç
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingChannel}
                onClick={() => void handleSaveChannelSubmit()}
                className="bg-[#174d3d] text-white hover:bg-[#1f624e]"
              >
                {savingChannel ? 'Kaydediliyor…' : 'Kanalı Kaydet'}
              </Button>
            </div>
          </div>
        ) : null}
      </section>

      {/* Section 3: AI Triage Audit History */}
      <section className="rounded-2xl border border-[#d6ded8] bg-white p-5 shadow-xs">
        <h4 className="flex items-center gap-2 text-base font-semibold text-[#182d27]">
          <Bot className="h-4 w-4 text-[#236b58]" />
          Son AI Sohbet İşleme Kayıtları ({runs.length})
        </h4>
        {runs.length === 0 ? (
          <p className="mt-2 text-xs text-[#5d706a]">
            Henüz sohbetten işlenmiş AI kaydı bulunmuyor. Sohbet ekranındaki{' '}
            <strong>AI İşle / Paketle</strong> düğmesiyle gün sonu konuşmalarını
            Kanban, Mahal QA/QC, Puantaj ve İş Planına aktarabilirsiniz.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5e8e2] text-[#5c706a]">
                  <th className="py-2 pr-3 font-semibold">Tarih</th>
                  <th className="py-2 pr-3 font-semibold">İşleyen</th>
                  <th className="py-2 pr-3 font-semibold">Kanallar</th>
                  <th className="py-2 pr-3 font-semibold">Mesaj</th>
                  <th className="py-2 pr-3 font-semibold">Motor</th>
                  <th className="py-2 font-semibold">Uygulanan Özet</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef0eb]">
                {runs.slice(0, 15).map((run) => (
                  <tr key={run.id} className="text-[#20352e]">
                    <td className="whitespace-nowrap py-2 pr-3 text-[#5b6f68]">
                      {formatAuditDate(run.createdAt)}
                    </td>
                    <td className="py-2 pr-3 font-medium">
                      {run.triggeredByName || run.triggeredByEmail}
                    </td>
                    <td className="py-2 pr-3">
                      {run.channelNames.join(', ') || '—'}
                    </td>
                    <td className="py-2 pr-3">{run.messageCount}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[#4b625b]">
                      {run.provider}
                      {run.modelName ? ` · ${run.modelName}` : ''}
                    </td>
                    <td className="py-2">{run.appliedSummary || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
