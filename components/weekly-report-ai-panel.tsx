'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  Bot,
  CalendarRange,
  CheckCircle2,
  ClipboardCopy,
  CloudDownload,
  CloudUpload,
  FileJson,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AI_MASTER_SCHEMA_VERSION,
  buildAiMasterPrompt,
  buildAiMasterTemplate,
  extractJsonFromAiText,
  planAiMasterMerge,
  type AiMasterMergePlan,
} from '@/lib/ai-master-sync';
import { formatDate } from '@/lib/format';
import type {
  ConfirmationImport,
  DocumentImport,
  ReportImport,
  TaskImport,
} from '@/lib/plan-import';
import type { ProcurementPackage } from '@/lib/procurement';
import type { RoomHandover } from '@/lib/room-handover';
import type { ScheduleResult } from '@/lib/schedule';
import { totalHeadcount, type DailyManpowerEntry } from '@/lib/site-ops';
import { cn } from '@/lib/utils';
import {
  buildAutoWeeklyReport,
  formatWeeklyWhatsAppReport,
  type AutoWeeklyReportResult,
} from '@/lib/weekly-report';

export type WeeklyReportAiTab = 'weekly' | 'ai-sync';

export type AiMasterSelection = {
  weeklyReport: boolean;
  tasks: boolean;
  rooms: boolean;
  kanbanUpdates: boolean;
  newKanbanItems: boolean;
  manpower: boolean;
  procurement: boolean;
  documents: boolean;
};

function defaultDateRange(): { periodStart: string; periodEnd: string } {
  const end = new Date();
  const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
  return {
    periodStart: start.toISOString().slice(0, 10),
    periodEnd: end.toISOString().slice(0, 10),
  };
}

export function WeeklyReportAiPanel({
  initialTab,
  project,
  schedule,
  tasks,
  rooms,
  confirmations,
  procurement,
  manpower,
  documents,
  docDriveLinks,
  existingReports,
  isLive,
  canWriteLive,
  onSaveWeeklyReport,
  onApplyAiMasterPlan,
  onClose,
}: {
  initialTab: WeeklyReportAiTab;
  project: {
    code: string;
    name: string;
    location: string;
    targetDate: string | null;
  };
  schedule: ScheduleResult;
  tasks: TaskImport[];
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  procurement: ProcurementPackage[];
  manpower: DailyManpowerEntry[];
  documents: DocumentImport[];
  docDriveLinks: Record<string, string>;
  existingReports: ReportImport[];
  isLive: boolean;
  canWriteLive: boolean;
  onSaveWeeklyReport: (report: ReportImport) => Promise<void>;
  onApplyAiMasterPlan: (
    plan: AiMasterMergePlan,
    selection: AiMasterSelection,
    onProgress: (msg: string) => void,
  ) => Promise<string>;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<WeeklyReportAiTab>(initialTab);
  const initialRange = useMemo(() => defaultDateRange(), []);
  const [periodStart, setPeriodStart] = useState(initialRange.periodStart);
  const [periodEnd, setPeriodEnd] = useState(initialRange.periodEnd);

  const generatedBase = useMemo<AutoWeeklyReportResult>(
    () =>
      buildAutoWeeklyReport({
        projectCode: project.code,
        projectName: project.name,
        targetDate: project.targetDate,
        periodStart,
        periodEnd,
        schedule,
        tasks,
        rooms,
        confirmations,
        procurement,
        manpower,
        documents,
        existingReports,
      }),
    [
      confirmations,
      documents,
      existingReports,
      manpower,
      periodEnd,
      periodStart,
      procurement,
      project.code,
      project.name,
      project.targetDate,
      rooms,
      schedule,
      tasks,
    ],
  );

  const [draftOverrides, setDraftOverrides] = useState<Partial<ReportImport>>(
    {},
  );
  const draftReport: ReportImport = {
    ...generatedBase.report,
    ...draftOverrides,
  };

  const [weeklyBusy, setWeeklyBusy] = useState(false);
  const [weeklyStatus, setWeeklyStatus] = useState('');
  const [weeklyError, setWeeklyError] = useState('');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  // AI Master Sync State
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const [rawAiText, setRawAiText] = useState('');
  const [parseError, setParseError] = useState('');
  const [mergePlan, setMergePlan] = useState<AiMasterMergePlan | null>(null);
  const [selection, setSelection] = useState<AiMasterSelection>({
    weeklyReport: true,
    tasks: true,
    rooms: true,
    kanbanUpdates: true,
    newKanbanItems: true,
    manpower: true,
    procurement: true,
    documents: true,
  });
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyProgress, setApplyProgress] = useState('');
  const [applyResultMsg, setApplyResultMsg] = useState('');
  const [applyError, setApplyError] = useState('');

  const duplicateCodeExists = existingReports.some(
    (r) =>
      r.code.trim().toUpperCase() === draftReport.code.trim().toUpperCase(),
  );

  function rebuildFromLive() {
    setDraftOverrides({});
    setWeeklyError('');
    setWeeklyStatus(
      'Haftalık rapor canlı portal verileriyle yeniden oluşturuldu.',
    );
  }

  async function handleCopyWeeklyWhatsApp() {
    const formatted = formatWeeklyWhatsAppReport(
      draftReport,
      generatedBase.metrics,
      project.name,
    );
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2600);
    } catch {
      setWeeklyError('Pano erişimi engellendi; lütfen tekrar deneyin.');
    }
  }

  async function handleSaveWeekly() {
    if (!canWriteLive || weeklyBusy) return;
    if (!draftReport.code.trim()) {
      setWeeklyError('Rapor kodu boş bırakılamaz.');
      return;
    }
    if (duplicateCodeExists) {
      setWeeklyError(
        `"${draftReport.code}" kodu zaten kayıtlı. Mevcut raporu korumak için farklı bir kod kullanın.`,
      );
      return;
    }
    setWeeklyBusy(true);
    setWeeklyError('');
    setWeeklyStatus('');
    try {
      await onSaveWeeklyReport({
        ...draftReport,
        periodStart,
        periodEnd,
        reportDate: periodEnd,
      });
      setWeeklyStatus(
        isLive
          ? `${draftReport.code} haftalık raporu Supabase veritabanına kaydedildi ve Google Drive (03_Saha_Raporlari) arşivine aktarıldı.`
          : `${draftReport.code} haftalık raporu yerel çalışma alanına eklendi.`,
      );
      setDraftOverrides({});
    } catch (error) {
      setWeeklyError(
        error instanceof Error
          ? error.message
          : 'Haftalık rapor kaydedilemedi.',
      );
    } finally {
      setWeeklyBusy(false);
    }
  }

  function handleDownloadMasterTemplate() {
    const pkg = buildAiMasterTemplate({
      project,
      tasks,
      rooms,
      confirmations,
      procurement,
      manpower,
      documents,
      docDriveLinks,
      reports: existingReports,
    });
    const jsonText = JSON.stringify(pkg, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    const fileName = `${project.code}-AI-Master-${stamp}.json`;
    const blob = new Blob([jsonText], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportMessage(
      `${fileName} indirildi (${tasks.length} görev · ${rooms.length} mahal [fotoğrafsız kompakt] · ${confirmations.length} Kanban · ${procurement.length} tedarik · ${pkg.referenceCatalog.manpowerRecent.length} puantaj · ${documents.length} belge).`,
    );
  }

  async function handleCopyAiPrompt() {
    const prompt = buildAiMasterPrompt({
      projectCode: project.code,
      projectName: project.name,
      targetDate: project.targetDate,
      todayIso: new Date().toISOString().slice(0, 10),
    });
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2800);
    } catch {
      setParseError(
        'Pano erişimi engellendi; lütfen tarayıcı iznini kontrol edin.',
      );
    }
  }

  async function handleUploadAiFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setRawAiText(text);
      analyzeAiText(text);
    } catch {
      setParseError('Seçilen dosya okunamadı.');
    }
  }

  function analyzeAiText(inputText = rawAiText) {
    setParseError('');
    setApplyResultMsg('');
    setApplyError('');
    const extracted = extractJsonFromAiText(inputText);
    if (!extracted.ok) {
      setMergePlan(null);
      setParseError(extracted.error);
      return;
    }
    const plan = planAiMasterMerge(extracted.data, {
      projectCode: project.code,
      tasks,
      rooms,
      confirmations,
      procurement,
      manpower,
      documents,
      docDriveLinks,
      reports: existingReports,
    });
    setMergePlan(plan);
    setSelection({
      weeklyReport: Boolean(plan.weeklyReport),
      tasks: plan.taskUpdates.length > 0,
      rooms: plan.roomUpdates.length > 0,
      kanbanUpdates: plan.kanbanUpdates.length > 0,
      newKanbanItems: plan.newKanbanItems.length > 0,
      manpower: plan.manpowerEntries.length > 0,
      procurement:
        plan.procurementUpdates.length > 0 ||
        plan.newProcurementPackages.length > 0,
      documents: plan.documentUpdates.length > 0,
    });
  }

  function clearAiInput() {
    setRawAiText('');
    setParseError('');
    setMergePlan(null);
    setApplyResultMsg('');
    setApplyError('');
    setApplyProgress('');
  }

  const selectedCount = mergePlan
    ? (selection.weeklyReport && mergePlan.weeklyReport ? 1 : 0) +
      (selection.tasks ? mergePlan.taskUpdates.length : 0) +
      (selection.rooms ? mergePlan.roomUpdates.length : 0) +
      (selection.kanbanUpdates ? mergePlan.kanbanUpdates.length : 0) +
      (selection.newKanbanItems ? mergePlan.newKanbanItems.length : 0) +
      (selection.manpower ? mergePlan.manpowerEntries.length : 0) +
      (selection.procurement
        ? mergePlan.procurementUpdates.length +
          mergePlan.newProcurementPackages.length
        : 0) +
      (selection.documents ? mergePlan.documentUpdates.length : 0)
    : 0;

  async function handleApplySelected() {
    if (!mergePlan || selectedCount === 0 || !canWriteLive || applyBusy) return;
    setApplyBusy(true);
    setApplyError('');
    setApplyResultMsg('');
    setApplyProgress('Kayıpsız birleştirme başlatılıyor…');
    try {
      const msg = await onApplyAiMasterPlan(
        mergePlan,
        selection,
        setApplyProgress,
      );
      setApplyResultMsg(msg);
      setApplyProgress('');
    } catch (error) {
      setApplyError(
        error instanceof Error
          ? error.message
          : 'AI güncellemeleri uygulanırken bir hata oluştu.',
      );
      setApplyProgress('');
    } finally {
      setApplyBusy(false);
    }
  }

  return (
    <section
      aria-label="Haftalık Rapor Oluşturucu ve AI Master Güncelleme"
      className="no-print space-y-4 rounded-2xl border border-[#c5ded2] bg-white p-4 shadow-[0_12px_36px_rgba(32,58,50,.08)] sm:p-5"
    >
      {/* Panel Header */}
      <div className="flex flex-col gap-3 border-b border-[#eaf1ed] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#eef8f2] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#1f5c4a]">
              <Sparkles className="h-3 w-3" /> Akıllı Rapor &amp; Senkronizasyon
            </span>
            <Badge
              variant="outline"
              className="border-[#cbe0d5] bg-[#f8fcfa] text-[10px] font-semibold text-[#315b4d]"
            >
              Kayıpsız Mod ({AI_MASTER_SCHEMA_VERSION})
            </Badge>
          </div>
          <h2 className="mt-1.5 text-base font-bold text-[#1f342f] sm:text-lg">
            Haftalık Rapor Oluşturucu &amp; AI Master Paket
          </h2>
          <p className="mt-0.5 text-xs text-[#546b64]">
            Canlı verilerden tek tıkla haftalık rapor üretin veya WhatsApp saha
            yazışmalarını AI ile analiz ettirip tüm portalı sıfır veri kaybıyla
            güncelleyin.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onClose}
          className="h-9 w-fit shrink-0 border-[#d4e2dc] text-xs font-semibold text-[#3d564e]"
        >
          <X className="h-3.5 w-3.5" /> Kapat
        </Button>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setActiveTab('weekly')}
          aria-pressed={activeTab === 'weekly'}
          className={cn(
            'flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition',
            activeTab === 'weekly'
              ? 'border-[#236b58] bg-[#236b58] text-white shadow-sm'
              : 'border-[#d6e4dd] bg-[#f8fbf9] text-[#35554c] hover:bg-[#eef6f2]',
          )}
        >
          <CalendarRange className="h-4 w-4 shrink-0" />
          <span>Otomatik Haftalık Rapor Oluşturucu</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ai-sync')}
          aria-pressed={activeTab === 'ai-sync'}
          className={cn(
            'flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition',
            activeTab === 'ai-sync'
              ? 'border-[#236b58] bg-[#236b58] text-white shadow-sm'
              : 'border-[#d6e4dd] bg-[#f8fbf9] text-[#35554c] hover:bg-[#eef6f2]',
          )}
        >
          <Bot className="h-4 w-4 shrink-0" />
          <span>AI Master Paket (WhatsApp → Tam Güncelleme)</span>
        </button>
      </div>

      {/* TAB 1: AUTO WEEKLY REPORT GENERATOR */}
      {activeTab === 'weekly' ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-[#dfeae4] bg-[#f7fbf9] p-3.5 sm:flex-row sm:items-end sm:justify-between">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="weekly-period-start"
                  className="block text-[11px] font-bold text-[#38574e]"
                >
                  Dönem Başlangıcı
                </label>
                <input
                  id="weekly-period-start"
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#cdded6] bg-white px-2.5 text-xs text-[#203530] outline-none focus:border-[#236b58]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="weekly-period-end"
                  className="block text-[11px] font-bold text-[#38574e]"
                >
                  Dönem Bitişi
                </label>
                <input
                  id="weekly-period-end"
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#cdded6] bg-white px-2.5 text-xs text-[#203530] outline-none focus:border-[#236b58]"
                />
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={rebuildFromLive}
              className="h-9 border-[#bdd6ca] bg-white text-xs font-bold text-[#1f5c4a] hover:bg-[#edf7f2]"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Canlı Veriden Yeniden
              Oluştur
            </Button>
          </div>

          {/* Live Metrics Summary */}
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-xl border border-[#e3ece7] bg-[#fcfefd] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#5c726b]">
                İş Programı
              </p>
              <p className="mt-1 text-lg font-bold text-[#1f342f]">
                %{generatedBase.metrics.overallProgress ?? 0}
              </p>
              <p className="text-[11px] text-[#556d65]">
                {generatedBase.metrics.completedTasks} tamamlandı ·{' '}
                {generatedBase.metrics.inProgressTasks} devam
              </p>
            </div>
            <div className="rounded-xl border border-[#e3ece7] bg-[#fcfefd] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#5c726b]">
                {generatedBase.metrics.totalRooms} Mahal QA/QC
              </p>
              <p className="mt-1 text-lg font-bold text-[#1f342f]">
                {generatedBase.metrics.deliveredRooms} teslim
              </p>
              <p className="text-[11px] text-[#556d65]">
                {generatedBase.metrics.roomConflictCount} çakışma ·{' '}
                {generatedBase.metrics.totalRoomPhotos} fotoğraf
              </p>
            </div>
            <div className="rounded-xl border border-[#e3ece7] bg-[#fcfefd] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#5c726b]">
                Kanban &amp; Tedarik
              </p>
              <p className="mt-1 text-lg font-bold text-[#1f342f]">
                {generatedBase.metrics.openKanbanCount} açık
              </p>
              <p className="text-[11px] text-[#556d65]">
                {generatedBase.metrics.criticalKanbanCount} kritik ·{' '}
                {generatedBase.metrics.criticalProcurementCount} kritik tedarik
              </p>
            </div>
            <div className="rounded-xl border border-[#e3ece7] bg-[#fcfefd] p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#5c726b]">
                Puantaj &amp; İSG
              </p>
              <p className="mt-1 text-lg font-bold text-[#1f342f]">
                {generatedBase.metrics.avgDailyHeadcount} kişi/gün
              </p>
              <p className="text-[11px] text-[#556d65]">
                {generatedBase.metrics.totalManDays} adam-gün · İSG:{' '}
                {generatedBase.metrics.avgHseScore ?? '—'}
              </p>
            </div>
          </div>

          {/* Editable Draft Report Fields */}
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="weekly-report-code"
                  className="block text-[11px] font-bold text-[#38574e]"
                >
                  Rapor Kodu (Benzersiz — eski raporları korur)
                </label>
                <input
                  id="weekly-report-code"
                  type="text"
                  value={draftReport.code}
                  onChange={(e) =>
                    setDraftOverrides((cur) => ({
                      ...cur,
                      code: e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-[#d2e0da] bg-white px-2.5 text-xs font-semibold text-[#203530] outline-none focus:border-[#236b58]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="weekly-record-type"
                  className="block text-[11px] font-bold text-[#38574e]"
                >
                  Rapor Türü
                </label>
                <input
                  id="weekly-record-type"
                  type="text"
                  value={draftReport.recordType}
                  onChange={(e) =>
                    setDraftOverrides((cur) => ({
                      ...cur,
                      recordType: e.target.value,
                    }))
                  }
                  className="h-9 w-full rounded-lg border border-[#d2e0da] bg-white px-2.5 text-xs text-[#203530] outline-none focus:border-[#236b58]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="weekly-general-note"
                className="block text-[11px] font-bold text-[#38574e]"
              >
                Dönem Özeti
              </label>
              <textarea
                id="weekly-general-note"
                rows={3}
                value={draftReport.generalNote}
                onChange={(e) =>
                  setDraftOverrides((cur) => ({
                    ...cur,
                    generalNote: e.target.value,
                  }))
                }
                className="w-full rounded-lg border border-[#d2e0da] bg-white p-2.5 text-xs leading-relaxed text-[#203530] outline-none focus:border-[#236b58]"
              />
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="weekly-progress-note"
                  className="block text-[11px] font-bold text-[#38574e]"
                >
                  Fiziksel İlerleme, Fazlar, Tüm Mahaller &amp; Tedarik
                </label>
                <textarea
                  id="weekly-progress-note"
                  rows={6}
                  value={draftReport.progressNote}
                  onChange={(e) =>
                    setDraftOverrides((cur) => ({
                      ...cur,
                      progressNote: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-[#d2e0da] bg-white p-2.5 text-xs leading-relaxed text-[#203530] outline-none focus:border-[#236b58]"
                />
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor="weekly-team-note"
                    className="block text-[11px] font-bold text-[#38574e]"
                  >
                    Saha Ekibi &amp; Puantaj Özeti
                  </label>
                  <textarea
                    id="weekly-team-note"
                    rows={3}
                    value={draftReport.teamNote}
                    onChange={(e) =>
                      setDraftOverrides((cur) => ({
                        ...cur,
                        teamNote: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-[#d2e0da] bg-white p-2.5 text-xs leading-relaxed text-[#203530] outline-none focus:border-[#236b58]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="weekly-safety-note"
                    className="block text-[11px] font-bold text-[#38574e]"
                  >
                    İSG, Kalite, Çakışma &amp; Kritik Kanban Riskleri
                  </label>
                  <textarea
                    id="weekly-safety-note"
                    rows={3}
                    value={draftReport.safetyQualityNote}
                    onChange={(e) =>
                      setDraftOverrides((cur) => ({
                        ...cur,
                        safetyQualityNote: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-[#d2e0da] bg-white p-2.5 text-xs leading-relaxed text-[#203530] outline-none focus:border-[#236b58]"
                  />
                </div>
              </div>
            </div>
          </div>

          {!canWriteLive && isLive ? (
            <output className="block rounded-xl border border-[#edd39f] bg-[#fffaf0] px-3.5 py-2.5 text-xs text-[#7c5316]">
              Salt okunur önizleme: Canlı Supabase veritabanına ve Drive
              klasörüne kaydetmek için Google ile yetkili girişi gerekir; ancak
              haftalık raporu kopyalayıp PDF yazdırabilirsiniz.
            </output>
          ) : null}

          {weeklyError ? (
            <output className="block rounded-xl border border-[#f1c4b8] bg-[#fff3f0] px-3.5 py-2.5 text-xs font-semibold text-[#9a3522]">
              {weeklyError}
            </output>
          ) : null}

          {weeklyStatus ? (
            <output className="flex items-center gap-2 rounded-xl border border-[#bde0cd] bg-[#effaf4] px-3.5 py-2.5 text-xs font-semibold text-[#1f5c4a]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{weeklyStatus}</span>
            </output>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              disabled={!canWriteLive || weeklyBusy || duplicateCodeExists}
              onClick={() => void handleSaveWeekly()}
              className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {weeklyBusy
                ? 'Kaydediliyor…'
                : isLive
                  ? 'Supabase + Drive’a Kaydet'
                  : 'Yerel Önizlemeye Kaydet'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleCopyWeeklyWhatsApp()}
              className="h-9 border-[#c4dcd0] bg-white text-xs font-bold text-[#1f5c4a] hover:bg-[#eef7f2]"
            >
              <ClipboardCopy className="h-3.5 w-3.5" />
              {copiedWhatsApp
                ? 'WhatsApp Raporu Kopyalandı'
                : 'WhatsApp Raporu Kopyala'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="h-9 border-[#d2e0da] bg-white text-xs font-bold text-[#38534b]"
            >
              <Printer className="h-3.5 w-3.5" /> Yazdır / PDF
            </Button>
          </div>
        </div>
      ) : (
        /* TAB 2: AI MASTER TEMPLATE & LOSSLESS SYNC */
        <div className="space-y-4">
          {/* 3-Step Workflow Explainer + Export Controls */}
          <div className="rounded-xl border border-[#d6e6de] bg-[#f6fbf8] p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#1f5c4a]">
              Adım 1 · Master Şablonu İndir &amp; AI Promptunu Kopyala
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#4f675f]">
              1) Mevcut tüm görev, mahal, Kanban, tedarik, puantaj ve
              belgelerin kompakt referansını içeren Master JSON şablonunu
              indirin. 2) WhatsApp saha grubundaki haftalık mesajları ve bu
              dosyayı herhangi bir yapay zekaya (Gemini, ChatGPT, Claude)
              kopyaladığınız prompt ile verin. 3) AI’ın ürettiği JSON cevabını
              aşağıya yapıştırın — API anahtarı gerekmez.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleDownloadMasterTemplate}
                className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
              >
                <CloudDownload className="h-3.5 w-3.5" /> Master Şablonu İndir
                (.json)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleCopyAiPrompt()}
                className="h-9 border-[#bdd6ca] bg-white text-xs font-bold text-[#1f5c4a] hover:bg-[#ebf6f0]"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                {copiedPrompt
                  ? 'AI Promptu Kopyalandı'
                  : 'AI Promptunu Kopyala'}
              </Button>
            </div>
            {exportMessage ? (
              <output className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#c6e1d3] bg-white px-3 py-2 text-[11px] text-[#264b3f]">
                <FileJson className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#236b58]" />
                <span>{exportMessage}</span>
              </output>
            ) : null}
          </div>

          {/* Step 2: Paste or Upload AI Response */}
          <div className="space-y-2.5 rounded-xl border border-[#dfeae4] bg-white p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <label
                htmlFor="ai-master-raw-input"
                className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#1f5c4a]"
              >
                Adım 2 · Yapay Zeka Çıktısını Yapıştır veya Dosya Yükle
              </label>
              <label
                htmlFor="ai-master-file-input"
                className="inline-flex h-8 w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-[#c8ded2] bg-[#f4faf6] px-3 text-[11px] font-bold text-[#1f5c4a] transition hover:bg-[#e5f3eb]"
              >
                <Upload className="h-3.5 w-3.5" /> .JSON Dosyası Seç
                <input
                  id="ai-master-file-input"
                  type="file"
                  accept=".json,.txt,application/json,text/plain"
                  onChange={(e) => void handleUploadAiFile(e)}
                  className="sr-only"
                />
              </label>
            </div>
            <textarea
              id="ai-master-raw-input"
              rows={6}
              value={rawAiText}
              onChange={(e) => setRawAiText(e.target.value)}
              placeholder="AI yanıtını (doğrudan JSON veya ```json ... ``` bloğu dahil tüm metni) buraya yapıştırın…"
              className="w-full rounded-xl border border-[#cdded6] bg-[#fafcfb] p-3 font-mono text-[11px] leading-relaxed text-[#1f342f] outline-none focus:border-[#236b58] focus:bg-white"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => analyzeAiText(rawAiText)}
                className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
              >
                <Sparkles className="h-3.5 w-3.5" /> Değişiklikleri Analiz Et
                &amp; Önizle
              </Button>
              {rawAiText || mergePlan ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={clearAiInput}
                  className="h-9 border-[#d4e2dc] text-xs font-semibold text-[#486058]"
                >
                  Temizle
                </Button>
              ) : null}
            </div>
            {parseError ? (
              <output className="block rounded-xl border border-[#f1c4b8] bg-[#fff3f0] px-3.5 py-2.5 text-xs font-semibold text-[#9a3522]">
                {parseError}
              </output>
            ) : null}
          </div>

          {/* Step 3: Non-Destructive Diff Preview & Apply */}
          {mergePlan ? (
            <div className="space-y-3 rounded-xl border border-[#c5ded2] bg-[#fbfdfb] p-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-[#bce0cc] bg-[#eefaf3] px-3.5 py-2.5 text-xs text-[#1d5342]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1f6a52]" />
                <div>
                  <p className="font-bold">
                    Kayıpsız Birleştirme Aktif — Sıfır Silme Garantisi
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#2e6251]">
                    Dokunulmayan tüm görevler, mahallerdeki mevcut fotoğraflar,
                    4 disiplin onayları, eski Kanban notları, puantaj günleri ve
                    geçmiş raporlar olduğu gibi korunur.
                  </p>
                </div>
              </div>

              {mergePlan.warnings.length > 0 ? (
                <div className="rounded-xl border border-[#edd39f] bg-[#fffaf0] px-3.5 py-2.5 text-xs text-[#7b5214]">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Dikkat ({mergePlan.warnings.length} uyarı — diğer
                      değişiklikleri engellemez)
                    </span>
                  </div>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px]">
                    {mergePlan.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {mergePlan.totalChanges === 0 ? (
                <output className="block rounded-xl border border-[#dce6e1] bg-white px-3.5 py-3 text-xs text-[#4b625b]">
                  Girilen JSON mevcut canlı verilerle aynı veya uygulanacak yeni
                  değişiklik içermiyor.
                </output>
              ) : (
                <>
                  {/* Selective Checkboxes */}
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      {
                        key: 'weeklyReport' as const,
                        label: 'Haftalık Rapor',
                        count: mergePlan.weeklyReport ? 1 : 0,
                      },
                      {
                        key: 'tasks' as const,
                        label: 'Görev Güncellemeleri',
                        count: mergePlan.taskUpdates.length,
                      },
                      {
                        key: 'rooms' as const,
                        label: 'Mahal Güncellemeleri',
                        count: mergePlan.roomUpdates.length,
                      },
                      {
                        key: 'kanbanUpdates' as const,
                        label: 'Kanban Güncellemeleri',
                        count: mergePlan.kanbanUpdates.length,
                      },
                      {
                        key: 'newKanbanItems' as const,
                        label: 'Yeni Kanban Kartları',
                        count: mergePlan.newKanbanItems.length,
                      },
                      {
                        key: 'manpower' as const,
                        label: 'Puantaj & İSG',
                        count: mergePlan.manpowerEntries.length,
                      },
                      {
                        key: 'procurement' as const,
                        label: 'Tedarik & İhale',
                        count:
                          mergePlan.procurementUpdates.length +
                          mergePlan.newProcurementPackages.length,
                      },
                      {
                        key: 'documents' as const,
                        label: 'Belgeler',
                        count: mergePlan.documentUpdates.length,
                      },
                    ].map(({ key, label, count }) => (
                      <label
                        key={key}
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition',
                          count === 0
                            ? 'cursor-not-allowed border-[#e7eeea] bg-[#f7faf8] text-[#8da19b]'
                            : selection[key]
                              ? 'cursor-pointer border-[#236b58] bg-white text-[#1f342f]'
                              : 'cursor-pointer border-[#d8e4de] bg-white text-[#526861]',
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            disabled={count === 0}
                            checked={selection[key] && count > 0}
                            onChange={(e) =>
                              setSelection((cur) => ({
                                ...cur,
                                [key]: e.target.checked,
                              }))
                            }
                            className="h-3.5 w-3.5 accent-[#236b58]"
                          />
                          <span>{label}</span>
                        </span>
                        <Badge
                          variant="outline"
                          className="border-[#d4e3db] bg-[#f4faf6] px-1.5 py-0 text-[10px] font-bold text-[#236b58]"
                        >
                          {count}
                        </Badge>
                      </label>
                    ))}
                  </div>

                  {/* Detailed Before -> After Preview */}
                  <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                    {selection.weeklyReport && mergePlan.weeklyReport ? (
                      <div className="rounded-lg border border-[#d9e7e0] bg-white p-3 text-xs">
                        <p className="font-bold text-[#1f5c4a]">
                          Yeni Haftalık Rapor · {mergePlan.weeklyReport.code} (
                          {formatDate(mergePlan.weeklyReport.periodStart)} –{' '}
                          {formatDate(mergePlan.weeklyReport.periodEnd)})
                        </p>
                        <p className="mt-1 line-clamp-2 text-[11px] text-[#455e57]">
                          {mergePlan.weeklyReport.generalNote ||
                            mergePlan.weeklyReport.progressNote}
                        </p>
                      </div>
                    ) : null}

                    {selection.tasks &&
                      mergePlan.taskUpdates.map((tu) => (
                        <div
                          key={tu.code}
                          className="rounded-lg border border-[#d9e7e0] bg-white p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#203430]">
                            [Görev {tu.code}] {tu.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#265c4b]">
                            {tu.changes.join(' · ')}
                          </p>
                        </div>
                      ))}

                    {selection.rooms &&
                      mergePlan.roomUpdates.map((ru) => (
                        <div
                          key={ru.code}
                          className="rounded-lg border border-[#d9e7e0] bg-white p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#203430]">
                            [Mahal {ru.code}] {ru.name} ({ru.floor})
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#265c4b]">
                            {ru.changes.join(' · ')}
                          </p>
                        </div>
                      ))}

                    {selection.kanbanUpdates &&
                      mergePlan.kanbanUpdates.map((ku) => (
                        <div
                          key={ku.code}
                          className="rounded-lg border border-[#d9e7e0] bg-white p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#203430]">
                            [Kanban {ku.code}] {ku.subject}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#265c4b]">
                            {ku.changes.join(' · ')}
                          </p>
                        </div>
                      ))}

                    {selection.newKanbanItems &&
                      mergePlan.newKanbanItems.map((nk) => (
                        <div
                          key={nk.code}
                          className="rounded-lg border border-[#cde3d7] bg-[#f4fbf7] p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#1f5c4a]">
                            [Yeni Kanban {nk.code}] {nk.subject}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#355c50]">
                            {nk.discipline} · {nk.status} · {nk.owner}
                          </p>
                        </div>
                      ))}

                    {selection.manpower &&
                      mergePlan.manpowerEntries.map((mp) => (
                        <div
                          key={mp.date}
                          className="rounded-lg border border-[#d9e7e0] bg-white p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#203430]">
                            [Puantaj {formatDate(mp.date)}] {totalHeadcount(mp)}{' '}
                            kişi · İSG {mp.hseScore}/100
                          </p>
                          {mp.note ? (
                            <p className="mt-0.5 text-[11px] text-[#455e57]">
                              {mp.note}
                            </p>
                          ) : null}
                        </div>
                      ))}

                    {selection.procurement &&
                      mergePlan.procurementUpdates.map((pu) => (
                        <div
                          key={pu.code}
                          className="rounded-lg border border-[#d9e7e0] bg-white p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#203430]">
                            [Tedarik {pu.code}] {pu.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#265c4b]">
                            {pu.changes.join(' · ')}
                          </p>
                        </div>
                      ))}

                    {selection.procurement &&
                      mergePlan.newProcurementPackages.map((np) => (
                        <div
                          key={np.code}
                          className="rounded-lg border border-[#cde3d7] bg-[#f4fbf7] p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#1f5c4a]">
                            [Yeni Tedarik {np.code}] {np.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#355c50]">
                            {np.discipline} · {np.risk} Risk
                          </p>
                        </div>
                      ))}

                    {selection.documents &&
                      mergePlan.documentUpdates.map((du) => (
                        <div
                          key={du.code}
                          className="rounded-lg border border-[#d9e7e0] bg-white p-2.5 text-xs"
                        >
                          <p className="font-bold text-[#203430]">
                            [Belge {du.code}] {du.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#265c4b]">
                            {du.changes.join(' · ')}
                          </p>
                        </div>
                      ))}
                  </div>

                  {!canWriteLive && isLive ? (
                    <output className="block rounded-xl border border-[#edd39f] bg-[#fffaf0] px-3.5 py-2.5 text-xs text-[#7c5316]">
                      Canlı Supabase’e uygulamak için Google ile düzenleyici
                      girişi gerekir — önizleme güvenle incelenebilir.
                    </output>
                  ) : null}

                  {applyProgress ? (
                    <output className="flex items-center gap-2 rounded-xl border border-[#cde0d6] bg-[#f1f9f4] px-3.5 py-2.5 text-xs font-semibold text-[#1f5c4a]">
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>{applyProgress}</span>
                    </output>
                  ) : null}

                  {applyError ? (
                    <output className="block rounded-xl border border-[#f1c4b8] bg-[#fff3f0] px-3.5 py-2.5 text-xs font-semibold text-[#9a3522]">
                      {applyError}
                    </output>
                  ) : null}

                  {applyResultMsg ? (
                    <output className="flex items-center gap-2 rounded-xl border border-[#bde0cd] bg-[#effaf4] px-3.5 py-2.5 text-xs font-semibold text-[#1f5c4a]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{applyResultMsg}</span>
                    </output>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        !canWriteLive || selectedCount === 0 || applyBusy
                      }
                      onClick={() => void handleApplySelected()}
                      className="h-9 bg-[#236b58] text-xs font-bold text-white hover:bg-[#1d594a]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {applyBusy
                        ? 'Uygulanıyor…'
                        : `Seçilen Değişiklikleri Uygula (${selectedCount})`}
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
