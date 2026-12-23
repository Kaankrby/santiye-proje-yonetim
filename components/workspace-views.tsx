'use client';

import { useRef, useState, type ChangeEvent, type SyntheticEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GitBranch,
  History,
  Layers,
  Link2,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';

import { CoordinationBoard } from '@/components/coordination-board';
import { ImportReview } from '@/components/import-review';
import { MainGantt } from '@/components/main-gantt';
import { SiteManpowerPanel } from '@/components/site-manpower-panel';
import { TaskMatrix } from '@/components/task-matrix';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  MetricCard,
  ProgressBar,
  SectionTitle,
  StatusPill,
} from '@/components/workspace-primitives';
import {
  DOCUMENT_DISCIPLINES,
  DOCUMENT_STATUSES,
  buildDocumentsRegisterCsv,
  buildRevisionBumpPatch,
  nextDocumentCode,
  parseDocumentsCatalogJson,
  serializeDocumentsCatalogJson,
  suggestNextRevision,
  type DocumentPatch,
} from '@/lib/documents-ops';
import {
  DRIVE_DOCUMENTS_ROOT_FOLDER_URL,
  DRIVE_MANAGEMENT_ROOT_URL,
  DRIVE_REPORTS_ROOT_FOLDER_URL,
  formatArchiveDateStamp,
  sanitizeDriveSegment,
} from '@/lib/drive-folders';
import {
  isDriveBridgeConfigured,
  uploadBrowserFileToDrive,
} from '@/lib/drive-upload';
import {
  TEMPLATE_URL,
  formatDate,
  formatDateRange,
  getReportSummary,
  type DisplayCoordination,
  type DisplayDocument,
  type DisplayWorkstream,
  type TaskPatch,
  type View,
} from '@/lib/format';
import type {
  ConfirmationImport,
  DocumentImport,
  PlanImportResult,
  ReportImport,
  TaskImport,
} from '@/lib/plan-import';
import type { AssigneeOption } from '@/lib/assignees';
import type { ProjectDrawingSheet } from '@/lib/project-drawings';
import type { RoomHandover } from '@/lib/room-handover';
import type { ScheduleResult } from '@/lib/schedule';
import type { LiveConfirmationPatch } from '@/lib/supabase-live';
import type { DailyManpowerEntry } from '@/lib/site-ops';
import { cn } from '@/lib/utils';

const DOC_DRIVE_LINKS_STORAGE_KEY = 'santiye_doc_drive_links_v1';

function extractDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const pathMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (pathMatch?.[1]) return pathMatch[1];
  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (queryMatch?.[1]) return queryMatch[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

export function loadDocDriveLinks(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DOC_DRIVE_LINKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function saveDocDriveLinks(links: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      DOC_DRIVE_LINKS_STORAGE_KEY,
      JSON.stringify(links),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function Overview({
  schedule,
  workstreams,
  coordinationItems,
  documents,
  roomsCount = 0,
  targetDate,
  isImported,
  onNavigate,
  onExportExcel,
  onCopyWhatsApp,
  onArchiveAllToDrive,
  archiveBusy = false,
  canArchiveToDrive = false,
  onOpenWeeklyAi,
}: {
  schedule: ScheduleResult;
  workstreams: DisplayWorkstream[];
  coordinationItems: DisplayCoordination[];
  documents: DisplayDocument[];
  roomsCount?: number;
  targetDate: string | null;
  isImported: boolean;
  onNavigate: (view: View) => void;
  onExportExcel?: () => void;
  onCopyWhatsApp?: () => Promise<boolean> | boolean;
  onArchiveAllToDrive?: () => Promise<void> | void;
  archiveBusy?: boolean;
  canArchiveToDrive?: boolean;
  onOpenWeeklyAi?: (tab: 'weekly' | 'ai-sync') => void;
}) {
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const openCoordination = coordinationItems.filter(
    (item) => item.status !== 'Kapatıldı' && item.status !== 'Hariç',
  );
  const waitingConfirmations = openCoordination.filter(
    (item) => item.status === 'Teyit Bekliyor',
  );
  const delayedTasks = schedule.tasks.filter(
    (entry) => entry.isLate || entry.task.delayDays > 0,
  );
  const pendingApprovalTasks = schedule.tasks.filter(
    (entry) => entry.task.status === 'Teyit Bekliyor',
  );
  const driveReady = isDriveBridgeConfigured();

  const liveSummaryCards = [
    {
      id: 'schedule-risk',
      badge:
        delayedTasks.length > 0
          ? `GECİKME TAKİBİ · ${delayedTasks.length} KALEM`
          : 'TAKVİM DURUMU · PLANLI AKIŞ',
      tone: (delayedTasks.length > 0 ? 'critical' : 'success') as
        | 'critical'
        | 'warning'
        | 'info'
        | 'success',
      title:
        delayedTasks.length > 0
          ? `${delayedTasks.length} görev gecikme etkisinde`
          : 'İş planı hedef tarih doğrultusunda ilerliyor',
      detail:
        delayedTasks.length > 0
          ? `Öncelikli görevler: ${delayedTasks
              .slice(0, 3)
              .map((t) => `${t.task.code} (${t.task.name})`)
              .join(', ')}`
          : `Tahmini bitiş ${formatDate(schedule.forecastFinish)}${targetDate ? ` · Hedef ${formatDate(targetDate)}` : ''}.`,
      actionLabel: 'Ana İş Planı',
      targetView: 'plan' as View,
    },
    {
      id: 'open-coordination',
      badge: `SAHA KANBAN · ${openCoordination.length} AÇIK`,
      tone: (waitingConfirmations.length > 0 ? 'warning' : 'info') as
        | 'critical'
        | 'warning'
        | 'info'
        | 'success',
      title:
        waitingConfirmations.length > 0
          ? `${waitingConfirmations.length} konu teyit / kontrol bekliyor`
          : `${openCoordination.length} açık saha koordinasyon konusu`,
      detail:
        openCoordination.length > 0
          ? openCoordination
              .slice(0, 2)
              .map((item) => `[${item.code}] ${item.title}`)
              .join(' · ')
          : 'Tüm açık saha ve koordinasyon kayıtları kapatılmış görünüyor.',
      actionLabel: 'Kanban Panosu',
      targetView: 'coordination' as View,
    },
    {
      id: 'pending-decisions',
      badge: `ONAY & BELGELER · ${pendingApprovalTasks.length} BEKLEYEN`,
      tone: 'info' as const,
      title: `${documents.length} teknik belge ve revizyon izleniyor`,
      detail:
        pendingApprovalTasks.length > 0
          ? `${pendingApprovalTasks.length} iş kalemi yazılı karar / teyit bekliyor.`
          : 'Teknik belge revizyonları ve pafta setleri güncel durumda.',
      actionLabel: 'Belgeler',
      targetView: 'documents' as View,
    },
    {
      id: 'rooms-qaqc',
      badge: `MAHAL QA/QC · ${roomsCount} MAHAL`,
      tone: 'success' as const,
      title: '5 fazlı kalite kontrol & 4 disiplin devir-teslim',
      detail:
        'Her mahal için QR kapı kartı, kontrol listesi, fotoğraf arşivi ve punch takibi aktif.',
      actionLabel: 'Mahal Kartları',
      targetView: 'rooms' as View,
    },
  ];

  async function handleCopyWhatsApp() {
    if (!onCopyWhatsApp) return;
    const ok = await onCopyWhatsApp();
    if (ok) {
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2600);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Genel ilerleme"
          value={
            schedule.overallProgress === null
              ? 'Teyit bekliyor'
              : `${schedule.overallProgress}%`
          }
          detail="İş kalemlerinin ortalama ilerlemesi"
          icon={Activity}
          tone="gold"
        />
        <MetricCard
          label="Güncel tahmini bitiş"
          value={formatDate(schedule.forecastFinish)}
          detail={
            targetDate
              ? `Hedef teslim: ${formatDate(targetDate)}`
              : schedule.plannedFinish
                ? `Plan bitişi ${formatDate(schedule.plannedFinish)}`
                : 'Plan bitiş tarihi bekleniyor'
          }
          icon={CalendarDays}
          tone="blue"
        />
        <MetricCard
          label="Kalan iş kalemi"
          value={`${schedule.remainingTaskCount}`}
          detail={
            schedule.delayedTaskCount
              ? `${schedule.delayedTaskCount} kalem gecikme etkisinde`
              : 'Takvim planlandığı akışta'
          }
          icon={Clock3}
          tone="green"
        />
        <MetricCard
          label="Açık koordinasyon"
          value={`${openCoordination.length} konu`}
          detail={
            coordinationItems.length
              ? `Toplam ${coordinationItems.length} saha/teyit kaydı`
              : isImported
                ? 'TEYITLER sayfasından okundu'
                : 'Kaynak ve kapanış kanıtı bekleniyor'
          }
          icon={AlertTriangle}
          tone="slate"
        />
      </div>

      {/* Tek Tıkla Yönetici Çıktıları (Excel · WhatsApp · Drive · PDF) */}
      {onExportExcel || onCopyWhatsApp || onArchiveAllToDrive ? (
        <div className="no-print flex flex-col gap-2.5 rounded-xl border border-[#d6e4dd] bg-[#f7fbf9] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#236b58]">
              Yönetici Özeti, Dışa Aktarım & Drive Arşivi
            </p>
            <p className="text-[11px] text-[#556d65]">
              İşveren / yönetim toplantısı için 4 sayfalı Excel (.xlsx) indir,
              WhatsApp özetini kopyala veya tüm raporları tarihli Drive
              klasörlerine aktar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onNavigate('drawings')}
              className="h-9 border-[#b9d9c9] bg-white text-xs font-bold text-[#1f5c4a] hover:bg-[#eef8f3]"
            >
              <Layers className="h-3.5 w-3.5" /> Güncel Projeler &amp; Paftalar
            </Button>
            {onExportExcel ? (
              <Button
                type="button"
                size="sm"
                onClick={onExportExcel}
                className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel Raporu (.xlsx)
              </Button>
            ) : null}
            {canArchiveToDrive && driveReady && onArchiveAllToDrive ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={archiveBusy}
                onClick={() => void onArchiveAllToDrive()}
                className="h-9 border-[#edd39f] bg-[#fffaf0] text-xs font-bold text-[#8b5b14] hover:bg-[#fff2d6]"
              >
                <CloudUpload className="h-3.5 w-3.5" />{' '}
                {archiveBusy
                  ? 'Drive’a Arşivleniyor…'
                  : 'Drive’a Tarihli Arşivle'}
              </Button>
            ) : null}
            {DRIVE_MANAGEMENT_ROOT_URL ? (
              <a
                href={DRIVE_MANAGEMENT_ROOT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#c8dfd3] bg-white px-3 text-xs font-bold text-[#1f5c4a] transition hover:bg-[#eef8f3]"
              >
                <FolderOpen className="h-3.5 w-3.5" /> Drive Arşivi
              </a>
            ) : null}
            {onCopyWhatsApp ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleCopyWhatsApp()}
                className="h-9 border-[#c5dcd0] bg-white text-xs font-bold text-[#215947] hover:bg-[#edf6f1]"
              >
                <Copy className="h-3.5 w-3.5" />{' '}
                {copiedWhatsApp
                  ? 'WhatsApp Özeti Kopyalandı'
                  : 'WhatsApp Özeti Kopyala'}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="h-9 border-[#d2ddda] bg-white text-xs font-bold text-[#355249] hover:bg-[#f4f9f6]"
            >
              <Printer className="h-3.5 w-3.5" /> PDF Yazdır
            </Button>
            {onOpenWeeklyAi ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenWeeklyAi('weekly')}
                className="h-9 border-[#b9d9c9] bg-[#eef8f2] text-xs font-bold text-[#1d594a] hover:bg-[#ddf0e6]"
              >
                <Sparkles className="h-3.5 w-3.5" /> Haftalık Rapor &amp; AI
                Paket
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Canlı Kritik Durum & Faz Özeti */}
      <Card className="overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
        <CardHeader className="flex flex-col gap-3 border-b border-[#edf1ef] bg-[#f7fbf9] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <SectionTitle
            eyebrow={
              targetDate
                ? `Proje Durum Özeti · Hedef Teslim: ${formatDate(targetDate)}`
                : 'Proje Durum Özeti'
            }
            title="Kritik Durum &amp; Faz Özeti"
            detail="İş programı, saha Kanbanı, belge onayları ve mahal QA/QC verilerinden anlık özet."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onNavigate('coordination')}
              className="h-9 border-[#cfe0d7] bg-white text-xs font-bold text-[#255d4c]"
            >
              Saha Kanban Panosu <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onNavigate('rooms')}
              className="h-9 border-[#cfe0d7] bg-white text-xs font-bold text-[#255d4c]"
            >
              Mahal QA/QC ({roomsCount}){' '}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2">
            {liveSummaryCards.map((card) => (
              <div
                key={card.id}
                className={cn(
                  'rounded-xl border p-3.5',
                  card.tone === 'critical'
                    ? 'border-[#f0c9bd] bg-[#fff7f4]'
                    : card.tone === 'warning'
                      ? 'border-[#efd19d] bg-[#fff9ec]'
                      : 'border-[#dce6e1] bg-[#fafcfb]',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={cn(
                      'text-[9px] font-extrabold uppercase tracking-[0.08em]',
                      card.tone === 'critical'
                        ? 'text-[#a4543d]'
                        : card.tone === 'warning'
                          ? 'text-[#9a681e]'
                          : 'text-[#356b57]',
                    )}
                  >
                    {card.badge}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate(card.targetView)}
                    className="shrink-0 rounded-md border border-[#d6e1dc] bg-white px-2 py-0.5 text-[10px] font-bold text-[#2d6c59] hover:bg-[#f2f7f4]"
                  >
                    {card.actionLabel}
                  </button>
                </div>
                <p className="mt-1.5 text-xs font-bold text-[#203230]">
                  {card.title}
                </p>
                <p className="mt-1 text-[11px] leading-4 text-[#556d65]">
                  {card.detail}
                </p>
              </div>
            ))}
          </div>

          {schedule.phases.length > 0 ? (
            <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0">
              {schedule.phases.slice(0, 4).map((phase) => (
                <div
                  key={phase.name}
                  className="min-w-[205px] shrink-0 rounded-lg border border-[#e3ebe7] bg-[#f8fbf9] p-2.5 sm:min-w-0"
                >
                  <p className="truncate text-[10px] font-extrabold text-[#236b58]">
                    {phase.name}
                  </p>
                  <p className="mt-1 text-[10px] leading-4 text-[#556d65]">
                    %{phase.progress ?? 0} ilerleme · {phase.tasks.length} kalem
                    {phase.forecastEnd
                      ? ` · Tahmin ${formatDate(phase.forecastEnd)}`
                      : ''}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="history-banner">
        <History className="h-4 w-4 shrink-0" />
        <span>
          {isImported
            ? 'Excel dosyası bu çalışma alanını başlatmak için kullanıldı. Canlı takip artık Gantt ve matriste sürer; yeni dosya yalnızca yeni proje / revizyon başlatırken gerekir.'
            : 'Bu alan sabit plan / güncel tahmin karşılaştırmalı Gantt ve takip matrisiyle çalışır. Demo veriyi Excel şablonuyla değiştirerek yeni proje çalışma alanı açabilirsin.'}
        </span>
        <button
          type="button"
          onClick={() => onNavigate('plan')}
          className="ml-auto shrink-0 font-semibold text-[#5c7a70] underline decoration-[#afc8bc] underline-offset-4"
        >
          Ana planı aç
        </button>
      </div>
      <MainGantt schedule={schedule} compact />
      <div className="overview-grid">
        <Card className="overflow-hidden border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
          <CardHeader className="flex-row items-start justify-between border-b border-[#edf1ef] px-5 py-4">
            <SectionTitle
              eyebrow="İş planı özeti"
              title="Faz bazlı ilerleme"
              detail="Gantt ile aynı plan verisinden beslenir."
            />
            <Button
              variant="ghost"
              size="sm"
              className="text-[#477467]"
              onClick={() => onNavigate('plan')}
            >
              Matrisi aç <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-[#edf1ef]">
              {workstreams.map((stream) => (
                <div key={stream.name} className="workstream-row">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="truncate text-sm font-semibold text-[#2b413d]">
                        {stream.name}
                      </p>
                      <span className="text-xs font-bold tabular-nums text-[#4b6860]">
                        {stream.progress}%
                      </span>
                    </div>
                    <div className="mt-2">
                      <ProgressBar value={stream.progress} tone={stream.tone} />
                    </div>
                    <p className="mt-1.5 text-[10px] text-[#8b9996]">
                      {stream.detail}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'ml-3 hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:flex',
                      stream.progress >= 80
                        ? 'bg-[#e8f5ed] text-[#3f8152]'
                        : 'bg-[#f2f4f3] text-[#889692]',
                    )}
                  >
                    {stream.progress >= 80 ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Clock3 className="h-4 w-4" />
                    )}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <div className="space-y-5">
          <Card className="border-0 bg-[#203a34] text-white shadow-[0_8px_30px_rgba(32,58,52,.12)]">
            <CardHeader className="px-5 pb-3 pt-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#d9b46b]">
                    Öncelikli akış
                  </p>
                  <CardTitle className="mt-1 text-[17px] text-white">
                    Açık saha konuları & teyitler ({openCoordination.length})
                  </CardTitle>
                </div>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#d6a34e]/15 text-[#e2bd78]">
                  <AlertTriangle className="h-4 w-4" />
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 px-5 pb-5">
              {openCoordination.slice(0, 3).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onNavigate('coordination')}
                  className="flex w-full items-start gap-3 rounded-xl border border-[#37564e] bg-[#294940] p-3 text-left transition hover:border-[#5f8c79]"
                >
                  <span className="mt-0.5 text-[10px] font-bold text-[#d9b46b]">
                    {item.code}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold leading-4 text-[#e6f0ec]">
                      {item.title}
                    </span>
                    <span className="mt-1 block text-[10px] text-[#9cb4ac]">
                      {item.discipline}
                    </span>
                  </span>
                  <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#87a49a]" />
                </button>
              ))}
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-between px-1 text-[#c7ded4] hover:bg-[#2b4f45] hover:text-white"
                onClick={() => onNavigate('coordination')}
              >
                Tüm Kanban & teyit kayıtları{' '}
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>
          <Card className="border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)]">
            <CardHeader className="flex-row items-center justify-between px-5 pb-2 pt-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a6b2b]">
                  Kaynak merkezi
                </p>
                <CardTitle className="mt-1 text-[16px] text-[#243a36]">
                  Son belgeler
                </CardTitle>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-[#6b827b]"
                onClick={() => onNavigate('documents')}
                aria-label="Belgeleri aç"
              >
                <FolderOpen className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-1 px-3 pb-3">
              {documents.slice(0, 3).map((document) => (
                <button
                  key={document.code}
                  type="button"
                  onClick={() => onNavigate('documents')}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-[#f3f7f5]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eef5f1] text-[#4c7c6d]">
                    <FileText className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-[#334b45]">
                      {document.name}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[#8a9995]">
                      {document.revision} · {document.date}
                    </span>
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#a3b0ad]" />
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
      <Card className="border-0 bg-[#f2f7f4] shadow-none">
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#43816c]">
            <CloudUpload className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#326450]">
              Kurulum akışı hazır
            </p>
            <p className="mt-1 text-[11px] leading-5 text-[#668478]">
              Excel şablonunu doldurup Ana İş Planı ekranından bir kez içeri al.
              Canlı kullanımda dosya yüklemek gerekmez; kayıt, yetki ve audit
              katmanı aynı çalışma alanında devam eder.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="border-[#c7dfd2] bg-white text-[#4c806d]"
              onClick={() => onNavigate('rooms')}
            >
              Mahal QA/QC <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              className="border-[#c7dfd2] bg-white text-[#4c806d]"
              onClick={() => onNavigate('plan')}
            >
              Kurulum ekranı <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function PlanView({
  filter,
  filterOptions,
  onFilterChange,
  tasks,
  schedule,
  selectedFile,
  onUpload,
  importResult,
  isReading,
  onApplyImport,
  isImported,
  isLive,
  canEdit,
  onTaskUpdate,
}: {
  filter: string;
  filterOptions: string[];
  onFilterChange: (value: string) => void;
  tasks: TaskImport[];
  schedule: ScheduleResult;
  selectedFile: string | null;
  onUpload: () => void;
  importResult: PlanImportResult | null;
  isReading: boolean;
  onApplyImport: () => void;
  isImported: boolean;
  isLive: boolean;
  canEdit: boolean;
  onTaskUpdate: (code: string, patch: TaskPatch) => void;
}) {
  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <SectionTitle
          eyebrow="Ana iş planı"
          title="Fazlar, görevler ve tarih akışı"
          detail="Fazlar, görevler, güncel tahmin ve bağımlılık akışı."
        />
        <div className="flex flex-wrap gap-2">
          <a
            href={TEMPLATE_URL}
            download
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#d2ddda] bg-white px-3 text-sm font-medium text-[#355b50] transition hover:bg-[#f5faf7] sm:h-9"
          >
            <CloudDownload className="h-4 w-4" /> Excel şablonunu indir
          </a>
          {canEdit ? (
            <Button
              className="h-10 bg-[#236b58] text-white hover:bg-[#1d594a] sm:h-9"
              onClick={onUpload}
            >
              <Upload className="h-4 w-4" />{' '}
              {selectedFile ? 'Dosyayı değiştir' : 'Kurulum dosyası yükle'}
            </Button>
          ) : null}
        </div>
      </div>

      {canEdit ? (
        <>
          <Card className="border-0 bg-[#edf6f1] shadow-none">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#43816c]">
                <CloudUpload className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#326450]">
                  {selectedFile
                    ? `Seçilen dosya: ${selectedFile}`
                    : 'Başlangıç Excel şablonu hazır'}
                </p>
                <p className="mt-0.5 text-[11px] leading-5 text-[#668478]">
                  PROJE + PLAN zorunlu · BELGELER, TEYİTLER, RAPORLAR isteğe
                  bağlı · Excel içe aktarma yeni proje / revizyon başlangıcında
                  kullanılır; canlı takip için tekrar yükleme gerekmez.
                </p>
              </div>
              <span className="w-fit rounded-full border border-[#c7dfd2] bg-white px-2.5 py-1 text-[10px] font-bold text-[#4c806d]">
                .xlsx · .csv · .json
              </span>
            </CardContent>
          </Card>
          <ImportReview
            result={importResult}
            isReading={isReading}
            onApplyImport={onApplyImport}
          />
        </>
      ) : null}
      <MainGantt schedule={schedule} />
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto rounded-xl border border-[#dfe9e4] bg-[#f8fbf9] p-2">
        {filterOptions.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onFilterChange(item)}
            className={cn(
              'min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:text-[10px]',
              filter === item
                ? 'bg-white text-[#2d6c59] shadow-sm'
                : 'text-[#7e8f89] hover:text-[#3e6256]',
            )}
          >
            <SlidersHorizontal className="mr-1 inline h-3 w-3" />
            {item}
          </button>
        ))}
      </div>
      <TaskMatrix
        tasks={tasks}
        schedule={schedule}
        isLive={isLive}
        canEdit={canEdit}
        onTaskUpdate={onTaskUpdate}
      />
      <Card className="border-0 bg-[#f6f8f6] shadow-none">
        <CardContent className="flex gap-3 p-5">
          <History className="mt-0.5 h-4 w-4 shrink-0 text-[#789189]" />
          <p className="text-xs leading-5 text-[#71847d]">
            {isLive
              ? 'Görev değişiklikleri Supabase’de merkezi olarak saklanır; kullanıcı, önceki/yeni değer ve tarih audit geçmişine yazılır. Realtime açık ekranları otomatik yeniler.'
              : isImported
                ? 'Bu proje Excel şablonundan oluşturuldu. Google ile giriş yapıldığında aynı paket Supabase’e yeni proje / revizyon olarak kaydedilebilir.'
                : 'Görev kodu değişmez kimliktir. Yeni Excel revizyonunda aynı kod korunursa satır güncellenir; eksilen satır sessizce silinmez, arşiv / teyit akışına alınır.'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function ReportsView({
  reports,
  isImported,
  readOnly = false,
  manpowerEntries,
  onNew,
  onOpenWeeklyAi,
  onNavigate,
  onArchiveReportToDrive,
  onArchiveManpowerToDrive,
}: {
  reports: ReportImport[];
  isImported: boolean;
  readOnly?: boolean;
  manpowerEntries?: DailyManpowerEntry[];
  onNew: () => void;
  onOpenWeeklyAi?: (tab: 'weekly' | 'ai-sync') => void;
  onNavigate?: (view: View) => void;
  onArchiveReportToDrive?: (report: ReportImport) => Promise<void>;
  onArchiveManpowerToDrive?: (
    entry: DailyManpowerEntry,
    allEntries: DailyManpowerEntry[],
  ) => Promise<void>;
}) {
  const [selectedCode, setSelectedCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('Tümü');
  const [driveArchiveBusy, setDriveArchiveBusy] = useState(false);
  const [driveArchiveMessage, setDriveArchiveMessage] = useState('');
  const [driveArchiveError, setDriveArchiveError] = useState('');

  const driveReady = isDriveBridgeConfigured();

  const sortedReports = [...reports].sort((a, b) => {
    const endDiff = b.periodEnd.localeCompare(a.periodEnd);
    if (endDiff !== 0) return endDiff;
    return b.code.localeCompare(a.code);
  });

  const reportTypes = [
    'Tümü',
    ...Array.from(
      new Set(
        sortedReports
          .map((item) => item.recordType?.trim() || 'Saha Raporu')
          .filter(Boolean),
      ),
    ),
  ];

  const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
  const filteredReports = sortedReports.filter((report) => {
    const recType = report.recordType?.trim() || 'Saha Raporu';
    if (typeFilter !== 'Tümü' && recType !== typeFilter) return false;
    if (!q) return true;
    return [
      report.code,
      recType,
      report.generalNote,
      report.progressNote,
      report.teamNote,
      report.safetyQualityNote,
      report.sourceDocument,
    ]
      .join(' ')
      .toLocaleLowerCase('tr-TR')
      .includes(q);
  });

  const latest =
    filteredReports.find((report) => report.code === selectedCode) ??
    filteredReports[0] ??
    reports.find((report) => report.code === selectedCode) ??
    getReportSummary(reports);

  const selectedIndex = latest
    ? filteredReports.findIndex((report) => report.code === latest.code)
    : -1;

  function selectReport(code: string) {
    setSelectedCode(code);
    setDriveArchiveMessage('');
    setDriveArchiveError('');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        document.getElementById('report-detail-panel')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    }
  }

  async function handleArchiveReport() {
    if (!latest || !onArchiveReportToDrive || driveArchiveBusy || readOnly) {
      return;
    }
    setDriveArchiveBusy(true);
    setDriveArchiveMessage('');
    setDriveArchiveError('');
    try {
      await onArchiveReportToDrive(latest);
      setDriveArchiveMessage(
        `${latest.code} raporu Google Drive (03_Saha_Raporlari) klasörüne tarihli olarak aktarıldı.`,
      );
    } catch (error) {
      setDriveArchiveError(
        error instanceof Error
          ? error.message
          : 'Rapor Google Drive’a aktarılamadı.',
      );
    } finally {
      setDriveArchiveBusy(false);
    }
  }

  const cards = latest
    ? [
        { label: 'Dönem özeti', value: latest.generalNote, icon: FileText },
        { label: 'İlerleme notu', value: latest.progressNote, icon: Activity },
        { label: 'Ekip notu', value: latest.teamNote, icon: Users },
        {
          label: 'İSG / kalite',
          value: latest.safetyQualityNote,
          icon: ShieldCheck,
        },
        { label: 'Kaynak belge', value: latest.sourceDocument, icon: FileText },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <SectionTitle
          eyebrow="Saha raporları"
          title={`Dönemsel kayıtlar ve ilerleme özeti (${reports.length})`}
          detail="Herhangi bir saha raporuna tıklayarak tüm dönem notlarını, ekip gözlemlerini ve İSG/kalite kayıtlarını inceleyin."
        />
        <div className="flex flex-wrap items-center gap-2">
          {onOpenWeeklyAi ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenWeeklyAi('weekly')}
                className="h-10 border-[#b9d9c9] bg-[#eef8f2] text-xs font-bold text-[#1d594a] hover:bg-[#ddf0e6] sm:h-9"
              >
                <Sparkles className="h-4 w-4" /> Otomatik Haftalık Rapor
              </Button>
              {!readOnly ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenWeeklyAi('ai-sync')}
                  className="h-10 border-[#edd39f] bg-[#fffaf0] text-xs font-bold text-[#8b5b14] hover:bg-[#fff2d6] sm:h-9"
                >
                  <Bot className="h-4 w-4" /> AI Master Güncelleme
                </Button>
              ) : null}
            </>
          ) : null}
          {DRIVE_REPORTS_ROOT_FOLDER_URL ? (
            <a
              href={DRIVE_REPORTS_ROOT_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#c8dfd3] bg-[#eef8f3] px-3 text-xs font-bold text-[#1f5c4a] transition hover:bg-[#dff1e8] sm:h-9"
            >
              <FolderOpen className="h-4 w-4" /> Drive Klasörü
            </a>
          ) : null}
          {!readOnly ? (
            <Button
              onClick={onNew}
              className="h-10 w-fit bg-[#236b58] text-white hover:bg-[#1d594a] sm:h-9"
            >
              <Plus className="h-4 w-4" /> Yeni saha raporu
            </Button>
          ) : null}
        </div>
      </div>

      {/* Filter & Search Bar */}
      {reports.length > 0 ? (
        <div className="flex flex-col gap-2.5 rounded-xl border border-[#dfe9e4] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b8079]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Rapor kodu, dönem veya not ara…"
              aria-label="Saha raporlarında ara"
              className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-[#fafcfb] pl-8 pr-2.5 text-xs text-[#243a36] outline-none focus:border-[#4b8571] focus:bg-white"
            />
          </div>
          <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto sm:flex-wrap sm:overflow-visible">
            {reportTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                aria-pressed={typeFilter === type}
                className={cn(
                  'min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:text-[10px]',
                  typeFilter === type
                    ? 'bg-[#236b58] text-white'
                    : 'bg-[#f2f6f4] text-[#4c655d] hover:bg-[#e5efe9]',
                )}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Clickable Reports List */}
        <Card className="border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)] lg:col-span-5">
          <CardHeader className="border-b border-[#edf1ef] px-4 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#556d65]">
              Rapor geçmişi ({filteredReports.length} / {reports.length})
            </p>
          </CardHeader>
          <CardContent className="max-h-[540px] space-y-2 overflow-y-auto p-3">
            {filteredReports.map((report) => {
              const selected = latest?.code === report.code;
              return (
                <button
                  key={report.code}
                  type="button"
                  onClick={() => selectReport(report.code)}
                  aria-pressed={selected}
                  className={cn(
                    'flex w-full items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition',
                    selected
                      ? 'border-[#2d6c59] bg-[#f2f9f5] shadow-sm'
                      : 'border-[#e6eeea] bg-[#fbfdfb] hover:border-[#a7cbb9] hover:bg-[#f6fbf8]',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-[#203230]">
                        {report.code}
                      </span>
                      <span className="rounded-full border border-[#d6e4dd] bg-white px-2 py-0.5 text-[9px] font-bold text-[#3c695a]">
                        {report.recordType || 'Saha Raporu'}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#546b64]">
                      <CalendarDays className="h-3 w-3 shrink-0" />
                      {formatDateRange(report.periodStart, report.periodEnd)}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-[#4c625b]">
                      {report.generalNote ||
                        report.progressNote ||
                        'Dönem özeti teyit bekliyor.'}
                    </p>
                  </div>
                  <ChevronRight
                    className={cn(
                      'mt-1 h-4 w-4 shrink-0 transition',
                      selected
                        ? 'translate-x-0.5 text-[#236b58]'
                        : 'text-[#8da099]',
                    )}
                  />
                </button>
              );
            })}
            {!filteredReports.length ? (
              <p className="py-6 text-center text-xs text-[#647972]">
                Filtreye uyan saha raporu bulunamadı.
              </p>
            ) : null}
          </CardContent>
        </Card>

        {/* Interactive Selected Report Detail Panel */}
        <Card
          id="report-detail-panel"
          className="border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)] lg:col-span-7"
        >
          <CardHeader className="flex-col gap-3 border-b border-[#edf1ef] px-5 py-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-[#9a6b2b]">
                  Seçilen rapor detayı
                </p>
                <Badge
                  variant="outline"
                  className="border-[#cfdde5] bg-[#f3f7fa] text-[10px] text-[#445f78]"
                >
                  {isImported ? 'Canlı / İçe aktarılan' : 'Demo'}
                </Badge>
              </div>
              <CardTitle className="mt-1 break-words text-[18px] text-[#203230]">
                {latest?.code ?? 'Henüz rapor yok'}
              </CardTitle>
              <CardDescription className="mt-1 text-xs text-[#4f655e]">
                {latest
                  ? `${formatDate(latest.periodStart)} – ${formatDate(latest.periodEnd)} · ${latest.recordType || 'Kayıt'}`
                  : 'RAPORLAR sayfası içe aktarıldığında görünür.'}
              </CardDescription>
            </div>
            {latest ? (
              <div className="no-print flex flex-wrap items-center gap-1.5">
                {!readOnly && driveReady && onArchiveReportToDrive ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={driveArchiveBusy}
                    onClick={() => void handleArchiveReport()}
                    className="h-8 border-[#edd39f] bg-[#fffaf0] text-xs font-bold text-[#8b5b14] hover:bg-[#fff2d6]"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    {driveArchiveBusy ? 'Aktarılıyor…' : 'Drive’a Aktar'}
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={selectedIndex <= 0}
                  onClick={() =>
                    selectedIndex > 0 &&
                    selectReport(filteredReports[selectedIndex - 1].code)
                  }
                  aria-label="Önceki rapor"
                  className="h-8 border-[#d6e1dc] bg-white px-2 text-xs text-[#2d584b]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    selectedIndex < 0 ||
                    selectedIndex >= filteredReports.length - 1
                  }
                  onClick={() =>
                    selectedIndex >= 0 &&
                    selectedIndex < filteredReports.length - 1 &&
                    selectReport(filteredReports[selectedIndex + 1].code)
                  }
                  aria-label="Sonraki rapor"
                  className="h-8 border-[#d6e1dc] bg-white px-2 text-xs text-[#2d584b]"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="h-8 border-[#d6e1dc] bg-white text-xs text-[#2d584b]"
                >
                  <Printer className="h-3.5 w-3.5" /> Yazdır
                </Button>
              </div>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {driveArchiveMessage ? (
              <output className="block rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-3 py-2 text-xs font-semibold text-[#1f5c4a]">
                {driveArchiveMessage}
              </output>
            ) : null}
            {driveArchiveError ? (
              <p
                role="alert"
                className="rounded-xl border border-[#e8b4aa] bg-[#fff0ed] px-3 py-2 text-xs font-semibold text-[#9f3124]"
              >
                {driveArchiveError}
              </p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              {(cards.length
                ? cards
                : [
                    {
                      label: 'Kayıt durumu',
                      value: 'Rapor teyit bekliyor',
                      icon: FileText,
                    },
                  ]
              ).map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className={cn(
                    'rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3.5',
                    label === 'Dönem özeti' && 'sm:col-span-2',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#556d65]">
                      {label}
                    </span>
                    <Icon className="h-4 w-4 text-[#4a7f6d]" />
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap break-words text-xs leading-5 text-[#304742]">
                    {value || 'Teyit bekliyor'}
                  </p>
                </div>
              ))}
            </div>
            {onNavigate && latest ? (
              <div className="no-print flex flex-wrap gap-2 border-t border-[#edf2ef] pt-3">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigate('plan')}
                  className="border-[#cfe0d7] bg-[#f6fbf8] text-xs text-[#236b58]"
                >
                  İş Planında İncele <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigate('coordination')}
                  className="border-[#efd19d] bg-[#fffaf0] text-xs text-[#8d5c16]"
                >
                  Açık Saha Konuları (Kanban){' '}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Saha Ekibi / Puantaj & Günlük İSG Özeti */}
      <SiteManpowerPanel
        readOnly={readOnly}
        entries={manpowerEntries}
        onSavedEntry={onArchiveManpowerToDrive}
      />
    </div>
  );
}

export function DocumentsView({
  items,
  rawDocuments,
  projectCode = 'PROJE-001',
  tasks = [],
  confirmations = [],
  readOnly = true,
  actorLabel = 'Proje Ekibi',
  driveLinks: externalDriveLinks,
  onSaveDriveLinks,
  onNavigate,
  onArchiveRegisterToDrive,
  onCreateDocument,
  onUpdateDocument,
  onImportDocumentsCatalog,
}: {
  items: DisplayDocument[];
  rawDocuments?: DocumentImport[];
  projectCode?: string;
  tasks?: TaskImport[];
  confirmations?: ConfirmationImport[];
  readOnly?: boolean;
  actorLabel?: string;
  driveLinks?: Record<string, string>;
  onSaveDriveLinks?: (next: Record<string, string>) => Promise<void> | void;
  onNavigate?: (view: View) => void;
  onArchiveRegisterToDrive?: () => Promise<void>;
  onCreateDocument?: (
    doc: DocumentImport,
    driveUrl?: string,
  ) => Promise<void> | void;
  onUpdateDocument?: (
    code: string,
    patch: DocumentPatch,
    driveUrl?: string,
  ) => Promise<void> | void;
  onImportDocumentsCatalog?: (
    docs: DocumentImport[],
    importedDriveLinks: Record<string, string>,
  ) => Promise<{ created: number; updated: number }>;
}) {
  const [selectedCode, setSelectedCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Tümü');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('Tümü');
  const [localDriveLinks, setLocalDriveLinks] = useState<
    Record<string, string>
  >(() => loadDocDriveLinks());
  const driveLinks = externalDriveLinks ?? localDriveLinks;
  const [driveInput, setDriveInput] = useState('');
  const [previewExpanded, setPreviewExpanded] = useState(true);
  const [registerBusy, setRegisterBusy] = useState(false);
  const [fileUploadBusy, setFileUploadBusy] = useState(false);
  const [driveDocMessage, setDriveDocMessage] = useState('');
  const [driveDocError, setDriveDocError] = useState('');
  const jsonImportInputRef = useRef<HTMLInputElement>(null);

  // Create / Edit / Revision modal/panel states
  const [createOpen, setCreateOpen] = useState(false);
  const [createCode, setCreateCode] = useState('');
  const [createName, setCreateName] = useState('');
  const [createDiscipline, setCreateDiscipline] = useState<string>('Mimari');
  const [createRevision, setCreateRevision] = useState('Rev.01');
  const [createDate, setCreateDate] = useState('');
  const [createStatus, setCreateStatus] = useState<string>('Uygulamada');
  const [createFileName, setCreateFileName] = useState('');
  const [createDriveUrl, setCreateDriveUrl] = useState('');
  const [createRelatedTasks, setCreateRelatedTasks] = useState<string[]>([]);
  const [createNote, setCreateNote] = useState('');
  const [docActionBusy, setDocActionBusy] = useState(false);

  const [detailMode, setDetailMode] = useState<'view' | 'edit' | 'revision'>(
    'view',
  );
  const [editName, setEditName] = useState('');
  const [editDiscipline, setEditDiscipline] = useState<string>('Genel');
  const [editRevision, setEditRevision] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editStatus, setEditStatus] = useState<string>('Uygulamada');
  const [editFileName, setEditFileName] = useState('');
  const [editRelatedTasks, setEditRelatedTasks] = useState<string[]>([]);
  const [editNote, setEditNote] = useState('');

  const [revNextCode, setRevNextCode] = useState('');
  const [revDate, setRevDate] = useState('');
  const [revStatus, setRevStatus] = useState<string>('Uygulamada');
  const [revFileName, setRevFileName] = useState('');
  const [revDriveUrl, setRevDriveUrl] = useState('');
  const [revSummary, setRevSummary] = useState('');

  const driveReady = isDriveBridgeConfigured();

  const sourceDocs: DocumentImport[] =
    rawDocuments ??
    items.map((doc) => ({
      code: doc.code,
      name: doc.name,
      discipline: doc.discipline || 'Genel',
      revision: doc.revision,
      date: doc.rawDate ?? null,
      status: doc.status,
      relatedTasks: doc.relatedTasks ?? [],
      fileName: doc.fileName ?? '',
      note: doc.note ?? '',
    }));

  const statuses = [
    'Tümü',
    ...Array.from(new Set(items.map((item) => item.status).filter(Boolean))),
  ];
  const disciplines = [
    'Tümü',
    ...Array.from(
      new Set(items.map((item) => item.discipline || 'Genel').filter(Boolean)),
    ),
  ];

  const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
  const filteredItems = items.filter((item) => {
    if (statusFilter !== 'Tümü' && item.status !== statusFilter) return false;
    if (
      disciplineFilter !== 'Tümü' &&
      (item.discipline || 'Genel') !== disciplineFilter
    ) {
      return false;
    }
    if (!q) return true;
    return [
      item.code,
      item.name,
      item.discipline ?? '',
      item.revision,
      item.type,
      item.fileName ?? '',
      item.note ?? '',
      item.status,
    ]
      .join(' ')
      .toLocaleLowerCase('tr-TR')
      .includes(q);
  });

  const activeDoc =
    filteredItems.find((item) => item.code === selectedCode) ??
    filteredItems[0] ??
    items.find((item) => item.code === selectedCode) ??
    items[0] ??
    null;

  const selectedIndex = activeDoc
    ? filteredItems.findIndex((item) => item.code === activeDoc.code)
    : -1;

  function todayIsoDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  function selectDocument(code: string) {
    setSelectedCode(code);
    setDetailMode('view');
    setDriveInput('');
    setDriveDocMessage('');
    setDriveDocError('');
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      requestAnimationFrame(() => {
        document.getElementById('document-detail-panel')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      });
    }
  }

  function openCreateForm() {
    setCreateCode(nextDocumentCode(sourceDocs, 'BLG'));
    setCreateName('');
    setCreateDiscipline('Mimari');
    setCreateRevision('Rev.01');
    setCreateDate(todayIsoDate());
    setCreateStatus('Uygulamada');
    setCreateFileName('');
    setCreateDriveUrl('');
    setCreateRelatedTasks([]);
    setCreateNote('');
    setDriveDocMessage('');
    setDriveDocError('');
    setCreateOpen(true);
  }

  function openEditForm(doc: DisplayDocument) {
    const raw = sourceDocs.find((item) => item.code === doc.code);
    setEditName(doc.name);
    setEditDiscipline(doc.discipline || 'Genel');
    setEditRevision(
      raw?.revision ??
        (doc.revision === 'Revizyon teyit bekliyor' ? 'Rev.01' : doc.revision),
    );
    setEditDate(raw?.date ?? doc.rawDate ?? '');
    setEditStatus(doc.status || 'Uygulamada');
    setEditFileName(doc.fileName ?? '');
    setEditRelatedTasks([...(doc.relatedTasks ?? [])]);
    setEditNote(doc.note ?? '');
    setDriveDocMessage('');
    setDriveDocError('');
    setDetailMode('edit');
  }

  function openRevisionForm(doc: DisplayDocument) {
    const raw = sourceDocs.find((item) => item.code === doc.code);
    const currentRev = raw?.revision ?? doc.revision;
    setRevNextCode(suggestNextRevision(currentRev));
    setRevDate(todayIsoDate());
    setRevStatus(doc.status || 'Uygulamada');
    setRevFileName(doc.fileName ?? '');
    setRevDriveUrl('');
    setRevSummary('');
    setDriveDocMessage('');
    setDriveDocError('');
    setDetailMode('revision');
  }

  function toggleTaskCode(
    list: string[],
    setter: (next: string[]) => void,
    code: string,
  ) {
    const upper = code.trim().toUpperCase();
    if (list.includes(upper)) {
      setter(list.filter((c) => c !== upper));
    } else {
      setter([...list, upper]);
    }
  }

  async function handleCreateSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (!onCreateDocument || readOnly) return;
    const cleanCode = createCode.trim().toUpperCase();
    const cleanName = createName.trim();
    if (!cleanCode || !cleanName) {
      setDriveDocError('Belge kodu ve adı zorunludur.');
      return;
    }
    if (
      sourceDocs.some((item) => item.code.trim().toUpperCase() === cleanCode)
    ) {
      setDriveDocError(
        `${cleanCode} belge kodu zaten kayıtlı. Mevcut belgeyi güncellemek için listeden seçip Düzenle veya Yeni Revizyon kullanın.`,
      );
      return;
    }
    setDocActionBusy(true);
    setDriveDocError('');
    setDriveDocMessage('');
    try {
      const newDoc: DocumentImport = {
        code: cleanCode,
        name: cleanName,
        discipline: createDiscipline.trim() || 'Genel',
        revision: createRevision.trim() || 'Rev.01',
        date: createDate.trim() || null,
        status: createStatus.trim() || 'Uygulamada',
        relatedTasks: createRelatedTasks,
        fileName: createFileName.trim(),
        note: createNote.trim(),
      };
      await onCreateDocument(newDoc, createDriveUrl.trim() || undefined);
      setCreateOpen(false);
      setSelectedCode(cleanCode);
      setDetailMode('view');
      setDriveDocMessage(`${cleanCode} (${cleanName}) belge kütüğüne eklendi.`);
    } catch (error) {
      setDriveDocError(
        error instanceof Error ? error.message : 'Belge kaydı eklenemedi.',
      );
    } finally {
      setDocActionBusy(false);
    }
  }

  async function handleEditSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (!activeDoc || !onUpdateDocument || readOnly) return;
    if (!editName.trim()) {
      setDriveDocError('Belge adı boş olamaz.');
      return;
    }
    setDocActionBusy(true);
    setDriveDocError('');
    setDriveDocMessage('');
    try {
      await onUpdateDocument(activeDoc.code, {
        name: editName.trim(),
        discipline: editDiscipline.trim() || 'Genel',
        revision: editRevision.trim() || 'Rev.01',
        date: editDate.trim() || null,
        status: editStatus.trim() || 'Uygulamada',
        fileName: editFileName.trim(),
        relatedTasks: editRelatedTasks,
        note: editNote.trim(),
      });
      setDetailMode('view');
      setDriveDocMessage(`${activeDoc.code} belge bilgileri güncellendi.`);
    } catch (error) {
      setDriveDocError(
        error instanceof Error ? error.message : 'Belge güncellenemedi.',
      );
    } finally {
      setDocActionBusy(false);
    }
  }

  async function handleRevisionSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (!activeDoc || !onUpdateDocument || readOnly) return;
    const raw = sourceDocs.find((item) => item.code === activeDoc.code);
    const previousDriveUrl = driveLinks[activeDoc.code] ?? '';
    const patch = buildRevisionBumpPatch({
      current: {
        revision: raw?.revision ?? activeDoc.revision,
        date: raw?.date ?? activeDoc.rawDate ?? null,
        status: activeDoc.status,
        fileName: activeDoc.fileName ?? '',
        note: activeDoc.note ?? '',
      },
      nextRevision: revNextCode,
      nextDate: revDate.trim() || null,
      nextStatus: revStatus,
      nextFileName: revFileName,
      revisionSummary: revSummary,
      previousDriveUrl:
        revDriveUrl.trim() && revDriveUrl.trim() !== previousDriveUrl
          ? previousDriveUrl
          : undefined,
      actorLabel,
    });
    setDocActionBusy(true);
    setDriveDocError('');
    setDriveDocMessage('');
    try {
      await onUpdateDocument(
        activeDoc.code,
        patch,
        revDriveUrl.trim() || undefined,
      );
      setDetailMode('view');
      setDriveDocMessage(
        `${activeDoc.code} → ${patch.revision} revizyonuna yükseltildi (önceki geçmiş korundu).`,
      );
    } catch (error) {
      setDriveDocError(
        error instanceof Error ? error.message : 'Yeni revizyon kaydedilemedi.',
      );
    } finally {
      setDocActionBusy(false);
    }
  }

  function handleExportJson() {
    const json = serializeDocumentsCatalogJson(
      sourceDocs,
      driveLinks,
      projectCode,
    );
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `belge-kutugu-${projectCode.toLowerCase()}-${todayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportCsv() {
    const csv = buildDocumentsRegisterCsv(sourceDocs, driveLinks);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `belge-kutugu-${projectCode.toLowerCase()}-${todayIsoDate()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportJsonFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || readOnly || !onImportDocumentsCatalog) return;
    setDocActionBusy(true);
    setDriveDocError('');
    setDriveDocMessage('');
    try {
      const text = await file.text();
      const parsed = parseDocumentsCatalogJson(text);
      if (parsed.errors.length > 0) {
        setDriveDocError(parsed.errors[0]);
        return;
      }
      const res = await onImportDocumentsCatalog(
        parsed.documents,
        parsed.driveLinks,
      );
      setDriveDocMessage(
        `Belge kütüğü içe aktarıldı: ${res.created} yeni belge eklendi, ${res.updated} mevcut belge güncellendi.${parsed.warnings.length > 0 ? ` (${parsed.warnings.length} uyarı)` : ''}`,
      );
    } catch (error) {
      setDriveDocError(
        error instanceof Error ? error.message : 'Belge JSON içe aktarılamadı.',
      );
    } finally {
      setDocActionBusy(false);
    }
  }

  function commitDriveLinks(next: Record<string, string>) {
    if (!externalDriveLinks) {
      setLocalDriveLinks(next);
    }
    saveDocDriveLinks(next);
    if (onSaveDriveLinks) {
      void Promise.resolve(onSaveDriveLinks(next)).catch(() => undefined);
    }
  }

  async function handleArchiveRegister() {
    if (!onArchiveRegisterToDrive || registerBusy || readOnly) return;
    setRegisterBusy(true);
    setDriveDocMessage('');
    setDriveDocError('');
    try {
      await onArchiveRegisterToDrive();
      setDriveDocMessage(
        'Tarihli Belge & Revizyon Kütüğü (.xlsx + .md) Google Drive (04_Belgeler_ve_Revizyonlar) klasörüne aktarıldı.',
      );
    } catch (error) {
      setDriveDocError(
        error instanceof Error
          ? error.message
          : 'Belge kütüğü Google Drive’a aktarılamadı.',
      );
    } finally {
      setRegisterBusy(false);
    }
  }

  async function handleDocumentFileUpload(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !activeDoc || readOnly) return;
    if (!driveReady) {
      setDriveDocError('Google Drive köprüsü henüz yapılandırılmadı.');
      return;
    }
    setFileUploadBusy(true);
    setDriveDocMessage('');
    setDriveDocError('');
    try {
      const stamp = formatArchiveDateStamp();
      const revTag = sanitizeDriveSegment(activeDoc.revision, 'Rev', 16);
      const uploaded = await uploadBrowserFileToDrive(file, {
        category: 'documents',
        entityCode: sanitizeDriveSegment(activeDoc.code, 'Belge', 40),
        fileName: `${stamp}_${revTag}_${file.name}`,
        discipline: activeDoc.discipline || activeDoc.type || 'Belge',
        actor: actorLabel || 'Proje Ekibi',
        caption: `${activeDoc.code} · ${activeDoc.name} (${activeDoc.revision})`,
      });
      const next = {
        ...driveLinks,
        [activeDoc.code]: uploaded.webViewLink,
      };
      commitDriveLinks(next);
      setDriveInput('');
      setPreviewExpanded(true);
      setDriveDocMessage(
        `${uploaded.fileName || file.name} dosyası Google Drive’a yüklendi ve önizlemeye bağlandı.`,
      );
    } catch (error) {
      setDriveDocError(
        error instanceof Error
          ? error.message
          : 'Dosya Google Drive’a yüklenemedi.',
      );
    } finally {
      setFileUploadBusy(false);
    }
  }

  const matchedTasks = activeDoc
    ? tasks.filter((task) => {
        const linkedCodes = new Set(
          (activeDoc.relatedTasks ?? []).map((c) => c.trim().toUpperCase()),
        );
        if (linkedCodes.has(task.code.trim().toUpperCase())) return true;
        const docCodeLower = activeDoc.code.trim().toLocaleLowerCase('tr-TR');
        return (
          Boolean(docCodeLower) &&
          (task.note.toLocaleLowerCase('tr-TR').includes(docCodeLower) ||
            task.phase.toLocaleLowerCase('tr-TR').includes(docCodeLower))
        );
      })
    : [];

  const matchedConfirmations = activeDoc
    ? confirmations.filter((conf) => {
        const codeLower = activeDoc.code.trim().toLocaleLowerCase('tr-TR');
        const nameLower = activeDoc.name.trim().toLocaleLowerCase('tr-TR');
        const haystack = [
          conf.closingDocument,
          conf.source,
          conf.subject,
          conf.decision,
        ]
          .join(' ')
          .toLocaleLowerCase('tr-TR');
        return (
          (codeLower.length >= 3 && haystack.includes(codeLower)) ||
          (nameLower.length >= 6 && haystack.includes(nameLower.slice(0, 18)))
        );
      })
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <SectionTitle
          eyebrow="Belgeler & revizyonlar"
          title={`Kaynak merkezi (${items.length})`}
          detail="Sözleşme, ruhsat, şartname, tutanak ve teknik revizyonları ekleyin, düzenleyin, sıfır-silme revizyon yükseltin ve görevlere bağlayın."
        />
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && onCreateDocument ? (
            <Button
              type="button"
              onClick={openCreateForm}
              className="h-10 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a] sm:h-9"
            >
              <Plus className="h-4 w-4" /> Yeni Belge
            </Button>
          ) : null}
          {items.length > 0 ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleExportCsv}
                className="h-10 border-[#d6e1dc] bg-white text-xs font-bold text-[#2b4d44] hover:bg-[#f2f8f5] sm:h-9"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleExportJson}
                className="h-10 border-[#d6e1dc] bg-white text-xs font-bold text-[#2b4d44] hover:bg-[#f2f8f5] sm:h-9"
              >
                <Download className="h-3.5 w-3.5" /> JSON
              </Button>
            </>
          ) : null}
          {!readOnly && onImportDocumentsCatalog ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={docActionBusy}
                onClick={() => jsonImportInputRef.current?.click()}
                className="h-10 border-[#d6e1dc] bg-white text-xs font-bold text-[#2b4d44] hover:bg-[#f2f8f5] sm:h-9"
              >
                <Upload className="h-3.5 w-3.5" /> İçe Aktar
              </Button>
              <input
                ref={jsonImportInputRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={(e) => void handleImportJsonFile(e)}
              />
            </>
          ) : null}
          {onNavigate ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => onNavigate('drawings')}
              className="h-10 border-[#c8dfd3] bg-[#eef8f3] text-xs font-bold text-[#1f5c4a] hover:bg-[#dff1e8] sm:h-9"
            >
              <Layers className="h-4 w-4" /> Paftalar
            </Button>
          ) : null}
          {DRIVE_DOCUMENTS_ROOT_FOLDER_URL ? (
            <a
              href={DRIVE_DOCUMENTS_ROOT_FOLDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#c8dfd3] bg-[#eef8f3] px-3 text-xs font-bold text-[#1f5c4a] transition hover:bg-[#dff1e8] sm:h-9"
            >
              <FolderOpen className="h-4 w-4" /> Drive
            </a>
          ) : null}
          {!readOnly && driveReady && onArchiveRegisterToDrive ? (
            <Button
              type="button"
              variant="outline"
              disabled={registerBusy}
              onClick={() => void handleArchiveRegister()}
              className="h-10 border-[#edd39f] bg-[#fffaf0] text-xs font-bold text-[#8b5b14] hover:bg-[#fff2d6] sm:h-9"
            >
              <CloudUpload className="h-4 w-4" />{' '}
              {registerBusy ? 'Aktarılıyor…' : 'Drive’a Arşivle'}
            </Button>
          ) : null}
        </div>
      </div>

      {driveDocMessage ? (
        <output className="block rounded-xl border border-[#b9decb] bg-[#ebf8f1] px-4 py-2 text-xs font-semibold text-[#1f5c4a]">
          {driveDocMessage}
        </output>
      ) : null}
      {driveDocError ? (
        <p
          role="alert"
          className="rounded-xl border border-[#e8b4aa] bg-[#fff0ed] px-4 py-2 text-xs font-semibold text-[#9f3124]"
        >
          {driveDocError}
        </p>
      ) : null}

      {/* Create New Document Panel */}
      {createOpen ? (
        <form
          onSubmit={(e) => void handleCreateSubmit(e)}
          className="space-y-4 rounded-2xl border border-[#b9dbc9] bg-white p-5 shadow-[0_10px_28px_rgba(24,53,46,0.06)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#ebf1ee] pb-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#236b58]">
                YENİ BELGE &amp; REVİZYON KAYDI
              </p>
              <h3 className="text-sm font-bold text-[#18352e]">
                Belge Kütüğüne Yeni Kayıt Ekle
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg p-1 text-[#5d736c] hover:bg-[#eef6f2] hover:text-[#18352e]"
              aria-label="Yeni belge formunu kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
              <span>Belge Kodu *</span>
              <input
                type="text"
                required
                value={createCode}
                onChange={(e) => setCreateCode(e.target.value)}
                placeholder="Örn: BLG-001"
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#2b4941] md:col-span-2">
              <span>Belge Adı *</span>
              <input
                type="text"
                required
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                placeholder="Örn: Uygulama Projesi Mimari Mahal Listesi veya İşveren Onay Tutanağı"
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
              <span>Disiplin / Kategori</span>
              <select
                value={createDiscipline}
                onChange={(e) => setCreateDiscipline(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs text-[#18352e]"
              >
                {DOCUMENT_DISCIPLINES.map((disc) => (
                  <option key={disc} value={disc}>
                    {disc}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
              <span>Revizyon</span>
              <input
                type="text"
                value={createRevision}
                onChange={(e) => setCreateRevision(e.target.value)}
                placeholder="Rev.01"
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
              <span>Durum</span>
              <select
                value={createStatus}
                onChange={(e) => setCreateStatus(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs text-[#18352e]"
              >
                {DOCUMENT_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
              <span>Belge Tarihi</span>
              <input
                type="date"
                value={createDate}
                onChange={(e) => setCreateDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
              <span>Dosya Adı</span>
              <input
                type="text"
                value={createFileName}
                onChange={(e) => setCreateFileName(e.target.value)}
                placeholder="Örn: 2026_mimari_rev01.pdf"
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
              <span>Google Drive Linki (İsteğe Bağlı)</span>
              <input
                type="url"
                value={createDriveUrl}
                onChange={(e) => setCreateDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/file/d/.../view"
                className="h-9 w-full rounded-lg border border-[#d6e1dc] px-3 text-xs text-[#18352e]"
              />
            </label>
          </div>

          {tasks.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#2b4941]">
                İlişkili İş Planı Kalemleri ({createRelatedTasks.length} seçili)
              </p>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#e3ece7] bg-[#f9fcfa] p-2">
                {tasks.map((task) => {
                  const selected = createRelatedTasks.includes(
                    task.code.trim().toUpperCase(),
                  );
                  return (
                    <button
                      key={task.code}
                      type="button"
                      onClick={() =>
                        toggleTaskCode(
                          createRelatedTasks,
                          setCreateRelatedTasks,
                          task.code,
                        )
                      }
                      className={cn(
                        'rounded-md border px-2 py-1 text-[10px] font-bold transition',
                        selected
                          ? 'border-[#236b58] bg-[#236b58] text-white'
                          : 'border-[#d6e1dc] bg-white text-[#355249] hover:bg-[#eef6f2]',
                      )}
                    >
                      {task.code} · {task.name.slice(0, 32)}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <label className="block space-y-1 text-xs font-semibold text-[#2b4941]">
            <span>Revizyon Notu &amp; Kapsam</span>
            <textarea
              rows={2}
              value={createNote}
              onChange={(e) => setCreateNote(e.target.value)}
              placeholder="Belge kapsamı, onaylayan kurum veya dağıtım notu..."
              className="w-full rounded-lg border border-[#d6e1dc] px-3 py-2 text-xs text-[#18352e]"
            />
          </label>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Vazgeç
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={docActionBusy}
              className="gap-1.5 bg-[#236b58] text-white hover:bg-[#1a5243]"
            >
              <Save className="h-3.5 w-3.5" />
              {docActionBusy ? 'Kaydediliyor…' : 'Belgeyi Kaydet'}
            </Button>
          </div>
        </form>
      ) : null}

      {/* Search, Discipline & Status Filters */}
      {items.length > 0 ? (
        <div className="flex flex-col gap-2.5 rounded-xl border border-[#dfe9e4] bg-white p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b8079]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Belge kodu, ad, disiplin veya revizyon ara…"
                aria-label="Belgelerde ara"
                className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-[#fafcfb] pl-8 pr-2.5 text-xs text-[#243a36] outline-none focus:border-[#4b8571] focus:bg-white"
              />
            </div>
            <select
              aria-label="Belge disiplin filtresi"
              value={disciplineFilter}
              onChange={(e) => setDisciplineFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#d6e1dc] bg-white px-2.5 text-xs font-semibold text-[#355249] outline-none focus:border-[#4b8571]"
            >
              {disciplines.map((disc) => (
                <option key={disc} value={disc}>
                  {disc === 'Tümü' ? 'Tüm Disiplinler' : disc}
                </option>
              ))}
            </select>
          </div>
          <div className="no-scrollbar flex flex-nowrap gap-1 overflow-x-auto sm:flex-wrap sm:overflow-visible">
            {statuses.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                aria-pressed={statusFilter === status}
                className={cn(
                  'min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition sm:min-h-0 sm:text-[10px]',
                  statusFilter === status
                    ? 'bg-[#236b58] text-white'
                    : 'bg-[#f2f6f4] text-[#4c655d] hover:bg-[#e5efe9]',
                )}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        {/* Clickable Document List */}
        <Card className="border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)] lg:col-span-6">
          <CardHeader className="border-b border-[#edf1ef] px-4 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#556d65]">
              Belge ve revizyon listesi ({filteredItems.length} / {items.length}
              )
            </p>
          </CardHeader>
          <CardContent className="max-h-[560px] space-y-2.5 overflow-y-auto p-3.5">
            {filteredItems.map((item) => {
              const selected = activeDoc?.code === item.code;
              const linkedCount = item.relatedTasks?.length ?? 0;
              const hasDriveLink = Boolean(driveLinks[item.code]?.trim());
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => selectDocument(item.code)}
                  aria-pressed={selected}
                  aria-label={`${item.code} ${item.name} belgesini incele`}
                  className={cn(
                    'w-full rounded-xl border p-3.5 text-left transition',
                    selected
                      ? 'border-[#2d6c59] bg-[#f2f9f5] shadow-sm'
                      : 'border-[#e8efec] bg-[#fbfcfb] hover:border-[#a7cbb9] hover:bg-[#f6fbf8]',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 gap-3">
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                          selected
                            ? 'bg-[#236b58] text-white'
                            : 'bg-[#eef5f1] text-[#3c6f5e]',
                        )}
                      >
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-[#243a36]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-[10px] font-medium text-[#556d65]">
                          {item.code} · {item.type}
                          {item.discipline ? ` · ${item.discipline}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <StatusPill label={item.status} />
                      <ChevronRight
                        className={cn(
                          'h-4 w-4 transition',
                          selected
                            ? 'translate-x-0.5 text-[#236b58]'
                            : 'text-[#8ea19b]',
                        )}
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#516861]">
                    <span className="font-semibold">{item.revision}</span>
                    <div className="flex items-center gap-2">
                      {hasDriveLink ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff5df] px-2 py-0.5 font-bold text-[#8b5b14]">
                          Drive
                        </span>
                      ) : null}
                      {linkedCount > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f4ee] px-2 py-0.5 font-bold text-[#256350]">
                          <Link2 className="h-2.5 w-2.5" /> {linkedCount} görev
                        </span>
                      ) : null}
                      <span>{item.date}</span>
                    </div>
                  </div>
                </button>
              );
            })}
            {!filteredItems.length ? (
              <div className="space-y-3 py-6 text-center">
                <p className="text-xs text-[#647972]">
                  {items.length === 0
                    ? 'Henüz belge kaydı eklenmemiş.'
                    : 'Filtreye uyan belge kaydı bulunamadı.'}
                </p>
                {items.length === 0 && !readOnly && onCreateDocument ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={openCreateForm}
                    className="gap-1.5 bg-[#236b58] text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" /> İlk Belgeyi Ekle
                  </Button>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Clickable Document & Revision Detail Panel */}
        <Card
          id="document-detail-panel"
          className="border-0 bg-white shadow-[0_8px_30px_rgba(36,61,54,.05)] lg:col-span-6"
        >
          {activeDoc ? (
            <>
              <CardHeader className="flex-col gap-3 border-b border-[#edf1ef] px-5 py-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#9a6b2b]">
                      {activeDoc.code} · {activeDoc.type}
                    </span>
                    <StatusPill label={activeDoc.status} />
                  </div>
                  <CardTitle className="mt-1.5 break-words text-[17px] text-[#203230]">
                    {activeDoc.name}
                  </CardTitle>
                  <CardDescription className="mt-1 text-xs text-[#4f655e]">
                    {activeDoc.revision} · {activeDoc.date}
                    {activeDoc.discipline ? ` · ${activeDoc.discipline}` : ''}
                  </CardDescription>
                </div>
                <div className="no-print flex shrink-0 flex-wrap items-center gap-1.5">
                  {!readOnly && onUpdateDocument ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant={detailMode === 'edit' ? 'default' : 'outline'}
                        onClick={() =>
                          detailMode === 'edit'
                            ? setDetailMode('view')
                            : openEditForm(activeDoc)
                        }
                        className={cn(
                          'h-8 gap-1 text-xs font-bold',
                          detailMode === 'edit'
                            ? 'bg-[#236b58] text-white'
                            : 'border-[#d6e1dc] bg-white text-[#2d584b]',
                        )}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Düzenle
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          detailMode === 'revision' ? 'default' : 'outline'
                        }
                        onClick={() =>
                          detailMode === 'revision'
                            ? setDetailMode('view')
                            : openRevisionForm(activeDoc)
                        }
                        className={cn(
                          'h-8 gap-1 text-xs font-bold',
                          detailMode === 'revision'
                            ? 'bg-[#9a6b2b] text-white'
                            : 'border-[#edd39f] bg-[#fffaf0] text-[#8b5b14]',
                        )}
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        Yeni Revizyon
                      </Button>
                    </>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={selectedIndex <= 0}
                    onClick={() =>
                      selectedIndex > 0 &&
                      selectDocument(filteredItems[selectedIndex - 1].code)
                    }
                    aria-label="Önceki belge"
                    className="h-8 border-[#d6e1dc] bg-white px-2 text-xs text-[#2d584b]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={
                      selectedIndex < 0 ||
                      selectedIndex >= filteredItems.length - 1
                    }
                    onClick={() =>
                      selectedIndex >= 0 &&
                      selectedIndex < filteredItems.length - 1 &&
                      selectDocument(filteredItems[selectedIndex + 1].code)
                    }
                    aria-label="Sonraki belge"
                    className="h-8 border-[#d6e1dc] bg-white px-2 text-xs text-[#2d584b]"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 p-5">
                {/* Inline Edit Form */}
                {detailMode === 'edit' ? (
                  <form
                    onSubmit={(e) => void handleEditSubmit(e)}
                    className="space-y-3 rounded-xl border border-[#b9dbc9] bg-[#f7fbf9] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#18352e]">
                        {activeDoc.code} — Belge Bilgilerini Düzenle
                      </p>
                      <button
                        type="button"
                        onClick={() => setDetailMode('view')}
                        aria-label="Düzenlemeyi kapat"
                        className="text-[#5d736c] hover:text-[#18352e]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <label className="space-y-1 text-xs font-semibold text-[#2b4941] sm:col-span-2">
                        <span>Belge Adı *</span>
                        <input
                          type="text"
                          required
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                        <span>Disiplin</span>
                        <select
                          value={editDiscipline}
                          onChange={(e) => setEditDiscipline(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                        >
                          {Array.from(
                            new Set([
                              ...DOCUMENT_DISCIPLINES,
                              editDiscipline || 'Genel',
                            ]),
                          ).map((disc) => (
                            <option key={disc} value={disc}>
                              {disc}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                        <span>Durum</span>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                        >
                          {Array.from(
                            new Set([
                              ...DOCUMENT_STATUSES,
                              editStatus || 'Uygulamada',
                            ]),
                          ).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                        <span>Revizyon</span>
                        <input
                          type="text"
                          value={editRevision}
                          onChange={(e) => setEditRevision(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#2b4941]">
                        <span>Tarih</span>
                        <input
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#2b4941] sm:col-span-2">
                        <span>Dosya Adı</span>
                        <input
                          type="text"
                          value={editFileName}
                          onChange={(e) => setEditFileName(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#d6e1dc] bg-white px-3 text-xs"
                        />
                      </label>
                    </div>
                    {tasks.length > 0 ? (
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-[#2b4941]">
                          İlişkili Görevler ({editRelatedTasks.length} seçili)
                        </p>
                        <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto rounded-lg border border-[#d6e1dc] bg-white p-2">
                          {tasks.map((task) => {
                            const selected = editRelatedTasks.includes(
                              task.code.trim().toUpperCase(),
                            );
                            return (
                              <button
                                key={task.code}
                                type="button"
                                onClick={() =>
                                  toggleTaskCode(
                                    editRelatedTasks,
                                    setEditRelatedTasks,
                                    task.code,
                                  )
                                }
                                className={cn(
                                  'rounded-md border px-2 py-0.5 text-[10px] font-bold transition',
                                  selected
                                    ? 'border-[#236b58] bg-[#236b58] text-white'
                                    : 'border-[#d6e1dc] bg-[#f8fbf9] text-[#355249]',
                                )}
                              >
                                {task.code}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                    <label className="block space-y-1 text-xs font-semibold text-[#2b4941]">
                      <span>Revizyon Notu &amp; Geçmişi</span>
                      <textarea
                        rows={4}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        className="w-full rounded-lg border border-[#d6e1dc] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setDetailMode('view')}
                      >
                        Vazgeç
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={docActionBusy}
                        className="gap-1.5 bg-[#236b58] text-white"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {docActionBusy
                          ? 'Kaydediliyor…'
                          : 'Değişiklikleri Kaydet'}
                      </Button>
                    </div>
                  </form>
                ) : null}

                {/* Zero-Deletion Revision Bump Panel */}
                {detailMode === 'revision' ? (
                  <form
                    onSubmit={(e) => void handleRevisionSubmit(e)}
                    className="space-y-3 rounded-xl border border-[#edd39f] bg-[#fffaf0] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-bold text-[#7a4b12]">
                          {activeDoc.code} — Yeni Revizyon Yükselt (Sıfır Silme)
                        </p>
                        <p className="text-[11px] text-[#8d6833]">
                          Mevcut revizyon ({activeDoc.revision}) ve önceki Drive
                          bağlantısı otomatik olarak revizyon geçmişine işlenir.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailMode('view')}
                        aria-label="Revizyon formunu kapat"
                        className="text-[#8d6833] hover:text-[#5c390c]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <label className="space-y-1 text-xs font-semibold text-[#5c390c]">
                        <span>Yeni Revizyon *</span>
                        <input
                          type="text"
                          required
                          value={revNextCode}
                          onChange={(e) => setRevNextCode(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#e7c98f] bg-white px-3 text-xs font-bold text-[#18352e]"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#5c390c]">
                        <span>Revizyon Tarihi</span>
                        <input
                          type="date"
                          value={revDate}
                          onChange={(e) => setRevDate(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#e7c98f] bg-white px-3 text-xs text-[#18352e]"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#5c390c]">
                        <span>Yeni Durum</span>
                        <select
                          value={revStatus}
                          onChange={(e) => setRevStatus(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#e7c98f] bg-white px-3 text-xs text-[#18352e]"
                        >
                          {DOCUMENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#5c390c] sm:col-span-3">
                        <span>Revizyon Değişiklik Özeti *</span>
                        <input
                          type="text"
                          required
                          value={revSummary}
                          onChange={(e) => setRevSummary(e.target.value)}
                          placeholder="Örn: İşveren onayı sonrası 1. kat mekanik şaft ölçüsü güncellendi"
                          className="h-9 w-full rounded-lg border border-[#e7c98f] bg-white px-3 text-xs text-[#18352e]"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#5c390c]">
                        <span>Yeni Dosya Adı</span>
                        <input
                          type="text"
                          value={revFileName}
                          onChange={(e) => setRevFileName(e.target.value)}
                          className="h-9 w-full rounded-lg border border-[#e7c98f] bg-white px-3 text-xs text-[#18352e]"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#5c390c] sm:col-span-2">
                        <span>Yeni Drive Linki (Değiştiyse)</span>
                        <input
                          type="url"
                          value={revDriveUrl}
                          onChange={(e) => setRevDriveUrl(e.target.value)}
                          placeholder="Boş bırakılırsa mevcut Drive linki korunur"
                          className="h-9 w-full rounded-lg border border-[#e7c98f] bg-white px-3 text-xs text-[#18352e]"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setDetailMode('view')}
                      >
                        Vazgeç
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={docActionBusy}
                        className="gap-1.5 bg-[#9a6b2b] text-white hover:bg-[#7d5520]"
                      >
                        <GitBranch className="h-3.5 w-3.5" />
                        {docActionBusy
                          ? 'Yükseltiliyor…'
                          : `${revNextCode || 'Yeni Revizyon'} Yayınla`}
                      </Button>
                    </div>
                  </form>
                ) : null}

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#5c726b]">
                      Revizyon
                    </span>
                    <p className="mt-1 text-xs font-bold text-[#203230]">
                      {activeDoc.revision}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#5c726b]">
                      Disiplin
                    </span>
                    <p className="mt-1 text-xs font-bold text-[#203230]">
                      {activeDoc.discipline || 'Genel'}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-xl border border-[#e8efec] bg-[#fbfcfb] p-3 sm:col-span-1">
                    <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#5c726b]">
                      Dosya Adı
                    </span>
                    <p className="mt-1 break-all text-xs font-semibold text-[#203230]">
                      {activeDoc.fileName || 'Dosya adı belirtilmedi'}
                    </p>
                  </div>
                </div>

                {/* Revision Note */}
                <div className="rounded-xl border border-[#e0ebe5] bg-[#f7fbf9] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#4b6b61]">
                    Revizyon Notu &amp; Geçmişi
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-xs leading-5 text-[#2d443f]">
                    {activeDoc.note?.trim() ||
                      'Bu belge için ek revizyon notu girilmedi; ilgili iş planı ve teyit bağlantıları aşağıda listelenir.'}
                  </p>
                </div>

                {/* Google Drive PDF / Pafta Önizleme */}
                {(() => {
                  const savedUrl = driveLinks[activeDoc.code] ?? '';
                  const fileId = extractDriveFileId(savedUrl);
                  return (
                    <div className="space-y-2.5 rounded-xl border border-[#d6e4dd] bg-[#f9fcfa] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#236b58]">
                            PDF / Belge Önizleme (Google Drive)
                          </p>
                          <p className="text-[11px] text-[#556d65]">
                            Belgeyi Drive klasörüne yükleyip paylaşım linkini
                            yapıştırın; PDF doğrudan ekranda açılır.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!readOnly && driveReady ? (
                            <label
                              htmlFor={`doc-upload-${activeDoc.code}`}
                              className={cn(
                                'inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#edd39f] bg-[#fffaf0] px-2.5 text-[11px] font-bold text-[#8b5b14] transition hover:bg-[#fff2d6]',
                                fileUploadBusy &&
                                  'pointer-events-none opacity-60',
                              )}
                            >
                              <CloudUpload className="h-3.5 w-3.5" />
                              {fileUploadBusy
                                ? 'Yükleniyor…'
                                : 'Dosya / PDF Yükle (Drive)'}
                              <input
                                id={`doc-upload-${activeDoc.code}`}
                                type="file"
                                accept=".pdf,.xlsx,.xls,.docx,.dwg,.dxf,.png,.jpg,.jpeg"
                                className="sr-only"
                                onChange={(event) =>
                                  void handleDocumentFileUpload(event)
                                }
                              />
                            </label>
                          ) : null}
                          {DRIVE_DOCUMENTS_ROOT_FOLDER_URL ? (
                            <a
                              href={DRIVE_DOCUMENTS_ROOT_FOLDER_URL}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c7ddd2] bg-white px-2.5 text-[11px] font-bold text-[#236b58] transition hover:bg-[#edf6f1]"
                            >
                              <FolderOpen className="h-3.5 w-3.5" /> Drive
                              Klasörü
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="url"
                          value={driveInput || savedUrl}
                          onChange={(e) => setDriveInput(e.target.value)}
                          placeholder="https://drive.google.com/file/d/.../view"
                          aria-label="Google Drive PDF veya belge bağlantısı"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#d0ded7] bg-white px-2.5 text-xs text-[#243a36] outline-none focus:border-[#236b58]"
                        />
                        <div className="flex shrink-0 gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              const nextUrl = (driveInput || savedUrl).trim();
                              const next = {
                                ...driveLinks,
                                [activeDoc.code]: nextUrl,
                              };
                              commitDriveLinks(next);
                              setDriveInput('');
                              setPreviewExpanded(true);
                            }}
                            className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                          >
                            Bağla
                          </Button>
                          {fileId ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setPreviewExpanded((v) => !v)}
                              className="h-9 border-[#c7ddd2] bg-white text-xs font-bold text-[#236b58]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              {previewExpanded ? 'Gizle' : 'Önizle'}
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      {fileId && previewExpanded ? (
                        <div className="space-y-1.5">
                          <iframe
                            src={`https://drive.google.com/file/d/${fileId}/preview`}
                            title={`${activeDoc.code} ${activeDoc.name} PDF Önizleme`}
                            className="h-[380px] w-full rounded-xl border border-[#d6e4dd] bg-white"
                            allow="autoplay"
                          />
                          <a
                            href={`https://drive.google.com/file/d/${fileId}/view`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#236b58] hover:underline"
                          >
                            Google Drive’da tam ekran aç{' '}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      ) : savedUrl && !fileId ? (
                        <p className="text-[11px] text-[#9a681e]">
                          Geçerli bir Google Drive dosya bağlantısı algılanamadı
                          (ör. <code>.../file/d/DOSYA_ID/view</code>).
                        </p>
                      ) : null}
                    </div>
                  );
                })()}

                {/* Linked Tasks */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#556d65]">
                      İlişkili İş Planı Kalemleri ({matchedTasks.length})
                    </p>
                    {onNavigate ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('plan')}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#236b58] hover:underline"
                      >
                        İş Planını Aç <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                  {matchedTasks.length > 0 ? (
                    <div className="max-h-[190px] space-y-1.5 overflow-y-auto pr-0.5">
                      {matchedTasks.slice(0, 12).map((task) => (
                        <div
                          key={task.code}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#e6eeea] bg-[#fbfcfb] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#243a36]">
                              <span className="mr-1.5 font-mono text-[10px] font-bold text-[#9a6b2b]">
                                {task.code}
                              </span>
                              {task.name}
                            </p>
                            <p className="truncate text-[10px] text-[#5c726b]">
                              {task.phase}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span className="text-[11px] font-bold text-[#236b58]">
                              %{task.progress ?? 0}
                            </span>
                            <StatusPill label={task.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed border-[#d8e4de] bg-[#fbfdfb] px-3 py-2.5 text-xs text-[#647972]">
                      Bu belge koduna doğrudan bağlı görev satırı bulunmuyor.
                    </p>
                  )}
                </div>

                {/* Linked Confirmations / Kanban */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#556d65]">
                      İlişkili Teyit &amp; Kanban Kayıtları (
                      {matchedConfirmations.length})
                    </p>
                    {onNavigate ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('coordination')}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8d5c16] hover:underline"
                      >
                        Kanban’ı Aç <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ) : null}
                  </div>
                  {matchedConfirmations.length > 0 ? (
                    <div className="space-y-1.5">
                      {matchedConfirmations.slice(0, 6).map((conf) => (
                        <div
                          key={conf.code}
                          className="flex items-start justify-between gap-2 rounded-lg border border-[#e6eeea] bg-[#fbfcfb] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#243a36]">
                              <span className="mr-1.5 font-mono text-[10px] font-bold text-[#9a6b2b]">
                                {conf.code}
                              </span>
                              {conf.subject}
                            </p>
                            <p className="mt-0.5 text-[10px] text-[#5c726b]">
                              {conf.discipline} · {conf.owner}
                            </p>
                          </div>
                          <StatusPill label={conf.status} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed border-[#d8e4de] bg-[#fbfdfb] px-3 py-2.5 text-xs text-[#647972]">
                      Bu belgeye atıf yapan açık veya kapalı teyit kaydı yok.
                    </p>
                  )}
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="p-8 text-center text-xs text-[#647972]">
              Belge kaydı yok.
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}

export function CoordinationView({
  confirmations,
  catalogIssues,
  rooms,
  drawingSheets,
  assigneeOptions,
  projectName,
  projectCode,
  actorLabel,
  isLive,
  canSave,
  initialSelectedCode,
  onInitialSelectedHandled,
  onAddConfirmation,
  onUpdateConfirmation,
  onSeedCatalogIssues,
  onBulkSyncRoomPunches,
  onOpenRoom,
  onArchiveKanbanToDrive,
}: {
  confirmations: ConfirmationImport[];
  catalogIssues?: readonly ConfirmationImport[];
  rooms?: RoomHandover[];
  drawingSheets?: ProjectDrawingSheet[];
  assigneeOptions?: readonly AssigneeOption[];
  projectName: string;
  projectCode: string;
  actorLabel: string;
  isLive: boolean;
  canSave: boolean;
  initialSelectedCode?: string;
  onInitialSelectedHandled?: () => void;
  onAddConfirmation: (
    confirmation: ConfirmationImport,
    options?: {
      linkedRoomCode?: string;
      linkedPunchId?: string;
      syncToRoomPunch?: boolean;
    },
  ) => Promise<void>;
  onUpdateConfirmation: (
    code: string,
    patch: LiveConfirmationPatch,
  ) => Promise<void> | void;
  onSeedCatalogIssues?: (
    items: ConfirmationImport[],
  ) => Promise<{ inserted: number; skipped: number }>;
  onBulkSyncRoomPunches?: () => Promise<{
    created: number;
    updatedRooms: number;
  }>;
  onOpenRoom?: (roomCode: string) => void;
  onArchiveKanbanToDrive?: () => Promise<void>;
}) {
  return (
    <CoordinationBoard
      confirmations={confirmations}
      catalogIssues={catalogIssues}
      rooms={rooms}
      drawingSheets={drawingSheets}
      assigneeOptions={assigneeOptions}
      projectName={projectName}
      projectCode={projectCode}
      actorLabel={actorLabel}
      isLive={isLive}
      canSave={canSave}
      initialSelectedCode={initialSelectedCode}
      onInitialSelectedHandled={onInitialSelectedHandled}
      onAddConfirmation={onAddConfirmation}
      onUpdateConfirmation={onUpdateConfirmation}
      onSeedCatalogIssues={onSeedCatalogIssues}
      onBulkSyncRoomPunches={onBulkSyncRoomPunches}
      onOpenRoom={onOpenRoom}
      onArchiveKanbanToDrive={onArchiveKanbanToDrive}
    />
  );
}
