'use client';

import { useEffect, useState, type SyntheticEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Mail,
  Package,
  Send,
  ShieldAlert,
  Users,
  Webhook,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getPortalUrl } from '@/lib/app-config';
import {
  buildDailyDigestMailto,
  formatDailyDigestWhatsApp,
  normalizeWebhookConfig,
  type DailyAlertCategory,
  type DailyAlertItem,
  type DailyDigestResult,
  type DailyRoleDigestGroup,
  type DailyWebhookConfig,
} from '@/lib/daily-digest';
import { formatAuditDate, formatDate, type View } from '@/lib/format';
import { cn } from '@/lib/utils';

type PanelTab = 'alerts' | 'roles' | 'webhook';
type CategoryFilter = 'all' | DailyAlertCategory;

const CATEGORY_META: Record<
  DailyAlertCategory,
  {
    label: string;
    chipLabel: string;
    badgeClass: string;
    icon: typeof AlertTriangle;
  }
> = {
  room_conflict: {
    label: 'Onay Çakışması',
    chipLabel: 'Çakışma',
    badgeClass: 'border-[#efc4b8] bg-[#fff1ed] text-[#9e3322]',
    icon: ShieldAlert,
  },
  kanban_deadline: {
    label: '48s Termin / Kanban',
    chipLabel: '48s Termin',
    badgeClass: 'border-[#f0c7ab] bg-[#fff3ea] text-[#9c4215]',
    icon: AlertTriangle,
  },
  room_quorum: {
    label: '3/3 Onay Eksik',
    chipLabel: '3/3 Onay',
    badgeClass: 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
    icon: Users,
  },
  procurement_risk: {
    label: 'Tedarik Riski',
    chipLabel: 'Tedarik',
    badgeClass: 'border-[#bfd6ea] bg-[#eef6fc] text-[#1f527d]',
    icon: Package,
  },
  task_delay: {
    label: 'Takvim Gecikmesi',
    chipLabel: 'Takvim',
    badgeClass: 'border-[#d6d3eb] bg-[#f4f3fb] text-[#4b3e7c]',
    icon: CalendarClock,
  },
};

const VIEW_DESTINATIONS: Record<View, string> = {
  overview: 'Genel Bakışa Git',
  drawings: 'Pafta & Plana Git',
  plan: 'İş Programına Git',
  rooms: 'Mahal Listesine Git',
  procurement: 'Tedarik Zincirine Git',
  reports: 'Raporlara Git',
  documents: 'Belgelere Git',
  coordination: 'Kanban Panosuna Git',
  chat: 'Sohbete Git',
  admin: 'Künye & Yönetime Git',
};

function severityBadge(severity: DailyAlertItem['severity']): {
  label: string;
  className: string;
} {
  if (severity === 'critical') {
    return {
      label: 'Kritik',
      className: 'border-[#e8b4aa] bg-[#fff0ed] text-[#9f3124]',
    };
  }
  if (severity === 'warning') {
    return {
      label: 'Uyarı',
      className: 'border-[#efd19d] bg-[#fff5df] text-[#9a681e]',
    };
  }
  return {
    label: 'Bilgi',
    className: 'border-[#c8dfd3] bg-[#eef8f3] text-[#1f5c4a]',
  };
}

function formatRemainingPill(
  dueDate: string | null,
  daysRemaining: number | null,
): string | null {
  if (daysRemaining !== null) {
    if (daysRemaining < 0) return `${Math.abs(daysRemaining)} gün gecikmiş`;
    if (daysRemaining === 0) return 'Bugün son gün';
    if (daysRemaining === 1) return 'Yarın son gün';
    return `${daysRemaining} gün kaldı`;
  }
  if (dueDate) {
    return `Termin: ${formatDate(dueDate)}`;
  }
  return null;
}

function formatRoleClipboardText(
  group: DailyRoleDigestGroup,
  projectName: string,
  generatedDate: string,
): string {
  const header = `*${projectName} — ${group.roleTitle} Günlük Özeti (${formatDate(generatedDate)})*`;
  const counts = `🚨 ${group.criticalCount} Kritik · ⚠️ ${group.warningCount} Uyarı · Toplam ${group.items.length} kalem`;
  if (group.items.length === 0) {
    return `${header}\n${counts}\n\n✅ Bu rol için bugün bekleyen kritik/uyarı maddesi bulunmuyor.`;
  }
  const lines = group.items.slice(0, 15).map((item) => {
    const sev = item.severity === 'critical' ? 'KRİTİK' : 'UYARI';
    return `• [${sev}] ${item.code} — ${item.title}\n  ${item.detail}`;
  });
  if (group.items.length > 15) {
    lines.push(`… ve +${group.items.length - 15} ek madde portalda.`);
  }
  const portalUrl = getPortalUrl();
  return portalUrl
    ? `${header}\n${counts}\n\n${lines.join('\n')}\n\n🔗 ${portalUrl}`
    : `${header}\n${counts}\n\n${lines.join('\n')}`;
}

export function DailyAlertsPanel({
  open,
  onClose,
  digest,
  projectName,
  webhookConfig,
  canEdit,
  onSaveWebhookConfig,
  onTriggerSendWebhook,
  onOpenRoom,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  digest: DailyDigestResult;
  projectName: string;
  webhookConfig: DailyWebhookConfig;
  canEdit: boolean;
  onSaveWebhookConfig: (next: DailyWebhookConfig) => Promise<void> | void;
  onTriggerSendWebhook: () => Promise<void>;
  onOpenRoom: (roomCode: string) => void;
  onNavigate: (view: View) => void;
}) {
  const [activeTab, setActiveTab] = useState<PanelTab>('alerts');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [copiedRoleKey, setCopiedRoleKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');

  const [draftOverrides, setDraftOverrides] = useState<
    Partial<DailyWebhookConfig>
  >({});
  const [savingConfig, setSavingConfig] = useState(false);
  const [sendingWebhook, setSendingWebhook] = useState(false);
  const [webhookStatusMsg, setWebhookStatusMsg] = useState('');
  const [webhookErrorMsg, setWebhookErrorMsg] = useState('');

  const formConfig: DailyWebhookConfig = {
    ...webhookConfig,
    ...draftOverrides,
  };
  const hasUnsavedChanges = Object.keys(draftOverrides).length > 0;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const filteredItems =
    categoryFilter === 'all'
      ? digest.items
      : digest.items.filter((item) => item.category === categoryFilter);

  function handleNavigateItem(item: DailyAlertItem) {
    if (item.roomCode) {
      onOpenRoom(item.roomCode);
      onClose();
      return;
    }
    onNavigate(item.targetView);
    onClose();
  }

  async function handleCopyWhatsApp() {
    setCopyError('');
    try {
      const text = formatDailyDigestWhatsApp(digest, projectName);
      await navigator.clipboard.writeText(text);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2600);
    } catch {
      setCopyError('Pano erişimi engellendi; lütfen tekrar deneyin.');
    }
  }

  async function handleCopyRoleDigest(
    copyId: string,
    group: DailyRoleDigestGroup,
  ) {
    setCopyError('');
    try {
      const text = formatRoleClipboardText(
        group,
        projectName,
        digest.generatedDate,
      );
      await navigator.clipboard.writeText(text);
      setCopiedRoleKey(copyId);
      setTimeout(() => setCopiedRoleKey(null), 2400);
    } catch {
      setCopyError('Pano erişimi engellendi; lütfen tekrar deneyin.');
    }
  }

  function validateWebhookUrlIfNeeded(cfg: DailyWebhookConfig): string | null {
    const cleanUrl = cfg.webhookUrl.trim();
    if (!cleanUrl) {
      return cfg.enabled
        ? 'Webhook etkinleştirildiğinde geçerli bir http:// veya https:// URL adresi gereklidir.'
        : null;
    }
    if (!/^https?:\/\//i.test(cleanUrl)) {
      return 'Webhook URL adresi http:// veya https:// ile başlamalıdır.';
    }
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return 'Webhook URL adresi http:// veya https:// ile başlamalıdır.';
      }
    } catch {
      return 'Geçerli bir webhook URL adresi girin.';
    }
    return null;
  }

  async function handleSaveWebhook(event: SyntheticEvent) {
    event.preventDefault();
    if (!canEdit || savingConfig || sendingWebhook) return;
    setWebhookErrorMsg('');
    setWebhookStatusMsg('');

    const normalized = normalizeWebhookConfig(formConfig);
    const urlError = validateWebhookUrlIfNeeded(normalized);
    if (urlError) {
      setWebhookErrorMsg(urlError);
      return;
    }

    setSavingConfig(true);
    try {
      await onSaveWebhookConfig(normalized);
      setDraftOverrides({});
      setWebhookStatusMsg('Günlük webhook ayarları kaydedildi.');
    } catch (error) {
      setWebhookErrorMsg(
        error instanceof Error
          ? error.message
          : 'Webhook ayarları kaydedilemedi.',
      );
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleTriggerSend() {
    if (!canEdit || savingConfig || sendingWebhook) return;
    setWebhookErrorMsg('');
    setWebhookStatusMsg('');

    const normalized = normalizeWebhookConfig(formConfig);
    if (!normalized.webhookUrl.trim()) {
      setWebhookErrorMsg('Gönderim için önce bir Webhook URL adresi girin.');
      return;
    }
    const urlError = validateWebhookUrlIfNeeded(normalized);
    if (urlError) {
      setWebhookErrorMsg(urlError);
      return;
    }

    setSendingWebhook(true);
    try {
      if (hasUnsavedChanges) {
        await onSaveWebhookConfig(normalized);
        setDraftOverrides({});
      }
      await onTriggerSendWebhook();
      setWebhookStatusMsg('Günlük özet webhook adresine başarıyla gönderildi.');
    } catch (error) {
      setWebhookErrorMsg(
        error instanceof Error
          ? error.message
          : 'Webhook gönderimi sırasında hata oluştu.',
      );
    } finally {
      setSendingWebhook(false);
    }
  }

  const filterChips: ReadonlyArray<{
    id: CategoryFilter;
    label: string;
    count: number;
  }> = [
    { id: 'all', label: 'Tümü', count: digest.totalCount },
    {
      id: 'room_conflict',
      label: 'Çakışma',
      count: digest.countsByCategory.room_conflict,
    },
    {
      id: 'kanban_deadline',
      label: '48s Termin',
      count: digest.countsByCategory.kanban_deadline,
    },
    {
      id: 'room_quorum',
      label: '3/3 Onay',
      count: digest.countsByCategory.room_quorum,
    },
    {
      id: 'procurement_risk',
      label: 'Tedarik',
      count: digest.countsByCategory.procurement_risk,
    },
    {
      id: 'task_delay',
      label: 'Takvim',
      count: digest.countsByCategory.task_delay,
    },
  ];

  const lastSentText = webhookConfig.lastSentAt
    ? `Son gönderim: ${formatAuditDate(webhookConfig.lastSentAt)}${webhookConfig.lastSentDate ? ` (${formatDate(webhookConfig.lastSentDate)})` : ''}`
    : webhookConfig.lastSentDate
      ? `Son gönderim tarihi: ${formatDate(webhookConfig.lastSentDate)}`
      : 'Henüz günlük özet webhook gönderimi yapılmadı.';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 sm:p-5">
      <button
        type="button"
        onClick={onClose}
        aria-label="Günlük uyarı panelini kapat"
        className="fixed inset-0 bg-[#10241f]/65 backdrop-blur-xs"
      />
      <dialog
        open
        aria-label="Günlük Uyarı ve Özet Merkezi"
        className="relative z-10 m-0 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#d6e4dd] bg-[#f8fbf9] p-0 text-[#203230] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e0eae4] bg-white px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#9a6b2b]">
              <BellRing className="h-3.5 w-3.5 shrink-0" />
              <span>
                Günlük Uyarı Merkezi · {formatDate(digest.generatedDate)}
              </span>
            </p>
            <h2 className="mt-1 truncate text-base font-bold tracking-[-0.02em] text-[#18352e] sm:text-lg">
              {projectName}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge
                variant="outline"
                className="border-[#e8b4aa] bg-[#fff0ed] text-[10px] font-bold text-[#9f3124]"
              >
                {digest.criticalCount} Kritik
              </Badge>
              <Badge
                variant="outline"
                className="border-[#efd19d] bg-[#fff5df] text-[10px] font-bold text-[#9a681e]"
              >
                {digest.warningCount} Uyarı
              </Badge>
              <Badge
                variant="outline"
                className="border-[#d4e1da] bg-[#f3f8f5] text-[10px] font-semibold text-[#3f5e54]"
              >
                {digest.totalCount} Aktif Kayıt
              </Badge>
              {digest.stats.delayedTasksTotalCount > 0 ? (
                <Badge
                  variant="outline"
                  className="border-[#d6d3eb] bg-[#f4f3fb] text-[10px] font-semibold text-[#4b3e7c]"
                >
                  {digest.stats.delayedTasksTotalCount} Gecikmeli Takvim Görevi
                </Badge>
              ) : null}
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Günlük uyarı merkezini kapat"
            className="h-9 w-9 shrink-0 rounded-xl text-[#355249] hover:bg-[#eef5f1]"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* 3 Tabs */}
        <div
          role="tablist"
          aria-label="Günlük uyarı görünümleri"
          className="flex items-center gap-1.5 overflow-x-auto border-b border-[#e3ece7] bg-[#f3f8f5] px-4 py-2.5 sm:px-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'alerts'}
            onClick={() => setActiveTab('alerts')}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition',
              activeTab === 'alerts'
                ? 'border-[#236b58] bg-[#236b58] text-white shadow-xs'
                : 'border-[#d6e2dc] bg-white text-[#355249] hover:bg-[#eaf4ef]',
            )}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Acil Uyarılar ({digest.totalCount})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'roles'}
            onClick={() => setActiveTab('roles')}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition',
              activeTab === 'roles'
                ? 'border-[#236b58] bg-[#236b58] text-white shadow-xs'
                : 'border-[#d6e2dc] bg-white text-[#355249] hover:bg-[#eaf4ef]',
            )}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Kişi Bazlı ({digest.roleGroups.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'webhook'}
            onClick={() => setActiveTab('webhook')}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition',
              activeTab === 'webhook'
                ? 'border-[#236b58] bg-[#236b58] text-white shadow-xs'
                : 'border-[#d6e2dc] bg-white text-[#355249] hover:bg-[#eaf4ef]',
            )}
          >
            <Webhook className="h-3.5 w-3.5" />
            <span>Otomatik Webhook</span>
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {copyError ? (
            <p
              role="alert"
              className="mb-3 rounded-xl border border-[#f0c9bd] bg-[#fff5f2] px-3 py-2 text-xs font-semibold text-[#a43825]"
            >
              {copyError}
            </p>
          ) : null}

          {activeTab === 'alerts' ? (
            <div className="space-y-4">
              {/* Filter chips + WhatsApp copy */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {filterChips.map((chip) => {
                    const isSelected = categoryFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setCategoryFilter(chip.id)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition',
                          isSelected
                            ? 'border-[#18352e] bg-[#18352e] text-white'
                            : 'border-[#d4e1da] bg-white text-[#3b574e] hover:bg-[#edf6f1]',
                        )}
                      >
                        <span>
                          {chip.id === 'all'
                            ? `Tümü (${chip.count})`
                            : `${chip.label} (${chip.count})`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <Button
                  type="button"
                  onClick={() => void handleCopyWhatsApp()}
                  className="h-9 shrink-0 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1c5647]"
                >
                  {copiedWhatsApp ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Kopyalandı</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5" />
                      <span>WhatsApp Günlük Özeti Kopyala</span>
                    </>
                  )}
                </Button>
              </div>

              {copiedWhatsApp ? (
                <output className="block rounded-xl border border-[#c6e1d3] bg-[#eef8f2] px-3 py-2 text-xs font-semibold text-[#1f5c4a]">
                  WhatsApp günlük özeti panoya kopyalandı.
                </output>
              ) : null}

              {filteredItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#cce0d5] bg-white px-4 py-10 text-center">
                  <CheckCircle2 className="h-7 w-7 text-[#277860]" />
                  <p className="mt-2 text-sm font-bold text-[#1f3a33]">
                    Bu filtrede aktif uyarı bulunmuyor
                  </p>
                  <p className="mt-1 text-xs text-[#5d746c]">
                    Tüm kritik terminler, onay çakışmaları ve tedarik paketleri
                    kontrol altında görünüyor.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredItems.map((item) => {
                    const sev = severityBadge(item.severity);
                    const cat = CATEGORY_META[item.category];
                    const CatIcon = cat.icon;
                    const duePill = formatRemainingPill(
                      item.dueDate,
                      item.daysRemaining,
                    );
                    const destinationLabel = item.roomCode
                      ? `${item.roomCode} Mahal Kartını Aç`
                      : VIEW_DESTINATIONS[item.targetView];

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavigateItem(item)}
                        className="group block w-full rounded-2xl border border-[#dce7e1] bg-white p-3.5 text-left transition hover:border-[#236b58] hover:bg-[#f9fcfa] hover:shadow-[0_6px_20px_rgba(24,53,46,0.06)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-extrabold',
                                sev.className,
                              )}
                            >
                              {sev.label}
                            </span>
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold',
                                cat.badgeClass,
                              )}
                            >
                              <CatIcon className="h-3 w-3 shrink-0" />
                              <span>{cat.chipLabel}</span>
                            </span>
                            <span className="rounded-md border border-[#dde7e2] bg-[#f4f8f6] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1f3d35]">
                              {item.code}
                            </span>
                          </div>

                          {duePill ? (
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-bold',
                                item.daysRemaining !== null &&
                                  item.daysRemaining <= 0
                                  ? 'bg-[#fff0ed] text-[#9f3124]'
                                  : 'bg-[#f1f5f3] text-[#49635a]',
                              )}
                            >
                              {duePill}
                            </span>
                          ) : null}
                        </div>

                        <p className="mt-2 text-xs font-bold leading-snug text-[#1b332d] sm:text-[13px]">
                          {item.title}
                        </p>
                        <p className="mt-1 break-words text-[11px] leading-relaxed text-[#526a62]">
                          {item.detail}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf3ef] pt-2 text-[10px]">
                          <span className="font-semibold text-[#5b726a]">
                            Sorumlu: {item.ownerLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-[#236b58] group-hover:underline">
                            <span>{destinationLabel}</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {activeTab === 'roles' ? (
            <div className="space-y-3.5">
              {digest.roleGroups.map((group) => {
                const groupMailto = buildDailyDigestMailto(
                  group.emails.map((e) => e.email).join(','),
                  group.roleTitle,
                  group.items,
                  projectName,
                );
                const roleCopyId = `role-${group.roleKey}`;

                return (
                  <article
                    key={group.roleKey}
                    className="space-y-3 rounded-2xl border border-[#dce7e1] bg-white p-4"
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#18352e]">
                            {group.roleTitle}
                          </h3>
                          <Badge
                            variant="outline"
                            className="border-[#e8b4aa] bg-[#fff0ed] text-[10px] font-bold text-[#9f3124]"
                          >
                            {group.criticalCount} Kritik
                          </Badge>
                          <Badge
                            variant="outline"
                            className="border-[#efd19d] bg-[#fff5df] text-[10px] font-bold text-[#9a681e]"
                          >
                            {group.warningCount} Uyarı
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11px] text-[#587068]">
                          Bu role yönlendirilen toplam {group.items.length}{' '}
                          öncelikli kayıt bulunuyor.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <a
                          href={groupMailto}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#c8dfd3] bg-[#eef8f3] px-2.5 text-[11px] font-bold text-[#1f5c4a] transition hover:bg-[#dff1e8]"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>E-posta Özeti Aç</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyRoleDigest(roleCopyId, group)
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#d6e2dc] bg-white px-2.5 text-[11px] font-bold text-[#355249] transition hover:bg-[#f1f6f3]"
                        >
                          {copiedRoleKey === roleCopyId ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#236b58]" />
                              <span>Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="h-3.5 w-3.5" />
                              <span>Kopyala</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Assigned Team Emails */}
                    <div className="space-y-1.5 rounded-xl border border-[#e6efe9] bg-[#f8fbf9] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]">
                        Atanan Yetkili Ekip Üyeleri ({group.emails.length})
                      </p>
                      {group.emails.length > 0 ? (
                        <div className="space-y-1.5">
                          {group.emails.map((person) => {
                            const personMailto = buildDailyDigestMailto(
                              person.email,
                              person.label,
                              group.items,
                              projectName,
                            );
                            const personCopyId = `${group.roleKey}-${person.email}`;
                            return (
                              <div
                                key={person.email}
                                className="flex flex-col gap-2 rounded-lg border border-[#dfe9e3] bg-white px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-bold text-[#1f3430]">
                                    {person.label}
                                  </p>
                                  <p className="break-all text-[11px] text-[#5c726b]">
                                    {person.email}
                                  </p>
                                </div>
                                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                  <a
                                    href={personMailto}
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#c8dfd3] bg-[#eef8f3] px-2 text-[10px] font-bold text-[#1f5c4a] hover:bg-[#dff1e8]"
                                  >
                                    <Mail className="h-3 w-3" />
                                    <span>E-posta Özeti Aç</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopyRoleDigest(
                                        personCopyId,
                                        group,
                                      )
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#d6e2dc] bg-white px-2 text-[10px] font-bold text-[#355249] hover:bg-[#f1f6f3]"
                                  >
                                    {copiedRoleKey === personCopyId ? (
                                      <>
                                        <Check className="h-3 w-3 text-[#236b58]" />
                                        <span>Kopyalandı</span>
                                      </>
                                    ) : (
                                      <>
                                        <ClipboardCopy className="h-3 w-3" />
                                        <span>Kopyala</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#6d827b]">
                          Yetkili ekip listesinde bu görevle eşleşen üye
                          bulunamadı. Üstteki butonlarla genel özeti
                          açabilirsiniz.
                        </p>
                      )}
                    </div>

                    {/* Top role items preview */}
                    {group.items.length > 0 ? (
                      <div className="space-y-1.5">
                        {group.items.slice(0, 4).map((item) => {
                          const sev = severityBadge(item.severity);
                          return (
                            <button
                              key={`${group.roleKey}-${item.id}`}
                              type="button"
                              onClick={() => handleNavigateItem(item)}
                              className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#e8f0eb] bg-[#fcfefd] px-2.5 py-2 text-left transition hover:border-[#236b58] hover:bg-[#f4faf6]"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className={cn(
                                    'shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-extrabold',
                                    sev.className,
                                  )}
                                >
                                  {sev.label}
                                </span>
                                <span className="shrink-0 font-mono text-[10px] font-bold text-[#1f3d35]">
                                  {item.code}
                                </span>
                                <span className="truncate text-[11px] font-semibold text-[#2a433d]">
                                  {item.title}
                                </span>
                              </div>
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#236b58]" />
                            </button>
                          );
                        })}
                        {group.items.length > 4 ? (
                          <p className="px-1 text-[10px] font-semibold text-[#647b73]">
                            + {group.items.length - 4} ek madde Acil Uyarılar
                            sekmesinde listeleniyor.
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          ) : null}

          {activeTab === 'webhook' ? (
            <form
              onSubmit={(event) => void handleSaveWebhook(event)}
              className="space-y-4 rounded-2xl border border-[#dce7e1] bg-white p-4 sm:p-5"
            >
              <div>
                <h3 className="text-sm font-bold text-[#18352e]">
                  Otomatik Günlük Özet & Webhook Bildirimi
                </h3>
                <p className="mt-1 text-xs text-[#5a726a]">
                  Slack, Microsoft Teams, Google Chat, n8n veya Make webhook
                  adresinize günlük kritik özetleri otomatik ya da tek tıkla
                  gönderin.
                </p>
              </div>

              {!canEdit ? (
                <p className="rounded-xl border border-[#eed6a8] bg-[#fff8e9] px-3 py-2 text-xs font-semibold text-[#836431]">
                  Salt okunur mod: Webhook ayarlarını değiştirmek veya manuel
                  gönderim tetiklemek için düzenleyici yetkisi gerekir.
                </p>
              ) : null}

              <label
                htmlFor="daily-webhook-enabled"
                className={cn(
                  'flex items-center gap-2.5 rounded-xl border border-[#dfeae4] bg-[#f8fbf9] px-3.5 py-2.5 text-xs font-semibold text-[#203230]',
                  canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70',
                )}
              >
                <input
                  id="daily-webhook-enabled"
                  type="checkbox"
                  disabled={!canEdit}
                  checked={formConfig.enabled}
                  onChange={(event) =>
                    setDraftOverrides((cur) => ({
                      ...cur,
                      enabled: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-[#b9ccc3] accent-[#236b58]"
                />
                <span>Günlük uyarı webhook entegrasyonunu etkinleştir</span>
              </label>

              <div className="space-y-1.5">
                <label
                  htmlFor="daily-webhook-url"
                  className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]"
                >
                  Webhook Hedef URL (http:// veya https://)
                </label>
                <input
                  id="daily-webhook-url"
                  type="url"
                  disabled={!canEdit}
                  value={formConfig.webhookUrl}
                  onChange={(event) =>
                    setDraftOverrides((cur) => ({
                      ...cur,
                      webhookUrl: event.target.value,
                    }))
                  }
                  placeholder="https://hooks.slack.com/services/..."
                  className="h-10 w-full rounded-xl border border-[#d0ded7] bg-[#fbfdfb] px-3 text-xs text-[#203230] outline-none focus:border-[#236b58] focus:bg-white disabled:cursor-not-allowed disabled:bg-[#f2f5f3] disabled:opacity-70"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-[#e3ece7] bg-[#fafcfb] p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#556d65]">
                  Gönderim Kuralları & Kapsam
                </p>

                <label
                  htmlFor="daily-webhook-auto-daily"
                  className={cn(
                    'flex items-center gap-2.5 text-xs text-[#28423b]',
                    canEdit
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-70',
                  )}
                >
                  <input
                    id="daily-webhook-auto-daily"
                    type="checkbox"
                    disabled={!canEdit}
                    checked={formConfig.autoDailySend}
                    onChange={(event) =>
                      setDraftOverrides((cur) => ({
                        ...cur,
                        autoDailySend: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-[#b9ccc3] accent-[#236b58]"
                  />
                  <span>
                    Portal açıldığında günde 1 kez otomatik özet gönder
                  </span>
                </label>

                <label
                  htmlFor="daily-webhook-notify-deadlines"
                  className={cn(
                    'flex items-center gap-2.5 text-xs text-[#28423b]',
                    canEdit
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-70',
                  )}
                >
                  <input
                    id="daily-webhook-notify-deadlines"
                    type="checkbox"
                    disabled={!canEdit}
                    checked={formConfig.notifyDeadlines48h}
                    onChange={(event) =>
                      setDraftOverrides((cur) => ({
                        ...cur,
                        notifyDeadlines48h: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-[#b9ccc3] accent-[#236b58]"
                  />
                  <span>48 saat içi terminler ve geciken Kanban kartları</span>
                </label>

                <label
                  htmlFor="daily-webhook-notify-conflicts"
                  className={cn(
                    'flex items-center gap-2.5 text-xs text-[#28423b]',
                    canEdit
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-70',
                  )}
                >
                  <input
                    id="daily-webhook-notify-conflicts"
                    type="checkbox"
                    disabled={!canEdit}
                    checked={formConfig.notifyConflicts}
                    onChange={(event) =>
                      setDraftOverrides((cur) => ({
                        ...cur,
                        notifyConflicts: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-[#b9ccc3] accent-[#236b58]"
                  />
                  <span>
                    Mahal disiplin onay çakışmaları ve 3/3 imza eksikleri
                  </span>
                </label>

                <label
                  htmlFor="daily-webhook-notify-procurement"
                  className={cn(
                    'flex items-center gap-2.5 text-xs text-[#28423b]',
                    canEdit
                      ? 'cursor-pointer'
                      : 'cursor-not-allowed opacity-70',
                  )}
                >
                  <input
                    id="daily-webhook-notify-procurement"
                    type="checkbox"
                    disabled={!canEdit}
                    checked={formConfig.notifyProcurement}
                    onChange={(event) =>
                      setDraftOverrides((cur) => ({
                        ...cur,
                        notifyProcurement: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-[#b9ccc3] accent-[#236b58]"
                  />
                  <span>Kritik tedarik ve uzun termin riskleri</span>
                </label>
              </div>

              <output
                htmlFor="daily-webhook-enabled daily-webhook-url"
                className="block rounded-xl border border-[#dbe8e0] bg-[#f3f8f5] px-3.5 py-2.5 text-xs font-semibold text-[#2d5347]"
              >
                {lastSentText}
                {webhookStatusMsg ? ` · ${webhookStatusMsg}` : ''}
              </output>

              {webhookErrorMsg ? (
                <p
                  role="alert"
                  className="rounded-xl border border-[#f0c9bd] bg-[#fff5f2] px-3 py-2 text-xs font-semibold text-[#a43825]"
                >
                  {webhookErrorMsg}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <Button
                  type="submit"
                  disabled={!canEdit || savingConfig || sendingWebhook}
                  className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1c5647]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {savingConfig ? 'Kaydediliyor…' : 'Ayarları Kaydet'}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    !canEdit ||
                    savingConfig ||
                    sendingWebhook ||
                    !formConfig.webhookUrl.trim()
                  }
                  onClick={() => void handleTriggerSend()}
                  className="h-9 border-[#c5dad0] bg-white text-xs font-bold text-[#1f5c4a] hover:bg-[#eef7f2]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {sendingWebhook
                      ? 'Gönderiliyor…'
                      : "Şimdi Webhook'a Gönder"}
                  </span>
                </Button>
              </div>
            </form>
          ) : null}
        </div>
      </dialog>
    </div>
  );
}
