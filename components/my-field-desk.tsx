'use client';

import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  FileSpreadsheet,
  Layers,
  MapPin,
  Package,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

import { BoqProgressPanel } from '@/components/boq-progress-panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ProgressBar, SectionTitle } from '@/components/workspace-primitives';
import { APP_NAME } from '@/lib/app-config';
import { computeBoqProgress } from '@/lib/boq-progress';
import type { MyEditorProfile } from '@/lib/editor-access';
import { kanbanStageLabel, type IssuePriority } from '@/lib/field-issues';
import { formatDate, type View } from '@/lib/format';
import { buildMyFieldDeskSummary } from '@/lib/my-field-desk';
import type { ConfirmationImport } from '@/lib/plan-import';
import { PROCUREMENT_STAGES, type ProcurementPackage } from '@/lib/procurement';
import {
  DRAWING_FLOOR_LABELS,
  type ProjectDrawingSheet,
} from '@/lib/project-drawings';
import type { RoomHandover } from '@/lib/room-handover';
import { cn } from '@/lib/utils';

function formatSqm(value: number): string {
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

function priorityBadgeClass(priority: IssuePriority): string {
  if (priority === 'Kritik') {
    return 'border-[#efc4b8] bg-[#fff1ed] text-[#9e3322]';
  }
  if (priority === 'Yüksek') {
    return 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]';
  }
  return 'border-[#cfe2d8] bg-[#f2f9f5] text-[#266350]';
}

export function MyFieldDesk({
  profile,
  actorName,
  actorEmail,
  rooms,
  confirmations,
  sheets,
  procurement,
  overallProgress,
  forecastFinish,
  targetDate,
  projectName,
  clientMode,
  onToggleClientMode,
  onOpenRoom,
  onNavigate,
  onExportExcel,
  onCopyWhatsApp,
}: {
  profile: MyEditorProfile | null;
  actorName: string;
  actorEmail: string;
  rooms: RoomHandover[];
  confirmations: ConfirmationImport[];
  sheets: ProjectDrawingSheet[];
  procurement: ProcurementPackage[];
  overallProgress: number | null;
  forecastFinish: string | null;
  targetDate: string | null;
  projectName: string;
  clientMode: boolean;
  onToggleClientMode: (next: boolean) => void;
  onOpenRoom: (roomCode: string) => void;
  onNavigate: (view: View) => void;
  onExportExcel?: () => void;
  onCopyWhatsApp?: () => Promise<boolean> | boolean;
}) {
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const summary = useMemo(
    () =>
      buildMyFieldDeskSummary({
        profile,
        actorName,
        actorEmail,
        rooms,
        confirmations,
        sheets,
        procurement,
        targetDeliveryDate: targetDate,
      }),
    [
      profile,
      actorName,
      actorEmail,
      rooms,
      confirmations,
      sheets,
      procurement,
      targetDate,
    ],
  );

  const boqSummary = useMemo(() => computeBoqProgress(rooms), [rooms]);

  const roleBadgeLabel = profile?.roleTitle || 'Proje Ekibi';
  const displayActorName =
    actorName.trim() || profile?.label?.trim() || actorEmail || 'Yetkili Üye';

  const resolvedTargetDate =
    targetDate || summary.clientExecutive.targetDeliveryDate;
  const resolvedOverallPercent = overallProgress ?? boqSummary.weightedPercent;

  async function handleCopyExecutiveWhatsApp() {
    if (!onCopyWhatsApp) return;
    const ok = await onCopyWhatsApp();
    if (ok) {
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2600);
    }
  }

  return (
    <section
      aria-label="Kişisel saha ekranı ve yönetici görünümü"
      className="space-y-4"
    >
      {/* Top Role & Summary Strip */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#cfe0d7] bg-gradient-to-r from-[#f5fbf8] via-white to-[#fdf9ef] p-4 shadow-[0_6px_24px_rgba(36,61,54,.04)] lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="h-6 border-[#b9d9c9] bg-[#e8f6ef] px-2.5 text-[11px] font-bold text-[#18352e]"
            >
              <UserCheck className="mr-1 h-3 w-3 text-[#236b58]" />
              {roleBadgeLabel}
            </Badge>
            <span className="truncate text-xs font-semibold text-[#355249]">
              {displayActorName}
            </span>
          </div>
          <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#18352e]">
            {clientMode
              ? 'Sade İşveren & Yönetici Özet Görünümü'
              : 'Benim Saha Ekranım — Günlük Odak ve Onay Kuyruğu'}
          </h2>
          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d6e4dd] bg-white px-2.5 py-0.5 font-semibold text-[#203230]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#236b58]" />
              Bekleyen Mahal Onayı:{' '}
              <strong className="tabular-nums text-[#18352e]">
                {summary.counts.pendingApprovals}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#eddcb6] bg-white px-2.5 py-0.5 font-semibold text-[#203230]">
              <ClipboardCheck className="h-3.5 w-3.5 text-[#9a6b2b]" />
              Açık Konum:{' '}
              <strong className="tabular-nums text-[#8b5b14]">
                {summary.counts.openIssues}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cfe0ee] bg-white px-2.5 py-0.5 font-semibold text-[#203230]">
              <Layers className="h-3.5 w-3.5 text-[#1d5480]" />
              İlgili Pafta:{' '}
              <strong className="tabular-nums text-[#1d5480]">
                {summary.counts.recommendedSheets}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            id="toggle-client-executive-mode"
            type="button"
            variant={clientMode ? 'outline' : 'default'}
            size="sm"
            onClick={() => onToggleClientMode(!clientMode)}
            className={cn(
              'h-9 text-xs font-bold',
              clientMode
                ? 'border-[#18352e] bg-white text-[#18352e] hover:bg-[#eef6f2]'
                : 'bg-[#18352e] text-white hover:bg-[#234d43]',
            )}
          >
            {clientMode ? (
              <>
                <ArrowLeft className="h-3.5 w-3.5" />
                Detaylı Mühendislik Görünümüne Dön
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                Sade İşveren Görünümü
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Standard Mode: 3-column "Benim Saha Ekranım" */}
      {!clientMode ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Column 1: Pending Room Approvals */}
          <Card className="flex flex-col overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_28px_rgba(36,61,54,.04)]">
            <CardHeader className="flex flex-row items-start justify-between gap-2 border-b border-[#edf1ef] bg-[#f7fbf9] px-4 py-3.5">
              <SectionTitle
                eyebrow="Mahal Onay & Çakışma"
                title="1. İmzamı / Kararımı Bekleyen Mahaller"
                detail={
                  summary.approvalRole
                    ? 'İmza sıranız gelen veya disiplin çakışması bulunan mahaller'
                    : 'Çakışmalı veya 1–2/3 onayı devam eden mahaller'
                }
              />
              <Badge
                variant="outline"
                className="shrink-0 border-[#b9d9c9] bg-white text-[11px] font-bold text-[#1f5c4a] tabular-nums"
              >
                {summary.pendingRoomApprovals.length}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-3 p-3.5">
              {summary.pendingRoomApprovals.length > 0 ? (
                <div className="space-y-2">
                  {summary.pendingRoomApprovals.slice(0, 6).map((item) => (
                    <button
                      key={item.roomCode}
                      type="button"
                      onClick={() => onOpenRoom(item.roomCode)}
                      className={cn(
                        'w-full rounded-xl border p-3 text-left transition hover:shadow-xs',
                        item.hasConflict
                          ? 'border-[#efc4b8] bg-[#fff7f4] hover:border-[#e3a392]'
                          : 'border-[#e1eae5] bg-[#fbfdfc] hover:border-[#b9d9c9] hover:bg-[#f4faf7]',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-[#18352e]">
                              {item.roomCode}
                            </span>
                            {item.hasConflict ? (
                              <Badge
                                variant="outline"
                                className="h-5 border-[#e8b4aa] bg-[#fff0ed] px-1.5 text-[9px] font-bold text-[#9f3124]"
                              >
                                <ShieldAlert className="mr-1 h-2.5 w-2.5" />
                                Çakışma ({item.conflictCount})
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="h-5 border-[#cde0d6] bg-white px-1.5 text-[9px] font-bold text-[#236b58]"
                              >
                                Faz {item.stageCode} ·{' '}
                                {item.distinctApproverCount}/
                                {item.requiredApprovers}
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold text-[#203230]">
                            {item.roomName}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-extrabold text-[#236b58] tabular-nums">
                          %{item.progressPercent}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[11px] leading-4 text-[#556d65]">
                        {item.reason}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-[#6d7f7a]">
                        <span className="truncate">
                          {item.floorKey || item.floor}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[#236b58]">
                          Mahale Git <ArrowUpRight className="h-3 w-3" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#d6e4dd] bg-[#f9fcfa] px-4 py-7 text-center">
                  <CheckCircle2 className="h-7 w-7 text-[#236b58]" />
                  <p className="mt-2 text-xs font-bold text-[#203230]">
                    İmzanızı bekleyen acil mahal bulunmuyor
                  </p>
                  <p className="mt-1 text-[11px] text-[#6d7f7a]">
                    %25 üzeri ilerleyen veya imza başlayan mahaller burada
                    listelenir.
                  </p>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('rooms')}
                className="h-9 w-full justify-between border-[#cfe0d7] bg-white text-xs font-bold text-[#1f5c4a] hover:bg-[#eef8f3]"
              >
                <span>
                  {summary.pendingRoomApprovals.length > 6
                    ? `Tümünü Gör (+${summary.pendingRoomApprovals.length - 6} mahal daha)`
                    : 'Mahal Teslim & QA/QC Ekranını Aç'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>

          {/* Column 2: My Open Kanban Issues */}
          <Card className="flex flex-col overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_28px_rgba(36,61,54,.04)]">
            <CardHeader className="flex flex-row items-start justify-between gap-2 border-b border-[#edf1ef] bg-[#fdfaf3] px-4 py-3.5">
              <SectionTitle
                eyebrow="Saha Kanban Kuyruğu"
                title="2. Görev Alanımdaki Açık Kanban Maddeleri"
                detail="Rol disiplininize veya adınıza atanmış açık saha aksiyonları"
              />
              <Badge
                variant="outline"
                className="shrink-0 border-[#edd29f] bg-white text-[11px] font-bold text-[#8b5b14] tabular-nums"
              >
                {summary.myOpenKanbanIssues.length}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-3 p-3.5">
              {summary.myOpenKanbanIssues.length > 0 ? (
                <div className="space-y-2">
                  {summary.myOpenKanbanIssues.slice(0, 6).map((entry) => (
                    <button
                      key={entry.item.code}
                      type="button"
                      onClick={() => onNavigate('coordination')}
                      className="w-full rounded-xl border border-[#e3ebe7] bg-[#fbfdfc] p-3 text-left transition hover:border-[#d9c192] hover:bg-[#fffcf5]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold text-[#18352e]">
                            {entry.item.code}
                          </span>
                          <Badge
                            variant="outline"
                            className={cn(
                              'h-5 px-1.5 text-[9px] font-bold',
                              priorityBadgeClass(entry.priority),
                            )}
                          >
                            {entry.priority}
                          </Badge>
                        </div>
                        <span className="text-[10px] font-semibold text-[#6d7f7a]">
                          {kanbanStageLabel(entry.stage)}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-xs font-semibold leading-4 text-[#203230]">
                        {entry.item.subject}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[#556d65]">
                        <span className="truncate">
                          {entry.floor} · {entry.item.owner}
                        </span>
                        <span className="shrink-0 font-semibold text-[#8b5b14] tabular-nums">
                          {entry.item.dueDate
                            ? formatDate(entry.item.dueDate)
                            : 'Termin yok'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#e7dcc2] bg-[#fffdf8] px-4 py-7 text-center">
                  <CheckCircle2 className="h-7 w-7 text-[#236b58]" />
                  <p className="mt-2 text-xs font-bold text-[#203230]">
                    Görev alanınızda açık Kanban maddesi yok
                  </p>
                  <p className="mt-1 text-[11px] text-[#6d7f7a]">
                    Tüm disiplin kalemlerini görmek için Şantiye Kanban panosunu
                    açabilirsiniz.
                  </p>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('coordination')}
                className="h-9 w-full justify-between border-[#e5d2aa] bg-white text-xs font-bold text-[#8b5b14] hover:bg-[#fff9ec]"
              >
                <span>
                  {summary.myOpenKanbanIssues.length > 6
                    ? `Tüm Maddeleri Aç (+${summary.myOpenKanbanIssues.length - 6} madde daha)`
                    : 'Şantiye Kanban Panosunu Aç'}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>

          {/* Column 3: Recommended / Responsible Sheets */}
          <Card className="flex flex-col overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_28px_rgba(36,61,54,.04)]">
            <CardHeader className="flex flex-row items-start justify-between gap-2 border-b border-[#edf1ef] bg-[#f5f9fc] px-4 py-3.5">
              <SectionTitle
                eyebrow="Güncel Revit & Proje Seti"
                title="3. Sorumlu Olduğum Güncel Paftalar"
                detail="Disiplininize ve aktif saha pinlerine göre öncelikli paftalar"
              />
              <Badge
                variant="outline"
                className="shrink-0 border-[#bad6ee] bg-white text-[11px] font-bold text-[#1d5480] tabular-nums"
              >
                {summary.recommendedSheets.length}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between gap-3 p-3.5">
              {summary.recommendedSheets.length > 0 ? (
                <div className="space-y-2">
                  {summary.recommendedSheets.map((sheet) => (
                    <button
                      key={sheet.id}
                      type="button"
                      aria-label={`Pafta ${sheet.code}: ${sheet.title}`}
                      onClick={() => onNavigate('drawings')}
                      className="w-full rounded-xl border border-[#dfe9f0] bg-[#fbfdff] p-3 text-left transition hover:border-[#9ec3e2] hover:bg-[#f2f8fd]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-[#18352e]">
                              {sheet.code}
                            </span>
                            <Badge
                              variant="outline"
                              className="h-5 border-[#cfe0ee] bg-white px-1.5 text-[9px] font-bold text-[#1d5480]"
                            >
                              {sheet.revision}
                            </Badge>
                            {sheet.isDisciplineMatch ? (
                              <Badge
                                variant="outline"
                                className="h-5 border-[#b9d9c9] bg-[#eef8f3] px-1.5 text-[9px] font-bold text-[#1f5c4a]"
                              >
                                {sheet.discipline}
                              </Badge>
                            ) : null}
                          </div>
                          <p className="mt-1 truncate text-xs font-semibold text-[#203230]">
                            {sheet.title}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#556d65]">
                        <span>{DRAWING_FLOOR_LABELS[sheet.floor]}</span>
                        <span className="flex items-center gap-2 font-semibold">
                          <span>{sheet.hotspotCount} mahal</span>
                          {sheet.openPinCount > 0 ? (
                            <span className="inline-flex items-center gap-0.5 text-[#a4543d]">
                              <MapPin className="h-3 w-3" />
                              {sheet.openPinCount} açık pin
                            </span>
                          ) : (
                            <span className="text-[#6d7f7a]">
                              {sheet.pinCount} pin
                            </span>
                          )}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[#cfe0ee] bg-[#f8fbfe] px-4 py-7 text-center">
                  <Layers className="h-7 w-7 text-[#1d5480]" />
                  <p className="mt-2 text-xs font-bold text-[#203230]">
                    Aktif pafta bulunamadı
                  </p>
                  <p className="mt-1 text-[11px] text-[#6d7f7a]">
                    Pafta yüklemek veya arşivden çıkarmak için Projeler ekranını
                    açın.
                  </p>
                </div>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('drawings')}
                className="h-9 w-full justify-between border-[#bad6ee] bg-white text-xs font-bold text-[#1d5480] hover:bg-[#edf6fd]"
              >
                <span>Güncel Projeler &amp; Paftaları Aç</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Client Executive Mode */
        <div className="space-y-5">
          {/* Executive Hero: Target Date + Overall % + Actions */}
          <Card className="overflow-hidden border border-[#b9d9c9] bg-gradient-to-br from-[#18352e] via-[#1e433a] to-[#235447] text-white shadow-[0_14px_36px_rgba(24,53,46,.18)]">
            <CardContent className="p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#b8e2cf]">
                    {projectName || APP_NAME} · İşveren &amp; Yönetici Özet Modu
                  </p>
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
                    <div>
                      <span className="text-xs text-[#cde8dc]">
                        Hedef Teslim Tarihi
                      </span>
                      <p className="mt-0.5 flex items-center gap-2 text-2xl font-extrabold tracking-[-0.02em] text-white">
                        <CalendarDays className="h-5 w-5 text-[#f2c879]" />
                        {formatDate(resolvedTargetDate)}
                      </p>
                    </div>
                    <div className="border-l border-white/15 pl-5">
                      <span className="text-xs text-[#cde8dc]">
                        Genel Proje İlerlemesi
                      </span>
                      <p className="mt-0.5 flex items-center gap-2 text-2xl font-extrabold text-[#b8f0d4] tabular-nums">
                        <Activity className="h-5 w-5" />%
                        {resolvedOverallPercent}
                      </p>
                    </div>
                    {forecastFinish ? (
                      <div className="border-l border-white/15 pl-5">
                        <span className="text-xs text-[#cde8dc]">
                          Tahmini Bitiş
                        </span>
                        <p className="mt-0.5 text-base font-bold text-white">
                          {formatDate(forecastFinish)}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onExportExcel ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={onExportExcel}
                      className="h-9 bg-white text-xs font-bold text-[#18352e] hover:bg-[#e8f5ee]"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      Yönetici Excel (.xlsx)
                    </Button>
                  ) : null}
                  {onCopyWhatsApp ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopyExecutiveWhatsApp()}
                      className="h-9 border-white/30 bg-white/10 text-xs font-bold text-white hover:bg-white/20"
                    >
                      {copiedWhatsApp ? (
                        <Check className="h-3.5 w-3.5 text-[#b8f0d4]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      WhatsApp Yönetici Özeti
                    </Button>
                  ) : null}
                  <output
                    aria-live="polite"
                    className={cn(
                      'text-[11px] font-semibold',
                      copiedWhatsApp ? 'text-[#b8f0d4]' : 'sr-only',
                    )}
                  >
                    {copiedWhatsApp
                      ? 'Yönetici WhatsApp özeti panoya kopyalandı.'
                      : ''}
                  </output>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Client Approval & Critical Procurement Grid */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Left: Client Approvals & Room Readiness */}
            <Card className="overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_28px_rgba(36,61,54,.04)]">
              <CardHeader className="flex flex-row items-start justify-between gap-2 border-b border-[#edf1ef] bg-[#fffcf5] px-4 py-3.5">
                <SectionTitle
                  eyebrow="Karar & Teslim Özeti"
                  title="İşveren Onayı & Mahal Hazırlığı"
                  detail="Karar bekleyen mahaller ve kesin teslim alan durumu"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigate('rooms')}
                  className="h-8 shrink-0 border-[#cfe0d7] bg-white text-xs font-bold text-[#1f5c4a]"
                >
                  Mahaller <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-3 p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#eddcb6] bg-[#fffaf0] p-3">
                    <span className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#8b5b14]">
                      İşveren Onayı Bekleyen
                    </span>
                    <p className="mt-1.5 text-2xl font-extrabold text-[#8b5b14] tabular-nums">
                      {summary.clientExecutive.pendingClientApprovalCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#7c6135]">
                      aktif mahal
                    </p>
                  </div>
                  <div
                    className={cn(
                      'rounded-xl border p-3',
                      summary.clientExecutive.conflictRoomsCount > 0
                        ? 'border-[#efc4b8] bg-[#fff5f2]'
                        : 'border-[#cfe3d8] bg-[#f4faf7]',
                    )}
                  >
                    <span
                      className={cn(
                        'text-[10px] font-bold uppercase tracking-[0.07em]',
                        summary.clientExecutive.conflictRoomsCount > 0
                          ? 'text-[#9e3322]'
                          : 'text-[#1f5c4a]',
                      )}
                    >
                      Disiplin Çakışması
                    </span>
                    <p
                      className={cn(
                        'mt-1.5 text-2xl font-extrabold tabular-nums',
                        summary.clientExecutive.conflictRoomsCount > 0
                          ? 'text-[#9e3322]'
                          : 'text-[#1f5c4a]',
                      )}
                    >
                      {summary.clientExecutive.conflictRoomsCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#556d65]">
                      {summary.clientExecutive.conflictRoomsCount > 0
                        ? 'çözüm bekleyen mahal'
                        : 'çakışma bulunmuyor'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e1eae5] bg-[#f9fcfa] px-3.5 py-3">
                  <div>
                    <p className="text-xs font-bold text-[#203230]">
                      Kesin Teslim Edilen Mahal &amp; Net Alan
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#556d65]">
                      {summary.clientExecutive.deliveredRooms} /{' '}
                      {summary.clientExecutive.totalRooms} mahal ·{' '}
                      {formatSqm(summary.clientExecutive.deliveredAreaSqm)} /{' '}
                      {formatSqm(summary.clientExecutive.totalAreaSqm)} m²
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onNavigate('coordination')}
                    className="h-8 border-[#d6e4dd] bg-white text-xs font-bold text-[#203230]"
                  >
                    Açık Konular ({summary.counts.openIssues})
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Right: Critical Open Procurement Packages */}
            <Card className="overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_28px_rgba(36,61,54,.04)]">
              <CardHeader className="flex flex-row items-start justify-between gap-2 border-b border-[#edf1ef] bg-[#fff8f6] px-4 py-3.5">
                <SectionTitle
                  eyebrow="Kritik Yol Tedarikleri"
                  title="İhale / Sipariş Aşamasındaki Kritik Paketler"
                  detail="Mayıs 2027 teslim takvimini doğrudan etkileyen uzun terminli kararlar"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onNavigate('procurement')}
                  className="h-8 shrink-0 border-[#efc4b8] bg-white text-xs font-bold text-[#9e3322]"
                >
                  Tedarik <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </CardHeader>
              <CardContent className="p-4">
                {summary.clientExecutive.criticalProcurementPackages.length >
                0 ? (
                  <div className="space-y-2">
                    {summary.clientExecutive.criticalProcurementPackages
                      .slice(0, 5)
                      .map((pkg) => {
                        const stageLabel =
                          PROCUREMENT_STAGES.find((s) => s.id === pkg.stage)
                            ?.label ?? pkg.stage;
                        return (
                          <button
                            key={pkg.code}
                            type="button"
                            onClick={() => onNavigate('procurement')}
                            className="flex w-full items-start justify-between gap-3 rounded-xl border border-[#f0dcd5] bg-[#fffbfa] p-3 text-left transition hover:border-[#e3a392] hover:bg-[#fff3ef]"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Package className="h-3.5 w-3.5 text-[#9e3322]" />
                                <span className="text-xs font-extrabold text-[#18352e]">
                                  {pkg.code}
                                </span>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'h-5 px-1.5 text-[9px] font-bold',
                                    pkg.risk === 'Kritik'
                                      ? 'border-[#efc4b8] bg-[#fff1ed] text-[#9e3322]'
                                      : 'border-[#edd29f] bg-[#fff7e4] text-[#8d5c16]',
                                  )}
                                >
                                  {pkg.risk}
                                </Badge>
                                <Badge
                                  variant="outline"
                                  className="h-5 border-[#d8dfe0] bg-white px-1.5 text-[9px] font-semibold text-[#556d65]"
                                >
                                  {stageLabel}
                                </Badge>
                              </div>
                              <p className="mt-1 truncate text-xs font-semibold text-[#203230]">
                                {pkg.title}
                              </p>
                            </div>
                            <span className="shrink-0 text-right text-[10px] font-bold text-[#9e3322] tabular-nums">
                              Hedef:
                              <br />
                              {formatDate(pkg.targetDelivery)}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-[#cde2d4] bg-[#f4faf7] p-4 text-xs font-semibold text-[#1f5c4a]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    İhale veya sipariş onayı bekleyen kritik paket bulunmuyor.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Quick Jump to 5 Floor Plans */}
          <Card className="overflow-hidden border border-[#d6e4dd] bg-white shadow-[0_8px_28px_rgba(36,61,54,.04)]">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#edf1ef] bg-[#f7fbf9] px-4 py-3.5">
              <SectionTitle
                eyebrow="Kat Bazlı Pafta & İlerleme"
                title="5 Kat Planına Hızlı Geçiş"
                detail="Kat planlarını ve güncel saha ilerlemesini tek tıkla inceleyin"
              />
              <Building2
                className="h-4 w-4 shrink-0 text-[#236b58]"
                aria-hidden="true"
              />
            </CardHeader>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {summary.clientExecutive.floorSummaries.map((floor) => (
                  <button
                    key={floor.floorKey}
                    type="button"
                    onClick={() => onNavigate('drawings')}
                    className="rounded-xl border border-[#dce6e1] bg-[#fafcfb] p-3 text-left transition hover:border-[#9ecbb7] hover:bg-[#f2f9f5]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-[#18352e]">
                        {floor.floorKey}
                      </span>
                      <span className="text-xs font-bold text-[#236b58] tabular-nums">
                        %{floor.weightedPercent}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-[#556d65]">
                      {floor.label}
                    </p>
                    <div className="mt-2">
                      <ProgressBar
                        value={floor.weightedPercent}
                        tone={floor.weightedPercent >= 80 ? 'green' : 'teal'}
                      />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[10px] text-[#556d65]">
                      <span className="tabular-nums">
                        {floor.roomCount} mahal ·{' '}
                        {formatSqm(floor.totalAreaSqm)} m²
                      </span>
                      <span className="font-bold text-[#1f5c4a]">
                        Paftayı Aç
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Compact BOQ Progress Panel */}
          <BoqProgressPanel rooms={rooms} projectName={projectName} compact />

          {/* Bottom Return Button */}
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onToggleClientMode(false)}
              className="h-10 border-[#18352e] bg-white px-4 text-xs font-bold text-[#18352e] hover:bg-[#eef6f2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Detaylı Mühendislik Görünümüne Dön
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
